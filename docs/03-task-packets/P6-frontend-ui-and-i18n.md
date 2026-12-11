# P6 — Frontend UI & Song ngữ EN/VI

- **Mục tiêu:** Xây dựng giao diện Desktop sạch, trực quan với Sidebar 5 mục (*Dashboard*, *Setup Ngôn ngữ*, *Gói lộ trình*, *Doctor*, *Settings*), hỗ trợ Dark/Light mode và song ngữ Anh/Việt (`i18n`).
- **Phụ thuộc:** P1 (chỉ cần `src/types/index.ts` và IPC stub là làm song song được).
- **Thư mục sở hữu:** `src/`.

## Checklist công việc
1. **Hệ thống `i18n`:** Tạo `src/locales/en.json` và `src/locales/vi.json`, cho phép chuyển đổi ngôn ngữ tức thì trong Settings.
2. **`services/ipc.ts`:** Bọc toàn bộ lời gọi `invoke(...)` và lắng nghe event `install://log`, `install://progress`.
3. **Trang `Dashboard.tsx`:**
   - Hiển thị thông tin máy (OS, Distro, Arch) và tổng quan các công cụ đã sẵn sàng trên máy.
   - Khung `TerminalLog.tsx` trượt lên hoặc cố định bên dưới khi đang cài đặt, kèm nút **Retry** cho món bị lỗi.
4. **Trang `LanguageSetup.tsx` (Tab "Setup Ngôn ngữ"):**
   - Hiển thị danh sách ngôn ngữ (Python, C/C++, Node.js, và các ngôn ngữ mở rộng theo `language-support-plan.md`).
   - Khi người dùng bấm vào 1 ngôn ngữ để cài đặt, mở **Modal/Drawer cấu hình** gợi ý các gói thư viện & công cụ đi kèm (`optional_packages`) và **bắt buộc cho người dùng tick chọn/bỏ chọn** những gói họ cần trước khi bấm Install.
5. **Trang `Profiles.tsx` (Tab "Gói lộ trình"):**
   - Hiển thị các gói lộ trình (*C/C++ Starter*, *Python & AI*, *Web & Docker*).
   - Mỗi gói hiển thị checklist đầy đủ (ngôn ngữ, compiler, thư viện, VS Code extensions) để người dùng **tùy biến bỏ bớt hoặc chọn thêm** đúng phần họ cần.
6. **Trang `Doctor.tsx`:** Nút **Scan Health**, danh sách lỗi phát hiện được kèm nút **Auto-Fix**.
7. **Trang `Settings.tsx`:** Chuyển ngôn ngữ EN/VI, Dark/Light theme, nút Check for Updates (Tauri Updater).

## Tiêu chí hoàn thành (Definition of Done)
- UI hoạt động mượt trên cả màn hình nhỏ/lớn, chuyển đổi EN/VI không sót chữ hard-code, hiển thị log real-time rõ ràng.
