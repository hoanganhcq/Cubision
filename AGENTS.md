# Hướng dẫn coding agent — Rubik Timer Vision App

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Active guidance; thiết kế/ADR vẫn Proposed |
| Last Updated | 2026-12-22 |
| Related Documents | [Mục lục](docs/README.md), [SRS](docs/requirements/SRS.md), [Roadmap](docs/product/ROADMAP.md) |

## Dự án và giai đoạn

Web timer 3×3 local/offline-first, định hướng camera analysis về sau. Hiện **Phase 0: Documentation & Planning**, chưa có ứng dụng, package manifest, dependencies, DB hay scripts build/test. Nhiệm vụ Phase 0 chỉ tài liệu; khi được giao milestone triển khai riêng, được viết code trong phạm vi đó. Không biến giới hạn Phase 0 thành cấm code vĩnh viễn.

## Source of truth và documentation map

- [Nguồn gốc](Rubik_Timer_Vision_App.md): giữ nguyên; yêu cầu task mới ưu tiên nếu xung đột, ghi điều chỉnh ở review.
- [PRD](docs/product/PRD.md): mục tiêu/scope; [SRS](docs/requirements/SRS.md): behavior/BR/AC; [UX](docs/design/UI_UX_DESIGN.md): interaction.
- [SDD](docs/architecture/SDD.md): boundaries; [Data Model](docs/architecture/DATA_MODEL.md): schema/JSON; [ADR](docs/architecture/adr/0001-frontend-framework.md): lựa chọn Proposed.
- [Roadmap](docs/product/ROADMAP.md): milestone; [Test Plan](docs/testing/TEST_PLAN.md)/[Cases](docs/testing/TEST_CASES.md): validation; [RTM](docs/management/REQUIREMENTS_TRACEABILITY.md): links; [Open Questions](docs/management/OPEN_QUESTIONS.md): chưa duyệt.

Đọc docs liên quan trước làm. Không tự mở rộng scope/tự đổi stack/tự triển khai AI, cloud hoặc camera. Các default đề xuất không phải user-approved. Chỉ hỏi khi quyết định thực sự chặn nhiệm vụ; phần độc lập tiếp tục làm, ghi câu hỏi mở.

## Stack và coding conventions khi triển khai

Svelte 5 + Vite + TypeScript strict + pnpm; Tailwind/shadcn-svelte/Lucide; cubing.js; Dexie/IndexedDB; vite-plugin-pwa/Workbox. Vitest/fast-check/Playwright dự kiến, chưa cài. CI GitHub Actions/Cloudflare Pages chưa thiết lập. ECharts chỉ sau MVP nếu dashboard cần.

- Một app modular trước, không tự dựng monorepo/microservices. Domain pure TS không import DOM/Svelte/DB; adapters sở hữu side effects.
- TS strict, không implicit/explicit any để né kiểm kiểu, không `@ts-ignore` không lý do, không unsafe casts dữ liệu import; `unknown` rồi validate, tagged union cho DNF/missing/error. Exhaustive state/result switches.
- Svelte 5: `$state` view state, `$derived` cho giá trị suy ra, `$effect` chỉ side effects có cleanup; không DB write theo frame hoặc duplicated domain logic trong component. Dùng typed props/events và semantic HTML.
- camelCase biến/hàm, PascalCase type/component, UPPER_SNAKE_CASE constants, tên module kebab-case; suffix Ms cho milliseconds, Cs cho centiseconds. UUID là ID, không suy thời gian từ ID.
- Naming requirement/test/milestone giữ IDs hiện có; tài liệu Markdown UTF-8, link tương đối. Không rename source gốc.
- Chỉ thêm dependency có lý do phù hợp task; kiểm version/license/bundle; không install cả bộ Future. Không dùng runtime CDN cho asset thiết yếu offline.

## Quy tắc đúng đắn không được phá

- Duration = hai endpoints cùng monotonic origin/clock mode; `performance.now()` hoặc event timestamp đã xác minh; không đếm rAF/setInterval, không Date.now duration. Không đổi mode giữa lượt, không claim hardware precision từ số decimals.
- Hold/input/inspection/stop latch theo SRS; 15000ms +2,17000ms DNF; giữ inspection chạy trong hold lần2; keyboard repeat/secondary pointer không tạo action.
- Statistics: raw/penalty riêng; integer cs score, DNF tagged; Mo3/Ao5/Ao12/Ao100 trim đúngk, ties stable; “—” khi thiếu; PB theo session, derived; full recompute làm oracle.
- Data: saved chỉ sau transaction commit; UUID ổn định để retry; lỗi giữ draft; không tự clear/reset DB hoặc ghi đè import conflict. Validate FK/count/version/type/range, escaped text, atomic import, revisions chống stale multi-tab.
- Không đánh mất dữ liệu người dùng. Backup/recovery/Undo và migration cần tests phù hợp. SW update không reload active attempt/draft/data job ở bất kỳ tab nào.

## Testing, Git workflow và documentation policy

Không có Git repository ở lần audit Phase 0; không tự git init/commit/push. Khi có Git sau này, xem status trước sửa, bảo toàn thay đổi khác, không reset/clean/rebase phá dữ liệu; không commit/push nếu chưa được giao.

Không nói build/test đang hoạt động nếu scripts chưa tồn tại. Không báo PASS cho test chưa chạy; report lệnh, môi trường, actual evidence và NOT RUN rõ. Test core boundaries/data integrity và luồng user thực; không viết test chỉ sao chép implementation. Benchmarks luôn target tới khi đo thật.

Đổi behavior/schema phải cập nhật SRS/SDD/Data Model/UX/ADR liên quan, cases/RTM/roadmap cùng thay đổi. Không sửa nguồn gốc để che khác biệt. Chỉ chuyển ADR Accepted khi có bằng chứng quyết định người dùng.

## Definition of Done và báo cáo thay đổi

Hoàn tất scope/AC được giao, checks phù hợp thực chạy, không regression/data loss/extra features, docs khớp và nêu limitations/câu hỏi mở. Báo cáo ngắn: **Kết quả → files thay đổi → checks/lệnh thực chạy → chưa chạy/risks → bước kế**. Dừng ở ranh giới phase/milestone được giao, không tự tiến Phase 1 từ Phase 0.
