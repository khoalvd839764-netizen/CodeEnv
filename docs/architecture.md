# Kiến trúc hệ thống (Architecture)

## 1. Mô hình tổng quan: Hybrid Desktop (Tauri)

Ứng dụng sử dụng kiến trúc **Hybrid Desktop**:
- **Frontend (`src/`):** WebView chạy React + TypeScript, hiển thị giao diện và log cài đặt real-time.
- **Backend (`src-tauri/`):** Tiến trình native viết bằng Rust, giao tiếp với Frontend qua **IPC** (không qua Internet). Có toàn quyền thao tác hệ thống (chạy shell, tải file, đọc/ghi `PATH`, xin quyền Admin/Root).

```text
[Frontend UI (src/)]  <--- IPC --->  [Commands (commands/)]
                                             |
                                      [Core Engine (core/)]
                                       /              \
                         [Recipes (recipes/)]    [OS Driver (os/)]
                                                   /            \
                                            [windows.rs]     [linux.rs]
```

## 2. Phân tầng trách nhiệm

1. **`commands/` (IPC Layer):** Tiếp nhận yêu cầu từ UI (`scan`, `install`, `doctor`) và trả kết quả / stream event tiến độ.
2. **`core/` (Business Logic):** Đọc recipe, tải bộ cài, điều phối luồng `Check -> Prerequisites -> Install -> Verify`. Hoàn toàn độc lập với hệ điều hành.
3. **`os/` (OS Abstraction Layer):** Chuẩn hóa các thao tác đặc thù của từng OS thông qua một interface chung (`OsDriver`):
   - **Windows (`windows.rs`):** Quản lý `PATH` qua Windows Registry, gọi `winget` / `.exe` / `.msi`, nâng quyền qua UAC, kiểm tra WSL2.
   - **Linux (`linux.rs`):** Nhận diện distro (`apt`, `dnf`, `pacman`), cập nhật shell config (`~/.bashrc`, `~/.zshrc`), nâng quyền qua `pkexec`.
4. **`recipes/` (Data-driven):** Lưu định nghĩa cài đặt tách biệt khỏi code để dễ thêm ngôn ngữ mới hoặc cập nhật phiên bản.
