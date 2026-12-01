# Release Notes — OpsPulse v1.0.0

**Ngày phát hành:** 2026-12-01

## Tính năng Mới
- **Giám sát Dịch vụ Đa Địa bàn & Tích hợp `sport_bki` (`/`):** Theo dõi uptime, độ trễ và tỷ lệ lỗi; kết nối trực tiếp tới `sport_bki` (`/health`, `/api/customer/v1/venues`, `/sports`) kèm tự động fallback về dữ liệu mô phỏng cục bộ; cảnh báo sự cố tiềm ẩn và mở ticket nhanh.
- **Quản lý Sự cố & SLA (`/incidents`):** Tính hạn SLA theo mức độ (`P1: 30p`, `P2: 120p`, `P3: 480p`), sắp xếp độ khẩn cấp, cập nhật trạng thái trong Offcanvas drawer và xuất CSV kèm cơ chế chống Formula Injection.
- **AI Phân tích Log & Kiểm chứng (`/ai-triage`):** Che PII/Secret tự động (`LogRedactor`), cảnh báo Prompt Injection, dựng Prompt chuẩn ngữ cảnh và yêu cầu kỹ sư kiểm chứng trước khi lưu vào ticket.
- **Theo dõi Triển khai Địa bàn (`/rollout`):** Quản lý tiến độ khảo sát, tích hợp, UAT và bàn giao đào tạo kèm danh mục tài liệu dự án.

## Lưu ý Vận hành
- Phiên bản V1 sử dụng dữ liệu mô phỏng lưu cục bộ trên `localStorage` để chạy độc lập (static hosting trên Vercel/GitHub Pages). Không sử dụng để lưu thông tin định danh thật của khách hàng khi chưa kết nối backend xác thực.
