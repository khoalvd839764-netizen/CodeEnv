# P7 — Multi-Language Expansion (Mở rộng đa ngôn ngữ Đợt 2 & Đợt 3)

- **Mục tiêu:** Bổ sung đầy đủ `recipes/*.json` (kèm `optional_packages`) và hỗ trợ nhận diện/cài đặt cho toàn bộ các ngôn ngữ lập trình phổ biến thuộc **Đợt 2 & Đợt 3** trong [language-support-plan.md](../01-proposed-features/language-support-plan.md).
- **Phụ thuộc:** P2, P4 (sau khi hệ thống Core Engine & Recipe MVP đã chạy ổn định).
- **Thư mục sở hữu:** `recipes/`, `scripts/` (và cập nhật `include_str!` / danh sách recipe trong `core/recipe_loader.rs` nếu chưa tự quét động).

## Checklist công việc

### 1. Đợt 2 — Core Expansion
- **`recipes/rust.json`:** Cài qua `rustup`, kèm `optional_packages` (`clippy`, `rustfmt`, `cargo-watch`, `cargo-edit`).
- **`recipes/go.json`:** Cài Go official archive/installer + auto-`PATH`, kèm `optional_packages` (`gopls`, `delve`, `golangci-lint`, `air`).
- **`recipes/java.json`:** Cài Eclipse Temurin OpenJDK, kèm `optional_packages` (`maven`, `gradle`, `spring-boot-cli`).
- **`recipes/dotnet.json`:** Cài .NET SDK (C#), kèm `optional_packages` (`ef`, `dotnet-format`).
- **`recipes/php.json`:** Cài PHP + Composer, kèm `optional_packages` (`composer`, `laravel/installer`, `phpunit`).

### 2. Đợt 3 — Chuyên ngành & Mới nổi
- **`recipes/flutter.json`:** Flutter SDK + Dart, kèm `optional_packages` (`android-cmdline-tools`).
- **`recipes/kotlin.json`:** Kotlin Compiler + JDK, kèm `optional_packages` (`gradle`, `ktlint`).
- **`recipes/zig.json`:** Zig official portable archive, kèm `optional_packages` (`zls`).
- **`recipes/julia.json`:** Cài qua `juliaup`, kèm `optional_packages` (`IJulia`, `Plots`, `DataFrames`).
- **`recipes/r.json`:** CRAN R (+ Rtools trên Windows), kèm `optional_packages` (`tidyverse`, `ggplot2`, `rmarkdown`).
- **`recipes/lua.json`:** Lua + LuaRocks, kèm `optional_packages` (`luacheck`, `stylua`).
- **`recipes/scala.json`:** Coursier (`cs`) + JDK, kèm `optional_packages` (`sbt`, `metals`).
- **`recipes/elixir.json`:** Elixir / Erlang, kèm `optional_packages` (`hex`, `phoenix`).
- **`recipes/haskell.json`:** Cài qua `ghcup`, kèm `optional_packages` (`cabal`, `stack`, `hls`).
- **`recipes/ruby.json`:** RubyInstaller (Win) / `mise` hoặc `apt` (Linux), kèm `optional_packages` (`bundler`, `rails`, `rubocop`).
- **`recipes/swift.json` & `recipes/perl.json`:** Toolchain + `optional_packages` cơ bản.

## Tiêu chí hoàn thành (Definition of Done)
- Toàn bộ file JSON hợp lệ theo `docs/recipe-spec.md`, mọi URL tải file dùng `https://`.
- Mỗi ngôn ngữ đều có `optional_packages` để tab **Setup Ngôn ngữ** hiển thị cho người dùng tick chọn/bỏ chọn.
