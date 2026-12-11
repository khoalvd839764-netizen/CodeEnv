# P1 — Scaffold Tauri & Shared Contracts

- **Mục tiêu:** Khởi tạo project Tauri (React + TypeScript + Tailwind + Rust) chạy được ở chế độ dev, kèm cấu hình **Tauri Updater** và định nghĩa sẵn các kiểu dữ liệu IPC dùng chung.
- **Phụ thuộc:** Không (Làm đầu tiên).
- **Thư mục sở hữu:** `package.json`, `tsconfig.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src/types/index.ts`, `src-tauri/src/models/`.

## Checklist công việc
1. Khởi tạo Vite + React + TypeScript + Tailwind CSS ở root.
2. Khởi tạo `src-tauri/` (Tauri v2), cấu hình CSP nghiêm ngặt và plugin `updater` trong `tauri.conf.json`.
3. Định nghĩa các kiểu dữ liệu chung (phải khớp 1-1 giữa Rust `serde` và TypeScript `src/types/index.ts`):
   - `SystemInfo` (os, distro, arch, installed_tools)
   - `Recipe` & `RecipeSummary`
   - `InstallProgress` / `LogEvent`
   - `DiagnosticIssue` & `FixResult`
4. Tạo khung `commands/mod.rs` với các hàm stub trả dữ liệu mẫu để Frontend (`P6`) có thể phát triển song song ngay.

## Tiêu chí hoàn thành (Definition of Done)
- Chạy `npm run tauri dev` (hoặc `cargo check` trong `src-tauri/`) không báo lỗi compile.
