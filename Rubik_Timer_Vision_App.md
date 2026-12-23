# Rubik Timer Vision App

**Đề xuất kỹ thuật và lộ trình phát triển · 22/12/2026 · Mục tiêu đầu tiên v0.1.0**

Người chơi có thể mở web, nhận scramble 3×3, bấm giờ, xem thành tích và tiếp tục luyện tập khi mất mạng. Ứng dụng lưu dữ liệu trên thiết bị. Đăng nhập, đồng bộ và phân tích video được bổ sung ở các giai đoạn sau.

**Công nghệ đề xuất cho MVP** gồm Svelte 5, TypeScript, Vite, cubing.js, Dexie.js và PWA. Logic đo giờ và thống kê chạy độc lập với giao diện. Các lựa chọn này dựa trên nhu cầu của timer. Hiệu năng thực tế cần được đo khi có bản chạy thử.

## 1. Phạm vi v0.1.0

| Nhóm | Người chơi có thể làm gì? | Điều kiện nghiệm thu |
|---|---|---|
| Bấm giờ | Giữ rồi thả Space hoặc chạm giữ rồi nhả, nhấn lần nữa để dừng | Thả sớm hủy chuẩn bị. Mỗi lượt chỉ lưu một lần |
| Scramble | Xem công thức 3×3 và hình 2D, sao chép hoặc đổi công thức | Hình, công thức và lịch sử cùng mô tả một trạng thái |
| Inspection | Bật hoặc tắt 15 giây quan sát, nghe cảnh báo ở giây 8 và 12 | Tính hình phạt theo thời gian thực tế khi bắt đầu giải |
| Kết quả | Xem thời gian gốc, thêm hoặc bỏ +2 và DNF, xóa và hoàn tác | Chỉnh hình phạt giữ nguyên thời gian gốc |
| Session | Tạo, đổi tên, chuyển phiên và xem lịch sử riêng | Đổi phiên không làm lẫn kết quả |
| Thống kê | Xem Single, Mo3, Ao5, Ao12, Ao100 và kỷ lục cá nhân (PB) | Sửa hoặc xóa lượt giải cập nhật cả chỉ số hiện tại và PB |
| Lưu trữ | Mở lại ứng dụng, xuất và nhập bản sao JSON | Khôi phục đúng phiên, thứ tự, scramble, thời gian và hình phạt |
| Giao diện | Dùng Dark Mode và Focus Mode trên máy tính, điện thoại | Khi giải, đồng hồ dễ đọc và bảng phụ tự ẩn |
| Offline | Mở lại ứng dụng sau khi tài nguyên đã được lưu vào bộ nhớ đệm | Khi ngắt mạng vẫn sinh được scramble mới, bấm giờ và lưu kết quả |

**Để sau MVP** gồm nhập dữ liệu csTimer/CSV, nhiều loại puzzle, dashboard nâng cao, tài khoản, thi đấu trực tuyến, thiết bị ngoài, camera và AI.

## 2. Lựa chọn công nghệ

| Thành phần | Đề xuất | Lý do và giới hạn |
|---|---|---|
| Frontend | Svelte 5 + TypeScript strict + Vite | Giao diện tương tác gọn, dễ tách logic lõi. Cần thử tích hợp cubing.js sớm |
| Trạng thái | Svelte Runes | Quản lý trạng thái hiển thị và giá trị dẫn xuất. Timer tự quản lý các chuyển trạng thái hợp lệ |
| UI | Tailwind CSS, shadcn-svelte, Lucide Svelte | Dùng component có sẵn cho hộp thoại và menu. Dùng CSS và Svelte transitions cho hiệu ứng |
| Bấm giờ | TypeScript thuần, Keyboard Events, Pointer Events, High Resolution Time | Giữ đường xử lý đầu vào ngắn, đo thời gian độc lập với tốc độ khung hình |
| Rubik | cubing.js | Sinh scramble, xử lý ký hiệu và mô phỏng trạng thái. Kiểm tra hỗ trợ 2D theo puzzle |
| Dữ liệu | IndexedDB qua Dexie.js | Truy vấn lịch sử theo phiên, hỗ trợ index và nâng cấp schema |
| Offline | vite-plugin-pwa, Workbox, Cache Storage | Lưu tài nguyên giao diện, font và các module sinh scramble cần thiết |
| Thống kê | TypeScript thuần | Dễ kiểm thử các quy tắc DNF, +2, trung bình và PB |
| Biểu đồ sau MVP | Apache ECharts | Tải theo nhu cầu ở Dashboard. Cân nhắc uPlot nếu biểu đồ lớn gặp vấn đề |
| Kiểm thử | Vitest, fast-check, Playwright | Kiểm tra thuật toán, trường hợp biên và luồng sử dụng trên trình duyệt |
| Phát triển | pnpm, ESLint, Prettier, GitHub Actions | Tự động kiểm tra kiểu, quy chuẩn code, test và build |
| Triển khai | Cloudflare Pages | Phục vụ bản build tĩnh, MVP chưa cần máy chủ ứng dụng |

### Các lựa chọn có thể xem xét lại

- **Svelte 5 và React/Vue.** Cả ba đều đáp ứng được timer. Ưu tiên Svelte vì có sẵn cơ chế phản ứng và chuyển cảnh phù hợp giao diện này. Độ chính xác phụ thuộc cách ghi mốc thời gian. Chưa có benchmark chứng minh framework nào đo giờ tốt hơn.
- **Vite và SvelteKit.** Dùng Vite cho ứng dụng chạy chủ yếu trên thiết bị. Xem xét SvelteKit khi cần trang hồ sơ công khai, chia sẻ thành tích hoặc SEO.
- **Dexie và SQLite WASM.** Thử Dexie với 100.000 lượt giải trước khi cân nhắc chi phí tích hợp SQLite WASM.
- **Web Workers và WASM.** Chuyển xử lý lịch sử lớn, nhập file hoặc phân tích video sang worker khi đo được hiện tượng nghẽn. Chỉ bổ sung WASM nếu có lợi ích thực tế.

## 3. Thiết kế luồng bấm giờ

1. Khóa phiên và scramble đang hiển thị khi người dùng bắt đầu lượt. Chỉ cho phép bắt đầu khi scramble đã sẵn sàng.
2. Giữ Space hoặc chạm giữ để chuyển từ chờ sang chuẩn bị. Đồng hồ chuyển đỏ, sau đó chuyển xanh và báo sẵn sàng khi đủ thời gian giữ.
3. Thả để bắt đầu giải. Nếu bật Inspection, lần thả đầu bắt đầu quan sát. Người chơi giữ và thả lần nữa để bắt đầu giải. Thời gian quan sát vẫn chạy trong lần giữ này.
4. Nhấn để dừng. Ghi mốc kết thúc ngay, hiển thị kết quả và lưu đúng một bản ghi. Bỏ qua lần nhả phím hoặc nhả tay dùng để kết thúc.
5. Sau khi lưu thành công, cập nhật thống kê và chuyển sang scramble đã sinh trước. Nếu ghi lỗi, giữ kết quả trên màn hình và cho phép thử lưu lại với cùng ID.

### Đo thời gian và xử lý sự kiện

- Dùng hiệu hai mốc bắt đầu và kết thúc cùng hệ quy chiếu. Ưu tiên `event.timeStamp` cho cặp sự kiện đầu vào tương thích. Dùng `performance.now()` cho đồng hồ đang chạy và nguồn thời gian dự phòng đã kiểm tra.
- `requestAnimationFrame()` chỉ cập nhật số hiển thị. Không cộng thời gian theo số khung hình hay số lần callback được gọi.
- Lưu thời lượng gốc theo mili giây, tách riêng quy tắc hiển thị và làm tròn. Ba chữ số thập phân không bảo đảm sai số phần cứng dưới 1 ms.
- Bỏ qua phím lặp, thao tác trong ô nhập và chạm phụ. Xử lý mất focus, hủy chạm và chuyển tab. Đề xuất hủy trạng thái chuẩn bị khi mất focus và yêu cầu xác nhận nếu lượt đang chạy bị gián đoạn.
- Dùng Web Audio API cho âm báo. Có thể bổ sung Screen Wake Lock trên thiết bị hỗ trợ.

### Quy ước Inspection đề xuất cho chế độ luyện tập

| Thời gian từ lúc bắt đầu quan sát đến lúc bắt đầu giải | Hình phạt |
|---|---|
| Dưới 15.000 ms | Không phạt |
| Từ 15.000 đến dưới 17.000 ms | +2 giây |
| Từ 17.000 ms | DNF |

Cảnh báo bằng cả màu và chữ. Kiểm thử các mốc 14.999, 15.000, 16.999 và 17.000 ms. Đối chiếu quy định WCA hiện hành trước khi công bố chế độ thi đấu.

## 4. Kiến trúc và dữ liệu

```mermaid
flowchart TD
    A["Bàn phím hoặc cảm ứng"] --> B["Bộ chuyển đổi đầu vào"]
    B --> C["Timer Engine"]
    D["Scramble Engine"] --> E["Quản lý lượt giải"]
    C --> E
    E --> F["Kho dữ liệu Dexie"]
    F --> G[("IndexedDB")]
    F --> H["Thống kê"]
    H --> I["Giao diện Svelte"]
    C --> I
    F -.-> J["Đồng bộ cloud"]
    K["Phân tích video"] -.-> E
```

### Cấu trúc mã nguồn khởi đầu

```text
rubik-timer-vision/
├── apps/web/                # Giao diện, trạng thái hiển thị và PWA
├── packages/
│   ├── timer-core/          # Đồng hồ, inspection và trạng thái
│   ├── cube-engine/         # Tích hợp cubing.js
│   ├── statistics/          # Thuật toán và quy tắc tính điểm
│   └── database/            # Dexie, schema và import/export
├── docs/                    # Yêu cầu, kiến trúc, kiểm thử
├── .github/workflows/
└── pnpm-workspace.yaml
```

Đây là cấu trúc đề xuất. Có thể giữ bộ chuyển đổi bàn phím và cảm ứng trong ứng dụng web đến khi cần dùng chung với thiết bị khác.

### Mô hình dữ liệu tối thiểu

| Đối tượng | Trường chính |
|---|---|
| Session | id, name, puzzleType, createdAt, updatedAt |
| Solve | id, sessionId, puzzleType, scramble, durationMs, penalty, inspectionMs, source, solvedAt, updatedAt, deletedAt |
| Settings | key, value |
| Bản sao JSON | schemaVersion, exportedAt, sessions, solves, settings |

- Dùng UUID cho phiên và lượt giải. Đánh index theo cặp `[sessionId+solvedAt]`. Dùng ID để phân biệt các bản ghi trùng thời điểm.
- `durationMs` lưu thời gian gốc. `penalty` nhận NONE, PLUS2 hoặc DNF trong MVP. DNF được xử lý riêng khi xếp hạng, không ghi thành 0.
- `source` mô tả nguồn đo giờ như KEYBOARD, TOUCH, MANUAL, STACKMAT hoặc SMART_CUBE. Khi camera chỉ phân tích lượt bấm bằng Space, nguồn vẫn là KEYBOARD. Gắn video và phân tích riêng theo `solveId`.
- Kiểm tra phiên bản, kiểu dữ liệu, liên kết phiên và ID trùng trước khi nhập. Hiển thị bản xem trước rồi ghi trong một giao dịch để tránh nhập dở dang.
- IndexedDB có thể mất khi xóa dữ liệu trang hoặc khi trình duyệt thu hồi dung lượng. Cung cấp sao lưu JSON ngay từ bản đầu.

## 5. Quy tắc thống kê

| Chỉ số | Quy tắc đề xuất |
|---|---|
| Single | Thời gian gốc cộng hình phạt hoặc DNF |
| Mo3 | Trung bình 3 lượt liên tiếp. Có DNF thì kết quả là DNF |
| Ao5 | Bỏ 1 lượt nhanh nhất và 1 lượt chậm nhất, tính trung bình 3 lượt còn lại |
| Ao12 | Bỏ 1 lượt mỗi đầu, tính trung bình 10 lượt còn lại |
| Ao100 | Quy ước luyện tập bỏ 5 lượt mỗi đầu, tính trung bình 90 lượt còn lại |
| Current | Cửa sổ gần nhất có đủ số lượt trong phiên |
| Best | Kết quả tốt nhất trong các cửa sổ hợp lệ cùng phạm vi |

Xếp DNF sau mọi kết quả hữu hạn. Nếu vẫn còn DNF sau khi cắt hai đầu thì trung bình là DNF. Khi nhiều kết quả bằng nhau, chỉ loại đúng số lượt quy định. Khi chưa đủ lượt, hiển thị dấu gạch ngang.

**Ví dụ Ao5.** Với 12,35 · 13,21 · 11,82 · 14,56 · 12,74 giây, bỏ 11,82 và 14,56. Trung bình của ba lượt còn lại là 12,7666… giây, hiển thị 12,77 giây khi làm tròn đến hai chữ số.

Khi thêm lượt, chỉ cập nhật cửa sổ liên quan. Khi sửa, xóa hoặc hoàn tác, tính lại các cửa sổ bị ảnh hưởng và kiểm tra lại PB. Dùng phép tính lại toàn bộ làm mốc đối chiếu trong test.

## 6. Giao diện và tính năng luyện tập

Trên desktop, đặt scramble phía trên, đồng hồ lớn ở giữa, các chỉ số ngay dưới. Lịch sử nằm bên trái, hình Rubik và thống kê bên phải. Trên điện thoại, ưu tiên vùng chạm và chuyển bảng phụ sang ngăn có thể mở riêng.

Dùng JetBrains Mono cho đồng hồ, Inter cho giao diện và chữ số có độ rộng cố định. Gợi ý nền `#0B0F19`, panel `#141A28`, chữ `#F8FAFC`, tím chủ đạo `#8B5CF6`. Kết hợp màu với chữ báo trạng thái để người chơi dễ nhận biết.

| Tính năng sau MVP | Giá trị cho người chơi |
|---|---|
| Personal Ghost | So sánh mỗi lượt với PB, Ao100 hoặc mốc tự chọn |
| Sub-X Progress | Theo dõi tỷ lệ dưới mục tiêu, chuỗi liên tiếp và khoảng cách đến mục tiêu |
| Báo cáo buổi tập | So sánh đầu và cuối buổi, độ phân tán, tỷ lệ DNF và +2 |
| Competition Mode | Mô phỏng vòng 5 lượt có Inspection và tổng kết |
| Time Machine | Xem PB và Ao100 tại một thời điểm trước đây |
| Manual Split | Đánh dấu Cross, F2L, OLL, PLL bằng phím tắt hoặc khi xem lại video |

## 7. Lộ trình và tiêu chí hoàn thành

| Mốc | Việc triển khai theo thứ tự | Kết quả cần đạt |
|---|---|---|
| 1 | Chốt quy tắc, vẽ giao diện desktop/mobile, thử cubing.js với Vite | Hiển thị được công thức và hình 3×3 từ cùng scramble |
| 2 | Tạo dự án, CI, Timer Engine, bàn phím và cảm ứng | Chạy liên tục nhiều lượt, không dừng hoặc lưu trùng |
| 3 | Ghép Inspection, scramble, session và IndexedDB | Tải lại trang vẫn xem được kết quả đúng phiên |
| 4 | Thêm thống kê, PB, chỉnh phạt, xóa và hoàn tác | Kết quả khớp bộ dữ liệu kiểm thử |
| 5 | Hoàn thiện JSON, PWA, Focus Mode, responsive và triển khai | Phát hành v0.1.0 sau khi kiểm tra offline và khôi phục dữ liệu |
| 6 | Dashboard, nhập csTimer, puzzle mới và chế độ luyện tập | So sánh tiến bộ qua nhiều buổi |
| 7 | Đồng bộ tài khoản nếu có nhu cầu | Thử hai thiết bị cùng sửa dữ liệu khi offline rồi kết nối lại |
| 8 | Quay, phát lại video và đánh dấu giai đoạn thủ công | Xác định được quan hệ giữa thời gian trên video và đồng hồ |
| 9 | Nhận diện, tái dựng chuỗi xoay và phân tích | Đo kết quả trên video đã gán nhãn trước khi mở rộng |

Ước lượng sơ bộ cho một người làm bán thời gian là khoảng 8 tuần cho timer và các tính năng luyện tập ban đầu, 2 tuần cho cloud và 2 tuần cho quay, phát lại và đánh dấu thủ công. Chưa tính nghiên cứu AI. Các mốc nghiệm thu quan trọng hơn lịch ước lượng.

### Kiểm thử trước phát hành

- [ ] Vitest kiểm tra chuyển trạng thái, giữ phím thiếu thời gian, phím lặp và các ngưỡng Inspection.
- [ ] fast-check đối chiếu thống kê sau chuỗi thêm, sửa, xóa, hoàn tác với kết quả tính lại từ đầu.
- [ ] Playwright kiểm tra bấm giờ, chuyển phiên, tải lại, nhập và xuất JSON trên Chromium, Firefox và WebKit.
- [ ] Thử cảm ứng, âm báo, chuyển ứng dụng và mất mạng trên điện thoại thật.
- [ ] Kiểm tra bản build khi offline, gồm cả worker sinh scramble. Hoãn cập nhật PWA trong lúc đang giải.
- [ ] Mô phỏng đầy dung lượng, file sai phiên bản, bản ghi trùng và lỗi ghi dữ liệu.
- [ ] Đo ở 10.000 và 100.000 lượt, ghi rõ thiết bị, trình duyệt, trạng thái cache và số lần chạy.

### Mục tiêu hiệu năng ban đầu

| Chỉ số | Mục tiêu thử nghiệm |
|---|---|
| Mở lại khi đã cache | Dưới 500 ms |
| Từ lần mở đầu đến khi có thể giải | Dưới 2 giây trên cấu hình thử nghiệm |
| Độ trễ phần mềm từ mốc sự kiện đến khi xử lý | P95 dưới 10 ms |
| Ghi một lượt vào IndexedDB | P95 dưới 50 ms |
| Cập nhật Ao5 và Ao12 | Dưới 5 ms |
| JavaScript tải ban đầu | Dưới 200 KB gzip, báo cáo riêng phần tải sau |

P95 dưới 50 ms nghĩa là ít nhất 95% mẫu có thời gian dưới 50 ms. Các con số trên là mục tiêu, chưa có kết quả đo. Cần tính cả thời gian sinh scramble đầu tiên khi đo khả năng sẵn sàng bấm giờ.

## 8. Mở rộng cloud, phần cứng và camera

### Cloud và thiết bị ngoài

Ưu tiên thử Supabase Auth, PostgreSQL và Row Level Security khi cần hồ sơ và chia sẻ thành tích. Xây dựng hàng đợi thay đổi local, đồng bộ có thể thử lại, xử lý xóa và xung đột. Nếu chỉ cần đồng bộ lịch sử, so sánh với Dexie Cloud trước khi quyết định.

Thiết kế bộ chuyển đổi cho Stackmat qua Web Audio API và AudioWorklet, Smart Cube qua Web Bluetooth. Kiểm tra từng thiết bị và trình duyệt trước khi công bố hỗ trợ.

### Phân tích sau khi giải

1. **Ghi và xem lại.** Xin quyền camera khi người chơi bật tính năng. Dùng MediaDevices và MediaRecorder, lưu video cục bộ bằng OPFS hoặc Blob trong IndexedDB. Gắn video với lượt giải qua ID.
2. **Đồng bộ thời gian.** Ghi mốc bắt đầu và kết thúc giải tương đối với video. Đo độ lệch thực tế. Khoảng cách giữa các sự kiện trả dữ liệu của MediaRecorder có thể thay đổi nên không dùng số đoạn video để suy ra thời lượng.
3. **Tạo dữ liệu chuẩn.** Gán nhãn bước xoay, thời điểm và giai đoạn CFOP trên video. Tách tập đánh giá theo người chơi, góc quay và điều kiện ánh sáng.
4. **Thử nhận diện.** Nghiên cứu Python, OpenCV và PyTorch. Đánh giá khả năng tái dựng chuỗi xoay khi tay che khuất, chuyển hướng khối hoặc xoay nhanh. Chưa chốt mô hình.
5. **Kiểm tra chuỗi.** Dùng cubing.js mô phỏng từ scramble ban đầu. Trạng thái cuối đã giải là một phép kiểm tra hữu ích nhưng nhiều chuỗi khác nhau có thể dẫn đến cùng trạng thái.
6. **Báo cáo.** Hiển thị thời gian Cross, F2L, OLL, PLL, khoảng dừng và TPS. Công bố quy ước đếm bước và mẫu số thời gian. Đánh dấu các đoạn thiếu tin cậy để người dùng sửa.

Ưu tiên thử ONNX Runtime Web với WebGPU hoặc WASM trên thiết bị. Chỉ cân nhắc dịch vụ Python/FastAPI khi hiệu năng máy người dùng chưa đáp ứng và người dùng đồng ý tải video lên. Đo tỷ lệ tái dựng đúng cả lượt, sai số mốc thời gian, sai số số bước và độ trễ phân tích trước khi chọn cách triển khai.

## 9. Tài liệu tham khảo

- [Svelte 5 và quản lý trạng thái](https://svelte.dev/docs/svelte/stores)
- [MDN về performance.now()](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now)
- [MDN về Event.timeStamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp)
- [cubing.js về sinh scramble](https://js.cubing.net/cubing/scramble/)
- [cubing.js về mô hình 2D và 3D](https://js.cubing.net/cubing/twisty/)
- [Dexie.js](https://dexie.org/)
- [Vite PWA](https://vite-pwa-org.netlify.app/)
- [MDN về MediaRecorder và sự kiện dataavailable](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/dataavailable_event)
