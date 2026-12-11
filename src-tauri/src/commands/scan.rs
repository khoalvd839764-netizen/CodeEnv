use crate::models::{InstalledTool, SystemInfo};
use crate::os::{get_driver, OsDriver};

struct ToolProbe {
    id: &'static str,
    name: &'static str,
    commands: &'static [&'static str],
}

const CORE_TOOLS: &[ToolProbe] = &[
    ToolProbe {
        id: "python",
        name: "Python",
        commands: &["python3", "python"],
    },
    ToolProbe {
        id: "gcc",
        name: "GCC",
        commands: &["gcc"],
    },
    ToolProbe {
        id: "docker",
        name: "Docker",
        commands: &["docker"],
    },
    ToolProbe {
        id: "git",
        name: "Git",
        commands: &["git"],
    },
];

/// Scans host OS, CPU architecture, Linux distro, and installed core development tools.
#[tauri::command]
pub async fn scan_system() -> Result<SystemInfo, String> {
    tauri::async_runtime::spawn_blocking(scan_system_sync)
        .await
        .map_err(|err| format!("System scan task failed: {err}"))
}

fn scan_system_sync() -> SystemInfo {
    let driver = get_driver();
    let mut info = driver.get_system_info();
    info.installed_tools = probe_tools(driver.as_ref(), CORE_TOOLS);
    info
}

fn probe_tools(driver: &dyn OsDriver, specs: &[ToolProbe]) -> Vec<InstalledTool> {
    let mut installed = Vec::new();

    for spec in specs {
        for &cmd in spec.commands {
            let version = driver.check_command_exists(cmd);
            let path = driver.find_command_path(cmd);

            if version.is_some() || path.is_some() {
                installed.push(InstalledTool {
                    id: spec.id.to_string(),
                    name: spec.name.to_string(),
                    version,
                    path,
                });
                break;
            }
        }
    }

    installed
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scan_system_sync_returns_valid_os_and_arch() {
        let info = scan_system_sync();
        assert_eq!(info.os, std::env::consts::OS);
        assert_eq!(info.arch, std::env::consts::ARCH);
        if cfg!(target_os = "linux") {
            assert!(info.distro.is_some());
        }
    }
}
