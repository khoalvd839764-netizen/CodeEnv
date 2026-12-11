use std::collections::HashMap;

use tauri::AppHandle;

use crate::core::downloader::Downloader;
use crate::core::engine;
use crate::core::recipe_loader;
use crate::core::runner::TauriEventSink;
use crate::os;

/// Installs one or more environments identified strictly by bundled `recipe_id`s.
/// Rejects raw shell strings or invalid identifiers before any execution occurs.
#[tauri::command]
pub async fn install_envs(
    app: AppHandle,
    ids: Vec<String>,
    optional_packages: Option<HashMap<String, Vec<String>>>,
) -> Result<(), String> {
    if ids.is_empty() {
        return Ok(());
    }

    for id in &ids {
        if !recipe_loader::is_valid_recipe_id(id) {
            return Err(format!(
                "Invalid recipe id '{id}': only bundled recipe identifiers are permitted"
            ));
        }
    }

    let driver = os::get_driver();
    let downloader = Downloader::default();
    let sink = TauriEventSink::new(app);
    let opts = optional_packages.unwrap_or_default();

    let _report =
        engine::install_recipes_with_options(&ids, &opts, driver.as_ref(), &downloader, &sink)
            .await;
    Ok(())
}
