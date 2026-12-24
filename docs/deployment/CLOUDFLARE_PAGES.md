# Cloudflare Pages — Cubision Alpha

## Phạm vi và môi trường

Static SPA Svelte 5/Vite 8, không SSR/backend/cloud database. Giữ nguyên IndexedDB v1, timer, statistics và scramble. Alpha chỉ gồm tính năng hiện có; không phải nghiệm thu toàn bộ MVP.

- Production/CI: Node.js 24 LTS (`.node-version`); pnpm 10.34.5 từ `packageManager`.
- Máy kiểm thử TASK 06: Windows, Node 20.20.2, pnpm 10.34.5. Node 24/Linux và HTTP headers Pages cần xác nhận trên CI/hosting thật.
- Cài cả devDependencies để build (Vite, TypeScript, Workbox); không đặt `NODE_ENV=production` khi install.
- Không có secret hoặc biến runtime bắt buộc. `APP_VERSION` được Vite lấy từ package.json, không phải secret.

## Build và kiểm tra local

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install --with-deps chromium
pnpm test:e2e
```

Production/offline trên PowerShell:

```powershell
$env:PREVIEW_BUILD='1'
pnpm test:e2e
Remove-Item Env:PREVIEW_BUILD
pnpm preview
```

Preview tại http://127.0.0.1:4173. Vite preview không áp dụng `_headers`; cần kiểm tra trên Pages sau deployment. Dừng server cũ để không tái sử dụng nhầm dev server.

## Đưa source lên GitHub (người dùng thực hiện)

Repository đã có Git: không chạy git init. Xem git status/diff, kiểm tra file staged trước khi commit/push lên main. Giữ pnpm-lock.yaml. Không đưa node_modules, dist, .env, credentials, backup cá nhân, recordings/screenshots, coverage/reports vào Git. `.gitignore` không xóa file đã tracked; rà soát staged diff và bật secret scanning nếu có. Không dùng dữ liệu người dùng thật làm fixtures.

TASK 06 không commit, push hoặc deploy.

## Cấu hình Pages Git integration

| Trường | Giá trị |
| --- | --- |
| Source | Chọn GitHub repository Cubision |
| Production branch | `main` |
| Framework preset | `None` (Vite static SPA) |
| Root directory | Repository root (để trống) |
| Build command | `pnpm build` |
| Build output directory | `dist` |
| Node | `NODE_VERSION=24` |
| pnpm | `PNPM_VERSION=10.34.5` |
| Base URL | `/` (Vite mặc định, không phải biến môi trường) |

Đặt hai biến build trên cả Production và Preview; đối chiếu version thực tế trong build log. Không cần API token, Wrangler hay GitHub Actions deployment. CI dùng Ubuntu, Node 24 và pnpm pin; Pages tự build từ Git integration. Preview deployments cho branches/PR tùy cấu hình Pages; không dùng preview làm nơi lưu dữ liệu chính.

## Routing, assets và headers

Không có path router, không tạo `_redirects`. Pages có SPA fallback khi không có top-level 404.html; root index là entry chính. Không thêm 404.html hoặc catch-all rewrite khi chưa có nhu cầu.

[Headers](../../public/_headers) yêu cầu revalidate mọi file không version; riêng `/assets/*` chỉ chứa Vite hash assets, cache immutable một năm. HTML, sw.js, manifest, icons gốc không immutable. Worker JavaScript nằm trong assets hash; MIME JS/CSS/font/WASM do Pages suy theo extension, kiểm tra response thật (WASM phải application/wasm). Không thêm CSP/COEP/COOP. Không đặt file tên ổn định thủ công dưới assets. Không tạo CDN rule cache-everything ghi đè headers.

Workbox injectManifest precache HTML, JS, lazy chunks (ECharts/3D), workers, WASM nếu build phát ra, fonts/icons/manifest. Cache HTTP và Cache Storage độc lập: headers không đổi lifecycle SW. cubing có thể nhúng WASM trong JS thay vì phát .wasm riêng; xem báo cáo build, không giả định thiếu file là lỗi.

## Checklist sau deployment

- Build log đúng Node/pnpm; install frozen lockfile, CI xanh; assets không 404, không URL localhost/CDN runtime.
- HTTPS, manifest/icons/scope `/`, SW `/sw.js` đăng ký được. Dùng Network kiểm HTML/SW/manifest revalidate và hashed assets immutable; JS worker đúng MIME, WASM đúng MIME nếu có.
- Chờ trạng thái sẵn sàng ngoại tuyến; ngắt mạng và reload. Sinh scramble mới, 2D, lần đầu mở 3D và kéo xoay, inspection/timer, phiên/lịch sử, mở ECharts, settings, export/import bằng dữ liệu thử.
- Reload và mở lại trình duyệt: IDs/count/penalty/settings giữ nguyên. Không xóa site data để sửa update.
- Kiểm viewport mobile và thiết bị thật; iOS/Android/Safari/Firefox chưa được bảo đảm bởi Chromium emulation.
- Xuất JSON trước khi dùng dữ liệu quan trọng. Dữ liệu thuộc origin/profile: localhost, preview, pages.dev và custom domain khác nhau. Chuyển origin bằng export/import có xem trước; không có cloud sync tự động.

## Cập nhật và rollback

1. Backup JSON, chạy checks, review diff/version và push do người dùng thực hiện. Pages tạo deployment mới; không sửa SW thành auto skipWaiting/reload.
2. Kiểm preview trước production. Tab cũ tiếp tục dùng SW cũ, bản mới chờ; chỉ chọn cập nhật khi an toàn và đóng các tab Cubision khác. Không reload active solve/draft/data job, không xóa IndexedDB.
3. Rollback: chọn một production deployment đã biết tốt trong Pages và dùng Rollback theo UI hiện tại (không dùng preview deployment làm rollback production). Kiểm origin/headers/assets, cập nhật SW qua cơ chế xác nhận. Client offline có thể tiếp tục bản cũ tới khi online; rollback hosting không tức thì đổi mọi SW và không rollback dữ liệu.
4. Schema hiện vẫn v1. Nếu tương lai có migration, cần kế hoạch tương thích riêng trước rollback. Không unregister SW/clear storage hàng loạt.

## Troubleshooting

- Build Linux lỗi: kiểm case import/tên file, lockfile, version Node/pnpm, devDependencies và optional native packages đúng platform; không copy node_modules Windows lên Linux.
- EPERM lightningcss Windows: dừng Vite đang giữ native module rồi install lại; không xóa dữ liệu trình duyệt.
- Chunk/worker 404 hoặc MIME HTML: kiểm base `/`, build output, deploy atomic đầy đủ và rule redirect/cache bên ngoài. Không thêm rewrite để che asset thiếu.
- Offline chưa sẵn sàng: kiểm SW install/Cache Storage, quota và asset fail. Không gọi offline-ready trước khi precache đủ; lưu backup trước sửa storage.
- Không thấy update: online, reload an toàn, kiểm sw.js revalidation và waiting worker; đóng tab khác rồi xác nhận cập nhật. Không force reload khi đang giải.
- Dữ liệu “mất” ở domain mới: kiểm origin/profile; nhập backup từ origin cũ. Pages không truy cập được IndexedDB của localhost.

## Bằng chứng TASK 06

Kết quả và giới hạn thực chạy: [Roadmap](../product/ROADMAP.md#task-06--production-readiness--cloudflare-pages-2026-12-24). Chưa deploy thật; không coi cấu hình là bằng chứng hosting PASS.
