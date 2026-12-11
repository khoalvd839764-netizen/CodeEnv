# 01 — Proposed Features (Các chức năng đề xuất)

Thư mục này tổng hợp các chức năng đề xuất cho **Code ENV** và các quyết định thiết kế đã chốt qua phỏng vấn yêu cầu.

## Danh sách chức năng đề xuất

### 1. Core (MVP)
- **System Scanner:** Tự nhận diện OS (Windows / Linux Distro), kiến trúc CPU (`x64`/`arm64`), các công cụ đã cài và phiên bản hiện tại.
- **1-Click Install & Real-time Log:** Chọn nhiều môi trường cùng lúc, tải và cài tuần tự kèm terminal log trực tiếp.
- **Auto-PATH & Verify:** Tự động cấu hình biến môi trường `PATH` và chạy lệnh kiểm tra sau khi cài xong.

### 2. Smart & Killer Features
- **Pre-flight Check:** Kiểm tra điều kiện tiên quyết trước khi cài (vd: Virtualization/WSL2 cho Docker trên Windows, group `docker` trên Linux).
- **Profiles / Presets:** Gói cài nhanh theo mục đích (*C/C++ Starter*, *Python/AI*, *Web/Backend*).
- **Environment Doctor:** Khám và tự sửa lỗi môi trường (`PATH` gãy, xung đột nhiều bản Python, daemon chưa chạy).

### 3. Advanced (Phase sau)
- **Version Switcher:** Đổi qua lại giữa nhiều phiên bản ngôn ngữ (vd: Python 3.10 ↔ 3.12).
- **Export / Import Setup:** Xuất cấu hình máy ra `.json` để đồng bộ sang máy mới.
- **Clean Uninstall:** Gỡ cài đặt và dọn sạch `PATH`.
- **Remote Recipes:** Cập nhật danh sách recipe từ GitHub mà không cần update app.

---
*Trạng thái: Đã chốt phạm vi chức năng MVP. Xem chi tiết tại [feature-decisions.md](feature-decisions.md).*
