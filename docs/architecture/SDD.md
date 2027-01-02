# SDD — Software Design Document

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Thiết kế đề xuất; phần đã triển khai ghi theo từng task bên dưới |
| Last Updated | 2026-12-23 |
| Related Documents | [SRS](../requirements/SRS.md), [Data Model](DATA_MODEL.md), [UI/UX](../design/UI_UX_DESIGN.md), [ADRs](adr/0001-frontend-framework.md), [Roadmap](../product/ROADMAP.md) |

## TASK 07 — GAN Smart Cube BLE (2026-12-26)

[Core smart-cube](../../src/core/cube/smart-cube.ts) thuần TypeScript mô hình hóa 54 facelets Kociemba, đối chiếu từng bước scramble (gồm nửa bước `2` và gợi ý hoàn tác bước sai), ánh xạ sang orbit/transformation của `cubing.js` và xử lý toán học quaternion Gyro (`+X Red, +Y Blue, +Z White` → `+X Red, +Y White, +Z Green`, tare `Reset Gyro`, `slerp`) mà không phụ thuộc DOM/BLE. [Adapter GAN](../../src/adapters/bluetooth/gan-cube.ts) cô lập Web Bluetooth + `gan-web-bluetooth` 3.0.2 (Gen2/Gen3/Gen4, tải động), tuần tự hóa hàng đợi lệnh BLE GATT, phát trực tiếp sự kiện `FACELETS`/`MOVE`/`GYRO`/`BATTERY`/`HARDWARE`/`DISCONNECT` với `performance.now()` ngay đầu callback (`DISPATCH` cùng origin) và lưu cache MAC cục bộ kèm hộp thoại nhập tay dự phòng. Khối 3D trung tâm nhận luồng Gyro qua subscription ngoài chu kỳ reconcile DOM của Svelte và nội suy `requestAnimationFrame` lên `Object3D.quaternion`. [TimerEngine](../../src/core/timer/timer-engine.ts) nhận semantic events `SMART_INSPECT`, `SMART_START`, `SMART_STOP`; mất kết nối giữa lượt phát `INTERRUPT` yêu cầu người dùng xác nhận giữ hoặc bỏ.

## TASK 05C.1 — Universal Import (2026-12-23)

[Nhận diện](../../src/data/backup/detect.ts) đọc UTF-8/BOM và nội dung, không chặn theo extension/MIME. Cùng job worker cho picker/drop; JSON hỏng không thử lại thành CSV. Adapter CSV dùng Papa Parse 5.7.2 (MIT), chỉ dấu phẩy/chấm phẩy. [Selection](../../src/data/backup/selection.ts) lọc/đổi tên và worker map phiên đích trước preview; cùng transaction và guard TASK 05C. CSV so sánh trùng trên các trường nguồn có trong CSV, không dùng metadata được suy ra để ghi đè local.

## TASK 05C — 2026-12-23

Worker [backup](../../src/data/backup/) tách đọc snapshot Dexie ba bảng, schema Zod strict, adapter csTimer, đối chiếu và ghi bulk. UI nhận tóm tắt/Blob, không gửi dữ liệu lên mạng. Preview chỉ đọc; xác nhận kiểm lại nội dung DB trong transaction trước ghi; chỉ tính lại thống kê sau commit.

Production dùng vite-plugin-pwa injectManifest, Workbox precache theo revision cả worker, WASM, font, icon và chunk lazy. Chỉ báo sẵn sàng sau kiểm đủ cache key. Bản mới chờ; chỉ khi người dùng yêu cầu và còn một cửa sổ an toàn mới kích hoạt và reload sau đổi controller. Không thay schema IDB; dev không đăng ký SW.

## TASK 05B — 2026-12-23

Settings giữ bản nháp, Practice lưu phần thay đổi qua SettingsRepository. App điều phối phím tắt và Focus; TimerSurface áp dụng định dạng hiển thị, adapter nhận hold khi khởi tạo và âm lượng khi báo. Không thay FSM, cách đo hay thống kê. Dashboard và ECharts chỉ nạp khi mở Thống kê.

## TASK 04 - 2026-12-23

Statistics pure TS: cửa sổ trượt có thứ tự tối đa 100 phần tử, cập nhật khi thêm, dựng lại sau edit/delete/undo. Chỉ đọc điểm phiên khác khi mở dashboard; ECharts modular tải động. Không thay schema DB.

## TASK 03 - 2026-12-23

Dexie v1 và repository trong src/data; Practice điều phối UI, tuần tự hóa thao tác, snapshot phiên hiện tại, cập nhật từng lượt sau commit. Không ghi theo frame.

## TASK 02 - 2026-12-23

ScrambleQueue: cubing/scramble 0.54.5 (333), một promise dự phòng, token loại kết quả cũ. CubePreview dùng KPuzzle và SVG từ cubing/puzzles, chỉ dựng lại khi đổi chuỗi/thử lại, không dùng 3D. FSM nhận inspection lúc arm; adapter quản lý Web Audio opt-in.

## TASK 01 - 2026-12-23

Một Vite app: [core/timer](../../src/core/timer/timer-engine.ts), [adapters/input](../../src/adapters/input/browser-timer.ts), [features/solves](../../src/features/solves/practice-solve.ts), [ui](../../src/ui/TimerSurface.svelte). Clock injection pure TS; DISPATCH cố định, performance.now tại đầu handler, rAF chỉ hiển thị; Event.timeStamp chưa xác minh nên không dùng endpoint. RAM không giả persistence. STOPPED → hold sau release/review thay Saving/commit chưa có. Không module Future rỗng; diagrams bên dưới là target MVP.

## 1. Architecture Overview và Principles

Một static SPA local-first: UI Svelte, domain TypeScript thuần, persistence IndexedDB/Dexie, assets PWA cùng origin. Không backend, không distributed architecture, không framework state trong timer. Chỉ ghi code sau nhiệm vụ Phase 1 riêng. Giữ boundary logic nhưng không bắt mỗi module thành package/service/class.

KISS/YAGNI: đề xuất một Vite app với thư mục feature/core thay cho monorepo apps/packages nguồn gốc. Lợi ích: ít build/workspace wiring và dependency cycle; hạn chế: chưa chia sẻ package ngay; tách package khi có consumer thứ hai thật. Đây là PROP, không sửa tài liệu gốc hoặc tự đổi sang React/Next.

## 2. Technology Stack và compatibility risk

| Nhóm | Lựa chọn đề xuất | Fit, giới hạn và gate |
|---|---|---|
| Runtime/UI | TypeScript strict, Svelte 5, Vite, pnpm | Static SPA không cần SSR; Runes cho view state. Chưa pin version vì chưa tạo package manifest; M01 ghi exact versions/Node engine/lockfile và kiểm peer deps |
| UI primitives | Tailwind CSS, shadcn-svelte, Lucide Svelte | Chỉ dùng component/icon cần, không nguyên UI kit; kiểm Svelte 5/Tailwind compatibility theo version thực tại M01/M02; accessibility vẫn phải audit |
| Timer/stats | Pure TS, native events/High Resolution Time | Không promise sub-ms accuracy; browser precision/queue/hardware khác nhau; clock injection phục vụ test |
| Cube | cubing.js | Official docs có async333 scramble worker/prefetch; 2D hỗ trợ tùy puzzle. M06 spike Vite+Svelte custom element+333 và 2D+offline worker; không hứa chưa thử |
| Persistence | IndexedDB, Dexie | Transactions/index/versioning phù hợp local; FK/validation/constraints do app. Quota/eviction/private mode không được che giấu |
| Offline | vite-plugin-pwa, Workbox | Prompt update; validate dynamic assets/worker precache. Chưa quyết generateSW hay injectManifest tới khi kiểm build graph; ưu tiên generateSW đủ dùng |
| Test/tooling | Vitest, fast-check, Playwright, ESLint, Prettier | Chưa cài; tên tools là kế hoạch. Không có scripts build/test đang chạy |
| Delivery | GitHub Actions, Cloudflare Pages | Đề xuất CI/deploy static sau này; chưa có Git remote hoặc workflow/hosting |
| Charts | Apache ECharts khi dashboard | Defer sau MVP; lazy-load và đo bundle. Không thêm dependency chart chỉ để5 metric |
| Future cloud | Supabase Auth/PostgreSQL/RLS, sync service, Supabase Storage hoặc R2 | Không phải DB replacement tự động; cần offline conflict/tombstone/outbox và ownership policy; RLS không giải quyết merge; chưa triển khai |
| Future media/CV | MediaDevices/Recorder, WebCodecs, OffscreenCanvas, Workers, OPFS, Python/OpenCV/PyTorch, ONNX Web/WebGPU/WASM/FastAPI | Feature detect, secure context, codec/device availability; benchmark/privacy gate riêng. Không thêm vào MVP bundle/schema; [Vision Research](../research/VISION_RESEARCH.md) |

## 3. System Context, containers và System Architecture

Container ở đây là executable boundary trên browser, không phải Docker/Kubernetes.

```mermaid
flowchart TB
  Player["Người chơi — keyboard/touch"] --> SPA["Browser: Svelte SPA + domain cores"]
  CDN["Static host HTTPS — Cloudflare Pages đề xuất"] -->|Assets versioned| SPA
  SPA <--> IDB[("IndexedDB — user data")]
  SPA <--> SW["Service Worker — asset cache lifecycle"]
  SW <--> Cache[("Cache Storage — assets, không phải user DB")]
  SPA <--> Worker["cubing.js worker — scramble"]
  SPA -->|Export local| File["JSON backup do người chơi giữ"]
  File -->|Validate + explicit merge| SPA
  Future["Cloud / Vision — Future, không có trong MVP"] -.-> SPA
```

Host không nhận solve/backup; browser tự lưu DB. File download là biên bên ngoài, không khẳng định browser đã ghi bền lên đĩa. Cache Storage không thay IndexedDB và ngược lại.

## 4. Module Responsibilities, component và dependency diagram

| Module logic | Trách nhiệm/API dự kiến | Gộp/vị trí | Không được làm |
|---|---|---|---|
| Timer Engine | transition(state, semanticEvent, clock) → state/effects; lock attempt, timestamps, stop latch | core/timer | DOM, Svelte, DB, audio, rAF tự gọi |
| Inspection Engine | startElapsed, thresholdPenalty, warningDue | Hàm thuần trong core/timer, không store/service riêng | Timer độc lập cạnh tranh với main clock |
| Input Adapter | keyboard/pointer owner, event clock normalization, focus/visibility → semantic events | web/adapters | Persist hoặc tính statistics |
| Scramble Engine | request current/next, request token, canonical metadata | Gộp với Cube Engine facade | Lấy runtime CDN hoặc biến thành solver tự viết |
| Cube Engine | 333, SVG 2D và TwistyPlayer 3D dùng cùng canonical string; nạp viewer khi chọn 3D | features/cube | Chạm vào timer clock/DB |
| Solve Manager | attempt draft → commit; mutate penalty/delete/undo; revision invalidation | features/solves | Tự tính điểm khác Statistics Engine |
| Session Manager | create/rename/select, default invariant | Hàm trong Solve Manager + session UI | FK cascade/delete session chưa yêu cầu |
| Statistics Engine | score/window/current/best/full recompute, immutable input | core/statistics | DB reads, Date.now, DOM |
| Personal Best Manager | derive min windows, tied/strict-new event | Hàm trong Statistics Engine | Lưu PB làm canonical DB value |
| Settings Manager | validate/default/persist + snapshot | features/settings | Thay settings active attempt |
| Data Repository | typed query/transaction/revision/upgrade; domain values only | data/ | Import engine/core hoặc phát toast |
| Import/Export Service | validate envelope/preview/conflict/remap/snapshot | data/backup | Network upload/overwrite âm thầm |
| PWA coordinator | cache-ready/update-safe handshake | web/pwa | Logic duration/solve hoặc force reload active tab |

```mermaid
flowchart TD
  UI["Svelte UI — view state"] --> Input["Input Adapter"]
  Input --> Timer["Pure Timer + Inspection"]
  UI --> Solve["Solve + Session Manager"]
  Timer -->|Immutable draft effect| Solve
  UI --> Cube["Cube + Scramble facade"]
  Cube --> Cubing["cubing.js worker / visualization"]
  Solve --> Stats["Pure Statistics + PB"]
  Solve --> Repo["Data Repository"]
  Settings["Settings Manager"] --> Repo
  UI --> Settings
  Backup["Import / Export Service"] --> Repo
  UI --> Backup
  Repo --> Dexie["Dexie / IndexedDB"]
  PWA["PWA Coordinator"] -.->|Read safe state only| Solve
```

Mũi tên là dependency/call, không quy định event bus. Không generic repository framework, DI container, CQRS hoặc microservice. DTO là plain immutable data; adapters đưa effect vào UI/app coordinator, không core import manager để thực thi.

## 5. Timer State Machine (BR-001…004, BR-019…020)

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Holding: down khi tắt inspection / snapshot và returnTo Idle
  Idle --> Inspecting: down khi bật inspection / snapshot và ghi inspectionStart
  Holding --> Ready: elapsed đủ hold
  Holding --> Idle: up sớm hoặc cancel / returnTo Idle
  Holding --> Inspecting: up sớm hoặc cancel / returnTo Inspecting
  Ready --> Idle: cancel / returnTo Idle
  Ready --> Inspecting: cancel / returnTo Inspecting
  Inspecting --> Inspecting: nhả lần đầu / mở latch
  Inspecting --> Holding: down / returnTo Inspecting
  Ready --> Running: up / không inspection hoặc đã inspection
  Running --> Stopped: down stop / freeze draft và latch
  Stopped --> Saving: bình thường hoặc xác nhận lưu interrupted
  Stopped --> Idle: confirm discard
  Saving --> Idle: commit / release latch khi input đã nhả
  Saving --> Error: persistence thất bại
  Error --> Saving: retry cùng UUID
  Error --> Idle: confirm discard
```

`returnTo` là context, không state thứ hai. Khi release xảy ra trước callback Ready nhưng elapsed≥hold, transition thực hiện Ready rồi release atomically tại cùng event; không phụ thuộc tick/UI. Mọi clock/start/stop chỉ có một owner attempt. Idle còn latch chưa release không được arm. Snapshot sessionId, puzzle, scramble, settings giữ từ lần down đầu, nhả sớm về Idle giải phóng; cancel về Inspecting vẫn giữ snapshot.

Stopped có decision UI nếu interrupted; chưa có decision không tự Saving. Download recovery không đồng nghĩa commit; giữ draft tới save hoặc discard rõ ràng. Sau discard vẫn chờ mọi input nhả và tạo request scramble kế tiếp. Error của startup/cube là error view ngoài attempt FSM, chỉ khóa start chứ không tạo solve.

## 6. Inspection State Machine

```mermaid
stateDiagram-v2
  [*] --> Disabled
  Disabled --> Awaiting: snapshot inspection enabled
  Awaiting --> Under15: down đầu / ghi inspectionStart
  Under15 --> Under15: cảnh báo8 và12 / tối đa một lần
  Under15 --> Plus2: elapsed lớn hơn hoặc bằng15000ms
  Plus2 --> Dnf: elapsed lớn hơn hoặc bằng17000ms
  Under15 --> Completed: release bắt đầu solve / NONE
  Plus2 --> Completed: release bắt đầu solve / PLUS2
  Dnf --> Completed: release bắt đầu solve / DNF
  Under15 --> Disabled: explicit cancel attempt
  Plus2 --> Disabled: explicit cancel attempt
  Dnf --> Disabled: explicit cancel attempt
  Completed --> Disabled: attempt kết thúc
```

Đây là mô hình miền của elapsed; không cần timer interval riêng. Hold lần2 không pause inspection; callbacks muộn không đổi threshold: tính lại tại release. 15.000 và17.000ms bao gồm trong Plus2/Dnf tương ứng. DNF phase không tự lưu một solve duration0.

## 7. Clock, Event Handling và Input latency

- Monotonic Clock: `performance.now()` so với `performance.timeOrigin` trong cùng global, không wall clock. `Date.now()`/UTC chỉ metadata. Không cộng `setInterval` hoặc rAF để đo duration.
- `Event.timeStamp` là thời điểm browser tạo event từ time origin của global liên quan; có thể giảm precision, không phải thời điểm tay chạm hardware. Mỗi adapter kiểm origin/range/ordering trên browser thật trước chọn EVENT mode. Không lấy số epoch trừ thẳng `performance.now()`.
- EVENT mode: normalize theo cùng origin đã chứng minh, đối chiếu dispatch snapshot; dùng input event endpoints cho start/stop. `performance.now()` cùng origin chỉ render progress/hold-ready. Không trộn timestamp từ worker có timeOrigin khác.
- DISPATCH fallback: nếu platform không chứng minh event-origin trước arm, lấy `performance.now()` ở dòng đầu handler cho cả start/stop/inspection. Ghi clockSource trong Solve. Chấp nhận queue latency, đo và công bố; không fallback một đầu làm lệch khoảng.
- Khi một endpoint EVENT không hợp lệ sau start: flag clock-invalid, không lưu duration đáng ngờ, cho bỏ lượt với giải thích. Kiểm lâu/sleep anomaly để cảnh báo; không hứa browser clock trên mọi OS tick xuyên sleep giống nhau.
- rAF hiển thị elapsed mới nhất và warning schedule, không nguồn truth. Khi hidden có thể không có frame; stop/foreground tính từ clock. Audio ở UI effect, không await audio/DB/chart trong input hot path.
- Input adapter loại repeat/composing/modifier, chỉ preventDefault khi nhận action, pointer capture theo owner; cancel/blur giải phóng input. Không nhận synthetic click phát sau pointer để stop lần2. Primary mouse/pointer trong vùng timer, keyboard Space; mixed input đang hold bỏ qua.

## 8. Solve Lifecycle và Sequence một lượt

```mermaid
flowchart LR
  Snapshot["Lock snapshot + attempt UUID"] --> Active["Hold / Inspection / Running"]
  Active --> Draft["Stopped immutable draft"]
  Draft --> Review{"interrupted?"}
  Review -->|Không| Save["Saving transaction"]
  Review -->|Có| Confirm["Lưu có cờ / discard"]
  Confirm -->|Lưu| Save
  Confirm -->|Discard| Idle["Idle input released"]
  Save -->|Commit| Stored["Stored Solve"]
  Save -->|Abort| Pending["Error: RAM draft + recovery action"]
  Pending -->|Retry cùngID| Save
  Stored --> Derived["Revision snapshot -> Stats/PB -> UI"]
  Stored --> Mutate["Penalty / soft delete / undo"]
  Mutate -->|Commit| Derived
```

```mermaid
sequenceDiagram
  actor P as Người chơi
  participant A as Input Adapter
  participant T as Timer + Inspection
  participant C as Cube facade
  participant S as Solve Manager
  participant R as Repository
  participant DB as IndexedDB
  participant ST as Statistics + PB
  P->>A: Down đầu (nhấn một lần nếu bật inspection, giữ nếu tắt)
  A->>T: semantic events + normalized clock
  T-->>P: Inspecting nếu bật
  P->>A: Nếu inspection, nhả rồi giữ lần tiếp theo; nhả khi Ready
  A->>T: Release tại start
  T->>T: Chốt inspection penalty, start endpoint
  P->>A: Down dừng
  A->>T: Stop timestamp
  T-->>S: Frozen draft + stable UUID
  opt interrupted
    S-->>P: Lưu có cờ hay discard?
    P->>S: Xác nhận lưu
  end
  S->>R: saveIdempotent(draft)
  R->>DB: Read/validate + transaction write
  alt transaction committed
    DB-->>R: commit
    R-->>S: saved
    S->>ST: Snapshot cùng revision
    ST-->>P: Current / PB (derive)
    S->>C: Consume next / prefetch
    C-->>P: Scramble mới
  else aborted hoặc quota
    DB-->>S: propagated persistence error
    S-->>P: Chưa lưu + Retry / Recovery
  end
```

## 9. State Management và Data Flow

Svelte `$state` cho UI selection/loading/dialog; `$derived` cho presentational state và setting display. Domain state machine có transition duy nhất; không `$effect` ghi DB theo từng frame. Svelte event handlers gọi coordinator có typed errors. Tách view state “New PB”/“Saving” khỏi số đo. Không lưu raw clock origins vào DB như epoch có thể so giữa reload.

Repository query tạo snapshot active solves theo `[sessionId+solvedAt+id]`; kiểm filter deletedAt (null không được index trực tiếp). Thêm/sửa/xóa/Undo/import commit → invalidation → recalc current và best bằng hàm thuần. Trước tối ưu, full recompute làm oracle; 100k dùng worker/chunk khi phép đo chứng minh block UI. Version/revision token bỏ result cũ. UI có loading stats riêng, không cản input nếu core/data sẵn sàng; không chạy full recompute trong down handler.

## 10. Storage, transactions và migration

[Data Model](DATA_MODEL.md) là nguồn schema/JSON. Validate ngoài transaction cho parse nặng, sau đó transaction đọc guard và ghi cùng logical change. Không await network/cubing/audio/download hoặc setTimeout trong Dexie transaction; chỉ operations liên quan DB, tránh transaction tự đóng. Một import/migration thất bại rollback, không catch rồi nuốt lỗi trong từng row.

Idempotent solve save read existing sameID trong transaction: identical → success, different → conflict không put ghi đè. Các sửa đổi kiểm updatedAt/revision cùng transaction, không read-check-write rời. Multiple tabs invalidate read model; BroadcastChannel chỉ hint, không đảm bảo lock. SW update safe handshake dùng mọi client, unresponsive client => defer.

Schema v1 và backup schema v1 là hai version độc lập. Nâng schema với migration có test fixtures, trước/sau invariants và không tự xóa DB khi blocked/error. Khi versionchange, tab active báo cần hoàn tất draft; cập nhật app/migration phải phối hợp ở Idle, không phá connection giữa lượt. Kết quả đã commit không đồng nghĩa được backup; export local thường xuyên.

## 11. Import / Export Data Flow

```mermaid
flowchart TD
  File["Local JSON ≤128MiB"] --> Validate["Parse / schema / enums / FK / duplicate / limits"]
  Validate -->|Sai| Reject["Lỗi đường dẫn field — không đổi DB"]
  Validate -->|Đúng| Preview["Preview counts + conflicts + settings opt-in"]
  Preview -->|Cancel| Noop["Không ghi"]
  Preview -->|Confirm keep-local hoặc clone| Guard["Recheck DB revision / map UUID/FK"]
  Guard --> TX["Atomic merge transaction"]
  TX -->|Abort| Rollback["DB nguyên trạng"]
  TX -->|Commit| Recalc["Invalidate snapshot + recompute"]
  DB[("IndexedDB")] -->|Read transaction snapshot| Export["Envelope v1 + counts + tombstones"]
  Export --> Download["Download UTF-8 local file"]
```

## 12. Offline Data Flow và Service Worker lifecycle

```mermaid
flowchart LR
  Online["Online first setup"] --> Assets["Self-host versioned shell/font/chunks/workers/puzzle assets"]
  Assets --> SW["SW installing -> installed/active"]
  SW --> Cache[("Versioned Cache Storage")]
  Cache --> Reload["Offline reload"]
  Reload --> SPA["SPA + cube worker"]
  SPA <--> DB[("IndexedDB user data")]
  SPA --> Next["Generate scramble mới offline"]
  Update["SW mới waiting"] --> Safe{"Mọi tab Idle và không draft/import/export?"}
  Safe -->|Không| Defer["Giữ bản cũ"]
  Safe -->|Có và user confirm| Activate["Activate rồi reload an toàn"]
```

Cache version theo build, precache asset graph kể cả dynamic worker và puzzle files; Vite base path/worker URL/Workbox maximumFileSizeToCacheInBytes phải kiểm trên output thật. Không CDN/import từ remote trong runtime. Bad cache asset không gắn offline-ready. Không tự clear mọi cache hoặc gọi skipWaiting khi đang tập. Cleanup cache cũ chỉ sau activation an toàn; không đụng user DB. Không có server sync trong offline path.

## 13. Performance Strategy, Error Handling, Security and Privacy

Targets ở SRS/Test Plan, chưa đo. Prefetch một scramble tiếp khi current sẵn, tránh double-prefetch không cần nếu cubing.js đã tự làm; benchmark chọn wrapper coordination. Lazy-load Cube rendering, History/Import và future chart, nhưng ready/offline accounting phải tính tất cả critical chunks. Không tải100k DOM rows; query/page50; selectors không re-render toàn app mỗi frame.

Errors dạng typed: validation, clock-invalid, cancelled, unsupported-storage, persistence/quota, conflict, cube-generation, cache-incomplete. UI nêu hành động; core không toast/log PII. Error telemetry nếu sau này có cần opt-in riêng. Dữ liệu import escaped text; allowlist schema, giới hạn file/count, chống prototype merge; CSP/HTTPS/self-host worker phải thử trên host thật. Backup chứa lịch sử cá nhân: nhắc người dùng tự giữ file, không upload. Không thêm encryption implementation chưa có yêu cầu.

## 14. Scalability và Proposed Repository Structure

Chỉ là cây **đề xuất tương lai**, chưa tạo các thư mục code:

```text
src/
  core/timer/             # pure timer và inspection
  core/statistics/        # score, windows, PB
  adapters/input/         # keyboard, pointer, clock normalization
  features/cube/          # scramble + cubing facade + preview
  features/solves/        # solve/session coordination + views
  features/settings/     # validated settings
  data/                  # Dexie repository, migrations, backup
  ui/                    # primitives, shell, navigation
  pwa/                   # lifecycle và update coordinator
tests/                   # unit/integration/e2e fixtures
public/                  # assets tự host khi được cấp phép
.github/workflows/       # sau khi có Git/CI
docs/                    # tài liệu hiện tại
```

Không cần monorepo để giữ pure-core boundaries. Nếu 100k stats/PB tốn thời gian, đo rồi thêm dedicated worker dùng cùng pure functions, không rewrite framework hoặc DB trước bằng chứng.

## 15. Future Extension Points — không triển khai

```mermaid
flowchart LR
  Solve["Solve MVP — stable UUID + scramble + raw/source"] -.-> Link["Future Video link theo solveId"]
  Camera["Future camera opt-in"] -.-> Video["Video + media offsets, local first"]
  Video -.-> Analysis["Async analysis adapter: local/server opt-in"]
  Analysis -.-> Result["SolveAnalysis + moves/confidence/version"]
  Result -.-> Review["Manual review / CFOP / TPS"]
  Link -.-> Video
  Result -.->|Không đổi raw timer duration| Solve
```

Future cloud cần migration/sync conflict/outbox policy riêng; userId không bắt buộc trên local MVP. Video clock offsets không suy từ solvedAt wall time. Source đo giờ khác source phân tích; không biến KEYBOARD thành CAMERA vì có analysis. Tất cả Future schema ở [Vision Research](../research/VISION_RESEARCH.md), không tạo tables sớm.

## 16. References và mức xác minh

Đã đọc ngày **2026-12-22**: [Svelte overview](https://svelte.dev/docs/svelte/overview), [MDN performance.now](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now), [MDN Event.timeStamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp), [cubing scramble](https://js.cubing.net/cubing/scramble/), [cubing twisty](https://js.cubing.net/cubing/twisty/), [Dexie Design/transactions/versioning](https://dexie.org/docs/Tutorial/Design), [Vite PWA prompt update](https://vite-pwa-org.netlify.app/guide/prompt-for-update). Đây là xác minh tài liệu API, chưa chứng minh stack chạy cùng version, CSP, cache graph hoặc precision trên thiết bị. Workbox/Svelte component exact versions và hosting headers là gate M01/M06/M15/M17.

## TASK 06 — Static hosting (2026-12-24)

Cloudflare Pages Git integration, main, pnpm build → dist, base /; Node 24/pnpm 10.34.5. Không router/backend/SSR, không cần _redirects. [Headers](../../public/_headers) revalidate unversioned resources và immutable riêng Vite hashed assets; không CSP/COEP/COOP. Không thay UI, timer/statistics/scramble hoặc IndexedDB v1. [Vận hành](../deployment/CLOUDFLARE_PAGES.md). Hosting thật/Linux/Node24 chưa kiểm tại máy Windows.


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

[Feature Background](../../src/features/background/) tách xác thực container/giải mã khỏi UI và thư viện Dexie. Layer cố định chuyển quyền phát giữa ambient và preview, xử lý visibility/reduced motion và chỉ đọc trạng thái timer; không thêm vòng lặp render/timing. Blob URL được thu hồi theo vòng đời media.

## Dual Cube

Trang tải động thay vì mount App. `gan-web-bluetooth` 3.0.2 tạo driver, GATT và stream riêng; promise preload chỉ chia sẻ module. Callback MAC đầu tiên giữ ID trước GATT, không dùng tên để phân biệt hoặc tra MAC ở Dual. Mỗi CubeSlot nhận connector qua constructor, dùng token AbortController theo lần kết nối, giải phóng khi lỗi/ngắt/pagehide. MOVE cập nhật RAM và CubeOrbit trực tiếp; gyro đi qua listener riêng và nội suy sẵn có, chỉ cập nhật đồng hồ gyro theo frame. Không dùng SmartCubeController gắn TimerEngine.

## Local Battle 1v1 — Giai đoạn 2

App định tuyến Battle bằng History API, không mount TimerSurface trong Battle. Vào Battle ngắt GAN luyện tập; rời Battle hủy hàng đợi scramble trận và ngắt hai CubeSlot. Hai BattlePlayer có key theo ID cố định, đổi vị trí không dựng lại renderer. Không dùng hàng đợi luyện tập cho thao tác xáo trận.

## Local Battle 1v1 — Giai đoạn 3

ScrambleQueue phát cùng đích cho hai CubeSlot. Chỉ Battle bật SmartScrambleTracker trên từng slot, nhận FACELETS và MOVE theo thứ tự. READY yêu cầu kết nối đã đồng bộ, không lỗi và đúng đích. Đổi bên bằng CSS order để tránh gắn lại camera cubing.js.

## Local Battle 1v1 — Giai đoạn 4

CubeSlot chuyển từng MOVE và FACELETS đã xử lý cho battle.ts. Dùng receivedAtMs đơn điệu của adapter GAN, không trộn clock phần cứng giữa hai cube. rAF cập nhật hiển thị và đối chiếu deadline tuyệt đối.

BATTLE-04 (cập nhật): Classic tính Inspection riêng từ readyMs của mỗi người. Người chơi có thể giải xong trước khi đối thủ kết nối; giữ kết quả và scramble của ván cho đến khi cả hai giải xong hoặc DNF mới cho chuyển ván. Race vẫn chờ cả hai READY để xuất phát chung.

## Local Battle 1v1 — Giai đoạn 5

BATTLE-05: scoring.ts tính kết quả và thống kê thuần. Bảng điểm suy ra từ ván đã chốt theo matchId. Dexie độc lập, put theo khóa trận và số ván để retry không nhân đôi.

BATTLE-05: Sau khi cả hai kết thúc (kể cả DNF), giữ kết quả 2 giây rồi tự chuyển ván, giữ BLE và tỷ số. Nếu đã thắng trận, chỉ mở tổng kết. Reset hoặc rời trang hủy chuyển ván.

## Hybrid Battle

Battle xử lý phím theo từng người bằng đồng hồ performance.now và DEFAULT_HOLD_MS, cùng Round với GAN. Race chờ xác nhận thủ công hoặc đúng facelets. Hủy giữ khi mất focus, reset hoặc unmount.

BATTLE-06: Trong Cài đặt trận đấu, SPACE có thể gán cho một người, không trùng với đối thủ. Giữ 300 ms như A/L; không đổi Timer thường.

## Battle — Bluetooth Timer (2027-01-02)

BATTLE-09: Battle sở hữu hai `BluetoothTimerController`, chung tập ID đã giữ với CubeSlot; `connectBluetoothTimer` nhận `claimDevice` và trả `IN_USE` trước khi mở GATT. Luật nằm ở `timerStart`/`timerStop`/`elapsedMs` trong `core/timer/battle.ts`; lane thêm `runMs` và `hardwareMs` để phép trừ số thực không làm mất 1 centisecond. `BluetoothTimerPanel` dùng lại nguyên cho nhập MAC, chẩn đoán và ngắt kết nối.

## Cat Pet

Mục Giới thiệu đọc bản MIT tĩnh từ cùng origin, độc lập với engine và dữ liệu. Production giữ legal comments và đưa cả hai đường dẫn giấy phép Cat Pet vào Workbox precache.

[Feature Cat Pet](../../src/features/cat-pet/): `vendor/` là bốn mô-đun ESM pose/rig/clips/controller cùng `.d.ts` chép nguyên byte từ CatCursor `src/engine/vendor` (hash kiểm trong unit test, bỏ khỏi ESLint/Prettier). `browser-pet.ts` port adapter `browser-pet.ts` của CatCursor sang viewport: cùng clock ảo, ánh xạ tọa độ, grip/scroll, RAF; thêm `setActive` và theo dõi DPR. Không dùng `controller.attach()`. `laser-pointer.ts/.css` port lớp laser (không RAF). `CatPet.svelte` sở hữu canvas, `import()` động adapter và laser khi bật, mỗi lúc tối đa một engine; handle là object thường, frame không đi qua state Svelte. `cat-pet.svelte.ts` giữ cài đặt localStorage và `cursorOverride` cho `CustomCursor`. `Battle.svelte` báo `activity` (idle/inspecting/solving) chỉ đọc; App suy ra activity Timer từ snapshot.

Adapter phân loại từng Pointer Event, gộp điểm kéo cảm ứng vào khung vẽ và dùng cùng controller cho đích ngẫu nhiên. Một RAF duy nhất, giới hạn vẽ 30 FPS và DPR 1,5 trên mobile; dừng khi ẩn hoặc giữ chuẩn bị (Timer HOLDING/READY hoặc Battle báo holding), đặt lại mốc khi tiếp tục. Tọa độ đích giới hạn theo visual viewport và safe area.
Cat Pet appearance: `appearance.ts` allowlist ID của COATS, `renderer.ts` mở rộng khai báo kiểu bên ngoài vendor; preview vẽ một khung khi đổi lựa chọn, không RAF, dùng cùng rig hiện có.

## Mobile tab transition layering � 2026-12-29

Fixed View Transition overlay ordering: mobile navigation has an independent stationary named snapshot above tab-content; content snapshots are clipped to the measured navigation boundary. Existing slide/opacity timing, backdrop, safe area and document scrolling remain unchanged; desktop CSS is unchanged. Regression: tests/e2e/tab-navigation.spec.ts (Timer/History/Statistics/Battle repeated navigation). Physical devices and Firefox/WebKit not run.

Cat Pet overlay: manual popover trong top layer, đưa lên lại khi mở dialog; pointer-events none, không đổi engine hoặc tùy chọn ẩn khi giải/inspection.

## Solve Reconstruction (2027-01-02)

- Core thuần TS [reconstruction.ts](../../src/core/cube/reconstruction.ts): `ReconstructionRecorder` (start/addMove/addGyro/checkSync/fail/finish), `checkReconstruction` (phát lại phải về trạng thái giải), lượng tử hóa quaternion, `movesDoneAt`/`gyroAt`/`replayStates`/`reconstructionCfop` cho phát lại. Không import DOM/Svelte/DB.
- [SmartCubeController](../../src/features/cube/smart-cube.svelte.ts) khởi động bộ ghi cùng lúc CFOP frames (xoay đầu), đưa MOVE/GYRO/FACELETS vào bộ ghi, hủy khi ngắt kết nối. `takeReconstruction(solveId, createdAt)` được `App.keepResult` gọi đồng bộ trong lúc timer dừng, nên bản ghi đi vào `store.save(..., reconstruction)` và [SolveRepository.write](../../src/data/repositories.ts) ghi trong cùng transaction `sessions/solves/reconstructions`. Lượt không được nhận (needs review) bị hủy bản ghi ngay sau `onSmartStop`.
- Chế độ ghi đọc qua hook `getReconstructionMode()` từ Preferences (`off`/`moves`/`gyro`).
- Sao lưu: worker đọc snapshot + bản tái hiện trong một transaction đọc, lặp `each` để không giữ toàn bộ gyro khi chỉ cần bước; [reconstructions.ts](../../src/data/backup/reconstructions.ts) gộp (dry-run cho xem trước), gzip/gunzip có giới hạn, nhận diện file; [reconstruction-schema.ts](../../src/data/backup/reconstruction-schema.ts) là Zod schema dùng chung (tách riêng để tránh import vòng với `schema.ts`).
- UI: [ReconstructionPlayer](../../src/features/cube/ReconstructionPlayer.svelte) tái dùng `CubeOrbit` ở chế độ live, cấp `subscribeLiveCube`/`subscribeGyro` từ bản ghi (hoạt ảnh tối đa 3 bước mỗi khung, nhảy lớn thì sync). Một rAF chỉ chạy khi đang phát, hủy khi dừng/unmount. Đọc DB một lần khi mở chi tiết lượt.
- Ký hiệu góc nhìn (FR-RECON-007): [view-notation.ts](../../src/core/cube/view-notation.ts) là hàm thuần `viewNotation(record)` → `{ moves, rotationsBefore, orientations, rotationCount }` hoặc `null` khi không có gyro. Bảng 24 hoán vị nhãn mặt → chuỗi xoay ngắn nhất dựng bằng BFS lúc nạp module; `toViewMove`/`toColorMove` là cặp nghịch đảo. Trình phát chỉ đổi nhãn chip; chỉ số bước, tua, CFOP vẫn theo `record.moves`.
