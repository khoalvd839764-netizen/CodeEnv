use std::path::Path;

use crate::core::runner::new_hidden_command;
use crate::models::SystemInfo;
use crate::os::{probe_command_version, DockerHealthStatus, OsDriver, ToolPathCandidate};

/// Windows implementation of [`OsDriver`].
#[derive(Debug, Default)]
pub struct WindowsDriver;

impl WindowsDriver {
    /// Creates a new [`WindowsDriver`].
    pub fn new() -> Self {
        Self
    }

    /// Checks whether WSL2 is available and initialized on this Windows host.
    pub fn check_wsl2_available(&self) -> bool {
        new_hidden_command("wsl.exe")
            .arg("--status")
            .output()
            .map(|out| out.status.success())
            .unwrap_or(false)
    }

    /// Checks whether hardware virtualization is enabled in firmware.
    pub fn check_virtualization_enabled(&self) -> bool {
        let script = "(Get-CimInstance Win32_Processor | Select-Object -First 1 -ExpandProperty VirtualizationFirmwareEnabled)";
        let Ok(output) = new_hidden_command("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .output()
        else {
            return false;
        };

        if !output.status.success() {
            return false;
        }
        String::from_utf8_lossy(&output.stdout)
            .trim()
            .eq_ignore_ascii_case("true")
    }

    /// Reads the persistent User `PATH` from `HKCU\Environment`.
    fn read_user_path(&self) -> Result<String, String> {
        let script = "[Environment]::GetEnvironmentVariable('Path', 'User')";
        let output = new_hidden_command("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .output()
            .map_err(|err| format!("Failed to read HKCU\\Environment Path: {err}"))?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
            return Err(format!("Failed to query User PATH: {stderr}"));
        }

        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    }

    /// Persists User `PATH` in `HKCU\Environment` and broadcasts `WM_SETTINGCHANGE`.
    fn write_user_path(&self, updated: &str) -> Result<(), String> {
        let script = "[Environment]::SetEnvironmentVariable('Path', $env:CODE_ENV_NEW_PATH, 'User')";
        let output = new_hidden_command("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .env("CODE_ENV_NEW_PATH", updated)
            .output()
            .map_err(|err| format!("Failed to update User PATH in Registry: {err}"))?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
            return Err(format!("Failed to persist User PATH: {stderr}"));
        }

        Ok(())
    }

    /// Checks whether Docker Desktop Windows service (`com.docker.service`) is running.
    fn check_docker_service_running(&self) -> bool {
        let script = "(Get-Service -Name 'com.docker.service' -ErrorAction SilentlyContinue).Status -eq 'Running'";
        let Ok(output) = new_hidden_command("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .output()
        else {
            return false;
        };

        output.status.success()
            && String::from_utf8_lossy(&output.stdout)
                .trim()
                .eq_ignore_ascii_case("true")
    }
}

impl OsDriver for WindowsDriver {
    fn get_system_info(&self) -> SystemInfo {
        SystemInfo {
            os: std::env::consts::OS.to_string(),
            distro: None,
            arch: std::env::consts::ARCH.to_string(),
            installed_tools: Vec::new(),
        }
    }

    fn check_command_exists(&self, cmd: &str) -> Option<String> {
        probe_command_version(cmd)
    }

    fn find_command_path(&self, cmd: &str) -> Option<String> {
        self.find_all_command_paths(cmd).into_iter().next()
    }

    fn find_all_command_paths(&self, cmd: &str) -> Vec<String> {
        let Ok(output) = new_hidden_command("where.exe").arg(cmd).output() else {
            return Vec::new();
        };
        if !output.status.success() {
            return Vec::new();
        }
        let mut results: Vec<String> = Vec::new();
        for line in String::from_utf8_lossy(&output.stdout).lines() {
            let trimmed = line.trim();
            if !trimmed.is_empty()
                && !results
                    .iter()
                    .any(|existing| existing.eq_ignore_ascii_case(trimmed))
            {
                results.push(trimmed.to_string());
            }
        }
        results
    }

    fn is_dir_in_persistent_path(&self, dir: &str) -> bool {
        let Ok(normalized) = normalize_windows_dir(dir) else {
            return false;
        };
        if let Ok(env_path) = std::env::var("PATH") {
            if contains_windows_path(&env_path, &normalized) {
                return true;
            }
        }
        self.read_user_path()
            .map(|user_path| contains_windows_path(&user_path, &normalized))
            .unwrap_or(false)
    }

    fn add_to_path(&self, dir: &str) -> Result<(), String> {
        let normalized = normalize_windows_dir(dir)?;
        let current = self.read_user_path()?;
        if contains_windows_path(&current, &normalized) {
            return Ok(());
        }

        let updated = append_windows_path(&current, &normalized);
        self.write_user_path(&updated)
    }

    fn prioritize_in_path(&self, dir: &str) -> Result<(), String> {
        let normalized = normalize_windows_dir(dir)?;
        let current = self.read_user_path()?;
        let updated = prepend_windows_path(&current, &normalized);
        self.write_user_path(&updated)
    }

    fn candidate_tool_dirs(&self) -> Vec<ToolPathCandidate> {
        let mut candidates = Vec::new();

        if let Ok(profile) = std::env::var("USERPROFILE") {
            let trimmed = profile.trim().trim_end_matches(['\\', '/']);
            if !trimmed.is_empty() {
                candidates.push(ToolPathCandidate {
                    issue_id: "path_local_bin",
                    tool_id: "python",
                    tool_label: "uv / Python (%USERPROFILE%\\.local\\bin)",
                    dir: format!(r"{trimmed}\.local\bin"),
                    binaries: &["uv.exe", "python.exe", "python3.exe"],
                });
            }
        }

        if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
            let trimmed = local_app_data.trim().trim_end_matches(['\\', '/']);
            if !trimmed.is_empty() {
                candidates.push(ToolPathCandidate {
                    issue_id: "path_fnm",
                    tool_id: "nodejs",
                    tool_label: "fnm (%LOCALAPPDATA%\\fnm_multishells)",
                    dir: format!(r"{trimmed}\fnm_multishells"),
                    binaries: &["fnm.exe"],
                });

                let winget_links = format!(r"{trimmed}\Microsoft\WinGet\Links");
                let mingw_candidates = [
                    winget_links,
                    r"C:\msys64\ucrt64\bin".to_string(),
                    r"C:\msys64\mingw64\bin".to_string(),
                    r"C:\mingw64\bin".to_string(),
                ];
                let detected_mingw = mingw_candidates
                    .iter()
                    .find(|dir| {
                        Path::new(dir).join("g++.exe").exists()
                            || Path::new(dir).join("gcc.exe").exists()
                    })
                    .cloned()
                    .unwrap_or_else(|| r"C:\mingw64\bin".to_string());

                candidates.push(ToolPathCandidate {
                    issue_id: "path_mingw_bin",
                    tool_id: "cpp",
                    tool_label: "MinGW / GCC (mingw/bin)",
                    dir: detected_mingw,
                    binaries: &["g++.exe", "gcc.exe"],
                });
            }
        }

        candidates.push(ToolPathCandidate {
            issue_id: "path_docker_bin",
            tool_id: "docker",
            tool_label: "Docker Desktop CLI",
            dir: r"C:\Program Files\Docker\Docker\resources\bin".to_string(),
            binaries: &["docker.exe"],
        });

        let vscode_user_bin = std::env::var("LOCALAPPDATA")
            .ok()
            .map(|p| format!(r"{}\Programs\Microsoft VS Code\bin", p.trim().trim_end_matches(['\\', '/'])))
            .filter(|dir| Path::new(dir).join("code.cmd").is_file());
        let vscode_system_bin = std::env::var("ProgramFiles")
            .ok()
            .map(|p| format!(r"{}\Microsoft VS Code\bin", p.trim().trim_end_matches(['\\', '/'])))
            .filter(|dir| Path::new(dir).join("code.cmd").is_file())
            .or_else(|| {
                let fallback = r"C:\Program Files\Microsoft VS Code\bin".to_string();
                Path::new(&fallback).join("code.cmd").is_file().then_some(fallback)
            });

        if let Some(vscode_dir) = vscode_user_bin.or(vscode_system_bin) {
            candidates.push(ToolPathCandidate {
                issue_id: "path_vscode_bin",
                tool_id: "vscode",
                tool_label: "Visual Studio Code CLI (code)",
                dir: vscode_dir,
                binaries: &["code.cmd"],
            });
        }

        candidates
    }

    fn current_username(&self) -> Option<String> {
        std::env::var("USERNAME")
            .ok()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
    }

    fn refresh_path_env(&self) -> Option<String> {
        let script = "[Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')";
        let output = new_hidden_command("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .output()
            .ok()?;

        if !output.status.success() {
            return None;
        }
        let raw = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if raw.is_empty() {
            None
        } else {
            Some(raw)
        }
    }

    fn check_docker_health(&self) -> DockerHealthStatus {
        let default_docker_exe = Path::new(r"C:\Program Files\Docker\Docker\resources\bin\docker.exe");
        let cli_installed =
            self.find_command_path("docker").is_some() || default_docker_exe.exists();

        DockerHealthStatus {
            cli_installed,
            virtualization_enabled: self.check_virtualization_enabled(),
            wsl2_ready: self.check_wsl2_available(),
            user_in_docker_group_configured: true,
            user_in_docker_group_active: true,
            service_running: self.check_docker_service_running(),
        }
    }

    fn run_elevated(&self, cmd: &str, args: &[&str]) -> Result<(), String> {
        if cmd.trim().is_empty() {
            return Err("Elevated command must not be empty".to_string());
        }

        let args_json = serde_json::to_string(args)
            .map_err(|err| format!("Failed to serialize elevated command arguments: {err}"))?;

        let script = r#"
$argList = @($env:CODE_ENV_ARGS_JSON | ConvertFrom-Json)
$params = @{
    FilePath = $env:CODE_ENV_CMD
    Verb     = 'RunAs'
    Wait     = $true
    PassThru = $true
}
if ($argList.Count -gt 0) {
    $params['ArgumentList'] = $argList
}
$proc = Start-Process @params
if ($null -eq $proc) {
    exit 1
}
exit $proc.ExitCode
"#;

        let resolved_cmd = if cmd.eq_ignore_ascii_case("winget") {
            self.find_command_path("winget").unwrap_or_else(|| {
                std::env::var("LOCALAPPDATA")
                    .ok()
                    .map(|p| format!(r"{}\Microsoft\WindowsApps\winget.exe", p.trim().trim_end_matches(['\\', '/'])))
                    .filter(|p| Path::new(p).is_file())
                    .unwrap_or_else(|| cmd.to_string())
            })
        } else {
            cmd.to_string()
        };

        let output = new_hidden_command("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .env("CODE_ENV_CMD", &resolved_cmd)
            .env("CODE_ENV_ARGS_JSON", &args_json)
            .output()
            .map_err(|err| format!("Failed to request UAC elevation for '{cmd}': {err}"))?;

        if output.status.success() {
            return Ok(());
        }

        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        Err(format!(
            "UAC elevated command '{cmd}' failed (exit {:?}): {}",
            output.status.code(),
            if stderr.is_empty() {
                "elevation cancelled or command returned non-zero exit code"
            } else {
                &stderr
            }
        ))
    }
}

fn normalize_windows_dir(dir: &str) -> Result<String, String> {
    let trimmed = dir.trim();
    if trimmed.is_empty() {
        return Err("PATH directory must not be empty".to_string());
    }
    if trimmed.contains(['\n', '\r', '\0']) {
        return Err("PATH directory contains invalid control characters".to_string());
    }
    // Keep drive root like `C:\` intact, otherwise strip trailing backslashes.
    if trimmed.len() == 3 && trimmed.ends_with(":\\") {
        return Ok(trimmed.to_string());
    }
    Ok(trimmed.trim_end_matches(['\\', '/']).to_string())
}

fn contains_windows_path(existing: &str, candidate: &str) -> bool {
    let normalized_candidate = candidate.trim().trim_end_matches(['\\', '/']);
    existing.split(';').any(|entry| {
        let normalized_entry = entry.trim().trim_end_matches(['\\', '/']);
        !normalized_entry.is_empty() && normalized_entry.eq_ignore_ascii_case(normalized_candidate)
    })
}

fn append_windows_path(existing: &str, dir: &str) -> String {
    let trimmed = existing.trim().trim_end_matches(';');
    if trimmed.is_empty() {
        dir.to_string()
    } else {
        format!("{trimmed};{dir}")
    }
}

fn prepend_windows_path(existing: &str, dir: &str) -> String {
    let normalized_dir = dir.trim().trim_end_matches(['\\', '/']);
    let mut entries = vec![dir.to_string()];
    for entry in existing.split(';') {
        let trimmed = entry.trim();
        let normalized_entry = trimmed.trim_end_matches(['\\', '/']);
        if !normalized_entry.is_empty() && !normalized_entry.eq_ignore_ascii_case(normalized_dir) {
            entries.push(trimmed.to_string());
        }
    }
    entries.join(";")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_path_matching_is_case_insensitive_and_idempotent() {
        let existing = r"C:\Windows\System32;C:\Users\dev\.local\bin\;D:\Tools";
        assert!(contains_windows_path(existing, r"c:\users\dev\.local\bin"));
        assert!(!contains_windows_path(existing, r"C:\Users\dev\.local\bin2"));
        assert_eq!(
            append_windows_path(existing, r"C:\Program Files\Git\cmd"),
            r"C:\Windows\System32;C:\Users\dev\.local\bin\;D:\Tools;C:\Program Files\Git\cmd"
        );
    }
}
