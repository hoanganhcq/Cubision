# Hướng dẫn coding agent — Cubision (Rubik Timer Vision App)

| Metadata | Giá trị |
|---|---|
| Document Version | 0.2 |
| Status | Active guidance; ứng dụng 3×3 đang ở TASK 05C.1 (MVP in progress) |
| Last Updated | 2026-12-23 |
| Related Documents | [README](README.md), [Mục lục](docs/README.md), [SRS](docs/requirements/SRS.md), [Roadmap](docs/product/ROADMAP.md) |

## Dự án và giai đoạn

Web timer 3×3 local/offline-first, định hướng camera analysis về sau. Đã triển khai đến **TASK 07 (GAN Smart Cube BLE)**: timer FSM, kết nối smart cube GAN (Gen2/Gen3/Gen4 gồm GAN i4) qua Web Bluetooth (`gan-web-bluetooth`), theo dõi bước xáo trực tiếp, tự bắt đầu/dừng lượt và đồng bộ mô hình 2D/3D theo thời gian thực, scramble 333 + preview SVG 2D / khối 3D xoay được, inspection, quản lý phiên, lịch sử/chỉnh phạt/nhập tay/hoàn tác, thống kê + Dashboard ECharts, cài đặt Việt/Anh + Focus Mode, sao lưu/nhập đa định dạng (JSON Cubision v1, CSV, csTimer JSON/TXT), đồng bộ thay đổi giữa các tab và PWA offline.

Chưa triển khai: multi-puzzle (TASK 05A tạm hoãn), Stackmat/Bluetooth timer rời, recording/splits, cloud, AI và camera. Không tự mở rộng scope, đổi stack hoặc triển khai các mục tương lai khi chưa được giao.

## Source of truth và documentation map

- [Nguồn gốc](Rubik_Timer_Vision_App.md): giữ nguyên; yêu cầu task mới ưu tiên nếu xung đột, ghi điều chỉnh ở review.
- [README](README.md): hướng dẫn chạy local, scripts và trạng thái hiện tại.
- [PRD](docs/product/PRD.md): mục tiêu/scope; [SRS](docs/requirements/SRS.md): behavior/BR/AC; [UX](docs/design/UI_UX_DESIGN.md): interaction.
- [SDD](docs/architecture/SDD.md): boundaries; [Data Model](docs/architecture/DATA_MODEL.md): schema/JSON; [ADR](docs/architecture/adr/0001-frontend-framework.md): quyết định kiến trúc.
- [Roadmap](docs/product/ROADMAP.md): milestone/bằng chứng theo từng task; [Test Plan](docs/testing/TEST_PLAN.md)/[Cases](docs/testing/TEST_CASES.md): validation; [RTM](docs/management/REQUIREMENTS_TRACEABILITY.md): links; [Open Questions](docs/management/OPEN_QUESTIONS.md): chưa duyệt.

Đọc docs liên quan trước khi sửa. Các default đề xuất không phải user-approved. Chỉ hỏi khi quyết định thực sự chặn nhiệm vụ; phần độc lập tiếp tục làm, ghi câu hỏi mở.

## Stack và coding conventions

Svelte 5 + Vite 8 + TypeScript 5.9 strict + pnpm 10; Tailwind CSS 4 + shadcn-svelte Button source local + `@lucide/svelte`; `cubing.js` 0.54.5; `gan-web-bluetooth` 3.0.2 (tải động khi kết nối smart cube); Dexie 4 / IndexedDB v1; Zod 4; Papa Parse 5.7; ECharts 6 (tải động ở tab Thống kê); `vite-plugin-pwa` / Workbox; font Geist & Geist Mono tự host (không runtime CDN). Kiểm thử/tooling: Vitest 4, Playwright, ESLint 10, Prettier, `svelte-check`. CI GitHub Actions ở [.github/workflows/ci.yml](.github/workflows/ci.yml); cấu hình Cloudflare Pages ở TASK 06.

- Một app modular (`src/core/`, `src/adapters/`, `src/data/`, `src/features/`, `src/ui/`), không tự dựng monorepo/microservices. Domain pure TS không import DOM/Svelte/DB; adapters sở hữu side effects.
- TS strict, không implicit/explicit `any` để né kiểm kiểu, không `@ts-ignore` không lý do, không unsafe casts dữ liệu import; `unknown` rồi validate bằng Zod/allowlist, tagged union cho DNF/missing/error. Exhaustive state/result switches.
- Svelte 5: `$state` view state, `$derived` cho giá trị suy ra, `$effect` chỉ side effects có cleanup; không DB write theo frame hoặc duplicated domain logic trong component. Dùng typed props/events và semantic HTML.
- camelCase biến/hàm, PascalCase type/component, UPPER_SNAKE_CASE constants, tên module kebab-case; suffix `Ms` cho milliseconds, `Cs` cho centiseconds. UUID là ID, không suy thời gian từ ID.
- Naming requirement/test/milestone giữ IDs hiện có; tài liệu Markdown UTF-8, link tương đối. Không rename source gốc.
- Chỉ thêm dependency có lý do phù hợp task; kiểm version/license/bundle (cập nhật [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) khi cần); không install cả bộ Future. Không dùng runtime CDN cho asset thiết yếu offline.

## Quy tắc đúng đắn không được phá

- Duration = hai endpoints cùng monotonic origin/clock mode (`durationMs = stop - start`, giữ nguyên delta monotonic, không `floor`); `DISPATCH` dùng `performance.now()` ngay đầu handler. Không đếm rAF/setInterval, không `Date.now()` cho duration. Không đổi mode giữa lượt, không claim hardware precision từ số decimals.
- Hold/input/inspection/stop latch theo SRS; inspection bắt đầu khi nhấn lần đầu (không reset khi giữ lần 2), `Escape` hủy inspection, 15000ms +2, 17000ms DNF; keyboard repeat/secondary pointer không tạo action.
- Statistics: raw/penalty riêng; integer cs score, DNF tagged; Mo3/Ao5/Ao12/Ao50/Ao100 trim đúng `k`, ties stable; “—” khi thiếu; PB theo session và mọi phiên, derived; full recompute làm oracle.
- Data: saved chỉ sau transaction commit; UUID ổn định để retry; lỗi giữ draft (có nút lưu vào phiên hiện hành nếu phiên gốc bị xóa); không tự clear/reset DB hoặc ghi đè import conflict. Validate FK/count/version/type/range, escaped text (`cubision-apostrophe-v1` cho CSV), atomic import qua worker, revisions + `BroadcastChannel` chống stale multi-tab (không reload khi lượt đang chạy hoặc dialog mở). Replace All chỉ áp dụng cho JSON backup đầy đủ.
- Không đánh mất dữ liệu người dùng. Backup/recovery/Undo và migration cần tests phù hợp. SW update không reload active attempt/draft/data job ở bất kỳ tab nào.

## Testing, Git workflow và documentation policy

Repository Git đã khởi tạo. Luôn xem `git status` trước khi sửa, bảo toàn thay đổi khác, không reset/clean/rebase phá dữ liệu; không commit/push nếu chưa được giao. Không commit backup cá nhân, `node_modules/`, `dist/`, `visual-results/`, `playwright-report/`, `test-results/`, `*.log`, `.github/modernize/.runtime/`.

Scripts hiện có: `pnpm dev`, `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm preview`, `pnpm test:e2e` (thêm `PREVIEW_BUILD=1` cho production/offline, `CROSS_BROWSER=1` cho Firefox/WebKit). Không báo PASS cho test chưa chạy; report lệnh, môi trường, actual evidence và NOT RUN rõ. Test core boundaries/data integrity và luồng user thực; không viết test chỉ sao chép implementation. Benchmarks luôn target tới khi đo thật.

Đổi behavior/schema phải cập nhật SRS/SDD/Data Model/UX/ADR liên quan, cases/RTM/roadmap và README/AGENTS cùng thay đổi. Không sửa nguồn gốc để che khác biệt. Chỉ chuyển ADR Accepted khi có bằng chứng quyết định người dùng.

## Definition of Done và báo cáo thay đổi

Hoàn tất scope/AC được giao, checks phù hợp thực chạy, không regression/data loss/extra features, docs khớp và nêu limitations/câu hỏi mở. Báo cáo ngắn: **Kết quả → files thay đổi → checks/lệnh thực chạy → chưa chạy/risks → bước kế**. Dừng ở ranh giới milestone/task được giao.

## TASK 06 — Alpha hosting

Đã chuẩn bị Cloudflare Pages static SPA, Node 24/pnpm 10.34.5; chưa deploy thực tế. Thay thế ghi chú “chưa thiết lập deployment/Cloudflare Pages” phía trên: cấu hình đã có, hosting chưa kiểm. [Hướng dẫn](docs/deployment/CLOUDFLARE_PAGES.md), [actual/blockers](docs/product/ROADMAP.md#task-06--production-readiness--cloudflare-pages-2026-12-24). Giữ nguyên scope hiện có và IndexedDB v1.


## A2HS — 2026-12-26
Cài đặt → Chung hiển thị Thêm vào màn hình chính: dùng native install prompt khi trình duyệt cung cấp; iPhone/iPad hướng dẫn Safari → Chia sẻ → Thêm vào MH chính → Thêm. Đã cài/standalone hiển thị trạng thái thay nút. Không tự mở prompt hoặc reload; không đổi IndexedDB. Production cần HTTPS. Kiểm tra thiết bị Android/iOS thực chưa chạy.
