pub mod doctor;
pub mod install;
pub mod scan;
pub mod updates;

use crate::core::engine::{build_augmented_path, detect_installed};
use crate::core::recipe_loader;
use crate::models::RecipeSummary;

#[tauri::command]
pub async fn list_recipes() -> Result<Vec<RecipeSummary>, String> {
    tauri::async_runtime::spawn_blocking(list_recipes_with_status)
        .await
        .map_err(|err| format!("Recipe scan task failed: {err}"))?
}

fn list_recipes_with_status() -> Result<Vec<RecipeSummary>, String> {
    let recipes = recipe_loader::list_recipes()?;
    let os = std::env::consts::OS;

    Ok(recipes
        .into_iter()
        .map(|loaded| {
            let augmented_path = build_augmented_path(&loaded.recipe.post_install.add_to_path, os);
            let detected = detect_installed(&loaded.recipe.detect.commands, &augmented_path);

            RecipeSummary {
                id: loaded.recipe.id,
                name: loaded.recipe.name,
                description: loaded.recipe.description,
                category: loaded.recipe.category,
                prerequisites: loaded.recipe.prerequisites,
                installed: detected.is_some(),
                installed_version: detected,
                optional_packages: loaded.recipe.optional_packages,
                latest_version: None,
                update_available: false,
                has_upgrade_command: loaded.recipe.upgrade_command.is_some(),
                has_uninstall_command: loaded.recipe.uninstall_command.is_some(),
                available_versions: loaded.recipe.available_versions,
            }
        })
        .collect())
}
