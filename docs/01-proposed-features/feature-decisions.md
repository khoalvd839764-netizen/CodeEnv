# Feature Decisions (Các quyết định chức năng đã chốt)

> Tổng hợp từ phiên phỏng vấn yêu cầu ngày 2026-12-12.

## 1. Chiến lược cài đặt ngôn ngữ
- **Quyết định:** Sử dụng trình quản lý hiện đại ở tầng user-space (**`uv`** cho Python, **`fnm`** cho Node.js).
- **Lý do & Tác động kỹ thuật:**
  - Tốc độ tải và cài đặt cực nhanh, không làm rác hệ thống gốc.
  - Dễ dàng hỗ trợ cài đặt và chuyển đổi nhiều phiên bản song song trên cả Windows và Linux.

## 2. Xử lý phụ thuộc hệ thống (Pre-flight & Auto-fix)
- **Quyết định:** Tự động kiểm tra và cài đặt luôn các phần phụ thuộc bắt buộc.
- **Chi tiết triển khai:**
  - **Windows (Docker):** Tự kiểm tra Virtualization & WSL2 -> tự động kích hoạt/cài WSL2 nếu thiếu trước khi cài Docker Desktop.
  - **Linux (Docker):** Tự động thêm user hiện tại vào group `docker` và enable systemd service sau khi cài Docker Engine.
  - **Bảo mật:** Vẫn phải thông qua cơ chế xin quyền chuẩn của OS (UAC trên Windows, `pkexec` trên Linux).

## 3. Profile lộ trình & Tích hợp IDE / Extensions
- **Quyết định:** Có sẵn các gói **Profile theo lộ trình** (C/C++, Python/AI, Web/Docker) và hỗ trợ **cài đặt các VS Code extension phổ biến** đi kèm.
- **Chi tiết triển khai:**
  - Cho phép cài VS Code (nếu chưa có) và chạy lệnh `code --install-extension <id>` cho từng gói:
    - *C/C++:* `ms-vscode.cpptools`, `ms-vscode.cmake-tools`
    - *Python:* `ms-python.python`, `charliermarsh.ruff`
    - *Docker / Chung:* `ms-azuretools.vscode-docker`, `eamodio.gitlens`

## 4. Tính năng nâng cao ưu tiên cho bản đầu tiên (MVP)
- **Quyết định:** Ưu tiên **Environment Doctor** ngay từ bản đầu tiên.
- **Phạm vi của Environment Doctor (v1):**
  - Quét và phát hiện thiếu/gãy biến môi trường `PATH`.
  - Phát hiện xung đột nhiều phiên bản (vd: Python cài qua `winget`/`apt` đụng với `uv` hoặc Microsoft Store alias `python.exe` trên Windows).
  - Kiểm tra trạng thái Docker daemon / quyền user và cung cấp nút **Auto-Fix**.

## 5. Bộ compiler C/C++ trên Windows
- **Quyết định:** Cho phép người dùng **tùy chọn** (mặc định gợi ý WinLibs/MinGW-w64 portable, có thêm lựa chọn MSYS2 hoặc LLVM/MSVC).

## 6. Phạm vi Linux Distro (MVP)
- **Quyết định:** Hỗ trợ và test kỹ **Ubuntu / Debian (`apt`)** cho MVP; kiến trúc `os/linux.rs` thiết kế mở sẵn để bổ sung `dnf` (Fedora) và `pacman` (Arch) ở Phase 2.

## 7. Xử lý lỗi & Cache tải về
- **Quyết định:** Khi cài hàng loạt, nếu 1 món bị lỗi (và không phải điều kiện tiên quyết của món khác) thì **bỏ qua để cài tiếp các món độc lập**, đồng thời **giữ lại cache file đã tải** để người dùng bấm Retry không phải tải lại từ đầu.

## 8. Ngôn ngữ giao diện (i18n)
- **Quyết định:** Hỗ trợ **song ngữ (Tiếng Anh + Tiếng Việt)** ngay từ đầu bằng file i18n JSON.

## 9. Phát hành & Tự cập nhật (Visibility & Auto-Update)
- **Quyết định:** Giữ mã nguồn **Private** (chưa công khai open-source) và tích hợp **Tauri Updater** để tự động kiểm tra & cập nhật phiên bản mới (có ký số xác thực gói update).

## 10. Tùy biến khi cài Ngôn ngữ & Gói lộ trình (Customizable Selection)
- **Tab "Setup Ngôn ngữ" (Language Setup):**
  - Khi người dùng bấm vào một ngôn ngữ để cài đặt, app sẽ mở bảng cấu hình gợi ý **các gói thư viện / công cụ đi kèm** (vd: Python gợi ý `jupyter`, `numpy`, `fastapi`...; C/C++ gợi ý `cmake`, `gdb`, `ninja`...).
  - **Bắt buộc cho phép người dùng tự tick chọn hoặc bỏ chọn** những gói họ thực sự cần trước khi cài (không ép cài toàn bộ).
- **Tab "Gói lộ trình" (Profiles / Roadmaps):**
  - Mỗi gói lộ trình (C/C++ Starter, Python & AI, Web & Docker) phải hiển thị đầy đủ danh sách thành phần bên trong (ngôn ngữ, thư viện, extension VS Code) dưới dạng checklist để người dùng **bỏ bớt hoặc chọn thêm đúng thứ họ cần**.

