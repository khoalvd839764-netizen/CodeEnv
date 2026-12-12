# 03 — Handoff Status (Trạng thái bàn giao)

> **Cập nhật lần cuối:** 2026-12-12

## 1. Trạng thái hiện tại (Current State)
- **Giai đoạn:** Hoàn thành **P1 — Scaffold Tauri v2 & Shared Contracts**, **P2 — Recipes & Helper Scripts (MVP)**, **P3 — OS Abstraction Layer & System Scanner**, **P4 — Core Engine, Downloader & Security**, **P5 — Environment Doctor & Auto-Fix**, và **P7 — Multi-Language Expansion (Đợt 2 & Đợt 3)**.
- **Đã hoàn thành:**
  - Chốt kiến trúc Hybrid Desktop (Tauri: React/TS + Rust) với thiết kế Recipe-based & OS Abstraction Layer.
  - Tạo cây thư mục chuẩn (`docs/`, `context/`, `recipes/`, `scripts/`, `src/`, `src-tauri/`).
  - Hoàn thiện tài liệu kiến trúc (`docs/architecture.md`), roadmap (`docs/roadmap.md`), đặc tả recipe (`docs/recipe-spec.md`) và bộ `context/` bàn giao cho nhiều AI.
  - Chốt các quyết định chức năng MVP tại `docs/01-proposed-features/feature-decisions.md`: dùng `uv`/`fnm`, tự động cài phụ thuộc hệ thống (WSL2, docker group), hỗ trợ Profile + cài VS Code extensions phổ biến, ưu tiên **Environment Doctor** ở bản đầu tiên, C/C++ trên Windows cho tùy chọn, Linux MVP tập trung `apt`, lỗi khi cài hàng loạt sẽ skip món lỗi + giữ cache Retry, giao diện song ngữ EN/VI (i18n), giữ repo **Private** và tích hợp **Tauri Updater**.
  - Hoàn thiện kế hoạch bảo mật & kiểm tra tính toàn vẹn tại `docs/02-security/integrity-plan.md` (Code Signing, Ed25519 cho Remote Recipes, SHA-256 downloader, khóa chặt Tauri IPC).
  - Chia nhỏ kế hoạch triển khai MVP thành 6 Task Packets độc lập tại `docs/03-task-packets/` (`P1` đến `P6`) để nhiều AI có thể làm song song.
  - Bổ sung kế hoạch danh sách ngôn ngữ 3 đợt (`docs/01-proposed-features/language-support-plan.md`) và cập nhật yêu cầu UX: tab **Setup Ngôn ngữ** gợi ý thư viện đi kèm bắt buộc cho phép chọn/bỏ chọn, và tab **Gói lộ trình** cho phép tùy biến bỏ bớt thành phần.
  - Tạo thêm gói **P7 (`docs/03-task-packets/P7-multi-language-expansion.md`)** để mở rộng toàn bộ ngôn ngữ lập trình Đợt 2 & 3.
  - **P1 (Scaffold & Contracts):**
    - Khởi tạo Frontend Vite + React + TypeScript (strict) + Tailwind CSS v4 (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/index.css`, `src/main.tsx`, `src/App.tsx`, `src/services/ipc.ts`).
    - Khởi tạo Backend Tauri v2 (`src-tauri/Cargo.toml`, `src-tauri/build.rs`, `src-tauri/tauri.conf.json` với CSP nghiêm ngặt + plugin `updater`, `src-tauri/capabilities/default.json`, `src-tauri/icons/icon.png`).
    - Định nghĩa kiểu dữ liệu IPC khớp 1-1 giữa `src/types/index.ts` và `src-tauri/src/models/` (`SystemInfo`, `InstalledTool`, `Recipe`, `RecipeSummary`, `InstallProgress`, `InstallStage`, `LogEvent`, `LogLevel`, `DiagnosticIssue`, `IssueSeverity`, `FixResult`).
    - Tạo các hàm stub IPC (`scan_system`, `list_recipes`, `install_envs`, `run_doctor`, `fix_issue`) trong `src-tauri/src/commands/mod.rs` và đăng ký tại `src-tauri/src/lib.rs`.
    - Kiểm tra `npm install && npm run build` (`tsc -b && vite build`) thành công không lỗi.
  - **P2 (Recipes & Helper Scripts):**
    - Tạo bộ recipe chuẩn khớp schema `src-tauri/src/models/recipe.rs`: `recipes/python.json` (`uv`), `recipes/nodejs.json` (`fnm` + LTS), `recipes/cpp.json` (Windows tùy chọn WinLibs mặc định / MSYS2 / LLVM; Linux `apt`/`dnf`/`pacman`), `recipes/docker.json`, `recipes/git.json`, `recipes/vscode.json` (kèm extension theo profile) và `recipes/profiles.json` (3 gói: *C/C++ Starter*, *Python & AI*, *Web & Docker*).
    - Tạo bộ script phụ trợ: `scripts/windows/check_wsl2.ps1`, `scripts/windows/add_path.ps1`, `scripts/linux/setup_docker_group.sh`.
    - Kiểm tra hợp lệ cú pháp JSON cho toàn bộ 7 file trong `recipes/` (mọi URL đều dùng `https://`) và cú pháp `bash -n` cho `scripts/linux/setup_docker_group.sh`.
  - **P3 (OS Driver & System Scanner):**
    - Thiết kế trait `OsDriver` (`get_system_info`, `check_command_exists`, `find_command_path`, `add_to_path`, `run_elevated`) và hàm chọn driver `get_driver()` dùng `#[cfg(target_os = "...")]` tại `src-tauri/src/os/mod.rs`.
    - Implement `LinuxDriver` (`src-tauri/src/os/linux.rs`): nhận diện distro & `PackageManager` (`Apt` cho Ubuntu/Debian, mở sẵn `Dnf`/`Pacman`), `add_to_path` idempotent vào `~/.bashrc`/`~/.zshrc`/`~/.profile`, nâng quyền qua `pkexec` (không lưu mật khẩu plaintext).
    - Implement `WindowsDriver` (`src-tauri/src/os/windows.rs`): đọc/ghi User `PATH` qua `HKCU\Environment` + broadcast `WM_SETTINGCHANGE`, kiểm tra WSL2 & Virtualization, nâng quyền qua UAC (`Start-Process -Verb RunAs`).
    - Implement `scan_system` (`src-tauri/src/commands/scan.rs`) quét OS, kiến trúc CPU, distro và trạng thái Python, GCC, Docker, Git; nối vào `src-tauri/src/commands/mod.rs` và `src-tauri/src/lib.rs`.
    - Kiểm tra `cargo check`, `cargo clippy --all-targets`, và `cargo test` (5/5 tests pass) thành công không lỗi/warning.
  - **P4 (Core Engine, Downloader & Security):**
    - Implement `src-tauri/src/core/recipe_loader.rs`: nhúng toàn bộ `recipes/` và `scripts/` mặc định vào binary bằng `include_str!`, kiểm tra hợp lệ `recipe_id` và tính SHA-256.
    - Implement `src-tauri/src/core/downloader.rs`: chỉ chấp nhận URL `https://`, hỗ trợ cache tải về để Retry nhanh, kiểm tra SHA-256 streaming và xóa ngay file sai hash.
    - Implement `src-tauri/src/core/runner.rs`: chạy lệnh bằng `Command::new(...).args([...])` (chống command injection), tách args không qua shell và stream `stdout`/`stderr` real-time qua `install://log` và `install://progress`.
    - Implement `src-tauri/src/core/engine.rs`: thực thi pipeline `Detect -> Prerequisites -> Install -> Auto-PATH -> Verify` hoàn toàn qua `os::OsDriver` (không dùng `#[cfg(target_os)]` trong `core/`), sắp xếp phụ thuộc và skip món lỗi/phụ thuộc để cài tiếp các món độc lập.
    - Implement `src-tauri/src/commands/install.rs` (chỉ nhận `Vec<recipe_id>` đã validate), nối vào `src-tauri/src/commands/mod.rs` (`list_recipes` dùng `recipe_loader`) và `src-tauri/src/lib.rs`.
    - Kiểm tra `cargo check`, `cargo clippy --all-targets`, và `cargo test` (15/15 tests pass) thành công không lỗi/warning.
  - **P5 (Environment Doctor & Auto-Fix):**
    - Bổ sung các helper kiểm tra/sửa lỗi vào `OsDriver` (`src-tauri/src/os/mod.rs`, `linux.rs`, `windows.rs`): `find_all_command_paths`, `is_dir_in_persistent_path`, `prioritize_in_path`, `candidate_tool_dirs`, `check_docker_health`, `current_username`.
    - Implement `src-tauri/src/commands/doctor.rs` (`run_doctor`, `fix_issue`): kiểm tra thiếu `PATH` (`uv`, `fnm`, `mingw/bin`, `docker`), xung đột Python (Microsoft Store alias trên Windows + nhiều bản Python đè nhau trong `PATH`), và Docker health (WSL2/Virtualization/`com.docker.service` trên Windows; group `docker` + `docker.service` trên Linux).
    - `fix_issue(issue_id)` thực thi sửa tự động an toàn (`OsDriver::add_to_path` idempotent, `prioritize_in_path`, `pkexec` chạy `scripts/linux/setup_docker_group.sh`, UAC cho WSL2/`com.docker.service`) và kiểm tra lại kết quả sau khi sửa.
    - Nối `commands::doctor::run_doctor` và `commands::doctor::fix_issue` vào `src-tauri/src/commands/mod.rs` và `src-tauri/src/lib.rs`.
    - Kiểm tra `cargo check`, `cargo clippy --all-targets -- -D warnings`, và `cargo test` (19/19 tests pass) thành công không lỗi/warning.
  - **P7 (Multi-Language Expansion — Đợt 2 & Đợt 3):**
    - Bổ sung đầy đủ 17 file `recipes/*.json` cho toàn bộ ngôn ngữ Đợt 2 (`rust.json`, `go.json`, `java.json`, `dotnet.json`, `php.json`) và Đợt 3 (`flutter.json`, `kotlin.json`, `zig.json`, `julia.json`, `r.json`, `lua.json`, `scala.json`, `elixir.json`, `haskell.json`, `ruby.json`, `swift.json`, `perl.json`).
    - Bổ sung `optional_packages` (với `default_selected`) cho toàn bộ ngôn ngữ Đợt 1 (`python.json`, `cpp.json`, `nodejs.json`), Đợt 2 và Đợt 3 để tab **Setup Ngôn ngữ** cho phép người dùng tick chọn/bỏ chọn.
    - Đăng ký đầy đủ 23 recipe vào `BUNDLED_RECIPES` (`include_str!`) trong `src-tauri/src/core/recipe_loader.rs` và bổ sung kiểm tra JSON/HTTPS/`optional_packages` trong unit test.
    - Kiểm tra hợp lệ cú pháp JSON toàn bộ 24 file trong `recipes/` (100% URL dùng `https://`), `cargo check`, `cargo clippy --all-targets -- -D warnings`, và `cargo test` (19/19 tests pass) thành công không lỗi/warning.
  - **UI & Browser Dev Mode / Error Handling:**
    - Tách tab **Setup Ngôn ngữ** (`src/pages/Languages.tsx`) chia theo 3 nhóm, hỗ trợ tick chọn `optional_packages`, và mở rộng **Gói lộ trình** (`recipes/profiles.json`, `src/pages/Profiles.tsx`) lên 7 track tùy biến từng thành phần.
    - Bọc toàn bộ IPC qua `src/services/ipc.ts` với `isTauri()`, `isUsingMock()`, `BackendUnavailableError`, `RustCommandError` và `classifyIpcError()`.
    - Thêm dữ liệu giả lập `src/services/mock.ts` (dynamic import trong nhánh `import.meta.env.DEV`, tree-shaken khỏi bản build production) khi chạy `npm run dev` trên trình duyệt; hỗ trợ tắt mock qua `VITE_USE_MOCK=false`.
    - Thêm `src/components/BackendOfflineNotice.tsx` và `src/components/ErrorBanner.tsx` (phân loại lỗi backend không khả dụng / lỗi Rust kèm nút xem chi tiết / lỗi không rõ), tách rõ trạng thái loading, rỗng và lỗi ở `Dashboard`, `Languages`, `Profiles`, `Doctor`, và vô hiệu hóa nút kiểm tra cập nhật trên `Settings` khi chạy ngoài Tauri.
    - Bổ sung nhận biết bản cập nhật mới cho ngôn ngữ/công cụ (`check_recipe_updates` qua `https://endoflife.date/api/...`, `upgrade_recipe` trong `src-tauri/src/commands/updates.rs`), hiển thị thông báo có bản mới trên `Dashboard` & badge ở `Sidebar`, và thiết kế lại tab **Setup Ngôn ngữ** (`src/pages/Languages.tsx`) theo bố cục 2 cột Master-Detail dễ lọc và dễ dùng hơn.
    - Bổ sung tab **Môi trường Dự án** (`src/pages/ProjectEnv.tsx`, `setup_project_env` trong `updates.rs`) cho phép chọn thư mục dự án, mục đích (**Web App**, **Machine Learning**, **Deep Learning**), ngôn ngữ/phiên bản và thư viện cô lập (`.venv` / `package.json`).
    - Bổ sung chức năng **Gỡ cài đặt** (`uninstall_recipe`) và **Tải nhiều phiên bản ngôn ngữ** (`install_recipe_version` với allowlist `available_versions` cho Python, Node.js, Rust, Go, Java, .NET) ngay trong tab **Setup Ngôn ngữ**.
- **Lưu ý môi trường máy hiện tại:**
  - `node` v22.22.1, `npm` 9.2.0, `rustc` 1.100.1, và `cargo` 1.100.1 (tại `~/.cargo/bin`) đã được cài đặt; `cargo check` trong `src-tauri/` đã chạy thành công.

## 2. Việc cần làm tiếp theo (Next Actions)
1. **Dựng UI Dashboard MVP (`P6`):** Hiển thị danh sách `EnvCard`, `ProfileSelector`, `DoctorPanel`, và khung `TerminalLog` real-time qua `src/services/ipc.ts`.

## 3. Các quyết định đang mở (Open Decisions)
- Chọn dùng **Tauri (Rust)** hay chuyển sang **Wails (Go)** tùy theo sở thích ngôn ngữ Backend của chủ dự án (hiện cấu trúc đang để mặc định theo Tauri).
- Quyết định dùng `uv` làm mặc định cho Python hay cài trực tiếp Python installer qua `winget`/`apt`.
