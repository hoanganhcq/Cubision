# ADR-0005 — cubing.js

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Proposed — chưa có bằng chứng người dùng phê duyệt |
| Last Updated | 2026-12-22 |
| Related Documents | [SDD](../SDD.md), [Data Model](../DATA_MODEL.md), [SRS](../../requirements/SRS.md), [Open Questions](../../management/OPEN_QUESTIONS.md) |

## Context

Scramble và 2D cần cùng notation/model; không tự phát minh random-turn generator nếu cần333 scrambler thực tế.

## Decision

Đề xuất facade cubing.js: async randomScrambleForEvent333, canonical string+generator version, 2D theo cùng scramble và orientation. Spike worker/Vite/2D/offline ở M06 trước release. Không runtime CDN.

## Alternatives Considered

Tự viết scramble/model/2D: kiểm chứng math và distribution tốn công không cần. TNoodle: phù hợp hệ sinh thái khác nhưng phải đánh giá integration web/lifecycle. Server scrambles: phá offline và tăng backend.

## Advantages

Một thư viện vềnotation/state/scramble/visualization; docs có worker/prefetch dùng cho timer.

## Disadvantages

Có thể bundle/worker/puzzle assets lớn, API/2D tùy puzzle; target200KiB initial chưa được chứng minh.

## Consequences

Adapter cô lập library API; lazy assets vẫn phải tính startup/offline; phối hợp nextbuffer với built-in prefetch tránh double work.

## Risks

Không tuyên bố WCA-approved scrambles cho thi đấu; licensing/version/assetgraph/CSP phải kiểm khi pin.

## Reconsideration Criteria

Spike không thể đáp ứng333 và 2D+offline hoặc footprint đo vượt giới hạn được chấp nhận; so sánh giải pháp khác dựa evidence.

## References và verification

- [Tài liệu chính thức](https://js.cubing.net/cubing/scramble/), truy cập 2026-12-22.
- [Nguồn đầu vào](../../../Rubik_Timer_Vision_App.md) — proposal, không là quyết định đã duyệt.
- Đã đọc cubing scramble/twisty docs, có lưu ý worker/prefetch và2D support theo puzzle; chưa chạy spike.

ADR chỉ chuyển Accepted khi có quyết định có thể dẫn chứng và cập nhật câu hỏi mở tương ứng; không tự xem việc viết tài liệu là chấp thuận kiến trúc.
