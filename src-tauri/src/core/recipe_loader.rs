use std::collections::HashMap;

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::models::{Recipe, RecipeSummary};

const RECIPE_PYTHON: &str = include_str!("../../../recipes/python.json");
const RECIPE_NODEJS: &str = include_str!("../../../recipes/nodejs.json");
const RECIPE_CPP: &str = include_str!("../../../recipes/cpp.json");
const RECIPE_RUST: &str = include_str!("../../../recipes/rust.json");
const RECIPE_GO: &str = include_str!("../../../recipes/go.json");
const RECIPE_JAVA: &str = include_str!("../../../recipes/java.json");
const RECIPE_DOTNET: &str = include_str!("../../../recipes/dotnet.json");
const RECIPE_PHP: &str = include_str!("../../../recipes/php.json");
const RECIPE_FLUTTER: &str = include_str!("../../../recipes/flutter.json");
const RECIPE_KOTLIN: &str = include_str!("../../../recipes/kotlin.json");
const RECIPE_ZIG: &str = include_str!("../../../recipes/zig.json");
const RECIPE_JULIA: &str = include_str!("../../../recipes/julia.json");
const RECIPE_R: &str = include_str!("../../../recipes/r.json");
const RECIPE_LUA: &str = include_str!("../../../recipes/lua.json");
const RECIPE_SCALA: &str = include_str!("../../../recipes/scala.json");
const RECIPE_ELIXIR: &str = include_str!("../../../recipes/elixir.json");
const RECIPE_HASKELL: &str = include_str!("../../../recipes/haskell.json");
const RECIPE_RUBY: &str = include_str!("../../../recipes/ruby.json");
const RECIPE_SWIFT: &str = include_str!("../../../recipes/swift.json");
const RECIPE_PERL: &str = include_str!("../../../recipes/perl.json");
const RECIPE_DOCKER: &str = include_str!("../../../recipes/docker.json");
const RECIPE_GIT: &str = include_str!("../../../recipes/git.json");
const RECIPE_VSCODE: &str = include_str!("../../../recipes/vscode.json");
const RECIPES_PROFILES: &str = include_str!("../../../recipes/profiles.json");

const SCRIPT_LINUX_SETUP_DOCKER_GROUP: &str =
    include_str!("../../../scripts/linux/setup_docker_group.sh");
const SCRIPT_WINDOWS_ADD_PATH: &str = include_str!("../../../scripts/windows/add_path.ps1");
const SCRIPT_WINDOWS_CHECK_WSL2: &str = include_str!("../../../scripts/windows/check_wsl2.ps1");

/// Bundled recipe IDs in display order.
const BUNDLED_RECIPES: &[(&str, &str)] = &[
    ("python", RECIPE_PYTHON),
    ("nodejs", RECIPE_NODEJS),
    ("cpp", RECIPE_CPP),
    ("rust", RECIPE_RUST),
    ("go", RECIPE_GO),
    ("java", RECIPE_JAVA),
    ("dotnet", RECIPE_DOTNET),
    ("php", RECIPE_PHP),
    ("flutter", RECIPE_FLUTTER),
    ("kotlin", RECIPE_KOTLIN),
    ("zig", RECIPE_ZIG),
    ("julia", RECIPE_JULIA),
    ("r", RECIPE_R),
    ("lua", RECIPE_LUA),
    ("scala", RECIPE_SCALA),
    ("elixir", RECIPE_ELIXIR),
    ("haskell", RECIPE_HASKELL),
    ("ruby", RECIPE_RUBY),
    ("swift", RECIPE_SWIFT),
    ("perl", RECIPE_PERL),
    ("docker", RECIPE_DOCKER),
    ("git", RECIPE_GIT),
    ("vscode", RECIPE_VSCODE),
];

/// Bundled helper scripts indexed by their relative repository path.
const BUNDLED_SCRIPTS: &[(&str, &str)] = &[
    (
        "scripts/linux/setup_docker_group.sh",
        SCRIPT_LINUX_SETUP_DOCKER_GROUP,
    ),
    ("scripts/windows/add_path.ps1", SCRIPT_WINDOWS_ADD_PATH),
    ("scripts/windows/check_wsl2.ps1", SCRIPT_WINDOWS_CHECK_WSL2),
];

/// Extra recipe metadata used by the Core Engine without altering shared IPC `models::Recipe`.
#[derive(Debug, Clone, Deserialize)]
pub struct RecipeExtras {
    pub windows_post_setup_command: Option<String>,
    pub windows_preflight_script: Option<String>,
    pub extensions: Option<HashMap<String, Vec<String>>>,
}

/// A parsed bundled recipe paired with its raw JSON extras and SHA-256 digest.
#[derive(Debug, Clone)]
pub struct LoadedRecipe {
    pub recipe: Recipe,
    pub extras: RecipeExtras,
    pub sha256: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfileDefinition {
    pub id: String,
    pub name: String,
    pub description: String,
    pub recipes: Vec<String>,
    pub vscode_extensions: Vec<String>,
}

#[derive(Debug, Deserialize)]
struct ProfilesFile {
    profiles: Vec<ProfileDefinition>,
}

/// Computes the lowercase hex SHA-256 digest of a UTF-8 string.
pub fn sha256_hex(content: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(content.as_bytes());
    hex::encode(hasher.finalize())
}

/// Validates that a recipe ID contains only safe identifier characters (`a-z`, `0-9`, `-`, `_`).
pub fn is_valid_recipe_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 64
        && id
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-' || b == b'_')
}

/// Loads a single bundled recipe by `id` from the binary-embedded assets.
pub fn get_recipe(id: &str) -> Result<LoadedRecipe, String> {
    if !is_valid_recipe_id(id) {
        return Err(format!("Invalid recipe id '{id}'"));
    }

    let (_, raw_json) = BUNDLED_RECIPES
        .iter()
        .find(|(recipe_id, _)| *recipe_id == id)
        .ok_or_else(|| format!("Unknown recipe '{id}'"))?;

    parse_bundled_recipe(raw_json)
}

/// Loads all bundled recipes in canonical order.
pub fn list_recipes() -> Result<Vec<LoadedRecipe>, String> {
    BUNDLED_RECIPES
        .iter()
        .map(|(_, raw_json)| parse_bundled_recipe(raw_json))
        .collect()
}

/// Returns lightweight summaries of all bundled recipes.
pub fn list_recipe_summaries() -> Result<Vec<RecipeSummary>, String> {
    let recipes = list_recipes()?;
    Ok(recipes
        .into_iter()
        .map(|loaded| RecipeSummary {
            id: loaded.recipe.id,
            name: loaded.recipe.name,
            description: loaded.recipe.description,
            category: loaded.recipe.category,
            prerequisites: loaded.recipe.prerequisites,
            installed: false,
            installed_version: None,
            optional_packages: loaded.recipe.optional_packages,
            latest_version: None,
            update_available: false,
            has_upgrade_command: loaded.recipe.upgrade_command.is_some(),
            has_uninstall_command: loaded.recipe.uninstall_command.is_some(),
            available_versions: loaded.recipe.available_versions,
        })
        .collect())
}

/// Loads bundled installation profiles from `recipes/profiles.json`.
pub fn list_profiles() -> Result<Vec<ProfileDefinition>, String> {
    let parsed: ProfilesFile = serde_json::from_str(RECIPES_PROFILES)
        .map_err(|err| format!("Failed to parse bundled profiles.json: {err}"))?;
    Ok(parsed.profiles)
}

/// Retrieves a bundled helper script by its relative path (e.g. `scripts/linux/setup_docker_group.sh`).
pub fn get_bundled_script(relative_path: &str) -> Result<&'static str, String> {
    let normalized = relative_path.trim().trim_start_matches("./");
    BUNDLED_SCRIPTS
        .iter()
        .find(|(path, _)| *path == normalized)
        .map(|(_, content)| *content)
        .ok_or_else(|| format!("Unknown bundled script '{relative_path}'"))
}

fn parse_bundled_recipe(raw_json: &str) -> Result<LoadedRecipe, String> {
    let recipe: Recipe = serde_json::from_str(raw_json)
        .map_err(|err| format!("Failed to parse bundled recipe JSON: {err}"))?;

    let raw_value: serde_json::Value = serde_json::from_str(raw_json)
        .map_err(|err| format!("Failed to parse bundled recipe value: {err}"))?;

    let windows_val = raw_value.get("install").and_then(|i| i.get("windows"));
    let windows_post_setup_command = windows_val
        .and_then(|w| w.get("post_setup_command"))
        .and_then(|v| v.as_str())
        .map(ToString::to_string);
    let windows_preflight_script = windows_val
        .and_then(|w| w.get("preflight_script"))
        .and_then(|v| v.as_str())
        .map(ToString::to_string);
    let extensions = raw_value
        .get("extensions")
        .and_then(|v| serde_json::from_value::<HashMap<String, Vec<String>>>(v.clone()).ok());

    Ok(LoadedRecipe {
        recipe,
        extras: RecipeExtras {
            windows_post_setup_command,
            windows_preflight_script,
            extensions,
        },
        sha256: sha256_hex(raw_json),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn loads_all_bundled_recipes_and_profiles() {
        let recipes = list_recipes().expect("all bundled recipes should parse");
        assert_eq!(recipes.len(), 23);
        assert!(recipes.iter().all(|r| !r.sha256.is_empty()));

        for (id, raw_json) in BUNDLED_RECIPES {
            assert!(!raw_json.contains("http://"), "recipe '{id}' uses non-HTTPS URL");
            let val: serde_json::Value = serde_json::from_str(raw_json).expect("valid JSON");
            let cat = val.get("category").and_then(|c| c.as_str()).unwrap_or("");
            if cat == "language" || cat == "compiler" {
                let opts = val
                    .get("optional_packages")
                    .and_then(|o| o.as_array())
                    .expect("language recipe must define optional_packages array");
                assert!(!opts.is_empty(), "recipe '{id}' has empty optional_packages");
            }
        }

        let profiles = list_profiles().expect("bundled profiles should parse");
        assert_eq!(profiles.len(), 7);
    }

    #[test]
    fn loads_all_bundled_scripts() {
        assert!(get_bundled_script("scripts/linux/setup_docker_group.sh")
            .expect("docker group script")
            .contains("usermod -aG docker"));
        assert!(get_bundled_script("scripts/windows/check_wsl2.ps1")
            .expect("wsl2 script")
            .contains("wsl.exe"));
        assert!(get_bundled_script("scripts/windows/add_path.ps1")
            .expect("add_path script")
            .contains("WM_SETTINGCHANGE"));
    }

    #[test]
    fn rejects_unsafe_or_unknown_recipe_ids() {
        assert!(get_recipe("python").is_ok());
        assert!(get_recipe("../etc/passwd").is_err());
        assert!(get_recipe("python; rm -rf /").is_err());
        assert!(get_recipe("nonexistent").is_err());
    }
}
