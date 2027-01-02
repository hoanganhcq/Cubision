# SRS — Software Requirements Specification

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Draft / Proposed — không hàm ý đã được người dùng phê duyệt |
| Last Updated | 2026-12-23 |
| Related Documents | [PRD](../product/PRD.md), [SDD](../architecture/SDD.md), [Data Model](../architecture/DATA_MODEL.md), [Test Cases](../testing/TEST_CASES.md), [RTM](../management/REQUIREMENTS_TRACEABILITY.md) |

## TASK 07 — GAN Smart Cube BLE (2026-12-26)

Hỗ trợ kết nối opt-in smart cube GAN (Gen2/Gen3/Gen4 gồm GAN i4) qua Web Bluetooth: hướng dẫn xáo theo scramble hiện tại, gợi ý hoàn tác khi xoay nhầm, tự kích hoạt Inspection 15s (nếu đang bật) khi xáo khớp scramble, tự bắt đầu lượt ở nước xoay đầu tiên và tự dừng khi 54 facelets đạt trạng thái đã giải. Cả hai đầu `start`/`stop` dùng cùng `performance.now()` (`clockSource="DISPATCH"`, `source="SMART_CUBE"`). Ngắt kết nối BLE khi đang `INSPECTING`/`RUNNING` đánh dấu `interrupted=true` và mở bảng xác nhận giữ/bỏ, không tự ghi thời gian hỏng. Bàn phím và cảm ứng vẫn dừng được lượt đang chạy.

## TASK 05C.1 — Universal Import (2026-12-23)

TASK 05C.1 mở rộng FR-IMPORT-001/002: nhận diện CUBISION_JSON, CSTIMER_JSON, CUBISION_CSV theo nội dung (UNKNOWN báo lỗi), nhận .json/.txt/.csv, UTF-8 BOM, MIME rỗng/octet-stream, CRLF/LF. Preview chọn phiên và xác nhận event chưa rõ, không suy OH/BLD thành 333. CSV thiếu trường từ chối, legacy formula escapes bảo toàn nguyên văn; replace chỉ native full backup. Không bỏ qua dòng lỗi ngầm. csTimer thiếu metadata vẫn chọn được từng phiên; thiếu timestamp có chỉ số lượt và chặn xác nhận phiên lỗi.

## TASK 05C — 2026-12-23

FR-IMPORT-001/002 và FR-EXPORT-001: hỗ trợ JSON Cubision v1, CSV chỉ xuất, nhập csTimer 333 có timestamp, chọn/đổi tên phiên và xác nhận nếu thiếu event. Không nhập puzzle khác. FR-PWA-001/002: tách trạng thái cache, mạng và ghi dữ liệu; không tự tải lại. Cập nhật thủ công khi không có lượt đang diễn ra, thao tác ghi, hộp thoại hoặc tab khác.

## TASK 05B — 2026-12-23

FR-SETTINGS-001/002: hỗ trợ vi/en, hold 0/150/300/500/750/1000 ms (mặc định 300), hiển thị 2/3 chữ số thập phân và khi chạy có thể chỉ hiện phần mười, giây hoặc ẩn. Không đổi raw ms, điểm cs hay penalty. Không chỉnh trong lượt; Auto Focus tự trả về bố cục trước đó. Reset chỉ đặt lại tùy chọn.

## TASK 04 - 2026-12-23

TASK 04 bổ sung Ao50 (cắt 3 mỗi đầu), PB 3×3 mọi phiên kể cả archive, không ghép cửa sổ giữa phiên. BR-008 áp dụng cho Single/rolling; mean, median, độ lệch chuẩn tổng thể và Sub-X dùng effective ms hợp lệ. Tổng thời gian dùng raw hợp lệ. DNF vẫn thuộc mẫu số Sub-X và làm đứt chuỗi.

## TASK 03 - 2026-12-23

TASK 03 ưu tiên hơn BR-016: cho archive/restore và xóa phiên sau xác nhận, cascade trong transaction và đảm bảo phiên hoạt động. Nhập tay cho phép bỏ scramble. Chỉ công bố kết quả sau commit, retry cùng draft.

## TASK 02 - 2026-12-23

Khóa start đến khi có scramble 333. Áp dụng BR-001…008 với DISPATCH; Hủy inspection giữ scramble, không tạo solve. Chỉ chuyển scramble sau khi giữ kết quả vào RAM. Chưa có bước Saving/DB. Ngưỡng khớp [WCA A4d1/A4d2](https://www.worldcubeassociation.org/regulations/#A4d1).

## TASK 01 - 2026-12-23

TASK 01 ưu tiên baseline Phase 0: chỉ FSM IDLE/HOLDING/READY/RUNNING/STOPPED, hold300, inspection tắt, Space/primary pointer, DISPATCH cố định và RAM history. Không gate start theo DB/scramble chưa triển khai; UI nêu tự xáo cube. STOPPED cho phép hold lượt kế sau release/review, chưa Saving/Error persistence. Gián đoạn tiếp tục clock và không tự thêm history; clock-invalid chỉ được bỏ. Requirements MVP bên dưới chưa coi là hoàn tất.

## 1. Phạm vi và cách đọc

Nguồn chuẩn hành vi là SRS này; UI/SDD/tests phải theo cùng BR. REQ = yêu cầu đầu vào; PROP = phương án kỹ thuật/hành vi đề xuất chưa duyệt; WCA = quy tắc đã đối chiếu; TRAINING = quy ước luyện tập. Mọi default PROP được dùng nhất quán để triển khai sau khi nhiệm vụ tiếp theo được giao, không tự chuyển Phase 1. P0/P1 đều thuộc v0.1.0, P1 không được âm thầm bỏ khi phát hành.

Một bảng requirement chứa toàn bộ điều kiện/flow/AC/dependency. Preconditions/trigger của NFR chỉ rõ ngữ cảnh phép kiểm, không phải kết quả đã đo. References là ID trong tài liệu; module/entity/test/milestone được nối ở [RTM](../management/REQUIREMENTS_TRACEABILITY.md). Không có backend/camera/AI trong MVP.

## 2. Từ điển

Attempt = chu kỳ đang thao tác; draft = kết quả chưa commit; Solve = bản ghi đã commit. Single là kết quả của lượt; current metric là cửa sổ mới nhất; best/PB là min mọi cửa sổ trong session. “—” = chưa có dữ liệu đủ; DNF = kết quả không hợp lệ/hỏng của lượt, không phải thiếu dữ liệu. Time measurement và score/display có độ lượng tử khác nhau theo BR-008.

## 3. Functional Requirements

### FR-TIMER-001 — Bắt đầu và dừng lượt

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-TIMER-001 / Bắt đầu và dừng lượt |
| Description | Bắt đầu và dừng lượt; trách nhiệm Timer Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Storage mở, session/current scramble sẵn sàng, Idle |
| Trigger | down/up rồi stop down |
| Main Flow | Khóa snapshot; hold đủ; release start; down stop đóng băng duration |
| Alternative Flow | Inspection bật đi qua FR-INSPECTION-001 |
| Exception Flow | Sai clock hoặc event không hợp lệ không commit |
| Postconditions | Có đúng một draft UUID, thời gian gốc giữ nguyên |
| Acceptance Criteria | Given start=1000 và stop=13345 ms cùng origin, When stop hợp lệ, Then durationMs=12345 và không tính theo rAF. |
| Dependencies | BR-001, BR-002, BR-004; US-01; PG-01; M03 |

### FR-TIMER-002 — Chống stop/save lặp

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-TIMER-002 / Chống stop/save lặp |
| Description | Chống stop/save lặp; trách nhiệm Timer Engine; Solve Manager, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Running với attemptId |
| Trigger | Hai down gần nhau hoặc up sau stop |
| Main Flow | Chấp nhận stop đầu; latch đến mọi input nhả; persist idempotent |
| Alternative Flow | Save retry cùng ID nếu ack không rõ |
| Exception Flow | Từ chối ID có nội dung khác, báo conflict |
| Postconditions | Một solve duy nhất và không start từ stop-up |
| Acceptance Criteria | Given một Running attempt, When keyboard và pointer cùng stop rồi up, Then chỉ một draft và một bản ghi. |
| Dependencies | BR-001, BR-003, BR-019; US-01; PG-01; M03 |

### FR-TIMER-003 — Focus, tab và reload

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-TIMER-003 / Focus, tab và reload |
| Description | Focus, tab và reload; trách nhiệm Timer Engine; Input Adapter, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Đang Holding/Ready/Inspecting/Running |
| Trigger | blur, hidden, pointercancel hoặc reload |
| Main Flow | Hủy hold; active clock giữ chạy và gắn interrupted; stop yêu cầu lưu/discard |
| Alternative Flow | Người dùng lưu có cờ sau xác nhận |
| Exception Flow | Reload mất attempt chưa commit, cảnh báo best effort không bịa khôi phục |
| Postconditions | Không có tự auto-save lượt gián đoạn |
| Acceptance Criteria | Given Inspecting có hold thứ hai, When blur, Then về Inspecting, thời gian quan sát không reset; Given Running hidden rồi stop, Then yêu cầu xác nhận trước save. |
| Dependencies | BR-020; US-01; PG-01; M04 |

### FR-INPUT-001 — Keyboard adapter

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-INPUT-001 / Keyboard adapter |
| Description | Keyboard adapter; trách nhiệm Input Adapter, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Trang Timer có focus, không form/dialog |
| Trigger | Space keydown/keyup |
| Main Flow | Prevent default cho Space được nhận; phát semantic down/up đã normalize |
| Alternative Flow | Đủ hold xác định cả khi callback Ready chưa vẽ |
| Exception Flow | repeat/composition/modifier input bị bỏ qua |
| Postconditions | Không cuộn trang, không kích hoạt control khác |
| Acceptance Criteria | Given hold300, When keyup tại299 ms, Then Idle; When tại300 ms, Then start; repeat không reset hold. |
| Dependencies | BR-002, BR-003; US-01; PG-01; M04 |

### FR-INPUT-002 — Touch/pointer adapter

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-INPUT-002 / Touch/pointer adapter |
| Description | Touch/pointer adapter; trách nhiệm Input Adapter, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Vùng timer enabled |
| Trigger | primary pointerdown/up/cancel |
| Main Flow | Capture pointer đang sở hữu; chỉ timer region touch-action none; release đúng owner |
| Alternative Flow | Chuột primary cũng dùng adapter; keyboard không cướp chu kỳ |
| Exception Flow | Secondary pointer/nonprimary/ghost click bỏ; cancel không start/stop |
| Postconditions | Một chu kỳ rõ ràng, controls ngoài vẫn cuộn/chạm được |
| Acceptance Criteria | Given pointer1 Holding, When pointer2 up hoặc cancel pointer1, Then không start; chỉ pointer1 up đủ hold mới start. |
| Dependencies | BR-003, BR-020; US-02; PG-01; M04 |

### FR-INPUT-003 — Input an toàn và keyboard access

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-INPUT-003 / Input an toàn và keyboard access |
| Description | Input an toàn và keyboard access; trách nhiệm Input Adapter; UI, dữ liệu Settings. |
| Priority | P0 |
| Preconditions | Form/menu/dialog hoặc Timer được focus |
| Trigger | Space/Tab/Enter |
| Main Flow | Form giữ hành vi native; timer có nhãn và focus visible; control truy cập Tab/Enter |
| Alternative Flow | Screen reader dùng button timer với quy tắc giữ/thả mô tả |
| Exception Flow | Không global shortcut khi modal mở |
| Postconditions | Thao tác dữ liệu không bị hiểu nhầm là timer |
| Acceptance Criteria | Given rename field chứa Space, When gõ, Then tên thay đổi và timer đứng yên; Tab mở settings được, focus quay lại đúng nơi. |
| Dependencies | BR-003, BR-024; US-12; PG-04; M14 |

### FR-SCRAMBLE-001 — Sinh scramble 3×3

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SCRAMBLE-001 / Sinh scramble 3×3 |
| Description | Sinh scramble 3×3; trách nhiệm Cube Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Storage/session hợp lệ, module cubing tải được |
| Trigger | Mở Timer hoặc commit lượt |
| Main Flow | Request randomScrambleForEvent 333, canonicalize, prefetch tối đa một next |
| Alternative Flow | Offline dùng asset đã cache |
| Exception Flow | Worker lỗi báo retry, disable start; bỏ response cũ |
| Postconditions | current ready có string và generator metadata |
| Acceptance Criteria | Given hai request khác session, When request cũ trả muộn, Then không thay current của session mới; offline sinh scramble mới được. |
| Dependencies | BR-022; US-04; PG-01; M06 |

### FR-SCRAMBLE-002 — Preview 2D cùng trạng thái

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SCRAMBLE-002 / Preview 2D cùng trạng thái |
| Description | Preview 2D cùng trạng thái; trách nhiệm Cube Engine; UI, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Có current canonical scramble |
| Trigger | current thay đổi |
| Main Flow | Mặc định render 2D; chọn 3D để xem cùng scramble, kéo chuột/cảm ứng chỉ xoay góc nhìn, không xoay tầng hoặc kích hoạt timer |
| Alternative Flow | Text và mô tả mặt hỗ trợ khi không nhìn hình |
| Exception Flow | Preview lỗi có trạng thái error và retry, không gán preview khác |
| Postconditions | Lịch sử, text và preview không lệch scramble |
| Acceptance Criteria | Given công thức R U R' U', When preview và save, Then mô hình được apply cùng công thức/orientation và Solve.scramble khớp. |
| Dependencies | BR-022; US-04; PG-01; M06 |

### FR-SCRAMBLE-003 — Copy và đổi scramble

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SCRAMBLE-003 / Copy và đổi scramble |
| Description | Copy và đổi scramble; trách nhiệm Cube Engine; UI, dữ liệu Solve. |
| Priority | P1 |
| Preconditions | Idle, không input giữ/draft |
| Trigger | Chọn Copy hoặc Next |
| Main Flow | Copy current dưới user gesture; Next lấy buffer rồi prefetch |
| Alternative Flow | Clipboard không hỗ trợ: cho chọn text/copy thủ công |
| Exception Flow | Running/Holding/Inspecting không cho đổi |
| Postconditions | Không tạo solve vì đổi scramble |
| Acceptance Criteria | Given Idle, When Next, Then text/preview đổi cùng nhau; When Copy bị deny, Then không làm mất current. |
| Dependencies | BR-022; US-04; PG-04; M06 |

### FR-INSPECTION-001 — Inspection và penalty tự động

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-INSPECTION-001 / Inspection và penalty tự động |
| Description | Inspection và penalty tự động; trách nhiệm Inspection Engine trong Timer Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | inspection snapshot bật, current ready |
| Trigger | Nhấn Space hoặc pointer chính trên đồng hồ |
| Main Flow | Down đầu bắt đầu quan sát ngay; nhả không chạy timer. Giữ lần kế không dừng inspection; nhả khi Ready bắt đầu giải và chốt phạt |
| Alternative Flow | Inspection tắt release đầu chạy ngay |
| Exception Flow | Không bắt đầu nếu release sớm; cancel inspection không sinh solve |
| Postconditions | Draft có inspectionMs và penalty |
| Acceptance Criteria | Given inspection 14999/15000/16999/17000 ms, When release start, Then NONE/PLUS2/PLUS2/DNF tương ứng. |
| Dependencies | BR-001, BR-005; US-03; PG-01; M05 |

### FR-INSPECTION-002 — Cảnh báo inspection

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-INSPECTION-002 / Cảnh báo inspection |
| Description | Cảnh báo inspection; trách nhiệm Inspection Engine; UI, dữ liệu Settings. |
| Priority | P0 |
| Preconditions | Đang inspection, sound tùy cài đặt |
| Trigger | Clock đi qua 8000/12000 ms |
| Main Flow | Hiện nhãn mỗi mốc, âm nếu enabled/được phép |
| Alternative Flow | Muted/permission denied vẫn có chữ |
| Exception Flow | Callback chậm không phát dồn cảnh báo đã qua hoặc đổi penalty |
| Postconditions | Không âm thanh thừa sau Running |
| Acceptance Criteria | Given clock nhảy7900→12100, When update, Then phát tối đa mốc12 và không phát8 sau đó; sound disabled vẫn có visual. |
| Dependencies | BR-006; US-03; PG-04; M05 |

### FR-SOLVE-001 — Lưu, lịch sử và details

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SOLVE-001 / Lưu, lịch sử và details |
| Description | Lưu, lịch sử và details; trách nhiệm Solve Manager; Data Repository, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Draft hợp lệ hoặc có solve đã commit |
| Trigger | Stop bình thường hoặc mở History/Details |
| Main Flow | Save cùng ID; commit rồi thêm history phân trang mới nhất; details hiện raw/penalty/effective/scramble/source/inspection |
| Alternative Flow | Interruption chọn lưu trước transaction |
| Exception Flow | Lỗi lưu giữ draft và không hiện saved/PB mới |
| Postconditions | Đọc lại details đúng bản commit |
| Acceptance Criteria | Given sessionA và draft, When commit và reload, Then đúng một solveA, details giữ raw/scramble/source. |
| Dependencies | BR-019, BR-025; US-05; PG-02; M08 |

### FR-SOLVE-002 — Chỉnh penalty

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SOLVE-002 / Chỉnh penalty |
| Description | Chỉnh penalty; trách nhiệm Solve Manager; Statistics Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Solve chưa xóa, Idle |
| Trigger | Chọn NONE/PLUS2/DNF trong details |
| Main Flow | Xác nhận override inspection nếu có; commit penalty/reason/updatedAt; invalidates stats |
| Alternative Flow | Bỏ chọn thay đổi trước save không ghi |
| Exception Flow | Concurrent edit guard báo conflict/reload |
| Postconditions | durationMs không đổi |
| Acceptance Criteria | Given raw12345, When PLUS2→DNF→NONE, Then raw12345, Single14.34→DNF→12.34, stats/PB khớp commit. |
| Dependencies | BR-007, BR-014; US-05; PG-03; M08 |

### FR-SOLVE-003 — Xóa một solve

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SOLVE-003 / Xóa một solve |
| Description | Xóa một solve; trách nhiệm Solve Manager; Statistics Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Solve active, Idle |
| Trigger | Delete trong details/history |
| Main Flow | Hiển thị tên/thời gian xác nhận; transaction tombstone; ẩn và cấp Undo token |
| Alternative Flow | Cancel không thay dữ liệu |
| Exception Flow | Write lỗi giữ solve active, không toast đã xóa |
| Postconditions | Tombstone tồn tại, stats/PB tính lại |
| Acceptance Criteria | Given solve đang là PB, When delete commit, Then bỏ khỏi mọi cửa sổ/PB và backup còn deletedAt. |
| Dependencies | BR-015; US-05; PG-02; M08 |

### FR-SOLVE-004 — Undo xóa

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SOLVE-004 / Undo xóa |
| Description | Undo xóa; trách nhiệm Solve Manager; Statistics Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Token chưa hết hạn và record revision khớp |
| Trigger | Undo trước 10000 ms |
| Main Flow | Transaction clear deletedAt, restore thứ tự; invalidates stats |
| Alternative Flow | Undo ở session khác phục hồi session gốc, không chuyển session âm thầm |
| Exception Flow | Hết hạn/reload/stale edit từ chối có lý do |
| Postconditions | Không tạo ID mới |
| Acceptance Criteria | Given deleted solveIdX, When Undo tại9999 ms, Then restoreX; tại10000 ms thì từ chối, không đổi DB. |
| Dependencies | BR-015, BR-025; US-05; PG-02; M08 |

### FR-SESSION-001 — Tạo và đổi tên session

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SESSION-001 / Tạo và đổi tên session |
| Description | Tạo và đổi tên session; trách nhiệm Session Manager trong Solve Manager, dữ liệu Session. |
| Priority | P0 |
| Preconditions | Idle, storage writable |
| Trigger | Create/Rename |
| Main Flow | Validate tên; UUID mới hoặc update đúng session; puzzle333 |
| Alternative Flow | Trùng tên cho phép, gắn ngày/ID để phân biệt |
| Exception Flow | Tên rỗng/81 ký tự từ chối; lỗi ghi không thêm UI giả |
| Postconditions | Một session default tối thiểu, metadata bền |
| Acceptance Criteria | Given tên toàn khoảng trắng, When create, Then báo lỗi; Given tên hợp lệ, Then reload còn đúng UUID/name. |
| Dependencies | BR-016, BR-025; US-06; PG-02; M09 |

### FR-SESSION-002 — Chuyển session và isolation

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SESSION-002 / Chuyển session và isolation |
| Description | Chuyển session và isolation; trách nhiệm Session Manager trong Solve Manager, dữ liệu Session; Solve. |
| Priority | P0 |
| Preconditions | Idle, mọi input nhả, không draft |
| Trigger | Chọn trên thanh công cụ hoặc nhấn Chuyển phiên trong Quản lý phiên |
| Main Flow | Đổi activeSessionId; load history/stats riêng; invalidate request cũ |
| Alternative Flow | Danh sách chưa sẵn sàng có loading |
| Exception Flow | Active attempt khóa chuyển, không di chuyển solve |
| Postconditions | Không lẫn scramble/history/PB |
| Acceptance Criteria | Given A có5 solve B có0, When chuyểnB, Then current stats “—”; khi RunningA chuyển bị khóa và solve vẫn A. |
| Dependencies | BR-016, BR-022; US-06; PG-02; M09 |

### FR-STAT-001 — Single và Mo3

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-STAT-001 / Single và Mo3 |
| Description | Single và Mo3; trách nhiệm Statistics Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Snapshot session cùng revision |
| Trigger | Commit hoặc mở Statistics |
| Main Flow | Lọc active solves; sort; tính current Single/Mo3 |
| Alternative Flow | Thiếu lượt hiển thị “—” |
| Exception Flow | DNF tagged result không số0 |
| Postconditions | Kết quả deterministic |
| Acceptance Criteria | Given10000,11000,12000 ms, When Mo3, Then11.00; thay một DNF → DNF; chỉ2 solve → “—”. |
| Dependencies | BR-008, BR-009, BR-010; US-07; PG-03; M10 |

### FR-STAT-002 — Ao5, Ao12, Ao100

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-STAT-002 / Ao5, Ao12, Ao100 |
| Description | Ao5, Ao12, Ao100; trách nhiệm Statistics Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Snapshot có các cửa sổ session |
| Trigger | Recalculate averages |
| Main Flow | Trim đúng k theo BR-011 và round cuối |
| Alternative Flow | Có tối đa k DNF vẫn tính nếu không còn DNF sau trim |
| Exception Flow | Không mutate lịch sử; >k DNF ra DNF |
| Postconditions | Current average đúng cửa sổ gần nhất |
| Acceptance Criteria | Given Ao5=10,11,12,13,DNF giây, Then12.00; thêm DNF thứ2 → DNF; Ao100 có5 DNF vẫn hữu hạn,6 DNF→DNF. |
| Dependencies | BR-008, BR-011, BR-012; US-07; PG-03; M10 |

### FR-STAT-003 — Recalculate sau mọi mutation

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-STAT-003 / Recalculate sau mọi mutation |
| Description | Recalculate sau mọi mutation; trách nhiệm Statistics Engine; Solve Manager, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Snapshot/version hiện tại |
| Trigger | Add/edit/delete/undo/import hoặc change tab |
| Main Flow | Tính current và all-window best theo revision; chỉ publish revision mới nhất |
| Alternative Flow | Có thể dùng full recompute và show loading |
| Exception Flow | Worker/async cũ bị discard; lỗi tính không ghi vào raw |
| Postconditions | Không stale stats/PB |
| Acceptance Criteria | Given edit và delete liên tiếp, When recalc edit hoàn tất muộn, Then chỉ kết quả revision delete hiển thị; khớp full recompute. |
| Dependencies | BR-014; US-07; PG-03; M10 |

### FR-PB-001 — PB theo session và metric

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-PB-001 / PB theo session và metric |
| Description | PB theo session và metric; trách nhiệm PB Manager trong Statistics Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Có ít nhất một cửa sổ hữu hạn |
| Trigger | Load/recalculate |
| Main Flow | Tìm min Single/Mo3/Ao5/Ao12/Ao100; lưu reference derive trong RAM |
| Alternative Flow | Ties chọn sớm nhất; all DNF → “—” |
| Exception Flow | Không dùng cache từ session khác |
| Postconditions | PB có cửa sổ giải thích được |
| Acceptance Criteria | Given bestAo5 rồi sửa penalty/xóa phần tử, When recompute, Then best đổi/mất đúng lịch sử; không giữ PB mồ côi. |
| Dependencies | BR-012, BR-013; US-07; PG-03; M11 |

### FR-PB-002 — Thông báo PB

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-PB-002 / Thông báo PB |
| Description | Thông báo PB; trách nhiệm PB Manager trong Statistics Engine; UI, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Trước commit đã có PB hữu hạn của metric |
| Trigger | Thêm solve mới commit |
| Main Flow | Chỉ thông báo New PB khi tốt hơn strict; nêu metric |
| Alternative Flow | PB đầu tiên chỉ nhãn “PB đầu tiên”; import/recalc edit không chạy ăn mừng hàng loạt |
| Exception Flow | Save lỗi không thông báo |
| Postconditions | Không cản lượt tiếp hoặc phụ thuộc animation |
| Acceptance Criteria | Given PB12.34, When score12.34, Then tied, không New PB; 12.33 commit → New PB đúng session. |
| Dependencies | BR-012, BR-013, BR-014; US-07; PG-03; M11 |

### FR-SETTINGS-001 — Cài đặt timer

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SETTINGS-001 / Cài đặt timer |
| Description | Cài đặt timer; trách nhiệm Settings Manager, dữ liệu Settings. |
| Priority | P1 |
| Preconditions | Idle, settings đã load |
| Trigger | Đổi hold/inspection/sound/precision |
| Main Flow | Validate và persist singleton; snapshot cho lượt tiếp theo |
| Alternative Flow | Restore defaults có preview chỉ settings, không solve |
| Exception Flow | Lỗi ghi rollback UI/ghi chưa lưu rõ |
| Postconditions | Reload giữ giá trị hợp lệ |
| Acceptance Criteria | Given hold300 đang active, When settings thay thành500, Then current vẫn300; lượt tiếp500; 1050 từ chối. |
| Dependencies | BR-002, BR-023; US-10; PG-04; M12 |

### FR-SETTINGS-002 — Theme và Focus Mode

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-SETTINGS-002 / Theme và Focus Mode |
| Description | Theme và Focus Mode; trách nhiệm Settings Manager; UI, dữ liệu Settings. |
| Priority | P1 |
| Preconditions | App shell sẵn sàng |
| Trigger | Theme system/light/dark hoặc Focus toggle |
| Main Flow | Persist lựa chọn; ưu tiên timer, ẩn panel khi tập; mở lại dễ tìm |
| Alternative Flow | System thay theme khi app idle cũng phản ánh |
| Exception Flow | Không ẩn Error/Undo/stop/control thiết yếu |
| Postconditions | Không đổi dữ liệu solve |
| Acceptance Criteria | Given dark+focus, When reload/mobile rotate, Then tương phản/đồng hồ/control vẫn đọc và thoát Focus bằng keyboard được. |
| Dependencies | BR-023, BR-024; US-10; PG-04; M02, M12 |

### FR-STORAGE-001 — IndexedDB và migration

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-STORAGE-001 / IndexedDB và migration |
| Description | IndexedDB và migration; trách nhiệm Data Repository, dữ liệu Session; Solve; Settings. |
| Priority | P0 |
| Preconditions | Browser hỗ trợ IndexedDB |
| Trigger | Open app/reopen/upgrade |
| Main Flow | Mở schema version1; tạo session/settings nếu trống trong transaction; query theo index |
| Alternative Flow | versionchange đóng connection cũ để nâng cấp an toàn khi Idle |
| Exception Flow | Blocked/open/migration fail báo recovery, không reset DB |
| Postconditions | Dữ liệu đã commit còn nguyên qua reopen |
| Acceptance Criteria | Given database cũ fixture, When migration lỗi, Then rollback và không xóa DB; lần đầu có đúng một default session. |
| Dependencies | BR-025; US-08; PG-02; M07 |

### FR-STORAGE-002 — Write failure và cứu bản nháp

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-STORAGE-002 / Write failure và cứu bản nháp |
| Description | Write failure và cứu bản nháp; trách nhiệm Data Repository; Solve Manager, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Có draft chưa commit |
| Trigger | QuotaExceeded/transaction abort/open failure |
| Main Flow | Báo chưa lưu, giữ UUID/raw, cho retry và tải recovery JSON |
| Alternative Flow | Người dùng discard phải xác nhận |
| Exception Flow | Download không thành công không coi đã cứu; tab kill có thể mất RAM |
| Postconditions | Không ghi trùng hoặc âm thầm bỏ kết quả |
| Acceptance Criteria | Given quota hết, When stop, Then không saved/PB; retry khi đủ chỗ tạo một record; recovery JSON import được. |
| Dependencies | BR-019; US-08; PG-02; M07 |

### FR-STORAGE-003 — Integrity nhiều tab

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-STORAGE-003 / Integrity nhiều tab |
| Description | Integrity nhiều tab; trách nhiệm Data Repository; Solve Manager, dữ liệu Session; Solve; Settings. |
| Priority | P0 |
| Preconditions | Hai tab cùng origin và DB |
| Trigger | Concurrent mutation hoặc notification |
| Main Flow | Writes guarded; add độc lập ID; invalidate/reload read model qua connection signals/BroadcastChannel nếu có |
| Alternative Flow | Không có BroadcastChannel: refresh snapshot ở focus/before mutation |
| Exception Flow | Stale edit/Undo báo conflict không overwrite |
| Postconditions | FK hợp lệ và không mất mutation đã commit |
| Acceptance Criteria | Given tabA delete, tabB edit revision cũ, When B commit, Then conflict; ID/session orphan import bị chặn. |
| Dependencies | BR-025; US-08; PG-02; M07 |

### FR-IMPORT-001 — Validate và preview JSON

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-IMPORT-001 / Validate và preview JSON |
| Description | Validate và preview JSON; trách nhiệm Import/Export Service, dữ liệu Backup Metadata; Session; Solve; Settings. |
| Priority | P0 |
| Preconditions | Idle, không draft, chọn file local |
| Trigger | Chọn Import |
| Main Flow | Kiểm tra size/format/schema/fields/FK/count, hiển thị summary conflicts và lựa chọn settings |
| Alternative Flow | Cancel preview không ghi; unsupported version hướng dẫn rõ |
| Exception Flow | Invalid JSON/ID dup/NaN encoded không hợp lệ từ chối toàn bộ |
| Postconditions | Chưa thay DB trước confirm |
| Acceptance Criteria | Given file sai FK hoặc100001 solves, When preview, Then báo vị trí lỗi/count và DB giữ nguyên. |
| Dependencies | BR-017, BR-018, BR-026; US-09; PG-02; M13 |

### FR-IMPORT-002 — Merge nguyên tử, conflict resolution

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-IMPORT-002 / Merge nguyên tử, conflict resolution |
| Description | Merge nguyên tử, conflict resolution; trách nhiệm Import/Export Service; Data Repository, dữ liệu Backup Metadata; Session; Solve; Settings. |
| Priority | P0 |
| Preconditions | Preview hợp lệ, conflict resolved, revision chưa đổi |
| Trigger | Xác nhận merge |
| Main Flow | Revalidate snapshot; merge/skips hoặc clone remap; transaction tất cả stores; rebuild stats |
| Alternative Flow | Settings chỉ thay khi chọn rõ; active session phải tồn tại |
| Exception Flow | Abort một record rollback toàn bộ; stale preview yêu cầu preview lại |
| Postconditions | Summary inserted/skipped/cloned đúng commit |
| Acceptance Criteria | Given duplicate exact và conflicting ID, When keep-local merge, Then exact skip và conflict giữ local; merge lặp không nhân đôi. Clone toàn bộ backup remap session/solve là sao chép có chủ ý, cảnh báo nếu thực hiện lặp. |
| Dependencies | BR-017, BR-018, BR-025; US-09; PG-02; M13 |

### FR-EXPORT-001 — Export snapshot và backup metadata

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-EXPORT-001 / Export snapshot và backup metadata |
| Description | Export snapshot và backup metadata; trách nhiệm Import/Export Service; Data Repository, dữ liệu Backup Metadata; Session; Solve; Settings. |
| Priority | P0 |
| Preconditions | Idle, storage readable |
| Trigger | Export all JSON |
| Main Flow | Read consistent snapshot gồm tombstones, version/counts; tạo UTF-8 file dưới user gesture |
| Alternative Flow | Đang có draft hướng dẫn recovery riêng; không coi draft đã saved |
| Exception Flow | Read/download lỗi không báo backup complete |
| Postconditions | File round-trip được; metadata mô tả snapshot, không PB cache |
| Acceptance Criteria | Given nhiều session và tombstone, When export/import fresh, Then trường/ID/thứ tự và stats bằng nhau, metadata count khớp. |
| Dependencies | BR-018, BR-025; US-09; PG-02; M13 |

### FR-PWA-001 — Offline shell và cài PWA

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-PWA-001 / Offline shell và cài PWA |
| Description | Offline shell và cài PWA; trách nhiệm PWA/SW; Cube Engine, dữ liệu Session; Solve; Settings. |
| Priority | P0 |
| Preconditions | Đã online tải đầy đủ assets và controlled SW |
| Trigger | Offline reload hoặc chọn cài |
| Main Flow | Cache cùng build shell/font/dynamic worker/puzzle assets; ready badge sau verify; install khi browser hỗ trợ |
| Alternative Flow | Browser không install vẫn chạy web, hướng dẫn iOS phù hợp |
| Exception Flow | Lần đầu offline không hứa chạy; cache thiếu báo online setup |
| Postconditions | Offline tạo/lưu/xem/export được |
| Acceptance Criteria | Given precache hoàn tất và network disabled, When reload rồi sinh scramble mới và solve, Then persist/reopen được không request CDN. |
| Dependencies | BR-021; US-11; PG-04; M15 |

### FR-PWA-002 — Cập nhật an toàn

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | FR-PWA-002 / Cập nhật an toàn |
| Description | Cập nhật an toàn; trách nhiệm PWA/SW; UI, dữ liệu Settings. |
| Priority | P0 |
| Preconditions | SW phiên bản mới waiting |
| Trigger | Update found và người dùng chọn cập nhật |
| Main Flow | Giữ waiting khi bất kỳ tab active/draft; khi tất cả safe và confirm mới activate/reload |
| Alternative Flow | Dismiss tiếp tục bản cũ; tab offline nhận update ở lần online sau |
| Exception Flow | Không ép reload khi không kiểm được tab safe |
| Postconditions | Lượt solve/import/export không bị gián đoạn |
| Acceptance Criteria | Given tabA Running và tabB Idle nhận update, When B chọn cập nhật, Then hoãn đến A safe; dữ liệu commit không bị mất. |
| Dependencies | BR-021; US-11; PG-04; M15 |

## 4. Non-functional Requirements — mọi số hiệu năng là target chưa đo

### NFR-PERF-001 — Startup gồm scramble đầu

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-PERF-001 / Startup gồm scramble đầu |
| Description | Startup gồm scramble đầu; trách nhiệm PWA/SW; Cube Engine, dữ liệu Settings. |
| Priority | P0 |
| Preconditions | Build production trên thiết bị chuẩn Test Plan |
| Trigger | Đo cold/warm startup |
| Main Flow | Đánh dấu navigationStart→ready storage+scramble |
| Alternative Flow | Cold network/cached đo riêng |
| Exception Flow | Thiếu asset không ghi ready |
| Postconditions | Báo p50/p95 và sample |
| Acceptance Criteria | Given 30 lần warm/cold trên cấu hình chuẩn, Then target p95 warm<500 ms, cold<2000 ms; chưa đạt phải báo, không giấu lazy chunks. |
| Dependencies | BR-021, BR-022; US-11; PG-04; M16 |

### NFR-PERF-002 — Latency và render

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-PERF-002 / Latency và render |
| Description | Latency và render; trách nhiệm Input Adapter; Timer Engine; UI, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Trace browser/thiết bị xác định |
| Trigger | Input và render Running |
| Main Flow | Đo queue delay event→handler riêng handler→engine và engine→paint |
| Alternative Flow | Clock reduced precision ghi rõ |
| Exception Flow | Không gọi phần cứng chính xác từ trace browser |
| Postconditions | Latency/report có distributions |
| Acceptance Criteria | Target p95 queue+handler→transition <10 ms trên baseline không tải nền; target không task>50 ms do app trong Running; hardware latency đo riêng, chưa có benchmark. |
| Dependencies | BR-004; US-01; PG-01; M16 |

### NFR-PERF-003 — Storage, stats và memory

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-PERF-003 / Storage, stats và memory |
| Description | Storage, stats và memory; trách nhiệm Data Repository; Statistics Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Datasets100/1000/10000/100000 deterministic |
| Trigger | Ghi/query/recalc và 20 chu kỳ load |
| Main Flow | Đo p95 transaction, current và full-PB, heap trước/sau GC khi tool có |
| Alternative Flow | Tách parse/import khỏi DB commit |
| Exception Flow | Không claim memory nếu browser không có API |
| Postconditions | Báo theo size/device |
| Acceptance Criteria | Targets baseline: save p95<50 ms; current Ao5/Ao12<5 ms; full PB100k<2 s không block Running; heap plateau không tăng liên tục qua20 chu kỳ; đo trước khi tối ưu. |
| Dependencies | BR-014; US-07; PG-03; M16 |

### NFR-PERF-004 — Bundle budget

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-PERF-004 / Bundle budget |
| Description | Bundle budget; trách nhiệm UI; Cube Engine; PWA/SW, dữ liệu Settings. |
| Priority | P1 |
| Preconditions | Có production build |
| Trigger | Inspect compressed assets |
| Main Flow | Tách initial JS và lazy/worker/puzzle tổng offline |
| Alternative Flow | Nếu cubing làm vượt budget ghi quyết định trade-off |
| Exception Flow | Không chỉ báo entrypoint che chunks cần ready |
| Postconditions | Báo byte gzip và tải mạng thực |
| Acceptance Criteria | Target initial JS<200 KiB gzip; đo cả critical-ready total và offline total, budget này chưa chứng minh với cubing.js. |
| Dependencies | BR-022; US-13; PG-05; M16 |

### NFR-SEC-001 — Local privacy

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-SEC-001 / Local privacy |
| Description | Local privacy; trách nhiệm UI; Import/Export Service, dữ liệu Solve; Settings. |
| Priority | P0 |
| Preconditions | MVP chạy HTTPS/localhost |
| Trigger | Tập, import/export |
| Main Flow | Không request tải solve/backup, không camera/microphone/auth/analytics mặc định |
| Alternative Flow | Static asset tải cùng origin cho app |
| Exception Flow | Không secret trong frontend; lỗi không log nội dung backup |
| Postconditions | Dữ liệu user ở thiết bị/file export |
| Acceptance Criteria | Given network log khi tập/import/export, Then không payload solve/backup ra mạng và không permission camera được gọi. |
| Dependencies | BR-026; US-08; PG-02; M16 |

### NFR-SEC-002 — Untrusted import và deployment

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-SEC-002 / Untrusted import và deployment |
| Description | Untrusted import và deployment; trách nhiệm Import/Export Service; UI, dữ liệu Backup Metadata. |
| Priority | P0 |
| Preconditions | File chứa HTML/prototype keys/oversize |
| Trigger | Preview/import/render |
| Main Flow | Allowlist schema, text escaping, giới hạn kích thước; CSP phù hợp worker tự host |
| Alternative Flow | Unknown format/version từ chối; CSP thử ở deploy preview |
| Exception Flow | Không eval/HTML injection, không prototype merge |
| Postconditions | Không script thực thi từ data |
| Acceptance Criteria | Given tên chứa `<img onerror=...>` và __proto__, When preview, Then chỉ text hoặc reject field; không script/network exfiltration; HTTPS/CSP không phá worker. |
| Dependencies | BR-018, BR-026; US-09; PG-02; M16 |

### NFR-UX-001 — Responsive và accessibility

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-UX-001 / Responsive và accessibility |
| Description | Responsive và accessibility; trách nhiệm UI; Settings Manager, dữ liệu Settings. |
| Priority | P0 |
| Preconditions | Viewport320…1440 CSS px, zoom200% |
| Trigger | Navigation, timer và dialog |
| Main Flow | Reflow không mất control; text≥4.5:1, large text≥3:1; target44px |
| Alternative Flow | Reduced motion và screen reader thông báo state, không mỗi frame |
| Exception Flow | Không chỉ màu, dialog focus trap |
| Postconditions | Keyboard-only hoàn thành luồng |
| Acceptance Criteria | Given320px/zoom200% hoặc reduced motion, Then timer/stop/error/Undo đọc được, không scroll ngang toàn trang; kiểm WCAG2.2AA mục áp dụng. |
| Dependencies | BR-024; US-12; PG-04; M14 |

### NFR-UX-002 — Status và error clarity

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-UX-002 / Status và error clarity |
| Description | Status và error clarity; trách nhiệm UI; Solve Manager, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Loading/save/error/PB |
| Trigger | State change |
| Main Flow | Hiện chữ Idle/Holding/Ready/Inspecting/Running/Stopped/Saving/Error; pending không saved |
| Alternative Flow | Toast PB không che timer; lỗi bền đến resolve |
| Exception Flow | Không hiển thị mặc định0 như solve thật |
| Postconditions | Người dùng biết có cần hành động |
| Acceptance Criteria | Given save bị abort, Then có “Chưa lưu”+Retry+Recovery, không chỉ toast tự tắt; “—” phân biệt DNF. |
| Dependencies | BR-019, BR-024; US-05; PG-02; M14 |

### NFR-RELIABILITY-001 — Durability và atomicity

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-RELIABILITY-001 / Durability và atomicity |
| Description | Durability và atomicity; trách nhiệm Data Repository, dữ liệu Session; Solve; Settings. |
| Priority | P0 |
| Preconditions | Transaction multi-store và quota fault |
| Trigger | Commit/abort/reopen |
| Main Flow | Chỉ publish saved sau commit; abort rollback; backup recovery sẵn |
| Alternative Flow | persistent storage request nếu hỗ trợ nhưng không bảo đảm |
| Exception Flow | Không reset database tự động |
| Postconditions | Không partial imports/migrations |
| Acceptance Criteria | Given fail record thứ3 của import, Then DB trước/sau bằng nhau; Given committed solves, Then reopen giữ bản ghi trừ khi user/browser xóa site data. |
| Dependencies | BR-018, BR-019, BR-025; US-08; PG-02; M07 |

### NFR-RELIABILITY-002 — Clock correctness

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-RELIABILITY-002 / Clock correctness |
| Description | Clock correctness; trách nhiệm Timer Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Inject clock deterministic không DOM |
| Trigger | Chạy các schedule rAF khác nhau |
| Main Flow | Subtract cùng origin và floor1ms độc lập render |
| Alternative Flow | OS clock wall thay đổi không ảnh hưởng timer |
| Exception Flow | Invalid/nonmonotonic clock bị reject, không lưu âm |
| Postconditions | Sai số logic≤1ms do floor, không hứa sai số thiết bị |
| Acceptance Criteria | Given endpoints1000.2/22345.9, Then21345ms với rAF0/60/120Hz; hardware/queue không được kết luận từ unit test. |
| Dependencies | BR-004; US-13; PG-01; M03 |

### NFR-RELIABILITY-003 — Module boundaries và testability

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-RELIABILITY-003 / Module boundaries và testability |
| Description | Module boundaries và testability; trách nhiệm Timer Engine; Statistics Engine, dữ liệu Solve. |
| Priority | P0 |
| Preconditions | Thiết kế engine và build test |
| Trigger | Import engine trong runtime không DOM |
| Main Flow | Pure input→state/result; clock inject, UI side effects ở adapters |
| Alternative Flow | Worker optimization sau evidence |
| Exception Flow | Không import Svelte/window/IndexedDB trong pure cores |
| Postconditions | Unit có thể chạy headless thuần |
| Acceptance Criteria | Given timer/statistics imported trong Node test environment không DOM, Then API deterministic và không side effect global. |
| Dependencies | BR-026; US-13; PG-05; M03, M10 |

### NFR-COMPATIBILITY-001 — Browser matrix

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-COMPATIBILITY-001 / Browser matrix |
| Description | Browser matrix; trách nhiệm UI; Input Adapter; Data Repository, dữ liệu Settings. |
| Priority | P0 |
| Preconditions | Production preview và matrix Test Plan |
| Trigger | Core flows trên engine và máy thật |
| Main Flow | Kiểm Chromium/Firefox/WebKit desktop, Android Chrome/iOS Safari thật; ghi exact version |
| Alternative Flow | Feature detect install/clipboard/audio |
| Exception Flow | Storage không dùng được báo unsupported, không mất nhãn dữ liệu |
| Postconditions | Support công bố theo kết quả, không tuyên bố browser chưa test |
| Acceptance Criteria | Given matrix xác định lúc release, Then mọi P0 flow chạy hoặc limitation documented; Playwright WebKit không thay iOS thật. |
| Dependencies | BR-003, BR-025; US-02; PG-04; M14 |

### NFR-COMPATIBILITY-002 — Offline asset compatibility

| Trường | Đặc tả |
|---|---|
| Requirement ID / Name | NFR-COMPATIBILITY-002 / Offline asset compatibility |
| Description | Offline asset compatibility; trách nhiệm PWA/SW; Cube Engine, dữ liệu Settings. |
| Priority | P0 |
| Preconditions | App trên HTTPS preview, SW controlled |
| Trigger | Offline, upgrade và cache kiểm tra |
| Main Flow | Self-host mọi module/font; CSP worker tương thích build; cache versioned |
| Alternative Flow | Browser không install vẫn offline web sau cache nếu hỗ trợ SW |
| Exception Flow | Cache incomplete không gắn badge ready |
| Postconditions | Không lẫn worker/chunk khác phiên bản |
| Acceptance Criteria | Given browser có cache shell nhưng thiếu worker, Then không báo offline-ready; sau cache đủ offline generates333 và preview 2D được. |
| Dependencies | BR-021, BR-022; US-11; PG-04; M15 |

## 5. Business Rules — nguồn chuẩn tính toán và biên hành vi

Đối với mỗi BR bên dưới, Priority lấy từ nhãn P0/P1; Preconditions là subsystem trong scope tương ứng đang được gọi với dữ liệu đã validate; Trigger là thao tác hoặc phép tính được nêu; Main Flow và Acceptance Criteria là quy tắc xác định trong cột Rule; Alternative Flow áp dụng nhánh được nêu; Exception Flow là reject/giữ nguyên dữ liệu nếu vi phạm invariant, không tự sửa dữ liệu raw; Postconditions là invariant còn đúng. Dependencies là FR/NFR tham chiếu BR đó trong các mục 3–4 và RTM. Đây là contract dùng chung, không phải flow UI bổ sung.

### BR-001 — Trạng thái và khóa lượt

**Nguồn/Priority:** REQ/P0. **Rule / Acceptance Criteria:** Khi bật inspection, down đầu từ Idle hoặc Stopped đã lưu → Inspecting ngay; phải nhả trước khi giữ lần tiếp theo. Khi tắt, down đầu → Holding → Ready, nhả → Running. Khi đang Inspecting, down → Holding(returnTo=Inspecting), đủ giữ → Ready, nhả → Running. Nhả sớm quay về returnTo; đồng hồ inspection không reset. Running chỉ stop bởi down hợp lệ. Stopped → Saving → Idle khi commit; lỗi → Error → Saving khi retry cùng solveId. Error không mở lượt mới khi chưa cứu/discard bản nháp.

### BR-002 — Hold duration

**Nguồn/Priority:** PROP/P0. **Rule / Acceptance Criteria:** Mặc định 300 ms; cho chọn 0…1000 ms, bước 50 ms. Giữ lâu không tự bắt đầu; chỉ nhả mới bắt đầu. Mốc đủ giữ tính bằng clock hiện tại khi xét release, không phụ thuộc callback đánh dấu Ready đã được render. 0 ms vẫn cần down rồi up riêng.

### BR-003 — Quyền sở hữu input

**Nguồn/Priority:** PROP/P0. **Rule / Acceptance Criteria:** Một primary pointerId hoặc Space sở hữu chu kỳ down/up; secondary/mixed input bị bỏ qua tới khi owner nhả/hủy. Keyboard repeat bị bỏ qua; không lấy event trong input/textarea/select/contenteditable, dialog/menu hay control UI. Running: chỉ down Space không repeat hoặc primary pointer trong vùng timer dừng; up dùng để dừng không rearm. Mọi input phải được nhả trước lượt tiếp theo.

### BR-004 — Clock và time origin

**Nguồn/Priority:** REQ+PROP/P0. **Rule / Acceptance Criteria:** Chọn clock mode trước khi arm: EVENT nếu browser đã xác minh Event.timeStamp cùng origin với performance.now(), hữu hạn/monotonic; nếu không DISPATCH dùng performance.now() ngay đầu handler cho cả start/stop. Không trộn hai mode giữa lượt. Nếu EVENT xuất hiện timestamp không hợp lệ sau start: bỏ số đo nghi ngờ, đánh dấu clock-invalid, yêu cầu discard, không âm thầm đổi mode. durationMs=stop-start, miền 0…86.400.000 ms. rAF chỉ render; Date.now chỉ calendar.

### BR-005 — Inspection threshold

**Nguồn/Priority:** WCA+PROP/P0. **Rule / Acceptance Criteria:** Tại release bắt đầu Running: inspectionMs=floor(start-inspectionStart) với cùng clock; <15000 NONE; 15000…16999 PLUS2; >=17000 DNF. DNF vẫn cho hoàn tất lượt luyện tập, không tự stop lúc 17 giây. Quy tắc đã đối chiếu A3a1/A4d1/A4d2 bản WCA 2026-04-01; cơ chế keyboard/touch là riêng app.

### BR-006 — Cảnh báo inspection

**Nguồn/Priority:** WCA+PROP/P0. **Rule / Acceptance Criteria:** Cảnh báo 8 s và 12 s, mỗi mốc tối đa một lần; kèm chữ/visual, âm thanh nếu người dùng bật và browser cho phép. Nếu callback muộn qua cả hai mốc chỉ phát mốc gần nhất, đánh dấu mốc cũ đã đi qua; không phát bù sau khi bắt đầu Running. Penalty tính từ clock, không từ số lần cảnh báo.

### BR-007 — Penalty

**Nguồn/Priority:** REQ+PROP/P0. **Rule / Acceptance Criteria:** durationMs bất biến khi chỉnh phạt. penalty ∈ NONE, PLUS2, DNF; PLUS2 cộng đúng 2000 ms, DNF là tagged result không phải 0/null/Infinity trong JSON. MVP chỉ một +2 tổng, không mô phỏng cộng nhiều phạt thi đấu. Người dùng có thể ghi đè penalty inspection có xác nhận; giữ inspectionMs và reason để biết sai khác.

### BR-008 — Precision và display

**Nguồn/Priority:** PROP/P0. **Rule / Acceptance Criteria:** Lưu durationMs nguyên ms, không làm tròn theo hiển thị. Điểm hữu hạn Single scoreCs=floor(durationMs/10)+(penalty=PLUS2?200:0). Display Single 2 số lấy scoreCs; tùy chọn 3 số chỉ đổi hiển thị raw+penalty, không đổi thống kê/PB. Mean/average dùng các scoreCs, làm tròn half-up centisecond một lần sau tổng/chia. ≥60 s dùng m:ss.xx; ≥1 h dùng h:mm:ss.xx; tối đa 24 h. Đây là profile luyện tập centisecond cho cả lượt ≥10 phút, không áp dụng đầy đủ WCA 9f2.

### BR-009 — Single và thiếu dữ liệu

**Nguồn/Priority:** REQ/P0. **Rule / Acceptance Criteria:** Single là kết quả lượt mới nhất chưa xóa trong session. Không có lượt: “—”, khác DNF. Cửa sổ thiếu n lượt cũng “—”, không tính trung bình phần có sẵn.

### BR-010 — Mo3

**Nguồn/Priority:** WCA+PROP/P0. **Rule / Acceptance Criteria:** Ba lượt liên tiếp chưa xóa theo thứ tự session; không cắt biên. Có ít nhất một DNF → DNF. Nếu hữu hạn: mean trên scoreCs và half-up; cấu trúc giống WCA 9f10/9f11, cửa sổ trượt là quy ước luyện tập.

### BR-011 — Trimmed averages

**Nguồn/Priority:** WCA+TRAINING/P0. **Rule / Acceptance Criteria:** Ao5 n=5 k=1; Ao12 n=12 k=1; Ao100 n=100 k=5. Sắp xếp bản sao của cửa sổ theo result (DNF sau mọi hữu hạn), bỏ đúng k mỗi đầu, chia n-2k. DNF còn lại → DNF; số DNF >k → DNF. Ao5 tương ứng cấu trúc WCA 9f8/9f9; Ao12/Ao100 là quy ước luyện tập, không gán là định dạng WCA.

### BR-012 — Ties và thứ tự

**Nguồn/Priority:** PROP/P0. **Rule / Acceptance Criteria:** Lịch sử tính theo (solvedAt,id) tăng dần, không theo updatedAt hoặc thứ tự DOM. Khi xếp hạng trong cửa sổ, ties theo (solvedAt,id), chỉ cắt đúng k phần tử. PB so điểm sau quantization/rounding theo BR-008; bằng PB là tied PB, không phát New PB; chọn cửa sổ sớm nhất nếu nhiều cửa sổ có cùng điểm.

### BR-013 — PB scope

**Nguồn/Priority:** PROP/P0. **Rule / Acceptance Criteria:** PB theo sessionId+puzzleType cho Single/Mo3/Ao5/Ao12/Ao100, min của mọi cửa sổ đầy đủ chưa xóa. DNF không tạo PB hữu hạn, chưa có hữu hạn → “—”. Có thể giảm hoặc mất PB khi sửa/xóa/import; không lưu PB là nguồn dữ liệu gốc.

### BR-014 — Recalculation

**Nguồn/Priority:** REQ+PROP/P0. **Rule / Acceptance Criteria:** Sau commit thêm/sửa/xóa/undo/import tăng revision session và tính lại current/PB từ snapshot cùng revision. Kết quả async revision cũ bị bỏ. Baseline là full recompute; incremental chỉ được dùng sau khi khớp baseline, không yêu cầu tối ưu sớm.

### BR-015 — Delete và Undo

**Nguồn/Priority:** PROP/P0. **Rule / Acceptance Criteria:** Xóa một solve = soft-delete deletedAt và updatedAt trong transaction, ẩn khỏi stats. Một Undo token mới nhất theo tab, sống 10 giây monotonic sau commit; delete mới thay token cũ có thông báo. Undo xóa deletedAt trên đúng solveId nếu revision chưa đổi và session còn hợp lệ. Hết hạn/reload mất token nhưng tombstone vẫn lưu, backup chứa tombstone. Không purge trong MVP.

### BR-016 — Session isolation

**Nguồn/Priority:** REQ+PROP/P0. **Rule / Acceptance Criteria:** Session chỉ puzzle 333; tên trim 1…80 ký tự, trùng tên được phép vì ID khác. Có ít nhất một session mặc định “Luyện tập 3×3”. Chỉ chuyển khi Idle và không còn input đang giữ; khóa sessionId/scramble/settings khi arm. Không xóa session trong MVP, tránh cascade chưa có yêu cầu.

### BR-017 — Import conflicts

**Nguồn/Priority:** TASK 05C/P0. **Rule / Acceptance Criteria:** Mặc định merge. Chỉ thay toàn bộ khi backup đầy đủ, hợp lệ, đã nêu số bản ghi bị thay thế, cho tải bản hiện tại và có xác nhận riêng. ID+toàn bộ giá trị trùng → skip; ID trùng nội dung khác (kể cả tombstone) → preview conflict, chọn keep-local mặc định hoặc clone toàn bộ backup sang session/solve UUID mới có remap FK. Chưa chọn resolve thì không ghi. Không tự last-write-wins theo updatedAt.

### BR-018 — Import atomicity

**Nguồn/Priority:** REQ+PROP/P0. **Rule / Acceptance Criteria:** UTF-8 JSON format cubision-backup, schemaVersion=1; validate mọi kiểu/range/enum/ID trùng trong file/FK/count trước preview và trước commit. File <=128 MiB, <=100000 solves, <=1000 sessions; giới hạn áp dụng khi nhập/xuất JSON. Chuẩn bị trước transaction; ghi sessions,solves,settings theo lựa chọn trong một transaction, không cần store audit. Một lỗi rollback tất cả; không đổi active session/settings nếu người dùng chưa chọn.

### BR-019 — Save và recovery

**Nguồn/Priority:** REQ+PROP/P0. **Rule / Acceptance Criteria:** Freeze draft+UUID trước persistence. Commit mới báo saved/cập nhật stats/đổi scramble. Retry kiểm tra cùng ID và nội dung để idempotent, không ghi đè bản khác. Save lỗi giữ draft trong RAM; recovery JSON gồm session và solve đủ trường, cùng ID. Download không chứng minh file đã được lưu bền: giữ draft đến khi retry commit hoặc discard có xác nhận. RAM có thể mất nếu tab bị kill; không hứa cứu lượt chưa commit.

### BR-020 — Refresh và interruptions

**Nguồn/Priority:** PROP/P0. **Rule / Acceptance Criteria:** Reload không khôi phục clock đang chạy. Holding/Ready mất focus/pointercancel → về returnTo; nếu returnTo Inspecting thì inspection tiếp tục và interrupted=true. Inspecting/Running mất focus/visibility → tiếp tục clock khi process còn sống, flag interrupted; stop rồi chọn lưu kèm cờ hoặc discard, chưa chọn không auto-save. EVENT clock lỗi/sleep duration đáng ngờ hiển thị cảnh báo, không tự gán penalty. beforeunload là best effort, không đảm bảo trên mobile.

### BR-021 — Offline và updates

**Nguồn/Priority:** REQ+PROP/P0. **Rule / Acceptance Criteria:** Offline sau khi shell, font, worker và puzzle assets cùng phiên bản đã cache; không phụ thuộc CDN runtime. SW waiting chỉ được activate sau người dùng chọn update ở Idle, không có draft/import/export đang chạy và mọi tab báo safe. Tab cũ có phiên hoạt động trì hoãn cập nhật; không ép skipWaiting/claim gây reload giữa lượt.

### BR-022 — Scramble lifecycle

**Nguồn/Priority:** REQ+PROP/P0. **Rule / Acceptance Criteria:** Một current và tối đa một next; lưu chuỗi canonical, puzzle 333, generator version và orientation U trắng/F xanh lá. Preview và solve dùng cùng chuỗi/current ID. Sau arm không đổi scramble. Request cũ bị bỏ theo token session/request; không bảo đảm chuỗi ngẫu nhiên không bao giờ trùng. Lỗi generate khóa start, retry; lỗi preview giữ text nhưng báo lỗi và chưa tuyên bố preview sẵn sàng.

### BR-023 — Settings

**Nguồn/Priority:** PROP/P1. **Rule / Acceptance Criteria:** Timer hold=300, inspection=false, sound=false, displayDecimals=2, theme=system, focusMode=false, locale=vi. Persist theo settings singleton; validate range/enum. Áp dụng timer settings ở lượt tiếp theo, không đổi snapshot đang active. Focus Mode do người dùng bật hoặc vùng phụ ẩn tạm khi Running; không đổi saved setting âm thầm.

### BR-024 — Accessibility và actions

**Nguồn/Priority:** REQ+PROP/P0. **Rule / Acceptance Criteria:** Vùng timer có role/button/name/hướng dẫn riêng; global Space không hoạt động trong form/dialog. Timer không live-announce từng frame; announce Ready/Inspection/Stopped/Error. Không chỉ màu; focus visible, focus trap dialog, reduced-motion; pointer target tối thiểu 44×44 CSS px. Phím tắt không xung đột nhập liệu.

### BR-025 — Data integrity và concurrency

**Nguồn/Priority:** PROP/P0. **Rule / Acceptance Criteria:** UUIDv4 cho PK; timestamp UTC ISO-8601 chuẩn ms, calendar không dùng đo duration. FK do app kiểm tra transaction. Mỗi tab chỉ một attempt; nhiều tab được ghi solve riêng nhưng mutation/import có optimistic revision/updatedAt guard. Thay đổi tab khác phát invalidate và đọc lại; Undo stale từ chối rõ ràng. Quota/blocked/private storage không tự xóa dữ liệu hoặc downgrade sang lưu RAM không nhãn.

### BR-026 — Scope và security

**Nguồn/Priority:** REQ/P0. **Rule / Acceptance Criteria:** MVP static app, không API backend/login/camera/AI, không gửi solve/backup ra mạng. Chỉ render import dưới dạng text; allowlist fields, không merge object tùy ý, không thực thi scramble/JSON như code. Không thêm tables Future vào schema MVP; engine thuần không import Svelte/DOM/storage.

### Ví dụ tính toán chuẩn

- Ao5 [12.35,13.21,11.82,14.56,12.74] s: bỏ11.82/14.56, tổng còn3830 cs, chia3=1276.666…cs, half-up→1277cs=12.77 s.
- Ao5 [10,11,12,13,DNF]: bỏ10/DNF, mean=12.00. [10,11,12,DNF,DNF] → DNF.
- Ao12 gồm12 lượt đều10.00: cắt đúng1 mỗi đầu,10 lượt còn lại vẫn10.00, không lọc toàn bộ ties.
- Ao100 gồm95 lượt10.00 và5DNF: cắt5 thấp và5DNF,90 lượt10.00→10.00;6DNF thì còn1DNF→DNF.
- Raw12349ms NONE → score1234cs=12.34; PLUS2→1434cs=14.34. Display3 là12.349/14.349 nhưng PB vẫn so score centisecond. Mo3 trên điểm [1000,1001,1001]cs→1001cs=10.01, không round từng mean trung gian.
- Calendar solvedAt thay đổi do chỉnh đồng hồ hệ điều hành không đổi duration. Hai solve cùng solvedAt dùng UUID string so lexicographic ASCII làm tie-break; không dùng updatedAt.

## 6. Use Cases

Priority của UC là P0 cho flow lõi; các tùy chọn theme/hold ở UC-008 giữ P1 như FR tương ứng. Actor chính: người chơi; actor phụ: browser/storage. Acceptance Criteria của UC là hợp của các FR được dẫn và hậu điều kiện dưới đây.

### UC-001 — Tập một lượt keyboard hoặc touch

| Trường | Nội dung |
|---|---|
| ID / Name / Description | UC-001 / Tập một lượt keyboard hoặc touch; hành trình của người chơi |
| Priority | P0; riêng nhánh settings P1 |
| Preconditions | Idle, session và scramble ready |
| Trigger | Giữ/thả rồi nhấn dừng |
| Main Flow | Hold đủ → start → stop → Saving → commit → Idle/next |
| Alternative Flow | Inspection bật đi UC-002; thả sớm hủy chuẩn bị |
| Exception Flow | Lỗi save giữ draft theo UC-006 |
| Postconditions / Acceptance Criteria | Một solve committed hoặc draft chưa lưu được gắn nhãn; AC chi tiết tại FR-TIMER-001, FR-TIMER-002, FR-INPUT-001, FR-INPUT-002, FR-SOLVE-001 |
| Dependencies | US-01, US-02; FR-TIMER-001, FR-TIMER-002, FR-INPUT-001, FR-INPUT-002, FR-SOLVE-001 |

### UC-002 — Tập có Inspection

| Trường | Nội dung |
|---|---|
| ID / Name / Description | UC-002 / Tập có Inspection; hành trình của người chơi |
| Priority | P0; riêng nhánh settings P1 |
| Preconditions | inspection=true |
| Trigger | Nhấn Space, nhấn chuột chính hoặc chạm đồng hồ một lần |
| Main Flow | Inspecting → cảnh báo8/12 → hold tiếp → release → Running với penalty → UC-001 stop |
| Alternative Flow | Bỏ inspection trước lượt bằng settings, không đổi giữa lượt |
| Exception Flow | Blur đánh dấu interrupted; vượt17 vẫn luyện với DNF |
| Postconditions / Acceptance Criteria | inspectionMs và penalty chốt từ clock; AC chi tiết tại FR-INSPECTION-001, FR-INSPECTION-002 |
| Dependencies | US-03; FR-INSPECTION-001, FR-INSPECTION-002 |

### UC-003 — Sửa, xóa và Undo

| Trường | Nội dung |
|---|---|
| ID / Name / Description | UC-003 / Sửa, xóa và Undo; hành trình của người chơi |
| Priority | P0; riêng nhánh settings P1 |
| Preconditions | Có active solve, Idle |
| Trigger | Mở details |
| Main Flow | Sửa penalty hoặc delete confirm → commit → recalc → Undo tùy chọn |
| Alternative Flow | Cancel không thay dữ liệu |
| Exception Flow | Stale revision/Undo expired báo lỗi |
| Postconditions / Acceptance Criteria | Dữ liệu raw không đổi, stats/PB theo snapshot mới; AC chi tiết tại FR-SOLVE-002, FR-SOLVE-003, FR-SOLVE-004, FR-PB-001 |
| Dependencies | US-05; FR-SOLVE-002, FR-SOLVE-003, FR-SOLVE-004, FR-PB-001 |

### UC-004 — Quản lý session

| Trường | Nội dung |
|---|---|
| ID / Name / Description | UC-004 / Quản lý session; hành trình của người chơi |
| Priority | P0; riêng nhánh settings P1 |
| Preconditions | Idle |
| Trigger | Create/rename/select |
| Main Flow | Validate → commit → select → load history/stats riêng |
| Alternative Flow | Trùng name cho phép |
| Exception Flow | Running không chuyển, storage fail rollback |
| Postconditions / Acceptance Criteria | Không lẫn lịch sử; AC chi tiết tại FR-SESSION-001, FR-SESSION-002 |
| Dependencies | US-06; FR-SESSION-001, FR-SESSION-002 |

### UC-005 — Sao lưu và phục hồi

| Trường | Nội dung |
|---|---|
| ID / Name / Description | UC-005 / Sao lưu và phục hồi; hành trình của người chơi |
| Priority | P0; riêng nhánh settings P1 |
| Preconditions | Storage đọc được; Idle không draft |
| Trigger | Export hoặc chọn file Import |
| Main Flow | Export snapshot; ở nơi nhập validate → preview → resolve → confirm → atomic merge |
| Alternative Flow | Keep-local mặc định; clone remap theo lựa chọn |
| Exception Flow | Invalid/oversize/abort/stale preview không thay DB |
| Postconditions / Acceptance Criteria | File round-trip hoặc merge summary có kiểm chứng; AC chi tiết tại FR-EXPORT-001, FR-IMPORT-001, FR-IMPORT-002 |
| Dependencies | US-09; FR-EXPORT-001, FR-IMPORT-001, FR-IMPORT-002 |

### UC-006 — Cứu lỗi lưu

| Trường | Nội dung |
|---|---|
| ID / Name / Description | UC-006 / Cứu lỗi lưu; hành trình của người chơi |
| Priority | P0; riêng nhánh settings P1 |
| Preconditions | Có pending draft Error |
| Trigger | Retry hoặc tải Recovery |
| Main Flow | Giữ cùng UUID → thử commit; nếu cần export recovery chứa session+solve |
| Alternative Flow | Discard có confirm không xóa solve đã commit |
| Exception Flow | Reload/kill trước cứu có thể mất RAM, không khẳng định khôi phục |
| Postconditions / Acceptance Criteria | Một solve lưu thành công hoặc recovery file, không trùng; AC chi tiết tại FR-STORAGE-002, FR-TIMER-002 |
| Dependencies | US-08; FR-STORAGE-002, FR-TIMER-002 |

### UC-007 — Luyện offline và cập nhật

| Trường | Nội dung |
|---|---|
| ID / Name / Description | UC-007 / Luyện offline và cập nhật; hành trình của người chơi |
| Priority | P0; riêng nhánh settings P1 |
| Preconditions | Assets đầy đủ đã cache |
| Trigger | Offline reload; update prompt |
| Main Flow | Chạy offline core; update waiting tới mọi tab safe và user confirm |
| Alternative Flow | Browser không install dùng web |
| Exception Flow | Cache thiếu cần online setup; không reload active solve |
| Postconditions / Acceptance Criteria | Offline data đúng, update không cắt lượt; AC chi tiết tại FR-PWA-001, FR-PWA-002 |
| Dependencies | US-11; FR-PWA-001, FR-PWA-002 |

### UC-008 — Đọc thống kê và cá nhân hóa

| Trường | Nội dung |
|---|---|
| ID / Name / Description | UC-008 / Đọc thống kê và cá nhân hóa; hành trình của người chơi |
| Priority | P0; riêng nhánh settings P1 |
| Preconditions | Có session, có thể chưa đủ solves |
| Trigger | Mở Statistics/Settings bằng navigation |
| Main Flow | Xem metric và cửa sổ; chỉnh settings validated; quay Timer |
| Alternative Flow | Không đủ → “—”; DNF riêng; theme system |
| Exception Flow | Storage error giữ setting cũ rõ ràng |
| Postconditions / Acceptance Criteria | Metric giải thích được, settings áp dụng lượt sau; AC chi tiết tại FR-STAT-001, FR-STAT-002, FR-PB-001, FR-SETTINGS-001, FR-SETTINGS-002 |
| Dependencies | US-07, US-10, US-12; FR-STAT-001, FR-STAT-002, FR-PB-001, FR-SETTINGS-001, FR-SETTINGS-002 |

## 7. Phạm vi WCA và các sai khác có chủ ý

Nguồn truy cập **2026-12-22**:

- [WCA Regulations bản được site công bố](https://www.worldcubeassociation.org/regulations/guidelines/), Version April 1, 2026, official 415be08.
- [Nguồn cố định official-2026-04-01](https://github.com/thewca/wca-regulations/blob/official-2026-04-01/wca-regulations.md). Nhánh master đã ghi January 2, 2027 tại thời điểm đọc nên không dùng làm chuẩn hiện hành; release tag cần đọc lại trước triển khai.

Đã đối chiếu: A3a1 strictly less than15s; A3b3/A3b4 cảnh báo8/12; A4d1+ và A4d2+ làm rõ đúng15/17 bị phạt; 9f8/9f9 Ao5 trim và DNF; 9f10/9f11 mean3; 9f1 single dưới10 phút truncate centisecond và average round nearest. 9f2 quy định lượt từ10 phút ghi giây; MVP dùng profile luyện tập centisecond mọi lượt (BR-008), do đó không tuyên bố kết quả tương đương đầy đủ WCA. WCA dùng thiết bị/quy trình thi đấu và phạt tích lũy; web input, một penalty enum, sliding averages, Ao12/Ao100, hold300, interrupted review, Undo10s là quy tắc riêng app.

## 8. Quyết định mở

[OQ-003…OQ-009 và OQ-016](../management/OPEN_QUESTIONS.md) chứa hold/precision/rounding/stop/interruption/Undo/PB/clock. Mọi bản đặc tả đang dùng một phương án đề xuất duy nhất; khi người dùng chốt khác phải cập nhật SRS, diagram, data nếu cần, fixtures và RTM trong cùng thay đổi. Targets không phải hard guarantee thiết bị. Các test chưa chạy, xem [Test Plan](../testing/TEST_PLAN.md).


## 9. Guard cho export và cách nghiệm thu round-trip

FR-EXPORT-001 dùng cùng giới hạn 128 MiB/100000 solves như BR-018; kiểm trước download, báo chưa tạo được backup nếu vượt, không tạo file ngoài khả năng import rồi báo thành công. Không xóa bớt dữ liệu. Hỗ trợ backup lớn hơn là phần cần chốt ở OQ-017 trước M13. Round-trip kiểm các entity theo IDs trong payload và stats của session được nhập; một default session local có sẵn được giữ theo merge, không phải lỗi hoặc lý do để tự xóa.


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

**FR-BG-001.** Cài đặt → Hiển thị → Hình nền chấp nhận JPEG/PNG/WebP/AVIF tĩnh (10 MB, 8,3 MP) và MP4 H.264/WebM VP8 hoặc VP9 (50 MB, tối đa 3840 × 2160 ngang hoặc 2160 × 3840 dọc, 60 giây). Kiểm tra container/codec, metadata và frame giải mã; tối đa 10 mục và 200 MB gồm thumbnail. Dữ liệu chỉ lưu cục bộ.

**FR-BG-002.** Thư viện cho phép chọn, xóa, đặt lại mặc định; live preview chỉnh sáng, mờ, phủ tối, bão hòa, fit, vị trí và tốc độ video. Video luôn im lặng và tiếp tục phát ở mọi tab (Timer, History, Statistics, Battle) và trong inspection; dừng khi tab trình duyệt bị ẩn, mặc định dừng và giảm sáng khi giải. Reduced motion hoặc lỗi phát dùng thumbnail tĩnh. Không đổi endpoint timer.

## Dual Cube

FR-DUAL-001: `/dev/dual-cube` cho phép hai GAN khác BluetoothDevice.id cùng hoạt động. Chọn trùng, hủy, lỗi, mất kết nối hoặc kết nối lại một bên không làm thay đổi bên kia. Nhận đủ MOVE theo thứ tự adapter, không throttle; hiển thị pin, định danh rút gọn, thời điểm nhận, mô hình và lịch sử riêng. Clear chỉ xóa lịch sử; Resync yêu cầu facelets và pin, không ghi trạng thái solved. Rời trang ngắt cả hai; không tạo lượt hay trận đấu.

## Local Battle 1v1 — Giai đoạn 2

FR-BATTLE-001: mở `/battle` trực tiếp hoặc từ điều hướng khi không có lượt đang hoạt động. Hai bên dùng cùng scramble 333, BLE và số bước độc lập. Sửa tên, đổi vị trí, chọn Best of 3/5/7, First to N nguyên dương, Endless và tùy chọn Inspection 15s. Reset về ván 1, 0–0, xóa bước và lịch sử trận, xáo mới, giữ kết nối/tên/thể thức. Không xác minh scramble, chạy timer/inspection, tính TPS, điểm hoặc người thắng.

## Local Battle 1v1 — Giai đoạn 3

BATTLE-03: Xác nhận READY bằng 54 facelets đúng đích, chấp nhận chuỗi tương đương. Hủy ngay khi lệch đích, mất kết nối hoặc đang đồng bộ. Xáo mới bỏ tiến độ cũ và đối chiếu lại trạng thái vật lý từng bên, không ngắt BLE. Không chạy inspection, timer, tính điểm hay ghi solve.

## Local Battle 1v1 — Giai đoạn 4

BATTLE-04: Inspection chung cảnh báo 8/12s. Classic +2 từ 15s, DNF từ 17s nếu chưa bắt đầu. Race GO sau 3s kể từ hết inspection hoặc cả hai READY nếu tắt; trước GO là DNF, không phạt inspection. Solved, DNF thủ công hoặc mất kết nối kết thúc riêng từng bên.

BATTLE-04 (cập nhật): Classic tính Inspection riêng từ readyMs của mỗi người. Người chơi có thể giải xong trước khi đối thủ kết nối; giữ kết quả và scramble của ván cho đến khi cả hai giải xong hoặc DNF mới cho chuyển ván. Race vẫn chờ cả hai READY để xuất phát chung.

## Local Battle 1v1 — Giai đoạn 5

BATTLE-05: So sánh centisecond hiển thị sau +2. DNF thua kết quả hợp lệ; hai DNF hoặc bằng điểm thời gian là hòa. Thắng +1; mục tiêu 2/3/4 cho Bo3/5/7, N cho First to N, Endless không giới hạn. Thống kê Best, Mean, Moves, TPS chỉ dùng kết quả hợp lệ; tỷ lệ thắng tính trên mọi ván.

BATTLE-05: Sau khi cả hai kết thúc (kể cả DNF), giữ kết quả 2 giây rồi tự chuyển ván, giữ BLE và tỷ số. Nếu đã thắng trận, chỉ mở tổng kết. Reset hoặc rời trang hủy chuyển ván.

## Hybrid Battle

BATTLE-06: Classic độc lập, nhấn bắt đầu inspection nếu bật, giữ 300 ms và thả để chạy. Race giữ và thả để READY, chạy chung khi GO. Nhấn dừng. A/L tùy chỉnh, không trùng nhau hoặc phím tắt; bỏ repeat và nhập liệu. Khóa phương thức trong ván.

BATTLE-06: Trong Cài đặt trận đấu, SPACE có thể gán cho một người, không trùng với đối thủ. Giữ 300 ms như A/L; không đổi Timer thường.

## Battle — Bố cục điện thoại xoay ngang

BATTLE-07: Khi xoay ngang trên màn hình thấp (landscape, cao ≤ 520px), mỗi nửa chia 2 cột: khối 3D cao hết vùng ở mép ngoài, tên/phương thức/kết nối/scramble/trạng thái/đồng hồ/Moves-TPS ở cột trong. Bên phải được lật đối xứng theo vị trí hiển thị, kể cả sau Đổi vị trí. Trạng thái chung (Both Ready, đếm ngược, kết quả) nổi trên vùng thi đấu, không đẩy bố cục. Vùng thi đấu vừa viewport, không cần cuộn; Lịch sử trận nằm dưới. Chỉ đổi CSS, không đổi luật, timer, BLE hay dữ liệu.

## Battle — Chạm cảm ứng cho chế độ Bàn phím

BATTLE-08: Người chơi chọn "Bàn phím / Chạm" có thể dùng phím đã gán hoặc chạm vào nửa màn hình của mình với cùng luật: nhấn bắt đầu inspection nếu bật (Classic), giữ 300 ms rồi thả để chạy (Race: để READY), nhấn để dừng. Mỗi bên chỉ nhận một pointer tại một thời điểm, nên hai người có thể giữ cùng lúc; ngón thêm trên cùng bên bị bỏ qua. Thời điểm lấy bằng performance.now() ngay đầu handler. Chạm vào nút/select/input không kích hoạt; pointercancel, mất focus hoặc mở dialog hủy giữ. Ở chế độ này nửa màn hình chặn cuộn, chọn chữ, menu nhấn giữ và kéo xoay khối 3D. Smart Cube và Timer thường không đổi.

## Battle — Bluetooth Timer (2027-01-02)

BATTLE-09: Mỗi bên chọn được phương thức thứ ba "Bluetooth Timer" (QiYi/GAN, cùng adapter với tab Timer), kết hợp tùy ý với Smart Cube hoặc Bàn phím/Chạm; hai bên có thể dùng hai timer khác nhau, chọn trùng thiết bị bị từ chối mà không ảnh hưởng bên đang dùng.

- Classic: nếu bật inspection, chạm 2 tay lần đầu bắt đầu inspection riêng của bên đó; nhấc tay khi đèn xanh để chạy, +2/DNF theo BATTLE-04. Kết quả là thời gian phần cứng nguyên vẹn; gói dừng không có thời gian hợp lệ thì dùng thời điểm nhận gói.
- Race: chạm 2 tay để xác nhận đã xáo; tính giờ từ GO nên gồm cả phản xạ (thời điểm dừng = lúc nhận gói chạy + thời gian phần cứng). Nhấc tay trong 3 giây đếm ngược là xuất phát sớm (DNF); trong inspection của Race thì bỏ qua. Nhấc tay khi ván chưa bắt đầu sẽ hủy xác nhận.
- Gói dừng lặp hoặc đến trễ từ ván trước bị bỏ qua. Reset timer giữa lượt rồi chạy lại vẫn tính từ lần bắt đầu đầu tiên. Mất kết nối khi đang inspection hoặc đang giải là DNF như Smart Cube.
- Moves/TPS để trống và không vào trung bình. Không ghi lượt Timer.

## Battle — Viền sáng scramble và inspection (2027-01-02)

BATTLE-10: Khung scramble từng bên dùng cùng hiệu ứng với tab Timer. Smart Cube: viền sáng chạy quanh khung theo tiến độ xáo (luôn theo màu người chơi để phân biệt hai bên; vàng khi nửa bước, đỏ khi sai, xanh khi READY), thay thanh tiến độ ở đáy. Inspection Classic, mọi phương thức: khung đổi thành số đếm ngược lớn, viền rút dần trong 15s, vàng từ 8s, đỏ từ 12s và khi +2. Race giữ đếm ngược chung ở giữa. Không đổi luật, clock hoặc dữ liệu; Reduced motion tắt chuyển tiếp.

## Cat Pet

**FR-CAT-005.** Cài đặt → Mèo cưng ghi nguồn và liên kết MIT của Cat Desktop Pet. Cài đặt → Giới thiệu → Giấy phép bên thứ ba hiển thị credit Việt/Anh, liên kết kho nguồn, giấy phép công bố và toàn văn MIT nguyên bản, đọc được ngoại tuyến sau khi PWA sẵn sàng. Không thay đổi phạm vi giấy phép Cubision hoặc xác nhận quyền từ Bitan.

**FR-CAT-001.** Cài đặt → Mèo cưng bật mèo procedural 3D của Cat Cursor Pet (engine vendor từ CatCursor, không vẽ lại, không sprite/GIF/iframe). Mặc định **tắt**. Engine chỉ tải khi bật, hỗ trợ chuột, bút và cảm ứng trên cùng thiết bị.

**FR-CAT-002.** Canvas overlay `position: fixed`, toàn viewport, `pointer-events: none`, backing store theo `devicePixelRatio` (tối đa 2 trên desktop; mobile tối đa 1,5 và 30 FPS) và resize. Theo dõi pointer qua `window` bằng listener thụ động: không chặn click, cuộn, kéo, phím hay chạm; không có listener bàn phím. Điều chỉnh đích theo vùng hiển thị và safe area khi xoay màn hình.

**FR-CAT-003.** Tùy chọn: Bật mèo, Chế độ hành vi (Auto, Follow, Free Roam, Idle), Kích thước mèo (38–140; mobile 56 với Auto, desktop 82 với Follow), Tốc độ đi theo (0,5–1,75×, 1), Kiểu con trỏ (Laser đỏ mặc định, Con trỏ Cubision, Con trỏ hệ thống, Ẩn), Kích thước laser (3–12 px, 6), Độ phát sáng (0–100%, 75), Màu laser (#FF1515), Ẩn khi đang giải (bật), Ẩn khi inspection (bật), Đặt lại vị trí. Chỉ hiện nhóm con trỏ khi có fine pointer. Lưu ngay vào `localStorage` `cubision.catPet`, đồng bộ giữa tab qua `storage`; giá trị lỗi được thay bằng mặc định từng trường. Không thuộc Preferences/IndexedDB v1, không nằm trong backup/restore, không bị "Khôi phục mặc định" của Cài đặt chung đặt lại.

**FR-CAT-004.** Laser/Ẩn/Hệ thống thay con trỏ Cubision ngoài dialog; trong dialog modal con trỏ Cubision vẫn hoạt động (lớp mèo nằm dưới top layer). Laser và con trỏ Cubision đều ẩn khi Timer RUNNING. Mèo ẩn (dừng RAF, xóa canvas, bỏ input) khi Timer/Battle đang giải hoặc inspection theo tùy chọn; hiện lại không bù thời gian đã qua. `document.hidden` dừng RAF. Giảm chuyển động (Cubision hoặc hệ thống) chuyển sang chế độ reduced motion của engine. Không đổi FSM, clock hay dữ liệu Timer/Battle.

**FR-CAT-006.** Follow theo con trỏ hoặc điểm chạm. Chạm ngắn gọi mèo khi nhả; giữ 480 ms dùng động tác chân phải; kéo qua ngưỡng 10 px đặt đích cao hơn ngón tay 50 px và giữ đích cuối khi nhả. Hủy theo dõi khi cuộn, pointercancel hoặc thêm ngón. Không nhận cử chỉ chạm từ Timer, Battle, khối 3D, dialog hay điều khiển; tạm dừng khi giữ chuẩn bị bấm giờ. Auto theo như Follow, có thể đi dạo sau 12 giây không tương tác. Free Roam bỏ qua đích người dùng, bắt đầu sau ít nhất 4 giây. Các chuyến đi ngắn cách nhau ít nhất 7–16 giây nghỉ theo đồng hồ ảo; giảm chuyển động tắt đi dạo. Idle nghỉ tại chỗ.
**FR-CAT-007.** Chọn 12 ngoại hình có sẵn trong Settings > Cat Pet, xem trước tĩnh kể cả khi mèo tắt; lưu ngay `appearance`, mặc định black. Đổi ngoại hình không khởi tạo lại controller hoặc thay animation.

Cat Pet overlay: manual popover trong top layer, đưa lên lại khi mở dialog; pointer-events none, không đổi engine hoặc tùy chọn ẩn khi giải/inspection.

## Scramble & Timer Color (2026-12-30)

Mở rộng FR-SETTINGS-002: Cài đặt → Timer (`timerColor`) và Cài đặt → Scramble (`scrambleColor`) cho phép chọn màu tùy ý (`#rrggbb` hoặc `null` theo giao diện hiện hành) bằng bộ chọn màu, nhập mã hex hoặc màu gợi ý, có xem trước trực tiếp và nút đặt về Mặc định. `scrambleColor` áp dụng cho chữ scramble ở Timer, hộp thoại xem trước khối và Battle (giữ nguyên màu cảnh báo/hoàn tác smart cube). `timerColor` áp dụng cho chữ số đồng hồ khi IDLE/RUNNING/STOPPED bình thường và đồng hồ chờ Battle, giữ nguyên màu trạng thái ngữ nghĩa (HOLDING đỏ, READY xanh lá, Inspection/8s/12s, +2 cam, DNF đỏ). Không đổi FSM, clock hay dữ liệu lượt. Lưu vào `Settings` (IndexedDB v1, không đổi version) và bản sao lưu JSON v1 (bản cũ thiếu trường mặc định `null`).

## Smart Cube Scramble Feedback (2026-12-30)

Bổ sung phản hồi thị giác và âm thanh khi xáo smart cube ở cả Timer và Battle: spotlight trượt theo bước hiện tại, phân cấp độ sáng lookahead (2 bước kế rõ 100%, bước xa dịu nhẹ, bước xong mờ), chỉ báo bước đôi dang dở (`½` + thanh dưới 50% màu vàng), thanh tiến độ + bộ đếm bước và hiệu ứng hoàn tất xanh lá khi `READY`, rung nhẹ khi xoay nhầm kèm chip hoàn tác `↩` (giữ nguyên giới hạn >12 bước chỉ hiện thông báo giải lại khối) và âm thanh tổng hợp offline qua Web Audio (bật/tắt bằng `scrambleSound` trong Cài đặt → Scramble, mặc định `true`, dùng chung mức `volume`, tách stereo trái/phải ở Battle). Tôn trọng `Reduce motion`; không ảnh hưởng clock/FSM hay dữ liệu lượt.

Bước đối mặt liên tiếp (2026-12-31): hai bước kề nhau trên hai mặt đối diện cùng trục (`U`/`D`, `R`/`L`, `F`/`B`, ví dụ `B2 F2`) giao hoán nên được xoay theo thứ tự bất kỳ, kể cả xen kẽ từng nửa của bước `2`. Bộ theo dõi giữ `completedMoves` ở bước đầu chưa xong và báo bước kế đã làm trước qua `aheadMoves` (`{ index, half }`); token đó hiển thị đã xong hoặc `½`, bộ đếm/thanh tiến độ và âm `step`/`half` tính cả bước đó. Hai bước kề không cùng trục vẫn phải đúng thứ tự (xoay trước là bước sai). Không đổi FSM, clock hay IndexedDB.

## Panel Transparency (2026-12-31)

Mở rộng FR-SETTINGS-002 / FR-BG-002: Cài đặt → Hiển thị (`panelTransparency`) cho phép tùy chỉnh độ trong suốt (`0%` đặc hoàn toàn đến `100%` trong suốt hoàn toàn, hoặc `null` theo mặc định theme/hình nền) cho toàn bộ các ô khung chứa ở 3 tab Timer (`.history-panel`, `.preview-panel`, `.pb-panel` và `.scramble-panel` khi bật hình nền tùy chỉnh), History (`.page .history-panel`) và Statistics (`.dashboard > .overview`, `.dashboard > .panel`), kèm xem trước trực tiếp và nút đặt về Mặc định. Hộp thoại modal (`dialog.panel`), menu thả xuống và trang Battle giữ nguyên độ đọc. Lưu trong `Settings` (IndexedDB v1) và JSON backup v1 (mặc định `null` khi thiếu).

## Solve Reconstruction (2027-01-02)

Quyết định của chủ dự án (2027-01-02): thêm bảng tái hiện riêng (IndexedDB v2), có tùy chọn lưu/không lưu gyro, khối không có gyro thì báo và lưu không kèm gyro, Bluetooth resync giữa lượt thì báo lỗi; backup chính chỉ kèm bước xoay (ô tick khi xuất), gyro tách thành file nén riêng. Mục này thay cho giới hạn "chưa tạo bảng Move" ở Smart Cube.

**FR-RECON-001 — Ghi.** Khi lượt giải bằng smart cube bắt đầu ở Timer (xoay đầu tiên sau READY/inspection), ghi trong RAM: trạng thái khối trước bước đầu (`startFacelets`, 54 ký tự URFDLB), từng bước xoay một phần tư theo ký hiệu chuẩn và mốc thời gian nguyên ms tính từ bước đầu (cùng `receivedAtMs` monotonic mà timer dùng), mốc dừng `endMs`. Không ghi DB theo từng bước. Battle, `/dev/dual-cube`, bàn phím/chạm và Bluetooth Timer không ghi tái hiện.

**FR-RECON-002 — Gyro.** Cài đặt → Timer: `reconstruction` (Lưu tái hiện lượt giải, mặc định bật) và `reconstructionGyro` (Lưu kèm gyro, mặc định bật, chỉ bật được khi `reconstruction` bật). Khi bật gyro, quaternion tương đối so với mốc reset gyro được lấy mẫu tối đa ~30 Hz (cách nhau ≥ 33 ms, mẫu đầu tại 0 ms nếu đã có hướng) và lượng tử hóa int16. Nếu khối không báo hỗ trợ gyro hoặc không gửi mẫu nào trong lượt, lưu `gyroStatus = UNSUPPORTED`, không kèm gyro, và thông báo sau lượt "không có gyro (khối này không hỗ trợ gyro)".

**FR-RECON-003 — Tính toàn vẹn.** Chỉ lưu khi phát lại `startFacelets` + các bước ra đúng trạng thái đã giải, thời gian không giảm và nằm trong `0..endMs`, tối đa 10 phút / 10 000 bước. Bluetooth gửi trạng thái khối (FACELETS) khác trạng thái dự đoán trong lượt, lượt dừng bằng FACELETS, không biết trạng thái đầu hoặc ký hiệu lạ → không lưu và hiện lỗi "Không lưu tái hiện: Bluetooth đồng bộ lại giữa lượt giải" (tương tự cho chuỗi không về trạng thái giải / quá 10 phút). Ngắt kết nối hoặc lượt cần xem lại (needs review) hủy bản ghi. Bản tái hiện không hợp lệ không bao giờ chặn việc lưu lượt giải.

**FR-RECON-004 — Lưu.** Bản ghi được ghi trong cùng transaction tạo `Solve` (khóa = `solveId`), idempotent khi thử lại; chỉ báo "Đã lưu tái hiện" sau khi lượt đã commit. Xóa mềm lượt giữ bản tái hiện (hoàn tác được); xóa phiên xóa luôn bản tái hiện của các lượt trong phiên.

**FR-RECON-005 — Phát lại.** Chi tiết lượt giải hiển thị khối "Tái hiện lượt giải" (số bước, có gyro hay không) khi có dữ liệu; nút "Xem tái hiện" mới tải khối 3D (cubing.js, lazy). Điều khiển: Đầu / Bước trước / Phát–Tạm dừng / Bước sau / Cuối, thanh tua theo ms có dải màu CFOP, tốc độ 0.25–2×, nhảy đến Cross/F2L 1–4/OLL/PLL (phân tích CFOP từ bản ghi), danh sách bước bấm để nhảy, bật/tắt gyro khi có. Phím trong trình phát: `K`/Space phát–dừng, ←/→ từng bước (không kích hoạt chuyển lượt của hộp thoại). Reduce motion: nhảy trạng thái thay vì hoạt ảnh. Ghi chú gyro: không ghi / khối không hỗ trợ / nằm trong file riêng.

**FR-RECON-006 — Sao lưu.** Xuất Cubision JSON có ô tick "Kèm dữ liệu tái hiện (không gồm gyro)" (mặc định bật): thêm `reconstructions[]` (gyro luôn `null`, giữ `gyroStatus`) và `counts.reconstructions`; khi không có bản tái hiện nào thì bỏ hẳn hai trường này để file giữ nguyên dạng v1 cũ. Định dạng xuất riêng "Tái hiện + gyro" tạo `cubision-reconstructions-*.json.gz` (gzip qua `CompressionStream`, đầy đủ bước + gyro, cùng phạm vi phiên). Nhập nhận diện file gzip/JSON `cubision-reconstructions`, xem trước (mới / bổ sung gyro / bỏ qua / không có lượt tương ứng), gộp không ghi đè: bản trên máy thắng, ngoại lệ duy nhất là bổ sung gyro cho bản cùng bước không có gyro. Nhập JSON chính: Gộp/Sao chép liên kết bản tái hiện (Sao chép ánh xạ sang ID mới); Thay thế tất cả giữ bản tái hiện trên máy của các lượt còn tồn tại (không mất gyro khi khôi phục bản sao lưu của chính mình) và xóa bản của lượt không còn. Giới hạn giải nén 128 MiB.

**FR-RECON-007 — Ký hiệu theo góc nhìn (gyro), 2027-01-02.** Với bản tái hiện có gyro, trình phát mặc định hiển thị ký hiệu "Góc nhìn": tại mỗi bước, quaternion gyro (so với mốc Đặt lại gyro, giả định lúc đó cầm trắng trên, xanh lá trước) được làm tròn về 1 trong 24 hướng cầm (mặt hướng lên trên và mặt hướng về người nhìn, độ trễ chống rung ≈ 17° quanh ngưỡng 45°). Mỗi bước được đổi tên theo hướng cầm đó (chiều xoay giữ nguyên), và khi hướng cầm đổi giữa hai bước thì chèn token xoay cả khối ngắn nhất (`x`, `y'`, `z2`, tối đa 2 token); hướng cầm lúc bước đầu hiện thành token mở đầu. Nút "Màu cố định" quay về ký hiệu màu (trắng U, xanh lá F). Bản ghi không có gyro (khối không hỗ trợ, tắt gyro, hoặc gyro nằm ở file riêng chưa nhập) giữ nguyên ký hiệu màu cố định, không có nút chuyển. Chỉ đổi lúc hiển thị: dữ liệu lưu, backup, CFOP, TPS và số bước không đổi. Không gộp thành bước rộng/slice (ví dụ `L x` không đổi thành `r`).
