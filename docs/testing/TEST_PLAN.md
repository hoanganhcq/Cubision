# Test Plan — v0.1.0

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Planned — chưa có ứng dụng hoặc test suite thực thi |
| Last Updated | 2026-12-23 |
| Related Documents | [SRS](../requirements/SRS.md), [Test Cases](TEST_CASES.md), [Data Model](../architecture/DATA_MODEL.md), [Roadmap](../product/ROADMAP.md), [RTM](../management/REQUIREMENTS_TRACEABILITY.md) |

## TASK 01 - 2026-12-23

Vitest Node/injected clock và Playwright Chromium desktop/mobile đã có. Actual tại [Roadmap](../product/ROADMAP.md#task-01--core-timer-2026-12-23): unit36 đạt, E2E11 đạt/1 skipped đúng cấu hình. Chưa kiểm thiết bị thật/Safari/Firefox/hardware latency/DB/inspection/PWA hoặc benchmark; không gán subset này cho toàn bộ MVP.

## 1. Test scope và mục tiêu

Kiểm toàn bộ32 FR và13 NFR của MVP; test cases bắt đầu NOT RUN. Phase 0 chỉ review tài liệu và ví dụ tính toán, không chạy test ứng dụng. Không có scripts pnpm/build/test hiện hữu, không đưa lệnh dự kiến như lệnh đã hoạt động. AI/cloud/camera/thiết bị ngoài loại khỏi suite MVP.

Mục tiêu ưu tiên: đúng state/clock/score, không lưu trùng/mất dữ liệu, offline đủ assets, keyboard/touch dùng được và nhập/xuất không hỏng lịch sử. Tỷ lệ RTM là **coverage thiết kế**, không phải pass rate hoặc code coverage.

## 2. Test strategy và tools đề xuất

| Loại | Tool dự kiến | Cách kiểm / oracle | Milestone |
|---|---|---|---|
| Unit | Vitest | Timer/inspection pure functions với fake monotonic clock, score/window/PB fixture tính tay độc lập | M03/M05/M10/M11 |
| Integration | Vitest + IndexedDB browser thật | Repository transaction/FK/revision/quota; test double fault injection không thay kiểm IDB thật | M07/M08/M09/M13 |
| Component | Vitest với Svelte testing utilities nếu cần | ARIA/focus, validation, banners, pending/saved/error; không test class CSS chi tiết | M02/M12/M14 |
| End-to-End | Playwright | Keyboard/pointer→solve→reopen→stats; JSON round-trip;2-version SW production build | M04…M17 |
| Property-based | fast-check | Random add/edit/delete/undo/import, compare optimized derive với full recompute độc lập; persist seed/counterexample | M10/M11/M16 |
| Performance | Browser traces + Performance API + build assets report | Phân phối30+ mẫu,4 datasets; không chỉ một console.time | M16 |
| Accessibility | Automated audit nếu chọn + manual NVDA/VoiceOver/keyboard | WCAG2.2AA applicable checks, focus/contrast/reflow/reduced motion; automation không đủ full compliance | M14/M16 |
| Compatibility |3 Playwright engines + real devices | Exact versions, feature detect audio/clipboard/install/IDB; touch thật khác emulator | M14/M17 |
| Offline | Production HTTPS preview, SW/cache inspection | Không dùng Vite dev server làm bằng chứng precache; tắt network sau offline-ready, sinh scramble mới | M15 |
| Data Integrity | Snapshots/fixtures + fault injection | Atomic abort, idempotent save, orphan/duplicate/version, migration/recovery | M07/M13 |
| Regression | Các TC liên quan và baseline P0 | Chạy khi có logic thay đổi; không lặp benchmark toàn bộ nếu không đổi phần liên quan | M16/M17 |
| UAT | Kịch bản có người chơi tự nguyện |20 lượt keyboard và20 touch, phiên riêng, sửa/xóa/undo, export/restore offline | M17 |

## 3. Test environment và browser matrix

**Baseline đề xuất để targets có nghĩa:** desktop Windows11, CPU4 core x86-64, RAM8GiB, display60Hz, browser Chromium stable, profile sạch, foreground, không throttle CPU; mạng cold test10Mbps/down, RTT100ms, online setup HTTPS. Ghi model CPU/ổ đĩa/OS/browser/build hash thật khi chạy; chưa có thiết bị baseline được đo. Nếu không có đúng cấu hình này, ghi cấu hình thay thế và không so targets một cách giả định.

| Target | Phiên bản cần ghi lúc thực thi | Phần không thể suy từ emulator |
|---|---|---|
| Desktop Chromium, Firefox, WebKit | Latest stable và previous major có thể lấy được; exact version/build | Event origin/reduced precision, keyboard queue, IDB |
| Android Chrome trên máy thật | Current/previous Android version có thiết bị; ghi model/touch Hz | Pointercancel, app switch/sleep, audio unlock, quota |
| iOS Safari trên iPhone thật | Current/previous iOS major có thiết bị; ghi model | PWA install/lifecycle, storage eviction, app switch, VoiceOver |
| Desktop screen reader | NVDA + Chromium/Firefox; VoiceOver trên Apple nếu có | Announcements, dialog focus, không đọc timer từng frame |

Support claims chỉ mở sau bằng chứng. Playwright WebKit không phải iOS Safari thật. Môi trường private browsing/storage denied là negative test, không tự hứa hỗ trợ bền. Thiếu thiết bị ghi NOT RUN/LIMITATION, không đổi thành PASS.

## 4. Test data và deterministic oracle

- Fixtures sessionA/B, solvedAt fixed UTC, UUID cố định hợp lệ, scramble notation hợp lệ. Không dùng số liệu người dùng thật trong suite public.
- Bộ core: durations0/1/9/10/999/1000/12345/59999/60000/599999/600000/3600000/86400000; dưới0/vượt24h/NaN/Infinity reject. PenaltyNONE/PLUS2/DNF; đủ/thiếu n, ties, allDNF, đúng k/vượt kDNF.
- Inspection14999/15000/16999/17000; thêm callback delayed không đổi phạt. Hold299/300/301,0/1000, long hold30s, key repeat, pointercancel, multi-input.
- Datasets **100,1000,10000,100000 solves**, seed được ghi, gồm nhiều session,10%ties,5%PLUS2,5%DNF và tombstones; phân bố chỉ là fixture đề xuất, không mô tả người dùng thực tế.
- Oracle thống kê dùng sum integer centiseconds + tagged DNF, rounding một lần; expected fixtures tính trước, không gọi cùng hàm production làm oracle. Property reference full recompute tách optimized implementation, immutable input, không sort đột biến.
- Property invariants: PLUS2 không đổi raw; sorted window length n và trimmed n−2k; n không đủ→missing; DNF>k→DNF; session isolation; edit/delete/undo/import cuối cùng khớp recompute; export/import cùng logical snapshot giữ IDs/order/penalties.
- Backup valid ở Data Model; các variants: JSON sai cú pháp, unsupported version, duplicate UUID, FK sai, counts sai, XSS text, prototype key, >128MiB,100001 solves, concurrent preview changed, tombstone conflict.

## 5. Timer accuracy: tách ba lớp sai số

1. **Algorithmic correctness:** với endpoints fake clock đã biết, duration=floor(stop−start), sai số lượng tử0…<1ms; test không cần độ trễ event/hardware. Rút rAF về0 callback vẫn đúng.
2. **Software processing latency:** event timestamp→handler entry (queue), handler→engine transition, transition→paint; ghi clock mode EVENT/DISPATCH, precision, load, sampled event counts. Event timeStamp không phải tín hiệu điện hardware; mode fallback không được bỏ qua queue latency khỏi báo cáo.
3. **End-to-end physical latency:** thiết bị tạo input và đo display bằng tham chiếu độc lập (camera tốc độ cao/thiết bị trigger có calibration) nếu cần tuyên bố accuracy vật lý. Ghi sampling interval, clock alignment/uncertainty và số mẫu. Chưa có thiết bị đo, **chưa được xác minh**, không claim sub-ms từ display3decimals.

Clock test thêm thay wall clock ±1h, reduced precision, timestamp0/epoch-origin/backwards, tab hidden/sleep. Không đổi event/dispatch mode giữa start/stop. Sleep behavior ghi từng platform; nếu không đảm bảo, interrupted review hoặc discard theo SRS, không bịa elapsed từ Date.now.

## 6. Performance measurement protocol — tất cả là TARGET

Chạy production build không devtools mở trong bài latency chính; trace ở run riêng có ghi overhead. Warm-up5, ít nhất30 measured runs mỗi case và dataset; p95 nearest-rank ceil(0.95n), kèm p50/min/max/raw samples, failure count, build, browser, hardware, network/cache state. Không xóa outliers không giải thích. Targets không áp cho load nền/sleep như guarantee, nhưng stress runs vẫn báo riêng.

| Chỉ số | Start / End chính xác | Target chưa đo | Báo cáo bắt buộc |
|---|---|---|---|
| Warm startup | navigation start → DB mở+current scramble hợp lệ+controls enabled | p95<500ms baseline | Cold cache vs warm, có/không SW controller |
| Cold startup | navigation start → cùng ready gate, network cấu hình trên | p95<2000ms baseline | Gồm scramble worker/search assets đầu, không chỉ shell paint |
| Input processing | event timestamp → transition, tách handler entry | p95<10ms baseline | Queue/handler/paint phân biệt, clockSource |
| Rendering | trace Running60Hz trong20 lượt | Không app long task>50ms; frame p95 trong budget16.7ms | rAF throttling, frame/drop counts, không duration theo frames |
| IDB write latency | transaction bắt đầu → committed promise | p95<50ms baseline | Đo save riêng với full dataset, kể quota/error |
| Current Ao5/Ao12 | snapshot supplied → metric returned |<5ms baseline | Không tính DB I/O vào algorithm, báo riêng total |
| Full best/PB100k | snapshot→mọi best metrics |<2s baseline, không block input Running | Nếu worker thì include transfer/setup, cancellation stale |
| Memory | Sau load/import/recalc và20 lần chuyển session | Heap đạt plateau; không tăng liên tục20 chu kỳ | Heap/DOM/worker nếu API có, không giả số không quan sát được |
| Bundle | Build assets gzip bytes, entry + mọi required chunks | Initial JS<200KiB gzip | Critical-ready total, offline total, worker/font tách riêng |

Mỗi dataset4 kích thước đo write/query/current/full PB/import/export/memory. Không bắt mỗi stat operation<5ms ở100k full history; tách current window và all-window best. Target thất bại tạo issue/report và đề xuất trade-off; không đánh dấu release-ready nếu P0 performance failure chưa có đánh giá chấp nhận rõ ràng.

## 7. Entry criteria, exit criteria và release criteria

**Entry triển khai test:** milestone code tồn tại, scripts thật được ghi, build/typecheck cơ bản chạy, fixtures theo SRS, môi trường được định danh; M06 spike cho worker trước offline suite. **Entry Phase 0 review:** đủ docs, IDs/schema/examples liên kết được.

**Exit milestone:** relevant cases đã chạy có bằng chứng, không open defect nghiêm trọng trong scope; failures rõ owner/next step, docs/RTM khớp. Không tự tăng coverage bằng duplicate test cases.

**Release v0.1.0:** mọi FR/NFR P0 và P1 MVP được nghiệm thu; không Sev1/Sev2 mở, mọi dữ liệu round-trip/recovery đúng; đủ matrix tối thiểu desktop3 engine + iOS/Android thật hoặc hoãn claim/release target rõ ràng; offline generated scramble và safe update đã chứng minh; performance có report chứ không placeholder; known limitations/release notes/licenses/backup guidance đầy đủ. UAT20 lượt mỗi phương thức; public release/hosting chỉ khi có nhiệm vụ được giao, không thuộc Phase 0.

## 8. Severity levels và quản lý defect

| Severity | Ví dụ | Quy tắc |
|---|---|---|
| Sev1 Critical | Mất/corrupt dữ liệu, import chạy script, lưu sai session hàng loạt | Chặn release, bảo toàn repro và backup trước fix |
| Sev2 Major | Timer/penalty/stats sai, duplicate save, offline không generate, input không dùng được | Chặn release scope MVP |
| Sev3 Moderate | UI rối/slow ở flow phụ nhưng có workaround an toàn | Ghi tác động, xử lý trước release nếu vi phạm AC |
| Sev4 Minor | Cosmetic không đổi meaning hoặc flow | Theo backlog; không che lỗi behavior dưới nhãn cosmetic |

Defect evidence: TC/FR/BR, build/device/browser, seed/file minimized không PII, steps, expected/actual, logs, severity, status. Sau fix chạy affected tests + regression có lý do, không lặp mọi phép đo một cách vô điều kiện.

## 9. Bằng chứng và trạng thái hiện tại

Phase 0: chỉ checks tài liệu được ghi tại [Documentation Review](../management/DOCUMENTATION_REVIEW.md). Toàn bộ TC ở NOT RUN; chưa chạy Vitest/fast-check/Playwright, không build/deploy/benchmark, chưa đo contrast hoặc input hardware. Không dùng review Markdown để tuyên bố test sản phẩm PASS.

## 10. Bổ sung kiểm guard backup

Trong TC-029/TC-030/TC-063, thử snapshot vượt 128 MiB hoặc100000 solves trước export: phải báo chưa tạo được backup tương thích, không download rồi báo success hoặc bớt dữ liệu. Đo actual JSON bytes/peak memory với100k fixtures; file lớn hơn guard thuộc negative case, không gán import benchmark PASS. Round-trip kiểm imported IDs, không yêu cầu xóa default session ở đích.

## TASK 06 — Alpha readiness

Suite hiện có chạy production preview, Chromium desktop/Pixel 7 emulation; kiểm offline lạnh 3D bổ sung vào cube-preview. CI Node24 Ubuntu tạo build baseline riêng cho update.spec trước E2E để tránh skip âm thầm. Không suy ra Linux/Node24/Pages headers PASS từ Windows Node20. [Actual/blockers](../product/ROADMAP.md#task-06--production-readiness--cloudflare-pages-2026-12-24); [checklist hosting](../deployment/CLOUDFLARE_PAGES.md). Không đổi release criteria MVP thành Alpha PASS.
