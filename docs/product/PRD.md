# PRD — Rubik Timer Vision App

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Draft — yêu cầu đầu vào đã ghi nhận; giải pháp đề xuất chưa được phê duyệt |
| Last Updated | 2026-12-22 |
| Related Documents | [Nguồn gốc](../../Rubik_Timer_Vision_App.md), [SRS](../requirements/SRS.md), [Roadmap](ROADMAP.md), [Câu hỏi mở](../management/OPEN_QUESTIONS.md) |

## 1. Product Overview và Product Vision

Web timer 3×3 phục vụ buổi luyện tập hằng ngày: mở ứng dụng, nhận scramble, bấm giờ, lưu kết quả, hiểu tiến bộ. Không buộc đăng nhập hay sở hữu thiết bị chuyên dụng. MVP phải hữu ích hoàn chỉnh khi không có mạng, cloud hoặc AI.

Tầm nhìn dài hạn là trợ lý luyện tập dùng camera phổ thông để xem lại và phân tích sau lượt giải; khả năng nhận diện toàn bộ bước xoay chưa được chứng minh. Camera không phải điều kiện phát hành timer.

### Quy ước độ tin cậy

- **REQ**: yêu cầu được giao trong văn bản nhiệm vụ hoặc tài liệu gốc; không đồng nghĩa mọi thiết kế đã được duyệt.
- **PROP**: đề xuất cụ thể để đặc tả và kiểm thử; có thể thay đổi qua câu hỏi mở/ADR.
- **ASSUMPTION**: giả thuyết cần phỏng vấn hoặc thử nghiệm.
- **OPEN**: chưa có quyết định; xem [Open Questions](../management/OPEN_QUESTIONS.md).
- **VERIFIED**: đã đọc nguồn được dẫn ngày 2026-12-22; không phải đã kiểm thử sản phẩm.

## 2. Problem Statement, Target Users, Personas

Giả thuyết vấn đề: người chơi cần timer phản hồi nhất quán, không mất lịch sử, dễ dùng trên điện thoại, không bị bảng điều khiển lấn át vùng bấm. Chưa có phỏng vấn, khảo sát hoặc dữ liệu thị trường trong repository.

| Persona giả định | Bối cảnh và pain points | Job-to-be-done | Cách xác minh sau Phase 0 |
|---|---|---|---|
| Người mới luyện 3×3 | Chưa quen giữ/thả, ngại quá nhiều tùy chọn | Hoàn thành 20 lượt không nhầm thao tác | Quan sát onboarding và tỷ lệ thao tác lỗi |
| Người luyện đều | Cần Ao5/Ao100/PB đúng; sợ mất dữ liệu | So sánh buổi tập trong session, sao lưu được | Cho đối chiếu bảng tính và khôi phục backup |
| Người dùng mobile | Ngón tay che số, chạm nhầm khi cuộn | Chạm vùng lớn, timer không nhảy/scroll | Thử trên iOS/Android thật |
| Người thích phân tích (Future) | Không có Smart Cube, muốn biết khoảng dừng | Xem video và sửa nhãn thiếu tin cậy | Nghiên cứu riêng, không dùng làm bằng chứng nhu cầu MVP |

**Value Proposition:** timer local-first tập trung, quy tắc công khai, dữ liệu do người chơi giữ; nền tảng cho phân tích về sau mà không tăng gánh nặng MVP.

## 3. Product Goals và Success Metrics

Các chỉ số sau là **target/chưa đo**, không phải thành tích hiện tại. Chỉ thu thập qua kiểm thử hoặc nghiên cứu tự nguyện; MVP không mặc định telemetry.

| Goal ID | Mục tiêu | Thước đo/target | Bằng chứng cần có |
|---|---|---|---|
| PG-01 | Bấm giờ nhất quán | Không lưu trùng qua suite input; mọi mốc biên đúng oracle | Unit, E2E và thiết bị thật |
| PG-02 | Người dùng kiểm soát dữ liệu | Export→import giữ đủ trường, thứ tự, session và penalty; lỗi ghi không giả báo đã lưu | Integration và fault injection |
| PG-03 | Theo dõi tiến bộ đúng | Single/Mo3/Ao5/Ao12/Ao100/PB khớp oracle với DNF và sửa/xóa | Fixtures và property tests |
| PG-04 | Tập được trên desktop/mobile/offline | Hoàn thành chuỗi 20 lượt trong bài UAT; offline reload sinh scramble được | UAT, compatibility và SW tests |
| PG-05 | Có đường mở rộng hợp lý | Timer/statistics không phụ thuộc DOM; mọi chức năng MVP chạy khi không có AI | Kiểm tra dependency và release scope |

Targets hiệu năng có cấu hình đo tại [Test Plan](../testing/TEST_PLAN.md), không suy diễn độ chính xác phần cứng từ chữ số hiển thị.

## 4. Non-goals và Product Principles

**Non-goals v0.1.0:** tài khoản, cloud, đồng bộ, social, leaderboard, multiplayer, thanh toán, Stackmat, Bluetooth, camera, AI; CSV/csTimer import, nhiều puzzle và dashboard nâng cao cũng để sau.

**Nguyên tắc:** local/offline-first; chỉ lưu thành công sau transaction commit; ưu tiên đồng hồ và input; giải thích kết quả và penalty; accessibility; privacy by design; tối thiểu dependency; KISS/YAGNI. Không tự khẳng định timer web là thiết bị thi đấu WCA được chứng nhận.

## 5. Competitive Landscape — desk research

Đọc trang chính chủ/README ngày **2026-12-22**, không chạy thử ứng dụng, không benchmark và không kết luận sản phẩm nào tốt hơn.

| Sản phẩm và nguồn | Quan sát có bằng chứng | Bài học/giả thuyết cho dự án |
|---|---|---|
| [csTimer README](https://github.com/cs0x7f/cstimer) | Tự mô tả professional training timer; README nêu PWA/offline, lưu dữ liệu trình duyệt và rủi ro xóa cache | Chức năng offline và giải thích backup là kỳ vọng nền tảng, không phải khác biệt độc quyền |
| [CubeDesk](https://www.cubedesk.io/) | Trang public có timer, stats, 1v1/trainer; demo ghi “Sign up to save solves” | PROP: MVP không yêu cầu tài khoản; chưa khảo sát trải nghiệm tài khoản thật |
| [Twisty Timer](https://github.com/aricneto/TwistyTimer) | README nêu Android Material Design timer, TNoodle scramble | Thao tác cảm ứng có giá trị tham khảo; không sao chép giao diện/code GPL |
| [CubeTime](https://github.com/CubeLabsNZ/CubeTime) | README nêu iOS/iPadOS, hold time, inspection audio, sessions, statistics | Các tùy chọn cần dễ tìm nhưng không chiếm vùng timer |
| [Cubiq](https://cubiq.app/) | HTTP 200 nhưng nội dung trích xuất không đủ định danh/tính năng | Chưa xác minh đúng sản phẩm “Cubiq”; không dựng bảng tính năng suy đoán |
| [GANCUBE](https://www.gancube.com/) / CubeStation | Link CubeStation chuyển về trang hãng; trang hãng xác nhận Smart Cubes và nền tảng training | Chưa xác minh tính năng CubeStation chi tiết, giao thức hoặc độ chính xác; không dùng làm baseline |

**Key Differentiators dự kiến, chưa được thị trường xác nhận:** trải nghiệm tập trung tiếng Việt, toàn bộ dữ liệu MVP local không login, công khai cách tính thống kê, nhánh camera phổ thông sau MVP. Timer và thống kê không tự thân là tính năng mới. Không tuyên bố vượt trội AI hoặc độc quyền.

## 6. User Journeys

### Buổi tập thông thường

Mở online lần đầu → đợi storage/scramble → chọn session → giữ/thả → inspection tùy chọn → giữ/thả bắt đầu → nhấn dừng → thấy trạng thái đang lưu → commit → xem thống kê/PB → scramble tiếp theo. Nếu lỗi lưu, kết quả chưa lưu vẫn trên màn hình, retry cùng ID hoặc tải bản khôi phục; không tự bắt đầu lượt mới.

### Buổi tập offline và bảo toàn dữ liệu

Mở lại sau khi đã có đủ cache → kiểm tra “sẵn sàng offline” → tập nhiều lượt → export JSON → import preview ở browser/profile khác → xác nhận merge → đối chiếu session, lịch sử và thống kê. Không hứa mở offline lần đầu chưa tải tài nguyên.

### Chỉnh lại kết quả

Mở details → đổi NONE/PLUS2/DNF → commit → tính lại cửa sổ và PB; hoặc xóa → kết quả ẩn → Undo trong 10 giây → phục hồi đúng vị trí. Không coi toast PB cũ là nguồn dữ liệu.

## 7. User Stories

| ID | Story | Goal | Ưu tiên |
|---|---|---|---|
| US-01 | Là người chơi, tôi giữ/thả Space và nhấn dừng để ghi một lượt chính xác một lần | PG-01 | P0 |
| US-02 | Tôi chạm giữ/nhả vùng timer mà không bị multitouch hay cuộn làm sai lượt | PG-01, PG-04 | P0 |
| US-03 | Tôi dùng inspection có mốc 8/12 giây và penalty rõ ràng | PG-01 | P0 |
| US-04 | Tôi xem scramble 3×3 và hình 2D tương ứng, đổi/copy khi chưa bắt đầu | PG-01 | P0 |
| US-05 | Tôi mở lịch sử/details, chỉnh phạt, xóa và hoàn tác không mất thời gian gốc | PG-02, PG-03 | P0 |
| US-06 | Tôi tách các buổi tập thành session và đổi tên được | PG-02 | P0 |
| US-07 | Tôi xem current/best Single, Mo3, Ao5/Ao12/Ao100 trong session | PG-03 | P0 |
| US-08 | Tôi đóng/mở browser vẫn có kết quả đã commit và biết khi storage lỗi | PG-02 | P0 |
| US-09 | Tôi export/import JSON có preview và xử lý xung đột không ghi đè âm thầm | PG-02 | P0 |
| US-10 | Tôi dùng dark/focus, tùy chọn timer, và giao diện đọc được trên mobile | PG-04 | P1 |
| US-11 | Tôi dùng app offline sau cache và nhận bản cập nhật khi không đang giải | PG-04 | P0 |
| US-12 | Tôi thao tác bằng bàn phím/screen reader, biết trạng thái không chỉ nhờ màu | PG-04 | P0 |
| US-13 | Là người bảo trì, tôi kiểm thử timer/statistics mà không dựng UI hay AI | PG-05 | P0 |

## 8. Feature List, MVP Scope và Prioritization

P0 = tính đúng đắn/bảo toàn dữ liệu và luồng bắt buộc; P1 = tiện ích đã thuộc MVP, vẫn phải xong trước v0.1.0; P2 = ứng viên phiên bản sau, không tự thêm vào MVP; Future = hướng dài hạn có gate nghiên cứu.

| Priority | Feature | Liên hệ đặc tả |
|---|---|---|
| P0 | Keyboard/touch timer, state machine, interruptions | FR-TIMER-001…003, FR-INPUT-001…003 |
| P0 | Scramble 3×3, preview 2D nhất quán | FR-SCRAMBLE-001…002 |
| P1 | Copy/đổi scramble khi chưa bắt đầu | FR-SCRAMBLE-003 |
| P0 | Inspection, +2/DNF, lịch sử/details, delete/undo | FR-INSPECTION-001…002, FR-SOLVE-001…004 |
| P0 | Tạo/đổi tên/chuyển session; isolation | FR-SESSION-001…002 |
| P0 | Single, Mo3, Ao5/Ao12/Ao100; PB và recalc | FR-STAT-001…003, FR-PB-001…002 |
| P1 | Timer settings, theme/dark/focus | FR-SETTINGS-001…002 |
| P0 | IndexedDB, lỗi ghi/recovery, JSON merge, offline/PWA | FR-STORAGE-001…003, FR-IMPORT-001…002, FR-EXPORT-001, FR-PWA-001…002 |
| P2 | Dashboard, csTimer/CSV, puzzle khác, Sub-X, Personal Ghost | Không có yêu cầu triển khai v0.1.0 |
| Future | Cloud, video/replay, manual splits, recognition/reconstruction, CFOP/TPS, AI coach | [Roadmap](ROADMAP.md), [Vision Research](../research/VISION_RESEARCH.md) |

Phạm vi PB đề xuất: theo session và puzzle 333, dựa trên lịch sử chưa xóa; chưa có global PB xuyên session.

## 9. Product Risks và Future Direction

| Rủi ro | Tác động | Giảm thiểu/Gate |
|---|---|---|
| Người dùng nghĩ dữ liệu local tồn tại mãi | Mất lịch sử khi xóa site data/eviction | Backup MVP, thông báo không đảm bảo durability tuyệt đối |
| Mobile thiếu sự kiện khi chuyển app | Thời gian tiếp tục nhưng stop bị bỏ lỡ | Gắn cờ interrupted, xác nhận ở cuối; không tự kết luận WCA DNF |
| cubing.js worker/2D chưa tích hợp offline | Không có scramble khi mất mạng | Spike M06 và test cold-offline sau cache, không dùng CDN runtime |
| Targets bundle/startup quá tham vọng | Bóp méo lựa chọn chất lượng | Đo đầy đủ cả chunk tải sau, ghi target missed; không bịa benchmark |
| Một camera không quan sát đủ mặt | Không tái dựng được chuỗi duy nhất | Ground truth, confidence/abstention và sửa thủ công; gate riêng |

Từ v0.2.0 mở rộng dựa trên nhu cầu thực nghiệm; cloud/video chỉ khi privacy, backup và conflict strategy được thiết kế. Không gắn deadline từ ước lượng sơ bộ của nguồn gốc. Các giả định UI/hold time/rounding có phương án đề xuất thống nhất nhưng vẫn OPEN, xem [Open Questions](../management/OPEN_QUESTIONS.md).
