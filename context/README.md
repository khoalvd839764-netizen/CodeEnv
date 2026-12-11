# AI Context & Handoff Guide

Thư mục `context/` chứa toàn bộ ngữ cảnh cốt lõi để nhiều AI Agent (hoặc lập trình viên) có thể **hiểu nhanh dự án, làm việc song song không xung đột, và bàn giao tiếp tục** mà không bị mất thông tin.

## Thứ tự đọc bắt buộc cho mọi AI mới vào dự án
1. **[00-project-brief.md](00-project-brief.md)** — Mục tiêu, đối tượng người dùng, tech stack và nguyên tắc cốt lõi.
2. **[01-system-boundaries.md](01-system-boundaries.md)** — Ranh giới module & contract giao tiếp (Frontend / Core / OS Driver / Recipes) để tránh sửa chéo gây lỗi.
3. **[02-conventions.md](02-conventions.md)** — Quy chuẩn code, bảo mật và xử lý lỗi trên Windows/Linux.
4. **[03-handoff-status.md](03-handoff-status.md)** — Trạng thái hiện tại: đã làm gì, đang kẹt ở đâu, việc cần làm tiếp theo.

## Nguyên tắc cập nhật
- Sau khi hoàn thành một task lớn hoặc thay đổi kiến trúc/interface, AI thực hiện **phải cập nhật lại `03-handoff-status.md`** trước khi kết thúc phiên.
- Nếu thêm contract IPC mới hoặc đổi schema `recipes/`, phải cập nhật đồng thời `01-system-boundaries.md` và `docs/recipe-spec.md`.
