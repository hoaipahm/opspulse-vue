# Đặc tả Yêu cầu Phần mềm (SRS) — OpsPulse v1.0.0

## 1. Mục tiêu & Phạm vi
**OpsPulse** là ứng dụng web điều phối vận hành, giám sát dịch vụ đa chi nhánh, quản lý ticket sự cố theo SLA và hỗ trợ phân tích log bằng AI có kiểm soát. Phiên bản V1 chạy độc lập hoàn toàn trên trình duyệt với dữ liệu mẫu mô phỏng lưu tại `localStorage` để phục vụ đánh giá kỹ thuật và triển khai tĩnh.

## 2. Tác nhân hệ thống (Actors)
| Tác nhân | Trách nhiệm chính |
| :--- | :--- |
| **Kỹ sư Vận hành / Frontend** | Theo dõi trạng thái dịch vụ, phát hiện sự cố tiềm ẩn, mở ticket SLA, thực hiện ẩn danh log và kiểm chứng bản nháp AI. |
| **Trưởng nhóm / PM Dự án** | Giám sát chỉ số SLA, theo dõi tiến độ triển khai/bàn giao các địa bàn và xuất báo cáo CSV. |
| **Quản trị & Bảo mật AI** | Rà soát tuân thủ quy trình Redaction PII/Secret, cảnh báo Prompt Injection và xác nhận người dùng trước khi lưu báo cáo. |

## 3. Yêu cầu Chức năng (Functional Requirements)

### FR-01: Giám sát Hệ thống & Phát hiện Sự cố Tiềm ẩn
- Hiển thị danh sách cụm dịch vụ theo địa bàn (`HN-DD`, `HN-CG`, `HN-TL`, `HN-HM`) với Uptime (%), Latency (ms) và Error Rate (%).
- Tự động phân loại `HEALTHY`, `DEGRADED` (`>= 350ms` hoặc error `>= 1.0%` hoặc uptime `< 99.5%`) và `CRITICAL` (`>= 1000ms` hoặc error `>= 4.0%`).
- Nếu dịch vụ bất thường chưa có ticket `OPEN`/`IN_PROGRESS`, hiển thị cảnh báo sự cố tiềm ẩn và cho phép mở ticket kèm dữ liệu điền sẵn.

### FR-02: Quản lý Ticket Sự cố & SLA
- Cho phép tạo ticket với ràng buộc validation: tiêu đề `>= 5` ký tự, người phụ trách bắt buộc, mô tả `>= 10` ký tự.
- Tự động tính hạn SLA theo mức độ (`P1: 30 phút`, `P2: 120 phút`, `P3: 480 phút`) và đánh dấu `ON_TRACK`, `AT_RISK` (`<= 25%` thời gian còn lại), `BREACHED`, `MET`.
- Hỗ trợ lọc theo trạng thái/mức độ/từ khóa, chuyển trạng thái xử lý trong Offcanvas drawer và xuất CSV có chống Formula Injection.

### FR-03: AI Phân tích Log An toàn & Kiểm chứng
- Mọi log đầu vào phải đi qua lớp `LogRedactor` tại client trước khi dựng Prompt hoặc gọi endpoint AI tùy chọn:
  - Che DB URI chứa mật khẩu, Bearer/API tokens, email, số điện thoại Việt Nam và IPv4.
  - Quét các mẫu Prompt Injection (`ignore previous instructions`, `reveal system prompt`, `<system>`, `bypass rules`) và chặn gửi ra AI bên ngoài nếu phát hiện rủi ro.
- Bản nháp phân tích của AI không được tự động lưu thành báo cáo chính thức; kỹ sư bắt buộc rà soát/chỉnh sửa và đánh dấu xác nhận chịu trách nhiệm.

### FR-04: Theo dõi Triển khai & Chuyển giao Địa bàn
- Quản lý giai đoạn triển khai (`SURVEY`, `INTEGRATION`, `UAT`, `HANDOVER`) và checklist hoàn thành cho từng đơn vị địa bàn.

## 4. Yêu cầu Phi chức năng
- **Giao diện & Responsive:** Bootstrap 5 trên desktop (`>= 992px` sidebar cố định) và mobile (`< 992px` offcanvas menu, bảng cuộn ngang, nút chạm tối thiểu `40–44px`).
- **Độ tin cậy lưu trữ:** Phục hồi về seed data an toàn nếu JSON trong `localStorage` bị hỏng.
- **Khả năng kiểm thử:** Mọi quy tắc nghiệp vụ cốt lõi được tách thành các Class OOP độc lập và kiểm chứng bằng Vitest.
