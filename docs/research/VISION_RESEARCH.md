# Vision Research — camera phổ thông, phân tích sau lượt giải

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Research direction — chưa có dataset, model, thí nghiệm hoặc benchmark |
| Last Updated | 2026-12-22 |
| Related Documents | [PRD](../product/PRD.md), [Roadmap](../product/ROADMAP.md), [SDD](../architecture/SDD.md), [Data Model](../architecture/DATA_MODEL.md), [Open Questions](../management/OPEN_QUESTIONS.md) |

## 1. Research question và phạm vi

Có thể suy ra chuỗi move, khoảng dừng và giai đoạn giải hữu ích từ **một camera thông thường** với độ tin cậy đủ để người dùng kiểm tra/sửa hay không? Chưa có bằng chứng trong dự án để trả lời có. Mục tiêu đầu là capture/replay và annotation thủ công, sau đó phân tích post-solve bất đồng bộ. Không yêu cầu real-time, không huấn luyện hoặc triển khai model trong Phase 0/MVP.

Tách ba bài toán: (a) thấy màu/pose ở frame, (b) suy ra move giữa frames, (c) kiểm tính khả thi/nhất quán của chuỗi. Đúng (a) không bảo đảm (b), trạng thái cuối solved không chứng minh chuỗi (b) đúng hoặc duy nhất.

## 2. Pipeline giả thuyết và uncertainty

```mermaid
flowchart TD
  Capture["Camera opt-in / local video"] --> Timeline["Decode frames + media timestamps + quality flags"]
  Timeline --> Detect["Cube / face / hand detection"]
  Detect --> Color["Stickers / color / pose hypotheses"]
  Color --> Temporal["Temporal move hypotheses + unknown gaps"]
  Temporal --> Sim["Cube state simulation from known scramble"]
  Sim --> Confidence["Sequence alternatives / confidence / abstain"]
  Confidence --> Review["Manual review corrections"]
  Review --> Metrics["CFOP / move count / TPS / pauses — convention versioned"]
```

Pipeline là mô hình nghiên cứu, không đã chọn model hoặc chứng minh khả thi. Kết quả có thể partial/unknown; không điền move tưởng tượng để tạo báo cáo hoàn chỉnh. Giữ nhiều hypothesis khi cần nhưng giới hạn compute theo benchmark, không yêu cầu beam search/phương pháp cụ thể từ bây giờ.

## 3. Các khó khăn Computer Vision

| Bài toán | Hạn chế một camera | Hướng thử nghiệm / failure mode cần đo |
|---|---|---|
| Cube detection | Khối nhỏ/di chuyển ra khung, nền giống màu, tay phủ phần lớn | Bounding box/segmentation, lost-track rate; yêu cầu framing guide |
| Face detection | Thấy tối đa một phần3 mặt; góc nghiêng làm sticker hẹp | Keypoints/face quadrilaterals, temporal consistency; không suy mặt khuất thành observation |
| Sticker/color recognition | Bóng tay, phản sáng, auto white balance; stickerless/stickered khác | Calibration tùy chọn, color space/learned features; report per-lighting/cube confusion |
| Cube pose estimation | Khối đối xứng, trục camera khác trục ký hiệu U/R/F | Geometric pose + orientation tracking; distinguish whole-cube rotation với layer turn |
| Hand occlusion | F2L/finger tricks che đúng tầng đang chuyển | Hand mask/occlusion labels, carry uncertainty; bỏ dự đoán khi không quan sát đủ |
| Motion blur/rolling shutter | Layer ở giữa chuyển động không tạo state rời rạc rõ | Chọn sharp frames, temporal windows, blur metric; đo tăng lỗi theo tốc độ |
| Lighting variation | Đèn nhấp nháy, glare, shadow và exposure tự động | Stratified data; calibration drift; không chỉ synthetic augmentation |
| FPS/fast turning | Move hoàn tất giữa hai frames; nominal FPS khác actual delivered | Dùng presentation timestamps; short gaps có thể chứa nhiều move không quan sát |
| Cube rotations/regrip | Toàn khối đổi hệ trục; move notation tương đối khác | Track x/y/z separately, preserve frame-of-reference; rotation count không cộng mặc định vào HTM |
| Temporal modeling | Frame model lỗi đơn lẻ lan sang sequence | Baseline rules/state tracker trước, sau đó sequence model nếu evidence; uncertainty propagation |
| Move recognition | Partial turns, U2 một hay hai U, simultaneous layers, cancellations | Annotation convention rõ; edit distance và exact accuracy, không chỉ frame classifier score |
| Reconstruction | Nhiều chuỗi cùng đầu/cuối, mặt khuất làm ambiguous | Kết hợp observations+scramble+simulation, báo alternate/unknown spans thay vì khẳng định duy nhất |

**Giới hạn thông tin:** một mặt khuất bị xoay rồi trả về giữa hai observation có thể không để lại dấu vết. Không thuật toán nào được mặc định có thể xác định mọi chuyển động chỉ từ frame không chứa thông tin. Scramble ban đầu cũng có thể người dùng trộn sai; cần initial-state check/ghi nhãn mismatch, không ép model khớp scramble bằng chuỗi bịa.

Ví dụ **ước tính hình học, không benchmark**:30fps cách nhau khoảng33.3ms;60fps16.7ms.Ở10TPS trung bình100ms/move,30fps chỉ khoảng3frames/move trước khi tính blur/occlusion/drop. Finger trick nhanh từng move có thể ngắn hơn nhiều; tăng FPS không tự khôi phục mặt bị che. Frame timestamp resolution không bằng độ chính xác boundary inference.

## 4. Scramble-based validation và cube state

Lưu exact canonical scramble+orientation+generator version trong Solve. Apply vào cube model để sinh state kỳ vọng; đối chiếu observation đầu, không dùng scramble như ground truth vô điều kiện. Move sequence candidate phải hợp notation/state, và state cuối solved là một check. Đánh giá cũng cần exact move sequence/time labels; một chuỗi khác cùng cuối vẫn có thể sai TPS/CFOP/pause.

Nếu initial state mismatch, output có status và không chấm người dùng “xoay sai” khi confidence thấp. Cho sửa scramble/orientation trong analysis record, không sửa scramble gốc của Solve âm thầm. Version analysis và provenance để tái lập model update.

## 5. CFOP segmentation, TPS, count và pauses

- CFOP không áp cho mọi người giải; không gán nhãn CFOP cho Roux/ZZ hoặc phương pháp chưa xác định. Chọn method explicit hoặc unknown.
- Cross/F2L/OLL/PLL boundary dựa cube state và convention chốt trước. Có last-slot skip, OLL/PLL skip, XCross, look-ahead, AUF và lỗi sửa lại; không chia thời lượng theo tỷ lệ dự đoán chủ quan.
- Đề xuất boundary là thời điểm state thỏa phase rồi giữ điều kiện tới phase tiếp theo; nếu state estimate uncertain, boundary interval thay vì timestamp giả chính xác. Quy tắc sửa sai/re-enter phase cần annotation guidelines riêng v0.9.
- Chốt move metric: HTM (R2 tính1, rotations x/y/z tách riêng); có thể xuất QTM riêng (R2 tính2). Không trộn convention giữa reports. TPS=moveCount/elapsedSolveSeconds, nói rõ include inspection/pause hay không; đề xuất không include inspection nhưng include pauses cho whole-solve TPS.
- Active TPS có pause-excluded denominator phải là metric khác, ghi threshold pause và confidence. Không lấy số frame không phát hiện move làm pause chắc chắn khi tay che.
- Rotation detection, regrip và pause distinction cần nhãn riêng. Cross/F2L/OLL/PLL analysis và recommendations chỉ dựa dữ liệu đủ tin cậy; hiển thị unknown khi reconstruction không hoàn chỉnh.

## 6. Dataset requirements và ground truth collection

1. Consent riêng cho ghi hình, dùng nghiên cứu, chia sẻ dataset, retention và quyền rút/xóa; video có thể chứa mặt, tay, giọng nói/nơi ở. Không mặc định thu video từ MVP.
2. Thu nhiều người/cỡ tay/cube màu/chất liệu/sticker, camera góc/độ phân giải/FPS, ánh sáng/nền, tốc độ và phương pháp. Thêm negative clips: không có cube, partial solve, drop frames, scrambled sai.
3. Ground truth ưu tiên hai annotator độc lập + adjudication; guidelines cho U2/whole rotations/partial moves/AUF, move onset/end và uncertainty spans. Dùng Smart Cube đồng bộ như công cụ gán nhãn tùy chọn, không biến thành điều kiện sử dụng sản phẩm. Ghi sai số sync Bluetooth/video và không mặc định telemetry cube hoàn hảo.
4. Annotation schema versioned: videoId/solveId, exact sequence, offsets và visible/occluded/uncertain, phases, initial/final state, annotator agreement. Giữ corrected/manual labels riêng model outputs.
5. Chia train/validation/test theo **người chơi, cube/device và recording session**, không chia frame ngẫu nhiên cùng video gây leakage. Held-out lighting/angles/speed; khóa test set trước tuning. Synthetic data chỉ phụ trợ, báo rõ domain gap.
6. Chưa đủ cơ sở định số video/person tối thiểu; pilot trước, báo learning curves/confidence intervals và failure slices rồi quyết quy mô. Không bịa dataset có sẵn hoặc công bố accuracy chưa đo.

## 7. Evaluation metrics và nghiên cứu gates

| Nhóm | Metric cần báo | Vì sao |
|---|---|---|
| Detection/pose/color | Precision/recall,IoU,keypoint/pose error,color confusion theo điều kiện | Localization tốt chưa chứng minh move sequence |
| Move recognition | Exact move accuracy, insertion/deletion/substitution và normalized edit distance | Bỏ sót move quan trọng hơn frame match dễ |
| Reconstruction | Tỷ lệ exact full-solve sequence và coverage, initial/final-state consistency | Solved-state pass không thay exact sequence |
| Timing/phases | MAE/p95 boundary error và uncertainty interval, phase confusion, skips đúng | Tránh hứa millisecond từ30fps |
| Count/TPS/pause/rotation | Move-count absolute error,TPS error,pause precision/recall,rotation counts | Convention/time denominator phải đi kèm |
| Confidence | Calibration/reliability plots, coverage-vs-error, abstention rate | Model được phép nói không biết, không chỉ chọn mẫu dễ |
| Runtime | End-to-end post-solve time,memory,battery/thermal,model+runtime download size | FPS inference đơn thuần không phản ánh toàn pipeline |

Gates đề xuất: capture/replay+sync trước; pilot labels/annotator agreement trước model; simple baseline trước temporal model; held-out test + privacy + local fallback trước beta. Chưa đặt threshold accuracy tùy tiện; chốt mục đích sử dụng và mức sai số chấp nhận bằng nghiên cứu ở từng phiên bản. Không chặn timer MVP vì gates R&D chưa đạt.

## 8. On-device, server-side và hybrid architecture

| Phương án | Lợi ích | Hạn chế / điều kiện |
|---|---|---|
| On-device | Video không rời máy, offline, không phí inference backend | GPU/CPU/RAM/battery khác nhau, model download lớn, operator/backend support; benchmark ONNX Web WASM/WebGPU thật |
| Server-side Python/OpenCV/PyTorch/FastAPI | Tooling nghiên cứu đầy đủ, phần cứng kiểm soát | Upload video nhạy cảm, network/cost/retention/auth, asyncjob/retry/cancel; explicit opt-in từng upload |
| Hybrid | Local quality check/annotation, chỉ gửi clip/đặc trưng khi user chọn | Feature vẫn có thể nhận dạng người dùng; consent, versioning, delete/cancel và security phức tạp hơn |

Đề xuất local-first capture/replay và manual analysis; ONNX Runtime Web backend WASM baseline, WebGPU feature detect nếu operator/model đủ support. Không chọn WebGPU-only; không giả WebAssembly hay WebGPU tương thích mọi thiết bị. WebCodecs không tự giải demux/container/codec support; Worker/OffscreenCanvas giúp tách luồng nhưng không bảo đảm throughput. Python/OpenCV/PyTorch chỉ công cụ nghiên cứu về sau, FastAPI chỉ nếu server thật cần; không có kiến trúc microservice bắt buộc.

OPFS phù hợp video lớn local nhưng chịu quota/eviction, xóa site data xóa video; Blob/IndexedDB là fallback cần đo. MediaRecorder timeslice/dataavailable không đúng nhịp cố định; không dùng số chunks×timeslice làm thời lượng. Dùng media presentation time và capture/solve offset calibration, lưu uncertainty/drift; record raw solve timer vẫn riêng.

## 9. Dữ liệu MVP cần lưu ngay — tối thiểu, không AI schema

UUID solve/session ổn định; puzzle333; exact canonical scramble; generator version; orientation; raw durationMs; penalty tách biệt; inspectionMs; source và clockSource; interrupted; solvedAtUTC; revision/updatedAt/deletedAt. Tất cả đã ở Data Model. Những dữ liệu này giúp gắn video/analysis về sau nhưng **không tái tạo được camera timeline từ solvedAt**.

Chưa lưu frame, move, phase, model weights, videoURL, device fingerprint hoặc userId trong MVP. Khi có recording bổ sung Video+SolveAnalysis/SolveSplit/Move theo migration riêng; preserve input measurement sourceKEYBOARD/TOUCH/MOUSE, analysis methodVISION/MANUAL riêng. Đừng đổi raw timer duration theo video AI; so sánh sai lệch như metric chất lượng.

## 10. Video privacy và user control

Camera xin quyền đúng lúc người dùng bật, tắt mặc định, mic tắt mặc định. Indicator ghi hình rõ, stop/cancel/xóa local riêng, storage estimate và backup video riêng khỏi JSON nhỏ. Upload là hành động explicit có preview phạm vi, đích, retention và chi phí nếu có; không upload sau update âm thầm. Xóa analysis không nhất thiết xóa Solve; xóa video có orphan cleanup được định nghĩa. Không dùng video huấn luyện vì người dùng chỉ đồng ý phân tích lượt cá nhân. Mọi policy/retention/consent exact là câu hỏi Future, chưa phê duyệt.

## 11. Sources và giới hạn xác minh

Đã truy cập **2026-12-22**:

- [MDN MediaRecorder dataavailable](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/dataavailable_event): timeslice không exact, Safari/Android có gián đoạn callback.
- [MDN WebCodecs](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API): API/codec context; không phải đã kiểm codec/device cụ thể.
- [MDN OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system): origin-private, quota và xóa site data.
- [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/): WASM và WebGPU backends; subset operator support với GPU, không suy được model cụ thể chạy.
- [cubing scramble](https://js.cubing.net/cubing/scramble/) và [twisty](https://js.cubing.net/cubing/twisty/): notation/state/scramble visualization là công cụ kiểm candidate, không có bằng chứng camera recognition của dự án.

Chưa thực hiện literature review học thuật có hệ thống, đánh giá dataset công khai/license, model comparison, benchmark inference, privacy legal review hoặc phỏng vấn người dùng. Các hạn chế single-camera là phân tích kỹ thuật, không là tỷ lệ lỗi quan sát được. Không có model/data/result nào được tạo trong Phase 0.
