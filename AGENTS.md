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


### Reset gyro — 2026-12-26
Reset gyro đưa camera live về latitude 25°, longitude 0° (trắng trên, xanh lá chính diện), đồng thời đặt lại mốc cảm biến; áp dụng nút, phím G và double-click. Không đổi facelets hoặc dữ liệu lượt. Cần kiểm tra BLE/hiển thị trên thiết bị thực.


### Minimal Futuristic cursor — 2026-12-26
Con trỏ chuột riêng: chấm 5px, lục giác Lavender 24px theo tâm với hằng số làm mượt 70ms; hover 32px/30°, click pulse/ripple và vệt ngắn. Chỉ fine pointer có hover; ẩn khi RUNNING, giữ cursor hệ thống ở input/contenteditable, cube 3D và select native. Component UI đọc snapshot, không dispatch timer hoặc ghi DB. rAF ngừng khi ổn định, cleanup listener/frame; reduced motion tắt delay/ripple/trail/transition. Light/dark có màu tâm phù hợp. Chưa kiểm trực quan hoặc thiết bị thật.


### Dropdown bộ lọc lịch sử — 2026-12-26
Ba bộ lọc phạt/nguồn/sắp xếp dùng FilterSelect (combobox/listbox DOM) thay select native để con trỏ tùy chỉnh hoạt động cả trên trigger và danh sách. Giữ nguyên giá trị lọc/sort và reset trang khi chọn. Arrow/Home/End, Enter/Space, tìm theo chữ, Escape/Tab/click ngoài hỗ trợ đóng/chọn; không đổi schema hoặc dữ liệu. Select native ở các khu vực khác giữ nguyên. Windows: pnpm check và pnpm lint đạt; E2E Chromium desktop luồng statistics/history đạt (1 test), kiểm con trỏ/CSS và bàn phím desktop/mobile đạt (2 tests). Chưa kiểm Firefox/WebKit hoặc thiết bị thật.


### Session picker & Hexagonal Energy Ripple — 2026-12-26
Hộp chọn phiên dùng FilterSelect, giữ session UUID/count, disable theo active và callback transaction hiện có; bàn phím/click ngoài giữ semantics combobox. Chỉ thay UI chọn phiên, không đổi schema/logic ghi. Ripple click thay vòng tròn bằng 2 sóng SVG lục giác 24→70/100px, trễ 80ms, xoay 30°, glow Lavender; 6 hạt tỏa từ đỉnh, flash trắng tím và pulse 70% phục hồi spring nhẹ. Tổng 520ms; tọa độ click cố định, Web Animations chỉ transform/opacity, cancel/dọn khi hết hoặc click mới/ẩn/unmount, tắt với reduced-motion/touch/RUNNING. Giữ hình dáng cursor, hover và trail hiện có. Kiểm tra tự động Chromium desktop/mobile; chưa đo frame time, kiểm Firefox/WebKit hoặc thiết bị thật.


### Smart cube correction limit - 2026-12-26
Show at most 12 correction moves. Above 12, show only the localized message "Solve cube again to continue" in both the algorithm area and status; hide the long sequence and Wrong turn label. Preserve tracker, solved-state detection and user data. Real BLE verification not run.

## Custom Background

Custom Background: camera/BLE và timer FSM không đổi. Blob/thumbnail ở IndexedDB riêng, lựa chọn và tùy chỉnh lưu ngay trong localStorage. Không đưa media vào luồng backup/restore solves/sessions. Xem [SRS](docs/requirements/SRS.md#custom-background).

## Dual Cube

`/dev/dual-cube` là trang chẩn đoán riêng: mỗi CubeSlot sở hữu một stream, chỉ chia sẻ tập ID đã giữ trước GATT. Không nối với timer, solve/session hay logic thi đấu. Kiểm thử mock không thay cho hai thiết bị thật.

## Local Battle 1v1 — Giai đoạn 2

`/battle` dùng hai CubeSlot riêng với CubeOrbit và ScrambleQueue riêng cho trận; không dùng timer, kiểm scramble, tính điểm, TPS hoặc lưu lượt. Giữ nguyên `/dev/dual-cube`. Đổi chỗ phải giữ đúng tên, màu và kết nối theo player.

## Local Battle 1v1 — Giai đoạn 3

Thay cho giới hạn giai đoạn 2: /battle bật SmartScrambleTracker riêng theo CubeSlot, không chuyển DOM renderer khi đổi chỗ. READY không khởi động timer hoặc inspection. Không ghi lượt.

## Local Battle 1v1 — Giai đoạn 4

Thay giới hạn giai đoạn 3: Battle dùng đồng hồ riêng từng bên, không ghi solve, không tính điểm. Race xuất phát sớm DNF.

BATTLE-04 (cập nhật): Classic tính Inspection riêng từ readyMs của mỗi người. Người chơi có thể giải xong trước khi đối thủ kết nối; giữ kết quả và scramble của ván cho đến khi cả hai giải xong hoặc DNF mới cho chuyển ván. Race vẫn chờ cả hai READY để xuất phát chung.

## Local Battle 1v1 — Giai đoạn 5

Thay giới hạn giai đoạn 4: chấm điểm khi cả hai đã kết thúc. Lưu từng ván vào cubision-battle riêng, không sửa schema Timer. Không Replay/CFOP.

BATTLE-05: Sau khi cả hai kết thúc (kể cả DNF), giữ kết quả 2 giây rồi tự chuyển ván, giữ BLE và tỷ số. Nếu đã thắng trận, chỉ mở tổng kết. Reset hoặc rời trang hủy chuyển ván.

## Hybrid Battle

Hybrid Battle: mỗi bên dùng Smart Cube hoặc Keyboard. Không tính Moves/TPS thiếu vào trung bình, giữ Timer thường độc lập.

BATTLE-06: Trong Cài đặt trận đấu, SPACE có thể gán cho một người, không trùng với đối thủ. Giữ 300 ms như A/L; không đổi Timer thường.

## Battle — Bố cục xoay ngang

BATTLE-07: Landscape cao ≤ 520px chia mỗi bên thành cột khối 3D (mép ngoài) và cột thông tin; lật đối xứng theo vị trí hiển thị bằng biến CSS, không di chuyển DOM renderer. Chỉ CSS, không đổi luật hoặc dữ liệu.

## Battle — Chạm cảm ứng

BATTLE-08: Chế độ "Bàn phím / Chạm" nhận phím hoặc chạm theo nửa màn hình, cùng hàm press() và giữ 300 ms. Mỗi bên một pointer để hai người giữ đồng thời (ngoại lệ có chủ đích với quy tắc secondary pointer của Timer thường). Không đổi Smart Cube, Timer thường hoặc dữ liệu.

## Battle — Bluetooth Timer (2027-01-02)

BATTLE-09: Phương thức `timer` trong Battle dùng lại `BluetoothTimerController`/`BluetoothTimerPanel`, mỗi bên một controller, chung tập ID đã giữ. Classic lấy thời gian phần cứng nguyên vẹn (`hardwareMs`), Race tính từ GO. Luật ở `timerStart`/`timerStop`, không đặt trong component. `cubision-battle` giữ v1, `method` thêm `timer`. Không đổi tab Timer. Timer thật chưa kiểm.

## Battle — Viền sáng scramble và inspection (2027-01-02)

BATTLE-10: Viền sáng là `ScrambleTrace.svelte` dùng chung Timer/Battle, màu do `data-smart-phase` của khung chứa quyết định (`app.css`); ngưỡng màu ở `inspectionPhase`. Chỉ hiển thị, không đổi luật hoặc clock. Race giữ đếm ngược chung.

## Cat Pet

FR-CAT-005: Giới thiệu và credit Mèo cưng dẫn đến nguồn/giấy phép upstream; giữ nguyên hai bản sao toàn văn MIT và legal comments trong bản build. Workbox precache hai tệp. Không coi MIT do upstream công bố là xác nhận quyền từ Bitan.

FR-CAT: `src/features/cat-pet/vendor/` giữ nguyên byte so với CatCursor (unit test kiểm hash); chỉ sửa adapter/UI. Overlay `pointer-events: none`, listener thụ động, không phím; mặc định tắt, chuột/bút/cảm ứng; mobile Auto 56px, tối đa 30 FPS và DPR 1.5; tạm dừng khi giữ chuẩn bị Timer/Battle; lazy import; ẩn khi giải/inspection theo tùy chọn. Cài đặt ở localStorage `cubision.catPet`, không vào IndexedDB/backup. Quyền thương mại của engine chưa xác minh (xem THIRD_PARTY_NOTICES): không deploy công khai khi chưa có quyết định của chủ dự án.
FR-CAT-007: 12 ngoại hình từ COATS sẵn có; allowlist riêng, mặc định black, preview tĩnh không có RAF. Không sửa vendor.

Cat Pet overlay: manual popover trong top layer, đưa lên lại khi mở dialog; pointer-events none, không đổi engine hoặc tùy chọn ẩn khi giải/inspection.

## Scramble & Timer Color — 2026-12-30

Cài đặt → Timer (`timerColor`) và Cài đặt → Scramble (`scrambleColor`) cho phép chỉnh màu tùy ý (`null` hoặc `#rrggbb`, mặc định `null` theo theme) bằng color picker, ô hex, màu gợi ý, nút Mặc định và xem trước trực tiếp. Áp dụng qua `--timer-color` (đồng hồ IDLE/RUNNING/STOPPED bình thường và đồng hồ chờ Battle; giữ nguyên màu HOLDING/READY/Inspection/+2/DNF) và `--scramble-color` (scramble Timer, hộp thoại Cube preview và Battle; giữ nguyên màu cảnh báo smart cube và chi tiết lượt giải). Không đổi IndexedDB version; backup JSON v1 thiếu trường mặc định `null`.

## Smart Cube Scramble Feedback — 2026-12-30

Áp dụng cho cả Timer và Battle khi smart cube đang theo dõi scramble: `SmartScrambleTokens` hiển thị spotlight trượt theo bước hiện tại, phân cấp lookahead 2 bước kế, chỉ báo bước đôi dang dở (`½` + thanh 50% màu vàng), thanh tiến độ đáy + bộ đếm, lóe viền xanh khi `READY`, rung nhẹ 230ms + chip hoàn tác `↩` khi xoay nhầm (giữ nguyên giới hạn >12 bước) và âm thanh tổng hợp offline Web Audio (`scrambleSound`, mặc định `true`, dùng chung `volume`, stereo trái/phải trong Battle). Tôn trọng `Reduce motion`; không đổi FSM, clock hay IndexedDB version. Chưa kiểm thiết bị BLE thật.

Bước đối mặt liên tiếp cùng trục (vd `B2 F2`) được xoay theo thứ tự bất kỳ, kể cả xen kẽ nửa bước; snapshot `aheadMoves` báo bước kế đã làm trước, `completedMoves` giữ bước đầu chưa xong. Bước kề khác trục vẫn theo thứ tự.

## Panel Transparency — 2026-12-31

Cài đặt → Hiển thị bổ sung `panelTransparency` (`null` mặc định theo theme/hình nền hoặc số nguyên `0..100`% độ trong suốt) kèm thanh kéo, nút `Mặc định` và xem trước trực tiếp. Áp dụng đồng nhất cho toàn bộ ô khung chứa ở 3 tab Timer (`.history-panel`, `.preview-panel`, `.pb-panel`, và `.scramble-panel` khi có hình nền tùy chỉnh), History (`.page .history-panel`) và Statistics (`.dashboard > .overview`, `.dashboard > .panel`); giữ nguyên nền đặc của hộp thoại modal (`dialog.panel`), menu Bluetooth và Battle. Không đổi IndexedDB version; backup JSON v1 thiếu trường mặc định `null`.

## Solve Reconstruction — 2027-01-02

Thay các ghi chú "giữ IndexedDB v1" phía trên: DB là **v2**, chỉ thêm bảng `reconstructions` (khóa `solveId`), v1 giữ nguyên, không có upgrade function. Bản tái hiện (FR-RECON-001..006) ghi trong cùng transaction tạo lượt smart cube qua `takeReconstruction` gọi đồng bộ trong `keepResult`; bản lỗi bị bỏ, không chặn lưu lượt. Resync/FACELETS lệch giữa lượt → không lưu, báo lỗi; không đoán bù. Gyro tùy chọn (`reconstructionGyro`, mặc định bật), khối không hỗ trợ lưu `UNSUPPORTED`. Backup JSON v1 chỉ kèm bước (ô tick, bỏ trường khi rỗng); gyro xuất file `cubision-reconstructions` gzip riêng; nhập không ghi đè (chỉ bổ sung gyro). Thay thế tất cả giữ bản tái hiện của lượt còn tồn tại. Battle/dual-cube không ghi. GAN thật, Firefox/WebKit chưa kiểm.
FR-RECON-007: bản tái hiện có gyro hiển thị mặc định ký hiệu góc nhìn + token xoay khối (`view-notation.ts`, chỉ đổi lúc hiển thị, giả định Reset gyro ở trắng trên/xanh lá trước); không có gyro giữ ký hiệu màu cố định. Không đổi dữ liệu lưu/backup.
