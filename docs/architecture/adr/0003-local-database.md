# ADR-0003 — IndexedDB và Dexie.js

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Proposed — chưa có bằng chứng người dùng phê duyệt |
| Last Updated | 2026-12-22 |
| Related Documents | [SDD](../SDD.md), [Data Model](../DATA_MODEL.md), [SRS](../../requirements/SRS.md), [Open Questions](../../management/OPEN_QUESTIONS.md) |

## Context

Lịch sử nhiều solve cần query theo session/thời điểm và atomicity import. Schema/FK không tự được bảo vệ nếu chỉ lưu object.

## Decision

Đề xuất IndexedDB qua Dexie,3stores sessions/solves/settings v1. LogicalFK/revision app enforce, migrations thêm version; không DB reset tự động. Backupmetadata ở envelope, không audit store chưa cần.

## Alternatives Considered

IndexedDB native: ít dependency nhưng verbose cursor/transactions. localStorage: synchronous và không atomic multi-store. SQLiteWASM/OPFS: SQL mạnh nhưng startup/bundle/persistence phức tạp; chỉ cân nhắc nếu 100k benchmark cho thấy Dexie không đủ.

## Advantages

Async, indexed queries, atomic transactions, hỗ trợ versioning dễ kiểm thử.

## Disadvantages

Quota/private browser/migration blocked; FK không tự enforce; transaction lifetime cần hiểu.

## Consequences

Parse/validate file trước transaction, recheckguards trong transaction; commit mới saved; export/restore được thiết kế ngay.

## Risks

Catch từng row có thể vô tình commit partial; async ngoài DB làm transaction inactive; schema version vượt app.

## Reconsideration Criteria

Nếu query/report phức tạp đã đo vượt khả năng IndexedDB hoặc nhu cầu storage khác rõ, so sánh chi phí migration và data safety trước đổi.

## References và verification

- [Tài liệu chính thức](https://dexie.org/docs/Tutorial/Design), truy cập 2026-12-22.
- [Nguồn đầu vào](../../../Rubik_Timer_Vision_App.md) — proposal, không là quyết định đã duyệt.
- Đã đọc Dexie Design transactions/versioning; chưa cài hoặc mở DB.

ADR chỉ chuyển Accepted khi có quyết định có thể dẫn chứng và cập nhật câu hỏi mở tương ứng; không tự xem việc viết tài liệu là chấp thuận kiến trúc.
