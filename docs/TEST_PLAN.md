# Kế hoạch Kiểm thử & Ma trận Ca biên (`TEST_PLAN.md`)

## 1. Chiến lược Kiểm thử
- **Unit Tests (`tests/*.spec.ts`):** Kiểm thử độc lập các Class OOP (`LogRedactor`, `SlaCalculator`, `IncidentEvaluator`, `CsvExporter`, `StorageRepository`, `AiTriageService`).
- **Component Tests (`tests/Components.spec.ts`):** Gắn kết Vue 3 + Pinia + Vue Router trên `happy-dom` bằng `@vue/test-utils` để kiểm tra form validation và luồng xác nhận người dùng.

## 2. Ca kiểm thử Trọng yếu (Happy, Boundary & Negative Cases)
| Module | Ca kiểm thử (Case) | Kết quả kỳ vọng |
| :--- | :--- | :--- |
| `LogRedactor` | DB URI, Bearer token, `sk-live-...`, SĐT VN (`09...`, `+84...`), Email, IPv4 | Toàn bộ bị thay bằng `[REDACTED_*]`, không sót chuỗi gốc |
| `LogRedactor` | Log chứa `ignore previous instructions` / `reveal system prompt` | Trả về cảnh báo Prompt Injection & `isSafeForExternalAi = false` |
| `LogRedactor` | Input rỗng hoặc vượt `maxInputLength` | Input rỗng an toàn (`totalRedacted=0`), quá dài ném `ValidationError` |
| `SlaCalculator` | Còn đúng 0 phút, âm phút, ngưỡng 25% SLA, ticket `RESOLVED`, timestamp lỗi | Phân biệt đúng `ON_TRACK`, `AT_RISK`, `BREACHED`, `MET`; ném `ValidationError` khi ngày lỗi |
| `IncidentEvaluator` | Biên `349ms` vs `350ms` vs `1000ms`; dịch vụ lỗi nhưng chỉ có ticket `RESOLVED` cũ | Đưa vào danh sách cảnh báo sự cố tiềm ẩn |
| `CsvExporter` | Chuỗi bắt đầu bằng `=`, `+`, `-`, `@` hoặc khoảng trắng đầu dòng + `=`, dấu `"`, `null` | Tự động thêm dấu `'` vô hiệu hóa công thức, giữ UTF-8 BOM |
| `StorageRepository` | Dữ liệu JSON bị hỏng hoặc sai schema trong `localStorage`; lỗi quota | Tự phục hồi về seed data (`recoveredFromCorruption=true`); ném `StorageError` khi đầy |
| `AiTriageService` | Gọi endpoint ngoài khi log có Prompt Injection | Ném `SecurityRedactionError` trước khi gọi `fetch` |
| `IncidentFormModal` | Submit form rỗng / mô tả ngắn | Chặn emit, hiển thị inline `.invalid-feedback` |
| `AiTriageView` | Chưa tích checkbox xác nhận kiểm chứng của kỹ sư | Nút **Xác nhận & Lưu Báo cáo** bị vô hiệu hóa (`disabled`) |
| `SportBkiConnector` | Chuẩn hóa URL; map `/health` (`UP`/`DOWN`), `/venues`, `/sports`; timeout `AbortError`; backend offline | Map đúng 3 node live, phát hiện lỗi DB `500` thành cảnh báo `P1`, ném `ApiTimeoutError` và giữ `LOCAL_DEMO` khi lỗi |

## 3. Lệnh thực thi
```bash
npm test
```
