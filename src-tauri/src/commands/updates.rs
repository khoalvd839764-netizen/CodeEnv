use std::collections::HashMap;
use std::time::Duration;

use futures_util::future::join_all;
use serde::{Deserialize, Serialize};
use tauri::AppHandle;

use crate::core::engine::build_augmented_path;
use crate::core::recipe_loader;
use crate::core::runner::{emit_progress, log_message, run_streaming, TauriEventSink};
use crate::models::{InstallStage, LogLevel};
use crate::os;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecipeUpdateInfo {
    pub id: String,
    pub latest_version: String,
    pub update_available: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NetworkStatus {
    pub online: bool,
    pub endpoint: String,
    pub latency_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IntegrityInfo {
    pub app_version: String,
    pub bundled_recipes_count: usize,
    pub manifest_sha256: String,
    pub https_only_enforced: bool,
    pub updater_configured: bool,
}

#[derive(Debug, Deserialize)]
struct EndOfLifeCycle {
    latest: Option<String>,
}

fn endoflife_slug(recipe_id: &str) -> Option<&'static str> {
    match recipe_id {
        "python" => Some("python"),
        "nodejs" => Some("nodejs"),
        "go" => Some("go"),
        "rust" => Some("rust"),
        "java" => Some("eclipse-temurin"),
        "dotnet" => Some("dotnet"),
        "php" => Some("php"),
        "flutter" => Some("flutter"),
        "kotlin" => Some("kotlin"),
        "ruby" => Some("ruby"),
        "elixir" => Some("elixir"),
        "scala" => Some("scala"),
        "julia" => Some("julia"),
        "r" => Some("r"),
        "docker" => Some("docker-engine"),
        _ => None,
    }
}

/// Extracts `(major, minor, patch)` from a version string like `"Python 3.12.3"` or `"v22.22.1"`.
pub fn parse_semver_tuple(raw: &str) -> Option<(u64, u64, u64)> {
    let mut digits_buf = String::new();
    let mut started = false;
    for ch in raw.chars() {
        if ch.is_ascii_digit() {
            digits_buf.push(ch);
            started = true;
        } else if started && ch == '.' {
            digits_buf.push('.');
        } else if started {
            break;
        }
    }

    if digits_buf.is_empty() {
        return None;
    }

    let mut parts = digits_buf
        .trim_end_matches('.')
        .split('.')
        .filter_map(|s| s.parse::<u64>().ok());

    let major = parts.next()?;
    let minor = parts.next().unwrap_or(0);
    let patch = parts.next().unwrap_or(0);
    Some((major, minor, patch))
}

pub fn is_newer_version(installed: &str, latest: &str) -> bool {
    match (parse_semver_tuple(installed), parse_semver_tuple(latest)) {
        (Some(cur), Some(lat)) => lat > cur,
        _ => false,
    }
}

/// Checks `endoflife.date` over HTTPS for installed recipes to detect newer releases.
#[tauri::command]
pub async fn check_recipe_updates(
    installed_versions: HashMap<String, String>,
) -> Result<Vec<RecipeUpdateInfo>, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(4))
        .user_agent("code-env/0.1.0")
        .build()
        .map_err(|err| format!("Failed to build HTTP client: {err}"))?;

    let futures = installed_versions.into_iter().filter_map(|(id, cur_ver)| {
        let slug = endoflife_slug(&id)?;
        let client = client.clone();
        Some(async move {
            let url = format!("https://endoflife.date/api/{slug}.json");
            let resp = client.get(&url).send().await.ok()?;
            if !resp.status().is_success() {
                return None;
            }
            let body = resp.text().await.ok()?;
            let cycles: Vec<EndOfLifeCycle> = serde_json::from_str(&body).ok()?;
            let latest = cycles.into_iter().find_map(|c| c.latest)?;
            let update_available = is_newer_version(&cur_ver, &latest);
            Some(RecipeUpdateInfo {
                id,
                latest_version: latest,
                update_available,
            })
        })
    });

    let results = join_all(futures).await;
    Ok(results.into_iter().flatten().collect())
}

/// Runs a recipe's `upgrade_command` and streams progress/logs back to the UI.
#[tauri::command]
pub async fn upgrade_recipe(app: AppHandle, id: String) -> Result<(), String> {
    if !recipe_loader::is_valid_recipe_id(&id) {
        return Err(format!("Invalid recipe id '{id}'"));
    }

    let loaded = recipe_loader::get_recipe(&id)?;
    let upgrade_cmd = loaded
        .recipe
        .upgrade_command
        .clone()
        .ok_or_else(|| format!("Recipe '{}' does not define an upgrade command", loaded.recipe.name))?;

    let driver = os::get_driver();
    let sys_info = driver.get_system_info();
    let sink = TauriEventSink::new(app.clone());
    let augmented_path = build_augmented_path(&loaded.recipe.post_install.add_to_path, &sys_info.os);
    let name = loaded.recipe.name.clone();
    let id_for_task = id.clone();

    emit_progress(
        &sink,
        &id,
        InstallStage::Installing,
        35,
        format!("Upgrading {name}..."),
    );
    log_message(
        &sink,
        Some(&id),
        LogLevel::Info,
        format!("Running upgrade command for {name}..."),
    );

    let res = tauri::async_runtime::spawn_blocking(move || {
        if sys_info.os == "windows" {
            run_streaming(
                "powershell.exe",
                &["-NoProfile", "-NonInteractive", "-Command", &upgrade_cmd],
                &[("PATH", &augmented_path)],
                Some(&id_for_task),
                &sink,
            )
        } else {
            run_streaming(
                "bash",
                &["-c", &upgrade_cmd],
                &[("PATH", &augmented_path)],
                Some(&id_for_task),
                &sink,
            )
        }
    })
    .await
    .map_err(|err| format!("Upgrade task failed: {err}"))?;

    let sink_after = TauriEventSink::new(app);
    match res {
        Ok(()) => {
            emit_progress(
                &sink_after,
                &id,
                InstallStage::Completed,
                100,
                format!("{name} upgraded successfully"),
            );
            Ok(())
        }
        Err(err) => {
            emit_progress(&sink_after, &id, InstallStage::Failed, 0, err.clone());
            Err(err)
        }
    }
}

/// Checks real HTTPS internet reachability for downloads and updates.
#[tauri::command]
pub async fn check_network() -> Result<NetworkStatus, String> {
    let endpoint = "https://endoflife.date/api/python.json".to_string();
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(3))
        .user_agent("code-env/0.1.0")
        .build()
        .map_err(|err| format!("Failed to build HTTP client: {err}"))?;

    let start = std::time::Instant::now();
    let online = match client.head(&endpoint).send().await {
        Ok(resp) => resp.status().is_success() || resp.status().is_redirection(),
        Err(_) => false,
    };
    let latency_ms = if online {
        Some(start.elapsed().as_millis() as u64)
    } else {
        None
    };

    Ok(NetworkStatus {
        online,
        endpoint,
        latency_ms,
    })
}

/// Returns application integrity metadata (bundled recipes SHA-256 manifest, HTTPS policy, updater status).
#[tauri::command]
pub async fn get_integrity_info() -> Result<IntegrityInfo, String> {
    let recipes = recipe_loader::list_recipes()?;
    let combined_hashes: String = recipes
        .iter()
        .map(|r| format!("{}:{}", r.recipe.id, r.sha256))
        .collect::<Vec<_>>()
        .join("\n");
    let manifest_sha256 = recipe_loader::sha256_hex(&combined_hashes);

    let tauri_conf = include_str!("../../tauri.conf.json");
    let updater_configured = !tauri_conf.contains("REPLACE_WITH_ED25519_PUBLIC_KEY");

    Ok(IntegrityInfo {
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        bundled_recipes_count: recipes.len(),
        manifest_sha256,
        https_only_enforced: true,
        updater_configured,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_semver_versions_accurately() {
        assert_eq!(parse_semver_tuple("Python 3.12.3"), Some((3, 12, 3)));
        assert_eq!(parse_semver_tuple("v22.22.1"), Some((22, 22, 1)));
        assert!(is_newer_version("Python 3.12.3", "3.13.2"));
        assert!(!is_newer_version("rustc 1.85.0", "1.85.0"));
        assert!(!is_newer_version("go version go1.24.0 linux/amd64", "1.23.6"));
    }
}
