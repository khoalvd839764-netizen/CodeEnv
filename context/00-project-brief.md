# 00 — Project Brief (Tóm tắt dự án)

## Mục tiêu
Xây dựng ứng dụng Desktop đa nền tảng (**Linux & Windows**) tên **Code ENV**, cho phép lập trình viên và sinh viên IT tự động quét, tải, cài đặt và cấu hình hoàn chỉnh các môi trường lập trình (Python, C/C++, Docker, Git, Node...) chỉ với 1 click.

## Vấn đề cần giải quyết
- Người mới hoặc người vừa cài lại máy mất nhiều thời gian setup từng công cụ, dễ gặp lỗi `PATH`, thiếu compiler C/C++ (MinGW/GCC), hoặc kẹt ở bước bật WSL2 / phân quyền Docker.
- Các công cụ hiện có hoặc chỉ hỗ trợ Windows (UniGetUI, Laragon), hoặc thuần CLI khó dùng (mise, asdf, Devbox).

## Tech Stack đã chọn
- **Framework:** Hybrid Desktop — **Tauri** (hoặc tương đương nếu có quyết định đổi trong `03-handoff-status.md`).
- **Frontend (`src/`):** React + TypeScript + Tailwind CSS (chạy trong WebView).
- **Backend (`src-tauri/`):** Rust (chạy native trên OS, giao tiếp với Frontend qua Tauri IPC).
- **Cấu hình cài đặt (`recipes/`):** Data-driven bằng JSON/YAML.

## Nguyên tắc thiết kế cốt lõi
1. **Không hard-code logic cài đặt từng ngôn ngữ vào Rust/UI:** Mọi quy trình cài đặt phải định nghĩa qua `recipes/`.
2. **Tách biệt hệ điều hành:** Logic chung nằm ở `core/`, toàn bộ code đặc thù Windows/Linux nằm ở `os/`.
3. **An toàn & Minh bạch:** Luôn kiểm tra trước (`detect` / `prerequisites`), hiển thị log real-time khi cài, và kiểm tra lại (`verify`) sau khi cài xong.
