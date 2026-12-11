# 01 — System Boundaries & Module Contracts

Tài liệu này định nghĩa **ranh giới sở hữu** để nhiều AI có thể làm việc song song trên các phần khác nhau mà không đụng chạm code của nhau.

## Bản đồ phân chia công việc

| Khu vực | Thư mục | Trách nhiệm | Không được làm |
| :--- | :--- | :--- | :--- |
| **UI Agent** | `src/` | Giao diện, state UI, hiển thị log, gọi IPC qua `services/ipc.ts` | Không gọi trực tiếp shell/FS; không tự suy đoán cấu trúc OS |
| **IPC Layer** | `src-tauri/src/commands/` | Nhận request từ Frontend, validate input, gọi `core/`, emit event | Không chứa business logic phức tạp hay lệnh riêng của Win/Linux |
| **Core Engine** | `src-tauri/src/core/` | Đọc recipe, tải file, chạy pipeline `Check -> Prereq -> Install -> Verify` | Không viết `#[cfg(target_os)]` rải rác; phải gọi qua `os::OsDriver` |
| **OS Driver** | `src-tauri/src/os/` | Implement trait `OsDriver` cho `windows.rs` và `linux.rs` (PATH, quyền Admin, package manager) | Không chứa UI logic hay parse recipe |
| **Recipe Author** | `recipes/`, `scripts/` | Viết JSON/script cài đặt chuẩn cho từng công cụ (Python, C/C++, Docker...) | Không thay đổi schema nếu chưa cập nhật `models/recipe.rs` |

## Contract giao tiếp chính (IPC)
Frontend (`src/services/ipc.ts`) và Backend (`src-tauri/src/commands/`) giao tiếp qua các command chuẩn:
- `scan_system() -> SystemInfo`: Trả về OS, Distro, Arch, danh sách tool đã cài & version.
- `list_recipes() -> Vec<RecipeSummary>`: Trả về danh sách môi trường hỗ trợ từ `recipes/`.
- `install_envs(ids: Vec<String>) -> ()`: Chạy cài đặt tuần tự/song song, đẩy tiến độ qua event `install://progress` và `install://log`.
- `run_doctor() -> Vec<DiagnosticIssue>`: Kiểm tra lỗi `PATH`, xung đột version, quyền Docker.
- `fix_issue(issue_id: String) -> FixResult`: Tự động sửa lỗi đã phát hiện.
