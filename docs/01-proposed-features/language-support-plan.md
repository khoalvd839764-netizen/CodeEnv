# Language Support Plan (Kế hoạch hỗ trợ Ngôn ngữ & Thư viện gợi ý)

Danh sách các ngôn ngữ lập trình phổ biến được chia thành 3 đợt tích hợp cho **Code ENV**. Khi người dùng bấm cài bất kỳ ngôn ngữ nào ở tab **Setup Ngôn ngữ**, app sẽ gợi ý kèm danh sách **thư viện/công cụ đi kèm** để người dùng **tự tick chọn hoặc bỏ bớt** theo đúng nhu cầu.

---

## Đợt 1 — MVP (Ưu tiên triển khai ngay)

| Ngôn ngữ | Công cụ cài chính | Gói thư viện / công cụ gợi ý đi kèm (cho phép tick chọn) |
| :--- | :--- | :--- |
| **Python** | `uv` | `pip`, `ipython`, `jupyterlab`, `numpy`, `pandas`, `fastapi`, `ruff` |
| **C / C++** | WinLibs / MSYS2 / LLVM (Win), GCC/Clang (Linux) | `cmake`, `gdb`, `ninja`, `make`, `clang-format` |
| **Node.js (JS/TS)** | `fnm` | `pnpm`, `typescript`, `tsx`, `eslint`, `prettier`, `vite` |

---

## Đợt 2 — Mở rộng Core

| Ngôn ngữ | Công cụ cài chính | Gói thư viện / công cụ gợi ý đi kèm |
| :--- | :--- | :--- |
| **Rust** | `rustup` | `clippy`, `rustfmt`, `cargo-watch`, `cargo-edit` |
| **Go (Golang)** | Official Archive | `gopls`, `delve` (debugger), `golangci-lint`, `air` |
| **Java** | Eclipse Temurin (OpenJDK) | `maven`, `gradle`, `spring-boot-cli` |
| **C# / .NET** | .NET SDK | `ef` (Entity Framework CLI), `dotnet-format` |
| **PHP** | PHP Binary + Composer | `composer`, `laravel/installer`, `phpunit` |

---

## Đợt 3 — Chuyên ngành & Mới nổi

| Ngôn ngữ | Công cụ cài chính | Gói thư viện / công cụ gợi ý đi kèm |
| :--- | :--- | :--- |
| **Dart / Flutter** | Flutter SDK | `flutter-doctor`, Android Command-line Tools |
| **Kotlin** | JDK + Kotlin Compiler | `gradle`, `ktlint` |
| **Zig** | Official Portable Archive | `zls` (Zig Language Server) |
| **Julia** | `juliaup` | `IJulia`, `Plots`, `DataFrames` |
| **R** | CRAN R (+ Rtools trên Win) | `tidyverse`, `ggplot2`, `rmarkdown` |
| **Lua** | Lua + LuaRocks | `luarocks`, `luacheck`, `stylua` |
| **Scala** | Coursier (`cs`) + JDK | `sbt`, `metals` |
| **Elixir / Erlang** | `mise` / Official | `hex`, `phoenix` |
| **Haskell** | `ghcup` | `cabal`, `stack`, `hls` (Haskell Language Server) |
| **Ruby** | RubyInstaller / `mise` | `bundler`, `rails`, `rubocop` |
| **Swift** | Swift Toolchain | `swift-format` |
| **Perl** | Strawberry Perl / `apt` | `cpanminus` |
