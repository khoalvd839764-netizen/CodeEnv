use std::collections::{HashMap, HashSet};

use crate::core::downloader::Downloader;
use crate::core::recipe_loader::{self, LoadedRecipe};
use crate::core::runner::{
    emit_progress, log_message, run_capture, run_shell_command_streaming, run_streaming,
    split_command_args, EventSink,
};
use crate::models::{InstallStage, LogLevel, SystemInfo};
use crate::os::OsDriver;

#[derive(Debug, Clone, Default)]
pub struct BatchInstallReport {
    pub completed: Vec<String>,
    pub skipped: Vec<String>,
    pub failed: Vec<String>,
}

/// Runs the `Detect -> Prerequisites -> Install -> Auto-PATH -> Verify` pipeline
/// for the given `recipe_ids`, skipping failed items (and their dependents) while
/// continuing independent items.
pub async fn install_recipes(
    recipe_ids: &[String],
    driver: &dyn OsDriver,
    downloader: &Downloader,
    sink: &dyn EventSink,
) -> BatchInstallReport {
    let empty_opts = HashMap::new();
    install_recipes_with_options(recipe_ids, &empty_opts, driver, downloader, sink).await
}

/// Runs the installation pipeline with optional per-recipe `optional_packages` IDs.
pub async fn install_recipes_with_options(
    recipe_ids: &[String],
    optional_packages: &HashMap<String, Vec<String>>,
    driver: &dyn OsDriver,
    downloader: &Downloader,
    sink: &dyn EventSink,
) -> BatchInstallReport {
    let mut report = BatchInstallReport::default();
    let ordered_ids = order_recipes_by_prerequisites(recipe_ids);
    let mut failed_or_skipped: HashSet<String> = HashSet::new();
    let sys_info = driver.get_system_info();

    for id in ordered_ids {
        let loaded = match recipe_loader::get_recipe(&id) {
            Ok(r) => r,
            Err(err) => {
                log_message(sink, Some(&id), LogLevel::Error, &err);
                emit_progress(sink, &id, InstallStage::Failed, 0, err);
                failed_or_skipped.insert(id.clone());
                report.failed.push(id);
                continue;
            }
        };

        if let Some(failed_prereq) = loaded
            .recipe
            .prerequisites
            .iter()
            .find(|prereq| failed_or_skipped.contains(*prereq))
        {
            let msg = format!(
                "Skipping '{}' because prerequisite '{}' failed or was skipped",
                loaded.recipe.name, failed_prereq
            );
            log_message(sink, Some(&id), LogLevel::Warn, &msg);
            emit_progress(sink, &id, InstallStage::Skipped, 0, msg);
            failed_or_skipped.insert(id.clone());
            report.skipped.push(id);
            continue;
        }

        let selected_opt_ids = optional_packages
            .get(&id)
            .map(Vec::as_slice)
            .unwrap_or(&[]);

        match execute_single_recipe(
            &loaded,
            selected_opt_ids,
            &sys_info,
            driver,
            downloader,
            sink,
        )
        .await
        {
            Ok(()) => {
                report.completed.push(id);
            }
            Err(err) => {
                log_message(sink, Some(&id), LogLevel::Error, &err);
                emit_progress(sink, &id, InstallStage::Failed, 0, err);
                failed_or_skipped.insert(id.clone());
                report.failed.push(id);
            }
        }
    }

    report
}

async fn execute_single_recipe(
    loaded: &LoadedRecipe,
    selected_optional_ids: &[String],
    sys_info: &SystemInfo,
    driver: &dyn OsDriver,
    downloader: &Downloader,
    sink: &dyn EventSink,
) -> Result<(), String> {
    let id = &loaded.recipe.id;
    let name = &loaded.recipe.name;

    // 1. Detect
    emit_progress(
        sink,
        id,
        InstallStage::Checking,
        10,
        format!("Checking existing installation for {name}..."),
    );
    log_message(
        sink,
        Some(id),
        LogLevel::Info,
        format!("Checking if {name} is already installed..."),
    );

    let augmented_path = build_augmented_path(&loaded.recipe.post_install.add_to_path, &sys_info.os);
    if let Some(detected) = detect_installed(&loaded.recipe.detect.commands, &augmented_path) {
        let msg = format!("{name} is already installed ({detected})");
        log_message(sink, Some(id), LogLevel::Info, &msg);
        if !selected_optional_ids.is_empty() {
            run_optional_packages(loaded, selected_optional_ids, sys_info, &augmented_path, sink)?;
        }
        emit_progress(sink, id, InstallStage::Completed, 100, msg);
        return Ok(());
    }

    // 2. Prerequisites
    emit_progress(
        sink,
        id,
        InstallStage::Prerequisites,
        25,
        format!("Checking prerequisites for {name}..."),
    );
    run_prerequisites(loaded, sys_info, driver, sink)?;

    // 3. Install
    emit_progress(
        sink,
        id,
        InstallStage::Installing,
        45,
        format!("Installing {name}..."),
    );
    run_install_step(loaded, sys_info, driver, downloader, sink, &augmented_path).await?;

    // 4. Auto-PATH
    emit_progress(
        sink,
        id,
        InstallStage::Verifying,
        85,
        format!("Configuring PATH for {name}..."),
    );
    configure_path(&loaded.recipe.post_install.add_to_path, &sys_info.os, driver, id, sink);

    // 5. Verify
    emit_progress(
        sink,
        id,
        InstallStage::Verifying,
        92,
        format!("Verifying {name} installation..."),
    );
    let refreshed_path = build_refreshed_path(&loaded.recipe.post_install.add_to_path, &sys_info.os, driver);
    verify_installation(
        &loaded.recipe.post_install.verify_command,
        &refreshed_path,
        id,
        name,
        sink,
    )?;

    if !selected_optional_ids.is_empty() {
        run_optional_packages(loaded, selected_optional_ids, sys_info, &refreshed_path, sink)?;
    }

    let done_msg = format!("{name} installed and verified successfully");
    log_message(sink, Some(id), LogLevel::Info, &done_msg);
    emit_progress(sink, id, InstallStage::Completed, 100, done_msg);
    Ok(())
}

fn run_optional_packages(
    loaded: &LoadedRecipe,
    selected_ids: &[String],
    sys_info: &SystemInfo,
    augmented_path: &str,
    sink: &dyn EventSink,
) -> Result<(), String> {
    let id = &loaded.recipe.id;
    let selected_set: HashSet<&str> = selected_ids.iter().map(String::as_str).collect();

    for pkg in &loaded.recipe.optional_packages {
        if !selected_set.contains(pkg.id.as_str()) {
            continue;
        }
        log_message(
            sink,
            Some(id),
            LogLevel::Info,
            format!("Installing optional package '{}' ({})...", pkg.name, pkg.id),
        );
        emit_progress(
            sink,
            id,
            InstallStage::Installing,
            95,
            format!("Installing {}...", pkg.name),
        );

        let res = run_shell_command_streaming(
            &pkg.install_command,
            &sys_info.os,
            &[("PATH", augmented_path)],
            Some(id),
            sink,
        );

        if let Err(err) = res {
            log_message(
                sink,
                Some(id),
                LogLevel::Warn,
                format!("Optional package '{}' failed: {err}", pkg.name),
            );
        }
    }

    Ok(())
}

pub(crate) fn detect_installed(commands: &[String], augmented_path: &str) -> Option<String> {
    let envs = [("PATH", augmented_path)];
    for cmd in commands {
        let Ok((bin, args)) = split_command_args(cmd) else {
            continue;
        };
        let arg_refs: Vec<&str> = args.iter().map(String::as_str).collect();
        if let Ok(capture) = run_capture(&bin, &arg_refs, &envs) {
            if capture.success {
                let output = if !capture.stdout.is_empty() {
                    capture.stdout
                } else {
                    capture.stderr
                };
                // Commands like `uv python list --only-installed` exit 0 with empty stdout when nothing is installed.
                if cmd.contains("list") && output.is_empty() {
                    continue;
                }
                let first_line = output.lines().next().unwrap_or("detected").trim();
                return Some(first_line.to_string());
            }
        }
    }
    None
}

fn run_prerequisites(
    loaded: &LoadedRecipe,
    sys_info: &SystemInfo,
    driver: &dyn OsDriver,
    sink: &dyn EventSink,
) -> Result<(), String> {
    let id = &loaded.recipe.id;

    for prereq_id in &loaded.recipe.prerequisites {
        if let Ok(prereq_recipe) = recipe_loader::get_recipe(prereq_id) {
            let path = build_augmented_path(&prereq_recipe.recipe.post_install.add_to_path, &sys_info.os);
            if detect_installed(&prereq_recipe.recipe.detect.commands, &path).is_none() {
                return Err(format!(
                    "Missing prerequisite '{prereq_id}' required by '{id}'"
                ));
            }
        }
    }

    if sys_info.os == "windows" {
        if let Some(script_path) = &loaded.extras.windows_preflight_script {
            log_message(
                sink,
                Some(id),
                LogLevel::Info,
                format!("Running preflight check '{script_path}'..."),
            );
            let script_content = recipe_loader::get_bundled_script(script_path)?;
            let temp_script_path =
                std::env::temp_dir().join(format!("code-env-preflight-{id}-{}.ps1", std::process::id()));
            std::fs::write(&temp_script_path, script_content)
                .map_err(|err| format!("Failed to stage preflight script '{script_path}': {err}"))?;
            let script_file = temp_script_path.to_string_lossy().into_owned();

            let ps_args = [
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
                script_file.as_str(),
            ];
            let check_res = run_streaming("powershell.exe", &ps_args, &[], Some(id), sink);
            let final_res = if let Err(err) = check_res {
                log_message(
                    sink,
                    Some(id),
                    LogLevel::Warn,
                    format!("Preflight check reported an issue ({err}); attempting elevated auto-fix..."),
                );
                driver.run_elevated(
                    "powershell.exe",
                    &[
                        "-NoProfile",
                        "-NonInteractive",
                        "-ExecutionPolicy",
                        "Bypass",
                        "-File",
                        script_file.as_str(),
                        "-AutoFix",
                    ],
                )
            } else {
                Ok(())
            };
            let _ = std::fs::remove_file(&temp_script_path);
            final_res?;
        }
    }

    Ok(())
}

async fn run_install_step(
    loaded: &LoadedRecipe,
    sys_info: &SystemInfo,
    driver: &dyn OsDriver,
    downloader: &Downloader,
    sink: &dyn EventSink,
    augmented_path: &str,
) -> Result<(), String> {
    let id = &loaded.recipe.id;

    match sys_info.os.as_str() {
        "windows" => {
            let win = loaded
                .recipe
                .install
                .windows
                .as_ref()
                .ok_or_else(|| format!("Recipe '{id}' has no Windows install configuration"))?;

            if win.method == "winget" {
                if let Some(pkg) = &win.package {
                    let args = [
                        "install",
                        "--id",
                        pkg.as_str(),
                        "--exact",
                        "--accept-package-agreements",
                        "--accept-source-agreements",
                        "--silent",
                    ];
                    let winget_result = if win.requires_admin {
                        log_message(
                            sink,
                            Some(id),
                            LogLevel::Info,
                            format!("Requesting UAC elevation to install {pkg} via winget..."),
                        );
                        driver.run_elevated("winget", &args)
                    } else {
                        run_streaming("winget", &args, &[("PATH", augmented_path)], Some(id), sink)
                    };

                    if let Err(err) = winget_result {
                        if is_winget_already_installed_error(&err) {
                            log_message(
                                sink,
                                Some(id),
                                LogLevel::Info,
                                format!("{pkg} is already installed via winget; continuing setup..."),
                            );
                        } else {
                            return Err(err);
                        }
                    }
                }
            } else if let Some(url) = &win.url {
                let dl = downloader
                    .download(url, win.sha256.as_deref())
                    .await?;
                log_message(
                    sink,
                    Some(id),
                    LogLevel::Info,
                    format!(
                        "Installer ready at '{}' (cache_hit={}, sha256={})",
                        dl.path.display(),
                        dl.cache_hit,
                        dl.sha256
                    ),
                );
                let installer_path = dl.path.to_string_lossy().to_string();
                if win.requires_admin {
                    driver.run_elevated(&installer_path, &[])?;
                } else {
                    run_streaming(&installer_path, &[], &[], Some(id), sink)?;
                }
            } else {
                return Err(format!(
                    "Recipe '{id}' Windows install method '{}' has no package or URL",
                    win.method
                ));
            }

            if let Some(post_cmd) = &loaded.extras.windows_post_setup_command {
                let post_path = build_refreshed_path(
                    &loaded.recipe.post_install.add_to_path,
                    &sys_info.os,
                    driver,
                );
                for segment in post_cmd.split("&&") {
                    let trimmed = segment.trim();
                    if trimmed.is_empty() {
                        continue;
                    }
                    let (bin, args) = split_command_args(trimmed)?;
                    let arg_refs: Vec<&str> = args.iter().map(String::as_str).collect();
                    run_streaming(
                        &bin,
                        &arg_refs,
                        &[("PATH", &post_path)],
                        Some(id),
                        sink,
                    )?;
                }
            }

            Ok(())
        }
        "linux" => {
            let linux = loaded
                .recipe
                .install
                .linux
                .as_ref()
                .ok_or_else(|| format!("Recipe '{id}' has no Linux install configuration"))?;

            let requires_admin = linux.requires_admin.unwrap_or(false);
            let raw_cmd = select_linux_command(linux, driver, requires_admin)
                .ok_or_else(|| format!("No compatible Linux install command found for '{id}'"))?;

            let expanded_cmd = expand_bundled_script_refs(&raw_cmd)?;

            if requires_admin {
                let clean_cmd = strip_sudo_prefixes(&expanded_cmd);
                log_message(
                    sink,
                    Some(id),
                    LogLevel::Info,
                    "Requesting privilege elevation via pkexec...",
                );
                driver.run_elevated("bash", &["-c", &clean_cmd])
            } else {
                run_streaming(
                    "bash",
                    &["-c", &expanded_cmd],
                    &[("PATH", augmented_path)],
                    Some(id),
                    sink,
                )
            }
        }
        other => Err(format!("Unsupported OS '{other}'")),
    }
}

fn select_linux_command(
    linux: &crate::models::LinuxInstall,
    driver: &dyn OsDriver,
    requires_admin: bool,
) -> Option<String> {
    if !requires_admin {
        if let Some(script) = &linux.script {
            return Some(script.clone());
        }
    }

    if driver.find_command_path("apt-get").is_some() {
        if let Some(cmd) = &linux.apt {
            return Some(cmd.clone());
        }
    }
    if driver.find_command_path("dnf").is_some() {
        if let Some(cmd) = &linux.dnf {
            return Some(cmd.clone());
        }
    }
    if driver.find_command_path("pacman").is_some() {
        if let Some(cmd) = &linux.pacman {
            return Some(cmd.clone());
        }
    }

    linux
        .script
        .clone()
        .or_else(|| linux.apt.clone())
        .or_else(|| linux.dnf.clone())
        .or_else(|| linux.pacman.clone())
}

fn expand_bundled_script_refs(cmd: &str) -> Result<String, String> {
    let mut result = cmd.to_string();
    let script_ref = "bash scripts/linux/setup_docker_group.sh";
    if result.contains(script_ref) {
        let bundled = recipe_loader::get_bundled_script("scripts/linux/setup_docker_group.sh")?;
        result = result.replace(script_ref, bundled);
    } else if result.trim() == "scripts/linux/setup_docker_group.sh" {
        let bundled = recipe_loader::get_bundled_script("scripts/linux/setup_docker_group.sh")?;
        result = bundled.to_string();
    }
    Ok(result)
}

fn strip_sudo_prefixes(cmd: &str) -> String {
    cmd.split("&&")
        .map(|part| {
            let trimmed = part.trim();
            trimmed.strip_prefix("sudo ").unwrap_or(trimmed).trim()
        })
        .collect::<Vec<_>>()
        .join(" && ")
}

fn configure_path(
    entries: &[String],
    os: &str,
    driver: &dyn OsDriver,
    recipe_id: &str,
    sink: &dyn EventSink,
) {
    for raw_dir in entries {
        let Some(expanded) = expand_os_path_entry(raw_dir, os) else {
            continue;
        };
        match driver.add_to_path(&expanded) {
            Ok(()) => {
                log_message(
                    sink,
                    Some(recipe_id),
                    LogLevel::Info,
                    format!("Ensured '{expanded}' is in PATH"),
                );
            }
            Err(err) => {
                log_message(
                    sink,
                    Some(recipe_id),
                    LogLevel::Warn,
                    format!("Could not add '{expanded}' to PATH: {err}"),
                );
            }
        }
    }
}

fn verify_installation(
    verify_command: &str,
    augmented_path: &str,
    recipe_id: &str,
    recipe_name: &str,
    sink: &dyn EventSink,
) -> Result<(), String> {
    let (bin, args) = split_command_args(verify_command)?;
    let arg_refs: Vec<&str> = args.iter().map(String::as_str).collect();
    let capture = run_capture(&bin, &arg_refs, &[("PATH", augmented_path)])?;

    if capture.success {
        let version_line = if !capture.stdout.is_empty() {
            capture.stdout.lines().next().unwrap_or("ok").to_string()
        } else {
            capture.stderr.lines().next().unwrap_or("ok").to_string()
        };
        log_message(
            sink,
            Some(recipe_id),
            LogLevel::Info,
            format!("Verified {recipe_name}: {version_line}"),
        );
        Ok(())
    } else {
        Err(format!(
            "Verification command '{verify_command}' failed for {recipe_name}: {}",
            if capture.stderr.is_empty() {
                capture.stdout
            } else {
                capture.stderr
            }
        ))
    }
}

fn expand_os_path_entry(raw: &str, os: &str) -> Option<String> {
    match os {
        "windows" => {
            if raw.starts_with("$HOME") || raw.starts_with('/') {
                return None;
            }
            let mut expanded = raw.to_string();
            for (token, var_name) in [
                ("%USERPROFILE%", "USERPROFILE"),
                ("%LOCALAPPDATA%", "LOCALAPPDATA"),
                ("%APPDATA%", "APPDATA"),
                ("%ProgramFiles%", "ProgramFiles"),
                ("%ProgramFiles(x86)%", "ProgramFiles(x86)"),
            ] {
                if let Ok(val) = std::env::var(var_name) {
                    expanded = expanded.replace(token, &val);
                }
            }
            if expanded.contains('*') {
                return Some(resolve_windows_wildcard_dir(&expanded).unwrap_or(expanded));
            }
            Some(expanded)
        }
        "linux" => {
            if raw.contains('\\') || raw.contains('%') || raw.contains(":\\") {
                return None;
            }
            let mut expanded = raw.to_string();
            if let Ok(home) = std::env::var("HOME") {
                expanded = expanded.replace("$HOME", &home);
            }
            if expanded.contains('*') {
                return Some(resolve_windows_wildcard_dir(&expanded).unwrap_or(expanded));
            }
            Some(expanded)
        }
        _ => None,
    }
}

fn resolve_windows_wildcard_dir(pattern: &str) -> Option<String> {
    let parts: Vec<&str> = pattern.split(['\\', '/']).collect();
    let wildcard_idx = parts.iter().position(|p| p.contains('*'))?;
    if wildcard_idx == 0 {
        return None;
    }
    let base_dir = parts[..wildcard_idx].join("\\");
    let segment_pattern = parts[wildcard_idx];
    let (prefix, suffix) = segment_pattern.split_once('*')?;

    let mut matches: Vec<String> = std::fs::read_dir(&base_dir)
        .ok()?
        .filter_map(Result::ok)
        .filter(|entry| entry.path().is_dir())
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            let lower = name.to_ascii_lowercase();
            if lower.starts_with(&prefix.to_ascii_lowercase())
                && lower.ends_with(&suffix.to_ascii_lowercase())
            {
                let mut full = vec![entry.path().to_string_lossy().into_owned()];
                full.extend(parts[wildcard_idx + 1..].iter().map(|s| (*s).to_string()));
                let joined = full.join("\\");
                std::path::Path::new(&joined).is_dir().then_some(joined)
            } else {
                None
            }
        })
        .collect();

    matches.sort();
    matches.pop()
}

fn is_winget_already_installed_error(err: &str) -> bool {
    // APPINSTALLER_CLI_ERROR_PACKAGE_ALREADY_INSTALLED (0x8A15002B = -1978335189)
    // APPINSTALLER_CLI_ERROR_NO_APPLICABLE_UPDATE_FOUND (0x8A150014 = -1978335212)
    err.contains("-1978335189") || err.contains("-1978335212")
}

pub(crate) fn build_augmented_path(extra_entries: &[String], os: &str) -> String {
    let sep = if os == "windows" { ";" } else { ":" };
    let current = std::env::var("PATH").unwrap_or_default();
    let mut parts: Vec<String> = extra_entries
        .iter()
        .filter_map(|entry| expand_os_path_entry(entry, os))
        .collect();
    if os == "windows" {
        if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
            let winget_links = format!(r"{}\Microsoft\WinGet\Links", local_app.trim().trim_end_matches(['\\', '/']));
            if !parts.iter().any(|p| p.eq_ignore_ascii_case(&winget_links)) {
                parts.push(winget_links);
            }
        }
    }
    if !current.is_empty() {
        parts.push(current);
    }
    parts.join(sep)
}

fn build_refreshed_path(extra_entries: &[String], os: &str, driver: &dyn OsDriver) -> String {
    let sep = if os == "windows" { ";" } else { ":" };
    let base = build_augmented_path(extra_entries, os);
    match driver.refresh_path_env() {
        Some(fresh) if !fresh.trim().is_empty() => format!("{base}{sep}{fresh}"),
        _ => base,
    }
}

/// Orders requested recipe IDs so prerequisites appear before dependents (preserving order otherwise).
pub fn order_recipes_by_prerequisites(recipe_ids: &[String]) -> Vec<String> {
    let mut unique = Vec::new();
    let mut seen = HashSet::new();
    for id in recipe_ids {
        if seen.insert(id.clone()) {
            unique.push(id.clone());
        }
    }

    let requested_set: HashSet<String> = unique.iter().cloned().collect();
    let mut deps_map: HashMap<String, Vec<String>> = HashMap::new();
    for id in &unique {
        let deps = recipe_loader::get_recipe(id)
            .map(|r| {
                r.recipe
                    .prerequisites
                    .into_iter()
                    .filter(|p| requested_set.contains(p))
                    .collect()
            })
            .unwrap_or_default();
        deps_map.insert(id.clone(), deps);
    }

    let mut ordered = Vec::with_capacity(unique.len());
    let mut visited = HashSet::new();
    let mut visiting = HashSet::new();

    fn visit(
        id: &str,
        deps_map: &HashMap<String, Vec<String>>,
        visited: &mut HashSet<String>,
        visiting: &mut HashSet<String>,
        ordered: &mut Vec<String>,
    ) {
        if visited.contains(id) || !visiting.insert(id.to_string()) {
            return;
        }
        if let Some(deps) = deps_map.get(id) {
            for dep in deps {
                visit(dep, deps_map, visited, visiting, ordered);
            }
        }
        visiting.remove(id);
        visited.insert(id.to_string());
        ordered.push(id.to_string());
    }

    for id in &unique {
        visit(id, &deps_map, &mut visited, &mut visiting, &mut ordered);
    }

    ordered
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::runner::RecordingEventSink;

    struct MockDriver {
        os: String,
    }

    impl OsDriver for MockDriver {
        fn get_system_info(&self) -> SystemInfo {
            SystemInfo {
                os: self.os.clone(),
                distro: Some("Ubuntu 24.04".to_string()),
                arch: "x86_64".to_string(),
                installed_tools: vec![],
            }
        }

        fn check_command_exists(&self, _cmd: &str) -> Option<String> {
            None
        }

        fn find_command_path(&self, _cmd: &str) -> Option<String> {
            None
        }

        fn add_to_path(&self, _dir: &str) -> Result<(), String> {
            Ok(())
        }

        fn run_elevated(&self, _cmd: &str, _args: &[&str]) -> Result<(), String> {
            Ok(())
        }
    }

    #[test]
    fn batch_continues_independent_items_when_one_fails() {
        let driver = MockDriver {
            os: "linux".to_string(),
        };
        let downloader = Downloader::default();
        let sink = RecordingEventSink::default();

        // `bad;recipe` fails validation, while `unknown_tool` is still processed independently.
        let ids = vec!["bad;recipe".to_string(), "unknown_tool".to_string()];
        let report = tauri::async_runtime::block_on(install_recipes(
            &ids,
            &driver,
            &downloader,
            &sink,
        ));

        assert_eq!(report.failed, vec!["bad;recipe", "unknown_tool"]);
        assert!(report.completed.is_empty());

        let progress = sink.progress.lock().unwrap();
        assert_eq!(progress.len(), 2);
        assert!(matches!(progress[0].stage, InstallStage::Failed));
        assert!(matches!(progress[1].stage, InstallStage::Failed));
    }

    #[test]
    fn strip_sudo_and_expand_paths_work_per_os() {
        assert_eq!(
            strip_sudo_prefixes("sudo apt-get update && sudo apt-get install -y git"),
            "apt-get update && apt-get install -y git"
        );
        assert!(expand_os_path_entry("C:\\Program Files\\Git\\cmd", "linux").is_none());
        assert!(expand_os_path_entry("$HOME/.local/bin", "windows").is_none());
    }
}
