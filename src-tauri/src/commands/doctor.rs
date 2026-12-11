use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

use crate::core::recipe_loader;
use crate::models::{DiagnosticIssue, FixResult, IssueSeverity};
use crate::os::{get_driver, OsDriver, ToolPathCandidate};

/// Scans the host environment for `PATH`, Python version/alias, and Docker health issues.
#[tauri::command]
pub async fn run_doctor() -> Result<Vec<DiagnosticIssue>, String> {
    tauri::async_runtime::spawn_blocking(|| run_doctor_sync(get_driver().as_ref()))
        .await
        .map_err(|err| format!("Environment doctor task failed: {err}"))
}

/// Attempts an automated fix for `issue_id` and re-verifies the result.
#[tauri::command]
pub async fn fix_issue(issue_id: String) -> Result<FixResult, String> {
    let trimmed = issue_id.trim().to_string();
    if trimmed.is_empty() || trimmed.len() > 64 {
        return Err("Invalid diagnostic issue_id".to_string());
    }

    tauri::async_runtime::spawn_blocking(move || fix_issue_sync(&trimmed, get_driver().as_ref()))
        .await
        .map_err(|err| format!("Doctor fix task failed: {err}"))
}

pub(crate) fn run_doctor_sync(driver: &dyn OsDriver) -> Vec<DiagnosticIssue> {
    let mut issues = Vec::new();
    check_missing_tool_paths(driver, &mut issues);
    check_python_conflicts(driver, &mut issues);
    check_docker_health(driver, &mut issues);
    issues
}

pub(crate) fn fix_issue_sync(issue_id: &str, driver: &dyn OsDriver) -> FixResult {
    if let Some(candidate) = driver
        .candidate_tool_dirs()
        .into_iter()
        .find(|c| c.issue_id == issue_id)
    {
        return fix_missing_path_issue(issue_id, &candidate, driver);
    }

    match issue_id {
        "python_windows_store_alias" => fix_windows_store_python_alias(issue_id, driver),
        "docker_linux_group" | "docker_linux_service" => fix_linux_docker_issue(issue_id, driver),
        "docker_windows_wsl2" => fix_windows_wsl2_issue(issue_id, driver),
        "docker_windows_service" => fix_windows_docker_service_issue(issue_id, driver),
        "python_multiple_versions"
        | "docker_linux_group_relogin"
        | "docker_windows_virtualization" => FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: "Lỗi này cần thao tác thủ công theo hướng dẫn và không thể tự động sửa."
                .to_string(),
        },
        _ => FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: format!("Không nhận diện được mã lỗi '{issue_id}'."),
        },
    }
}

fn check_missing_tool_paths(driver: &dyn OsDriver, issues: &mut Vec<DiagnosticIssue>) {
    for candidate in driver.candidate_tool_dirs() {
        let dir_path = Path::new(&candidate.dir);
        let has_binary = candidate
            .binaries
            .iter()
            .any(|bin| dir_path.join(bin).is_file());

        if has_binary && !driver.is_dir_in_persistent_path(&candidate.dir) {
            issues.push(DiagnosticIssue {
                id: candidate.issue_id.to_string(),
                title: format!("Thiếu {} trong PATH", candidate.tool_label),
                description: format!(
                    "Đã phát hiện công cụ tại '{}' nhưng thư mục này chưa có trong PATH người dùng.",
                    candidate.dir
                ),
                severity: IssueSeverity::Warning,
                auto_fixable: true,
                related_tool: Some(candidate.tool_id.to_string()),
            });
        }
    }
}

fn check_python_conflicts(driver: &dyn OsDriver, issues: &mut Vec<DiagnosticIssue>) {
    let mut raw_paths = driver.find_all_command_paths("python3");
    for path in driver.find_all_command_paths("python") {
        if !raw_paths.iter().any(|existing| existing == &path) {
            raw_paths.push(path);
        }
    }

    let first_store_alias = driver
        .find_all_command_paths("python")
        .into_iter()
        .find(|p| is_windows_store_python_alias(p))
        .or_else(|| {
            driver
                .find_all_command_paths("python3")
                .into_iter()
                .find(|p| is_windows_store_python_alias(p))
        });

    let python_first_is_alias = driver
        .find_all_command_paths("python")
        .first()
        .is_some_and(|p| is_windows_store_python_alias(p));
    let python3_first_is_alias = driver
        .find_all_command_paths("python3")
        .first()
        .is_some_and(|p| is_windows_store_python_alias(p));

    if python_first_is_alias || python3_first_is_alias {
        let alias_path = first_store_alias.unwrap_or_else(|| {
            r"%LOCALAPPDATA%\Microsoft\WindowsApps\python.exe".to_string()
        });
        let real_dir = find_real_python_dir(driver, &raw_paths);
        let auto_fixable = real_dir.is_some();
        let description = if let Some(dir) = &real_dir {
            format!(
                "Microsoft Store alias ('{alias_path}') đang đứng trước Python/uv thật tại '{dir}' trong PATH. Có thể tự động đưa '{dir}' lên ưu tiên."
            )
        } else {
            format!(
                "Microsoft Store alias ('{alias_path}') đang chặn lệnh python. Hãy tắt App Execution Aliases trong Windows Settings hoặc cài Python qua uv."
            )
        };

        issues.push(DiagnosticIssue {
            id: "python_windows_store_alias".to_string(),
            title: "Microsoft Store Python alias đang chặn PATH".to_string(),
            description,
            severity: IssueSeverity::Error,
            auto_fixable,
            related_tool: Some("python".to_string()),
        });
    }

    let distinct_real_paths = collect_distinct_python_paths(&raw_paths);
    if distinct_real_paths.len() > 1 {
        let primary = &distinct_real_paths[0];
        let shadowed = distinct_real_paths[1..].join(", ");
        issues.push(DiagnosticIssue {
            id: "python_multiple_versions".to_string(),
            title: "Phát hiện nhiều phiên bản Python trong PATH".to_string(),
            description: format!(
                "Bản đang được ưu tiên là '{primary}', đè lên các bản khác: {shadowed}. Hãy kiểm tra thứ tự PATH hoặc dùng `uv` để quản lý phiên bản."
            ),
            severity: IssueSeverity::Warning,
            auto_fixable: false,
            related_tool: Some("python".to_string()),
        });
    }
}

fn check_docker_health(driver: &dyn OsDriver, issues: &mut Vec<DiagnosticIssue>) {
    let health = driver.check_docker_health();
    if !health.cli_installed {
        return;
    }

    let sys = driver.get_system_info();
    if sys.os == "windows" {
        if !health.virtualization_enabled {
            issues.push(DiagnosticIssue {
                id: "docker_windows_virtualization".to_string(),
                title: "Chưa bật Virtualization (VT-x / AMD-V) trong BIOS".to_string(),
                description: "Docker Desktop và WSL2 yêu cầu bật ảo hóa phần cứng trong BIOS/UEFI."
                    .to_string(),
                severity: IssueSeverity::Error,
                auto_fixable: false,
                related_tool: Some("docker".to_string()),
            });
        }

        if !health.wsl2_ready {
            issues.push(DiagnosticIssue {
                id: "docker_windows_wsl2".to_string(),
                title: "WSL2 chưa được bật hoặc chưa sẵn sàng".to_string(),
                description: "Docker Desktop trên Windows cần WSL2 hoạt động ổn định."
                    .to_string(),
                severity: IssueSeverity::Error,
                auto_fixable: health.virtualization_enabled,
                related_tool: Some("docker".to_string()),
            });
        }

        if !health.service_running {
            issues.push(DiagnosticIssue {
                id: "docker_windows_service".to_string(),
                title: "Docker Desktop service chưa chạy".to_string(),
                description: "Dịch vụ `com.docker.service` hiện không ở trạng thái Running."
                    .to_string(),
                severity: IssueSeverity::Warning,
                auto_fixable: true,
                related_tool: Some("docker".to_string()),
            });
        }
    } else {
        if !health.user_in_docker_group_configured {
            issues.push(DiagnosticIssue {
                id: "docker_linux_group".to_string(),
                title: "User hiện tại chưa thuộc group `docker`".to_string(),
                description: "Cần thêm user vào group `docker` để chạy Docker không cần sudo."
                    .to_string(),
                severity: IssueSeverity::Error,
                auto_fixable: true,
                related_tool: Some("docker".to_string()),
            });
        } else if !health.user_in_docker_group_active {
            issues.push(DiagnosticIssue {
                id: "docker_linux_group_relogin".to_string(),
                title: "Cần đăng nhập lại để kích hoạt group `docker`".to_string(),
                description: "User đã được thêm vào group `docker`, nhưng phiên hiện tại chưa cập nhật. Hãy đăng xuất/đăng nhập lại hoặc chạy `newgrp docker`."
                    .to_string(),
                severity: IssueSeverity::Warning,
                auto_fixable: false,
                related_tool: Some("docker".to_string()),
            });
        }

        if !health.service_running {
            issues.push(DiagnosticIssue {
                id: "docker_linux_service".to_string(),
                title: "Dịch vụ `docker.service` chưa hoạt động".to_string(),
                description: "Systemd unit `docker.service` hiện chưa active.".to_string(),
                severity: IssueSeverity::Error,
                auto_fixable: true,
                related_tool: Some("docker".to_string()),
            });
        }
    }
}

fn fix_missing_path_issue(
    issue_id: &str,
    candidate: &ToolPathCandidate,
    driver: &dyn OsDriver,
) -> FixResult {
    if let Err(err) = driver.add_to_path(&candidate.dir) {
        return FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: format!("Không thể thêm '{}' vào PATH: {err}", candidate.dir),
        };
    }

    if driver.is_dir_in_persistent_path(&candidate.dir) {
        FixResult {
            issue_id: issue_id.to_string(),
            success: true,
            message: format!(
                "Đã thêm '{}' vào PATH và xác minh thành công. Hãy mở terminal mới để áp dụng.",
                candidate.dir
            ),
        }
    } else {
        FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: format!(
                "Đã ghi '{}' nhưng kiểm tra lại vẫn chưa thấy trong cấu hình PATH.",
                candidate.dir
            ),
        }
    }
}

fn fix_windows_store_python_alias(issue_id: &str, driver: &dyn OsDriver) -> FixResult {
    let mut raw_paths = driver.find_all_command_paths("python3");
    raw_paths.extend(driver.find_all_command_paths("python"));

    let Some(real_dir) = find_real_python_dir(driver, &raw_paths) else {
        return FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: "Không tìm thấy bản Python/uv thật để ưu tiên trước Microsoft Store alias."
                .to_string(),
        };
    };

    if let Err(err) = driver.prioritize_in_path(&real_dir) {
        return FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: format!("Không thể ưu tiên '{real_dir}' trong PATH: {err}"),
        };
    }

    if driver.is_dir_in_persistent_path(&real_dir) {
        FixResult {
            issue_id: issue_id.to_string(),
            success: true,
            message: format!(
                "Đã đưa '{real_dir}' lên đầu User PATH (trước WindowsApps) và xác minh thành công."
            ),
        }
    } else {
        FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: format!("Đã cập nhật PATH nhưng kiểm tra lại chưa thấy '{real_dir}'."),
        }
    }
}

fn fix_linux_docker_issue(issue_id: &str, driver: &dyn OsDriver) -> FixResult {
    let script_content = match recipe_loader::get_bundled_script("scripts/linux/setup_docker_group.sh") {
        Ok(content) => content,
        Err(err) => {
            return FixResult {
                issue_id: issue_id.to_string(),
                success: false,
                message: format!("Không tìm thấy script cấu hình Docker: {err}"),
            };
        }
    };

    let temp_script = std::env::temp_dir().join(format!(
        "code_env_setup_docker_{}.sh",
        std::process::id()
    ));
    if let Err(err) = fs::write(&temp_script, script_content) {
        return FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: format!("Không thể tạo file script tạm: {err}"),
        };
    }

    let script_path = temp_script.to_string_lossy().to_string();
    let username = driver.current_username();
    let run_res = match username.as_deref() {
        Some(user) => driver.run_elevated("bash", &[&script_path, user]),
        None => driver.run_elevated("bash", &[&script_path]),
    };
    let _ = fs::remove_file(&temp_script);

    if let Err(err) = run_res {
        return FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: format!("Thực thi quyền quản trị thất bại: {err}"),
        };
    }

    let verified = driver.check_docker_health();
    let group_ok = verified.user_in_docker_group_configured;
    let service_ok = verified.service_running;

    match issue_id {
        "docker_linux_group" if group_ok => {
            let note = if verified.user_in_docker_group_active {
                "Group `docker` đã hoạt động."
            } else {
                "Hãy đăng xuất/đăng nhập lại hoặc chạy `newgrp docker` để phiên hiện tại nhận group mới."
            };
            FixResult {
                issue_id: issue_id.to_string(),
                success: true,
                message: format!("Đã thêm user vào group `docker` và xác minh thành công. {note}"),
            }
        }
        "docker_linux_service" if service_ok => FixResult {
            issue_id: issue_id.to_string(),
            success: true,
            message: "Đã bật và khởi động `docker.service` thành công.".to_string(),
        },
        _ => FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: format!(
                "Đã chạy script nhưng kiểm tra lại chưa đạt (group_ok={group_ok}, service_ok={service_ok})."
            ),
        },
    }
}

fn fix_windows_wsl2_issue(issue_id: &str, driver: &dyn OsDriver) -> FixResult {
    if let Err(err) = driver.run_elevated("wsl.exe", &["--install", "--no-distribution"]) {
        return FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: format!("Không thể cài đặt/bật WSL2 qua UAC: {err}"),
        };
    }

    let health = driver.check_docker_health();
    if health.wsl2_ready {
        FixResult {
            issue_id: issue_id.to_string(),
            success: true,
            message: "Đã bật WSL2 và xác minh sẵn sàng.".to_string(),
        }
    } else {
        FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: "Đã chạy lệnh bật WSL2 nhưng WSL2 chưa sẵn sàng ngay; có thể bạn cần khởi động lại Windows."
                .to_string(),
        }
    }
}

fn fix_windows_docker_service_issue(issue_id: &str, driver: &dyn OsDriver) -> FixResult {
    if let Err(err) = driver.run_elevated(
        "powershell.exe",
        &[
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            "Start-Service com.docker.service",
        ],
    ) {
        return FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: format!("Không thể khởi động Docker Desktop service qua UAC: {err}"),
        };
    }

    let health = driver.check_docker_health();
    if health.service_running {
        FixResult {
            issue_id: issue_id.to_string(),
            success: true,
            message: "Đã khởi động `com.docker.service` và xác minh đang chạy.".to_string(),
        }
    } else {
        FixResult {
            issue_id: issue_id.to_string(),
            success: false,
            message: "Đã thử khởi động `com.docker.service` nhưng dịch vụ vẫn chưa ở trạng thái Running."
                .to_string(),
        }
    }
}

fn is_windows_store_python_alias(path: &str) -> bool {
    let normalized = path.replace('/', "\\").to_ascii_lowercase();
    normalized.contains("\\microsoft\\windowsapps\\")
        && (normalized.ends_with("\\python.exe") || normalized.ends_with("\\python3.exe"))
}

fn parent_dir_any_os(path: &str) -> Option<String> {
    if let Some(idx) = path.rfind(['\\', '/']) {
        if idx > 0 {
            return Some(path[..idx].to_string());
        }
    }
    Path::new(path)
        .parent()
        .map(|p| p.to_string_lossy().to_string())
        .filter(|s| !s.is_empty())
}

fn find_real_python_dir(driver: &dyn OsDriver, raw_paths: &[String]) -> Option<String> {
    if let Some(real_exe) = raw_paths.iter().find(|p| !is_windows_store_python_alias(p)) {
        if let Some(parent) = parent_dir_any_os(real_exe) {
            return Some(parent);
        }
    }

    if let Some(uv_path) = driver.find_command_path("uv") {
        if let Some(parent) = parent_dir_any_os(&uv_path) {
            return Some(parent);
        }
    }

    driver
        .candidate_tool_dirs()
        .into_iter()
        .find(|c| {
            c.tool_id == "python"
                && c.binaries
                    .iter()
                    .any(|bin| Path::new(&c.dir).join(bin).is_file())
        })
        .map(|c| c.dir)
}

fn collect_distinct_python_paths(raw_paths: &[String]) -> Vec<String> {
    let mut seen: HashSet<PathBuf> = HashSet::new();
    let mut distinct = Vec::new();

    for raw in raw_paths {
        if is_windows_store_python_alias(raw) {
            continue;
        }
        let canonical = fs::canonicalize(raw).unwrap_or_else(|_| PathBuf::from(raw));
        if seen.insert(canonical) {
            distinct.push(raw.clone());
        }
    }

    distinct
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::SystemInfo;
    use crate::os::DockerHealthStatus;
    use std::sync::Mutex;

    struct MockDoctorDriver {
        os: &'static str,
        python_paths: Vec<String>,
        python3_paths: Vec<String>,
        candidates: Vec<ToolPathCandidate>,
        persistent_paths: Mutex<Vec<String>>,
        docker_health: Mutex<DockerHealthStatus>,
        elevated_calls: Mutex<Vec<String>>,
    }

    impl MockDoctorDriver {
        fn new(os: &'static str) -> Self {
            Self {
                os,
                python_paths: Vec::new(),
                python3_paths: Vec::new(),
                candidates: Vec::new(),
                persistent_paths: Mutex::new(Vec::new()),
                docker_health: Mutex::new(DockerHealthStatus::default()),
                elevated_calls: Mutex::new(Vec::new()),
            }
        }
    }

    impl OsDriver for MockDoctorDriver {
        fn get_system_info(&self) -> SystemInfo {
            SystemInfo {
                os: self.os.to_string(),
                distro: if self.os == "linux" {
                    Some("Ubuntu 24.04".to_string())
                } else {
                    None
                },
                arch: "x86_64".to_string(),
                installed_tools: Vec::new(),
            }
        }

        fn check_command_exists(&self, _cmd: &str) -> Option<String> {
            None
        }

        fn find_command_path(&self, cmd: &str) -> Option<String> {
            self.find_all_command_paths(cmd).into_iter().next()
        }

        fn find_all_command_paths(&self, cmd: &str) -> Vec<String> {
            match cmd {
                "python" => self.python_paths.clone(),
                "python3" => self.python3_paths.clone(),
                _ => Vec::new(),
            }
        }

        fn is_dir_in_persistent_path(&self, dir: &str) -> bool {
            self.persistent_paths
                .lock()
                .unwrap()
                .iter()
                .any(|p| p == dir)
        }

        fn add_to_path(&self, dir: &str) -> Result<(), String> {
            let mut guard = self.persistent_paths.lock().unwrap();
            if !guard.iter().any(|p| p == dir) {
                guard.push(dir.to_string());
            }
            Ok(())
        }

        fn prioritize_in_path(&self, dir: &str) -> Result<(), String> {
            let mut guard = self.persistent_paths.lock().unwrap();
            guard.retain(|p| p != dir);
            guard.insert(0, dir.to_string());
            Ok(())
        }

        fn candidate_tool_dirs(&self) -> Vec<ToolPathCandidate> {
            self.candidates.clone()
        }

        fn check_docker_health(&self) -> DockerHealthStatus {
            self.docker_health.lock().unwrap().clone()
        }

        fn current_username(&self) -> Option<String> {
            Some("devuser".to_string())
        }

        fn run_elevated(&self, cmd: &str, args: &[&str]) -> Result<(), String> {
            self.elevated_calls
                .lock()
                .unwrap()
                .push(format!("{cmd} {}", args.join(" ")));
            let mut health = self.docker_health.lock().unwrap();
            if self.os == "linux" {
                health.user_in_docker_group_configured = true;
                health.service_running = true;
            } else if cmd == "wsl.exe" {
                health.wsl2_ready = true;
            } else {
                health.service_running = true;
            }
            Ok(())
        }
    }

    #[test]
    fn detects_and_fixes_missing_tool_path() {
        let temp_dir = std::env::temp_dir().join(format!("code_env_doc_path_{}", std::process::id()));
        fs::create_dir_all(&temp_dir).unwrap();
        let uv_bin = temp_dir.join("uv");
        fs::write(&uv_bin, b"").unwrap();

        let mut driver = MockDoctorDriver::new("linux");
        driver.candidates.push(ToolPathCandidate {
            issue_id: "path_local_bin",
            tool_id: "python",
            tool_label: "uv / Python",
            dir: temp_dir.to_string_lossy().to_string(),
            binaries: &["uv"],
        });

        let issues = run_doctor_sync(&driver);
        assert!(issues.iter().any(|i| i.id == "path_local_bin" && i.auto_fixable));

        let fix = fix_issue_sync("path_local_bin", &driver);
        assert!(fix.success, "expected fix to succeed: {}", fix.message);

        let issues_after = run_doctor_sync(&driver);
        assert!(!issues_after.iter().any(|i| i.id == "path_local_bin"));

        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn detects_windows_store_alias_and_multiple_python_versions() {
        let mut driver = MockDoctorDriver::new("windows");
        driver.python_paths = vec![
            r"C:\Users\dev\AppData\Local\Microsoft\WindowsApps\python.exe".to_string(),
            r"C:\Users\dev\.local\bin\python.exe".to_string(),
            r"C:\Python311\python.exe".to_string(),
        ];

        let issues = run_doctor_sync(&driver);
        let alias_issue = issues
            .iter()
            .find(|i| i.id == "python_windows_store_alias")
            .expect("expected Windows Store alias issue");
        assert!(alias_issue.auto_fixable);
        assert!(issues.iter().any(|i| i.id == "python_multiple_versions"));

        let fix = fix_issue_sync("python_windows_store_alias", &driver);
        assert!(fix.success, "expected alias fix to succeed: {}", fix.message);
        assert!(driver.is_dir_in_persistent_path(r"C:\Users\dev\.local\bin"));
    }

    #[test]
    fn detects_and_fixes_linux_and_windows_docker_health() {
        let linux_driver = MockDoctorDriver::new("linux");
        *linux_driver.docker_health.lock().unwrap() = DockerHealthStatus {
            cli_installed: true,
            virtualization_enabled: true,
            wsl2_ready: true,
            user_in_docker_group_configured: false,
            user_in_docker_group_active: false,
            service_running: false,
        };

        let linux_issues = run_doctor_sync(&linux_driver);
        assert!(linux_issues.iter().any(|i| i.id == "docker_linux_group" && i.auto_fixable));
        assert!(linux_issues.iter().any(|i| i.id == "docker_linux_service" && i.auto_fixable));

        let linux_fix = fix_issue_sync("docker_linux_group", &linux_driver);
        assert!(linux_fix.success);
        assert!(!linux_driver.elevated_calls.lock().unwrap().is_empty());

        let win_driver = MockDoctorDriver::new("windows");
        *win_driver.docker_health.lock().unwrap() = DockerHealthStatus {
            cli_installed: true,
            virtualization_enabled: true,
            wsl2_ready: false,
            user_in_docker_group_configured: true,
            user_in_docker_group_active: true,
            service_running: false,
        };

        let win_issues = run_doctor_sync(&win_driver);
        assert!(win_issues.iter().any(|i| i.id == "docker_windows_wsl2" && i.auto_fixable));
        assert!(win_issues.iter().any(|i| i.id == "docker_windows_service" && i.auto_fixable));

        let wsl_fix = fix_issue_sync("docker_windows_wsl2", &win_driver);
        assert!(wsl_fix.success);
        let svc_fix = fix_issue_sync("docker_windows_service", &win_driver);
        assert!(svc_fix.success);
    }
}
