pub mod commands;
pub mod core;
pub mod models;
pub mod os;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            commands::scan::scan_system,
            commands::list_recipes,
            commands::install::install_envs,
            commands::doctor::run_doctor,
            commands::doctor::fix_issue,
            commands::updates::check_recipe_updates,
            commands::updates::upgrade_recipe,
            commands::updates::check_network,
            commands::updates::get_integrity_info,
            commands::updates::uninstall_recipe,
            commands::updates::install_recipe_version,
            commands::updates::setup_project_env,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Code ENV application");
}
