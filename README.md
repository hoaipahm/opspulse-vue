# OpsPulse — Cổng Giám sát Dịch vụ, Quản lý Sự cố SLA & AI Log Triage (Companion cho `sport_bki`)

**OpsPulse** là ứng dụng Web Frontend xây dựng bằng **Vue 3 + TypeScript (OOP) + Pinia + Vue Router + Bootstrap 5 + Vitest**, đóng vai trò cổng giám sát vận hành, điều phối sự cố SLA và phân tích log AI an toàn — **hỗ trợ kết nối trực tiếp tới backend Express/PostgreSQL/Redis của dự án [`sport_bki`](https://github.com/hoaipahm/sport_bki)** đồng thời tự động fallback về dữ liệu mô phỏng cục bộ khi chạy tĩnh.

> **Chế độ Hybrid (Live + Offline Fallback):** Khi backend `sport_bki` đang chạy (mặc định `http://localhost:4000`), OpsPulse gọi thật tới `/health`, `/api/customer/v1/venues` và `/api/customer/v1/sports` để giám sát API/PostgreSQL/Redis theo thời gian thực. Khi deploy tĩnh lên Vercel/GitHub Pages không kèm server, ứng dụng chạy mượt mà bằng dữ liệu mô phỏng lưu tại `localStorage`.

---

## 1. Điểm nổi bật về Kỹ thuật

- **Vue 3 (`Composition API` + `<script setup>`) & TypeScript Strict:** Mã nguồn chia tách rõ UI (`src/views/`, `src/components/`), State (`src/stores/operationsStore.ts`) và Domain OOP (`src/services/`, `src/domain/`).
- **Bootstrap 5 Customized & Responsive:** Tùy biến token qua `src/styles/main.scss`, sử dụng Bootstrap Grid, Table Responsive, Modal, Offcanvas Drawer, Form Validation và Bootstrap Icons tương thích từ mobile (`320px+`) tới desktop.
- **Kiến trúc OOP rõ ràng:**
  - `SlaCalculator`: Tính hạn SLA (`P1: 30p`, `P2: 120p`, `P3: 480p`), trạng thái `ON_TRACK / AT_RISK / BREACHED / MET`, sắp xếp theo độ khẩn cấp.
  - `IncidentEvaluator`: Đánh giá độ trễ, tỷ lệ lỗi và uptime để cảnh báo **sự cố tiềm ẩn** chưa có ticket.
  - `LogRedactor`: Tự động che Database URI, API key/Bearer token, Email, SĐT Việt Nam và IPv4 tại trình duyệt, đồng thời quét dấu hiệu **Prompt Injection**.
  - `AiTriageService`: Dựng Prompt có ngữ cảnh/ràng buộc rõ ràng, hỗ trợ phân tích cục bộ hoặc endpoint AI tùy chọn (bị chặn nếu log có Prompt Injection) và buộc kỹ sư **tự kiểm chứng** trước khi lưu vào ticket.
  - `SportBkiConnector`: Kết nối trực tiếp tới backend Express của `sport_bki` (`/health`, `/api/customer/v1/venues`, `/sports`), đo độ trễ thực tế và đồng bộ trạng thái PostgreSQL 16 / Redis 7 vào bảng giám sát.
  - `CsvExporter`: Xuất CSV chuẩn UTF-8 BOM kèm chống **CSV Formula Injection** (`=`, `+`, `-`, `@`).
  - `StorageRepository<T>`: Đọc/ghi `localStorage` kèm kiểm tra schema và tự phục hồi khi dữ liệu JSON lỗi.
- **Kiểm thử tự động với Vitest & `@vue/test-utils`:** Bao phủ các unit test OOP, ca biên/ca lỗi (edge & negative cases) và component test.

---

## 2. Cấu trúc Thư mục & Tài liệu Dự án

```text
src/
├── domain/        # Kiểu dữ liệu, hệ thống AppError kế thừa và dữ liệu mẫu
├── services/      # Tầng OOP thuần TypeScript (SLA, Redactor, AI Triage, Evaluator, CSV, Storage)
├── stores/        # Pinia store điều phối state
├── components/    # StatusBadge, MetricStrip, IncidentFormModal, IncidentDetailDrawer
├── views/         # ServiceMonitorView, IncidentsView, AiTriageView, RolloutHandoverView
└── styles/        # Bootstrap 5 SCSS variables & design tokens
tests/             # Bộ kiểm thử Vitest (Unit + Component tests)
docs/              # SRS, ARCHITECTURE (HLD/LLD), OpenAPI 3.0, AI_GOVERNANCE, RUNBOOK, TEST_PLAN, RELEASE_NOTES, ADR
```

---

## 3. Lệnh Chạy & Kiểm chứng

```bash
npm install
npm run dev          # Chạy môi trường phát triển
npm run typecheck    # Kiểm tra kiểu TypeScript (vue-tsc --noEmit)
npm run lint         # Kiểm tra ESLint cho TypeScript & Vue
npm test             # Chạy toàn bộ bộ test Vitest
npm run build        # Kiểm tra kiểu + đóng gói production (dist/)
```
