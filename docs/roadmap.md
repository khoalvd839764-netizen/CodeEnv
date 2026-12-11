# Lộ trình phát triển (Roadmap)

## Phase 1 — Core Engine & MVP
- [ ] Khởi tạo project Tauri (Rust + React/TS).
- [ ] Xây dựng `System Scanner`: nhận diện OS, Distro Linux, kiến trúc CPU (`x64`/`arm64`), các công cụ đã cài sẵn.
- [ ] Xây dựng `Runner` & `Downloader`: tải file có progress bar, chạy lệnh shell và stream log real-time lên UI.
- [ ] Triển khai 3 recipe đầu tiên: **Python** (`uv` / official), **C/C++** (MinGW/CMake trên Win, `build-essential`/GCC trên Linux), **Docker** (kèm check WSL2 trên Win / group `docker` trên Linux).
- [ ] Tự động thêm `PATH` và chạy lệnh verify sau khi cài.

## Phase 2 — UX, Presets & Doctor
- [ ] Xây dựng **Profiles / Presets** (gói *C/C++ Starter*, *Python/AI*, *Web/Backend*).
- [ ] Xây dựng **Environment Doctor**: phát hiện xung đột version, `PATH` bị thiếu/gãy, Docker daemon chưa chạy và hỗ trợ Auto-Fix.
- [ ] Quản lý nhiều phiên bản (Version Switcher) bằng giao diện.

## Phase 3 — Mở rộng & Đồng bộ
- [ ] **Export / Import Setup:** Xuất và nhập cấu hình môi trường qua file `.json`.
- [ ] **Clean Uninstall:** Gỡ cài đặt gọn gàng cả phần mềm và `PATH`.
- [ ] **Remote Recipes:** Đồng bộ danh sách recipe mới nhất từ GitHub.
