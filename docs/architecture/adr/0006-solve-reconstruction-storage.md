# ADR-0006 — Lưu tái hiện lượt giải smart cube (IndexedDB v2)

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Accepted — chủ dự án chốt trong phiên làm việc 2027-01-02 (bảng riêng, tùy chọn gyro, báo lỗi khi resync, gyro tách file nén) |
| Last Updated | 2027-01-02 |
| Related Documents | [Data Model](../DATA_MODEL.md#solve-reconstruction--indexeddb-v2-2027-01-02), [SRS](../../requirements/SRS.md#solve-reconstruction-2027-01-02), [ADR-0003](0003-local-database.md) |

## Context

Smart cube đã cho mỗi bước xoay và (tùy khối) gyro, nhưng chỉ giữ trong RAM để tính CFOP. Người dùng muốn xem lại lượt giải từng phần, kèm gyro, và ước lượng dung lượng khi lưu hết.

## Decision

- Bảng riêng `reconstructions` (khóa `solveId`) qua `version(2)` của Dexie; không thêm trường vào `Solve`, không có hàm migrate dữ liệu.
- Ghi trong cùng transaction tạo `Solve`; bản ghi không hợp lệ bị bỏ, không chặn lưu lượt.
- Gyro tùy chọn (mặc định tắt), ~30 Hz, quaternion int16; khối không có gyro lưu `UNSUPPORTED`.
- Resync/FACELETS lệch trong lượt → không lưu, báo lỗi; không đoán bù.
- Backup JSON v1 chỉ kèm bước (ô tick); bản đầy đủ có gyro xuất thành file gzip riêng bằng `CompressionStream`/`DecompressionStream` có sẵn trong trình duyệt (không thêm dependency).

## Alternatives Considered

Nhúng vào `Solve`: làm nặng mọi truy vấn lịch sử/thống kê và backup chính. Bảng theo từng bước (`Move`): nhiều hàng, chậm khi xuất/xóa. Typed array nhị phân trong DB: gọn hơn ~2× cho gyro nhưng phải chuyển đổi khi xuất JSON; chưa cần ở quy mô hiện tại. Thư viện nén (pako/fflate): không cần vì API nén có sẵn.

## Consequences

File backup có `reconstructions[]` không mở được bằng bản build cũ (envelope strict); bỏ tick để tạo file tương thích. Không có bản tái hiện nào thì backup giữ nguyên dạng cũ. Trình duyệt thiếu `CompressionStream` (Safari < 16.4, Firefox < 113) báo lỗi khi xuất/nhập file gyro. Tần số gyro thật và dung lượng trên thiết bị chưa đo.
