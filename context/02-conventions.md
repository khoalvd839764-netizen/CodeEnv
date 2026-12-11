# 02 — Conventions & Security Rules

## 1. Quy chuẩn Code & Đặt tên
- **TypeScript (`src/`):** Strict mode. Component dùng `PascalCase.tsx`, service/helper dùng `camelCase.ts`. Mọi kiểu dữ liệu IPC tập trung trong `src/types/index.ts`.
- **Rust (`src-tauri/`):** Tuân thủ `clippy`. Tên file/module dùng `snake_case.rs`. Lỗi trả về Frontend phải chuyển thành chuỗi/struct dễ hiểu (không `unwrap()` gây crash app).
- **Recipes (`recipes/`):** Tên file dùng `lowercase.json` (vd: `python.json`, `cpp.json`, `docker.json`).

## 2. Quy tắc Xử lý Hệ điều hành & Bảo mật
- **Tuyệt đối không lưu hoặc nhận mật khẩu `sudo` dạng plaintext trong app.**
  - Trên **Linux**, dùng `pkexec` để hệ điều hành tự hiện hộp thoại xác thực chuẩn.
  - Trên **Windows**, chỉ yêu cầu UAC elevation khi tác vụ bắt buộc (vd: cài Docker Desktop, bật WSL2); ưu tiên cài vào User-space nếu có thể.
- **Không chạy lệnh mù quáng:**
  - Mọi file tải về từ Internet nên hỗ trợ kiểm tra checksum (SHA256) trong `downloader.rs` nếu recipe có khai báo.
  - Luôn trích xuất và chuẩn hóa `stdout` / `stderr` để stream về UI cho người dùng quan sát.
- **Biến môi trường (`PATH`):**
  - Không ghi đè toàn bộ `PATH` cũ; luôn kiểm tra trùng lặp trước khi nối thêm đường dẫn mới.
  - Trên Windows sửa User `PATH` trong Registry (`HKCU\Environment`) và broadcast `WM_SETTINGCHANGE`.
  - Trên Linux append có kiểm tra idempotent (không thêm trùng dòng) vào `~/.bashrc` / `~/.zshrc` / `~/.profile`.
