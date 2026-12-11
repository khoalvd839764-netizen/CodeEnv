# Code ENV

Ứng dụng Desktop mã nguồn mở (Linux & Windows) xây dựng bằng **Tauri v2 + React + TypeScript + Rust**, giúp tự động quét, tải, cài đặt, cập nhật và chẩn đoán các môi trường lập trình (Python, Node.js, C/C++, Rust, Go, Java, .NET, Flutter, Docker, Git, VS Code...) chỉ với 1 click.

- **Giấy phép:** [MIT License](LICENSE)
- **Tác giả:** Lê Võ Đăng Khoa (Data Science and AI) — [khoadang.site](https://khoadang.site)
- **Repository:** [github.com/khoalvd839764-netizen/CodeEnv](https://github.com/khoalvd839764-netizen/CodeEnv)

## Khởi chạy phát triển (Development)

```bash
npm install
npm run tauri dev
```

Hoặc chạy giao diện với dữ liệu mô phỏng trên trình duyệt:

```bash
npm run dev
```

## Phát hành & Auto-Update

Mọi bản phát hành gắn tag `v*` (ví dụ `v0.1.1`) sẽ tự động build cho Linux & Windows qua GitHub Actions (`.github/workflows/release.yml`), ký số Ed25519 và tạo `latest.json` cho Tauri Updater.

## Tài liệu & Ngữ cảnh dự án

- [AI Context & Handoff Guide](context/README.md) — **Bắt đầu từ đây nếu bạn là AI Agent mới vào dự án**
- [Kiến trúc hệ thống](docs/architecture.md)
- [Lộ trình phát triển (Roadmap)](docs/roadmap.md)
- [Đặc tả Recipe (Recipe Spec)](docs/recipe-spec.md)
- [01 — Các chức năng đề xuất](docs/01-proposed-features/README.md)
- [02 — Bảo mật & Tính toàn vẹn](docs/02-security/README.md)
- [03 — Các gói công việc (Task Packets)](docs/03-task-packets/README.md)

## Cấu trúc thư mục

- `context/`: Ngữ cảnh bàn giao, ranh giới module và trạng thái hiện tại cho nhiều AI làm việc song song.
- `docs/`: Tài liệu thiết kế, kiến trúc và lộ trình.
- `recipes/`: File cấu hình (JSON/YAML) định nghĩa cách kiểm tra và cài đặt từng môi trường.
- `scripts/`: Các script hỗ trợ cho Windows và Linux.
- `src/`: Giao diện người dùng (Frontend - React/TypeScript).
- `src-tauri/`: Lõi xử lý hệ thống (Backend - Rust/Tauri).
