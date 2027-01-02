# Test Cases — Core Timer MVP

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Ca theo thiết kế; kết quả thực chạy theo task trong [Roadmap](../product/ROADMAP.md) |
| Last Updated | 2026-12-23 |
| Related Documents | [SRS](../requirements/SRS.md), [Test Plan](TEST_PLAN.md), [Data Model](../architecture/DATA_MODEL.md), [RTM](../management/REQUIREMENTS_TRACEABILITY.md) |

## TASK 07 — GAN Smart Cube BLE (2026-12-26)

[Smart cube unit](../../tests/unit/smart-cube.test.ts): đối chiếu phép xoay 54 facelets và chuyển đổi orbit/transformation với `cubing/puzzles` `KPuzzle`, ánh xạ hệ trục quaternion Gyro GAN → Three.js + tare `Reset Gyro` + `slerp` đường ngắn nhất, theo dõi tiến độ scramble (bước đơn, nửa bước `2`, gợi ý hoàn tác bước sai, đổi scramble), FSM `SMART_INSPECT`/`SMART_START`/`SMART_STOP` với phạt inspection và gián đoạn khi mất kết nối, chỉ lưu cache MAC sau khi giải mã gói tin hợp lệ, tuần tự hóa lệnh BLE GATT và round-trip backup JSON/CSV với `source="SMART_CUBE"`. [Smart cube E2E](../../tests/e2e/smart-cube.spec.ts): giả lập GATT Gen4 mã hóa AES-128-CBC trên Chromium desktop/mobile, xác minh hộp thoại nhập MAC, khối 3D trung tâm xoay `Object3D.quaternion` theo `GYRO` + `Reset Gyro`, cập nhật `currentPattern` theo từng `MOVE` mà không dựng lại `TwistyPlayer`, tự bắt đầu/dừng lượt và hiển thị `TPS | bước`.

## TASK 05C.1 — Universal Import (2026-12-23)

[Universal unit/integration](../../tests/unit/universal-import.test.ts): TXT/JSON, BOM, MIME rỗng/octet-stream, phiên không liên tục/rỗng/thiếu metadata, raw 2011002 ms, PLUS2/DNF/splits, ties, lặp và nối 100 lượt; CSV comma/semicolon, reorder/optional columns, quote/newline/tiếng Việt, ID và timestamps, formula marker, legacy ambiguity, validation và statistics. [E2E](../../tests/e2e/universal-import.spec.ts): picker và drop TXT, xác nhận event hàng loạt, map phiên đích, persistence, không trùng, CSV vào context độc lập; cùng ca chạy production offline với PREVIEW_BUILD=1.

## TASK 05C — 2026-12-23

M13: [unit/integration](../../tests/unit/backup.test.ts) và [E2E](../../tests/e2e/backup.spec.ts) kiểm round-trip, thống kê, trùng/xung đột, clone, replace, quota/rollback, CSV và csTimer. M15: chạy Playwright với PREVIEW_BUILD=1 sau build; [offline](../../tests/e2e/production.spec.ts) mở Dashboard lần đầu khi mất mạng, 10 lượt, đổi phiên, xuất/nhập và reload. [Update](../../tests/e2e/update.spec.ts) dùng bản trước tại playwright-report/release-a và bản mới tại dist; thiếu bản trước thì skip. Benchmark riêng: BACKUP_BENCH=1, Playwright desktop trên dev, DB thử UUID.

## TASK 05B — 2026-12-23

[Định dạng](../../tests/unit/presentation.test.ts), [tương thích v1/reset](../../tests/unit/storage.test.ts), [cài đặt, phím tắt, Focus, thao tác nhanh](../../tests/e2e/settings.spec.ts) và [ảnh responsive](../../tests/e2e/visual.spec.ts). Mỗi context Chromium có IndexedDB riêng; không dùng hồ sơ thật.

## TASK 04 - 2026-12-23

[Statistics](../../tests/unit/statistics.test.ts) so rolling với oracle seed cố định, kiểm trim/DNF/ties, PB, Sub-X và benchmark. [Chromium](../../tests/e2e/timer.spec.ts) bao gồm breakdown, biểu đồ và lịch sử qua ranh giới 30 lượt.

## TASK 03 - 2026-12-23

[Storage](../../tests/unit/storage.test.ts) kiểm init/reopen, isolation, cascade, rollback, revision, undo và 10.000 lượt với fake-indexeddb. [E2E](../../tests/e2e/timer.spec.ts) kiểm reload và quản lý lịch sử trên Chromium.

## TASK 02 - 2026-12-23

[Unit](../../tests/unit/practice.test.ts) kiểm biên inspection, gián đoạn, phạt, buffer và race; [Chromium](../../tests/e2e/timer.spec.ts) kiểm worker, 54 sticker, inspection, lịch sử và chỉnh phạt. Không thay thế kiểm thử offline và thiết bị thật.

## TASK 01 - 2026-12-23

[Unit](../../tests/unit/timer-engine.test.ts)/[E2E](../../tests/e2e/timer.spec.ts) chạy core/input subset TC-001…006 với RAM, chưa DB/inspection/scramble. Actual unit36/36, E2E11 passed/1 skipped; [Roadmap](../product/ROADMAP.md#task-01--core-timer-2026-12-23) ghi môi trường/lệnh. Giữ NOT RUN của TC MVP vì chưa chạy đủ mọi branch/AC, không đánh đồng với suite TASK 01 đã chạy.

## 1. Quy ước thực thi

TC là test design, không phải script đã có. Dùng fake clock cho biên thuật toán, browser thật cho input/IDB/SW, máy thật cho cảm ứng và accessibility. Mỗi scenario được reset snapshot độc lập, không cộng dồn dữ liệu giữa nhánh nếu không ghi rõ. Khi nói preview/import error, đối chiếu DB trước/sau bằng field values/IDs/counts, không chỉ toast. DNF/missing là tagged values theo SRS. Mọi số performance là target chưa đo. Mỗi test cần log environment/steps/actual/evidence khi chuyển status; chưa được chuyển từ NOT RUN trong Phase 0.

Nhiều boundary trong một case là data-driven variants của cùng hành vi, không tăng sốcase để làm đẹp coverage. Expected có cả AC và invariant, không gọi cùng hàm production để xác nhận chính nó. Mọi branch liệt kê trong Steps phải được ghi actual riêng khi chạy.

## 2. Requirement-level cases và targeted edge cases

### TC-001 — Bắt đầu và dừng lượt

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-001 |
| Requirement ID | FR-TIMER-001 |
| Title | Bắt đầu và dừng lượt |
| Priority | P0 |
| Preconditions | Storage mở, session/current scramble sẵn sàng, Idle |
| Test Data | Clock start1000ms, stop13345ms; hold300; inspection=false |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: down/up rồi stop down; Khóa snapshot; hold đủ; release start; down stop đóng băng duration.<br>3. Thử nhánh thay thế: Inspection bật đi qua FR-INSPECTION-001.<br>4. Tạo lỗi: Sai clock hoặc event không hợp lệ không commit; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given start=1000 và stop=13345 ms cùng origin, When stop hợp lệ, Then durationMs=12345 và không tính theo rAF. Hậu điều kiện: Có đúng một draft UUID, thời gian gốc giữ nguyên. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-002 — Chống stop/save lặp

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-002 |
| Requirement ID | FR-TIMER-002 |
| Title | Chống stop/save lặp |
| Priority | P0 |
| Preconditions | Running với attemptId |
| Test Data | AttemptA Running; keydown Space + pointerdown cùng task; up lặp; draftUUID cố định |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Hai down gần nhau hoặc up sau stop; Chấp nhận stop đầu; latch đến mọi input nhả; persist idempotent.<br>3. Thử nhánh thay thế: Save retry cùng ID nếu ack không rõ.<br>4. Tạo lỗi: Từ chối ID có nội dung khác, báo conflict; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given một Running attempt, When keyboard và pointer cùng stop rồi up, Then chỉ một draft và một bản ghi. Hậu điều kiện: Một solve duy nhất và không start từ stop-up. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-003 — Focus, tab và reload

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-003 |
| Requirement ID | FR-TIMER-003 |
| Title | Focus, tab và reload |
| Priority | P0 |
| Preconditions | Đang Holding/Ready/Inspecting/Running |
| Test Data | Hold thứ2 ở inspection9000ms; blur; Running background5000ms rồi stop |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: blur, hidden, pointercancel hoặc reload; Hủy hold; active clock giữ chạy và gắn interrupted; stop yêu cầu lưu/discard.<br>3. Thử nhánh thay thế: Người dùng lưu có cờ sau xác nhận.<br>4. Tạo lỗi: Reload mất attempt chưa commit, cảnh báo best effort không bịa khôi phục; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given Inspecting có hold thứ hai, When blur, Then về Inspecting, thời gian quan sát không reset; Given Running hidden rồi stop, Then yêu cầu xác nhận trước save. Hậu điều kiện: Không có tự auto-save lượt gián đoạn. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-004 — Keyboard adapter

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-004 |
| Requirement ID | FR-INPUT-001 |
| Title | Keyboard adapter |
| Priority | P0 |
| Preconditions | Trang Timer có focus, không form/dialog |
| Test Data | Space down0ms; up299/300/301ms; repeat ở100/200ms |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Space keydown/keyup; Prevent default cho Space được nhận; phát semantic down/up đã normalize.<br>3. Thử nhánh thay thế: Đủ hold xác định cả khi callback Ready chưa vẽ.<br>4. Tạo lỗi: repeat/composition/modifier input bị bỏ qua; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given hold300, When keyup tại299 ms, Then Idle; When tại300 ms, Then start; repeat không reset hold. Hậu điều kiện: Không cuộn trang, không kích hoạt control khác. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-005 — Touch/pointer adapter

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-005 |
| Requirement ID | FR-INPUT-002 |
| Title | Touch/pointer adapter |
| Priority | P0 |
| Preconditions | Vùng timer enabled |
| Test Data | pointer1 primary; pointer2 secondary; cancel pointer1; vùng timer và vùng scroll |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: primary pointerdown/up/cancel; Capture pointer đang sở hữu; chỉ timer region touch-action none; release đúng owner.<br>3. Thử nhánh thay thế: Chuột primary cũng dùng adapter; keyboard không cướp chu kỳ.<br>4. Tạo lỗi: Secondary pointer/nonprimary/ghost click bỏ; cancel không start/stop; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given pointer1 Holding, When pointer2 up hoặc cancel pointer1, Then không start; chỉ pointer1 up đủ hold mới start. Hậu điều kiện: Một chu kỳ rõ ràng, controls ngoài vẫn cuộn/chạm được. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-006 — Input an toàn và keyboard access

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-006 |
| Requirement ID | FR-INPUT-003 |
| Title | Input an toàn và keyboard access |
| Priority | P0 |
| Preconditions | Form/menu/dialog hoặc Timer được focus |
| Test Data | Rename input 'Buổi tập'; modal Settings; timer focusable |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Space/Tab/Enter; Form giữ hành vi native; timer có nhãn và focus visible; control truy cập Tab/Enter.<br>3. Thử nhánh thay thế: Screen reader dùng button timer với quy tắc giữ/thả mô tả.<br>4. Tạo lỗi: Không global shortcut khi modal mở; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given rename field chứa Space, When gõ, Then tên thay đổi và timer đứng yên; Tab mở settings được, focus quay lại đúng nơi. Hậu điều kiện: Thao tác dữ liệu không bị hiểu nhầm là timer. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-007 — Sinh scramble 3×3

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-007 |
| Requirement ID | FR-SCRAMBLE-001 |
| Title | Sinh scramble 3×3 |
| Priority | P0 |
| Preconditions | Storage/session hợp lệ, module cubing tải được |
| Test Data | Requests A-old/B-new; response reversed; worker fails once; offline assets đủ |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Mở Timer hoặc commit lượt; Request randomScrambleForEvent 333, canonicalize, prefetch tối đa một next.<br>3. Thử nhánh thay thế: Offline dùng asset đã cache.<br>4. Tạo lỗi: Worker lỗi báo retry, disable start; bỏ response cũ; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given hai request khác session, When request cũ trả muộn, Then không thay current của session mới; offline sinh scramble mới được. Hậu điều kiện: current ready có string và generator metadata. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-008 — Preview 2D cùng trạng thái

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-008 |
| Requirement ID | FR-SCRAMBLE-002 |
| Title | Preview 2D cùng trạng thái |
| Priority | P0 |
| Preconditions | Có current canonical scramble |
| Test Data | Scramble R U R' U'; U_WHITE_F_GREEN; save và details |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: current thay đổi; Render 3×3 2D với orientation cố định từ đúng chuỗi.<br>3. Thử nhánh thay thế: Text và mô tả mặt hỗ trợ khi không nhìn hình.<br>4. Tạo lỗi: Preview lỗi có trạng thái error và retry, không gán preview khác; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given công thức R U R' U', When preview và save, Then mô hình được apply cùng công thức/orientation và Solve.scramble khớp. Đổi 2D/3D ở panel và dialog, kéo chuột/vuốt đổi góc nhìn; timer vẫn IDLE và scramble không đổi. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-009 — Copy và đổi scramble

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-009 |
| Requirement ID | FR-SCRAMBLE-003 |
| Title | Copy và đổi scramble |
| Priority | P1 |
| Preconditions | Idle, không input giữ/draft |
| Test Data | Clipboard allowed/denied; Idle và Running; next buffer |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Chọn Copy hoặc Next; Copy current dưới user gesture; Next lấy buffer rồi prefetch.<br>3. Thử nhánh thay thế: Clipboard không hỗ trợ: cho chọn text/copy thủ công.<br>4. Tạo lỗi: Running/Holding/Inspecting không cho đổi; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given Idle, When Next, Then text/preview đổi cùng nhau; When Copy bị deny, Then không làm mất current. Hậu điều kiện: Không tạo solve vì đổi scramble. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-010 — Inspection và penalty tự động

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-010 |
| Requirement ID | FR-INSPECTION-001 |
| Title | Inspection và penalty tự động |
| Priority | P0 |
| Preconditions | inspection snapshot bật, current ready |
| Test Data | inspection elapsed14999/15000/16999/17000ms với hold thứ2 gồm300ms |
| Steps | 1. Nhấn một lần: Inspecting ngay từ down, nhả vẫn Inspecting.<br>2. Giữ lần kế không dừng inspection; nhả khi Ready bắt đầu timer và chốt phạt.<br>3. Khi tắt inspection, giữ đủ và nhả lần đầu chạy ngay.<br>4. Nhả sớm lần kế vẫn Inspecting; hủy inspection không sinh solve. |
| Expected Result | Given inspection 14999/15000/16999/17000 ms, When release start, Then NONE/PLUS2/PLUS2/DNF tương ứng. Hậu điều kiện: Draft có inspectionMs và penalty. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-011 — Cảnh báo inspection

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-011 |
| Requirement ID | FR-INSPECTION-002 |
| Title | Cảnh báo inspection |
| Priority | P0 |
| Preconditions | Đang inspection, sound tùy cài đặt |
| Test Data | Clock7900→12100ms; sound true/false; callback sau Running |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Clock đi qua 8000/12000 ms; Hiện nhãn mỗi mốc, âm nếu enabled/được phép.<br>3. Thử nhánh thay thế: Muted/permission denied vẫn có chữ.<br>4. Tạo lỗi: Callback chậm không phát dồn cảnh báo đã qua hoặc đổi penalty; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given clock nhảy7900→12100, When update, Then phát tối đa mốc12 và không phát8 sau đó; sound disabled vẫn có visual. Hậu điều kiện: Không âm thanh thừa sau Running. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-012 — Lưu, lịch sử và details

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-012 |
| Requirement ID | FR-SOLVE-001 |
| Title | Lưu, lịch sử và details |
| Priority | P0 |
| Preconditions | Draft hợp lệ hoặc có solve đã commit |
| Test Data | SessionA; raw12345ms; sourceKEYBOARD; reload và history2 trang |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Stop bình thường hoặc mở History/Details; Save cùng ID; commit rồi thêm history phân trang mới nhất; details hiện raw/penalty/effective/scramble/source/inspection.<br>3. Thử nhánh thay thế: Interruption chọn lưu trước transaction.<br>4. Tạo lỗi: Lỗi lưu giữ draft và không hiện saved/PB mới; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given sessionA và draft, When commit và reload, Then đúng một solveA, details giữ raw/scramble/source. Hậu điều kiện: Đọc lại details đúng bản commit. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-013 — Chỉnh penalty

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-013 |
| Requirement ID | FR-SOLVE-002 |
| Title | Chỉnh penalty |
| Priority | P0 |
| Preconditions | Solve chưa xóa, Idle |
| Test Data | Raw12345ms; penalty NONE/PLUS2/DNF; inspection15000; reason MANUAL_OVERRIDE |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Chọn NONE/PLUS2/DNF trong details; Xác nhận override inspection nếu có; commit penalty/reason/updatedAt; invalidates stats.<br>3. Thử nhánh thay thế: Bỏ chọn thay đổi trước save không ghi.<br>4. Tạo lỗi: Concurrent edit guard báo conflict/reload; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given raw12345, When PLUS2→DNF→NONE, Then raw12345, Single14.34→DNF→12.34, stats/PB khớp commit. Hậu điều kiện: durationMs không đổi. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-014 — Xóa một solve

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-014 |
| Requirement ID | FR-SOLVE-003 |
| Title | Xóa một solve |
| Priority | P0 |
| Preconditions | Solve active, Idle |
| Test Data | Session có PB Single10s và các cửa sổ; delete confirm/cancel; tombstone |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Delete trong details/history; Hiển thị tên/thời gian xác nhận; transaction tombstone; ẩn và cấp Undo token.<br>3. Thử nhánh thay thế: Cancel không thay dữ liệu.<br>4. Tạo lỗi: Write lỗi giữ solve active, không toast đã xóa; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given solve đang là PB, When delete commit, Then bỏ khỏi mọi cửa sổ/PB và backup còn deletedAt. Hậu điều kiện: Tombstone tồn tại, stats/PB tính lại. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-015 — Undo xóa

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-015 |
| Requirement ID | FR-SOLVE-004 |
| Title | Undo xóa |
| Priority | P0 |
| Preconditions | Token chưa hết hạn và record revision khớp |
| Test Data | Deleted solveX revision2; Undo tại9999/10000ms; session gốcA |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Undo trước 10000 ms; Transaction clear deletedAt, restore thứ tự; invalidates stats.<br>3. Thử nhánh thay thế: Undo ở session khác phục hồi session gốc, không chuyển session âm thầm.<br>4. Tạo lỗi: Hết hạn/reload/stale edit từ chối có lý do; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given deleted solveIdX, When Undo tại9999 ms, Then restoreX; tại10000 ms thì từ chối, không đổi DB. Hậu điều kiện: Không tạo ID mới. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-016 — Tạo và đổi tên session

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-016 |
| Requirement ID | FR-SESSION-001 |
| Title | Tạo và đổi tên session |
| Priority | P0 |
| Preconditions | Idle, storage writable |
| Test Data | Tên whitespace, 'Buổi sáng',80/81 Unicode code points; trùng tên UUID khác |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Create/Rename; Validate tên; UUID mới hoặc update đúng session; puzzle333.<br>3. Thử nhánh thay thế: Trùng tên cho phép, gắn ngày/ID để phân biệt.<br>4. Tạo lỗi: Tên rỗng/81 ký tự từ chối; lỗi ghi không thêm UI giả; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given tên toàn khoảng trắng, When create, Then báo lỗi; Given tên hợp lệ, Then reload còn đúng UUID/name. Hậu điều kiện: Một session default tối thiểu, metadata bền. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-017 — Chuyển session và isolation

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-017 |
| Requirement ID | FR-SESSION-002 |
| Title | Chuyển session và isolation |
| Priority | P0 |
| Preconditions | Idle, mọi input nhả, không draft |
| Test Data | SessionA5 solves, sessionB0; switch Idle và Running; old request trễ |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Chọn session khác; Đổi activeSessionId; load history/stats riêng; invalidate request cũ.<br>3. Thử nhánh thay thế: Danh sách chưa sẵn sàng có loading.<br>4. Tạo lỗi: Active attempt khóa chuyển, không di chuyển solve; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given A có5 solve B có0, When chuyểnB, Then current stats “—”; khi RunningA chuyển bị khóa và solve vẫn A. Hậu điều kiện: Không lẫn scramble/history/PB. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-018 — Single và Mo3

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-018 |
| Requirement ID | FR-STAT-001 |
| Title | Single và Mo3 |
| Priority | P0 |
| Preconditions | Snapshot session cùng revision |
| Test Data | 10/11/12s; hai solves; mộtDNF; source array frozen |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Commit hoặc mở Statistics; Lọc active solves; sort; tính current Single/Mo3.<br>3. Thử nhánh thay thế: Thiếu lượt hiển thị “—”.<br>4. Tạo lỗi: DNF tagged result không số0; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given10000,11000,12000 ms, When Mo3, Then11.00; thay một DNF → DNF; chỉ2 solve → “—”. Hậu điều kiện: Kết quả deterministic. |
| Test Type | Unit / Integration |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-019 — Ao5, Ao12, Ao100

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-019 |
| Requirement ID | FR-STAT-002 |
| Title | Ao5, Ao12, Ao100 |
| Priority | P0 |
| Preconditions | Snapshot có các cửa sổ session |
| Test Data | Ao5[10,11,12,13,DNF] và[10,11,12,DNF,DNF]; Ao10095x10+5DNF và94x10+6DNF |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Recalculate averages; Trim đúng k theo BR-011 và round cuối.<br>3. Thử nhánh thay thế: Có tối đa k DNF vẫn tính nếu không còn DNF sau trim.<br>4. Tạo lỗi: Không mutate lịch sử; >k DNF ra DNF; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given Ao5=10,11,12,13,DNF giây, Then12.00; thêm DNF thứ2 → DNF; Ao100 có5 DNF vẫn hữu hạn,6 DNF→DNF. Hậu điều kiện: Current average đúng cửa sổ gần nhất. |
| Test Type | Unit / Integration |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-020 — Recalculate sau mọi mutation

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-020 |
| Requirement ID | FR-STAT-003 |
| Title | Recalculate sau mọi mutation |
| Priority | P0 |
| Preconditions | Snapshot/version hiện tại |
| Test Data | Session revision1/2/3; recalc2 trả sau3; chuỗi edit/delete/undo/import |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Add/edit/delete/undo/import hoặc change tab; Tính current và all-window best theo revision; chỉ publish revision mới nhất.<br>3. Thử nhánh thay thế: Có thể dùng full recompute và show loading.<br>4. Tạo lỗi: Worker/async cũ bị discard; lỗi tính không ghi vào raw; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given edit và delete liên tiếp, When recalc edit hoàn tất muộn, Then chỉ kết quả revision delete hiển thị; khớp full recompute. Hậu điều kiện: Không stale stats/PB. |
| Test Type | Unit / Integration |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-021 — PB theo session và metric

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-021 |
| Requirement ID | FR-PB-001 |
| Title | PB theo session và metric |
| Priority | P0 |
| Preconditions | Có ít nhất một cửa sổ hữu hạn |
| Test Data | PB Single/Mo3/Ao5/Ao12/Ao100; edit/delete/undo từ cửa sổ tốt nhất |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Load/recalculate; Tìm min Single/Mo3/Ao5/Ao12/Ao100; lưu reference derive trong RAM.<br>3. Thử nhánh thay thế: Ties chọn sớm nhất; all DNF → “—”.<br>4. Tạo lỗi: Không dùng cache từ session khác; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given bestAo5 rồi sửa penalty/xóa phần tử, When recompute, Then best đổi/mất đúng lịch sử; không giữ PB mồ côi. Hậu điều kiện: PB có cửa sổ giải thích được. |
| Test Type | Unit / Integration |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-022 — Thông báo PB

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-022 |
| Requirement ID | FR-PB-002 |
| Title | Thông báo PB |
| Priority | P0 |
| Preconditions | Trước commit đã có PB hữu hạn của metric |
| Test Data | PB12.34s, new12.34 và12.33; import100 solves; write aborted |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Thêm solve mới commit; Chỉ thông báo New PB khi tốt hơn strict; nêu metric.<br>3. Thử nhánh thay thế: PB đầu tiên chỉ nhãn “PB đầu tiên”; import/recalc edit không chạy ăn mừng hàng loạt.<br>4. Tạo lỗi: Save lỗi không thông báo; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given PB12.34, When score12.34, Then tied, không New PB; 12.33 commit → New PB đúng session. Hậu điều kiện: Không cản lượt tiếp hoặc phụ thuộc animation. |
| Test Type | Unit / Integration |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-023 — Cài đặt timer

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-023 |
| Requirement ID | FR-SETTINGS-001 |
| Title | Cài đặt timer |
| Priority | P1 |
| Preconditions | Idle, settings đã load |
| Test Data | Hold0/300/500/1000/1050; precision2/3; thay settings ở tabB trong attemptA |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Đổi hold/inspection/sound/precision; Validate và persist singleton; snapshot cho lượt tiếp theo.<br>3. Thử nhánh thay thế: Restore defaults có preview chỉ settings, không solve.<br>4. Tạo lỗi: Lỗi ghi rollback UI/ghi chưa lưu rõ; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given hold300 đang active, When settings thay thành500, Then current vẫn300; lượt tiếp500; 1050 từ chối. Hậu điều kiện: Reload giữ giá trị hợp lệ. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-024 — Theme và Focus Mode

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-024 |
| Requirement ID | FR-SETTINGS-002 |
| Title | Theme và Focus Mode |
| Priority | P1 |
| Preconditions | App shell sẵn sàng |
| Test Data | Theme system/light/dark; focus true; mobile portrait/landscape; reload |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Theme system/light/dark hoặc Focus toggle; Persist lựa chọn; ưu tiên timer, ẩn panel khi tập; mở lại dễ tìm.<br>3. Thử nhánh thay thế: System thay theme khi app idle cũng phản ánh.<br>4. Tạo lỗi: Không ẩn Error/Undo/stop/control thiết yếu; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given dark+focus, When reload/mobile rotate, Then tương phản/đồng hồ/control vẫn đọc và thoát Focus bằng keyboard được. Hậu điều kiện: Không đổi dữ liệu solve. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-025 — IndexedDB và migration

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-025 |
| Requirement ID | FR-STORAGE-001 |
| Title | IndexedDB và migration |
| Priority | P0 |
| Preconditions | Browser hỗ trợ IndexedDB |
| Test Data | DBempty hai tabs; schema fixture v1→fixture upgrade abort; blocked connection |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Open app/reopen/upgrade; Mở schema version1; tạo session/settings nếu trống trong transaction; query theo index.<br>3. Thử nhánh thay thế: versionchange đóng connection cũ để nâng cấp an toàn khi Idle.<br>4. Tạo lỗi: Blocked/open/migration fail báo recovery, không reset DB; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given database cũ fixture, When migration lỗi, Then rollback và không xóa DB; lần đầu có đúng một default session. Hậu điều kiện: Dữ liệu đã commit còn nguyên qua reopen. |
| Test Type | Integration / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-026 — Write failure và cứu bản nháp

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-026 |
| Requirement ID | FR-STORAGE-002 |
| Title | Write failure và cứu bản nháp |
| Priority | P0 |
| Preconditions | Có draft chưa commit |
| Test Data | QuotaExceeded sau stop raw12345; cùng UUID; recovery file local |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: QuotaExceeded/transaction abort/open failure; Báo chưa lưu, giữ UUID/raw, cho retry và tải recovery JSON.<br>3. Thử nhánh thay thế: Người dùng discard phải xác nhận.<br>4. Tạo lỗi: Download không thành công không coi đã cứu; tab kill có thể mất RAM; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given quota hết, When stop, Then không saved/PB; retry khi đủ chỗ tạo một record; recovery JSON import được. Hậu điều kiện: Không ghi trùng hoặc âm thầm bỏ kết quả. |
| Test Type | Integration / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-027 — Integrity nhiều tab

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-027 |
| Requirement ID | FR-STORAGE-003 |
| Title | Integrity nhiều tab |
| Priority | P0 |
| Preconditions | Hai tab cùng origin và DB |
| Test Data | TabA/B cùng solve revision1; A delete; B edit/Undo stale; orphanFK fixture |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Concurrent mutation hoặc notification; Writes guarded; add độc lập ID; invalidate/reload read model qua connection signals/BroadcastChannel nếu có.<br>3. Thử nhánh thay thế: Không có BroadcastChannel: refresh snapshot ở focus/before mutation.<br>4. Tạo lỗi: Stale edit/Undo báo conflict không overwrite; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given tabA delete, tabB edit revision cũ, When B commit, Then conflict; ID/session orphan import bị chặn. Hậu điều kiện: FK hợp lệ và không mất mutation đã commit. |
| Test Type | Integration / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-028 — Validate và preview JSON

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-028 |
| Requirement ID | FR-IMPORT-001 |
| Title | Validate và preview JSON |
| Priority | P0 |
| Preconditions | Idle, không draft, chọn file local |
| Test Data | Valid backup Data Model; malformed JSON,wrong FK,counts,unsupported version,100001 solves |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Chọn Import; Kiểm tra size/format/schema/fields/FK/count, hiển thị summary conflicts và lựa chọn settings.<br>3. Thử nhánh thay thế: Cancel preview không ghi; unsupported version hướng dẫn rõ.<br>4. Tạo lỗi: Invalid JSON/ID dup/NaN encoded không hợp lệ từ chối toàn bộ; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given file sai FK hoặc100001 solves, When preview, Then báo vị trí lỗi/count và DB giữ nguyên. Hậu điều kiện: Chưa thay DB trước confirm. |
| Test Type | Integration / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-029 — Merge nguyên tử, conflict resolution

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-029 |
| Requirement ID | FR-IMPORT-002 |
| Title | Merge nguyên tử, conflict resolution |
| Priority | P0 |
| Preconditions | Preview hợp lệ, conflict resolved, revision chưa đổi |
| Test Data | DBlocal có identical row + conflicting penalty/tombstone; keep-local/clone; abort record3 |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Xác nhận merge; Revalidate snapshot; merge/skips hoặc clone remap; transaction tất cả stores; rebuild stats.<br>3. Thử nhánh thay thế: Settings chỉ thay khi chọn rõ; active session phải tồn tại.<br>4. Tạo lỗi: Abort một record rollback toàn bộ; stale preview yêu cầu preview lại; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given duplicate exact và conflicting ID, When keep-local merge, Then exact skip và conflict giữ local; merge lặp không nhân đôi. Clone toàn backup remap session/solve và cảnh báo bản sao có chủ ý. Hậu điều kiện: Summary inserted/skipped/cloned đúng commit. |
| Test Type | Integration / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-030 — Export snapshot và backup metadata

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-030 |
| Requirement ID | FR-EXPORT-001 |
| Title | Export snapshot và backup metadata |
| Priority | P0 |
| Preconditions | Idle, storage readable |
| Test Data | 2 sessions,1 deleted solve,settingsglobal; export snapshot và import profile sạch |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Export all JSON; Read consistent snapshot gồm tombstones, version/counts; tạo UTF-8 file dưới user gesture.<br>3. Thử nhánh thay thế: Đang có draft hướng dẫn recovery riêng; không coi draft đã saved.<br>4. Tạo lỗi: Read/download lỗi không báo backup complete; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given nhiều session và tombstone, When export/import fresh, Then trường/ID/thứ tự và stats bằng nhau, metadata count khớp. Hậu điều kiện: File round-trip được; metadata mô tả snapshot, không PB cache. |
| Test Type | Integration / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-031 — Offline shell và cài PWA

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-031 |
| Requirement ID | FR-PWA-001 |
| Title | Offline shell và cài PWA |
| Priority | P0 |
| Preconditions | Đã online tải đầy đủ assets và controlled SW |
| Test Data | Production preview có SW controlled+allassets; networkoff; browser có/không install |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Offline reload hoặc chọn cài; Cache cùng build shell/font/dynamic worker/puzzle assets; ready badge sau verify; install khi browser hỗ trợ.<br>3. Thử nhánh thay thế: Browser không install vẫn chạy web, hướng dẫn iOS phù hợp.<br>4. Tạo lỗi: Lần đầu offline không hứa chạy; cache thiếu báo online setup; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given precache hoàn tất và network disabled, When reload rồi sinh scramble mới và solve, Then persist/reopen được không request CDN. Hậu điều kiện: Offline tạo/lưu/xem/export được. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-032 — Cập nhật an toàn

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-032 |
| Requirement ID | FR-PWA-002 |
| Title | Cập nhật an toàn |
| Priority | P0 |
| Preconditions | SW phiên bản mới waiting |
| Test Data | BuildA tab1Running/tab2Idle; buildBwaiting; missing safe response; confirm update |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Update found và người dùng chọn cập nhật; Giữ waiting khi bất kỳ tab active/draft; khi tất cả safe và confirm mới activate/reload.<br>3. Thử nhánh thay thế: Dismiss tiếp tục bản cũ; tab offline nhận update ở lần online sau.<br>4. Tạo lỗi: Không ép reload khi không kiểm được tab safe; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given tabA Running và tabB Idle nhận update, When B chọn cập nhật, Then hoãn đến A safe; dữ liệu commit không bị mất. Hậu điều kiện: Lượt solve/import/export không bị gián đoạn. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-033 — Startup gồm scramble đầu

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-033 |
| Requirement ID | NFR-PERF-001 |
| Title | Startup gồm scramble đầu |
| Priority | P0 |
| Preconditions | Build production trên thiết bị chuẩn Test Plan |
| Test Data | 30 measured cold/warm sau5warmup; baseline Windows11/4core/8GiB/60Hz, network10Mbps RTT100ms |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Đo cold/warm startup; Đánh dấu navigationStart→ready storage+scramble.<br>3. Thử nhánh thay thế: Cold network/cached đo riêng.<br>4. Tạo lỗi: Thiếu asset không ghi ready; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given 30 lần warm/cold trên cấu hình chuẩn, Then target p95 warm<500 ms, cold<2000 ms; chưa đạt phải báo, không giấu lazy chunks. Hậu điều kiện: Báo p50/p95 và sample. |
| Test Type | Performance |
| Automation Candidate | Có một phần; device và môi trường cần ghi |
| Status | NOT RUN |

### TC-034 — Latency và render

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-034 |
| Requirement ID | NFR-PERF-002 |
| Title | Latency và render |
| Priority | P0 |
| Preconditions | Trace browser/thiết bị xác định |
| Test Data | Foreground60Hz,200 input events; trace queue/handler/paint; load nền báo riêng |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Input và render Running; Đo queue delay event→handler riêng handler→engine và engine→paint.<br>3. Thử nhánh thay thế: Clock reduced precision ghi rõ.<br>4. Tạo lỗi: Không gọi phần cứng chính xác từ trace browser; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Target p95 queue+handler→transition <10 ms trên baseline không tải nền; target không task>50 ms do app trong Running; hardware latency đo riêng, chưa có benchmark. Hậu điều kiện: Latency/report có distributions. |
| Test Type | Performance |
| Automation Candidate | Có một phần; device và môi trường cần ghi |
| Status | NOT RUN |

### TC-035 — Storage, stats và memory

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-035 |
| Requirement ID | NFR-PERF-003 |
| Title | Storage, stats và memory |
| Priority | P0 |
| Preconditions | Datasets100/1000/10000/100000 deterministic |
| Test Data | Seed datasets100/1000/10000/100000; 30 writes/runs và20 load/recalc cycles |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Ghi/query/recalc và 20 chu kỳ load; Đo p95 transaction, current và full-PB, heap trước/sau GC khi tool có.<br>3. Thử nhánh thay thế: Tách parse/import khỏi DB commit.<br>4. Tạo lỗi: Không claim memory nếu browser không có API; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Targets baseline: save p95<50 ms; current Ao5/Ao12<5 ms; full PB100k<2 s không block Running; heap plateau không tăng liên tục qua20 chu kỳ; đo trước khi tối ưu. Hậu điều kiện: Báo theo size/device. |
| Test Type | Performance |
| Automation Candidate | Có một phần; device và môi trường cần ghi |
| Status | NOT RUN |

### TC-036 — Bundle budget

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-036 |
| Requirement ID | NFR-PERF-004 |
| Title | Bundle budget |
| Priority | P1 |
| Preconditions | Có production build |
| Test Data | Production build với entry/lazy/worker/font/puzzle chunks; gzip byte report |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Inspect compressed assets; Tách initial JS và lazy/worker/puzzle tổng offline.<br>3. Thử nhánh thay thế: Nếu cubing làm vượt budget ghi quyết định trade-off.<br>4. Tạo lỗi: Không chỉ báo entrypoint che chunks cần ready; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Target initial JS<200 KiB gzip; đo cả critical-ready total và offline total, budget này chưa chứng minh với cubing.js. Hậu điều kiện: Báo byte gzip và tải mạng thực. |
| Test Type | Performance |
| Automation Candidate | Có một phần; device và môi trường cần ghi |
| Status | NOT RUN |

### TC-037 — Local privacy

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-037 |
| Requirement ID | NFR-SEC-001 |
| Title | Local privacy |
| Priority | P0 |
| Preconditions | MVP chạy HTTPS/localhost |
| Test Data | Network capture khi20 solves+import/export; permission monitors; no-login MVP |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Tập, import/export; Không request tải solve/backup, không camera/microphone/auth/analytics mặc định.<br>3. Thử nhánh thay thế: Static asset tải cùng origin cho app.<br>4. Tạo lỗi: Không secret trong frontend; lỗi không log nội dung backup; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given network log khi tập/import/export, Then không payload solve/backup ra mạng và không permission camera được gọi. Hậu điều kiện: Dữ liệu user ở thiết bị/file export. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-038 — Untrusted import và deployment

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-038 |
| Requirement ID | NFR-SEC-002 |
| Title | Untrusted import và deployment |
| Priority | P0 |
| Preconditions | File chứa HTML/prototype keys/oversize |
| Test Data | JSON name '`<img src=x onerror=alert(1)>`'; unknown __proto__; file>128MiB; CSP worker self-host |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Preview/import/render; Allowlist schema, text escaping, giới hạn kích thước; CSP phù hợp worker tự host.<br>3. Thử nhánh thay thế: Unknown format/version từ chối; CSP thử ở deploy preview.<br>4. Tạo lỗi: Không eval/HTML injection, không prototype merge; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given tên chứa `<img onerror=...>` và __proto__, When preview, Then chỉ text hoặc reject field; không script/network exfiltration; HTTPS/CSP không phá worker. Hậu điều kiện: Không script thực thi từ data. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-039 — Responsive và accessibility

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-039 |
| Requirement ID | NFR-UX-001 |
| Title | Responsive và accessibility |
| Priority | P0 |
| Preconditions | Viewport320…1440 CSS px, zoom200% |
| Test Data | Viewport320/640/1024/1440; zoom200%; reduced-motion; contrast pairs; keyboard-only |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Navigation, timer và dialog; Reflow không mất control; text≥4.5:1, large text≥3:1; target44px.<br>3. Thử nhánh thay thế: Reduced motion và screen reader thông báo state, không mỗi frame.<br>4. Tạo lỗi: Không chỉ màu, dialog focus trap; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given320px/zoom200% hoặc reduced motion, Then timer/stop/error/Undo đọc được, không scroll ngang toàn trang; kiểm WCAG2.2AA mục áp dụng. Hậu điều kiện: Keyboard-only hoàn thành luồng. |
| Test Type | Accessibility / Manual |
| Automation Candidate | Một phần; máy thật/manual bắt buộc |
| Status | NOT RUN |

### TC-040 — Status và error clarity

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-040 |
| Requirement ID | NFR-UX-002 |
| Title | Status và error clarity |
| Priority | P0 |
| Preconditions | Loading/save/error/PB |
| Test Data | UI loading/missing/DNF, saveAbort, recovery pending và New PB |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: State change; Hiện chữ Idle/Holding/Ready/Inspecting/Running/Stopped/Saving/Error; pending không saved.<br>3. Thử nhánh thay thế: Toast PB không che timer; lỗi bền đến resolve.<br>4. Tạo lỗi: Không hiển thị mặc định0 như solve thật; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given save bị abort, Then có “Chưa lưu”+Retry+Recovery, không chỉ toast tự tắt; “—” phân biệt DNF. Hậu điều kiện: Người dùng biết có cần hành động. |
| Test Type | Accessibility / Manual |
| Automation Candidate | Một phần; máy thật/manual bắt buộc |
| Status | NOT RUN |

### TC-041 — Durability và atomicity

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-041 |
| Requirement ID | NFR-RELIABILITY-001 |
| Title | Durability và atomicity |
| Priority | P0 |
| Preconditions | Transaction multi-store và quota fault |
| Test Data | Multi-store import fail row3; quota fault; reopen sau commit; no forced DB reset |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Commit/abort/reopen; Chỉ publish saved sau commit; abort rollback; backup recovery sẵn.<br>3. Thử nhánh thay thế: persistent storage request nếu hỗ trợ nhưng không bảo đảm.<br>4. Tạo lỗi: Không reset database tự động; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given fail record thứ3 của import, Then DB trước/sau bằng nhau; Given committed solves, Then reopen giữ bản ghi trừ khi user/browser xóa site data. Hậu điều kiện: Không partial imports/migrations. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-042 — Clock correctness

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-042 |
| Requirement ID | NFR-RELIABILITY-002 |
| Title | Clock correctness |
| Priority | P0 |
| Preconditions | Inject clock deterministic không DOM |
| Test Data | Clock1000.2→22345.9; rAF0/60/120Hz; Date.now±1h; invalid timestamp |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Chạy các schedule rAF khác nhau; Subtract cùng origin và floor1ms độc lập render.<br>3. Thử nhánh thay thế: OS clock wall thay đổi không ảnh hưởng timer.<br>4. Tạo lỗi: Invalid/nonmonotonic clock bị reject, không lưu âm; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given endpoints1000.2/22345.9, Then21345ms với rAF0/60/120Hz; hardware/queue không được kết luận từ unit test. Hậu điều kiện: Sai số logic≤1ms do floor, không hứa sai số thiết bị. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-043 — Module boundaries và testability

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-043 |
| Requirement ID | NFR-RELIABILITY-003 |
| Title | Module boundaries và testability |
| Priority | P0 |
| Preconditions | Thiết kế engine và build test |
| Test Data | Node-like noDOM runtime; frozen snapshot; timer/stat imports không Svelte/window |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Import engine trong runtime không DOM; Pure input→state/result; clock inject, UI side effects ở adapters.<br>3. Thử nhánh thay thế: Worker optimization sau evidence.<br>4. Tạo lỗi: Không import Svelte/window/IndexedDB trong pure cores; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given timer/statistics imported trong Node test environment không DOM, Then API deterministic và không side effect global. Hậu điều kiện: Unit có thể chạy headless thuần. |
| Test Type | Unit / Component / E2E |
| Automation Candidate | Có; chạy browser thật cho DOM/IDB |
| Status | NOT RUN |

### TC-044 — Browser matrix

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-044 |
| Requirement ID | NFR-COMPATIBILITY-001 |
| Title | Browser matrix |
| Priority | P0 |
| Preconditions | Production preview và matrix Test Plan |
| Test Data | Exact3desktop engines và AndroidChrome/iOSSafari thật; current/previous major khi có |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Core flows trên engine và máy thật; Kiểm Chromium/Firefox/WebKit desktop, Android Chrome/iOS Safari thật; ghi exact version.<br>3. Thử nhánh thay thế: Feature detect install/clipboard/audio.<br>4. Tạo lỗi: Storage không dùng được báo unsupported, không mất nhãn dữ liệu; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given matrix xác định lúc release, Then mọi P0 flow chạy hoặc limitation documented; Playwright WebKit không thay iOS thật. Hậu điều kiện: Support công bố theo kết quả, không tuyên bố browser chưa test. |
| Test Type | Compatibility / Offline |
| Automation Candidate | Một phần; máy thật/manual bắt buộc |
| Status | NOT RUN |

### TC-045 — Offline asset compatibility

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-045 |
| Requirement ID | NFR-COMPATIBILITY-002 |
| Title | Offline asset compatibility |
| Priority | P0 |
| Preconditions | App trên HTTPS preview, SW controlled |
| Test Data | Shell cached thiếu worker một lần; precacheđủ lần2; CSP và allsame-build assets |
| Steps | 1. Thiết lập fixture nêu trên, ghi snapshot trước.<br>2. Thực hiện: Offline, upgrade và cache kiểm tra; Self-host mọi module/font; CSP worker tương thích build; cache versioned.<br>3. Thử nhánh thay thế: Browser không install vẫn offline web sau cache nếu hỗ trợ SW.<br>4. Tạo lỗi: Cache incomplete không gắn badge ready; đối chiếu kết quả/DB với expected, giữ evidence. |
| Expected Result | Given browser có cache shell nhưng thiếu worker, Then không báo offline-ready; sau cache đủ offline generates333 và preview 2D được. Hậu điều kiện: Không lẫn worker/chunk khác phiên bản. |
| Test Type | Compatibility / Offline |
| Automation Candidate | Một phần; máy thật/manual bắt buộc |
| Status | NOT RUN |

### TC-046 — Giữ Space 30 giây không tự chạy

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-046 |
| Requirement ID | FR-TIMER-001, FR-INPUT-001 |
| Title | Giữ Space 30 giây không tự chạy |
| Priority | P0 |
| Preconditions | Idle, hold=300 ms, inspection tắt |
| Test Data | down=0; up=30000; stop=31000 ms |
| Steps | Nhấn giữ; đưa clock đến 300 rồi 30000 ms; kiểm state trước release; nhả rồi dừng sau 1000 ms. |
| Expected Result | Ready ở 300 ms nhưng không tự start. Release mới Running; duration=1000 ms. |
| Test Type | Unit / E2E |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-047 — Biên hold 0 và 1000 ms

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-047 |
| Requirement ID | FR-TIMER-001, FR-SETTINGS-001 |
| Title | Biên hold 0 và 1000 ms |
| Priority | P0 |
| Preconditions | Idle, settings mới đã áp dụng |
| Test Data | hold=0/1000; release tại 999/1000/1001 ms |
| Steps | Với hold=0 phát down/up riêng. Với hold=1000 chạy từng release boundary; thử giữ lâu không nhả. |
| Expected Result | Hold=0 cần down/up riêng; 999 ms hủy, 1000/1001 ms start. Giữ lâu không tự start. |
| Test Type | Unit / Component |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-048 — Keyboard/pointer lẫn nguồn và ghost click

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-048 |
| Requirement ID | FR-INPUT-001, FR-INPUT-002 |
| Title | Keyboard/pointer lẫn nguồn và ghost click |
| Priority | P0 |
| Preconditions | Idle và scramble ready |
| Test Data | Keyboard owner; pointer phụ; synthetic click sau stop |
| Steps | Giữ keyboard rồi chạm/nhả pointer phụ và nhả keyboard. Lượt khác stop bằng touch rồi phát click tổng hợp. |
| Expected Result | Pointer phụ không cướp owner; ghost click không save/start lần hai. Source giữ nguồn start. |
| Test Type | Unit / E2E |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-049 — Blur khi Ready và pointercancel lúc Running

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-049 |
| Requirement ID | FR-TIMER-003, FR-INPUT-002 |
| Title | Blur khi Ready và pointercancel lúc Running |
| Priority | P0 |
| Preconditions | Ready returnTo=Idle và fixture Running riêng |
| Test Data | blur/keyup; pointercancel/hidden |
| Steps | Ở Ready phát blur rồi keyup. Ở lượt riêng Running phát cancel/hidden, focus lại và stop. |
| Expected Result | Ready bị hủy, keyup không start. Running không tự stop; gắn interrupted; chỉ save sau xác nhận. |
| Test Type | Unit / Real device |
| Automation Candidate | Một phần; manual/device required |
| Status | NOT RUN |

### TC-050 — Clock fallback trước lượt và invalid giữa lượt

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-050 |
| Requirement ID | FR-TIMER-001, NFR-RELIABILITY-002 |
| Title | Clock fallback trước lượt và invalid giữa lượt |
| Priority | P0 |
| Preconditions | Probe chọn mode trước arm |
| Test Data | Epoch Event.timeStamp; stop đi lùi hoặc thiếu |
| Steps | Cho probe origin sai trước arm, chạy DISPATCH hai đầu. Ở fixture EVENT riêng tạo endpoint stop invalid. |
| Expected Result | Probe lỗi chọn DISPATCH cả lượt. EVENT invalid báo clock-invalid, không đổi mode/lưu số âm; chỉ discard. |
| Test Type | Unit / Compatibility |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-051 — Reload lúc Holding, Running và Error

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-051 |
| Requirement ID | FR-TIMER-003, FR-STORAGE-002 |
| Title | Reload lúc Holding, Running và Error |
| Priority | P0 |
| Preconditions | Một solve committed, một attempt chưa commit |
| Test Data | Reload từng trạng thái; recovery file đã có ở fixture riêng |
| Steps | Reload ở từng trạng thái độc lập; mở DB kiểm IDs/counts; nhập recovery file đã xuất. |
| Expected Result | Committed solve giữ nguyên. Không tạo solve 0 hoặc hồi clock qua reload. Draft RAM có thể mất; recovery giữ UUID/raw. |
| Test Type | E2E / Manual |
| Automation Candidate | Một phần; manual/device required |
| Status | NOT RUN |

### TC-052 — Ao12 ties cắt đúng số phần tử

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-052 |
| Requirement ID | FR-STAT-002 |
| Title | Ao12 ties cắt đúng số phần tử |
| Priority | P0 |
| Preconditions | 12 solves active cùng session |
| Test Data | 12×10 s; 11×10+1 DNF; 10×10+2 DNF |
| Steps | Tính Ao12 từng fixture; kiểm IDs bị trim, số giữ lại và source array trước/sau. |
| Expected Result | Ties cắt đúng 1 mỗi đầu, giữ 10. Một DNF cho 10.00, hai DNF cho DNF; source không đổi. |
| Test Type | Unit |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-053 — Rounding và hiển thị qua 10 phút

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-053 |
| Requirement ID | FR-STAT-001, FR-STAT-002 |
| Title | Rounding và hiển thị qua 10 phút |
| Priority | P0 |
| Preconditions | Profile centisecond luyện tập |
| Test Data | 12349 ms; Mo3[10000,10010,10010]; 600009/3600000 ms |
| Steps | Tính score, display 2/3, Mo3 và format phút/giờ; so PB trước/sau đổi display. |
| Expected Result | 12349→score12.34/visual12.349; Mo3→10.01; 600009→10:00.00 theo profile luyện tập; 3600000→1:00:00.00. PB không đổi theo display. |
| Test Type | Unit / Component |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-054 — Missing, all-DNF và thiếu cửa sổ

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-054 |
| Requirement ID | FR-STAT-001, FR-STAT-002, FR-PB-001 |
| Title | Missing, all-DNF và thiếu cửa sổ |
| Priority | P0 |
| Preconditions | Session trống/thiếu hoặc toàn DNF |
| Test Data | 0/2/4/11/99 solves; 100 DNF |
| Steps | Tính mọi metric theo từng size; kiểm current/PB; thêm dữ liệu session khác. |
| Expected Result | Thiếu n→“—”; đủ cửa sổ toàn DNF→DNF current, PB hữu hạn→“—”. Không dùng 0 hoặc trộn session. |
| Test Type | Unit |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-055 — Miền duration và numeric JSON

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-055 |
| Requirement ID | FR-SOLVE-001, FR-IMPORT-001 |
| Title | Miền duration và numeric JSON |
| Priority | P0 |
| Preconditions | Có schema/Repository fixtures |
| Test Data | 0/1/86400000 hợp lệ; -1/86400001/1.5/null/string sai |
| Steps | Validate boundary; nhập từng file sai; save hợp lệ rồi kiểm score. |
| Expected Result | Chỉ integer 0…86400000 hợp lệ; sai miền/kiểu reject toàn bộ, không partial write hoặc biến DNF thành raw0. |
| Test Type | Unit / Integration |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-056 — Undo latest-only, stale và reload

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-056 |
| Requirement ID | FR-SOLVE-004, FR-STORAGE-003 |
| Title | Undo latest-only, stale và reload |
| Priority | P0 |
| Preconditions | Solves A/B, hai tab cùng DB |
| Test Data | Delete A rồi B; stale revision; reload khi token chưa hết hạn |
| Steps | Delete A rồi B; thử token A/Undo B. Fixture riêng có tab khác sửa B trước Undo; fixture khác reload trước Undo. |
| Expected Result | Token mới thay cũ có thông báo. Chỉ B Undo nếu dưới 10 giây và guard khớp. Stale/reload từ chối; tombstone vẫn giữ. |
| Test Type | Integration / E2E |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-057 — PB sau penalty edit, delete, Undo và import

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-057 |
| Requirement ID | FR-PB-001, FR-PB-002, FR-SOLVE-002 |
| Title | PB sau penalty edit, delete, Undo và import |
| Priority | P0 |
| Preconditions | PB10.00, next-best11.00 |
| Test Data | Solve10s→PLUS2→delete→Undo; import9s |
| Steps | Sửa PB solve sang PLUS2; delete/Undo; import9s; so full recompute. |
| Expected Result | PB lần lượt11.00/11.00/11.00 vì Undo giữ PLUS2. Import cho PB9.00 không celebration hàng loạt. Raw10s không đổi. |
| Test Type | Unit / Integration |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-058 — Commit thành công nhưng mất acknowledgment

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-058 |
| Requirement ID | FR-TIMER-002, FR-STORAGE-002 |
| Title | Commit thành công nhưng mất acknowledgment |
| Priority | P0 |
| Preconditions | Fault sau DB commit, trước UI acknowledgment |
| Test Data | Draft X raw12345; conflict X khác raw ở fixture riêng |
| Steps | Commit X rồi giả timeout UI; retry X giống hệt. Với fixture riêng retry X khác nội dung. |
| Expected Result | Identical retry trả saved không duplicate. Khác nội dung báo conflict không overwrite. Chỉ một record; PB theo acknowledgment thành công. |
| Test Type | Integration |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-059 — Tên Unicode, trùng tên và switch khi hold

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-059 |
| Requirement ID | FR-SESSION-001, FR-SESSION-002 |
| Title | Tên Unicode, trùng tên và switch khi hold |
| Priority | P0 |
| Preconditions | Session A/B và form create/rename |
| Test Data | Tên1/80/81 code points; whitespace; tên giống; active states |
| Steps | Create/rename các fixture; kiểm trim/UUID; thử chuyển session trong từng active state. |
| Expected Result | 1/80 code points hợp lệ,81/rỗng reject. Trùng tên có UUID khác. Không switch ở Holding/Ready/Inspecting/Running/Error. |
| Test Type | Integration / E2E |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-060 — Tombstone/FK/session conflict không revive

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-060 |
| Requirement ID | FR-IMPORT-001, FR-IMPORT-002 |
| Title | Tombstone/FK/session conflict không revive |
| Priority | P0 |
| Preconditions | Local X deleted, incoming X active |
| Test Data | Cùng ID khác penalty/deletedAt/name; duplicate ID hoặc orphan trong file |
| Steps | Preview từng variant; confirm keep-local cho file conflict hợp lệ; inject abort. |
| Expected Result | Preview đủ conflicts; keep-local giữ tombstone. Duplicate/orphan reject toàn file. Abort không thay DB. |
| Test Type | Integration |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-061 — Clone giữ thứ tự ties và FK

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-061 |
| Requirement ID | FR-IMPORT-002, FR-EXPORT-001 |
| Title | Clone giữ thứ tự ties và FK |
| Priority | P0 |
| Preconditions | Ba solves cùng session/solvedAt |
| Test Data | IDs A<B<C, duration10/20/30s; UUID mới cấp không theo thứ tự |
| Steps | Clone, sort UUID mới trong nhóm ties rồi map theo source order; kiểm stats; clone lần nữa sau cảnh báo/xác nhận. |
| Expected Result | FK remap đủ, order10/20/30 và stats giữ như nguồn; revisions mới=1. Clone lặp là bản sao có chủ ý, không dedup. |
| Test Type | Integration |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-062 — Settings import opt-in và stale preview

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-062 |
| Requirement ID | FR-IMPORT-002, FR-SETTINGS-001 |
| Title | Settings import opt-in và stale preview |
| Priority | P0 |
| Preconditions | Local hold300, backup hold500 |
| Test Data | Settings off/on; tab B mutate trước confirm |
| Steps | Import với checkbox off; fixture riêng on; fixture riêng preview rồi tab B ghi trước confirm. |
| Expected Result | Off giữ settings/session local. On validate/remap, tăng revision local. Stale confirm buộc preview lại, không overwrite. |
| Test Type | Integration / E2E |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-063 — Export snapshot và recovery chưa chứng minh lưu đĩa

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-063 |
| Requirement ID | FR-EXPORT-001, FR-STORAGE-002 |
| Title | Export snapshot và recovery chưa chứng minh lưu đĩa |
| Priority | P0 |
| Preconditions | Committed data và pending draft |
| Test Data | Concurrent mutation; read failure; cancel download; draft X raw12345 |
| Steps | Export snapshot rồi tab khác mutate; fixture riêng read fail; tải recovery rồi cancel và kiểm draft. |
| Expected Result | Snapshot không lẫn trước/sau mutation. Read fail không success. Download không clear draft; chỉ commit/discard có xác nhận mới clear. |
| Test Type | Integration / E2E / Manual |
| Automation Candidate | Một phần; manual/device required |
| Status | NOT RUN |

### TC-064 — Update hoãn khi draft/import/export hoặc tab không phản hồi

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-064 |
| Requirement ID | FR-PWA-002, FR-IMPORT-002, FR-EXPORT-001 |
| Title | Update hoãn khi draft/import/export hoặc tab không phản hồi |
| Priority | P0 |
| Preconditions | Build B waiting, nhiều clients |
| Test Data | Tab Error có draft; import committing; export preparing; client unknown |
| Steps | Thử update từng state; confirm ở tab Idle khi tab khác chưa safe; resolve mọi tác vụ rồi confirm lại. |
| Expected Result | Không activate/reload khi client active/unknown/draft/data job. Chỉ mọi tab safe và user confirm mới update; data committed giữ nguyên. |
| Test Type | E2E production SW |
| Automation Candidate | Có, sau khi có ứng dụng và test tooling |
| Status | NOT RUN |

### TC-065 — Tách physical latency khỏi sai số thuật toán

| Trường | Nội dung |
|---|---|
| Test Case ID | TC-065 |
| Requirement ID | NFR-PERF-002, NFR-RELIABILITY-002 |
| Title | Tách physical latency khỏi sai số thuật toán |
| Priority | P0 |
| Preconditions | Thiết bị tham chiếu calibrated nếu có; thiếu thì NOT RUN |
| Test Data | 30 trials; ghi sample interval, calibration và clock alignment |
| Steps | Đo input vật lý→display bằng tham chiếu độc lập; so queue/handler traces; báo uncertainty. |
| Expected Result | Không claim sub-ms từ 3 decimals. Lượng tử thuật toán dưới 1 ms không bằng physical accuracy. Thiếu device ghi chưa xác minh, không PASS. |
| Test Type | Manual / Hardware |
| Automation Candidate | Không; yêu cầu thiết bị tham chiếu |
| Status | NOT RUN |

## 3. Quản lý kết quả tương lai

Sau triển khai ghi Run ID, build, OS/browser/device, actual, evidence và defect IDs ở báo cáo chạy riêng; không sửa expected để ép PASS. Case bị blocked do thiếu thiết bị vẫn NOT RUN với lý do, không coi là đạt. [RTM](../management/REQUIREMENTS_TRACEABILITY.md) nối mỗi requirement tới case và milestone, không thể hiện test pass rate.

## TASK 06 — Hosting regression

Bổ sung production offline lần đầu mở 3D/kéo xoay trong [cube-preview](../../tests/e2e/cube-preview.spec.ts); giữ oracle timer/data/stats. Headers HTML/SW/manifest/hashed worker/WASM trên Pages thật: NOT RUN tại local Vite preview. [Actual TASK 06](../product/ROADMAP.md#task-06--production-readiness--cloudflare-pages-2026-12-24).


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

TC-BG-001 cũng kiểm tra lớp mờ của thẻ lịch sử ở giao diện tối/sáng khi có hình nền, và kiểu mặc định sau khi đặt lại.

**TC-BG-001:** Tệp giả PNG bị từ chối; ảnh thật tạo thumbnail và xuất hiện trong preview; chỉnh sáng, reload, reset, chọn lại và xóa bằng nút vẫn hiện với tên tệp dài. **TC-BG-002:** WebM VP8 dọc 2160 × 3840, chỉ một video muted; thay tốc độ, đóng Settings và bật/tắt reduced motion để kiểm chuyển video ↔ poster. Xem [E2E](../../tests/e2e/background.spec.ts).

## Dual Cube

FR-DUAL-001 — checklist hai GAN thật (chưa chạy). Ghi model, firmware, OS, browser và kết quả từng bước.

- [ ] Dùng Chrome/Edge hỗ trợ Web Bluetooth, HTTPS hoặc localhost. Ghi số lượt/phiên trước thử. Mở `/dev/dual-cube`, kiểm tra desktop/mobile, theme và nền.
- [ ] Kết nối A, nhập MAC nếu hỏi. Kiểm tra ID, pin, màu các mặt. Hủy chooser B rồi chọn lại A cho Player 2: phải cảnh báo, A vẫn nhận bước.
- [ ] Kết nối B, kể cả khi tên giống A. Xoay từng bên rồi đồng thời tốc độ cao với chuỗi đã biết. So thứ tự, tổng, bước cuối, timestamp và hai mô hình với khối thật.
- [ ] Xoay toàn khối và reset gyro riêng. Clear một bên không đổi mô hình; Resync phản ánh trạng thái thật và không xóa lịch sử.
- [ ] Ngắt bằng nút, tắt nguồn hoặc đưa từng cube ra ngoài tầm. Kết nối lại nhiều lần, kiểm tra không nhân đôi bước, không nhận bước cũ, bên kia vẫn chạy.
- [ ] Rời trang khi đang ghép và khi đã kết nối; kiểm tra giải phóng BLE. Trở lại timer, kiểm số lượt/phiên không đổi, thử một lượt smart cube thông thường.

## Local Battle 1v1 — Giai đoạn 2

FR-BATTLE-001: mở trực tiếp và từ nav; kiểm tra cùng scramble, sửa tên, từng thể thức, swap giữ kết nối/màu/bước, reset giữ pin và xóa bước, lịch sử rỗng, Back trả về scramble luyện tập ban đầu. Với hai GAN thật: thử nhập MAC, xoay đồng thời, kiểm tra 3D/gyro, đổi vị trí, mất kết nối một bên và rời trang. Không tạo solve hay chạy đồng hồ.

## Local Battle 1v1 — Giai đoạn 3

BATTLE-03: Với hai GAN, thử R R và hai lần R ngược cho R2, xoay sai và sửa độc lập, chờ cả hai READY rồi xoay thêm và hoàn tác. Kiểm tra resync, ngắt và kết nối lại một bên, đổi chỗ nhiều lần (một hình mỗi bên), xáo mới giữ nguyên cube và pin, Moves và số lượt không tăng. Lặp với nền sáng và VI/EN.

## Local Battle 1v1 — Giai đoạn 4

BATTLE-04: Kiểm tra Classic lệch giờ, 14999/15000/16999/17000ms, Race trước và đúng GO, DNF thủ công và mất BLE, kết quả bên kia không đổi, ván mới giữ BLE.

BATTLE-04 (cập nhật): Classic tính Inspection riêng từ readyMs của mỗi người. Người chơi có thể giải xong trước khi đối thủ kết nối; giữ kết quả và scramble của ván cho đến khi cả hai giải xong hoặc DNF mới cho chuyển ván. Race vẫn chờ cả hai READY để xuất phát chung.

## Local Battle 1v1 — Giai đoạn 5

BATTLE-05: Kiểm hòa cùng centisecond, +2 đảo kết quả, một/hai DNF, chạm 1 mở tổng kết, đấu lại giữ BLE, xác nhận reset, mở chi tiết và tải lại lịch sử; số solve Timer không đổi.

BATTLE-05: Sau khi cả hai kết thúc (kể cả DNF), giữ kết quả 2 giây rồi tự chuyển ván, giữ BLE và tỷ số. Nếu đã thắng trận, chỉ mở tổng kết. Reset hoặc rời trang hủy chuyển ván.

## Hybrid Battle

BATTLE-06: Classic và Race với KK, KS, SK, SS. Kiểm tra giữ đồng thời, đổi phím, repeat, khóa phương thức, lịch sử và bỏ qua Moves/TPS thiếu.

BATTLE-06: Trong Cài đặt trận đấu, SPACE có thể gán cho một người, không trùng với đối thủ. Giữ 300 ms như A/L; không đổi Timer thường.

## Battle — Bố cục điện thoại xoay ngang

BATTLE-07: Ở 844×390 và 740×360: khối 3D nằm mép ngoài hai bên, cao hơn 55% viewport, trang không cuộn dọc; Đổi vị trí vẫn giữ khối ở mép ngoài. Trên thiết bị thật: xoay dọc ↔ ngang khi đang kết nối GAN và đang giải, kiểm tra 3D/gyro không mất kết nối, notch/safe-area và bàn phím Hybrid.

## Battle — Chạm cảm ứng cho chế độ Bàn phím

BATTLE-08: Chạm nhanh < 300 ms không bắt đầu; hai bên cùng giữ rồi thả đều chạy; ngón thứ hai cùng bên không thả/khởi động thay; chạm vùng khối 3D có tác dụng; chạm để dừng. Trên điện thoại thật: hai người chạm đồng thời, vuốt không cuộn trang, nhấn giữ không mở menu, chạm select/tên/DNF không khởi động, Classic có inspection và Race.

## Battle — Bluetooth Timer (2027-01-02)

BATTLE-09 (unit + E2E timer GAN giả lập): hai timer, chọn trùng bị từ chối; inspection riêng từng bên, +2/DNF; giữ đúng 9.87 từ 9870 ms; gói dừng lặp/trễ không đụng ván mới; Race nhấc tay sớm, tính từ GO, hủy xác nhận; rớt kết nối là DNF; lịch sử ghi Bluetooth Timer, không có TPS. Cần kiểm trên thiết bị thật: GAN và QiYi, hai timer cùng lúc, timer + Smart Cube, QiYi cần nhập MAC.

## Battle — Viền sáng scramble và inspection (2027-01-02)

BATTLE-10: unit mốc 0/8/12/15/17s và tỷ lệ còn lại; E2E: viền hiện khi smart cube theo dõi scramble, khung đổi thành đếm ngược chỉ ở bên đang inspection, biến mất khi bắt đầu giải, không tràn ở 844×390 và 740×360.

## Cat Pet

**TC-CAT-LICENSE.** Production Chromium desktop/mobile: đối chiếu hai URL nội bộ với toàn văn gốc, xác nhận liên kết nguồn/MIT và credit trong Cài đặt; ngắt mạng trước lần mở đầu tiên và mở toàn văn Việt/Anh ở giao diện tối/sáng.

**TC-CAT-001:** Mặc định tắt, không tải chunk engine và không RAF khi đứng yên; bật/tắt 4 lần giữ một canvas, tắt xóa trạng thái và RAF; overlay fixed, `pointer-events: none`, click vẫn tới nút; resize đổi backing store theo DPR; mèo đi theo chuột; reload giữ cài đặt.
**TC-CAT-002:** Inspection và RUNNING ẩn mèo, lượt vẫn lưu đúng; bỏ chọn hai tùy chọn ẩn thì mèo hiện khi giải.
**TC-CAT-003:** Laser hiện và ẩn con trỏ Cubision ngoài dialog; trong Cài đặt con trỏ Cubision trở lại; Cubision/System đổi đúng.
**TC-CAT-004:** /battle chạy mèo; chuyển trang giữ một engine.
**TC-CAT-005:** Pixel 7, iPhone và iPad giả lập: bật mèo, kiểm Auto 56 px, không có laser, tap/kéo/giữ, hủy, nhiều ngón, xoay màn hình, lưu chế độ, Idle và Free Roam. Pixel 7: kiểm DPR/FPS, Auto đi dạo, kéo ngang và cuộn dọc native, giữ Timer và inspection. Kiểm Battle hai điểm chạm và chuyển chuột/bút/chạm trên desktop.
Unit: schema/mặc định/khôi phục giá trị lỗi, `catVisible`, hash vendor, notice MIT, engine headless đi theo pointer. Đo thủ công Chromium headless 1280×800: ~60 rAF/s, 0 long task, 0 rAF/s khi tắt, heap ổn định sau 30 lần bật/tắt.
**TC-CAT-007:** Chọn ngoại hình, kiểm preview không rỗng và mèo đổi mẫu; reload giữ lựa chọn; dữ liệu thiếu/lỗi về black; engine vendor giữ hash.

## Mobile tab transition layering � 2026-12-29

Fixed View Transition overlay ordering: mobile navigation has an independent stationary named snapshot above tab-content; content snapshots are clipped to the measured navigation boundary. Existing slide/opacity timing, backdrop, safe area and document scrolling remain unchanged; desktop CSS is unchanged. Regression: tests/e2e/tab-navigation.spec.ts (Timer/History/Statistics/Battle repeated navigation). Physical devices and Firefox/WebKit not run.

Cat Pet overlay: manual popover trong top layer, đưa lên lại khi mở dialog; pointer-events none, không đổi engine hoặc tùy chọn ẩn khi giải/inspection.

## Scramble & Timer Color (2026-12-30)

Unit ([storage.test.ts](../../tests/unit/storage.test.ts), [backup.test.ts](../../tests/unit/backup.test.ts)): kiểm tra lưu/chuẩn hóa `#rrggbb` cho `timerColor` và `scrambleColor`, tương thích `scrambleSound` (mặc định `true`), từ chối giá trị không hợp lệ không ghi dở dang, tương thích bản ghi/backup v1 thiếu trường, round-trip JSON v1 và đặt lại mặc định. E2E ([settings.spec.ts](../../tests/e2e/settings.spec.ts)): kiểm tra chọn màu tự do bằng color picker và mã hex, xem trước trực tiếp, áp dụng vào scramble và đồng hồ (kể cả khi RUNNING/STOPPED trong khi READY vẫn giữ màu xanh lá), bền qua reload và đặt lại về Mặc định.

## Smart Cube Scramble Feedback (2026-12-30)

Unit ([smart-cube.test.ts](../../tests/unit/smart-cube.test.ts)): kiểm tra `detectScrambleCue` (`step`/`half`/`wrong`/`undo`/`ready`/`null`), `scrambleProgress` (kể cả +0.5 khi `halfTurnPending`) và phân tầng `tokenTier`. E2E ([smart-cube.spec.ts](../../tests/e2e/smart-cube.spec.ts)): kiểm tra trên cả Timer và Battle (mock GAN Gen4) spotlight hiển thị, thanh tiến độ & bộ đếm, chip hoàn tác `↩` khi xoay nhầm, trạng thái nửa bước `is-half`, `data-smart-phase="ready"` khi khớp scramble mà không phá bố cục hoặc remount khối 3D; xác nhận sau khi hoàn tất lượt giải smart cube, toàn bộ cụm Scramble/3D/Timer/CFOP/Quick actions/Metrics nằm gọn trong viewport `1280×680`, `1440×740`, `1920×940` và modal chi tiết CFOP (`dialog.cfop-dialog`) mở/đóng 7 dòng bình thường. Chưa kiểm âm thanh và BLE trên thiết bị thật.

Bước đối mặt (2026-12-31), unit [smart-cube.test.ts](../../tests/unit/smart-cube.test.ts): `F2` trước `B2` vẫn đúng hướng (`aheadMoves`, tier `done`, bộ đếm 2), nửa bước `B'` báo cue `half`, `D` trước `U'` rồi khớp `READY`; xen kẽ `F`/`B` của `B2 F2` báo `½` cả hai, xoay nhầm rồi hoàn tác trở lại trạng thái đối mặt; bước kề khác trục (`R U` xoay `U` trước) vẫn là bước sai. Chưa kiểm BLE thật.

## Solve Details Dialog Refresh (2026-12-31)

E2E ([timer.spec.ts](../../tests/e2e/timer.spec.ts), [settings.spec.ts](../../tests/e2e/settings.spec.ts)): kiểm tra cụm radio phạt `OK`/`+2`/`DNF` cập nhật xem trước trực tiếp, hình Cube 2D trong hộp thoại chi tiết, nút `Lưu` vô hiệu khi chưa thay đổi và lưu chính xác phạt/ghi chú qua reload.

## Statistics Dashboard Refresh (2026-12-31)

E2E ([timer.spec.ts](../../tests/e2e/timer.spec.ts)): kiểm tra trang Thống kê hiển thị đủ 3 biểu đồ ECharts, Sub-X (`Sub-15`, đổi mốc `12`), `Session summary` (`DNF: 1`), bảng `Records` và chuyển `Phạm vi biểu đồ` sang `Toàn phiên` bằng cụm nút radio.

## Panel Transparency (2026-12-31)

Unit ([storage.test.ts](../../tests/unit/storage.test.ts), [backup.test.ts](../../tests/unit/backup.test.ts)): kiểm tra `panelTransparency` lưu số nguyên `0..100` hoặc `null`, từ chối số âm/vượt 100/số thực, tương thích bản sao lưu JSON v1 thiếu trường (`null`) và đặt lại mặc định. E2E ([settings.spec.ts](../../tests/e2e/settings.spec.ts)): kiểm tra thanh trượt `Độ trong suốt khung chứa` xem trước trực tiếp (giữ dialog modal đặc 100%), áp dụng alpha tương ứng cho các ô khung chứa ở cả 3 tab Timer, History, Statistics, bền qua reload và đặt lại về Mặc định.

## History Tab Refresh & Metric Range Filter (2026-12-31)

E2E ([timer.spec.ts](../../tests/e2e/timer.spec.ts)): kiểm tra phân trang chân bảng (`1–30 / 35`, chuyển trang `Cũ hơn`, đổi số dòng `50`), lọc theo khoảng thời gian cho `Time`, `Ao5`, `Ao12` (`12`–`15`), dải tóm tắt nhanh kết quả lọc (`Best: 12.00`), nút `Xóa bộ lọc` và giữ nguyên giá trị `Ao5` gốc khi tìm kiếm.

E2E ([timer.spec.ts](../../tests/e2e/timer.spec.ts), "history keeps result rows visible on small screens", 2027-01-02): ở 495×645, 390×844, 360×640, 320×568 và 844×390, có và không có bộ lọc, vùng bảng cao ≥ 240px, hai ô khoảng nằm cùng hàng trong khung, trang không tràn ngang và cuộn tới được thanh phân trang mà không bị thanh điều hướng che.

## Solve Reconstruction (2027-01-02)

- **TC-RECON-001 (unit, [reconstruction.test.ts](../../tests/unit/reconstruction.test.ts))** — bộ ghi: mốc thời gian tương đối, trạng thái cuối đã giải, lọc gyro ~30 Hz, lượng tử hóa sai số < 1e-4, `UNSUPPORTED` khi không có mẫu, lỗi `RESYNC`/`INCOMPLETE`/`TOO_LONG`, tua theo thời gian và nội suy gyro; schema từ chối bước không về trạng thái giải, thời gian giảm, quaternion ngoài int16, `gyroStatus` lệch, trường lạ.
- **TC-RECON-002 (unit, cùng file)** — lưu trữ: nâng cấp DB v1→v2 giữ nguyên hàng; ghi cùng transaction và idempotent; bản ghi lỗi hoặc sai `solveId` không chặn lưu lượt; xóa mềm giữ, xóa phiên xóa bản tái hiện.
- **TC-RECON-003 (unit, cùng file)** — sao lưu: chỉ nhúng khi được chọn, gyro bị bỏ, round-trip; từ chối `solveId` ngoài file; Thay thế giữ gyro trên máy cho lượt còn tồn tại; Sao chép ánh xạ ID mới; Gộp vào DB trống; file gzip khôi phục gyro cho bản chỉ có bước; giới hạn giải nén.
- **TC-RECON-004 (unit, [reconstruction-controller.test.ts](../../tests/unit/reconstruction-controller.test.ts))** — controller với adapter GAN giả: lượt sạch có gyro, khối không có gyro (`UNSUPPORTED` + thông báo), resync giữa lượt (không lưu, lỗi `RESYNC`), tắt tái hiện.
- **TC-RECON-005 (E2E, [smart-cube.spec.ts](../../tests/e2e/smart-cube.spec.ts))** — GAN Gen4 giả lập: giải xong hiện "Đã lưu tái hiện · N bước", mở chi tiết lượt, Bước sau/Cuối/Đầu/Phát và khối 3D về trạng thái giải ở cuối.
- **TC-RECON-006 (E2E, [reconstruction.spec.ts](../../tests/e2e/reconstruction.spec.ts))** — JSON xuất kèm bản tái hiện không gyro; xuất `.json.gz` trong worker, giải nén bằng Node đúng định dạng; nhập lại bổ sung gyro; trình phát hiện ô Gyro.
- **TC-RECON-007 (unit [view-notation.test.ts](../../tests/unit/view-notation.test.ts), E2E [reconstruction.spec.ts](../../tests/e2e/reconstruction.spec.ts))** — hướng chuẩn giữ nguyên ký hiệu; vàng trên đổi `D'`→`U'`, `R`→`L`, token `z2`; xoay xanh lá sang phải là `y'`; độ trễ giữ hướng ở 50°, đổi ở 75°; đủ 24 hướng cầm, ≤ 2 token, `toColorMove∘toViewMove` = đồng nhất; không có gyro → `null`; token đầu và token giữa hai bước. E2E: bản ghi mẫu hiện chip `y'`, `R'` hiển thị `B'`, chuyển "Màu cố định" trả về `R'` và ẩn chip xoay.
