# ADR-0004 — Timer Engine độc lập framework

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Proposed — chưa có bằng chứng người dùng phê duyệt |
| Last Updated | 2026-12-23 |
| Related Documents | [SDD](../SDD.md), [Data Model](../DATA_MODEL.md), [SRS](../../requirements/SRS.md), [Open Questions](../../management/OPEN_QUESTIONS.md) |

## TASK 01 - implementation note

2026-12-23: FSM thuần TS/clock injection triển khai theo TASK 01. DISPATCH cố định trước attempt; Event.timeStamp chưa xác minh origin nên không dùng cả hai endpoints. Inspection/thiết bị ngoài/persistence ngoài scope. Không claim hardware precision hoặc chấp thuận toàn bộ ADR.

## Context

Không thể đo thời lượng bằng frame/callback count; cần unit test ở mọi state/clock mà không DOM.

## Decision

Đề xuất TypeScript thuần state machine với injected monotonic clock và semanticinput; chọn EVENT hoặc DISPATCH trước attempt, không trộn giữa endpoints; rAF chỉ vẽ. UI/persistence/audio là effects ngoài core.

## Alternatives Considered

Timer trong Sveltecomponent: nhanh bắt đầu nhưng coupling/hardtest. setInterval đếm: sai khi callback throttle, loại. Date.now duration: wall clock có thể chỉnh, loại. Dispatch-only: đơn giản/safe origin nhưng latency queuing cần công bố.

## Advantages

Deterministic, test fake clock; giữ input hot path ngắn; UI rerender không làm sai phép trừ thời gian.

## Disadvantages

Thêm adapter/clock normalization và test thực tế; không thể loại hardware/OS latency.

## Consequences

durationMs floor1ms, score centisecond tách biệt; inspection dùng cùng clock; duplicate stop latch và interruption semantics ở core.

## Risks

Event.timeStamp có reduced precision/khác origin legacy; sleep behavior khác platform; ưu tiên timestamp event không phải guarantee accuracy.

## Reconsideration Criteria

Platform không đảm bảo event origin thì dùng dispatch trước lượt; requirements thiết bị ngoại vi có clock riêng cần adapter/calibration spec, không nhét vào timer UI.

## References và verification

- [Tài liệu chính thức](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp), truy cập 2026-12-22.
- [Nguồn đầu vào](../../../Rubik_Timer_Vision_App.md) — proposal, không là quyết định đã duyệt.
- Đã đọc MDN Event.timeStamp/performance.now; chưa đo latency/device.

ADR chỉ chuyển Accepted khi có quyết định có thể dẫn chứng và cập nhật câu hỏi mở tương ứng; không tự xem việc viết tài liệu là chấp thuận kiến trúc.
