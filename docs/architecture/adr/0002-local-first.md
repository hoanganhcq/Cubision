# ADR-0002 — Local-first và offline-first

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Proposed — chưa có bằng chứng người dùng phê duyệt |
| Last Updated | 2026-12-22 |
| Related Documents | [SDD](../SDD.md), [Data Model](../DATA_MODEL.md), [SRS](../../requirements/SRS.md), [Open Questions](../../management/OPEN_QUESTIONS.md) |

## Context

Buổi tập không phụ thuộc login/mạng; người dùng giữ lịch sử và file backup. Privacy quan trọng hơn telemetry mặc định.

## Decision

Đề xuất mọi data mutation MVP ghi IndexedDB local; PWA cache tài nguyên cùng origin; export/import JSON ngay MVP. Cloud là adapter tương lai, không prerequisite.

## Alternatives Considered

Cloud-first: sync dễ hơn ở một số flow nhưng cần mạng/auth/backend. localStorage-only: đơn giản nhưng synchronous/khó transaction lịch sử lớn. Hybrid cloud từ ngày 1: tăng conflict/privacy scope khi chưa có nhu cầu chứng minh.

## Advantages

Offline hữu ích, không phát sinh phí backend solve, người dùng xuất được dữ liệu.

## Disadvantages

Eviction/xóa site data/máy hỏng có thể mất dữ liệu; không có cross-device backup tự động.

## Consequences

Luôn hiển thị save state; backup/recovery và multi-tab guards là chức năng thật, không postponed. SW cache không chứa userDB.

## Risks

Người dùng hiểu nhầm local=không thể mất; SW thiếuworker chỉ cache shell.

## Reconsideration Criteria

Nhu cầu cross-device được xác nhận, có sync conflict/ownership/consent/backup spec trước khi thêm cloud; không bỏ khả năng local.

## References và verification

- [Tài liệu chính thức](https://vite-pwa-org.netlify.app/guide/prompt-for-update), truy cập 2026-12-22.
- [Nguồn đầu vào](../../../Rubik_Timer_Vision_App.md) — proposal, không là quyết định đã duyệt.
- Đã đọc lifecycle prompt update; offline thực tế chưa test.

ADR chỉ chuyển Accepted khi có quyết định có thể dẫn chứng và cập nhật câu hỏi mở tương ứng; không tự xem việc viết tài liệu là chấp thuận kiến trúc.
