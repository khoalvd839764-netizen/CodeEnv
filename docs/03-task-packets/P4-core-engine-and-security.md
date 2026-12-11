# P4 — Core Engine, Downloader & Security

- **Mục tiêu:** Xây dựng bộ máy thực thi cài đặt (`engine.rs`), tải file có cache + kiểm tra SHA-256, stream log real-time và đảm bảo tính toàn vẹn theo `docs/02-security/integrity-plan.md`.
- **Phụ thuộc:** P1, P2, P3.
- **Thư mục sở hữu:** `src-tauri/src/core/`, `src-tauri/src/commands/install.rs`.

## Checklist công việc
1. **`recipe_loader.rs`:** Nhúng `recipes/` và `scripts/` mặc định vào binary Rust (`include_str!`) để chống bị sửa đổi file cục bộ.
2. **`downloader.rs`:**
   - Chỉ chấp nhận URL `https://`.
   - Hỗ trợ **download cache** (lưu file đã tải để Retry nhanh khi rớt mạng).
   - Kiểm tra **SHA-256 checksum** trước khi giải nén/chạy; sai hash -> xóa file và báo lỗi.
3. **`runner.rs`:** Chạy lệnh bằng `Command::new(...).args([...])` (chống command injection), stream `stdout`/`stderr` real-time về Frontend qua Tauri events (`install://log`, `install://progress`).
4. **`engine.rs`:** Thực thi pipeline `Detect -> Prerequisites -> Install -> Auto-PATH -> Verify`. Nếu 1 món lỗi, **skip món lỗi** và tiếp tục các món độc lập khác.
5. **`commands/install.rs`:** Chỉ nhận `Vec<recipe_id>` từ Frontend (không nhận lệnh shell thô).

## Tiêu chí hoàn thành (Definition of Done)
- Cài đặt thành công thực tế ít nhất 1 recipe end-to-end (vd `python` qua `uv`) kèm stream log lên UI và verify ra version.
