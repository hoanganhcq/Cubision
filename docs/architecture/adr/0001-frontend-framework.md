# ADR-0001 — Svelte 5 và Vite

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Proposed — chưa có bằng chứng người dùng phê duyệt |
| Last Updated | 2026-12-22 |
| Related Documents | [SDD](../SDD.md), [Data Model](../DATA_MODEL.md), [SRS](../../requirements/SRS.md), [Open Questions](../../management/OPEN_QUESTIONS.md) |

## Context

UI timer tương tác, static local-first, không cần SEO/SSR trong MVP; framework không quyết định độ chính xác duration.

## Decision

Đề xuất Svelte 5 + Vite + TypeScript strict + pnpm; Runes chỉ view state, pure cores độc lập. Pin exact compatible versions tại M01, không tự đổi React/Next.

## Alternatives Considered

SvelteKit: lợi routing/SSR khi có public profile nhưng tăng khái niệm chưa cần. React/Vue: đều đủ khả năng, không có benchmark cho thấy timer chính xác hơn. VanillaTS: ít framework nhưng thêm chi phí UI/state tự quản.

## Advantages

Compiler-based UI, dễ tạo component và rune state; phù hợp stack đầu vào và static hosting.

## Disadvantages

Team cần quen Svelte 5; peer deps UI/cubing custom element phải spike; chưa có số bundle/runtime chứng minh.

## Consequences

Một app modular, không monorepo mặc định; không Svelte dependency trong core/timer và core/statistics.

## Risks

Version drift của Vite/Tailwind/shadcn-svelte; chủ quan coi Svelte luôn nhanh hơn.

## Reconsideration Criteria

Cần SSR/public profiles hoặc có evidence tooling incompatible không giải được; cân nhắc SvelteKit trước rewrite framework.

## References và verification

- [Tài liệu chính thức](https://svelte.dev/docs/svelte/overview), truy cập 2026-12-22.
- [Nguồn đầu vào](../../../Rubik_Timer_Vision_App.md) — proposal, không là quyết định đã duyệt.
- Đã đọc overview Svelte; compatibility exact versions chưa thử.

ADR chỉ chuyển Accepted khi có quyết định có thể dẫn chứng và cập nhật câu hỏi mở tương ứng; không tự xem việc viết tài liệu là chấp thuận kiến trúc.
