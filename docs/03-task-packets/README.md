# 03 — Task Packets (Các gói công việc chuẩn bị làm)

Thư mục này chia toàn bộ dự án MVP thành **6 gói công việc (Task Packets)** độc lập theo ranh giới module trong [01-system-boundaries.md](../../context/01-system-boundaries.md), giúp nhiều AI có thể nhận việc song song mà không xung đột code.

## Thứ tự thực thi & Phụ thuộc

```text
[P1: Scaffold & Contracts]  (Làm đầu tiên)
       │
       ├──► [P2: Recipes & Scripts]        (Song song)
       ├──► [P3: OS Driver & Scanner]      (Song song)
       └──► [P6: Frontend UI & i18n]       (Song song, dùng mock/types từ P1)
                  │
                  ▼
       [P4: Core Engine & Security]        (Cần P1 + P2 + P3)
                  │
                  ▼
       [P5: Environment Doctor]            (Cần P3 + P4)
```

## Danh sách Task Packets

| Mã gói | Tên gói | Khu vực phụ trách | File chi tiết |
| :--- | :--- | :--- | :--- |
| **P1** | Scaffold Tauri & Shared Contracts | Root, `src/types/`, `src-tauri/src/models/` | [P1-scaffold-and-contracts.md](P1-scaffold-and-contracts.md) |
| **P2** | Recipes & Helper Scripts (MVP) | `recipes/`, `scripts/` | [P2-recipes-and-scripts.md](P2-recipes-and-scripts.md) |
| **P3** | OS Abstraction Layer & Scanner | `src-tauri/src/os/`, `commands/scan.rs` | [P3-os-driver-and-scanner.md](P3-os-driver-and-scanner.md) |
| **P4** | Core Engine, Downloader & Security | `src-tauri/src/core/`, `commands/install.rs` | [P4-core-engine-and-security.md](P4-core-engine-and-security.md) |
| **P5** | Environment Doctor & Auto-Fix | `src-tauri/src/commands/doctor.rs` | [P5-environment-doctor.md](P5-environment-doctor.md) |
| **P6** | Frontend UI & Song ngữ EN/VI | `src/` | [P6-frontend-ui-and-i18n.md](P6-frontend-ui-and-i18n.md) |
| **P7** | Mở rộng đa ngôn ngữ (Đợt 2 & 3) | `recipes/`, `scripts/` | [P7-multi-language-expansion.md](P7-multi-language-expansion.md) |

## Cách giao việc cho từng AI
Khi giao 1 packet cho một AI, chỉ cần gửi prompt:
> *"Đọc `context/README.md`, `context/03-handoff-status.md` và thực hiện đúng phạm vi trong `docs/03-task-packets/P<X>-...md`. Làm xong cập nhật lại `context/03-handoff-status.md`."*
