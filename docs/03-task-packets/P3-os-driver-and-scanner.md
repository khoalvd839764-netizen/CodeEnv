# P3 — OS Abstraction Layer & System Scanner

- **Mục tiêu:** Xây dựng tầng giao tiếp hệ điều hành (`OsDriver`) tách riêng Windows và Linux, cùng chức năng quét thông tin máy (`scan_system`).
- **Phụ thuộc:** P1.
- **Thư mục sở hữu:** `src-tauri/src/os/`, `src-tauri/src/commands/scan.rs`.

## Checklist công việc
1. Thiết kế trait `OsDriver` trong `src-tauri/src/os/mod.rs`:
   - `get_system_info() -> SystemInfo`
   - `check_command_exists(cmd: &str) -> Option<String>` (trả về version)
   - `add_to_path(dir: &str) -> Result<()>` (idempotent, không ghi trùng)
   - `run_elevated(cmd: &str, args: &[&str]) -> Result<()>`
2. Implement `windows.rs`:
   - Đọc/ghi User `PATH` qua Windows Registry (`HKCU\Environment`) + broadcast `WM_SETTINGCHANGE`.
   - Kiểm tra WSL2 & Virtualization.
   - Nâng quyền qua UAC khi cần.
3. Implement `linux.rs`:
   - Nhận diện distro (`apt` cho Ubuntu/Debian; mở sẵn cấu trúc cho `dnf`/`pacman`).
   - Thêm `PATH` an toàn vào `~/.bashrc` / `~/.zshrc` / `~/.profile`.
   - Nâng quyền qua `pkexec`.
4. Implement `commands/scan.rs` để quét danh sách tool đang có trên máy.

## Tiêu chí hoàn thành (Definition of Done)
- `scan_system` trả về chính xác OS, kiến trúc CPU, distro (trên Linux) và trạng thái cài đặt của Python, GCC, Docker, Git.
