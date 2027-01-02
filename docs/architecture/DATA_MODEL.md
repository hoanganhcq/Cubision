# Data Model — local-first MVP

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | IndexedDB v2 (thêm bảng `reconstructions`, 2027-01-02) và JSON Cubision v1 đã triển khai cho 3×3 |
| Last Updated | 2027-01-02 |
| Related Documents | [SRS](../requirements/SRS.md), [SDD](SDD.md), [Database ADR](adr/0003-local-database.md), [Reconstruction ADR](adr/0006-solve-reconstruction-storage.md), [Vision Research](../research/VISION_RESEARCH.md) |

## TASK 07 — GAN Smart Cube BLE (2026-12-26)

Giữ nguyên IndexedDB v1 (3 bảng, không đổi index) và envelope JSON Cubision v1 (`schemaVersion=1`). Mở rộng enum `Solve.source` thêm `SMART_CUBE` với cùng ràng buộc của lượt đo trực tiếp (`clockSource="DISPATCH"`, bắt buộc `scramble` khác rỗng, hỗ trợ đầy đủ JSON v1, CSV round-trip và bộ lọc Lịch sử). Số bước xoay/TPS hiển thị ở view state RAM, chưa tạo bảng `Move`/`SolveSplit`. Địa chỉ MAC của thiết bị GAN chỉ lưu tiện ích cục bộ ở `localStorage` (`cubision:gan-mac-v1`), không đưa vào bản sao lưu cá nhân để tránh lộ định danh phần cứng.

## TASK 05C.1 — Universal Import (2026-12-23)

Không đổi IndexedDB hoặc native JSON v1. CSV xuất thêm csvTextEncoding=cubision-apostrophe-v1: prefix thêm một dấu nháy cho văn bản nguy cơ công thức **và** văn bản vốn bắt đầu bằng dấu nháy; nhập chỉ bỏ prefix khi marker xác nhận. CSV cũ thiếu marker giữ nguyên dấu nháy và cảnh báo, không đoán ký tự gốc. CSV tạo createdAt/updatedAt từ solvedAt vì nguồn không có metadata này, không thay solvedAt, không có Settings/phiên rỗng; không được Replace All.

csTimer giữ chiến lược UUID cũ (identity phiên từ key+lượt đầu, solve theo vị trí dòng). Nhập cùng tệp và bản có lượt nối thêm không tạo UUID mới cho lượt cũ; chỉnh/sắp xếp lại hay cắt đầu file có thể thành conflict hoặc nguồn khác, không hứa đối sánh tùy ý. Phiên rỗng dùng mốc metadata 1970-01-01 UTC ổn định, UI không coi đó là ngày giải. Solves thiếu timestamp bị từ chối. Các split nguồn chỉ đọc hai phần tử đầu cho penalty/duration, chưa lưu split.

## TASK 05C — 2026-12-23

Định dạng triển khai ưu tiên hơn các bảng đề xuất bên dưới: [schema](../../src/data/backup/schema.ts) UTF-8, các khóa gốc format="cubision-backup", schemaVersion=1, appVersion, exportedAt (ISO UTC), scope=all|selected, counts={sessions,solves}, sessions[], solves[], settings (object global hoặc null). Full mặc định gồm cả phiên lưu trữ, bản ghi xóa mềm và settings; không có thống kê. Chỉ full có settings và phiên hoạt động mới được thay thế toàn bộ. CSV chỉ gồm lượt chưa xóa, UTF-8 BOM. Thời điểm tạo tệp lưu cục bộ, không phải bằng chứng đã lưu tệp.

Không đổi index/DB v1. Settings thêm reminderDays=0|7|30 (mặc định 0). Phiên csTimer có importRank; solve source=CSTIMER, clockSource/inspectionMs=null, timestamp nguồn giây Unix, phạt 0/2000/−1, không đổi durationMs. UUIDv8 ổn định theo vị trí phiên, lượt đầu và thứ tự dòng để nhận ra cùng tệp; không bảo đảm đối sánh sau sắp xếp lại nguồn. Định dạng tham chiếu: [storage.js](https://github.com/cs0x7f/cstimer/blob/master/src/js/lib/storage.js), [stats.js](https://github.com/cs0x7f/cstimer/blob/master/src/js/stats/stats.js).

## TASK 05B — 2026-12-23

Không đổi version/index. Singleton global bổ sung [Preferences](../../src/data/database.ts) gồm language (vi/en), theme (dark/light/system), hiển thị đồng hồ, inspection, Focus, scramble, metrics, PB và giao diện. Khi đọc v1, chỉ bù trường thiếu; ghi các tùy chọn đã đổi trong transaction. Reset giữ activeSessionId và không đụng sessions/solves. Cấu hình thực tế này ưu tiên hơn bảng đề xuất bên dưới.

## TASK 03 - 2026-12-23

Dexie v1: sessions (id, name, createdAt), settings (key global), solves (id, sessionId, [sessionId+solvedAt+id], [sessionId+deletedAt], [puzzleType+solvedAt], solvedAt). UUID, ISO UTC, revision; archivedAt và deletedAt nullable. MANUAL có clockSource null, scramble và generator rỗng nếu không gắn; comment tối đa 2000 ký tự. Settings giữ activeSessionId, selectedPuzzleType, theme, inspectionEnabled, inspectionSoundEnabled, holdDurationMs 300. Các phiên bản sau thêm version(n).stores(...).upgrade(...) trong transaction, không reset DB.

## TASK 02 - 2026-12-23

PracticeSolve trong RAM bổ sung scramble, puzzleType 333, generator, orientation U_WHITE_F_GREEN, inspectionMs (null nếu tắt), penalty và penaltyReason. Chỉnh phạt không thay đổi thời gian gốc hoặc solvedAt. Chưa áp dụng schema lưu trữ/backup.

## TASK 01 - 2026-12-23

[PracticeSolve](../../src/features/solves/practice-solve.ts) chứa UUID/raw durationMs/source/clockSource=DISPATCH/interrupted/solvedAt tại stop/penalty=NONE. Không phải Solve/export v1 hoàn chỉnh: chưa scramble/session FK, không serialize sang schema dưới. Không IndexedDB/localStorage; UI cảnh báo mất lịch sử khi reload. Single=floor(durationMs/10), best derive trong RAM, không claim full Statistics/PB.

## 1. Quy ước kiểu, ID và timestamp

- PK: UUIDv4 string lower-case theo API chuẩn `crypto.randomUUID()` khi môi trường hỗ trợ; fallback thư viện đã kiểm nếu thật cần, không tự dùng Math.random làm UUID. Import validate UUIDv4; không dùng UUID làm thời điểm.
- Timestamp: UTC ISO8601 chính xác millisecond dạng `2026-12-22T03:00:00.000Z`; giờ local chỉ ở UI. Trong DB dùng string fixed-width để index sort. `updatedAt` audit không dùng thứ tự solve; `revision` integer tăng trong transaction để guard edits, kể cả đồng hồ wall bị lùi.
- durationMs number 0…86.400.000ms, giữ nguyên delta monotonic, không phụ thuộc Date.now. inspectionMs integer cùng miền hoặc null khi tắt. Raw không cộng penalty; điểm derive ở BR-008. Không lưu NaN/Infinity hay DNF như số.
- `null` là không áp dụng, khác field thiếu. Các field có Required nghĩa là luôn tồn tại (có thể nullable theo kiểu). `Optional` phải có quy tắc bỏ qua/không có mặc định mơ hồ.
- Chuỗi người dùng plain text, trim tên session, không diễn giải HTML. Mọi object import được đọc theo allowlist; không spread/merge dữ liệu tùy ý vào objects app.

## 2. ERD MVP

```mermaid
erDiagram
  Session ||--o{ Solve : "logical sessionId"
  Settings }o--|| Session : "value.activeSessionId"
  BackupMetadata ||--o{ Session : "snapshot count only"
  BackupMetadata ||--o{ Solve : "snapshot count only"
  Session {
    string id PK
    string name
    string puzzleType
    string createdAt
    string updatedAt
    int revision
  }
  Solve {
    string id PK
    string sessionId FK
    string puzzleType
    string scramble
    int durationMs
    string penalty
    int inspectionMs
    string source
    string clockSource
    boolean interrupted
    string solvedAt
    string updatedAt
    string deletedAt
    int revision
  }
  Settings {
    string key PK
    object value
    int revision
    string updatedAt
  }
  BackupMetadata {
    string id PK
    int schemaVersion
    string exportedAt
    object counts
  }
```

BackupMetadata→entity là quan hệ **snapshot mô tả**, không FK bắt buộc hoặc sở hữu/xóa cascade. Settings.activeSessionId là logical FK. IndexedDB không tự enforce FK; Repository validate trong transaction. Không lưu array solves bên trong Session.

## 3. Data Dictionary MVP

### Session

| Field | Type | Required | Default | Constraints | Description / Example |
|---|---|---|---|---|---|
| id | UUIDv4 string | Có | UUID mới | Unique PK, immutable | `11111111-1111-4111-8111-111111111111` |
| name | string | Có | Luyện tập 3×3 | Trim1…80 ký tự Unicode code points; trùng tên được | Tên hiển thị `Buổi sáng` |
| puzzleType | enum string | Có | `333` | Chỉ333 trong MVP, immutable khi có solves | Không trộn puzzle |
| createdAt | UTC timestamp | Có | UTC lúc create | Chuẩn fixed-width hợp lệ | `2026-12-22T02:59:00.000Z` |
| updatedAt | UTC timestamp | Có | createdAt | Audit lúc mutation, không dùng conflict winner | `2026-12-22T03:00:00.000Z` |
| revision | positive integer | Có | 1 | Tăng mỗi mutation metadata hoặc solve thuộc session | `4`, phục vụ recalc/concurrency |

**Indexes:** id PK, name (nonunique), createdAt. **Relationships:** Solve.sessionId và Settings.value.activeSessionId. Không delete session MVP; tránh orphan và chưa cần Session.deletedAt.

### Solve

| Field | Type | Required | Default | Constraints | Description / Example |
|---|---|---|---|---|---|
| id | UUIDv4 string | Có | UUID lúc attempt freeze | Unique PK; retry giữ ID | `22222222-2222-4222-8222-222222222222` |
| sessionId | UUIDv4 string | Có | Snapshot active session | Phải tồn tại, puzzle khớp | UUID session trên |
| puzzleType | enum string | Có | `333` | Khớp Session.puzzleType | Denormalized invariant, validate |
| scramble | string | Có | Current snapshot |1…2048 chars, canonical valid333 notation từ adapter; không code | `R U R' U'` |
| scrambleGenerator | string | Có | Installed cubing package version |1…100 chars, version thật lúc generate, không đoán version | `cubing@VERSION` là dạng mô tả; JSON dưới dùng `manual-fixture-v1` vì fixture không được generator chạy |
| orientation | enum string | Có | `U_WHITE_F_GREEN` | Chỉ enum này ở MVP | Chuẩn đặt khối khi đọc preview |
| durationMs | number | Có | Không có; từ stop-start |0…86400000, không cộng phạt | `12345` |
| penalty | enum | Có | Inspection result hoặc NONE | NONE / PLUS2 / DNF | `PLUS2` |
| penaltyReason | string hoặc null | Có | null | ≤500 chars; override inspection cần lý do UI hoặc mã `MANUAL_OVERRIDE` | `MANUAL_OVERRIDE` |
| inspectionMs | integer hoặc null | Có | null nếu tắt |0…86400000 nếu inspection; null khác0 | `15000` |
| source | enum | Có | Owner input thực sự start | KEYBOARD / TOUCH / MOUSE ở MVP | Không dùng IMPORT làm measurement source |
| clockSource | enum | Có | Clock mode snapshot | EVENT / DISPATCH | Import giữ source/clock gốc |
| interrupted | boolean | Có | false | true khi blur/hidden trong active inspection/run | Người dùng đã xác nhận lưu |
| solvedAt | UTC timestamp | Có | UTC tại stop | Calendar không suy duration; immutable | `2026-12-22T03:00:00.000Z` |
| updatedAt | UTC timestamp | Có | solvedAt | Audit mutation | Không sort theo field này |
| deletedAt | UTC timestamp hoặc null | Có | null | Soft-delete; chưa purge MVP | null, hoặc thời điểm Delete |
| revision | positive integer | Có |1 | Tăng mỗi penalty/delete/undo; optimistic guard | `1` |

**Indexes:** id PK, sessionId, `[sessionId+solvedAt+id]`; solvedAt nếu cần export ordering toàn cục. Cursor theo compound index, descending History/ascending Statistics. Không index null/boolean hoặc mọi field; deletedAt filter qua query session, không dựa index null. Soft-deleted cũng giữ FK và source.

`source` = nguồn đo thời gian, không nguồn phân tích. Keyboard solve nhập từ backup vẫn KEYBOARD, không MANUAL/AI; MANUAL/STACKMAT/SMART_CUBE thuộc future schema migration. MVP không có analysisSource vì chưa có analysis entity; liên kết future theo solveId, không làm durationMs thành duration suy từ video.

### Settings — singleton typed document

| Field | Type | Required | Default | Constraints | Description / Example |
|---|---|---|---|---|---|
| key | literal string | Có | `global` | PK duy nhất singleton | `global` |
| value | object | Có | Defaults dưới đây | Allowlist, không arbitrary JSON | Cấu hình toàn app |
| revision | positive integer | Có |1 | Guard concurrent settings writes | `1` |
| updatedAt | UTC timestamp | Có | UTC create | Audit | `2026-12-22T03:00:00.000Z` |

| value.field | Type | Required | Default | Constraints | Description / Example |
|---|---|---|---|---|---|
| activeSessionId | UUIDv4 string | Có | Session mặc định mới tạo | Logical FK hợp lệ | UUID session |
| holdDurationMs | integer | Có |300 |0…1000, bội50 | `300` |
| inspectionEnabled | boolean | Có |false | true/false | `true` |
| inspectionSound | boolean | Có |false | Audio chỉ user gesture/browser hỗ trợ | `false` |
| displayDecimals | integer enum | Có |2 |2 hoặc3; score vẫn BR-008 | `2` |
| theme | enum string | Có |system | system/light/dark | `dark` |
| focusMode | boolean | Có |false | true/false | `false` |
| locale | enum string | Có |vi | Chỉvi MVP; không giả có bản dịch en | `vi` |

**Indexes:** key PK, không index deep settings. **Relationships:** activeSessionId phải tồn tại trong cùng snapshot. Khi import fresh, tạo default settings trỏ session hợp lệ nếu người dùng không chọn import settings.

### Backup Metadata — envelope metadata, không store riêng ở v1

| Field | Type | Required | Default | Constraints | Description / Example |
|---|---|---|---|---|---|
| format | literal string | Có | cubision-backup | Đúng định dạng | `cubision-backup` |
| schemaVersion | positive integer | Có |1 | Backup schema, không Dexie version | `1` |
| exportedAt | UTC timestamp | Có | UTC chuẩn bị snapshot | Không khẳng định file đã được lưu đĩa | `2026-12-22T03:05:00.000Z` |
| appVersion | string | Có | Build version thực |≤100 chars | `0.1.0-example`, chỉ là fixture |
| counts | object | Có | Counts snapshot | Nonnegative integers bằng arrays | `{sessions:1,solves:1}` |
| scope | literal string | Có | all | all hoặc selected | Bao gồm tombstones |

**Indexes:** không có, chỉ trong JSON. **Relationships:** counts tham chiếu snapshot arrays chứ không FK. Không cần DB backup audit store: merge không cần ledger, clone là sao chép có chủ ý. Nếu sau này muốn backup audit, đề xuất migration riêng, không triển khai sớm.

## 4. IndexedDB schema v1 và invariants

Đây là **schema notation thiết kế**, không phải database đã tạo:

| Store | Dexie indexes string | Truy vấn |
|---|---|---|
| sessions | `id, name, createdAt` | PK, danh sách session |
| solves | `id, sessionId, [sessionId+solvedAt+id], solvedAt` | History cursor và snapshot theo session |
| settings | `key` | Singleton global |

Không stats/PB/Video/Move tables trong MVP. Không lập index unique name. `revision` không cần index. Default init đọc/ghi sessions+settings trong một transaction để hai tab không tạo hai singleton; chọn session đã tồn tại nếu có. Session revision tăng khi thêm/sửa/xóa/undo solve để đọc lại snapshot; guard solve revision chống lost update. Recalc token cục bộ không ghi vào raw data.

## 5. Delete, Undo, referential integrity và recovery

Delete lưu deletedAt và revision, không hard delete. Undo token RAM `{solveId, sessionId, expectedRevision, expiresAtMonotonic}`; latest-only,10s, mất khi reload, không serialization clock giữa tab. Undo đúng guard mới clear deletedAt, tăng revisions. Tombstones export đầy đủ và không tự restore khi merge gặp conflict.

Lỗi save/quota: draft giữ ở RAM cùng ID/session snapshot. Recovery export dùng cùng envelope v1, một session cần thiết+một draft solve; settings có thể là array rỗng. Giữ draft sau thao tác download, chỉ clear khi commit hoặc discard có xác nhận; browser download request không chứng minh file đã an toàn. UI nhắc reload có thể mất draft. Không tự reset DB/clear cache/delete history để giải quota. Browser eviction/xóa site data vẫn có thể làm mất committed data chưa backup.

## 6. Schema versioning và migration

Dexie DB version1 và JSON schemaVersion1 tách biệt. Sau phát hành không chỉnh destructively migration đã dùng; thêm version/upgrader, fixture từ từng supported version. Validate old/new PK/FK/count/raw/penalty và thứ tự; rollback khi abort. DB mới bắt đầu schema hiện hành theo lifecycle Dexie, không giả upgrader cũ chạy lúc tạo mới. Blocked/versionchange thông báo tab đang mở; chỉ nâng cấp khi app safe, không tự force close trong active attempt. Version JSON mới hơn không được đoán hiểu hoặc bỏ fields âm thầm; từ chối, hướng dẫn bản app phù hợp.

## 7. JSON backup v1 — ví dụ xuất một phiên, không kèm cài đặt

```json
{
  "format": "cubision-backup",
  "schemaVersion": 1,
  "appVersion": "0.1.0",
  "exportedAt": "2026-12-22T03:05:00.000Z",
  "scope": "selected",
  "counts": { "sessions": 1, "solves": 1 },
  "sessions": [{
    "id": "11111111-1111-4111-8111-111111111111",
    "name": "Buổi sáng", "puzzleType": "333",
    "createdAt": "2026-12-22T02:59:00.000Z",
    "updatedAt": "2026-12-22T03:00:00.000Z",
    "archivedAt": null, "revision": 2
  }],
  "solves": [{
    "id": "22222222-2222-4222-8222-222222222222",
    "sessionId": "11111111-1111-4111-8111-111111111111",
    "puzzleType": "333", "scramble": "R U R' U'",
    "generator": "manual-fixture-v1", "orientation": "U_WHITE_F_GREEN",
    "durationMs": 12345, "penalty": "PLUS2", "penaltyReason": "INSPECTION",
    "inspectionMs": 15000, "source": "KEYBOARD", "clockSource": "DISPATCH",
    "interrupted": false, "comment": "",
    "createdAt": "2026-12-22T03:00:00.000Z",
    "solvedAt": "2026-12-22T03:00:00.000Z",
    "updatedAt": "2026-12-22T03:00:00.000Z",
    "deletedAt": null, "revision": 1
  }],
  "settings": null
}
```

## 8. Import validation, duplicates và conflict handling

1. Kiểm size≤128MiB trước parse, format/schemaVersion; parse lỗi dừng. Giới hạn100000 solves/1000 sessions/0…1 settings, counts phải khớp; tên/scramble/reason/string length, integer/range/enum/timestamp/UUID đầy đủ.
2. Reject duplicate ID trong file, unknown fields và keys nguy hiểm như `__proto__`; validate mọi logical FK/puzzleType kể cả tombstones, settings.activeSessionId. Không sửa nguồn import. Không tự resolve conflicting session ID chỉ bằng name.
3. Với UUID đã có: canonical field-by-field equal (kể cả revision/deletedAt) skip; khác nhau → conflict preview. Keep-local giữ row local, incoming rows mới vẫn được thêm nếu FK hợp lệ. Không dùng updatedAt lớn nhất làm winner.
4. Clone là lựa chọn **sao chép toàn bộ backup**: tạo session/solve UUID mới và map FK solve, giữ nguyên cài đặt và phiên đang chọn. Giữ duration/source/timestamps/penalty, reset revisions cho bản clone. Trong mỗi nhóm cùng sessionId+solvedAt, sắp các UUID mới theo lexicographic rồi ghép tương ứng các solve nguồn đã sort theo id; giữ thứ tự ties mà không sửa solvedAt hoặc thêm field order. Trùng PK làm hủy toàn bộ transaction.
5. Default merge idempotent: nhập lặp file y hệt không thêm solves; không tăng revision session nếu không có thay đổi logical. Clone lặp sau xác nhận là tạo bản sao có chủ ý, UI cảnh báo rõ, không hứa clone idempotent. Settings mặc định không import; nếu chọn, validate/remap và giữ revision local mới tăng, không ghi revision cũ đè guard.
6. Revalidate DB guards ở confirm. Một transaction sessions/solves/settings; không async parse/clock/download trong transaction. Abort bất cứ row nào rollback; commit mới publish summary và invalidate/recalc. Metadata envelope không ghi một store audit riêng.

## 9. Future entities — conceptual dictionary, không tạo schema MVP

Mỗi entity Future đề xuất UUIDv4 PK, UTC createdAt/updatedAt và revision; không default persistent nếu chưa có feature. Bảng dưới chỉ các field cần đánh giá, **không phải schema final/đã duyệt**. Optional fields nullable/absent phải chốt lúc migration; ví dụ là mô tả kiểu chứ không dữ liệu đã thu.

| Entity | Fields: type; required/default; constraints; ví dụ | Indexes/Relationships đề xuất |
|---|---|---|
| User | id UUID required/new; displayName string optional/null max80 `Minh`; consentVersion string optional/null, không dùng email như PK | id PK; ownership mapping local/cloud chốt v0.4.0 |
| SolveSplit | id UUID required/new; solveId UUID required/no default; phase enum required `CROSS`; startOffsetMs/endOffsetMs integer required/no default,0≤start≤end; method enum required `MANUAL` | solveId+startOffsetMs; FK Solve, không đổi duration raw |
| SolveAnalysis | id UUID required/new; solveId UUID required; method enum required `VISION`; modelVersion string required; status enum required `INCOMPLETE`; confidence number optional/null0…1; metricConvention string required `HTM_V1` | solveId; nhiều analysis/version cho một Solve |
| Move | id UUID required/new; analysisId UUID required; ordinal integer required≥0; notation string required `R2`; offsetMs integer optional/null≥0; confidence number optional/null0…1 | unique analysisId+ordinal; không gán thời điểm giả cho move khuất |
| Video | id UUID required/new; solveId UUID required; localRef string required `opfs:video-id`; codec string required khi capture; startOffsetMs integer optional/null; durationMs integer required≥0; consent enum required `LOCAL_ONLY` | solveId; localRef không export như video bytes trong MVP JSON |
| Device | id UUID required/new; type enum required `CAMERA`; displayName string optional/null; calibrationRef string optional/null | id PK; User optional về sau; không raw hardware fingerprint mặc định |
| TrainingGoal | id UUID required/new; sessionId UUID optional/null; metric enum required `AO100`; targetCs integer required>0; status enum required `ACTIVE` | sessionId/status; không làm PB raw |

Xem [Vision Research](../research/VISION_RESEARCH.md) về provenance, uncertainty và video clock. Không thêm nullable userId/videoUrl/AI tables hàng loạt vào MVP chỉ vì có thể cần sau này.

## 10. Giới hạn backup và kiểm round-trip

Giới hạn đề xuất là 128 MiB và 100000 solves cho một backup/import; chưa được benchmark bộ nhớ trên mobile. Export áp dụng cùng guard trước download: nếu snapshot vượt giới hạn phải báo rõ chưa tạo được backup có thể phục hồi bằng bản MVP, không xuất file rồi tuyên bố có thể import. Không xóa/bớt solve âm thầm để vừa file. Cần chốt khả năng backup lịch sử vượt giới hạn tại OQ-017 trước nghiệm thu M13; chưa thiết kế chunked backup trong MVP. Dataset 100k với scramble chuẩn cần đo actual file size và peak memory, không mặc định luôn vừa giới hạn.

Round-trip đối chiếu các entity có ID thuộc payload backup, thứ tự và metric theo các session được phục hồi. App mới có thể đã tạo default session local; merge giữ session đó, không tự xóa để làm tổng số row bằng backup. Metadata counts phải bằng arrays trong file, không nhất thiết bằng toàn DB đích sau merge. Settings import vẫn opt-in.
# Bổ sung TASK 07 — Inspection smart cube

Preferences thêm boolean `smartInspectionEnabled`, mặc định false, độc lập `inspectionEnabled`. Backup v1 thiếu trường này được chuẩn hóa false; không đổi IndexedDB version.

## Custom Background

IndexedDB riêng `cubision-backgrounds` v1, table `media` khóa `id` UUID, mỗi mục chứa `name`, `kind`, `blob`, `thumbnail`. Quota ứng dụng kiểm trong transaction thêm mục. `cubision.background` trong localStorage giữ ID và cấu hình hiển thị được validate khi đọc. Media bị mất thì quay về nền mặc định; không sửa schema DB chính hay backup JSON/CSV.

## Dual Cube

Không đổi IndexedDB v1, backup hoặc session. Dual chỉ đọc tùy chọn ứng dụng; cache MAC cục bộ theo ID. Mỗi kết nối giữ MOVE (move, serial, cubeTimestamp nullable, receivedAtMs monotonic) trong RAM đến khi xóa hoặc ngắt. Không so sánh đồng hồ phần cứng giữa hai cube.

## Local Battle 1v1 — Giai đoạn 2

Cấu hình, tên, thứ tự, điểm khởi tạo, ván và lịch sử rỗng chỉ ở RAM trong thời gian mở Battle. Không ghi solve/session, không đổi schema, bản sao lưu hoặc cấu hình inspection luyện tập. Cache MAC theo ID như Dual Cube.

## Local Battle 1v1 — Giai đoạn 3

Snapshot tiến độ, facelets đích, bước đang thực hiện và chuỗi sửa sai nằm trong RAM từng CubeSlot. READY chung được suy ra. Không đổi IndexedDB, không tạo solve hay cộng bước xáo vào Moves.

## Local Battle 1v1 — Giai đoạn 4

Round và hai Lane chỉ ở RAM. Giữ riêng startMs, stopMs, moves và cờ phạt; TPS dùng delta chưa cộng phạt. Không đổi IndexedDB.

BATTLE-04 (cập nhật): Classic tính Inspection riêng từ readyMs của mỗi người. Người chơi có thể giải xong trước khi đối thủ kết nối; giữ kết quả và scramble của ván cho đến khi cả hai giải xong hoặc DNF mới cho chuyển ván. Race vẫn chờ cả hai READY để xuất phát chung.

## Local Battle 1v1 — Giai đoạn 5

IndexedDB cubision-battle v1, rounds(id, created, matchId). Mỗi bản ghi gồm số ván, tên, thể thức, scramble, kết quả rawMs, cs (null nếu DNF), plus, early, moves, tps, winner và gapCs. Không thay đổi DB Timer hoặc backup phiên.

## Hybrid Battle

cubision-battle v1: mỗi kết quả thêm method smart/keyboard (thiếu = smart); Keyboard lưu moves và tps null. Không thay khóa, index hoặc nâng version.

BATTLE-09 (2027-01-02): `method` thêm giá trị `timer` (moves và tps null, rawMs là thời gian phần cứng ở Classic). Bản ghi cũ không đổi, không nâng version.

## Cat Pet

`localStorage["cubision.catPet"]` JSON: `enabled`, `behavior` (`auto`/`follow`/`roam`/`idle`), `size`, `speed`, `cursorStyle` (`laser`/`cubision`/`system`/`hidden`), `laserSize`, `laserGlow`, `laserColor` (#RRGGBB), `hideDuringSolve`, `hideDuringInspection`. Zod kiểm từng trường, trường lỗi về mặc định. Không đổi IndexedDB, Preferences hay định dạng backup. Khi chưa có `behavior`, đọc `follow: false` thành `idle`, còn lại dùng mặc định thiết bị. Trên mobile, kích thước mặc định cũ 82 chuyển thành 56, giữ kích thước tùy chỉnh khác. Ghi định dạng mới khi người dùng đổi cài đặt.
Cat Pet localStorage bổ sung `appearance`: black/orange/white/grey/cream/tuxedo/kitsune/mochi/calico/ragdoll/shorthair/galaxy. Thiếu hoặc lỗi về black; không đổi DB/backup.

## Bluetooth Timer (2026-12-30)

Giữ nguyên IndexedDB v1 và JSON backup v1 (`schemaVersion=1`). Mở rộng `Solve.source` thêm `BLUETOOTH_TIMER` và `Solve.clockSource` thêm `HARDWARE` (bắt buộc `clockSource="HARDWARE"` và `scramble` khác rỗng cho lượt `BLUETOOTH_TIMER`; hỗ trợ đầy đủ JSON v1, CSV round-trip và bộ lọc Lịch sử). Không lưu định danh thiết bị BLE vào DB hay bản sao lưu.

## Scramble & Timer Color (2026-12-30)

`Preferences` bổ sung `timerColor: string | null` và `scrambleColor: string | null` (mặc định `null`, chỉ chấp nhận `null` hoặc mã hex 6 ký tự `#rrggbb`, chuẩn hóa chữ thường) và `scrambleSound: boolean` (mặc định `true`). Không đổi IndexedDB version hay index. Bản sao lưu JSON v1 thiếu các trường này được chuẩn hóa về mặc định (`null` / `true`); giá trị sai định dạng bị từ chối khi ghi hoặc nhập.

## Panel Transparency (2026-12-31)

`Preferences` bổ sung `panelTransparency: number | null` (mặc định `null`, chỉ chấp nhận `null` hoặc số nguyên `0..100` biểu thị phần trăm độ trong suốt khung chứa). Không đổi IndexedDB version hay index; bản sao lưu JSON v1 thiếu trường được chuẩn hóa về `null`, giá trị ngoài khoảng hoặc số thực bị từ chối.

## Solve Reconstruction — IndexedDB v2 (2027-01-02)

Thay cho các ghi chú "giữ nguyên IndexedDB v1" ở trên: `Database` khai báo `version(2).stores({ reconstructions: 'solveId' })`, giữ nguyên định nghĩa v1 của `sessions`/`solves`/`settings`, không có hàm `upgrade` (không đổi dữ liệu cũ). Mở app trên DB v1 chỉ thêm bảng rỗng (unit test kiểm nâng cấp v1→v2 giữ nguyên hàng).

`Reconstruction` (khóa chính `solveId`, FK logic tới `solves.id`):

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `solveId` | UUID | bằng `Solve.id`, lượt `source = SMART_CUBE` |
| `version` | `1` | |
| `createdAt` | ISO ms | bằng `solvedAt` của lượt |
| `startFacelets` | string 54 | URFDLB, trạng thái hợp lệ |
| `moves` | string[] | ký hiệu `F`, `U'`, `R2`…; 1..10 000 |
| `moveTimesMs` | int[] | cùng độ dài `moves`, không giảm, `0..endMs` |
| `endMs` | int | `0..600000` |
| `gyroStatus` | `RECORDED` \| `OFF` \| `UNSUPPORTED` | |
| `gyro` | `{ timesMs: int[]; quats: int[] }` \| `null` | khác `null` ⇒ `RECORDED`; `quats` = x,y,z,w × 32767 (int16), dài `4 × timesMs`; ≤ 18 182 mẫu |

`RECORDED` + `gyro = null` nghĩa là gyro đã bị tách khỏi file (backup chính). Phát lại từ `startFacelets` phải ra trạng thái đã giải; kiểm ở bộ ghi, repository và khi nhập.

Backup JSON v1 (`schemaVersion` vẫn `1`) có hai trường tùy chọn: `counts.reconstructions` và `reconstructions[]` (mỗi phần tử theo bảng trên, `gyro = null`, `solveId` phải trỏ tới một `solves[]` trong cùng file, không trùng). Chỉ xuất khi có ít nhất một bản ghi; file không có hai trường này giữ tương thích với bản build cũ (envelope strict của bản cũ sẽ từ chối file có trường mới).

File riêng `cubision-reconstructions` (gzip): `{ format: 'cubision-reconstructions', schemaVersion: 1, appVersion, exportedAt, count, items: Reconstruction[] }`, `count = items.length`, tối đa 100 000 mục, giải nén tối đa 128 MiB.

Ước lượng dung lượng/lượt (chưa đo trên thiết bị thật): chỉ bước ~0,5–1 KB; gyro 30 Hz thêm khoảng 2–4 KB cho lượt 15 s (IndexedDB lưu mảng số nhỏ dạng varint). File gzip nén thêm nhiều lần.
