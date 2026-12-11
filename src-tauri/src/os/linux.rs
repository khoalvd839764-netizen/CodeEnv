use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::models::SystemInfo;
use crate::os::{probe_command_version, DockerHealthStatus, OsDriver, ToolPathCandidate};

/// Supported Linux package managers (MVP focuses on `Apt`; `Dnf` and `Pacman` are pre-wired).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PackageManager {
    Apt,
    Dnf,
    Pacman,
    Unknown,
}

impl PackageManager {
    /// Returns the non-interactive install command and prefix arguments for this package manager.
    pub fn install_prefix(self) -> Option<(&'static str, &'static [&'static str])> {
        match self {
            PackageManager::Apt => Some(("apt-get", &["install", "-y"])),
            PackageManager::Dnf => Some(("dnf", &["install", "-y"])),
            PackageManager::Pacman => Some(("pacman", &["-S", "--noconfirm"])),
            PackageManager::Unknown => None,
        }
    }
}

/// Linux implementation of [`OsDriver`].
#[derive(Debug, Default)]
pub struct LinuxDriver;

impl LinuxDriver {
    /// Creates a new [`LinuxDriver`].
    pub fn new() -> Self {
        Self
    }

    /// Detects the active Linux distribution name and package manager from `/etc/os-release`.
    pub fn detect_distro_and_pm(&self) -> (Option<String>, PackageManager) {
        let content = fs::read_to_string("/etc/os-release").unwrap_or_default();
        parse_os_release(&content)
    }

    /// Returns the detected Linux package manager (`apt` for Ubuntu/Debian, with `dnf`/`pacman` ready).
    pub fn detect_package_manager(&self) -> PackageManager {
        let (_, pm) = self.detect_distro_and_pm();
        if pm != PackageManager::Unknown {
            return pm;
        }

        for (bin, candidate) in [
            ("apt-get", PackageManager::Apt),
            ("dnf", PackageManager::Dnf),
            ("pacman", PackageManager::Pacman),
        ] {
            if self.find_command_path(bin).is_some() {
                return candidate;
            }
        }

        PackageManager::Unknown
    }
}

impl OsDriver for LinuxDriver {
    fn get_system_info(&self) -> SystemInfo {
        let (distro, _) = self.detect_distro_and_pm();
        SystemInfo {
            os: std::env::consts::OS.to_string(),
            distro,
            arch: std::env::consts::ARCH.to_string(),
            installed_tools: Vec::new(),
        }
    }

    fn check_command_exists(&self, cmd: &str) -> Option<String> {
        probe_command_version(cmd)
    }

    fn find_command_path(&self, cmd: &str) -> Option<String> {
        let output = Command::new("which").arg(cmd).output().ok()?;
        if !output.status.success() {
            return None;
        }
        let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if path.is_empty() {
            None
        } else {
            Some(path)
        }
    }

    fn find_all_command_paths(&self, cmd: &str) -> Vec<String> {
        let mut results = Vec::new();
        if let Ok(output) = Command::new("which").args(["-a", cmd]).output() {
            if output.status.success() {
                for line in String::from_utf8_lossy(&output.stdout).lines() {
                    let trimmed = line.trim();
                    if !trimmed.is_empty() && !results.iter().any(|existing| existing == trimmed) {
                        results.push(trimmed.to_string());
                    }
                }
            }
        }
        if results.is_empty() {
            if let Some(single) = self.find_command_path(cmd) {
                results.push(single);
            }
        }
        results
    }

    fn is_dir_in_persistent_path(&self, dir: &str) -> bool {
        let Ok(normalized) = normalize_path_dir(dir) else {
            return false;
        };

        if let Ok(env_path) = std::env::var("PATH") {
            let in_env = env_path
                .split(':')
                .map(|entry| entry.trim().trim_end_matches('/'))
                .any(|entry| !entry.is_empty() && entry == normalized);
            if in_env {
                return true;
            }
        }

        let Ok(home) = std::env::var("HOME").map(PathBuf::from) else {
            return false;
        };
        for name in [".bashrc", ".zshrc", ".profile"] {
            let path = home.join(name);
            if let Ok(content) = fs::read_to_string(&path) {
                if path_already_configured(&content, &normalized) {
                    return true;
                }
            }
        }

        false
    }

    fn candidate_tool_dirs(&self) -> Vec<ToolPathCandidate> {
        let Ok(home) = std::env::var("HOME") else {
            return Vec::new();
        };
        let home_trimmed = home.trim_end_matches('/');
        vec![
            ToolPathCandidate {
                issue_id: "path_local_bin",
                tool_id: "python",
                tool_label: "uv / Python (~/.local/bin)",
                dir: format!("{home_trimmed}/.local/bin"),
                binaries: &["uv", "python3", "python"],
            },
            ToolPathCandidate {
                issue_id: "path_fnm",
                tool_id: "nodejs",
                tool_label: "fnm (~/.local/share/fnm)",
                dir: format!("{home_trimmed}/.local/share/fnm"),
                binaries: &["fnm"],
            },
        ]
    }

    fn current_username(&self) -> Option<String> {
        if let Ok(user) = std::env::var("USER") {
            let trimmed = user.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
        let output = Command::new("id").args(["-un"]).output().ok()?;
        if !output.status.success() {
            return None;
        }
        let name = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if name.is_empty() {
            None
        } else {
            Some(name)
        }
    }

    fn check_docker_health(&self) -> DockerHealthStatus {
        let cli_installed = self.find_command_path("docker").is_some();

        let user_in_docker_group_active = Command::new("id")
            .args(["-nG"])
            .output()
            .ok()
            .filter(|out| out.status.success())
            .map(|out| {
                String::from_utf8_lossy(&out.stdout)
                    .split_whitespace()
                    .any(|group| group == "docker")
            })
            .unwrap_or(false);

        let user_in_docker_group_configured = if user_in_docker_group_active {
            true
        } else if let Some(username) = self.current_username() {
            Command::new("getent")
                .args(["group", "docker"])
                .output()
                .ok()
                .filter(|out| out.status.success())
                .map(|out| {
                    let line = String::from_utf8_lossy(&out.stdout);
                    parse_getent_group_members(&line)
                        .iter()
                        .any(|member| member == &username)
                })
                .unwrap_or(false)
        } else {
            false
        };

        let service_running = if self.find_command_path("systemctl").is_some() {
            Command::new("systemctl")
                .args(["is-active", "--quiet", "docker.service"])
                .status()
                .map(|status| status.success())
                .unwrap_or(false)
        } else if cli_installed {
            Command::new("docker")
                .arg("info")
                .output()
                .map(|out| out.status.success())
                .unwrap_or(false)
        } else {
            false
        };

        DockerHealthStatus {
            cli_installed,
            virtualization_enabled: true,
            wsl2_ready: true,
            user_in_docker_group_configured,
            user_in_docker_group_active,
            service_running,
        }
    }

    fn add_to_path(&self, dir: &str) -> Result<(), String> {
        let normalized = normalize_path_dir(dir)?;
        let home = std::env::var("HOME")
            .map(PathBuf::from)
            .map_err(|_| "Could not resolve HOME directory".to_string())?;

        let candidates = [".bashrc", ".zshrc", ".profile"];
        let mut target_files: Vec<PathBuf> = candidates
            .iter()
            .map(|name| home.join(name))
            .filter(|path| path.exists())
            .collect();

        if target_files.is_empty() {
            target_files.push(home.join(".profile"));
        }

        for file_path in target_files {
            append_path_idempotent(&file_path, &normalized)?;
        }

        Ok(())
    }

    fn run_elevated(&self, cmd: &str, args: &[&str]) -> Result<(), String> {
        if cmd.trim().is_empty() {
            return Err("Elevated command must not be empty".to_string());
        }
        if self.find_command_path("pkexec").is_none() {
            return Err(
                "pkexec is not available on this system; cannot request privilege elevation"
                    .to_string(),
            );
        }

        let output = Command::new("pkexec")
            .arg(cmd)
            .args(args)
            .output()
            .map_err(|err| format!("Failed to invoke pkexec for '{cmd}': {err}"))?;

        if output.status.success() {
            return Ok(());
        }

        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let code = output.status.code();
        match code {
            Some(126) => Err("Privilege elevation was cancelled by the user".to_string()),
            Some(127) => Err("pkexec authentication failed or command was not found".to_string()),
            _ => Err(format!(
                "Elevated command '{cmd}' failed (exit {:?}): {}",
                code,
                if stderr.is_empty() {
                    "no error output"
                } else {
                    &stderr
                }
            )),
        }
    }
}

fn parse_os_release(content: &str) -> (Option<String>, PackageManager) {
    let mut pretty_name: Option<String> = None;
    let mut name: Option<String> = None;
    let mut id = String::new();
    let mut id_like = String::new();

    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        if let Some((key, raw_val)) = trimmed.split_once('=') {
            let val = raw_val.trim().trim_matches('"').trim_matches('\'');
            match key.trim() {
                "PRETTY_NAME" => pretty_name = Some(val.to_string()),
                "NAME" => name = Some(val.to_string()),
                "ID" => id = val.to_ascii_lowercase(),
                "ID_LIKE" => id_like = val.to_ascii_lowercase(),
                _ => {}
            }
        }
    }

    let distro = pretty_name.or(name);
    let pm = classify_package_manager(&id, &id_like);
    (distro, pm)
}

fn classify_package_manager(id: &str, id_like: &str) -> PackageManager {
    let combined = format!("{id} {id_like}");
    let tokens: Vec<&str> = combined.split_whitespace().collect();

    if tokens
        .iter()
        .any(|t| matches!(*t, "ubuntu" | "debian" | "linuxmint" | "pop" | "elementary"))
    {
        PackageManager::Apt
    } else if tokens
        .iter()
        .any(|t| matches!(*t, "fedora" | "rhel" | "centos" | "rocky" | "almalinux"))
    {
        PackageManager::Dnf
    } else if tokens
        .iter()
        .any(|t| matches!(*t, "arch" | "manjaro" | "endeavouros"))
    {
        PackageManager::Pacman
    } else {
        PackageManager::Unknown
    }
}

fn parse_getent_group_members(line: &str) -> Vec<String> {
    // Format: `docker:x:998:alice,bob`
    let Some(members_field) = line.trim().split(':').nth(3) else {
        return Vec::new();
    };
    members_field
        .split(',')
        .map(str::trim)
        .filter(|member| !member.is_empty())
        .map(ToString::to_string)
        .collect()
}

fn normalize_path_dir(dir: &str) -> Result<String, String> {
    let trimmed = dir.trim();
    if trimmed.is_empty() {
        return Err("PATH directory must not be empty".to_string());
    }
    if trimmed.contains(['\n', '\r', '"']) {
        return Err("PATH directory contains invalid characters".to_string());
    }
    if trimmed == "/" {
        return Ok("/".to_string());
    }
    Ok(trimmed.trim_end_matches('/').to_string())
}

fn path_already_configured(content: &str, dir: &str) -> bool {
    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') || !trimmed.contains("PATH") {
            continue;
        }
        // Match `dir` bounded by shell/PATH delimiters so `/foo/bar` doesn't match `/foo/bar2`.
        for (idx, _) in trimmed.match_indices(dir) {
            let before = trimmed[..idx].chars().next_back();
            let after = trimmed[idx + dir.len()..].chars().next();
            let valid_before = matches!(before, Some('=' | ':' | '"' | '\'' | ' '));
            let valid_after = matches!(after, None | Some(':' | '"' | '\'' | ' '));
            if valid_before && valid_after {
                return true;
            }
        }
    }
    false
}

fn append_path_idempotent(file_path: &Path, dir: &str) -> Result<(), String> {
    let existing = if file_path.exists() {
        fs::read_to_string(file_path)
            .map_err(|err| format!("Failed to read '{}': {err}", file_path.display()))?
    } else {
        String::new()
    };

    if path_already_configured(&existing, dir) {
        return Ok(());
    }

    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(file_path)
        .map_err(|err| format!("Failed to open '{}' for writing: {err}", file_path.display()))?;

    let prefix = if existing.is_empty() || existing.ends_with('\n') {
        ""
    } else {
        "\n"
    };
    let snippet = format!("{prefix}# Added by Code ENV\nexport PATH=\"{dir}:$PATH\"\n");

    file.write_all(snippet.as_bytes())
        .map_err(|err| format!("Failed to write PATH to '{}': {err}", file_path.display()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_ubuntu_debian_fedora_arch() {
        let ubuntu = "PRETTY_NAME=\"Ubuntu 24.04.1 LTS\"\nID=ubuntu\nID_LIKE=debian\n";
        assert_eq!(
            parse_os_release(ubuntu),
            (Some("Ubuntu 24.04.1 LTS".to_string()), PackageManager::Apt)
        );

        let fedora = "NAME=\"Fedora Linux\"\nID=fedora\n";
        assert_eq!(
            parse_os_release(fedora),
            (Some("Fedora Linux".to_string()), PackageManager::Dnf)
        );

        let arch = "PRETTY_NAME=\"Arch Linux\"\nID=arch\n";
        assert_eq!(
            parse_os_release(arch),
            (Some("Arch Linux".to_string()), PackageManager::Pacman)
        );
    }

    #[test]
    fn append_path_is_idempotent() {
        let temp_dir = std::env::temp_dir().join(format!("code_env_test_{}", std::process::id()));
        fs::create_dir_all(&temp_dir).unwrap();
        let rc_file = temp_dir.join(".bashrc");

        append_path_idempotent(&rc_file, "/home/user/.local/bin").unwrap();
        append_path_idempotent(&rc_file, "/home/user/.local/bin").unwrap();

        let content = fs::read_to_string(&rc_file).unwrap();
        assert_eq!(content.matches("/home/user/.local/bin").count(), 1);

        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn parses_getent_docker_group_members() {
        assert_eq!(
            parse_getent_group_members("docker:x:998:alice,bob\n"),
            vec!["alice".to_string(), "bob".to_string()]
        );
        assert!(parse_getent_group_members("docker:x:998:\n").is_empty());
    }
}
