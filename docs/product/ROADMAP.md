# Roadmap — phát triển theo bằng chứng

## TASK 07 — Neo tooltip và bảng CFOP (2026-12-26)

- Tooltip neo tâm phân đoạn đang tương tác, clamp vào bề rộng timeline ở hai mép. Bảng chi tiết có khung/summary tổng thời gian, nhóm màu F2L, số căn phải và cuộn ngang trên màn hình hẹp; không đổi phép tính.

## TASK 07 — Timeline CFOP tương tác (2026-12-26)

- Thanh liên tục theo tỷ lệ thời lượng, F2L tách bốn cặp; khoảng nhận diện ước tính màu tối và thực hiện màu sáng. Hover/focus/chạm mở chi tiết tổng, nhận diện, thực hiện, TPS, số move nhận được và tỷ lệ; cặp F2L có tổng cả F2L. Bảng mở rộng vẫn giữ cho phase skip/đoạn bằng 0 khó chạm.
- TPS dùng tổng thời gian đoạn, không chỉ execution. Số bước theo event move nhận được, không claim HTM. Giữ semantics ước tính nhận diện và giới hạn nhận diện trạng thái đã ghi.

## TASK 07 — Khoảng nhận diện ước tính và từng cặp F2L (2026-12-26)

- Hiển thị khoảng dừng từ mốc phase/cặp trước đến move tiếp theo như “Nhận diện (ước tính)”; bao gồm thao tác/BLE, không phải phép đo nhận thức. Cross không có estimate vì timer bắt đầu ở move đầu, không tính inspection.
- Chi tiết bốn slot F2L theo thứ tự hoàn tất (cặp có sẵn bằng 0), OLL/PLL và phần thời gian còn lại. Estimate F2L tổng là tổng bốn cặp; không cộng thêm vào duration. Giữ giới hạn heuristic milestones hiện có; chưa lưu lịch sử/backup.

## TASK 07 — Sửa mốc CFOP bị dồn vào Cross (2026-12-26)

- Nguyên nhân: yêu cầu milestone giữ đúng trên mọi frame đến solved, trong khi PLL/OLL/F2L có thể tạm phá Cross trong thuật toán. Thay bằng mốc hoàn thành theo thứ tự Cross → F2L → OLL; không xét lại phase trước vì move trung gian.
- Khi nhiều mặt Cross cùng hoàn tất, ưu tiên mốc F2L rồi OLL sớm hơn. Đây vẫn là heuristic theo trạng thái, có thể nhận sớm nếu người dùng chủ động phá và làm lại phase.
- Regression bằng toàn bộ move của T-perm từ trạng thái PLL: Cross/F2L/OLL 0, PLL 1400ms. Unit 109/109 PASS local; chưa xác nhận lại GAN thật.

## TASK 07 — CFOP sau lượt giải (2026-12-26)

- Phân tích stream facelets/move theo timestamp DISPATCH, tự chọn mặt Cross hoàn tất ổn định sớm nhất trong sáu màu, chia Cross/F2L/OLL/PLL bằng các mốc giữ đúng đến cuối. AUF thuộc PLL; phase skip là 0.
- Hiển thị bốn thời gian dưới kết quả smart cube. Chỉ giữ trong bộ nhớ cho lượt vừa giải, chưa lưu backup/history. Không hiện khi dừng nhờ FACELETS fallback; không suy diễn cho stream chưa hoàn chỉnh. Đây là nhận diện trạng thái CFOP, không khẳng định phương pháp thực tế của người giải.

## TASK 07 — Điều tra dừng trễ (2026-12-26)

- Timer dùng timestamp callback BLE cùng clock DISPATCH cho cả start/stop; không chờ animation. Chuyển xử lý timer trước callback render đồng bộ để renderer không chặn lệnh dừng.
- Giữ một PerformanceMeasure `cubision.smart-stop` cục bộ gần nhất với source MOVE/FACELETS, receivedAtMs, handledAtMs, durationMs; không lưu DB hay gửi mạng. `duration` của measure là thời gian xử lý callback đến sau stop hook, không phải độ trễ BLE hoặc thời gian paint.
- E2E GAN giả lập Chromium desktop/mobile: 2/2 PASS, cả hai dừng bằng MOVE; đo callback→sau stop 1.1ms / 1.5ms trong lần chạy này. Không suy ra độ trễ thiết bị thật; cần thu measure trên GAN i4 khi tái hiện để phân biệt FACELETS fallback với callback xử lý chậm.

## TASK 07 — Scramble không bị khối che sau lượt giải (2026-12-26)

- Scramble trong chế độ smart cube không bị flex-shrink khi kết quả xuất hiện. Stage 3D giới hạn nội dung vẽ trong vùng riêng, tránh canvas tràn lên hướng dẫn; giữ nguyên dữ liệu và timer.
- Chưa kiểm chứng lại trên deployment/thiết bị thật.

## TASK 07 — E2E theo giao diện kết nối mới (2026-12-26)

- CI ảnh người dùng: 106 unit tests đạt; E2E 54 đạt / 4 lỗi / 2 skip. Hai nguyên nhân tái hiện local: locator Inspection khớp thêm smart cube; dialog kết nối giữ mở che menu gyro.
- Settings dùng exact label; smart-cube test đóng dialog bằng nút footer rồi xác nhận đã ẩn trước thao tác menu. Không đổi production, timeout, retries hay skip.
- Kiểm chứng local dev Chromium desktop/mobile cho hai luồng liên quan; chưa suy kết quả production CI từ dev run.

## TASK 07 — Sửa bước xáo sai (2026-12-26)

- Khi có lịch sử từ prefix scramble đã biết, hiện chuỗi hoàn tác màu đỏ thay dòng công thức; sau mỗi move cập nhật và trở lại công thức khi khớp prefix.
- Snapshot BLE xác nhận cùng facelets không xóa đường sửa; không bỏ đường sửa sau sáu bước sai. Chuỗi hoàn tác rút gọn các bước cùng mặt liền nhau, không cam kết tối ưu toàn cục.
- Trạng thái bất kỳ khi mới kết nối hoặc mất lịch sử vẫn yêu cầu giải/reset thật; không giả lập reset để che lệch trạng thái.

## TASK 07 — Hộp thoại kết nối GAN (2026-12-26)

- Hướng dẫn ba bước đánh thức khối / chọn GAN / ghép nối; model hỗ trợ thu gọn. Trạng thái chờ ghép nối có hướng dẫn và spinner riêng, lỗi có nút thử lại.
- Kết nối thành công giữ hộp thoại để xem thiết bị, pin và trạng thái đồng bộ. Cửa sổ chọn Bluetooth vẫn do trình duyệt quản lý; không thay adapter/protocol.

## TASK 07 — Inspection riêng cho smart cube (2026-12-26)

- `smartInspectionEnabled` độc lập inspection thường, mặc định false; Settings → Inspection và toggle trên timer khi kết nối dùng cài đặt riêng này.
- Kết nối smart cube chặn Space/pointer điều khiển timer. Xáo đúng tự inspection nếu bật, bước xoay đầu bắt đầu giải; Escape vẫn hủy inspection. Không đổi clock/duration.
- Backup thiếu trường mới nhận false; IndexedDB giữ v1. Chưa kiểm chứng thiết bị thật cho thay đổi này.

## TASK 07 — Hiển thị kết quả smart cube (2026-12-26)

- Sau lượt giải, TPS và số bước hiển thị thành hai ô chỉ số có nhãn riêng, chữ số tabular và khoảng cách với thanh thao tác. Dành thêm chiều cao cho kết quả để tránh chồng lấn; không đổi công thức TPS, timer, penalty hay dữ liệu lưu.
- Chưa kiểm chứng bố cục trên thiết bị GAN thật sau thay đổi này.

## TASK 07 — GAN Bluetooth: kiểm chứng ban đầu (2026-12-26)

- Triển khai adapter GAN, theo dõi scramble, auto-start/stop và preview live 2D/3D; giữ IndexedDB v1.
- Người dùng xác nhận GAN i4 kết nối thành công, độ trễ cảm nhận khá ổn và 2D realtime hoạt động. Sau sửa preview 3D, người dùng phản hồi hiện tại khá ổn; chưa có phép đo độ trễ định lượng hay xác nhận riêng mọi edge case.
- Sửa effect 2D tự theo dõi SVG đầu ra gây render lặp; effect khởi tạo 3D không còn theo dõi bộ đếm move để tránh tạo lại player mỗi lần xoay.
- Windows local: `pnpm check`, `pnpm lint`, `pnpm test` PASS (103 tests / 8 files). E2E preview desktop Chromium PASS sau sửa. Production build đã PASS trước bản sửa 3D; chưa chạy lại full E2E sau hai bản sửa. Không coi các lỗi E2E trước sửa là đã được xác nhận hết.
- Còn kiểm chứng: full E2E, auto-start/stop và disconnect/cancel trên thiết bị thật. TASK 07 chưa đóng hoàn tất.

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | TASK 05C sao lưu và PWA cho 3×3; TASK 05A tạm hoãn; MVP IN PROGRESS |
| Last Updated | 2026-12-23 |
| Related Documents | [PRD](PRD.md), [SRS](../requirements/SRS.md), [Test Plan](../testing/TEST_PLAN.md), [RTM](../management/REQUIREMENTS_TRACEABILITY.md) |

## 1. Lộ trình phiên bản

Không áp deadline từ ước lượng8/2/2 tuần trong nguồn gốc: chưa có velocity, team hoặc kết quả spike. Mỗi phiên bản chỉ qua gate khi có bằng chứng; v0.7+ là R&D, không hứa model đạt accuracy cụ thể.

| Phiên bản | Objective / Scope | Dependency và gate | Status |
|---|---|---|---|
| Phase 0 | Documentation & Planning, không code | Bộ docs + review; user decisions vẫn OPEN | Documentation review ở [báo cáo](../management/DOCUMENTATION_REVIEW.md) |
| v0.1.0 | Core Timer MVP, cảP0 vàP1 đã định | M01…M17; offline+backup+correctness là release gates | IN PROGRESS - TASK 05C; full MVP pending |
| v0.2.0 | Advanced Statistics: chart/session reports, tùy chọn csTimer/CSV và puzzle mới qua spec riêng | Không đổi quy tắc lịch sử âm thầm; import formats có fixtures | NOT STARTED |
| v0.3.0 | Training & Personalization: Sub-X/Personal Ghost/buổi tập | Xác minh nhu cầu, không bịa improvement từ metric | NOT STARTED |
| v0.4.0 | Cloud Synchronization: auth/ownership/RLS, conflicts/tombstones | Offline2-device, backup, consent và retention; sync policy riêng | NOT STARTED |
| v0.5.0 | Video Recording & Replay local-first | Browser/codec/disk/privacy và capture-clock offsets có test | NOT STARTED |
| v0.6.0 | Manual Solve Analysis, split/move annotation trên video | Versioned annotations, uncertainty và editing workflow | NOT STARTED |
| v0.7.0 | Camera Move Recognition R&D | Dataset ground truth độc lập, held-out users/cubes/lighting | NOT STARTED |
| v0.8.0 | Solve Reconstruction | Exact-sequence/complete-solve coverage/abstention, không chỉ solved-state check | PARTIAL — smart cube (2027-01-02, xem mục Solve Reconstruction); camera NOT STARTED |
| v0.9.0 | CFOP & TPS Analysis | Chốt metric HTM/QTM, boundaries/pause/rotation; report confidence | NOT STARTED |
| v1.0.0 | AI Training Assistant | Advice dựa evidence, sửa sai được, privacy/quality/reliability gates | NOT STARTED |

Cloud có thể hoãn mà không chặn local video R&D; sequence phiên bản là hướng đề xuất, không bắt cloud làm prerequisite kỹ thuật cho camera. Chi tiết nghiên cứu tại [Vision Research](../research/VISION_RESEARCH.md).

## 2. Dependency graph v0.1.0

```mermaid
flowchart LR
  M01["M01 Project Initialization"]
  M02["M02 Design System & Application Shell"]
  M01 --> M02
  M03["M03 Timer Core"]
  M01 --> M03
  M04["M04 Input Handling"]
  M02 --> M04
  M03 --> M04
  M05["M05 Inspection"]
  M03 --> M05
  M04 --> M05
  M06["M06 Scramble & Cube Visualization"]
  M01 --> M06
  M02 --> M06
  M07["M07 Local Database"]
  M01 --> M07
  M03 --> M07
  M08["M08 Solve Management"]
  M04 --> M08
  M05 --> M08
  M06 --> M08
  M07 --> M08
  M09["M09 Session Management"]
  M07 --> M09
  M08 --> M09
  M10["M10 Statistics Engine"]
  M03 --> M10
  M07 --> M10
  M08 --> M10
  M11["M11 Personal Best"]
  M09 --> M11
  M10 --> M11
  M12["M12 Settings"]
  M02 --> M12
  M05 --> M12
  M07 --> M12
  M09 --> M12
  M13["M13 Import / Export"]
  M08 --> M13
  M09 --> M13
  M10 --> M13
  M12 --> M13
  M14["M14 Responsive & Accessibility"]
  M02 --> M14
  M04 --> M14
  M08 --> M14
  M09 --> M14
  M10 --> M14
  M11 --> M14
  M12 --> M14
  M13 --> M14
  M15["M15 PWA & Offline"]
  M06 --> M15
  M07 --> M15
  M13 --> M15
  M14 --> M15
  M16["M16 Testing & Performance"]
  M11 --> M16
  M13 --> M16
  M14 --> M16
  M15 --> M16
  M17["M17 Release Preparation"]
  M16 --> M17
```

## 3. Milestones giao việc riêng

Mỗi milestone là một phạm vi có thể giao riêng cho coding agent sau khi người dùng mở Phase 1; đọc các requirement được dẫn, thực hiện Tasks và Tests, chỉ cập nhật checkbox khi đã có evidence. Không coi dependency graph là yêu cầu sử dụng nhiều agent. Dùng Definition of Done chung + DoD riêng từng mốc.

### M01 — Project Initialization

| Trường | Nội dung |
|---|---|
| ID / Objective | M01 / Khởi tạo đúng stack sau khi được giao Phase 1 |
| Scope | Svelte 5/Vite/TS strict/pnpm, tooling và CI skeleton |
| Dependencies | Không; bắt đầu khi được giao triển khai |
| Related Requirements | NFR-RELIABILITY-003 (enablement), NFR-COMPATIBILITY-001 (version planning) |
| Deliverables | Repository buildable, scripts/documentation đúng trạng thái |
| Acceptance Criteria | Build/typecheck sạch trên environment ghi exact version |
| Required Tests | Smoke build/typecheck; dependency compatibility check |
| Definition of Done | Scope được giao; versions/lockfile/README khớp; không thêm Future deps |
| Risks | Chọn version incompatible hoặc đề xuất chưa chốt |
| Status | TASK 01 DONE trong scope; CI skeleton ngoài nhiệm vụ |

**Tasks**

- [x] Chốt Node/peer versions
- [x] scaffold app một workspace
- [x] thêm scripts thật và lockfile
- [ ] ghi CI checks
- [ ] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M02 — Design System & Application Shell

| Trường | Nội dung |
|---|---|
| ID / Objective | M02 / Dựng shell tập trung vào timer |
| Scope | Tokens, navigation, responsive structure, theme/focus cơ bản |
| Dependencies | M01 |
| Related Requirements | FR-SETTINGS-002 |
| Deliverables | App shell và tokens theo UX |
| Acceptance Criteria | Keyboard đi tới mọi màn MVP, Focus có lối thoát |
| Required Tests | Component navigation/theme, viewport smoke |
| Definition of Done | Không timer giả thành chức năng hoàn tất; controls có nhãn |
| Risks | Contrast/font size hoặc UI kit peer deps |
| Status | PARTIAL — shell/tokens/theme/empty; full navigation/Focus Mode chưa làm |

**Tasks**

- [x] Tạo accessible primitives
- [x] layout3 breakpoint
- [ ] navigation
- [x] trạng thái loading/empty/error
- [ ] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M03 — Timer Core

| Trường | Nội dung |
|---|---|
| ID / Objective | M03 / Engine thuần deterministic |
| Scope | State machine, clock injection, freeze draft và latch |
| Dependencies | M01 |
| Related Requirements | FR-TIMER-001, FR-TIMER-002, NFR-RELIABILITY-002, NFR-RELIABILITY-003 |
| Deliverables | Pure timer package nội bộ và API state/effects |
| Acceptance Criteria | BR-001/002/004 đúng với fake clock không DOM |
| Required Tests | Unit chuyển trạng thái, clock precision, duplicate stop |
| Definition of Done | Không DOM/Svelte/DB trong core; tests edge clocks chạy |
| Risks | EVENT origin hoặc fallback bị trộn |
| Status | CORE IMPLEMENTED — TASK 01; inspection/persistence ở mốc riêng |

**Tasks**

- [x] Implement transitions
- [x] hold readiness ở release
- [x] stop idempotent
- [x] chọn clock mode contract
- [ ] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M04 — Input Handling

| Trường | Nội dung |
|---|---|
| ID / Objective | M04 / Nối keyboard/pointer an toàn |
| Scope | Ownership, repeat, cancellation, visibility |
| Dependencies | M02, M03 |
| Related Requirements | FR-TIMER-003, FR-INPUT-001, FR-INPUT-002 |
| Deliverables | Browser input adapter và interruption UI |
| Acceptance Criteria | Thả sớm/multitouch không start; hidden không auto-save |
| Required Tests | Unit adapter + browser E2E + thử device thật |
| Definition of Done | Cùng semantic events ở keyboard/touch; không ghost click |
| Risks | Mobile pointercancel/screen reader không được emulator thay thế |
| Status | IMPLEMENTED — E2E đạt, thiết bị thật NOT RUN |

**Tasks**

- [x] Adapter Space
- [x] pointer capture
- [x] reject secondary
- [x] focus/hidden handling
- [ ] normalized event diagnostics
- [ ] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M05 — Inspection

| Trường | Nội dung |
|---|---|
| ID / Objective | M05 / Quan sát và phạt nhất quán |
| Scope | Inspection clock,8/12 warnings,15/17 thresholds |
| Dependencies | M03, M04 |
| Related Requirements | FR-INSPECTION-001, FR-INSPECTION-002 |
| Deliverables | Inspection end-to-end và fixtures biên |
| Acceptance Criteria | 14999/15000/16999/17000 khớp SRS; hold lần2 không reset |
| Required Tests | Unit boundary+component audio disabled+E2E |
| Definition of Done | WCA tag chính thức được đối chiếu lại; không DNF autosave lúc17s |
| Risks | Callback background/audio unlock |
| Status | TASK 02 IMPLEMENTED — RAM, không tự lưu DNF |

**Tasks**

- [x] Tích hợp double-hold
- [x] penalty resolver
- [x] audio opt-in
- [x] visual warnings
- [x] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M06 — Scramble & Cube Visualization

| Trường | Nội dung |
|---|---|
| ID / Objective | M06 / Chứng minh cubing.js tích hợp |
| Scope | 333 worker, canonical string,2D và next buffer |
| Dependencies | M01, M02 |
| Related Requirements | FR-SCRAMBLE-001, FR-SCRAMBLE-002, FR-SCRAMBLE-003 |
| Deliverables | 333 text/preview cùng state và module asset inventory |
| Acceptance Criteria | Offline candidate sinh được sau cache; response cũ không đổi session mới |
| Required Tests | Integration notation/state; browser worker/copy errors; offline spike |
| Definition of Done | Có bằng chứng spike, licenses/API versions ghi rõ; không runtime CDN |
| Risks | Bundle/worker URLs/CSP,2D rendering |
| Status | TASK 02 IMPLEMENTED — 333; offline spike chưa chạy |

**Tasks**

- [x] Worker/Vite và SVG 2D qua KPuzzle thay custom element
- [x] self-host assets
- [x] request token
- [x] copy/next
- [x] version metadata
- [x] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M07 — Local Database

| Trường | Nội dung |
|---|---|
| ID / Objective | M07 / Persistence có transaction/recovery |
| Scope | Schema1, migrations fixtures, concurrency guards |
| Dependencies | M01, M03 |
| Related Requirements | FR-STORAGE-001, FR-STORAGE-002, FR-STORAGE-003, NFR-RELIABILITY-001 |
| Deliverables | Repository và JSON recovery contract |
| Acceptance Criteria | Commit/abort/FK/idempotent retry đúng; không reset DB |
| Required Tests | Integration IDB thật+fault inject+reopen+two tabs |
| Definition of Done | Draft errors giữ được trên màn hình; migrations không data loss |
| Risks | Quota/private mode/blocked upgrades |
| Status | TASK 03 IMPLEMENTED — phạm vi local |

**Tasks**

- [x] Define3 stores/indexes
- [x] atomic init
- [x] typed repository
- [x] fault/quota recovery
- [ ] multi-tab invalidation trực tiếp (đã có guard revision)
- [x] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M08 — Solve Management

| Trường | Nội dung |
|---|---|
| ID / Objective | M08 / Khép kín lifecycle kết quả |
| Scope | Save/history/details/penalty/delete/undo |
| Dependencies | M04, M05, M06, M07 |
| Related Requirements | FR-SOLVE-001, FR-SOLVE-002, FR-SOLVE-003, FR-SOLVE-004 |
| Deliverables | Core solve flow trên UI |
| Acceptance Criteria | Mỗi attempt một solve; raw immutable; Undo đúng ID/thứ tự |
| Required Tests | E2E full solve; integration penalty/delete/Undo/failure |
| Definition of Done | Không saved/PB trước commit; Error có Retry/Recovery/Discard |
| Risks | Async save và stop-up rearm |
| Status | TASK 03 IMPLEMENTED — phạm vi local |

**Tasks**

- [x] Bind snapshot→draft→commit
- [x] history page30
- [x] details
- [x] revisions
- [x] soft-delete and10s token
- [x] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M09 — Session Management

| Trường | Nội dung |
|---|---|
| ID / Objective | M09 / Isolation giữa buổi tập |
| Scope | Default/create/rename/select, settings FK |
| Dependencies | M07, M08 |
| Related Requirements | FR-SESSION-001, FR-SESSION-002 |
| Deliverables | Session screens và isolation queries |
| Acceptance Criteria | Tên hợp lệ persist; active solve không sang session khác |
| Required Tests | Integration FK+E2E switch/rename/locked active |
| Definition of Done | Xóa phiên có xác nhận và cascade theo TASK 03 |
| Risks | Concurrent rename hoặc request trả muộn |
| Status | TASK 03 IMPLEMENTED — phạm vi local |

**Tasks**

- [x] Validate names
- [x] select Idle-only
- [x] Tách lịch sử và thống kê; scramble 333 dùng chung trước khi arm
- [x] guard snapshot
- [x] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M10 — Statistics Engine

| Trường | Nội dung |
|---|---|
| ID / Objective | M10 / Metric đúng và tính lại được |
| Scope | Single/Mo3/Ao5/Ao12/Ao50/Ao100, rounding, revision |
| Dependencies | M03, M07, M08 |
| Related Requirements | FR-STAT-001, FR-STAT-002, FR-STAT-003, NFR-RELIABILITY-003 |
| Deliverables | Oracle-backed engine và Statistics screen |
| Acceptance Criteria | Fixtures DNF/trim/ties/rounding đúng; mutation sequence khớp full recompute |
| Required Tests | Unit numerical fixtures+oracle seed cố định |
| Definition of Done | Không cache canonical derived stats trong DB; không block input |
| Risks | 100k PB recompute, stale results |
| Status | TASK 04 IMPLEMENTED |

**Tasks**

- [x] Pure score/window/full recompute
- [x] deterministic ties
- [x] invalidation sau commit
- [x] nối view metric
- [x] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M11 — Personal Best

| Trường | Nội dung |
|---|---|
| ID / Objective | M11 / PB giải thích được và không stale |
| Scope | Session và all-time best windows, tied/new notice |
| Dependencies | M09, M10 |
| Related Requirements | FR-PB-001, FR-PB-002 |
| Deliverables | PB cards/window details/notice |
| Acceptance Criteria | Xóa/sửa PB thay đổi đúng; ties không New PB |
| Required Tests | Unit PB candidates+integration mutations+E2E notice |
| Definition of Done | Không mồ côi PB references hoặc chúc mừng import hàng loạt |
| Risks | Scope PB và precision chưa duyệt |
| Status | TASK 04 IMPLEMENTED |

**Tasks**

- [x] Derive all windows
- [x] strict-new versus tied
- [x] recalc sau edit/delete/undo (import ngoài scope)
- [x] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M12 — Settings

| Trường | Nội dung |
|---|---|
| ID / Objective | M12 / Tùy chỉnh có validation và persistence |
| Scope | Hold/inspection/sound/precision/theme/focus/vi + en, giao diện 3×3 |
| Dependencies | M02, M05, M07, M09 |
| Related Requirements | FR-SETTINGS-001, FR-SETTINGS-002 |
| Deliverables | Settings screen hoàn chỉnh |
| Acceptance Criteria | Reload giữ setting, ranges đúng; không đổi active snapshot |
| Required Tests | Unit validation+component+E2E reload |
| Definition of Done | UI và schema defaults khớp; không fake language options |
| Risks | Settings conflict tab khác |
| Status | TASK 05B IMPLEMENTED |

**Tasks**

- [x] Singleton global, bổ sung mặc định tương thích IndexedDB v1
- [x] Cài đặt có phân nhóm, phím tắt, giao diện và Focus Mode
- [x] Cấu hình cho lượt tiếp theo; khóa thay đổi khi đang giải
- [x] Khôi phục mặc định chỉ settings
- [x] Cập nhật tài liệu, kiểm thử và kiểm tra ảnh responsive.

### M13 — Import / Export

| Trường | Nội dung |
|---|---|
| ID / Objective | M13 / Backup an toàn và phục hồi kiểm chứng |
| Scope | Envelope1, preview/limits/merge/clone/round-trip |
| Dependencies | M08, M09, M10, M12 |
| Related Requirements | FR-IMPORT-001, FR-IMPORT-002, FR-EXPORT-001 |
| Deliverables | JSON flows, fixtures và user guidance |
| Acceptance Criteria | Merge lặp không trùng; clone bảo toàn order ties; lỗi rollback |
| Required Tests | Integration round-trip/conflicts/abort+browser download/import |
| Definition of Done | Không overwrite local âm thầm; settings import opt-in; tombstone giữ |
| Risks | File100k memory/quota/concurrent preview |
| Status | TASK 05C IMPLEMENTED · 3×3 |

**Tasks**

- [x] Validate allowlist/FK/counts
- [x] consistent export
- [x] keep-local/clone mapping
- [x] atomic confirm
- [x] revision recheck
- [x] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M14 — Responsive & Accessibility

| Trường | Nội dung |
|---|---|
| ID / Objective | M14 / Dùng được trên mobile/keyboard/assistive tech |
| Scope | Viewport320…1440,zoom200%,focus,contrast,screens |
| Dependencies | M02, M04, M08, M09, M10, M11, M12, M13 |
| Related Requirements | FR-INPUT-003, NFR-UX-001, NFR-UX-002, NFR-COMPATIBILITY-001 |
| Deliverables | Accessibility evidence và compatibility matrix |
| Acceptance Criteria | Mọi P0 flow không mất control; text/targets đạt mức đặt ra |
| Required Tests | Axe tự động nếu chọn+manual screen reader+real devices |
| Definition of Done | Không xem automated scan bằng full WCAG compliance |
| Risks | Thiếu thiết bị thật/font/render differences |
| Status | NOT STARTED |

**Tasks**

- [ ] Measure contrast
- [ ] resize/reflow
- [ ] audit keyboard/dialog/live regions
- [ ] test touch iOS/Android thật
- [ ] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M15 — PWA & Offline

| Trường | Nội dung |
|---|---|
| ID / Objective | M15 / MVP chạy hoàn chỉnh sau cache |
| Scope | SW asset graph, install guidance, safe multi-tab update |
| Dependencies | M06, M07, M13, M14 |
| Related Requirements | FR-PWA-001, FR-PWA-002, NFR-COMPATIBILITY-002 |
| Deliverables | Installable candidate/offline production preview |
| Acceptance Criteria | Offline reload→new scramble→save→export; update chờ mọi tab safe |
| Required Tests | Browser production-build offline+two-version multi-tab update |
| Definition of Done | Không tự force reload; cache incomplete không báo ready |
| Risks | Workbox size limit/chunk eviction/iOS storage |
| Status | TASK 05C IMPLEMENTED · 3×3 |

**Tasks**

- [x] Version cache
- [x] include workers/fonts/lazy assets
- [x] ready verification
- [x] prompt-only safe activation
- [x] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M16 — Testing & Performance

| Trường | Nội dung |
|---|---|
| ID / Objective | M16 / Thu bằng chứng trước phát hành |
| Scope | Full regression, datasets, latency/startup/memory/bundle/privacy |
| Dependencies | M11, M13, M14, M15 |
| Related Requirements | NFR-PERF-001, NFR-PERF-002, NFR-PERF-003, NFR-PERF-004, NFR-SEC-001, NFR-SEC-002 |
| Deliverables | Test/performance reports từ thực thi thật |
| Acceptance Criteria | Không lỗi nghiêm trọng P0; targets đạt hoặc trade-off được ghi/đánh giá |
| Required Tests | Toàn Test Plan theo mức thay đổi, không chỉ unit |
| Definition of Done | Mọi con số có raw evidence; không PASS cho test chưa chạy |
| Risks | Targets chưa thực tế/thiếu hardware measurements |
| Status | NOT STARTED |

**Tasks**

- [ ] Chạy traceable cases
- [ ] property tests
- [ ] benchmark4 sizes
- [ ] report environment/p50/p95/limitations
- [ ] fix regressions
- [ ] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

### M17 — Release Preparation

| Trường | Nội dung |
|---|---|
| ID / Objective | M17 / Chuẩn bị v0.1.0 reviewable |
| Scope | Docs cuối, licenses, CI/release checklist, deployment preview |
| Dependencies | M16 |
| Related Requirements | Toàn bộ FR/NFR tại SRS (release gate) |
| Deliverables | Release candidate và báo cáo go/no-go |
| Acceptance Criteria | Scope MVP đủ cảP0/P1; bằng chứng UAT+data recovery; quyết định mở blocking được xử lý |
| Required Tests | Release smoke trên production preview, restore backup, offline |
| Definition of Done | Được giao phát hành riêng; không deploy/push nếu chưa scope; update docs actual |
| Risks | Hosting headers/version drift/no-Git setup chưa có |
| Status | NOT STARTED |

**Tasks**

- [ ] Đối chiếu RTM
- [ ] kiểm licenses/security headers
- [ ] backup/offline UAT
- [ ] release notes
- [ ] chuẩn bị publish
- [ ] Cập nhật docs và báo cáo checks thực chạy / chưa chạy, quyết định còn mở.

## 4. Definition of Done chung

- [ ] Đọc SRS/SDD/Data Model/UX và câu hỏi mở áp dụng, chỉ làm phạm vi mốc được giao.
- [ ] AC/test liên quan đạt từ lần chạy thật, ghi môi trường/lệnh/log; không PASS giả.
- [ ] Không mất dữ liệu hoặc đổi thuật toán/clock/penalty ngoài đặc tả.
- [ ] Không thêm backend/AI hoặc dependency không có lý do; không tự commit/push.
- [ ] Docs/RTM/tests cập nhật trong cùng thay đổi; mọi exception có lý do và người quyết định rõ, không tự ghi approved.

## 5. Handoff sau Phase 0

Đề xuất nhiệm vụ kế: xác nhận các behavior quan trọng ở Open Questions rồi giao M01 riêng; M06 spike cần sớm trước khi hứa bundle/offline. Phase 0 không chạy scaffold hoặc spike code, không cài dependency, không deploy. Xem [Documentation Review](../management/DOCUMENTATION_REVIEW.md) về readiness thực tế.

## TASK 01 — Core Timer (2026-12-23)

- Đã triển khai Svelte5/Vite/TS strict app, Tailwind/shadcn Button source local/Lucide, ESLint/Prettier/Vitest/Playwright. Không workspace/CI/deploy/Future modules.
- FSM5 trạng thái, hold300, DISPATCH endpoints, rAF render, ownership/repeat/latch; interruption review trước history. UI dark/light, responsive, RAM history thật, Single/best derive. Scramble/preview/averages/session/Settings disabled/empty.
- M01…M04 chỉ hoàn thành slice TASK 01; full MVP/M05…M17 chưa hoàn thành. Chưa DB/backup/PWA/inspection, lịch sử mất khi reload.
- Windows/Node20.20.2/pnpm10.34.5: pnpm install và install --frozen-lockfile thành công; check0 errors/0 warnings; lint đạt; test36/36; build thành công (JS155.46kB/gzip56.13kB, CSS25.55kB/gzip6.33kB).
- pnpm test:e2e full suite11 passed/1 skipped đúng cấu hình (touch-only không chạy desktop). Chromium161.0.8219.4 desktop/Pixel7 emulation; native touch gồm cancel/ngón phụ. Đã xem ảnh dark desktop/mobile và light320px; không overflow ngang. QA ảnh riêng2/2 đạt. Sandbox EPERM được giải quyết bằng approval chạy workers/browser ngoài sandbox; lỗi CDP touchEnd thuộc test đã sửa và chạy lại full suite.
- Quyết định: @lucide/svelte thay tên cũ deprecated, Vitest4/TS5.9 theo Node/peer, system fonts, DISPATCH không dùng Event.timeStamp chưa xác minh; không start gate theo DB/scramble chưa có.
- NOT RUN: touch thật/iOS/Safari/Firefox, full accessibility, hardware latency/benchmark, DB/PWA. Dừng TASK 01, không commit/push.

## TASK 02 — Scramble, Inspection & Cube Visualization (2026-12-23)

- M05/M06 trong scope TASK 02: cubing.js 0.54.5 (MPL-2.0 OR GPL-3.0-or-later), worker 333, buffer một lượt, xem lại/copy, KPuzzle + SVG 2D. Inspection double-hold, âm báo tùy chọn 8/12 s, chốt +2/DNF lúc nhả theo [WCA A4d1/A4d2](https://www.worldcubeassociation.org/regulations/#A4d1).
- Lịch sử RAM giữ scramble và thời gian gốc; chỉnh phạt cập nhật Single/Best. Không triển khai M07, PWA hay thống kê trung bình.
- Windows Node 20.20.2: pnpm check (0 lỗi/cảnh báo), lint, test (48/48), build thành công. pnpm test:e2e Chromium desktop/mobile: 20 đạt, 2 chỉ chạy mobile nên bỏ qua trên desktop. Preview production: 17 đạt, 1 bỏ qua trước khi bổ sung hai kịch bản cuối.
- Vite cảnh báo chunk twsearch WASM 553,52 kB. Chưa kiểm thiết bị thật, loa thực, Safari/Firefox, offline/CSP hay benchmark độ trễ.

## TASK 03 — Local Database, Session & Solve Management (2026-12-23)

- Dexie 4.4.7, IndexedDB v1, 3 stores; phiên, thiết lập, ghi chú, nhập tay, hoàn tác 10 giây, retry cùng ID sau lỗi quota. Xóa phiên có xác nhận thay cho giới hạn MVP ban đầu.
- Windows: check/lint đạt; Vitest 53/53; Chromium desktop/mobile 26 đạt, 2 ca cảm ứng bỏ qua trên desktop. fake-indexeddb 6.2.9: 10.000 lượt, đọc snapshot + đếm + Best + latest ~104,5 ms trong một lần đo; ghi thêm thành công. Không phải benchmark thiết bị thật.
- Chưa có cập nhật trực tiếp giữa các tab, migration từ bản cũ, backup, PWA hoặc kiểm thử thiết bị thật.

## TASK 04 — Statistics, Personal Best & Dashboard (2026-12-23)

- M10/M11: rolling theo BR-008, Ao50, PB phiên/mọi phiên, breakdown, Sub-X, lịch sử lọc và ECharts 6.1.0 tải động. Không thay DB.
- pnpm check/lint/build đạt, Vitest 64/64; Chromium desktop/mobile 30 đạt, 2 ca cảm ứng bỏ qua trên desktop. JS chính 293,08 kB, dashboard 587,45 kB tải riêng; cảnh báo chunk lớn dashboard và WASM.
- Windows Node 20.20.2, Vitest, một lần đo ms trên dữ liệu tổng hợp trong RAM; không gồm DB, DOM, vẽ chart hay độ trễ thiết bị. Initial gồm rolling và summary; rolling đo lại riêng, không cộng dồn.

| Lượt | Initial | Rolling | Append | Sửa phạt (rebuild) | Dữ liệu chart |
|---:|---:|---:|---:|---:|---:|
|100|0.235|0.110|0.021|0.113|0.085|
|1.000|2.120|1.224|0.034|1.333|0.442|
|10.000|13.452|6.367|0.013|8.367|3.348|
|50.000|87.612|36.954|0.024|79.377|23.043|

## TASK 05B — Giao diện, Settings & Focus Mode (2026-12-23)

- Bổ sung chuyển phiên trực tiếp từ Quản lý phiên và bắt đầu inspection ngay lúc nhấn (thay double-hold cũ); vẫn giữ rồi nhả để bắt đầu giải.

- Chỉ 3×3; hoãn TASK 05A. Logo SVG, Geist/Geist Mono nội bộ, Timer, lịch sử, dashboard, cài đặt Việt/Anh, Focus thủ công/tự động và thao tác nhanh. Giữ nguyên các engine và IndexedDB v1.
- Windows: pnpm check, lint, build đạt; Vitest 67/67; Playwright Chromium 38 đạt, 2 ca chỉ dành cho cảm ứng bỏ qua trên desktop và đã chạy trên mobile. Ảnh kiểm tra trong `visual-results/` (không đưa vào Git).
- JS chính 319,18 kB (gzip 110,50 kB). Dashboard tải động và WASM vẫn vượt ngưỡng cảnh báo 500 kB. Chưa kiểm tra trên thiết bị thật, Firefox hay Safari.

## TASK 05C — Sao lưu và PWA (2026-12-23)

- M13: JSON Cubision v1, CSV, nhập csTimer 333, preview, merge giữ local, clone, replace xác nhận, rollback. M15: Workbox production, offline sau kiểm tra cache, cài đặt và cập nhật có xác nhận. Không đổi DB version.
- Windows: check/lint/build đạt, Vitest 76 đạt; Chromium dev 42 đạt, 2 ca touch chỉ chạy ở mobile. Production 6 đạt: desktop và mobile giả lập, tải lại offline, âm báo, 10 lượt/Ao5, đổi phiên, Dashboard chưa mở, xuất/nhập, cập nhật hai build và nhiều tab. Chưa kiểm tra cài đặt trên thiết bị thật, Safari/Firefox.
- JS chính 323,17 → 352,47 kB (gzip 120,83); tổng build 3,02 → 3,32 MB. Cache Chromium: 56 tài nguyên, 3.296.643 byte nội dung; không bao gồm overhead trình duyệt.
- Đo một lần trên Node 20.20.2, worker và fake-indexeddb riêng. ms; xuất gồm đọc snapshot, nhập gồm kiểm tra lại và replace. Nhịp kiểm tra luồng chính 16 ms có khoảng cách tối đa 32,5 ms ở 50.000 lượt; không phải FPS trình duyệt. Chưa có số đo UI Chromium (Vite reload khi chạy benchmark).

| Lượt | JSON | Parse | Validate | Nhập | CSV | JSON / CSV (byte) |
|---:|---:|---:|---:|---:|---:|---:|
|100|10,5|0,7|1,7|8,1|10,9|57.440 / 26.041|
|1.000|19,9|6,8|11,3|56,6|9,3|565.970 / 259.926|
|10.000|139,9|47,4|74,4|450,4|79,1|5.651.262 / 2.607.768|
|50.000|719,2|274,9|371,8|5.355,9|412,3|28.252.553 / 13.082.609|

## TASK 05C.1 — Universal Import & csTimer (2026-12-23)

- Mở rộng M13, không đổi Timer/Statistics Engine/IndexedDB v1. Picker và kéo-thả JSON/TXT/CSV cùng nhận diện nội dung; .TXT, MIME rỗng/octet-stream, BOM và CRLF/LF. Tên/nguồn/kích thước, bảng chọn phiên, xác nhận 3×3 hàng loạt, phiên đích, báo kết quả và mở phiên/lịch sử/thống kê.
- csTimer: thiếu properties vẫn đọc nhiều phiên/rank, không biến OH/BLD thành 333; raw duration 2011002 ms hợp lệ, giữ phạt và timestamp. UUID cũ giữ ổn định cho tệp lặp/nối thêm; sửa/cắt đầu/sắp xếp lại nguồn không được bảo đảm đối sánh tự động.
- CSV: Papa Parse 5.7.2 MIT (+ typings 5.5.3); hỗ trợ dấu phẩy/chấm phẩy, quote/newline, reordered/optional columns, giữ IDs/raw/penalty, không Replace All. Text-escape marker mới bảo toàn cả dấu nháy gốc; CSV cũ giữ nguyên dấu nháy mơ hồ và cảnh báo.
- Kiểm tra Windows: check/lint/build đạt, Vitest 88 đạt; E2E dev 46 đạt và 2 ca chỉ dành cho touch bỏ qua trên desktop (đã chạy ở mobile). Production 10 đạt, gồm TXT picker/drop, CSV vào context độc lập, persistence, nhập lặp và offline cùng hồi quy PWA/update. Đã xem ảnh desktop/mobile và sửa kế thừa kiểu bảng lịch sử. Không sử dụng database thật hoặc commit/push.

### Bổ sung M06 — Xem scramble 3D

2D mặc định, chuyển sang 3D để xoay góc nhìn của cùng scramble. [Kiểm thử chuột/cảm ứng](../../tests/e2e/cube-preview.spec.ts) đạt trên Chromium desktop và mobile giả lập (Windows, 2026-12-24). Không thay schema hoặc timer.

## TASK 06 — Production Readiness & Cloudflare Pages (2026-12-24)

### Phạm vi và thay đổi

- Trước task: Git main sạch; static SPA Svelte5/Vite8, pnpm 10.34.5; CI Ubuntu Node22 chỉ chạy production.spec desktop. PWA injectManifest, worker, lazy ECharts/3D và IndexedDB v1 đã có. Chưa có cấu hình Pages.
- Thêm [.node-version](../../.node-version), [headers](../../public/_headers), [hướng dẫn Pages](../deployment/CLOUDFLARE_PAGES.md). Sửa [CI](../../.github/workflows/ci.yml): Node24, E2E production desktop/mobile toàn suite, baseline build riêng cho safe-update. Không Actions deployment.
- Mở rộng [.gitignore](../../.gitignore) cho local credentials/backup/recordings/screenshots/tmp; giữ lockfile/assets/fixtures. Rà tên file tracked và mẫu private-key/token phổ biến không phát hiện ứng viên; không phải bảo đảm secret scan toàn diện.
- Sửa test harness cũ: nhãn Gốc không còn dấu hai chấm, scope close/delete trong dialog, không finish animation vô hạn. Thêm offline cold 3D. Không sửa UI/UX, core timer/statistics/scramble, DB schema hoặc dependencies/lockfile.
- Rà import case-sensitive bằng danh sách Git: không có unresolved import file; ứng viên `./src` trong Vite là directory alias hợp lệ. Không thấy hardcoded localhost/local Windows path runtime; localhost trong tests/config chỉ phục vụ kiểm thử. Dynamic imports/worker URLs được Vite phát ra asset hash. Lock có native packages Linux; chưa chạy Linux thật.
- Base mặc định / giữ nguyên. Không router nên không _redirects; không CSP/COEP/COOP. Headers revalidate file không version, immutable chỉ /assets hash; hosting thật cần xác nhận response.

### Actual checks

Windows, Node20.20.2, pnpm10.34.5, Playwright1.66.1 Chromium desktop và Pixel7 emulation; không dùng browser profile/database người dùng.

| Lệnh / bài kiểm | Kết quả thực tế |
| --- | --- |
| pnpm install --frozen-lockfile | PASS sau chạy CI=true ngoài sandbox và dừng Vite khóa lightningcss; lock không đổi. Lần đầu FAIL no-TTY, lần sau EPERM khóa native file. |
| pnpm check | PASS, 0 errors / 0 warnings |
| pnpm lint | PASS ban đầu; sau sửa tests có formatting FAIL đã format lại; kết quả cuối ghi bên dưới |
| pnpm test | PASS 92 tests / 7 files; lần trong sandbox FAIL spawn EPERM, chạy ngoài sandbox đạt |
| pnpm build | PASS, gồm typecheck + Vite + SW |
| pnpm exec playwright install chromium | PASS |
| PREVIEW_BUILD=1 CI=true pnpm test:e2e --output=test-results/production-clean | FAIL: 53 PASS, 3 FAIL, 2 skipped (desktop bỏ 2 touch-only, mobile chạy). 2 lỗi max-scale containment desktop/mobile; 1 locator delete desktop đã sửa sau lần chạy này. |
| Offline production / safe update / 3D | PASS cả desktop/mobile trong full run: 100 solves, inspection/audio, cold scramble/2D/ECharts, settings/sessions/history, JSON/CSV import/export, reload persistence; 3D cold offline drag; update qua build baseline có sẵn trong playwright-report/release-a, giữ solve sau reload, chặn update đang giải và khi còn tab khác. |
| Dev-only pnpm test:e2e đối chiếu | ABORTED: phát hiện tái sử dụng production server, không tính làm bằng chứng dev. Hai run đầu có artifact collision nên dùng full run production-clean độc lập làm evidence chính. |
| Linux Ubuntu / Node24 / Pages headers HTTPS / remote deploy / thiết bị thật / Firefox/Safari | NOT RUN. CI đã cấu hình nhưng chưa push/run remote. |

Bản chạy production đầu 46 PASS/10 FAIL/2 skipped gồm test harness cũ và artifact collision, không dùng để tuyên bố lỗi sản phẩm ngoài các lỗi được tái hiện độc lập. Không sửa assertions layout để che failure.

### Build đo thực tế

- dist: **4.196.694 bytes**, 56 files (gồm _headers và SW), khoảng 4,00 MiB, không phải compressed transfer.
- Entry JS: **385.917 bytes**, gzip build report **131,42 kB**; đây là entry, không phải tổng startup graph gồm cubing worker/lazy imports.
- Lazy 3D twisty: **789.959 bytes** (lớn nhất), gzip **203,00 kB**; Dashboard/ECharts **588.487 bytes**, gzip **197,85 kB**; backup worker **225.981 bytes**. WASM byte payload JS hai bản **553.558 / 553.524 bytes**. Không có .wasm rời.
- Workbox build: **58 entries / 4077,66 KiB**; Cache Storage runtime: **54 keys / 4.175.521 bytes**. Workbox deduplicate URL (manifest/icons xuất hiện lặp do include/public glob), không phải thiếu 4 assets. Không tính storage overhead.
- Cảnh báo: cubing `new URL(twsearch_wasm_bg.wasm)` không resolve build-time; source thực nạp Uint8Array từ lazy JS và truyền buffer vào WASM init, offline 333 đạt. Không chứng minh các puzzle ngoài scope. Vite chunk >500kB (3D/ECharts/WASM); plugin PWA dùng inlineDynamicImports deprecated; plugin timing warning; Playwright NO_COLOR/FORCE_COLOR. Không tắt warning hoặc cắt assets bằng tay.

### Blocker và bước tiếp

Max-scale timer containment FAIL ở desktop/mobile: span vượt parent khi 10 giây, chưa xác minh bằng thiết bị thật; không đổi UI hoặc nới oracle trong TASK06. Cần xử lý riêng trước khi coi CI xanh. Node24/Linux và Pages HTTP MIME/cache headers vẫn NOT RUN; không có bằng chứng deploy thực tế. [Cấu hình và checklist](../deployment/CLOUDFLARE_PAGES.md). Không commit/push/deploy, không xóa IndexedDB. Kết luận: **NOT READY FOR DEPLOYMENT** cho tới khi các regression được giải quyết và checks bắt buộc đạt.

### Kiểm tra cuối sau sửa locator

- `PREVIEW_BUILD=1 CI=true pnpm test:e2e --grep 'statistics, breakdown|stable decimal' --output=test-results/final-focused`: **2 PASS** (statistics desktop/mobile), **2 FAIL** (max-scale layout desktop/mobile). Không chạy lại toàn bộ suite sau sửa locator cuối; không cộng số thành một full-run PASS giả định.
- `pnpm lint`: **PASS** cuối cùng sau format README/test. `pnpm check`: **PASS** sau thay test, 0 errors/0 warnings; thay cuối chỉ scope locator, lint đạt. `git diff --check`: **PASS** (cảnh báo CRLF không phải whitespace error).
- CI baseline build command mới chưa chạy trên Ubuntu; local update dùng baseline production có sẵn từ task trước. Không claim CI xanh. Trạng thái cuối vẫn **NOT READY FOR DEPLOYMENT**.

## TASK 06C — Vite baseline build CLI fix (2026-12-25)

- Nguyên nhân: Vite 8.4.5 CLI không hỗ trợ --define; workflow dừng trước E2E. Không downgrade hoặc thêm dependency.
- [Workflow](../../.github/workflows/ci.yml) gọi `node scripts/build-update-baseline.mjs`. [Script](../../scripts/build-update-baseline.mjs) dùng Vite JavaScript API build({ define, build: { outDir } }), override APP_VERSION đúng chuỗi update-baseline chỉ trong baseline ở playwright-report/release-a. Production vẫn dùng package.json version, cấu hình không đổi.
- APP_VERSION được dùng trong metadata backup tại export.ts, được bundle vào backup worker. Đã kiểm baseline worker chứa update-baseline; production không chứa, entry hash khác và sw.js SHA256 khác. Script fail nếu SW thiếu hoặc giống production, không bỏ baseline hoặc skip update tests.
- Local: Windows Node20.20.2/pnpm10.34.5, check PASS (0 errors/warnings), lint PASS sau format script, unit PASS 92/92, pnpm build PASS, baseline API build PASS. Các warnings cubing WASM/chunk size/PWA deprecated option hiện có vẫn giữ nguyên. Không đổi UI/business logic/schema/test assertions.
- Full CI E2E local: `PREVIEW_BUILD=1 CI=true pnpm test:e2e` PASS **56 passed / 2 skipped / 0 failed** (2,8 phút). Hai skip có sẵn là touch-only trên desktop; cả hai chạy PASS trên mobile. PWA update PASS cả desktop/mobile với baseline mới. Không sửa hoặc vô hiệu hóa test nào trong TASK06C. Linux/Node24 local NOT RUN; GitHub Actions sau push cần xác nhận riêng. Kết quả mới thay thế blockers kiểm thử local TASK06 cũ; không phải bằng chứng deployment Pages.

### TASK 06C — Backup import E2E race (2026-12-25)

[Backup test](../../tests/e2e/backup.spec.ts) chờ nút Đóng enabled (working=false), Escape rồi dialog hidden, đúng solve 13.45 visible/enabled trước click. Root cause: DataPanel.receive(done) hiển thị success trước await store.load(); Settings.oncancel chặn Escape khi working. CI chậm khiến Escape bị bỏ qua, modal chặn click history. Không có bằng chứng cần sửa IndexedDB/production; không đổi production, force click, timeout hoặc skip.

Windows Node20.20.2/pnpm10.34.5: check/lint PASS, unit 92/92 PASS, production build và baseline API build PASS; backup bản sửa cuối repeat-each=3 cả desktop/mobile: 6/6 PASS; full PREVIEW_BUILD=1 CI=true pnpm test:e2e: 56 PASS, 2 skip touch-only desktop có sẵn, 0 FAIL. PWA update PASS cả hai. Ubuntu/Node24 được xác nhận riêng qua workflow sau push, không suy từ local.

## TASK 06C.2 — Comprehensive E2E stabilization (2026-12-25)

### Điều tra và thay đổi

Đã rà tests/e2e (kể cả benchmark opt-in), helpers/fixtures, Playwright/workflow, App shortcuts/onMount/active, Practice.load/run, Settings cancel/close và worker import transaction. Log run 51634467483 xác nhận backup đã đạt nhưng universal-import mobile timeout trong helper data sau reload offline. Run cũ không upload artifacts nên không có error-context/trace để tải; không giả định đã xem trace.

- Readiness SW/cache không phải readiness app/IndexedDB. App.shortcuts bỏ qua phím khi active (store busy/chưa có current) hoặc focus input/dialog. Helper setup nhấn s một lần không có chờ ready; phím không được Playwright tự phát lại. [Helper](../../tests/e2e/backup-helpers.ts) mới click Settings enabled, xác nhận đúng dialog và data-panel; không phụ thuộc shortcut/focus cho setup. Giữ test shortcut chuyên biệt.
- Import done hiển thị success trước await store.load và working=false. Helper importComplete chờ cả success lẫn nút Close enabled; closeSettings xác nhận dialog hidden sau Escape. Áp dụng xuyên backup/universal-import/production, tránh next-job bị bỏ qua và modal intercept. Không có bằng chứng cần sửa production.
- appReady dựa aria-disabled=false của timer gate có sẵn; áp dụng trước tương tác timer/visual. Không dùng test-only production flag. Bỏ 2 sleep trong visual; dùng web assertions + screenshot animation handling sẵn có.
- Context mặc định và context restore độc lập; không persistent profile/storageState chung, multi-tab chủ động chia sẻ theo test. SW/cache/IndexedDB thuộc context; preview strictPort và CI không reuse server. Screenshot cá nhân trong visual-results chỉ là output, không oracle dùng chung. Artifacts lỗi của runner qua test-results riêng.
- Giữ fullyParallel/3 workers/retries=0: timing CI chậm hơn là yếu tố phơi bày race, chưa có bằng chứng resource contention độc lập; sửa trạng thái thay vì tuần tự hóa che lỗi. Không tăng timeout, force click, thêm skip, dependency hay đổi UI/schema/business logic.
- [Playwright](../../playwright.config.ts) lưu screenshot only-on-failure, trace retain-on-failure và error-context mặc định. [CI](../../.github/workflows/ci.yml) upload test-results khi failure, retention 7 ngày.

### Bằng chứng local

Windows Node20.20.2/pnpm10.34.5. check/lint PASS sau format; unit 92/92 PASS; production build và baseline API build PASS (cảnh báo build cũ giữ nguyên). PREVIEW_BUILD=1 CI=true, retries=0, 3 workers. Stress backup + universal-import --repeat-each=5: **30/30 PASS** (mỗi test 5 desktop + 5 mobile). Full run 1: **56 PASS / 2 skip có sẵn / 0 fail**, 3,2 phút. Các kết quả tiếp ghi bên dưới; không suy CI Ubuntu/Node24 từ local.
- Full run 2: **56 PASS / 2 skip có sẵn / 0 fail**, 2,9 phút. Full run 3: **56 PASS / 2 skip có sẵn / 0 fail**, 3,0 phút. Ba lượt liên tiếp không retry, bao gồm offline và update desktop/mobile. Không giảm workers. Không chạy benchmark opt-in hoặc Firefox/WebKit/thiết bị thật trong task này.


## TASK 07 — GAN Smart Cube BLE & 3D Gyro Stage (2026-12-26)

### Phạm vi và thay đổi

- Thêm `gan-web-bluetooth@3.0.2` (MIT; kéo theo `aes-js@3.1.2` MIT và `rxjs@7.8.2` Apache-2.0), tải động qua `import('gan-web-bluetooth')` thành chunk riêng (`72,07 kB`, gzip `25,55 kB`), được Workbox precache cho offline PWA.
- Thêm pure domain [smart-cube.ts](../../src/core/cube/smart-cube.ts) (54 facelets Kociemba, bước xáo/nửa bước `2`/hoàn tác bước sai, chuyển đổi sang orbit & transformation của `cubing.js`, chuyển trục quaternion Gyro GAN → Three.js, tare `Reset Gyro` và `slerp`) và mở rộng [TimerEngine](../../src/core/timer/timer-engine.ts) với `SMART_INSPECT`, `SMART_START`, `SMART_STOP` (`source="SMART_CUBE"`, `clockSource="DISPATCH"`).
- Thêm adapter [gan-cube.ts](../../src/adapters/bluetooth/gan-cube.ts) (tuần tự hóa lệnh BLE GATT, sự kiện `FACELETS`/`MOVE`/`GYRO`/`BATTERY`/`HARDWARE`/`DISCONNECT`, chuẩn hóa/lưu cache MAC ở `localStorage`, hộp thoại nhập MAC dự phòng, xử lý mất kết nối giữa lượt qua `INTERRUPT`), controller [smart-cube.svelte.ts](../../src/features/cube/smart-cube.svelte.ts) và hộp thoại [SmartCubePanel.svelte](../../src/features/cube/SmartCubePanel.svelte).
- Giao diện kết nối theo phong cách `acubemy`: khối 3D trực tiếp luôn hiển thị ngay trung tâm phía trên chữ số đồng hồ ([CubeOrbit.svelte](../../src/features/cube/CubeOrbit.svelte) gắn `Object3D.quaternion` theo luồng Gyro + diễn hoạt từng mặt xoay), chỉ số `TPS | bước` bên dưới đồng hồ, và menu nhanh `● % pin ▾` (`Đặt lại khối`, `Đặt lại hướng Gyro`, `Thông tin khối`, `Ngắt kết nối`).
- Mở rộng `Solve.source` thêm `SMART_CUBE` trong JSON backup v1, CSV round-trip và bộ lọc Lịch sử mà không đổi cấu trúc bảng/index IndexedDB v1.

### Bằng chứng kiểm tra thực tế

- `pnpm check`: **PASS** (`svelte-check` 0 errors / 0 warnings, `tsc -p tsconfig.node.json` đạt).
- `pnpm lint`: **PASS** (ESLint + Prettier đạt).
- `pnpm test`: **PASS** **105/105 tests** trên **8 files** (13 bài kiểm trong [smart-cube.test.ts](../../tests/unit/smart-cube.test.ts)).
- `pnpm build`: **PASS** (Vite production build + `VitePWA` `injectManifest` precache 62 entries).
- `PREVIEW_BUILD=1 CI=true pnpm exec playwright test tests/e2e/smart-cube.spec.ts tests/e2e/cube-preview.spec.ts`: **PASS** **4/4** trên Chromium desktop & Pixel 7 mobile (kiểm chứng giải mã BLE Gen4 AES-128-CBC, xoay 3D theo `GYRO` + `Reset Gyro`, xoay từng mặt `MOVE` trực tiếp không remount `TwistyPlayer`, tự start/stop lượt và offline 3D/2D).
- Chưa kiểm thực tế trên phần cứng GAN i4 vật lý qua Web Bluetooth của trình duyệt người dùng (cần mở HTTPS hoặc `http://127.0.0.1:5173` / `4173` trên Chrome/Edge và ghép đôi trực tiếp).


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

Custom Background bổ sung vào Appearance, local-only và ngoài dữ liệu solves/sessions. Xem [yêu cầu](../requirements/SRS.md#custom-background) và [kiểm thử](../testing/TEST_CASES.md#custom-background).

## Dual Cube

Nền tảng hai GAN tại `/dev/dual-cube`, không triển khai luật, timer hoặc lưu trận. Mock kiểm tra hai luồng xen kẽ và vòng đời kết nối; [kiểm tra phần cứng](../testing/TEST_CASES.md#dual-cube) chưa chạy.

## Local Battle 1v1 — Giai đoạn 2

UI `/battle`, hai GAN, scramble chung, cấu hình và lịch sử trống. Chưa triển khai luật trận, timer hoặc tính điểm. Cần thử hai GAN vật lý.

## Local Battle 1v1 — Giai đoạn 3

Đã bổ sung kiểm tra xáo và READY độc lập, hỗ trợ hai GAN Gen4 giả lập trên Chromium desktop/mobile. Chưa xác minh hai thiết bị vật lý. Inspection, timer và điểm chưa triển khai.

## Local Battle 1v1 — Giai đoạn 4

Classic và Race, phát hiện giải xong, DNF và chuyển ván. Chưa kiểm chứng BLE vật lý, chưa tính điểm hoặc ghi lịch sử.

BATTLE-04 (cập nhật): Classic tính Inspection riêng từ readyMs của mỗi người. Người chơi có thể giải xong trước khi đối thủ kết nối; giữ kết quả và scramble của ván cho đến khi cả hai giải xong hoặc DNF mới cho chuyển ván. Race vẫn chờ cả hai READY để xuất phát chung.

## Local Battle 1v1 — Giai đoạn 5

BATTLE-05: Tính điểm, tổng kết và lưu lịch sử ván cục bộ. Chưa có Replay, CFOP hoặc khôi phục trận đang chơi sau reload.

BATTLE-05: Sau khi cả hai kết thúc (kể cả DNF), giữ kết quả 2 giây rồi tự chuyển ván, giữ BLE và tỷ số. Nếu đã thắng trận, chỉ mở tổng kết. Reset hoặc rời trang hủy chuyển ván.

## Hybrid Battle

Hybrid Battle hỗ trợ bốn tổ hợp với Classic và Race; kiểm tra bằng GAN giả lập không thay thế phần cứng.

BATTLE-06: Trong Cài đặt trận đấu, SPACE có thể gán cho một người, không trùng với đối thủ. Giữ 300 ms như A/L; không đổi Timer thường.

## Battle — Bố cục xoay ngang (2026-12-28)

BATTLE-07: Bố cục 2 cột cho điện thoại xoay ngang, đối xứng theo vị trí. Chromium desktop/mobile emulation: E2E Battle/Hybrid/dual GAN 20 PASS, phone landscape 4 PASS; pnpm check/lint PASS. Chưa kiểm thiết bị thật, Firefox/WebKit.

## Battle — Chạm cảm ứng (2026-12-28)

BATTLE-08: Chạm giữ/thả/nhấn dừng cho người chơi không dùng Smart Cube, dùng chung logic với phím. Chromium desktop + Pixel 7 emulation: E2E Battle/Hybrid/dual GAN/landscape/touch 26 PASS; pnpm check/lint/test (124) PASS. Sự kiện chạm trong E2E là PointerEvent tổng hợp; chưa kiểm điện thoại thật, Firefox/WebKit.

## Battle — Bluetooth Timer (2027-01-02)

BATTLE-09: Bluetooth Timer là phương thức thứ ba trong Battle, Classic và Race. Chromium desktop + Pixel 7 emulation: E2E Battle/Hybrid/dual GAN/timer 30 PASS; unit 199 PASS; pnpm check/lint PASS. Chưa kiểm timer thật, Firefox/WebKit.

## Battle — Viền sáng scramble và inspection (2027-01-02)

BATTLE-10: Viền sáng tiến độ scramble và đếm ngược inspection trong Battle, dùng chung component với Timer. Kiểm bằng Chromium desktop + Pixel 7 emulation; chưa kiểm thiết bị thật, Firefox/WebKit.

## Cat Pet (2026-12-28)

FR-CAT-006: thêm cảm ứng, bốn chế độ hành vi và giới hạn vẽ mobile trong adapter, giữ nguyên engine. Kiểm thử bằng giả lập Playwright; chưa đo pin hoặc kiểm thiết bị thật.

FR-CAT-005: thêm credit và giấy phép MIT ngoại tuyến trong Cài đặt. Không thay đổi engine hoặc xác minh thêm quyền phân phối từ Bitan.

FR-CAT-001…004: tích hợp engine Cat Cursor Pet từ CatCursor (vendor không đổi) thành overlay tùy chọn, mặc định tắt. Windows/Chromium: pnpm check, lint, test (139), build PASS; E2E Chromium desktop + Pixel 7 94 PASS / 8 skip; PREVIEW_BUILD cat-pet + production + update 6 PASS. Chưa kiểm Firefox/WebKit, thiết bị thật, deploy. **Rủi ro giấy phép:** [audit của CatCursor](../../THIRD_PARTY_NOTICES.md#cat-cursor-pet-engine) chưa xác minh quyền thương mại đối với các đoạn trùng với Playground của Bitan; chưa phát hành công khai cho đến khi chủ dự án quyết định.
FR-CAT-007: mở 12 COATS đã có trong rig từ upstream revision đã ghi trong THIRD_PARTY_NOTICES; preview tĩnh, không sửa vendor hoặc thêm asset/dependency.

## Mobile tab transition layering � 2026-12-29

Fixed View Transition overlay ordering: mobile navigation has an independent stationary named snapshot above tab-content; content snapshots are clipped to the measured navigation boundary. Existing slide/opacity timing, backdrop, safe area and document scrolling remain unchanged; desktop CSS is unchanged. Regression: tests/e2e/tab-navigation.spec.ts (Timer/History/Statistics/Battle repeated navigation). Physical devices and Firefox/WebKit not run.

Cat Pet overlay: manual popover trong top layer, đưa lên lại khi mở dialog; pointer-events none, không đổi engine hoặc tùy chọn ẩn khi giải/inspection.

## Solve Reconstruction — smart cube (2027-01-02)

Phạm vi: ghi/lưu/phát lại tái hiện lượt smart cube ở Timer (bước + gyro tùy chọn), IndexedDB v2 bảng `reconstructions`, backup JSON kèm bước (ô tick) và file `.json.gz` riêng cho gyro. Không áp dụng Battle, camera, Stackmat/Bluetooth Timer; không chỉnh sửa/annotate bước.

Bằng chứng (Windows, Chromium Playwright): `pnpm check`, `pnpm lint`, `pnpm test` (16 files / 181 tests), `pnpm build`; E2E Chromium desktop + mobile toàn bộ (107 passed, 11 skipped có sẵn) kèm `smart-cube.spec.ts` (TC-RECON-005) và `reconstruction.spec.ts` (TC-RECON-006); `PREVIEW_BUILD=1` cho hai spec này (đạt; một lần chạy song song `smart-cube` desktop hỏng ở bước `toHaveAttribute` có từ trước, chạy lại 4/4 đạt). Chưa chạy: Firefox/WebKit, GAN thật (tần số gyro, resync thực tế), đo dung lượng trên thiết bị.

FR-RECON-007 — ký hiệu góc nhìn (2027-01-02): `pnpm check`, `pnpm lint`, `pnpm test` (17 files / 190 tests, thêm 7 test `view-notation`), `pnpm build` đạt. E2E Chromium toàn bộ: 104 passed, 11 skipped, 3 failed → đã sửa 2 lỗi `smart-cube` (TC-RECON-005 dùng selector của trình phát cũ: `.recon-moves`, nút "Cuối"; nay dùng `.recon-move-chip` và thanh tua), chạy lại desktop + mobile đạt; lỗi `cat-pet` touch (mobile) chạy riêng 3/3 đạt, không liên quan thay đổi. `reconstruction.spec.ts` (TC-RECON-006/007) đạt desktop + mobile. Chưa chạy: GAN thật có gyro (ngưỡng chống rung, độ trễ gyro so với bước), Firefox/WebKit.
