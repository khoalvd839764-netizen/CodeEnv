# P5 — Environment Doctor & Auto-Fix

- **Mục tiêu:** Xây dựng công cụ khám và tự sửa lỗi môi trường lập trình (tính năng ưu tiên cho MVP).
- **Phụ thuộc:** P3, P4.
- **Thư mục sở hữu:** `src-tauri/src/commands/doctor.rs` (và helper trong `core/` hoặc `os/` nếu cần).

## Checklist công việc
1. **Kiểm tra `PATH`:** Phát hiện đường dẫn tool đã cài (như `uv`, `fnm`, `mingw/bin`) nhưng chưa có trong `PATH` -> đề xuất Auto-Fix.
2. **Kiểm tra xung đột Python:**
   - Windows: Phát hiện Microsoft Store alias (`%LOCALAPPDATA%\Microsoft\WindowsApps\python.exe`) đang chặn `uv`/Python thật.
   - Chung: Cảnh báo nếu có nhiều bản Python đè lên nhau trong `PATH`.
3. **Kiểm tra Docker Health:**
   - Windows: Kiểm tra WSL2 đã bật chưa, Docker Desktop service có đang chạy không.
   - Linux: Kiểm tra user hiện tại đã nằm trong group `docker` chưa và `docker.service` có active không.
4. **Cơ chế `fix_issue(issue_id)`:** Thực thi sửa tự động an toàn và trả về kết quả kiểm tra lại.

## Tiêu chí hoàn thành (Definition of Done)
- `run_doctor()` phát hiện đúng tối thiểu 3 loại lỗi (`PATH` thiếu, xung đột Python/Store alias, Docker chưa sẵn sàng) và `fix_issue()` sửa được tự động.
