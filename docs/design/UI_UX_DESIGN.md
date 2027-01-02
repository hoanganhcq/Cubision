# UI/UX Design — Không gian luyện tập tập trung

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | TASK 05B đã triển khai cho 3×3; wireframe ban đầu là tham chiếu |
| Last Updated | 2026-12-23 |
| Related Documents | [PRD](../product/PRD.md), [SRS](../requirements/SRS.md), [SDD](../architecture/SDD.md), [Test Plan](../testing/TEST_PLAN.md) |

## TASK 07 — GAN Smart Cube BLE (2026-12-26)

Timeline CFOP có thanh tỷ lệ thời gian và bốn phân đoạn F2L. Phần tối là khoảng nhận diện ước tính, phần sáng là thời gian còn lại; tooltip qua hover/focus/chạm hiển thị tổng/nhận diện/thực hiện/TPS/move/tỷ lệ và tổng F2L cho từng cặp. Bảng mở rộng giữ mọi phase skip. Không coi khoảng dừng là đo nhận thức chính xác.

Kết quả CFOP hiển thị nhận diện ước tính và chi tiết mở rộng gồm Cross, bốn cặp F2L theo thứ tự hoàn thành, OLL, PLL. Nhận diện là khoảng dừng trước move đầu tiếp theo, bao gồm thao tác/BLE, không đo nhận thức; Cross ghi “—” vì không thu inspection. Tổng = nhận diện ước tính + thời gian thực hiện còn lại, không làm thay đổi thời gian giải.

Khi xáo sai từ bước đã biết, dòng scramble thay bằng các bước hoàn tác màu đỏ, cập nhật theo move và tự trở lại công thức khi khớp. Đồng bộ xác nhận cùng trạng thái không xóa gợi ý; chuỗi dài vẫn cho phép hoàn tác, không hứa số bước ngắn nhất.

Hộp thoại kết nối GAN có icon Bluetooth (kèm hiệu ứng radar khi đang kết nối, tự tắt khi bật giảm chuyển động), **Live Stepper ba bước tương tác** (nhấn từng bước để mở mẹo đánh thức/đóng CubeStation, trình duyệt hỗ trợ và chip sao chép 1 chạm `chrome://bluetooth-internals/#devices`; khi nhấn kết nối tự cập nhật trực tiếp tiến trình từng bước `done` ✓ → `active` spinner + badge tên thiết bị đã chọn → hoàn tất bắt tay BLE/nhập MAC, hoặc đánh dấu đỏ đúng bước gặp lỗi kèm nút `Thử lại` tại chỗ) và model hỗ trợ thu gọn. Thành công giữ hộp thoại để xem tên/pin/đồng bộ, người dùng đóng khi sẵn sàng; MAC fallback giữ Live Stepper phía trên kèm nút sao chép đường dẫn tra cứu MAC.

Khi kết nối GAN, Space/chạm không bắt đầu inspection hay điều khiển timer. Cài đặt “Inspection smart cube” riêng (mặc định tắt) tự bắt đầu inspection sau khi xáo đúng nếu bật; xoay bước đầu để giải. Hướng dẫn khi chưa xáo xong yêu cầu xáo theo công thức. Escape vẫn hủy inspection.

Kết quả sau lượt giải hiển thị TPS và số bước thành hai ô chỉ số riêng bên dưới thời gian: giá trị nổi bật, nhãn nhỏ, số tabular; chừa khoảng cách trước các nút phạt/chỉnh sửa. Khi đang giải vẫn dùng dòng số bước gọn. Không thay đổi cách tính kết quả.

Khi kết nối smart cube GAN, khu vực trung tâm hiển thị cố định **khối 3D trực tiếp** nằm ngay giữa dòng Scramble và chữ số đồng hồ (luôn hiển thị xuyên suốt lúc xáo, inspection, giải và dừng như bố cục `acubemy`), vừa diễn hoạt từng bước xoay mặt vừa nghiêng/xoay không gian 3D theo cảm biến Gyro của khối (nhấn đúp khối 3D hoặc phím `G` khi nghỉ để đặt lại hướng Gyro). Bên dưới chữ số đồng hồ hiển thị trực tiếp `TPS | số bước`. Trên thanh công cụ, nút `GAN Cube` chuyển thành pill trạng thái `● % pin ▾` mở nhanh menu `Đặt lại khối`, `Đặt lại hướng Gyro`, `Thông tin khối` (xem firmware/MAC, đồng bộ lại, đổi MAC, bật/tắt Gyro) và `Ngắt kết nối`. Khung bên phải trên màn hình lớn hiển thị sơ đồ phẳng 2D sáu mặt (`Live` / `Alg`) để quan sát cả các mặt khuất mà không nhân đôi ngữ cảnh WebGL.

## TASK 05C.1 — Universal Import (2026-12-23)

Dữ liệu và sao lưu → Nhập dữ liệu: một vùng kéo-thả/chọn JSON, CSV, TXT; tên/kích thước/nguồn sau nhận diện. Danh sách phiên có tên sửa được, event, số lượt, Single tốt nhất, khoảng ngày, chi tiết lỗi; chọn tất cả/bỏ chọn/xác nhận 3×3 hàng loạt. Có thể giữ nhóm phiên nguồn hoặc chọn một phiên đích. Sau commit hiển thị số tạo/hợp nhất/lượt/trùng/xung đột, mở phiên, lịch sử hoặc thống kê. Preview không ghi DB; dữ liệu cũ không phát thông báo PB.

## TASK 05C — 2026-12-23

Cài đặt → Dữ liệu và sao lưu: Tổng quan (dung lượng, lưu bền, cài ứng dụng, nhắc tắt/7/30 ngày), Xuất (JSON/CSV), Nhập (Cubision/csTimer). Tạo tệp không đồng nghĩa đã lưu thành công trên thiết bị. Xem trước trước khi xác nhận; mặc định giữ bản hiện có. Thay toàn bộ phải tích xác nhận riêng, có nút tải bản hiện tại trước. Trạng thái mạng/cache tách khỏi lỗi ghi. Không nhắc giữa lượt; cập nhật ngay hoặc để sau.

## TASK 05B — 2026-12-23

- Timer 3×3: lịch sử và nhập tay bên trái, scramble và đồng hồ ở giữa, hình 2D/3D phóng to được và bảng hiện tại/kỷ lục bên phải. Trên điện thoại dọc (`≤640px`), tab Timer gói gọn trong một màn hình (`100dvh`, không cuộn dọc): thanh công cụ phiên/nhập tay/inspection gom 1 hàng, nút `Cube` mở nhanh xem trước 2D/3D cạnh Scramble, lời nhắc thuần cảm ứng (ẩn phím cứng `Space`/`Esc`), hiển thị pill lượt gần nhất cùng dải chỉ số bên trên thanh điều hướng dưới và cài đặt dạng ngăn kéo. Khi xoay ngang, scramble và đồng hồ nằm cạnh nhau.
- Logo SVG cubision., Geist/Geist Mono nội bộ, nền tối/sáng/theo hệ thống, ba màu nhấn, giảm chuyển động. Đường viền bàn phím chỉ bao quanh trạng thái đồng hồ. Thông báo PB tạm thay lời nhắc, không che các chỉ số.
- F bật/tắt Focus Mode, Esc đóng hộp thoại trước khi thoát. Auto Focus chỉ ẩn phần phụ trong lúc chạy, không đổi chế độ toàn màn hình. N đổi scramble, M nhập tay, S cài đặt, ? xem phím tắt. Ưu tiên Timer và thao tác nhập liệu.
- Sau khi dừng: +2, DNF, ghi chú, chi tiết và xóa có hoàn tác. Ghi đè phạt inspection qua chi tiết. Cài đặt có bản nháp, lưu và xác nhận khôi phục mặc định; đổi ngôn ngữ Việt/Anh không tải lại.

## TASK 04 - 2026-12-23

Timer có Ao5/Ao12 và thông báo PB phiên; Lịch sử lọc/sắp xếp không đổi cửa sổ gốc. Thống kê có bảng PB và ba biểu đồ, giới hạn số lượt chỉ áp dụng cho biểu đồ.

## TASK 03 - 2026-12-23

Quản lý phiên và nhập thủ công qua dialog; trang lịch sử 30 lượt, ghi chú, sao chép, xóa và hoàn tác 10 giây. Hiển thị lỗi lưu và Thử lại thay thông báo RAM.

## TASK 02 - 2026-12-23

Thanh luyện tập có Inspection 15s và âm báo 8/12s (mặc định tắt). Nhấn Space, chuột chính hoặc chạm đồng hồ một lần để quan sát ngay; sau đó giữ/thả để giải. Hủy inspection không ghi lượt. Chọn thời gian trong lịch sử để xem chi tiết và lưu thay đổi phạt.

Quản lý phiên đánh dấu phiên đang dùng, cho chọn tên hoặc Chuyển phiên để mở lịch sử và thống kê tương ứng. Các thao tác sửa, lưu trữ, xóa tách khỏi vùng chọn. Phiên đã lưu trữ nằm riêng và cần khôi phục trước khi chọn.

## TASK 01 - 2026-12-23

[Tokens](../../src/app.css), shell dark-first/light trong RAM, timer trung tâm, history10 lượt gần nhất và Single thật. Navigation ngoài Timer/puzzle/session/Settings disabled; scramble/preview/averages empty. Cube outline chỉ placeholder có nhãn. System/mono font thay font self-host. Interruption có giữ/bỏ với xác nhận bỏ2 bước; không claim save commit/PWA/offline-ready. Thiết kế MVP bên dưới còn là target.

## 1. UX Principles và bản sắc

Timer là tâm điểm; scramble dễ quét; lịch sử và thống kê giúp quyết định chứ không lấn át vùng chạm. Bản sắc “quiet practice”: nền xanh than, typography mono, một accent tím, trạng thái dùng chữ và biểu tượng đi kèm. Không sao chép bố cục/component của đối thủ. Những lựa chọn ở đây là PROP, chưa có bằng chứng usability.

- Không bắt đăng nhập, không permission camera, không onboarding nhiều bước.
- Lần đầu có hướng dẫn ngắn “Giữ Space/chạm, nhả khi Sẵn sàng; nhấn để dừng”. Người dùng có thể đọc lại trong Settings.
- Action quan trọng hiển thị kết quả thật: đang lưu ≠ đã lưu; “—” ≠ DNF ≠ 0.00.
- Không nhấp nháy, không animation gây chờ giữa lượt, không âm thanh mặc định bất ngờ.

## 2. Information Architecture, Sitemap và Navigation

```mermaid
flowchart TD
  App["App shell"] --> Timer["Timer — màn hình mặc định"]
  App --> History["Solve History"]
  History --> Details["Solve Details — dialog / mobile sheet"]
  App --> Sessions["Sessions"]
  App --> Stats["Statistics — MVP chỉ metric và cửa sổ"]
  App --> Settings["Settings"]
  Settings --> Backup["Import / Export"]
```

Đề xuất SPA nội bộ, navigation state đơn giản; URL public/share không cần cho MVP. Back/đóng dialog quay đúng nơi và focus gốc; đổi màn hình khi active attempt cần cảnh báo và quay Timer, không ngầm dừng/ghi lượt. Session picker thống nhất trên Timer/History/Stats; chỉ đổi ở Idle. Puzzle selector hiện “3×3”, không có lựa chọn giả chưa hỗ trợ. Desktop top navigation; mobile thanh dưới Timer/History/Stats, Sessions/Settings ở menu có nhãn.

## 3. User Flow chính

```mermaid
flowchart LR
  Open["Mở app"] --> Load["Đọc DB và tạo scramble"]
  Load --> Ready["Idle — sẵn sàng thao tác"]
  Ready --> Choice{"Inspection bật?"}
  Choice -->|Có| Inspect["Nhấn để bắt đầu inspection, rồi nhả"]
  Choice -->|Không| Hold["Giữ đủ thời gian"]
  Inspect --> Hold
  Hold -->|Nhả| Run["Running"]
  Run --> Stop["Down dừng; hiển thị kết quả"]
  Stop --> Review{"Bị gián đoạn?"}
  Review -->|Có| Confirm["Lưu có cờ / Bỏ lượt"]
  Review -->|Không| Save["Saving"]
  Confirm -->|Lưu| Save
  Confirm -->|Bỏ có xác nhận| Ready
  Save --> Result{"Commit?"}
  Result -->|Thành công| Ready
  Result -->|Lỗi| Error["Chưa lưu — Retry / Recovery / Discard"]
  Error -->|Retry| Save
```

Early release quay trạng thái trước hold, không coi là lỗi. Trong hold thứ hai, countdown inspection vẫn hiện và chạy. State machine chuẩn nằm ở SRS/SDD, không tạo thêm quy tắc từ flow UX này.

## 4. Responsive layouts và wireframe

Breakpoint là đề xuất CSS theo nội dung: mobile <640px; tablet640…1023px; desktop≥1024px. Ở320px và zoom200%, controls xuống dòng; đồng hồ dùng kích thước fluid, không overflow; hỗ trợ portrait/landscape và safe-area insets.

### Desktop ≥1024px

```text
┌────────────────────────────────────────────────────────────┐
│ Tên app    Timer  History  Statistics       Settings        │
│ [3×3] [Session ▾]            [Offline status] [Focus]        │
├──────────────┬──────────────────────────┬──────────────────┤
│ Recent solves│ Scramble text (wrap)     │ 2D cube preview  │
│ 1  12.34     │ [Copy] [Next]            │ U white/F green  │
│ 2  DNF       │                          │                  │
│ [History]    │         12.34            │ Personal Best    │
│              │   Giữ rồi nhả để bắt đầu │ Single / Ao5     │
│              │   Single Mo3 Ao5 Ao12    │ Ao12 / Ao100     │
│              │          Ao100           │ [Quick settings] │
├──────────────┴──────────────────────────┴──────────────────┤
│ Trạng thái lưu / lỗi bền vững                Undo nếu có    │
└────────────────────────────────────────────────────────────┘
```

Timer lấy ít nhất nửa chiều ngang khả dụng. Recent solves là danh sách ngắn10 lượt gần nhất; History phân trang50, không dựng100k row cùng lúc. PB không nhảy vị trí timer khi cập nhật.

### Tablet và Mobile

Khung xem trước và dialog phóng to dùng chung lựa chọn 2D/3D (mặc định 2D). Trong 3D, kéo chuột hoặc vuốt trên khối chỉ đổi góc nhìn.

Tablet: cột timer rộng, một panel phụ bật/tắt bên dưới hoặc bên cạnh; navigation thu gọn. Mobile: header puzzle/session, scramble chữ wrap, preview 2D thu gọn bằng disclosure có nhãn; timer vùng chạm tối thiểu cao35vh nhưng không che báo lỗi. Current stats xếp2 cột phía dưới; Recent/History, PB, Quick Settings mở sheet có heading và nút đóng. Không đặt Next/penalty bên trong vùng down/up timer.

Focus Mode ẩn panel phụ và navigation không cần trong Running, vẫn giữ Stop, inspection, cảnh báo interrupted/lưu lỗi, cách thoát Focus. Không trap keyboard trong vùng timer. Không bắt buộc fullscreen hoặc khóa xoay màn hình.

## 5. Design System

### Color Palette — token đề xuất

| Token | Dark | Light | Sử dụng |
|---|---|---|---|
| background | #0B0F19 | #F8FAFC | Trang |
| surface | #141A28 | #FFFFFF | Panel/dialog |
| text-primary | #F8FAFC | #111827 | Nội dung chính |
| text-secondary | #CBD5E1 | #475569 | Nhãn phụ |
| accent | #8B5CF6 | #6D28D9 | Focus/link/highlight |
| ready | #86EFAC | #166534 | “Sẵn sàng” |
| warning | #FCD34D | #92400E | Inspection/+2 |
| error | #FCA5A5 | #991B1B | DNF/lỗi |

Chưa đo contrast render thực tế. Text trên accent button dùng màu đã đo≥4.5:1 (ưu tiên nền tím đậm), không mặc định chữ trắng trên #8B5CF6 đạt chuẩn. Không dùng màu mặt cube làm tín hiệu duy nhất; thêm nhãn U/R/F/D/L/B và accessible description của scramble.

### Typography, spacing và motion

- UI: Inter self-host có fallback system sans; timer: JetBrains Mono self-host, tabular-nums, fallback monospace. Soát giấy phép font ở M01/M17.
- Body16px, nhãn14px, heading20/24/32px; timer clamp khoảng64…144px tùy viewport. Cho zoom, không disable pinch.
- Spacing base4px; mức4/8/12/16/24/32/48. Control min-height44px; radius8px button,12px panel; border rõ trong focus/high-contrast.
- Transition120…180ms cho panel,0ms trên số timer; không animation width/height timer. reduced-motion tắt celebratory motion; New PB có text/icon, không confetti bắt buộc.
- Đổi sáng/tối: giao diện mới lan tròn từ tâm nút chuyển hoặc nút lưu trong 520ms ở cả hai chiều. Đổi ngay nếu bật giảm chuyển động hoặc thiếu View Transitions; dừng hiệu ứng khi bắt đầu chuẩn bị lượt giải.

### Component Inventory và data ownership

| Component | Trách nhiệm | State/error |
|---|---|---|
| AppShell/Nav | Điều hướng, offline/update status | Startup loading/unsupported storage |
| TimerSurface/TimerDisplay | Input region và present snapshot; không tự đo duration | 9 trạng thái dưới đây |
| ScramblePanel/CubePreview | Text, copy/next, 2D cùng scramble token | pending/retry/clipboard-denied |
| SessionPicker/SessionForm | Select, create, rename | active locked/validation/conflict |
| SolveList/SolveDetails | Phân trang, raw/penalty/inspection/source | empty/loading/deleted/conflict |
| PenaltyControls | NONE/+2/DNF radio, confirm override | pending/error, không nhập trực tiếp duration |
| MetricCard/PBNotice | Current/best với window details | “—”/DNF/loading; stale revision không publish |
| SettingsPanel | Hold/inspection/audio/precision/theme/focus | validation/dirty/save-error |
| BackupPanel/ImportPreview | Export, validate preview, merge choices | counts/conflicts/cancel/atomic progress |
| ConfirmDialog/Toast/ErrorBanner | Thông tin và quyết định | focus management, live region vừa đủ |

## 6. Màn hình chi tiết

| Màn hình | Nội dung / hành động chính | Empty/loading/error/confirmation |
|---|---|---|
| Timer | Puzzle333, session, scramble, timer, recent, current, PB,2D, penalty của lượt vừa lưu, quick settings | Startup khóa start tới DB/current ready; save error có Retry/Recovery; timer không tự về0 khi đang chờ lưu |
| Solve History | Session name, newest-first, trang50, mở details; soft-delete một lượt | Empty “Chưa có lượt”; đọc lỗi Retry; delete confirm nêu12.34/session; không bulk delete MVP |
| Solve Details | Raw ms, effective score, penalty reason, scramble, solvedAt local + UTC tooltip, input source, inspectionMs, interrupted | Change penalty confirm nếu override; deleted/stale record đóng form và giải thích; updatedAt không đổi solvedAt |
| Session Management | Danh sách, count derive, create/rename, active marker | Tên1…80; trùng tên cho phép; không delete session/merge session ngoài import |
| Statistics | Single/Mo3/Ao5/Ao12/Ao100 current/best; xem đúng các solve trong cửa sổ và hai đầu bị trim | Chưa đủ n hiển thị “Cần thêm x lượt”; DNF giải thích phần tử giữ lại; không chart/dashboard MVP |
| Settings | Defaults/tùy chọn như BR-023, theme system/light/dark, focus, giới thiệu thao tác, thông tin local data | Numeric validation trước save; reset settings có preview; không “factory reset” dữ liệu |
| Import/Export | Export all gồm tombstone; chọn JSON; preview sessions/solves/conflicts/version/settings toggle | Invalid chỉ lỗi trường/vị trí không dump file; keep-local mặc định, clone explicit; confirm cuối rồi atomic; Cancel không đổi DB |

## 7. Interaction states

| State | Timer / lời nhắc | Input và feedback |
|---|---|---|
| Idle | Kết quả vừa lưu hoặc0.00 ban đầu, “Giữ rồi nhả” | Enabled khi storage/scramble ready và latch released |
| Holding | Số không nhảy, “Đang giữ…”; màu đỏ + chữ | Nhả sớm về returnTo; inspection vẫn đếm trong hold lần2 |
| Ready | “Sẵn sàng — nhả để bắt đầu”, icon tick | Giữ mãi không tự start; release quyết định bằng clock |
| Inspecting | Countdown quan sát và mốc+2/DNF có text | Hold lần2; warnings8/12 không phụ thuộc frames |
| Running | Thời gian lớn, controls phụ disable/ẩn | Down hợp lệ dừng; không announce liên tục |
| Stopped | Duration đóng băng, “Kết quả” | Nếu interrupted: “Lưu có ghi chú gián đoạn” / “Bỏ lượt”; không autocommit |
| Saving | Số vẫn giữ, “Đang lưu…” | Không start/đổi session/update; không spinner che số |
| Error | “Chưa lưu” và kết quả, nguyên nhân dễ hiểu | Retry cùngID, tải Recovery, Discard confirm; không toast tự mất |
| New Personal Best | Badge “PB mới: Ao5…” sau commit | Là overlay notification, không phải timer FSM state; không chặn thao tác |

## 8. Keyboard shortcuts, accessibility, notifications

| Phím/thao tác | Hành vi |
|---|---|
| Space down/up | Hold/release khi TimerSurface active; down Space dừng Running |
| Primary pointer | Cùng semantics Space trong timer region |
| Tab/Shift+Tab | Navigation và controls theo thứ tự trực quan |
| Enter | Kích hoạt button/form có focus; không global stop |
| Escape | Đóng dialog khi không pending write; không tự DNF/stop/reset lượt |

Không mặc định “bất kỳ phím nào cũng dừng”. Không global hotkey delete/penalty trong MVP. Dialog có heading/name, focus trap và restore; toast Undo có button truy cập được trong10s, screen reader đọc ngay một lần. Error region dùng alert cho lỗi hành động, loading dùng status; timer aria-live off, state announce polite. Cảnh báo8/12 có chữ và âm tùy chọn. Tên session/backup render text, không HTML.

Toast success chỉ sau commit. Undo quá hạn/stale báo rõ, không im lặng; không di chuyển focus mỗi khi toast hiện. PWA update banner không chiếm vùng timer và không tự reload; thêm nhãn nếu tab khác đang giải. Import progress không giả phần trăm nếu chưa có đo, dùng các stage validation/preview/committing.

## 9. Handover và điểm cần kiểm chứng

Liên quan FR-INPUT-003, FR-SETTINGS-001/002, NFR-UX-001/002, UC-008. M02 làm tokens/shell; M14 kiểm contrast, focus, responsive, screen reader trên máy thật. Wireframe này chưa phải thiết kế pixel-perfect hoặc kết quả accessibility audit. Cần xác nhận ngôn ngữ/theme/hold/stop/precision tại [Open Questions](../management/OPEN_QUESTIONS.md), không mở thêm feature ngoài MVP.


## A2HS — 2026-12-26
Cài đặt → Chung hiển thị Thêm vào màn hình chính: dùng native install prompt khi trình duyệt cung cấp; iPhone/iPad hướng dẫn Safari → Chia sẻ → Thêm vào MH chính → Thêm. Đã cài/standalone hiển thị trạng thái thay nút. Không tự mở prompt hoặc reload; không đổi IndexedDB. Production cần HTTPS. Kiểm tra thiết bị Android/iOS thực chưa chạy.


### Reset gyro — 2026-12-26
Reset gyro đưa camera live về latitude 25°, longitude 0° (trắng trên, xanh lá chính diện), đồng thời đặt lại mốc cảm biến; áp dụng nút, phím G và double-click. Không đổi facelets hoặc dữ liệu lượt. Cần kiểm tra BLE/hiển thị trên thiết bị thực.


### Nền không bám con trỏ — 2026-12-26
Bỏ lớp ambient-cursor và listener pointermove của nền; giữ nền chấm và các lớp ambient khác. Đã áp dụng chuyển màu viền nhẹ 150ms trên nút đang bật và panel: hover chỉ với chuột, focus-visible/focus-within hỗ trợ bàn phím; giữ focus outline. Không thêm border làm đổi layout, không quầng sáng; reduced-motion tắt transition.


### Minimal Futuristic cursor — 2026-12-26
Con trỏ chuột riêng: chấm 5px, lục giác Lavender 24px theo tâm với hằng số làm mượt 70ms; hover 32px/30°, click pulse/ripple và vệt ngắn. Chỉ fine pointer có hover; ẩn khi RUNNING, giữ cursor hệ thống ở input/contenteditable, cube 3D và select native. Component UI đọc snapshot, không dispatch timer hoặc ghi DB. rAF ngừng khi ổn định, cleanup listener/frame; reduced motion tắt delay/ripple/trail/transition. Light/dark có màu tâm phù hợp. Chưa kiểm trực quan hoặc thiết bị thật.


Con trỏ trong modal: lớp cursor dùng manual popover trong dialog đang mở để vượt top layer, không nhận pointer/focus; observer chỉ theo dõi thuộc tính open và có cleanup. Dropdown select native vẫn dùng cursor hệ thống vì popup do browser/OS vẽ; chưa thay bằng custom listbox. Chưa kiểm trực quan trình duyệt.


### Dropdown bộ lọc lịch sử — 2026-12-26
Ba bộ lọc phạt/nguồn/sắp xếp dùng FilterSelect (combobox/listbox DOM) thay select native để con trỏ tùy chỉnh hoạt động cả trên trigger và danh sách. Giữ nguyên giá trị lọc/sort và reset trang khi chọn. Arrow/Home/End, Enter/Space, tìm theo chữ, Escape/Tab/click ngoài hỗ trợ đóng/chọn; không đổi schema hoặc dữ liệu. Select native ở các khu vực khác giữ nguyên. Windows: pnpm check và pnpm lint đạt; E2E Chromium desktop luồng statistics/history đạt (1 test), kiểm con trỏ/CSS và bàn phím desktop/mobile đạt (2 tests). Chưa kiểm Firefox/WebKit hoặc thiết bị thật.


### Session picker & Hexagonal Energy Ripple — 2026-12-26
Hộp chọn phiên dùng FilterSelect, giữ session UUID/count, disable theo active và callback transaction hiện có; bàn phím/click ngoài giữ semantics combobox. Chỉ thay UI chọn phiên, không đổi schema/logic ghi. Ripple click thay vòng tròn bằng 2 sóng SVG lục giác 24→70/100px, trễ 80ms, xoay 30°, glow Lavender; 6 hạt tỏa từ đỉnh, flash trắng tím và pulse 70% phục hồi spring nhẹ. Tổng 520ms; tọa độ click cố định, Web Animations chỉ transform/opacity, cancel/dọn khi hết hoặc click mới/ẩn/unmount, tắt với reduced-motion/touch/RUNNING. Giữ hình dáng cursor, hover và trail hiện có. Kiểm tra tự động Chromium desktop/mobile; chưa đo frame time, kiểm Firefox/WebKit hoặc thiết bị thật.


### Smart cube correction limit - 2026-12-26
Show at most 12 correction moves. Above 12, show only the localized message "Solve cube again to continue" in both the algorithm area and status; hide the long sequence and Wrong turn label. Preserve tracker, solved-state detection and user data. Real BLE verification not run.

### CFOP metric visual hierarchy - 2026-12-26
CFOP tooltips emphasize total duration (24px), TPS (17px, phase accent), separated metric rows, and a tinted F2L aggregate heading. Uses existing light/dark tokens and tabular numbers; values, BLE, interactions and schema unchanged. Visual browser/device verification not run.

### Light theme overflow background - 2026-12-26
The fixed ambient layer paints the active theme background, including overflow below the viewport-sized workspace when CFOP details expand. No BLE, metric or data changes. Tooltip labels use the self-hosted Geist font. Browser visual verification not run.

## Custom Background

Video nền hỗ trợ tới 4K UHD theo cả chiều ngang lẫn chiều dọc. Mỗi mục trong thư viện có nút thùng rác ở bên phải, luôn chừa chỗ cho nút kể cả khi tên tệp dài. Xóa nền đang dùng sẽ trở về nền mặc định.

Khi dùng hình nền tùy chỉnh, các tab điều hướng và nút biểu tượng trên header nằm trong hai khung nền mờ riêng để dễ nhìn. Tab đang chọn giữ màu nhấn; trên mobile, điều hướng vẫn nằm ở đáy màn hình.

Khu vực Scramble có khung nền mờ riêng để dễ đọc chuỗi bước xoay trên hình nền có màu tương tự. Kiểu hiển thị mặc định giữ nguyên khi không dùng ảnh hoặc video tùy chỉnh.

Khi inspection chạy trên hình nền tùy chỉnh, mặt đồng hồ và các nhãn dùng lớp nền theo theme để chữ số và vòng cảnh báo nổi rõ. Lớp nền biến mất khi thoát inspection; giữ nguyên màu cảnh báo và thao tác timer.

Lịch sử, Xem khối và Thống kê phiên mỗi bảng có một tay nắm mũi tên dài, mảnh và bán trong suốt ngay giữa mép hướng vào Timer. Khi thu gọn, bảng trượt nhẹ và mờ dần về phía ngoài, chỉ còn tay nắm sát rìa trái hoặc phải của màn hình để mở lại. Ba bảng hoạt động độc lập, không đổi vị trí Timer. Giữ nguyên tùy chọn ẩn bảng trong Cài đặt và bỏ chuyển động nếu bật giảm chuyển động.

Khi hình nền tùy chỉnh đang được dùng, các thẻ lịch sử, xem khối, thống kê và nút trên thanh công cụ dùng lớp nền bán trong suốt theo theme. Chỉ làm mờ hình nền phía sau thẻ, không làm mờ chữ, icon hay khối Rubik. Hộp thoại và menu vẫn giữ nền hiện có; đặt lại hình nền sẽ khôi phục kiểu thẻ mặc định.

Hiển thị vị trí thả/chọn tệp, dung lượng thư viện, danh sách thumbnail, tên/kích thước, nút xóa và đặt lại mặc định. Preview trong Appearance thay đổi ngay theo slider; lưu ngay và ngôn ngữ theo VI/EN hiện hành. Layer nền không nhận input, không tạo scroll; khi xem preview chỉ preview được phát video.

## Dual Cube

Hai cột bằng nhau (xếp dọc trên màn hình hẹp), Player 1 xanh dương, Player 2 cam. Mỗi bảng có kết nối, MAC dự phòng, pin, ID rút gọn, CubeOrbit, tổng bước, bước cuối, thời điểm nhận event theo ms từ time origin và 60 bước mới nhất. Nhấp đúp để đặt lại gyro; ngắt kết nối xóa trạng thái của riêng bảng đó.

## Local Battle 1v1 — Giai đoạn 2

Đấu đôi: hai cột chia bằng nét mảnh trên nền ứng dụng. Tỷ số, ván và thể thức ở giữa phía trên; xanh dương/cam đi theo người chơi. Nhấn tên để sửa, Enter hoặc rời ô để lưu, Escape hủy. Connect nằm trên khối mờ; khi kết nối có pin, ngắt, reset gyro và đồng bộ. Lịch sử thu gọn; 0.00 và TPS — chỉ là hiển thị chờ.

## Local Battle 1v1 — Giai đoạn 3

Mỗi bên gạch chân bước hiện tại theo màu người chơi, tô xanh bước đã xong và báo ½ cho bước đôi đang dở. Hiện tối đa 12 bước hoàn tác, nếu vượt giới hạn hoặc không nhận diện được trạng thái thì hướng dẫn giải lại. Báo sẵn sàng chung chỉ khi cả hai đúng đích.

## Local Battle 1v1 — Giai đoạn 4

Khi cả hai READY, ẩn scramble, giữ cube, hiển thị cảnh báo chung, timer màu từng bên, Moves, TPS và DNF. Kết thúc cả hai hiện Ván tiếp theo.

BATTLE-04 (cập nhật): Classic tính Inspection riêng từ readyMs của mỗi người. Người chơi có thể giải xong trước khi đối thủ kết nối; giữ kết quả và scramble của ván cho đến khi cả hai giải xong hoặc DNF mới cho chuyển ván. Race vẫn chờ cả hai READY để xuất phát chung.

## Local Battle 1v1 — Giai đoạn 5

Tô nền bên thắng, đánh dấu sao, hiển thị cách biệt. Mở từng dòng lịch sử để xem chi tiết. Tổng kết khi đủ điểm: Đấu lại, Trận mới, Đóng. Xác nhận khi đặt lại trận đã có kết quả.

BATTLE-05: Sau khi cả hai kết thúc (kể cả DNF), giữ kết quả 2 giây rồi tự chuyển ván, giữ BLE và tỷ số. Nếu đã thắng trận, chỉ mở tổng kết. Reset hoặc rời trang hủy chuyển ván.

## Hybrid Battle

Chọn phương thức cạnh tên. Keyboard thay BLE bằng nhãn phím và cube đích; giữ đủ 300 ms hiện xanh. Không hiển thị Moves/TPS không đo được. Race cảnh báo không phát hiện xoay sớm.

BATTLE-06: Trong Cài đặt trận đấu, SPACE có thể gán cho một người, không trùng với đối thủ. Giữ 300 ms như A/L; không đổi Timer thường.

## Battle — Bố cục điện thoại xoay ngang

BATTLE-07: Landscape cao ≤ 520px: mỗi người chơi gồm cột khối 3D (mép ngoài) và cột thông tin (giữa màn hình), tỷ lệ 1 : 1,15. Thanh tỷ số gọn 42px, nút Cài đặt trận đấu chỉ còn icon; trạng thái chung là pill nổi ở giữa phía trên. Màn hình dọc và desktop giữ nguyên.

## Battle — Chạm cảm ứng cho chế độ Bàn phím

BATTLE-08: Tùy chọn phương thức đổi tên thành "Bàn phím / Chạm". Cả nửa màn hình của người chơi là vùng chạm, kể cả vùng khối 3D. Nhãn phím có thêm biểu tượng bàn tay trên thiết bị pointer: coarse. Đồng hồ chuyển xanh lá khi đã giữ đủ 300 ms, giống phím.

## Battle — Bluetooth Timer (2027-01-02)

BATTLE-09: Danh sách phương thức gồm Cube thông minh / Bluetooth Timer / Bàn phím–Chạm. Nhãn kết nối hiện tên timer, nút Chi tiết timer và Ngắt kết nối; nút Kết nối nằm trên khối 3D như Smart Cube. Dòng trạng thái hướng dẫn bước kế theo trạng thái tay, đồng hồ chuyển xanh khi timer sẵn sàng. Lỗi kết nối hiện ngay tại nửa màn hình của người chơi.

## Battle — Viền sáng scramble và inspection (2027-01-02)

BATTLE-10: `ScrambleTrace.svelte` dùng chung cho Timer và Battle; màu theo `data-smart-phase` của khung chứa, Battle đặt `--trace-base` bằng màu người chơi. Dòng trạng thái vẫn đọc đếm ngược cho trình đọc màn hình, phần nhìn nằm trong khung. Điện thoại xoay ngang xếp nhãn và số trên một hàng.

## Cat Pet

Dòng credit nhỏ cuối tab Mèo cưng giữ hai liên kết nguồn và MIT. Tab Giới thiệu dùng cùng giao diện Cài đặt, với toàn văn giấy phép trong phần có thể mở rộng và tự xuống dòng trên màn hình hẹp.

Tab Cài đặt "Mèo cưng" (icon Cat) sau Hiển thị; lưu ngay như Hình nền. Khi tắt, các điều khiển khác bị vô hiệu; tùy chọn laser chỉ hiện với Kiểu con trỏ Laser. Mèo đen viền sticker giữ nguyên ở cả giao diện tối/sáng; nhãn theo ngôn ngữ Cubision. Lớp mèo ở z-index 200, dưới dialog modal và con trỏ Cubision.

Mobile mặc định Auto, 56 px; desktop Follow, 82 px. Free Roam tự đi và nghỉ xen kẽ; Idle nghỉ tại chỗ. Chỉ cảm ứng: ẩn nhóm con trỏ và laser. Chạm vùng trống, giữ hoặc kéo ngang trên dãy xáo; đích kéo lệch lên 50 px. Ưu tiên cuộn dọc, zoom và thao tác bấm giờ.
Cat Pet có lựa chọn Ngoại hình kèm preview canvas tĩnh, dùng được khi tính năng tắt. Cả desktop/mobile giữ cùng 12 mẫu và lựa chọn đã lưu.

Cat Pet overlay: manual popover trong top layer, đưa lên lại khi mở dialog; pointer-events none, không đổi engine hoặc tùy chọn ẩn khi giải/inspection.

## Scramble & Timer Color (2026-12-30)

Cài đặt → Timer (Màu đồng hồ) và Cài đặt → Scramble (Màu scramble) dùng chung bộ chọn màu tự do (`input[type="color"]`), ô nhập mã hex `#RRGGBB`, nút Mặc định, dải màu gợi ý và khung xem trước trực tiếp theo giao diện tối/sáng nháp (cỡ chữ cho scramble; phông chữ và độ chính xác cho đồng hồ). Áp dụng qua `--timer-color` (chữ số đồng hồ lúc IDLE/RUNNING/STOPPED bình thường và glow mặc định, giữ nguyên màu HOLDING/READY/Inspection/+2/DNF) và `--scramble-color` (Timer, hộp thoại mở rộng Cube preview và Battle, giữ nguyên màu cảnh báo smart cube và Chi tiết lượt giải).

## Smart Cube Scramble Feedback (2026-12-30)

Khi smart cube theo dõi scramble ở Timer và Battle: `SmartScrambleTokens` vẽ viên spotlight trượt mượt dưới bước hiện tại (tông `--scramble-color`/`--accent` ở Timer, `--tone` từng người ở Battle), bước đôi dang dở đổi vàng với thanh dưới 50% và nhãn `½`, phân cấp lookahead 2 bước tiếp theo. Khung scramble có thanh tiến độ mỏng 3px ở đáy, lóe xanh lá khi `READY`, rung nhẹ 230ms khi xoay nhầm và hiển thị dãy hoàn tác dạng chip đỏ có mũi tên `↩` (Timer giữ dòng scramble mờ làm ngữ cảnh; Battle giữ chữ scramble không thêm ký tự thừa). Cài đặt → Scramble có công tắc "Âm thanh xáo smart cube". Giảm chuyển động tắt mọi chuyển động trượt/rung/lóe.

## Smart Cube Desktop Viewport Fit (2026-12-31)

Khi kết nối smart cube trên desktop, ngân sách chiều dọc của cột giữa được tối ưu theo `dvh` và các mốc chiều cao (`≤760px`, `≤720px`): thu gọn khoảng trống thừa ở `.scramble-panel`, `.smart-center-stage` (co thêm nhẹ khi có kết quả CFOP), `.timer-stage`, `.cfop-timeline`, `.quick-actions` và `.metrics-panel` để toàn bộ khối hiển thị trọn vẹn trong một màn hình ở các tỷ lệ máy tính phổ biến (`1280×680`, `1440×740`, `1920×940`). Bảng chi tiết nhận diện/thực hiện CFOP chuyển từ `<details>` bung tại chỗ sang nút gọn mở hộp thoại modal (`dialog.cfop-dialog`) để không đẩy bố cục tràn xuống dưới; khi lượt dừng qua gói đồng bộ `FACELETS` khiến không đủ dữ liệu bước xoay, hiển thị ghi chú gọn giải thích bỏ qua phân tích CFOP.

## Solve Details Dialog Refresh (2026-12-31)

Hộp thoại Chi tiết lượt giải ([SolveHistory.svelte](../../src/features/solves/SolveHistory.svelte)) nâng cấp: (1) đổi chọn phạt từ `<select>` sang cụm 3 nút radio `OK` / `+2` / `DNF` cập nhật xem trước trực tiếp thời gian lớn phía trên; (2) định dạng thân thiện cho `Raw` (`16.725s`), `Inspection` (`5.84s`, hover xem ms), `Source` có icon và nhãn Việt/Anh thay enum thô; (3) hiển thị `#thứ tự`, huy hiệu `Session PB`, chip `Ao5`/`Ao12` tại lượt đó (nhấn để xem breakdown) và điều hướng nhanh `‹` / `›` (hoặc mũi tên trái/phải khi chưa chỉnh sửa); (4) kèm hình Cube 2D SVG cạnh scramble, nút `Copy full` và dấu tick xác nhận; (5) ô ghi chú có placeholder + đếm ký tự, nút `Lưu` chỉ bật khi có thay đổi, và bỏ hiệu ứng đổi viền tím khi di chuột lên `dialog.panel`. Giữ nguyên schema IndexedDB v1.

## Statistics Dashboard Refresh (2026-12-31)

Trang Thống kê ([Dashboard.svelte](../../src/features/stats/Dashboard.svelte), [Charts.svelte](../../src/features/stats/Charts.svelte)) nâng cấp: (1) đồng bộ nền kính mờ `--background-glass` cho khối `Overview` và bọc `Chart range` trong thẻ kính riêng, tăng tương phản nhãn trục biểu đồ khi bật hình nền tùy chỉnh; (2) `Session summary` chuyển sang lưới 6 thẻ stat gọn + dòng mốc thời gian, `Sub-X` thêm thanh tiến độ phần trăm và cặp chuỗi hiện tại/dài nhất; (3) phân cấp màu cột bảng `Records` (`Current` chữ chính, `Session best` màu nhấn, `All-time best` vàng) và gắn icon/nhấn màu cho 8 ô KPI; (4) đổi `Chart range` và `PB metric` sang nút radio 1 chạm; (5) bổ sung đường tham chiếu nét đứt `Sub-X` trên biểu đồ `Solve progression`.

Cài đặt → Hiển thị bổ sung thanh trượt **Độ trong suốt khung chứa** (`0%–100%`) kèm nút `Mặc định` và thẻ xem trước 3 ô (`Timer`, `History`, `Statistics`), đồng thời cập nhật trực tiếp nền kính (`--panel-opacity`, `--panel-blur-scale`) cho mọi khung chứa trên cả 3 tab mà vẫn giữ nền đặc rõ chữ cho các hộp thoại modal.

Tab Lịch sử ([SolveHistory.svelte](../../src/features/solves/SolveHistory.svelte)) nâng cấp: (1) thanh tìm kiếm có icon và nút xóa nhanh, nhóm lọc theo khoảng cho `Time` / `Ao5` / `Ao12` (`Từ`–`Đến`, hỗ trợ cả `ss.xx` và `m:ss.xx`), nút `Xóa bộ lọc` và highlight bộ lọc đang bật; (2) dải tóm tắt nhanh (`Best`, `Mean`, `DNF`) cho tập kết quả đang lọc; (3) thanh phân trang chân bảng hiển thị khoảng bản ghi, số trang, nút đầu/cuối và chọn số dòng mỗi trang (`30 / 50 / 100`); (4) phân tách dòng mảnh, làm dịu cột ngày giờ/ghi chú và hiện mờ nhẹ cụm thao tác nhanh trên từng dòng.

Tab Lịch sử trên màn hình ≤ 1000px (2027-01-02): khung cao theo nội dung và trang cuộn được, vùng bảng luôn giữ chiều cao `clamp(260px, 50dvh, 560px)` nên bộ lọc hoặc thanh phân trang xuống dòng không ép mất kết quả. Ở ≤ 640px, ô tìm kiếm và nhóm lọc theo khoảng mỗi cụm chiếm trọn một hàng, hai ô `Từ`–`Đến` nằm cạnh nhau.

Cụm CFOP ([CfopResult.svelte](../../src/features/cube/CfopResult.svelte)) nâng cấp: bọc thanh timeline trong thẻ kính mờ khi bật hình nền tùy chỉnh (đồng bộ `--panel-opacity`), bổ sung chú giải `Nhận diện`/`Thực hiện` ngay trên thanh kích hoạt gọn và đồng bộ tổng thời gian theo đồng hồ; modal chi tiết thêm dải 4 thẻ KPI (`Nhận diện`, `Thực hiện`, `F2L`, `TPS`), tự đánh dấu bước `Khựng lâu nhất`, thanh mini-bar 2 màu theo từng giai đoạn, thêm cột `bước xoay`/`TPS` và dòng tổng `tfoot`.

Tái hiện lượt giải (2027-01-02): sau lượt smart cube, dòng trạng thái dưới CFOP báo "Đang lưu tái hiện…" → "Đã lưu tái hiện · N bước · kèm gyro / không có gyro (khối này không hỗ trợ gyro)" hoặc lỗi đỏ "Không lưu tái hiện: …" (role alert). Chi tiết lượt có thẻ "Tái hiện lượt giải" với nút "Xem tái hiện"/"Ẩn tái hiện"; trình phát gồm khối 3D kéo xoay được, thời gian hiện tại / tổng, "Bước i/N · TPS", thanh tua có dải màu CFOP, nút Đầu/Bước trước/Phát/Bước sau/Cuối, chọn tốc độ, ô Gyro, nút nhảy giai đoạn và danh sách bước tô màu theo giai đoạn. Cài đặt → Timer có nhóm "Tái hiện lượt giải (smart cube)". Dữ liệu và sao lưu → Xuất có ô "Kèm dữ liệu tái hiện (không gồm gyro)" cho JSON và nút định dạng "Tái hiện + gyro" (.json.gz); Nhập hiển thị xem trước riêng cho file tái hiện.

Ký hiệu góc nhìn (2027-01-02): khi bản tái hiện có gyro, cạnh nút Gyro có nhóm radio "Góc nhìn" (mặc định) / "Màu cố định" (tooltip nhắc Đặt lại gyro khi cầm trắng trên, xanh lá trước). Token xoay khối hiện thành chip nghiêng viền nét đứt màu vàng, không bấm được, nằm trước bước tương ứng trong bảng CFOP và thanh bước đang phát; dòng phụ thêm "· N lần xoay khối".
