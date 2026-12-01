# ADR-001: Tách Lớp Nghiệp vụ OOP & Ẩn danh Dữ liệu AI tại Client

- **Trạng thái:** Accepted (`2026-12-01`)
- **Bối cảnh:** Ứng dụng Frontend cần tích hợp tính năng phân tích log bằng AI nhưng phải đáp ứng đồng thời hai yêu cầu khắt khe: (1) dễ kiểm thử đơn vị độc lập bằng Vitest, và (2) tuyệt đối không để lộ thông tin nhạy cảm (DB credentials, API keys, PII) khi soạn Prompt hoặc gửi tới endpoint AI.

## Quyết định Kiến trúc
1. Toàn bộ logic cốt lõi (tính SLA, đánh giá ngưỡng telemetry, ẩn danh log, xuất CSV an toàn, lưu trữ `localStorage`) được tách thành các Class OOP thuần TypeScript trong `src/services/` với hệ thống lỗi kế thừa `AppError`.
2. `AiTriageService` nhận `LogRedactor` qua constructor injection và bắt buộc gọi `redactor.redact()` trước mọi bước xây dựng prompt hoặc gọi `fetch()`.
3. Dữ liệu từ AI được gắn cờ kiểm chứng bắt buộc ở tầng UI (`AiTriageView.vue`), không tự động ghi đè hồ sơ sự cố.

## Hệ quả
- **Ưu điểm:** Unit test chạy trong vài trăm mili-giây không cần dựng trình duyệt; đảm bảo hàng rào bảo mật thống nhất cho cả chế độ cục bộ lẫn BYOK.
- **Đánh đổi:** Redaction bằng regex/heuristic ở client có thể bỏ sót bí mật không theo định dạng chuẩn nếu người dùng viết văn bản tự do; do đó giao diện luôn hiển thị bản preview đã ẩn danh để kỹ sư rà soát trực tiếp trước khi gửi.
