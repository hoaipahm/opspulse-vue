# Sổ tay Vận hành & Xử lý Sự cố (Runbook) — OpsPulse

## 1. Quy trình Phản ứng Nhanh khi Phát hiện Sự cố Tiềm ẩn
1. Mở màn hình **Giám sát Hệ thống (`/`)** để kiểm tra các dịch vụ có trạng thái `Suy giảm (DEGRADED)` hoặc `Nghiêm trọng (CRITICAL)`.
2. Nếu bảng cảnh báo phía trên liệt kê dịch vụ chưa có ticket, nhấn **Mở Ticket** để khởi tạo phiếu sự cố kèm mức độ ưu tiên (`P1: 30p`, `P2: 120p`, `P3: 480p`).
3. Chuyển sang **Quản lý Sự cố SLA (`/incidents`)**, mở **Chi tiết** để cập nhật trạng thái sang `Đang xử lý (IN_PROGRESS)` và theo dõi tiến độ quỹ SLA.

## 2. Xử lý Các Tình huống Thường gặp
### 2.1. Độ trễ Database / Connection Pool Exhausted
- **Dấu hiệu:** `latencyMs >= 1000ms`, log xuất hiện `ConnectionPoolExhausted` hoặc `timeout waiting for connection`.
- **Xác minh:** Kiểm tra `pg_stat_activity`, lock transaction treo và tỷ lệ sử dụng pool trên nút dịch vụ tương ứng.
- **Khắc phục:** Tăng giới hạn timeout truy vấn (`statement_timeout`), giải phóng connection bị leak, cân nhắc điều chỉnh pool size.

### 2.2. HTTP 502 / Upstream Timeout
- **Dấu hiệu:** `errorRatePercent >= 1%`, log xuất hiện `502 Bad Gateway` hoặc `ETIMEDOUT`.
- **Xác minh:** Kiểm tra health endpoint của service đích và `proxy_read_timeout` ở tầng gateway.
- **Khắc phục:** Giảm tải retry đồng thời, bật circuit breaker hoặc chuyển sang xử lý bất đồng bộ.

### 2.3. Lỗi dữ liệu LocalStorage bị hỏng
- **Dấu hiệu:** Thanh cảnh báo màu vàng thông báo *"Dữ liệu localStorage trước đó bị lỗi định dạng và đã được khôi phục an toàn"*.
- **Xử lý:** `StorageRepository` tự động đưa ứng dụng về bộ dữ liệu mẫu mặc định mà không sập trang. Có thể dùng nút **Khôi phục dữ liệu mẫu** trên thanh topbar bất kỳ lúc nào.

## 3. Lệnh Kiểm tra Kỹ thuật Trước khi Phát hành
```bash
npm run typecheck
npm run lint
npm test
npm run build
```
