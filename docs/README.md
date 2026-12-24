# Documentation Index — Rubik Timer Vision App

| Metadata | Giá trị |
|---|---|
| Document Version | 0.1 |
| Status | Phase 0 — Documentation & Planning; thiết kế Proposed |
| Last Updated | 2026-12-23 |
| Related Documents | [Repository README](../README.md), [Nguồn gốc](../Rubik_Timer_Vision_App.md), [Documentation Review](management/DOCUMENTATION_REVIEW.md) |

## TASK 01 - 2026-12-23

TASK 01 đã triển khai core timer/shell; [README](../README.md) có lệnh local, [Roadmap](product/ROADMAP.md#task-01--core-timer-2026-12-23) ghi scope/checks. Metadata Phase0/Proposed bên dưới là baseline thiết kế MVP, không còn mô tả trạng thái “chưa có code”.

## 1. Thứ tự đọc và source of truth

| Thứ tự | Tài liệu | Mục đích / nguồn chuẩn | Đối tượng | Trạng thái |
|---|---|---|---|---|
|0|[Rubik_Timer_Vision_App.md](../Rubik_Timer_Vision_App.md)|Proposal đầu vào giữ nguyên, không chỉnh|Tất cả|Original preserved|
|1|[README.md](../README.md)|Tổng quan và trạng thái thực tế|Người mới/chủ sản phẩm|Documentation & Planning|
|2|[PRD](product/PRD.md)|Vision, goals, stories,scope,desk research|Product/BA/UX|Draft|
|3|[SRS](requirements/SRS.md)|FR/NFR/BR/UC/AC,nguồn chuẩn hành vi|BA/Dev/QA|Draft / Proposed|
|4|[UI/UX Design](design/UI_UX_DESIGN.md)|Navigation/layout/states/design system|UX/Frontend/QA|Proposed; chưa prototype|
|5|[SDD](architecture/SDD.md)|Architecture/modules/clock/data/offline/diagrams|Architect/Dev/QA|Proposed|
|6|[Data Model](architecture/DATA_MODEL.md)|Entity dictionary/index/schema/backupJSON|Dev/QA|Proposed; chưa DB|
|7|[ADR0001](architecture/adr/0001-frontend-framework.md)|Svelte 5+Vite và alternatives|Architect/Dev|Proposed|
|8|[ADR0002](architecture/adr/0002-local-first.md)|Local/offline-first trade-offs|Product/Architect|Proposed|
|9|[ADR0003](architecture/adr/0003-local-database.md)|IndexedDB/Dexie,migrations/integrity|Dev/QA|Proposed|
|10|[ADR0004](architecture/adr/0004-timer-engine.md)|Framework-independent timer/clock|Dev/QA|Proposed|
|11|[ADR0005](architecture/adr/0005-cube-engine.md)|cubing.js và spike gates|Dev/QA|Proposed|
|12|[Roadmap](product/ROADMAP.md)|Version plan,17 milestones/tasks/DoD|Product/Dev/QA|Proposed; coding NOT STARTED|
|13|[Test Plan](testing/TEST_PLAN.md)|Strategy/environment/data/targets/release gates|QA/Dev/Product|Planned, chưa benchmark|
|14|[Test Cases](testing/TEST_CASES.md)|Concrete expected/steps/traceability|QA/Dev|NOT RUN toàn bộ|
|15|[Requirements Traceability](management/REQUIREMENTS_TRACEABILITY.md)|Goal→story→requirement→rule→design→data→test→milestone|BA/QA/Architect|Design coverage only|
|16|[Open Questions](management/OPEN_QUESTIONS.md)|Options/recommendations/impact/blocking gates|Chủ sản phẩm/Dev|OPEN, chưa user-approved|
|17|[Vision Research](research/VISION_RESEARCH.md)|Future feasibility/data/metrics/privacy|CV/Architect/Product|Research direction|
|18|[AGENTS](../AGENTS.md)|Hướng dẫn thực tế cho coding agent|Coding agents/reviewer|Active guidance cho task được giao|
|19|[Documentation Review](management/DOCUMENTATION_REVIEW.md)|Audit,checks thực chạy,counts,readiness/limitations|Tất cả|Kết luận review trong file|

Các tài liệu dẫn nhau bằng link tương đối; ID definitions ở SRS,goal/story ởPRD,TC ởTestCases,M ởRoadmap. Bản gốc không là giấy phê duyệt mọi đề xuất. Khi có xung đột nội bộ, sửa docs liên quan và review; không âm thầm “chọn đại” một rule trong implementation.

## 2. Cấu trúc thực tế Phase 0

```text
/
├── README.md
├── AGENTS.md
├── Rubik_Timer_Vision_App.md            (giữ nguyên)
└── docs/
    ├── README.md
    ├── product/
    │   ├── PRD.md
    │   └── ROADMAP.md
    ├── requirements/
    │   └── SRS.md
    ├── design/
    │   └── UI_UX_DESIGN.md
    ├── architecture/
    │   ├── SDD.md
    │   ├── DATA_MODEL.md
    │   └── adr/
    │       ├── 0001-frontend-framework.md
    │       ├── 0002-local-first.md
    │       ├── 0003-local-database.md
    │       ├── 0004-timer-engine.md
    │       └── 0005-cube-engine.md
    ├── testing/
    │   ├── TEST_PLAN.md
    │   └── TEST_CASES.md
    ├── research/
    │   └── VISION_RESEARCH.md
    └── management/
        ├── REQUIREMENTS_TRACEABILITY.md
        ├── OPEN_QUESTIONS.md
        └── DOCUMENTATION_REVIEW.md
```

Không cósrc/package manifest/database/CI/hosting hiện hữu. Cây source trong SDD là đề xuất tương lai, không phải cây hiện tại.

## 3. Maintenance policy

Metadata dùng2026-12-22 và version0.1 cho bộ docs đầu. Tài liệu thay đổi cùng requirement/test/milestone/ADR ảnh hưởng. Testreport không trộn vào expected, target không đổi thành benchmark nếu không có raw evidence. Chỉ chốt ADR/OQ khi có quyết định được dẫn chứng; không chuyển NOT STARTED/NOT RUN do mới viết docs.

- [Cloudflare Pages Alpha: build, deploy, PWA và rollback](deployment/CLOUDFLARE_PAGES.md) — TASK 06, chưa deploy thật.
