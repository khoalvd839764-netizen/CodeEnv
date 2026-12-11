# P2 — Recipes & Helper Scripts (MVP)

- **Mục tiêu:** Viết bộ cấu hình cài đặt chuẩn (`recipes/*.json`) và script phụ trợ (`scripts/`) cho các môi trường MVP.
- **Phụ thuộc:** P1 (cần khớp schema `models/recipe.rs`).
- **Thư mục sở hữu:** `recipes/`, `scripts/`.

## Checklist công việc
1. **`recipes/python.json`:** Cài đặt qua **`uv`** (`uv python install`), kèm `optional_packages` gợi ý (`jupyterlab`, `numpy`, `pandas`, `fastapi`, `ruff`) để người dùng tự chọn.
2. **`recipes/nodejs.json`:** Cài đặt qua **`fnm`**, hỗ trợ chọn version LTS và `optional_packages` (`pnpm`, `typescript`, `eslint`, `vite`).
3. **`recipes/cpp.json`:**
   - Windows: Hỗ trợ tùy chọn giữa **WinLibs (MinGW-w64)** (mặc định), **MSYS2**, hoặc **LLVM**.
   - Linux (`apt`): Cài `build-essential`, kèm `optional_packages` (`cmake`, `gdb`, `ninja`, `clang-format`).
4. **`recipes/docker.json`:**
   - Windows: Pre-flight check Virtualization + WSL2, cài Docker Desktop.
   - Linux (`apt`): Cài Docker Engine, chạy script thêm user vào group `docker` và enable service.
5. **`recipes/git.json` & `recipes/vscode.json`:** Cài Git và VS Code + danh sách extension phổ biến theo từng Profile.
6. **`recipes/profiles.json`:** Định nghĩa 3 gói lộ trình: *C/C++ Starter*, *Python & AI*, *Web & Docker*.
7. **`scripts/`:** Viết `scripts/windows/check_wsl2.ps1`, `scripts/windows/add_path.ps1`, `scripts/linux/setup_docker_group.sh`.

## Tiêu chí hoàn thành (Definition of Done)
- Toàn bộ file JSON hợp lệ theo `docs/recipe-spec.md`, mọi URL tải file đều dùng HTTPS.
