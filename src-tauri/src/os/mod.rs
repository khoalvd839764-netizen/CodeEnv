pub mod linux;
pub mod windows;

use crate::core::runner::run_capture;
use crate::models::SystemInfo;

/// Candidate tool directory that should be present in `PATH` when its binaries exist.
#[derive(Debug, Clone)]
pub struct ToolPathCandidate {
    pub issue_id: &'static str,
    pub tool_id: &'static str,
    pub tool_label: &'static str,
    pub dir: String,
    pub binaries: &'static [&'static str],
}

/// Cross-platform Docker health snapshot returned by [`OsDriver::check_docker_health`].
#[derive(Debug, Clone, Default)]
pub struct DockerHealthStatus {
    pub cli_installed: bool,
    pub virtualization_enabled: bool,
    pub wsl2_ready: bool,
    pub user_in_docker_group_configured: bool,
    pub user_in_docker_group_active: bool,
    pub service_running: bool,
}

/// OS abstraction layer for environment inspection, PATH management, and privilege elevation.
pub trait OsDriver: Send + Sync {
    /// Collects host OS, architecture, and Linux distribution (if applicable).
    fn get_system_info(&self) -> SystemInfo;

    /// Checks whether `cmd` is available on the system and returns its detected version string.
    fn check_command_exists(&self, cmd: &str) -> Option<String>;

    /// Resolves the full executable path for `cmd`, if present on `PATH`.
    fn find_command_path(&self, cmd: &str) -> Option<String>;

    /// Resolves all matching executable paths for `cmd` in `PATH` order.
    fn find_all_command_paths(&self, cmd: &str) -> Vec<String> {
        self.find_command_path(cmd).into_iter().collect()
    }

    /// Checks whether `dir` is already present in the current or persistent user `PATH`.
    fn is_dir_in_persistent_path(&self, _dir: &str) -> bool {
        false
    }

    /// Idempotently appends `dir` to the user's persistent `PATH`.
    fn add_to_path(&self, dir: &str) -> Result<(), String>;

    /// Ensures `dir` is placed with high priority in the user's persistent `PATH` (e.g. before WindowsApps).
    fn prioritize_in_path(&self, dir: &str) -> Result<(), String> {
        self.add_to_path(dir)
    }

    /// Returns platform-specific candidate tool directories to check for missing `PATH` entries.
    fn candidate_tool_dirs(&self) -> Vec<ToolPathCandidate> {
        Vec::new()
    }

    /// Inspects Docker prerequisites, group permissions, and daemon/service health.
    fn check_docker_health(&self) -> DockerHealthStatus {
        DockerHealthStatus::default()
    }

    /// Returns the current OS username when available.
    fn current_username(&self) -> Option<String> {
        None
    }

    /// Reads the latest system + user `PATH` from persistent OS storage (e.g. Windows Registry)
    /// so tools installed during the current session are immediately discoverable.
    fn refresh_path_env(&self) -> Option<String> {
        None
    }

    /// Executes `cmd` with elevated privileges (pkexec on Linux, UAC on Windows).
    fn run_elevated(&self, cmd: &str, args: &[&str]) -> Result<(), String>;
}

/// Returns the platform-specific [`OsDriver`] implementation.
pub fn get_driver() -> Box<dyn OsDriver> {
    #[cfg(target_os = "windows")]
    {
        Box::new(windows::WindowsDriver::new())
    }
    #[cfg(target_os = "linux")]
    {
        Box::new(linux::LinuxDriver::new())
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        compile_error!("Unsupported target OS: only Windows and Linux are supported");
    }
}

/// Runs `<cmd> --version` and extracts a clean version string if the command succeeds.
pub(crate) fn probe_command_version(cmd: &str) -> Option<String> {
    let capture = run_capture(cmd, &["--version"], &[]).ok()?;
    if !capture.success {
        return None;
    }

    let raw = if !capture.stdout.is_empty() {
        capture.stdout
    } else {
        capture.stderr
    };

    let first_line = raw.lines().find(|line| !line.trim().is_empty())?.trim();
    Some(extract_version_token(first_line).unwrap_or_else(|| first_line.to_string()))
}

/// Extracts the first semantic-like version token (e.g. `2.43.0`, `3.12.3`) from a version line.
fn extract_version_token(line: &str) -> Option<String> {
    for raw_token in line.split_whitespace() {
        let token = raw_token.trim_matches(|c: char| !c.is_ascii_alphanumeric() && c != '.');
        let token = token.strip_prefix('v').unwrap_or(token);
        let parts: Vec<&str> = token.split('.').collect();
        if parts.len() >= 2
            && parts
                .iter()
                .all(|part| !part.is_empty() && part.chars().all(|c| c.is_ascii_digit()))
        {
            return Some(token.to_string());
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::extract_version_token;

    #[test]
    fn extracts_common_version_formats() {
        assert_eq!(
            extract_version_token("git version 2.43.0"),
            Some("2.43.0".to_string())
        );
        assert_eq!(
            extract_version_token("Python 3.12.3"),
            Some("3.12.3".to_string())
        );
        assert_eq!(
            extract_version_token("gcc (Ubuntu 13.2.0-23ubuntu4) 13.2.0"),
            Some("13.2.0".to_string())
        );
        assert_eq!(
            extract_version_token("Docker version 27.3.1, build ce12230"),
            Some("27.3.1".to_string())
        );
        assert_eq!(
            extract_version_token("v22.22.1"),
            Some("22.22.1".to_string())
        );
    }
}
