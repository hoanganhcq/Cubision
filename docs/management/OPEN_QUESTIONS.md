# Open Questions — sổ quyết định chưa chốt

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | OPEN — không có quyết định nào được ghi user-approved |
| Last Updated | 2026-12-22 |
| Related Documents | [PRD](../product/PRD.md), [SRS](../requirements/SRS.md), [ADRs](../architecture/adr/0001-frontend-framework.md), [Review](DOCUMENTATION_REVIEW.md) |

## Cách sử dụng

Không câu hỏi nào chặn hoàn thành tài liệu Phase 0. “Blocking” dưới đây là chặn nghiệm thu mốc liên quan hoặc public release, không phải yêu cầu dừng toàn bộ công việc độc lập. Các tài liệu dùng Recommended Option như **PROP**, không giả làm đã duyệt. Người quyết định dự kiến: chủ sản phẩm/người dùng; technicalspike cung cấp bằng chứng, không tự phê duyệt thay. Khi chốt ghi ngày, người quyết định/bằng chứng, option và impactdocs/tests. Future không chặn timerMVP.

## OQ-001 — Tên thương hiệu chính thức?

| Trường | Nội dung |
|---|---|
| ID | OQ-001 |
| Question | Tên thương hiệu chính thức? |
| Context | Tên hiện tại mang tính mô tả; chưa kiểm tra thương hiệu hoặc pháp lý. |
| Available Options | Giữ tên dự án / chọn thương hiệu mới |
| Recommended Option | Giữ Rubik Timer Vision App ở Phase 0. |
| Reason | Không chặn đặc tả; kiểm tra trademark trước phát hành công khai. |
| Impact | README, UI và release assets |
| Priority | P2 |
| Blocking/Non-blocking | Không chặn Phase 0/M01; cần chốt trước branding công khai |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-002 — Ngôn ngữ UI mặc định và phạm vi dịch?

| Trường | Nội dung |
|---|---|
| ID | OQ-002 |
| Question | Ngôn ngữ UI mặc định và phạm vi dịch? |
| Context | Yêu cầu tiếng Việt áp dụng tài liệu; ngôn ngữ sản phẩm chưa được chốt. |
| Available Options | Tiếng Việt / tiếng Anh / đa ngôn ngữ ngay |
| Recommended Option | Tiếng Việt; schema MVP chỉ có locale vi. |
| Reason | Không tạo menu chọn ngôn ngữ khi chưa có bản dịch. |
| Impact | Settings, nội dung UI, accessibility |
| Priority | P1 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước M02/M12 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-003 — Hold duration mặc định và khoảng cho phép?

| Trường | Nội dung |
|---|---|
| ID | OQ-003 |
| Question | Hold duration mặc định và khoảng cho phép? |
| Context | Nguồn gốc chưa chốt số mili giây. |
| Available Options | 300 ms / 500 ms / cấu hình khác |
| Recommended Option | 300 ms; khoảng 0…1000 ms, bước 50 ms. |
| Reason | Có bước chuẩn bị rõ; đây là giả thuyết cần kiểm thử trải nghiệm. |
| Impact | Timer, input, settings và fixtures |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước nghiệm thu M03/M04 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-004 — Hiển thị 2 hay 3 chữ số thập phân mặc định?

| Trường | Nội dung |
|---|---|
| ID | OQ-004 |
| Question | Hiển thị 2 hay 3 chữ số thập phân mặc định? |
| Context | Độ chi tiết hiển thị không phải độ chính xác phần cứng. |
| Available Options | 2 chữ số / 3 chữ số / thay theo trạng thái |
| Recommended Option | Mặc định 2, tùy chọn hiển thị 3; score không đổi. |
| Reason | Giữ đồng hồ dễ đọc; raw vẫn lưu theo ms. |
| Impact | UI, Settings và Test Cases |
| Priority | P1 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước M12 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-005 — Scoring và làm tròn theo profile nào?

| Trường | Nội dung |
|---|---|
| ID | OQ-005 |
| Question | Scoring và làm tròn theo profile nào? |
| Context | Chưa chốt độ lượng tử Single trước phép tính mean/average. |
| Available Options | Single truncate cs rồi mean half-up / tính mean trên raw / nhiều profile |
| Recommended Option | Single truncate cs, mean và average half-up cs. |
| Reason | Minh bạch, gần WCA 9f1 dưới 10 phút; không tuyên bố tuân thủ toàn bộ WCA. |
| Impact | BR-008, statistics, PB và interoperability |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước M10/M11 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-006 — Phím dừng và nguồn input hỗn hợp?

| Trường | Nội dung |
|---|---|
| ID | OQ-006 |
| Question | Phím dừng và nguồn input hỗn hợp? |
| Context | Any-key có thể dừng nhầm khi thao tác các controls. |
| Available Options | Space và primary pointer vùng timer / any-key / cấu hình riêng |
| Recommended Option | Space hoặc primary pointer trong vùng timer; một owner cho chu kỳ hold. |
| Reason | Tránh nhập liệu làm dừng; chặn stop-up rearm. |
| Impact | Input adapter, UX và ownership tests |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước nghiệm thu M04 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-007 — Chuyển tab hoặc sleep có tự DNF không?

| Trường | Nội dung |
|---|---|
| ID | OQ-007 |
| Question | Chuyển tab hoặc sleep có tự DNF không? |
| Context | Browser có thể bỏ sự kiện; clock xuyên sleep khác nhau theo nền tảng. |
| Available Options | Tiếp tục + cờ + review / tự DNF / hủy lượt |
| Recommended Option | Tiếp tục khi process sống, gắn interrupted; stop rồi chọn lưu có cờ hoặc discard; clock-invalid chỉ discard. |
| Reason | Không suy người chơi thất bại từ một browser event. |
| Impact | FSM, errors, data flags và mobile UAT |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước M04/M08 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-008 — Delete và Undo có timeout/phạm vi nào?

| Trường | Nội dung |
|---|---|
| ID | OQ-008 |
| Question | Delete và Undo có timeout/phạm vi nào? |
| Context | Cần phục hồi được nhưng chưa có yêu cầu màn hình thùng rác. |
| Available Options | 10 giây latest-only / 30 giây / trash UI dài hạn |
| Recommended Option | Soft-delete, Undo latest-only 10 giây, token RAM, không purge trong MVP. |
| Reason | Có Undo và backup tombstone mà không thêm màn hình chưa cần. |
| Impact | Data, revisions, UX và delete tests |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước nghiệm thu M08 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-009 — Phạm vi Personal Best?

| Trường | Nội dung |
|---|---|
| ID | OQ-009 |
| Question | Phạm vi Personal Best? |
| Context | Nguồn nói PB nhưng chưa xác định xuyên session. |
| Available Options | Theo session+puzzle / toàn bộ puzzle / cả hai |
| Recommended Option | Theo session+puzzle 333; ties không New PB; derive từ active history. |
| Reason | Không trộn ngầm các buổi tập; có cửa sổ giải thích được. |
| Impact | PB, UI và statistics fixtures |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước M11 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-010 — Theme và Focus Mode mặc định?

| Trường | Nội dung |
|---|---|
| ID | OQ-010 |
| Question | Theme và Focus Mode mặc định? |
| Context | Palette dark gợi ý chưa phải sở thích người dùng được xác nhận. |
| Available Options | System / dark / light; Focus bật hoặc tắt |
| Recommended Option | Theme system, Focus tắt; Running tạm ẩn panel phụ. |
| Reason | Tôn trọng hệ điều hành, vẫn thấy navigation khi mới dùng. |
| Impact | UX, Settings và component tests |
| Priority | P1 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt M02/M12 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-011 — Cloud sync và ownership theo chiến lược nào?

| Trường | Nội dung |
|---|---|
| ID | OQ-011 |
| Question | Cloud sync và ownership theo chiến lược nào? |
| Context | Không thuộc MVP; Supabase chỉ là đề xuất, chưa có conflict policy. |
| Available Options | Supabase custom sync / Dexie Cloud / tiếp tục local-only |
| Recommended Option | Chưa chọn dịch vụ; giữ local và nghiên cứu xung đột hai thiết bị trước v0.4.0. |
| Reason | RLS không tự giải quyết merge conflict; tránh thêm dịch vụ chưa cần. |
| Impact | Future migration, outbox, auth, tombstone và consent |
| Priority | Future |
| Blocking/Non-blocking | Không chặn MVP; chặn thiết kế cloud v0.4.0 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-012 — Exact toolchain versions và cubing 333/2D/offline khả thi không?

| Trường | Nội dung |
|---|---|
| ID | OQ-012 |
| Question | Exact toolchain versions và cubing 333/2D/offline khả thi không? |
| Context | Chưa có package manifest hoặc spike; đọc API chưa chứng minh interoperability. |
| Available Options | Pin phiên bản tương thích ở M01 / pin bộ đã kiểm / đổi giải pháp nếu spike thất bại |
| Recommended Option | Pin exact versions tại M01; spike worker/2D/cache ở M06, ưu tiên giữ stack. |
| Reason | Không đoán peer compatibility hoặc hứa initial bundle 200 KiB. |
| Impact | M01, M06, PWA, licenses và bundle |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chặn nghiệm thu M06 và release |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-013 — Browser/device matrix và thiết bị đo nào sẵn có?

| Trường | Nội dung |
|---|---|
| ID | OQ-013 |
| Question | Browser/device matrix và thiết bị đo nào sẵn có? |
| Context | Chưa có danh sách thiết bị thực tế hoặc hardware latency reference. |
| Available Options | Ba engine desktop + Android/iOS thật / thu hẹp support claims |
| Recommended Option | Dùng matrix Test Plan; ghi exact version/hardware khi thực thi. |
| Reason | Emulation không chứng minh touch/sleep/PWA trên iOS; không bảo đảm không có cơ sở. |
| Impact | NFR performance, compatibility và release gates |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước M14/M16/M17 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-014 — License dự án và điều kiện public release?

| Trường | Nội dung |
|---|---|
| ID | OQ-014 |
| Question | License dự án và điều kiện public release? |
| Context | Thư mục chưa có Git, remote, license hoặc hosting. |
| Available Options | MIT / Apache-2.0 / private; chọn hosting sau |
| Recommended Option | Chưa áp license; rà dependency/font licenses và quyết định của chủ sở hữu trước public. |
| Reason | Không tự cấp phép hoặc xuất bản thay người dùng. |
| Impact | Pháp lý, repo, assets, CI và hosting |
| Priority | P1 |
| Blocking/Non-blocking | Không chặn Phase 0/M01; chặn public release M17 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-015 — Consent/retention cho video, upload và training?

| Trường | Nội dung |
|---|---|
| ID | OQ-015 |
| Question | Consent/retention cho video, upload và training? |
| Context | Vision là Future; video có thể chứa thông tin riêng tư. |
| Available Options | Local-only / opt-in server / hybrid; consent training riêng |
| Recommended Option | Local mặc định, mic tắt; upload opt-in riêng; không training mặc định. |
| Reason | Quyền camera không đồng nghĩa được tải video lên hoặc huấn luyện. |
| Impact | Future privacy, storage, chi phí và dataset |
| Priority | Future |
| Blocking/Non-blocking | Không chặn MVP; chặn capture/dataset từ v0.5.0 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-016 — Ưu tiên EVENT hay DISPATCH clock mode?

| Trường | Nội dung |
|---|---|
| ID | OQ-016 |
| Question | Ưu tiên EVENT hay DISPATCH clock mode? |
| Context | Timestamp event giảm ảnh hưởng queue nhưng phải xác minh origin và precision. |
| Available Options | EVENT sau kiểm chứng, fallback trước arm / DISPATCH luôn |
| Recommended Option | EVENT chỉ trên nền tảng đã xác minh; nếu không chọn DISPATCH trước attempt. |
| Reason | Không trộn endpoints; clockSource và diagnostics giúp giải thích phép đo. |
| Impact | Timer core, input, benchmark và schema |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước nghiệm thu M03/M04 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-017 — Giới hạn backup, conflict và tombstone?

| Trường | Nội dung |
|---|---|
| ID | OQ-017 |
| Question | Giới hạn backup, conflict và tombstone? |
| Context | Nguồn chưa chốt giới hạn file/count hoặc chiến lược clone. |
| Available Options | 128 MiB/100000 solves/1000 sessions + keep-local/clone / giới hạn khác |
| Recommended Option | Merge giữ local mặc định; clone toàn backup có xác nhận; không replace hoặc purge tombstone. |
| Reason | Bảo toàn dữ liệu và giới hạn bộ nhớ; merge lặp không nhân đôi. |
| Impact | BR-017/018, data model, UX và 100k tests |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt trước M13 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## OQ-018 — Lượt từ 10 phút có áp dụng WCA 9f2 không?

| Trường | Nội dung |
|---|---|
| ID | OQ-018 |
| Question | Lượt từ 10 phút có áp dụng WCA 9f2 không? |
| Context | WCA từ 10 phút ghi đơn vị giây; profile luyện tập centisecond khác quy định đó. |
| Available Options | Centisecond mọi thời lượng / ngưỡng WCA / nhiều profile |
| Recommended Option | Centisecond cho mọi duration tới 24 giờ; nói rõ không tương đương đầy đủ WCA. |
| Reason | Không đổi score/hiển thị âm thầm khi vượt 10 phút. |
| Impact | BR-008, Test Cases và claims sản phẩm |
| Priority | P0 |
| Blocking/Non-blocking | Không chặn Phase 0; chốt cùng OQ-005 trước M10 |
| Status | OPEN — chưa có câu trả lời/phê duyệt |

## Handoff

Ưu tiên chốt OQ-003/005/006/007/008/009/016/018 trước khi nghiệm thu logic; OQ-012/013/017 cần spike/measurement lúc triển khai; OQ-014 trước public release. Có thể giao M01 độc lập sau một yêu cầu mới, không tự bắt đầu từ báo cáo này. Xem [Roadmap](../product/ROADMAP.md) về dependency và trạng thái NOT STARTED.


### Bổ sung OQ-017 — backup lịch sử lớn

128 MiB và100000 solves là guard đề xuất, không bảo đảm mọi dataset100k nằm dưới giới hạn hoặc mobile đủ RAM. Trước M13 cần xác nhận có chấp nhận báo lỗi rõ ràng khi full export vượt guard hay cần backup phân phần theo spec riêng. Hiện không tự thêm tính năng chunked backup, không giới hạn/xóa lịch sử đang có để né vấn đề.

## OQ-021 — Tái hiện lượt giải: đo trên thiết bị thật và tương thích ngược

| Trường | Nội dung |
|---|---|
| ID | OQ-021 |
| Question | (1) Tần số gyro thật của GAN Gen2/Gen3/Gen4 và dung lượng mỗi lượt có khớp ước lượng (~0,5–1 KB bước, +2–4 KB gyro/15 s) không? (2) Có cần hạ mặc định ô "Kèm dữ liệu tái hiện" để file JSON mở được bằng bản build cũ không? (3) Có cần tái hiện cho Battle không? |
| Context | Đã triển khai [FR-RECON](../requirements/SRS.md#solve-reconstruction-2027-01-02) theo quyết định 2027-01-02; chỉ kiểm bằng GAN Gen4 giả lập trên Chromium. Envelope JSON của bản cũ là strict nên từ chối file có `reconstructions`. |
| Recommended Option | **PROP:** đo trên khối thật trước khi đổi giới hạn 30 Hz; giữ ô tick bật (bỏ trường khi không có dữ liệu); Battle để spec riêng. |
| Priority | P2 |
| Blocking/Non-blocking | Không chặn; cần trước khi báo nghiệm thu trên thiết bị thật |
| Status | OPEN |
