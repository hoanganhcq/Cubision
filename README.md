# Cubision — Core Timer

🌐 **Trang ứng dụng:** [cubision.app](https://cubision.app)

Ứng dụng luyện tập Rubik 3×3 local-first. Đã triển khai timer, kết nối smart cube GAN (Gen2/Gen3/Gen4 gồm GAN i4) qua Web Bluetooth, scramble 333, cube 2D/3D trực tiếp, inspection, phiên, nhập tay, chỉnh phạt, lịch sử, thống kê, cài đặt, sao lưu và PWA; chưa phải toàn bộ MVP. **TASK 06** chuẩn bị Cloudflare Pages Alpha, chưa deploy thật. Không backend, cloud hoặc camera.

## Chạy local

Đã kiểm trên Windows, Node **20.20.2**, pnpm **10.34.5**. Node hỗ trợ: ^20.19.0 / ^22.13.0 / >=24; chọn Node LTS mới cho môi trường mới.

```sh
pnpm install
pnpm dev
```

Mở http://127.0.0.1:5173. Giữ Space/chạm 300 ms, thả khi READY để bắt đầu; Space/chạm dừng. Chỉ primary pointer trong vùng timer được nhận, không phải mọi phím đều dừng.

Đợi scramble sẵn sàng. Nếu bật Inspection, nhấn Space hoặc vùng timer một lần để bắt đầu inspection; sau đó giữ/thả để bắt đầu giải. Âm báo 8/12 giây tùy chọn. Nhấn thời gian trong lịch sử để xem scramble và sửa phạt. Trong khung xem trước hoặc cửa sổ mở rộng, chọn **3D** rồi kéo chuột/vuốt để xem các mặt; chọn **2D** để trở về hình trải. Hai chế độ dùng cùng scramble. Scramble và cả hai chế độ dùng cubing.js 0.54.5 (MPL-2.0 OR GPL-3.0-or-later).

**Dexie/IndexedDB lưu lịch sử và cài đặt trên trình duyệt này.** Xóa dữ liệu trang sẽ mất lịch sử. Lượt gián đoạn cần chọn giữ có cờ hoặc xác nhận bỏ. Không dùng dữ liệu mẫu.

## Sao lưu và offline

Trong **Cài đặt → Dữ liệu và sao lưu**, chọn hoặc kéo-thả JSON, CSV, TXT. Nội dung tự nhận diện, không cần đổi đuôi file csTimer. Có thể chọn/đổi tên phiên, xác nhận hàng loạt phiên chưa rõ event là 3×3, hoặc chọn phiên đích. Nhập có xem trước, hợp nhất giữ dữ liệu hiện có hoặc sao chép sang phiên mới. Chỉ JSON backup đầy đủ mới được thay toàn bộ với xác nhận riêng; CSV không chứa settings, phiên rỗng hoặc toàn bộ metadata. Thời điểm tạo tệp không chứng minh tệp đã lưu thành công; kiểm tra mục tải xuống và giữ bản sao riêng.

PWA chỉ hoạt động ở production trên HTTPS hoặc localhost:

```sh
pnpm build
pnpm preview
```

Mở http://127.0.0.1:4173 và chờ trạng thái **Sẵn sàng ngoại tuyến** trước khi ngắt mạng. Timer, scramble, cube, lịch sử, thống kê, Dashboard và nhập/xuất hoạt động offline sau khi cache hoàn tất. Cập nhật có xác nhận; cần đóng các tab Cubision khác trước khi áp dụng. Dev server không đăng ký service worker.

Dữ liệu thuộc từng origin/profile trình duyệt: bản dev ở cổng 5173 và preview ở cổng 4173 có IndexedDB riêng. Dùng JSON để chuyển dữ liệu giữa hai bản.

## Scripts

| Lệnh          | Chức năng                                       |
| ------------- | ----------------------------------------------- |
| pnpm dev      | Vite local server                               |
| pnpm check    | Svelte/TypeScript strict, gồm tests/config      |
| pnpm lint     | ESLint và Prettier                              |
| pnpm test     | Unit tests Node, injected clock                 |
| pnpm build    | Typecheck và production build                   |
| pnpm preview  | Preview production build                        |
| pnpm test:e2e | Chromium desktop/mobile, tự mở server port 4173 |

Trước E2E lần đầu: `pnpm exec playwright install chromium`. Sandbox Windows có thể cần approval để tạo workers/browser processes.

## Mã nguồn chính

- [TimerEngine](src/core/timer/timer-engine.ts): pure TS FSM, clock injection, stable attempt UUID, ownership và stop latch.
- [SmartCube core](src/core/cube/smart-cube.ts) và [GAN BLE adapter](src/adapters/bluetooth/gan-cube.ts): theo dõi 54 facelets, hướng dẫn bước xáo, khôi phục bước sai, nhập/lưu MAC cục bộ và kết nối Web Bluetooth qua `gan-web-bluetooth`.
- [Input adapter](src/adapters/input/browser-timer.ts): DISPATCH cố định, performance.now() tại đầu handler cho cả endpoints; Event.timeStamp chưa xác minh nên không dùng. rAF chỉ hiển thị; cleanup listeners/capture/frame.
- [App](src/App.svelte), [TimerSurface](src/ui/TimerSurface.svelte), [SolveHistory](src/features/solves/SolveHistory.svelte), [tokens](src/app.css): Svelte Runes, dark/light, responsive, history thật và Single tốt nhất phiên.
- [Backup](src/data/backup/), [DataPanel](src/ui/DataPanel.svelte): schema v1, validation, adapter csTimer, snapshot, conflict resolution và transaction qua worker.
- [Service worker](src/sw.ts), [offline](src/ui/offline.svelte.ts): precache, trạng thái mạng và cập nhật PWA.
- [Unit](tests/unit/timer-engine.test.ts), [E2E](tests/e2e/timer.spec.ts).

## Dependencies và quyết định

Svelte5/Vite8/TypeScript5.9 strict, Tailwind4, shadcn-svelte Button source local, Lucide Svelte; Vitest4, Playwright, ESLint10, Prettier. [Manifest](package.json)/lockfile pin exact versions, theo Node/peer compatibility. `@lucide/svelte` là tên kế nhiệm gói `lucide-svelte` deprecated. Không cài cả UI kit; [Button](src/ui/button/Button.svelte) là primitive theo recipe, [license](THIRD_PARTY_NOTICES.md).

Một app modular, không cần workspace/monorepo. Font Geist/Geist Mono đóng gói nội bộ; không runtime CDN. Dexie lưu cục bộ, Zod kiểm tra backup, vite-plugin-pwa/Workbox phục vụ offline.

Tab **Thống kê** tải ECharts khi mở. Xem Mo3, Ao5/12/50/100, PB liên phiên và Sub-X. Lọc biểu đồ hay lịch sử không thay đổi kỷ lục.

## Chưa triển khai

Multi-puzzle (TASK 05A tạm hoãn), Stackmat/Bluetooth timer rời, recording/splits, cloud và camera. UI tương ứng disabled/empty. Web Bluetooth chỉ khả dụng trên trình duyệt Chromium qua HTTPS/localhost (hoặc Bluefy trên iOS); chưa kiểm tra trên thiết bị GAN i4 vật lý, Safari/Firefox; không claim hardware precision hoặc chuẩn thi đấu WCA đầy đủ.

## Tài liệu và kiểm thử

[AGENTS](AGENTS.md), [Mục lục](docs/README.md), [PRD](docs/product/PRD.md), [SRS](docs/requirements/SRS.md), [UX](docs/design/UI_UX_DESIGN.md), [SDD](docs/architecture/SDD.md), [Data Model](docs/architecture/DATA_MODEL.md), [Roadmap](docs/product/ROADMAP.md#task-01--core-timer-2026-12-23), [Test Plan](docs/testing/TEST_PLAN.md), [Cases](docs/testing/TEST_CASES.md), [RTM](docs/management/REQUIREMENTS_TRACEABILITY.md), [Open Questions](docs/management/OPEN_QUESTIONS.md), [Review](docs/management/DOCUMENTATION_REVIEW.md).

Xem kết quả theo từng nhiệm vụ trong [Roadmap](docs/product/ROADMAP.md).

[Nguồn gốc](Rubik_Timer_Vision_App.md) giữ nguyên. Chỉ khởi tạo Git, commit hoặc push khi được giao rõ ràng; không đưa backup cá nhân, dependencies, bản build, ảnh và kết quả kiểm thử local vào commit.

## Alpha deployment — TASK 06

Hướng dẫn cấu hình Pages, cache/PWA, cập nhật và rollback: [Cloudflare Pages](docs/deployment/CLOUDFLARE_PAGES.md). CI Ubuntu dùng Node 24/pnpm 10.34.5, frozen lockfile, check/lint/unit/build và E2E production desktop/mobile. Chưa commit/push/deploy; xem [bằng chứng và blockers](docs/product/ROADMAP.md#task-06--production-readiness--cloudflare-pages-2026-12-24) trước triển khai.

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

Trong Cài đặt → Hiển thị → Hình nền, chọn hoặc thả ảnh/video cục bộ, chỉnh hình nền trực tiếp và quản lý thư viện. Tùy chỉnh lưu ngay, độc lập với nút Lưu của Cài đặt. Hình nền không nằm trong bản sao lưu lượt giải.

## Dual Cube

Chạy `pnpm dev`, mở `/dev/dual-cube` trên localhost (hoặc HTTPS) bằng Chrome/Edge hỗ trợ Web Bluetooth. Kết nối lần lượt hai GAN khác ID; nhập MAC từng khối nếu được hỏi. Không có mục điều hướng hay ghi lượt giải. [Checklist thiết bị](docs/testing/TEST_CASES.md#dual-cube).

## Local Battle 1v1 — Giai đoạn 2

Chọn **Đấu đôi / Battle** hoặc mở `/battle` để kết nối hai GAN, sửa tên, xem scramble chung và số bước. Cài đặt trận đấu có thể đổi thể thức, Inspection, vị trí và đặt lại trận. Giai đoạn 2 chưa chạy đồng hồ, chấm điểm hay ghi kết quả. Rời Battle sẽ ngắt hai cube.

## Local Battle 1v1 — Giai đoạn 3

Mở /battle, kết nối hai GAN rồi xáo theo chuỗi chung. Bước xong màu xanh lá, bước hiện tại gạch chân. Làm theo hướng dẫn hoàn tác nếu sai. Cả hai sẵn sàng là điểm dừng; chưa chạy inspection, timer hay tính điểm. Xáo mới giữ kết nối và trạng thái vật lý.

## Local Battle 1v1 — Giai đoạn 4

Sau khi cả hai sẵn sàng, Classic bắt đầu mỗi bên từ bước đầu. Bật Race trong cài đặt để cùng xuất phát sau 3–2–1–GO. Inspection 15s tùy chọn. Chọn Ván tiếp theo khi cả hai đã giải hoặc DNF.

BATTLE-04 (cập nhật): Classic tính Inspection riêng từ readyMs của mỗi người. Người chơi có thể giải xong trước khi đối thủ kết nối; giữ kết quả và scramble của ván cho đến khi cả hai giải xong hoặc DNF mới cho chuyển ván. Race vẫn chờ cả hai READY để xuất phát chung.

## Local Battle 1v1 — Giai đoạn 5

Mở Lịch sử thi đấu tại /battle và chọn từng ván để xem scramble, Moves và TPS. Đấu lại giữ cấu hình, tên và BLE; Trận mới đưa tên và cấu hình về mặc định. Đặt lại không xóa lịch sử.

BATTLE-05: Sau khi cả hai kết thúc (kể cả DNF), giữ kết quả 2 giây rồi tự chuyển ván, giữ BLE và tỷ số. Nếu đã thắng trận, chỉ mở tổng kết. Reset hoặc rời trang hủy chuyển ván.

## Hybrid Battle

Tại /battle chọn Bàn phím hoặc Smart Cube từng bên. Phím mặc định A/L, đổi trong Cài đặt trận đấu. Classic: nếu bật inspection, nhấn một lần trước. Giữ 300 ms đến khi xanh, thả để chạy và nhấn lại để dừng. Race: giữ và thả xác nhận đã xáo đúng, chờ GO tự chạy. Không phát hiện xoay sớm trên Rubik thường.

BATTLE-06: Trong Cài đặt trận đấu, SPACE có thể gán cho một người, không trùng với đối thủ. Giữ 300 ms như A/L; không đổi Timer thường.

BATTLE-09: Chọn Bluetooth Timer để dùng QiYi/GAN Timer cho từng bên. Classic: nếu bật inspection, chạm 2 tay một lần trước; giữ đến khi xanh, nhấc tay để chạy, đập tay để dừng. Race: chạm 2 tay khi đã xáo xong, đặt tay lại và nhấc khi GO; nhấc sớm là DNF. Chưa kiểm trên timer thật.

## Cat Pet

Cài đặt → Mèo cưng bật mèo procedural 3D (mặc định tắt). Trên điện thoại và tablet, mặc định Tự động (Auto), 56 px: chạm vùng trống để gọi mèo, kéo ngang trên dãy xáo để mèo đuổi theo, giữ để mèo vẫy chân. Khi không tương tác, mèo có thể đi dạo rồi nghỉ. Desktop mặc định Follow, 82 px. Có thể chọn Free Roam để mèo tự đi hoặc Idle để nghỉ tại chỗ. Tùy chọn con trỏ chỉ hiện khi có thiết bị trỏ chính xác. Cài đặt lưu trong trình duyệt, không nằm trong backup. Xem [SRS](docs/requirements/SRS.md#cat-pet) và [thông báo giấy phép](THIRD_PARTY_NOTICES.md#cat-cursor-pet-engine).

Cài đặt → Giới thiệu → Giấy phép bên thứ ba hiển thị toàn văn MIT của kho mã nguồn Cat Desktop Pet, kể cả khi ngoại tuyến sau khi PWA báo sẵn sàng. MIT là giấy phép do kho nguồn công bố; quyền đối với những phần có thể bắt nguồn từ Bitan chưa được xác minh. Xem [nguồn, commit và phạm vi giấy phép](THIRD_PARTY_NOTICES.md#cat-cursor-pet-engine).
Cat Pet: 12 ngoại hình có sẵn trong renderer gốc, chọn và xem trước tĩnh tại Cài đặt → Mèo cưng; mặc định mèo đen, lưu riêng trên thiết bị.

Cat Pet overlay: manual popover trong top layer, đưa lên lại khi mở dialog; pointer-events none, không đổi engine hoặc tùy chọn ẩn khi giải/inspection.

## Tái hiện lượt giải (smart cube) — 2027-01-02

Mỗi lượt giải bằng smart cube ở Timer tự lưu tái hiện (các bước xoay + mốc thời gian) cùng lượt giải; bật thêm "Lưu kèm gyro" ở Cài đặt → Timer để lưu hướng cầm khối (~30 Hz). Khối không có gyro được lưu không kèm gyro và có thông báo; Bluetooth đồng bộ lại giữa lượt thì không lưu và báo lỗi. Xem lại trong Chi tiết lượt giải → "Xem tái hiện" (tua, từng bước, tốc độ, nhảy Cross/F2L/OLL/PLL, gyro). Sao lưu JSON có ô "Kèm dữ liệu tái hiện (không gồm gyro)"; gyro xuất riêng bằng định dạng "Tái hiện + gyro" (`.json.gz`, nhập sau bản sao lưu). IndexedDB nâng lên v2 (chỉ thêm bảng). Xem [SRS](docs/requirements/SRS.md#solve-reconstruction-2027-01-02) và [ADR-0006](docs/architecture/adr/0006-solve-reconstruction-storage.md).
Với khối có gyro, trình phát mặc định hiện ký hiệu **theo góc nhìn** (ví dụ cầm vàng trên thì lớp trên là `U`) và chèn các lần xoay cả khối (`x`, `y'`, `z2`…); nút "Màu cố định" trả về ký hiệu trắng trên, xanh lá trước. Hãy Đặt lại gyro (phím G) khi đang cầm trắng trên, xanh lá trước để hướng được suy đúng.
