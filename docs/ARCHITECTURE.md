# Tài liệu Kiến trúc Hệ thống (HLD & LLD) — OpsPulse

## 1. Kiến trúc Tổng quan (High-Level Design)

```mermaid
flowchart TB
    UI["Presentation Layer (Vue 3 + Bootstrap 5)<br/>ServiceMonitorView · IncidentsView · AiTriageView · RolloutHandoverView"]
    Store["State Orchestration (Pinia)<br/>operationsStore.ts"]
    subgraph Domain["OOP Domain & Services Layer (Pure TypeScript)"]
        Eval["IncidentEvaluator"]
        SLA["SlaCalculator"]
        Red["LogRedactor"]
        AI["AiTriageService"]
        SB["SportBkiConnector"]
        CSV["CsvExporter"]
        Repo["StorageRepository&lt;T&gt;"]
    end
    LS[("Browser localStorage")]
    SportAPI["Optional Live Sport BKI Backend (localhost:4000)<br/>/health · /api/customer/v1/venues · /sports"]
    ExtAI["Optional External AI Endpoint (BYOK HTTPS)<br/>Strictly gated by Redaction + Injection Check"]

    UI <--> Store
    Store --> Eval
    Store --> SLA
    Store --> AI
    Store --> SB
    Store --> CSV
    Store --> Repo
    AI --> Red
    Repo <--> LS
    SB -. "Hybrid Live Sync / Fallback" .-> SportAPI
    AI -. "Chỉ gửi log đã ẩn danh" .-> ExtAI
```

## 2. Thiết kế Chi tiết Lớp OOP (Low-Level Design)

```mermaid
classDiagram
    class AppError {
      +string code
      +context
    }
    class ValidationError
    class SecurityRedactionError
    class StorageError
    class ApiTimeoutError
    AppError <|-- ValidationError
    AppError <|-- SecurityRedactionError
    AppError <|-- StorageError
    AppError <|-- ApiTimeoutError

    class SlaCalculator {
      -policyMinutes
      -atRiskThresholdRatio
      +computeDeadlineIso(createdAtIso, priority)
      +evaluate(ticket, nowMs)
      +sortByUrgency(tickets, nowMs)
    }

    class LogRedactor {
      -maxInputLength
      -rules
      +detectPromptInjection(rawInput)
      +redact(rawInput)
    }

    class AiTriageService {
      -LogRedactor redactor
      +buildStructuredPrompt(sanitizedLog, context)
      +analyzeLocally(rawLog, context)
      +analyzeWithExternalEndpoint(rawLog, context, config)
    }

    class IncidentEvaluator {
      -thresholds
      +evaluateNode(node)
      +findPotentialIncidents(nodes, tickets)
    }

    class CsvExporter {
      -delimiter
      +neutralizeCell(value)
      +serialize(headers, rows)
    }

    class StorageRepository~T~ {
      -storageKey
      -storage
      +load(validator, fallbackFactory)
      +save(value)
      +clear()
    }

    AiTriageService --> LogRedactor : uses
```

## 3. Phân tách Trách nhiệm (Separation of Concerns)
1. **Vue Components / Views:** Chỉ phụ trách render Bootstrap 5 UI, kiểm tra form phía người dùng và gọi action của Pinia store; không chứa regex bảo mật hay công thức tính SLA trực tiếp trong template.
2. **Pinia Store (`operationsStore.ts`):** Giữ reactive state, điều phối các service OOP và đồng bộ ghi xuống `StorageRepository`.
3. **Pure TypeScript OOP Services:** Không phụ thuộc DOM hay Vue runtime, giúp chạy unit test bằng Vitest nhanh, xác định và dễ bảo trì.
