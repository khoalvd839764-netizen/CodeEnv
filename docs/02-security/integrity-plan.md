# Kế hoạch Kiểm tra Tính toàn vẹn Ứng dụng (Integrity Plan)

Vì **Code ENV** là ứng dụng có quyền tải file và thực thi lệnh cài đặt cấp hệ thống (UAC / `pkexec`), việc đảm bảo ứng dụng **không bị chỉnh sửa (anti-tampering)** là yêu cầu bắt buộc ở cả 4 lớp: **Binary**, **Recipes/Scripts**, **File tải về**, và **Runtime**.

---

## Lớp 1: Toàn vẹn của File thực thi & Bộ cài (App Binary & Distribution)

1. **Code Signing (Ký số bộ cài chính thức):**
   - **Windows:** Ký số file `.exe` / `.msi` bằng chứng chỉ **Authenticode** (hỗ trợ qua Azure Trusted Signing hoặc SignPath cho dự án open-source). Nếu file bị sửa dù chỉ 1 byte, chữ ký sẽ mất hiệu lực và Windows SmartScreen sẽ chặn ngay.
   - **Linux:** Ký số các gói `.deb`, `.rpm`, `.AppImage` bằng **GPG key** của dự án, phát hành kèm file `SHA256SUMS` và `SHA256SUMS.asc`.
2. **CI/CD Build Attestation:**
   - Toàn bộ bản phát hành phải được build tự động trên **GitHub Actions** (không build tay trên máy cá nhân) kèm **SLSA Build Provenance** để người dùng xác minh được file binary khớp 100% với mã nguồn công khai.

---

## Lớp 2: Toàn vẹn của Recipes & Helper Scripts (`recipes/`, `scripts/`)

Nếu kẻ xấu sửa file `recipes/python.json` hoặc `scripts/linux/*.sh` trên máy người dùng, chúng có thể chèn lệnh độc hại (RCE).

1. **Bundled Assets Verification (Tài nguyên đóng gói sẵn):**
   - Lúc compile Rust (`build.rs`), tự động tính **SHA-256** cho toàn bộ `recipes/` và `scripts/` mặc định, nhúng thẳng vào binary (hoặc nhúng luôn nội dung qua `include_str!` / `include_bytes!`).
   - Khi app khởi động hoặc trước khi chạy một recipe nội bộ, Backend đối chiếu hash thực tế với hash đã nhúng -> nếu sai lệch, **từ chối thực thi và cảnh báo**.
2. **Signed Remote Recipes (Cập nhật online bằng Ed25519):**
   - Khi tải recipe mới từ GitHub/CDN, server/CI phải tạo file `manifest.json` chứa SHA-256 của từng recipe và ký bằng **Ed25519 Private Key**.
   - App giữ **Ed25519 Public Key** cố định trong code Rust. Mọi recipe tải về đều phải verify chữ ký thành công trước khi lưu hoặc chạy.

---

## Lớp 3: Toàn vẹn của Bộ cài tải về (Downloaded Installers)

Khi app tải `uv`, `fnm`, MinGW, Docker Desktop... từ Internet:
1. **Bắt buộc HTTPS:** Từ chối mọi URL `http://` không mã hóa.
2. **Checksum SHA-256:** `core/downloader.rs` bắt buộc kiểm tra SHA-256 của file vừa tải khớp với giá trị khai báo trong Recipe đã được ký (nếu recipe có hash). Sai hash -> xóa file ngay lập tức.
3. **Verify Publisher Signature (Windows):** Với các bộ cài `.exe`/`.msi` lớn (như Docker Desktop, VS Code), chạy kiểm tra `Get-AuthenticodeSignature` trước khi kích hoạt cài đặt để đảm bảo đúng nhà phát hành.

---

## Lớp 4: Bảo vệ lúc chạy (Runtime & Privilege Hardening)

1. **Khóa chặt Tauri IPC (Least Privilege):**
   - Frontend (`src/`) **không bao giờ** được phép gửi chuỗi lệnh shell thô xuống Backend.
   - Frontend chỉ gửi `recipe_id` (ví dụ `"python"`). Backend Rust tự tra cứu recipe đã verify để thực thi.
2. **Chống Command Injection:**
   - Trong Rust (`core/runner.rs`), ưu tiên truyền tham số dạng mảng (`Command::new(bin).args([...])`), tránh nối chuỗi qua `sh -c` / `cmd /C` với input chưa được kiểm soát.
3. **Không chạy cả App dưới quyền Root/Admin:**
   - Giao diện và tiến trình chính luôn chạy với quyền User bình thường. Chỉ xin nâng quyền (`pkexec` trên Linux, UAC trên Windows) cho đúng bước cài đặt bắt buộc.
4. **Content Security Policy (CSP):**
   - Cấu hình CSP nghiêm ngặt trong `tauri.conf.json` để chặn WebView tải script lạ từ bên ngoài.

---

## Lộ trình áp dụng (Gắn với Roadmap)
- **Phase 1 (MVP):** Nhúng `recipes/` + `scripts/` vào binary (`include_str!`), khóa IPC chỉ nhận `recipe_id`, không chạy root toàn app, check HTTPS + SHA-256 khi tải file.
- **Phase 2:** Tích hợp kiểm tra chữ ký `Ed25519` cho Remote Recipes và `Get-AuthenticodeSignature` trên Windows.
- **Phase 3:** Thiết lập CI/CD GitHub Actions tự động ký số bộ cài (Windows Authenticode + Linux GPG) và xuất SLSA provenance.
