# Requirements Traceability Matrix

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Design traceability — không phải test execution coverage |
| Last Updated | 2026-12-23 |
| Related Documents | [PRD](../product/PRD.md), [SRS](../requirements/SRS.md), [SDD](../architecture/SDD.md), [Data Model](../architecture/DATA_MODEL.md), [Test Cases](../testing/TEST_CASES.md), [Roadmap](../product/ROADMAP.md) |

## TASK 07 — GAN Smart Cube BLE (2026-12-26)

FR-TIMER-001…003, FR-SCRAMBLE-002, FR-INSPECTION-001, FR-IMPORT-001 / FR-EXPORT-001 → [smart-cube core](../../src/core/cube/smart-cube.ts), [TimerEngine](../../src/core/timer/timer-engine.ts), [GAN BLE adapter](../../src/adapters/bluetooth/gan-cube.ts), [controller](../../src/features/cube/smart-cube.svelte.ts), [backup schema](../../src/data/backup/schema.ts) → [smart-cube unit tests](../../tests/unit/smart-cube.test.ts), [smart-cube E2E](../../tests/e2e/smart-cube.spec.ts).

## TASK 05C.1 — Universal Import (2026-12-23)

FR-IMPORT-001/002 → [detect](../../src/data/backup/detect.ts), [CSV](../../src/data/backup/csv.ts), [selection](../../src/data/backup/selection.ts) → [unit/integration](../../tests/unit/universal-import.test.ts), [E2E](../../tests/e2e/universal-import.spec.ts). FR-EXPORT-001 → CSV text-escape marker. FR-PWA-001 → chạy lại Universal Import trong production offline.

## TASK 05C — 2026-12-23

FR-IMPORT-001/002, FR-EXPORT-001 → M13 → [backup](../../src/data/backup/) → [unit](../../tests/unit/backup.test.ts), [trình duyệt](../../tests/e2e/backup.spec.ts). FR-PWA-001/002 → M15 → [SW](../../src/sw.ts) → [offline](../../tests/e2e/production.spec.ts), [hai phiên bản](../../tests/e2e/update.spec.ts).

## TASK 05B — 2026-12-23

FR-SESSION-002 / FR-INSPECTION-001 → [chuyển phiên từ hộp thoại, kiểm tra scramble và nhấn một lần](../../tests/e2e/timer.spec.ts), [mốc inspection từ down](../../tests/unit/practice.test.ts).

M12 / FR-SETTINGS-001, FR-SETTINGS-002 → [Settings](../../src/ui/Settings.svelte), [repository](../../src/data/repositories.ts), [E2E](../../tests/e2e/settings.spec.ts), [visual](../../tests/e2e/visual.spec.ts).

## TASK 04 - 2026-12-23

M10–M11 / FR-STAT-001…003, FR-PB-001…002 → [engine](../../src/core/statistics.ts), [unit](../../tests/unit/statistics.test.ts), [E2E](../../tests/e2e/timer.spec.ts).

## TASK 03 - 2026-12-23

M07–M09 → [repository tests](../../tests/unit/storage.test.ts) và [Chromium](../../tests/e2e/timer.spec.ts). Không bao gồm backup/restore hoặc đồng bộ trực tiếp giữa tab.

## TASK 02 - 2026-12-23

FR-INSPECTION-001/002, FR-SCRAMBLE-001…003, BR-005…008 → [unit](../../tests/unit/practice.test.ts), [E2E](../../tests/e2e/timer.spec.ts). Phạm vi RAM, không nghiệm thu DB/offline.

## TASK 01 - 2026-12-23

FR-TIMER-001/002, FR-INPUT-001/002, NFR-RELIABILITY-002/003 → [engine](../../src/core/timer/timer-engine.ts)/[unit](../../tests/unit/timer-engine.test.ts). FR-TIMER-003, FR-INPUT-003 → [adapter](../../src/adapters/input/browser-timer.ts)/[E2E](../../tests/e2e/timer.spec.ts). TC-001…006 chỉ kiểm core/input RAM, chưa toàn bộ AC DB/scramble/inspection. Actual tại [Roadmap](../product/ROADMAP.md#task-01--core-timer-2026-12-23); bảng sau vẫn là design coverage.

## 1. Chuỗi truy vết

Goal→Story→FR/NFR→BR→Module→Entity→TC→Milestone. Goal/Story nguồn PRD; requirement/BR/UC nguồn SRS; tên module nguồn SDD; entity nguồn Data Model; TC nguồn Test Cases; M nguồn Roadmap. Backup Metadata là envelope, không cần persistence store; row liên quan pure core nêu Solve như input/output DTO, không ám chỉ core đọc DB. NFR cũng có đủ liên kết, không chỉFR.

## 2. Goal, Story, Requirement, Business Rule

| Requirement ID | Priority | Product Goal | User Story | Business Rules |
|---|---|---|---|---|
| FR-TIMER-001 | P0 | PG-01 | US-01 | BR-001, BR-002, BR-004 |
| FR-TIMER-002 | P0 | PG-01 | US-01 | BR-001, BR-003, BR-019 |
| FR-TIMER-003 | P0 | PG-01 | US-01 | BR-020 |
| FR-INPUT-001 | P0 | PG-01 | US-01 | BR-002, BR-003 |
| FR-INPUT-002 | P0 | PG-01 | US-02 | BR-003, BR-020 |
| FR-INPUT-003 | P0 | PG-04 | US-12 | BR-003, BR-024 |
| FR-SCRAMBLE-001 | P0 | PG-01 | US-04 | BR-022 |
| FR-SCRAMBLE-002 | P0 | PG-01 | US-04 | BR-022 |
| FR-SCRAMBLE-003 | P1 | PG-04 | US-04 | BR-022 |
| FR-INSPECTION-001 | P0 | PG-01 | US-03 | BR-001, BR-005 |
| FR-INSPECTION-002 | P0 | PG-04 | US-03 | BR-006 |
| FR-SOLVE-001 | P0 | PG-02 | US-05 | BR-019, BR-025 |
| FR-SOLVE-002 | P0 | PG-03 | US-05 | BR-007, BR-014 |
| FR-SOLVE-003 | P0 | PG-02 | US-05 | BR-015 |
| FR-SOLVE-004 | P0 | PG-02 | US-05 | BR-015, BR-025 |
| FR-SESSION-001 | P0 | PG-02 | US-06 | BR-016, BR-025 |
| FR-SESSION-002 | P0 | PG-02 | US-06 | BR-016, BR-022 |
| FR-STAT-001 | P0 | PG-03 | US-07 | BR-008, BR-009, BR-010 |
| FR-STAT-002 | P0 | PG-03 | US-07 | BR-008, BR-011, BR-012 |
| FR-STAT-003 | P0 | PG-03 | US-07 | BR-014 |
| FR-PB-001 | P0 | PG-03 | US-07 | BR-012, BR-013 |
| FR-PB-002 | P0 | PG-03 | US-07 | BR-012, BR-013, BR-014 |
| FR-SETTINGS-001 | P1 | PG-04 | US-10 | BR-002, BR-023 |
| FR-SETTINGS-002 | P1 | PG-04 | US-10 | BR-023, BR-024 |
| FR-STORAGE-001 | P0 | PG-02 | US-08 | BR-025 |
| FR-STORAGE-002 | P0 | PG-02 | US-08 | BR-019 |
| FR-STORAGE-003 | P0 | PG-02 | US-08 | BR-025 |
| FR-IMPORT-001 | P0 | PG-02 | US-09 | BR-017, BR-018, BR-026 |
| FR-IMPORT-002 | P0 | PG-02 | US-09 | BR-017, BR-018, BR-025 |
| FR-EXPORT-001 | P0 | PG-02 | US-09 | BR-018, BR-025 |
| FR-PWA-001 | P0 | PG-04 | US-11 | BR-021 |
| FR-PWA-002 | P0 | PG-04 | US-11 | BR-021 |
| NFR-PERF-001 | P0 | PG-04 | US-11 | BR-021, BR-022 |
| NFR-PERF-002 | P0 | PG-01 | US-01 | BR-004 |
| NFR-PERF-003 | P0 | PG-03 | US-07 | BR-014 |
| NFR-PERF-004 | P1 | PG-05 | US-13 | BR-022 |
| NFR-SEC-001 | P0 | PG-02 | US-08 | BR-026 |
| NFR-SEC-002 | P0 | PG-02 | US-09 | BR-018, BR-026 |
| NFR-UX-001 | P0 | PG-04 | US-12 | BR-024 |
| NFR-UX-002 | P0 | PG-02 | US-05 | BR-019, BR-024 |
| NFR-RELIABILITY-001 | P0 | PG-02 | US-08 | BR-018, BR-019, BR-025 |
| NFR-RELIABILITY-002 | P0 | PG-01 | US-13 | BR-004 |
| NFR-RELIABILITY-003 | P0 | PG-05 | US-13 | BR-026 |
| NFR-COMPATIBILITY-001 | P0 | PG-04 | US-02 | BR-003, BR-025 |
| NFR-COMPATIBILITY-002 | P0 | PG-04 | US-11 | BR-021, BR-022 |

## 3. Design, Data, Tests và Development

| Requirement ID | Design Module | Data Entity/DTO | Test Cases | Development Milestone |
|---|---|---|---|---|
| FR-TIMER-001 | Timer Engine | Solve | TC-001, TC-046, TC-047, TC-050 | M03 |
| FR-TIMER-002 | Timer Engine; Solve Manager | Solve | TC-002, TC-058 | M03 |
| FR-TIMER-003 | Timer Engine; Input Adapter | Solve | TC-003, TC-049, TC-051 | M04 |
| FR-INPUT-001 | Input Adapter | Solve | TC-004, TC-046, TC-048 | M04 |
| FR-INPUT-002 | Input Adapter | Solve | TC-005, TC-048, TC-049 | M04 |
| FR-INPUT-003 | Input Adapter; UI | Settings | TC-006 | M14 |
| FR-SCRAMBLE-001 | Cube Engine | Solve | TC-007 | M06 |
| FR-SCRAMBLE-002 | Cube Engine; UI | Solve | TC-008; [E2E 2D/3D](../../tests/e2e/cube-preview.spec.ts) | M06 |
| FR-SCRAMBLE-003 | Cube Engine; UI | Solve | TC-009 | M06 |
| FR-INSPECTION-001 | Inspection Engine trong Timer Engine | Solve | TC-010 | M05 |
| FR-INSPECTION-002 | Inspection Engine; UI | Settings | TC-011 | M05 |
| FR-SOLVE-001 | Solve Manager; Data Repository | Solve | TC-012, TC-055 | M08 |
| FR-SOLVE-002 | Solve Manager; Statistics Engine | Solve | TC-013, TC-057 | M08 |
| FR-SOLVE-003 | Solve Manager; Statistics Engine | Solve | TC-014 | M08 |
| FR-SOLVE-004 | Solve Manager; Statistics Engine | Solve | TC-015, TC-056 | M08 |
| FR-SESSION-001 | Session Manager trong Solve Manager | Session | TC-016, TC-059 | M09 |
| FR-SESSION-002 | Session Manager trong Solve Manager | Session; Solve | TC-017, TC-059 | M09 |
| FR-STAT-001 | Statistics Engine | Solve | TC-018, TC-053, TC-054 | M10 |
| FR-STAT-002 | Statistics Engine | Solve | TC-019, TC-052, TC-053, TC-054 | M10 |
| FR-STAT-003 | Statistics Engine; Solve Manager | Solve | TC-020 | M10 |
| FR-PB-001 | PB Manager trong Statistics Engine | Solve | TC-021, TC-054, TC-057 | M11 |
| FR-PB-002 | PB Manager trong Statistics Engine; UI | Solve | TC-022, TC-057 | M11 |
| FR-SETTINGS-001 | Settings Manager | Settings | TC-023, TC-047, TC-062 | M12 |
| FR-SETTINGS-002 | Settings Manager; UI | Settings | TC-024 | M02, M12 |
| FR-STORAGE-001 | Data Repository | Session; Solve; Settings | TC-025 | M07 |
| FR-STORAGE-002 | Data Repository; Solve Manager | Solve | TC-026, TC-051, TC-058, TC-063 | M07 |
| FR-STORAGE-003 | Data Repository; Solve Manager | Session; Solve; Settings | TC-027, TC-056 | M07 |
| FR-IMPORT-001 | Import/Export Service | Backup Metadata; Session; Solve; Settings | TC-028, TC-055, TC-060 | M13 |
| FR-IMPORT-002 | Import/Export Service; Data Repository | Backup Metadata; Session; Solve; Settings | TC-029, TC-060, TC-061, TC-062, TC-064 | M13 |
| FR-EXPORT-001 | Import/Export Service; Data Repository | Backup Metadata; Session; Solve; Settings | TC-030, TC-061, TC-063, TC-064 | M13 |
| FR-PWA-001 | PWA/SW; Cube Engine | Session; Solve; Settings | TC-031 | M15 |
| FR-PWA-002 | PWA/SW; UI | Settings | TC-032, TC-064 | M15 |
| NFR-PERF-001 | PWA/SW; Cube Engine | Settings | TC-033 | M16 |
| NFR-PERF-002 | Input Adapter; Timer Engine; UI | Solve | TC-034, TC-065 | M16 |
| NFR-PERF-003 | Data Repository; Statistics Engine | Solve | TC-035 | M16 |
| NFR-PERF-004 | UI; Cube Engine; PWA/SW | Settings | TC-036 | M16 |
| NFR-SEC-001 | UI; Import/Export Service | Solve; Settings | TC-037 | M16 |
| NFR-SEC-002 | Import/Export Service; UI | Backup Metadata | TC-038 | M16 |
| NFR-UX-001 | UI; Settings Manager | Settings | TC-039 | M14 |
| NFR-UX-002 | UI; Solve Manager | Solve | TC-040 | M14 |
| NFR-RELIABILITY-001 | Data Repository | Session; Solve; Settings | TC-041 | M07 |
| NFR-RELIABILITY-002 | Timer Engine | Solve | TC-042, TC-050, TC-065 | M03 |
| NFR-RELIABILITY-003 | Timer Engine; Statistics Engine | Solve | TC-043 | M03, M10 |
| NFR-COMPATIBILITY-001 | UI; Input Adapter; Data Repository | Settings | TC-044 | M14 |
| NFR-COMPATIBILITY-002 | PWA/SW; Cube Engine | Settings | TC-045 | M15 |

## 4. Use Case map

| Use Case | User Stories | Requirements |
|---|---|---|
| UC-001 | US-01, US-02 | FR-TIMER-001, FR-TIMER-002, FR-INPUT-001, FR-INPUT-002, FR-SOLVE-001 |
| UC-002 | US-03 | FR-INSPECTION-001, FR-INSPECTION-002 |
| UC-003 | US-05 | FR-SOLVE-002, FR-SOLVE-003, FR-SOLVE-004, FR-PB-001 |
| UC-004 | US-06 | FR-SESSION-001, FR-SESSION-002 |
| UC-005 | US-09 | FR-EXPORT-001, FR-IMPORT-001, FR-IMPORT-002 |
| UC-006 | US-08 | FR-STORAGE-002, FR-TIMER-002 |
| UC-007 | US-11 | FR-PWA-001, FR-PWA-002 |
| UC-008 | US-07, US-10, US-12 | FR-STAT-001, FR-STAT-002, FR-PB-001, FR-SETTINGS-001, FR-SETTINGS-002 |

## 5. Coverage thiết kế và cách kiểm

- FR: 32; NFR: 13; tổng requirements FR+NFR: 45.
- P0 FR+NFR: 41; có design module: 41/41.
- P0 có TC: 41/41=100%.
- P0 có milestone: 41/41=100%.
- P1 còn lại cũng được nối TC/M và thuộc release MVP; không nghĩa là có thể bỏ.

Mẫu số coverage là từng definition FR/NFR tại heading SRS, không đếm lần ID được nhắc. BR/UC không cộng vào denominator requirement coverage. Reference checks đối chiếu mọi ID với definitions thật và mỗi dòng P0 có TC/M; tính toán từ file sẽ được ghi ở [Review](DOCUMENTATION_REVIEW.md). Tất cả TC vẫn NOT RUN. Coverage100% ở đây không chứng minh test đủ mọi bug hoặc sản phẩm đã sẵn sàng phát hành.

## TASK 06 — Alpha static deployment

Không thêm FR/schema. Evidence hosting/PWA scope hiện có: [hướng dẫn](../deployment/CLOUDFLARE_PAGES.md), [CI](../../.github/workflows/ci.yml), [production](../../tests/e2e/production.spec.ts), [offline 3D](../../tests/e2e/cube-preview.spec.ts), [safe update](../../tests/e2e/update.spec.ts). [Actual/blockers](../product/ROADMAP.md#task-06--production-readiness--cloudflare-pages-2026-12-24); không đánh dấu toàn bộ MVP nghiệm thu.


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

FR-BG-001 → TC-BG-001 (xác thực, thư viện). FR-BG-002 → TC-BG-001/002 (tùy chỉnh, lưu, poster, một video). Kiểm quota hệ điều hành và codec/phần cứng ngoài Chromium cần xác nhận riêng.

## Dual Cube

FR-DUAL-001 → [adapter](../../src/adapters/bluetooth/gan-cube.ts), [CubeSlot](../../src/features/cube/cube-slot.svelte.ts), [trang thử](../../src/features/cube/DualCube.svelte) → [unit](../../tests/unit/dual-cube.test.ts), [GATT E2E](../../tests/e2e/smart-cube.spec.ts), [checklist](../testing/TEST_CASES.md#dual-cube).

## Local Battle 1v1 — Giai đoạn 2

FR-BATTLE-001 → [Battle](../../src/features/battle/Battle.svelte), [BattlePlayer](../../src/features/battle/BattlePlayer.svelte) → [E2E GAN](../../tests/e2e/smart-cube.spec.ts).

## Local Battle 1v1 — Giai đoạn 3

BATTLE-03 → SmartScrambleTracker / CubeSlot / BattlePlayer → [unit](../../tests/unit/dual-cube.test.ts) và [E2E GAN Gen4](../../tests/e2e/smart-cube.spec.ts).

## Local Battle 1v1 — Giai đoạn 4

BATTLE-04 → [battle.ts](../../src/core/timer/battle.ts) → [unit](../../tests/unit/battle.test.ts), [GAN mock](../../tests/e2e/smart-cube.spec.ts).

BATTLE-04 (cập nhật): Classic tính Inspection riêng từ readyMs của mỗi người. Người chơi có thể giải xong trước khi đối thủ kết nối; giữ kết quả và scramble của ván cho đến khi cả hai giải xong hoặc DNF mới cho chuyển ván. Race vẫn chờ cả hai READY để xuất phát chung.

## Local Battle 1v1 — Giai đoạn 5

BATTLE-05 → [scoring](../../src/core/timer/scoring.ts), [IndexedDB](../../src/data/battle-history.ts) → [unit](../../tests/unit/scoring.test.ts), [GAN mock](../../tests/e2e/smart-cube.spec.ts).

BATTLE-05: Sau khi cả hai kết thúc (kể cả DNF), giữ kết quả 2 giây rồi tự chuyển ván, giữ BLE và tỷ số. Nếu đã thắng trận, chỉ mở tổng kết. Reset hoặc rời trang hủy chuyển ván.

## Hybrid Battle

BATTLE-06 → Battle, BattlePlayer, scoring → [E2E](../../tests/e2e/smart-cube.spec.ts), [unit](../../tests/unit/scoring.test.ts).

BATTLE-06: Trong Cài đặt trận đấu, SPACE có thể gán cho một người, không trùng với đối thủ. Giữ 300 ms như A/L; không đổi Timer thường.

## Battle — Bố cục điện thoại xoay ngang

BATTLE-07 → [Battle](../../src/features/battle/Battle.svelte), [BattlePlayer](../../src/features/battle/BattlePlayer.svelte) → [E2E phone landscape](../../tests/e2e/smart-cube.spec.ts).

## Battle — Chạm cảm ứng cho chế độ Bàn phím

BATTLE-08 → [Battle](../../src/features/battle/Battle.svelte) (press/handlePointer), [BattlePlayer](../../src/features/battle/BattlePlayer.svelte) → [E2E Battle touch](../../tests/e2e/smart-cube.spec.ts).

## Battle — Bluetooth Timer (2027-01-02)

BATTLE-09 → [battle.ts](../../src/core/timer/battle.ts), [Battle](../../src/features/battle/Battle.svelte), [BattlePlayer](../../src/features/battle/BattlePlayer.svelte), [controller](../../src/features/timer/bt-timer.svelte.ts) → [unit luật](../../tests/unit/battle.test.ts), [unit giữ thiết bị](../../tests/unit/bt-timer.test.ts), [E2E](../../tests/e2e/battle-timer.spec.ts).

## Battle — Viền sáng scramble và inspection (2027-01-02)

BATTLE-10 → [ScrambleTrace](../../src/features/cube/ScrambleTrace.svelte), [BattlePlayer](../../src/features/battle/BattlePlayer.svelte), [inspection.ts](../../src/core/timer/inspection.ts) → [unit](../../tests/unit/inspection-phase.test.ts), [E2E timer](../../tests/e2e/battle-timer.spec.ts), [E2E smart cube](../../tests/e2e/smart-cube.spec.ts).

## Cat Pet

FR-CAT-005 → [TC-CAT-LICENSE](../testing/TEST_CASES.md#cat-pet), [thông báo giấy phép](../../THIRD_PARTY_NOTICES.md#cat-cursor-pet-engine).

FR-CAT-001 → [CatPet](../../src/features/cat-pet/CatPet.svelte), [cat-pet.svelte.ts](../../src/features/cat-pet/cat-pet.svelte.ts) → TC-CAT-001/005. FR-CAT-002 → [browser-pet.ts](../../src/features/cat-pet/browser-pet.ts) → TC-CAT-001. FR-CAT-003 → [settings.ts](../../src/features/cat-pet/settings.ts), [CatPetSettings](../../src/features/cat-pet/CatPetSettings.svelte) → [unit](../../tests/unit/cat-pet.test.ts), TC-CAT-001. FR-CAT-004 → [CustomCursor](../../src/ui/CustomCursor.svelte), [Battle](../../src/features/battle/Battle.svelte) → TC-CAT-002/003/004 ([E2E](../../tests/e2e/cat-pet.spec.ts)).

FR-CAT-006 → [adapter](../../src/features/cat-pet/browser-pet.ts) → [TC-CAT-005](../testing/TEST_CASES.md#cat-pet), [Cat Pet E2E](../../tests/e2e/cat-pet.spec.ts), [Battle E2E](../../tests/e2e/smart-cube.spec.ts).
FR-CAT-007 → TC-CAT-007 → `appearance.ts`, `renderer.ts`, `AppearancePreview.svelte`, CatPetSettings.

## Mobile tab transition layering � 2026-12-29

Fixed View Transition overlay ordering: mobile navigation has an independent stationary named snapshot above tab-content; content snapshots are clipped to the measured navigation boundary. Existing slide/opacity timing, backdrop, safe area and document scrolling remain unchanged; desktop CSS is unchanged. Regression: tests/e2e/tab-navigation.spec.ts (Timer/History/Statistics/Battle repeated navigation). Physical devices and Firefox/WebKit not run.

Cat Pet overlay: manual popover trong top layer, đưa lên lại khi mở dialog; pointer-events none, không đổi engine hoặc tùy chọn ẩn khi giải/inspection.

## Solve Reconstruction (2027-01-02)

FR-RECON-001/002/003 → [reconstruction.ts](../../src/core/cube/reconstruction.ts), [smart-cube.svelte.ts](../../src/features/cube/smart-cube.svelte.ts), [Settings](../../src/ui/Settings.svelte) → TC-RECON-001/004/005. FR-RECON-004 → [repositories.ts](../../src/data/repositories.ts), [database.ts](../../src/data/database.ts), [practice.svelte.ts](../../src/features/practice.svelte.ts) → TC-RECON-002. FR-RECON-005 → [ReconstructionPlayer](../../src/features/cube/ReconstructionPlayer.svelte), [SolveHistory](../../src/features/solves/SolveHistory.svelte) → TC-RECON-005/006. FR-RECON-006 → [reconstructions.ts](../../src/data/backup/reconstructions.ts), [schema.ts](../../src/data/backup/schema.ts), [import.ts](../../src/data/backup/import.ts), [backup.worker.ts](../../src/data/backup/backup.worker.ts), [DataPanel](../../src/ui/DataPanel.svelte) → TC-RECON-003/006. Quyết định: [ADR-0006](../architecture/adr/0006-solve-reconstruction-storage.md).
FR-RECON-007 → [view-notation.ts](../../src/core/cube/view-notation.ts), [ReconstructionPlayer](../../src/features/cube/ReconstructionPlayer.svelte) → TC-RECON-007.
