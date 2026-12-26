# LND Acceptance Record

## DEV .35 — automated and live deployment verification passed — 2026-12-18

- Immutable application tree: `2b03a29c1e90e1016e4bf80b31f3209132c26915`, version/cache `.35`.
- Verification checkpoint: `ce8f427f6134e2764b83d9c321c6ca5e1feaad6f`; only test fixture/selector updates differ from the application candidate. `index.html`, `sw.js`, `manifest.webmanifest`, `inventory-engine.js`, and `inventory-redesign.js` match the application candidate.
- Inventory engine: **40/40 PASS**. Focused browser verification: **58/58 PASS**. Consolidated browser regression: **164/164 PASS**, one worker, installed Chrome 159 via isolated CDP, synthetic data, port 4174, Stable-upgrade fixture pointed at `/Users/rcepres/LND/laba-nice-day-demo`.
- Initial consolidated attempt was 160/164. The four failures were triaged as one missing environment path for the Stable synthetic upgrade, two stale selectors/labels for renamed inventory actions, and an obsolete strict-shortage assertion. Corrected fixtures test the current labels and the approved cancel → restock → retry path. No product assertion was removed or weakened.
- Visual evidence was inspected at tablet landscape 1097×634/DPR 1.75, reduced-height 1097×450 and phone 390×844. Paths: `artifacts/tablet-ux/v16.5.12-dev.2.2.35/visual/` and the sibling candidate screenshots. This does not count as device acceptance.
- Confirmed `.34` INV-13 cause: shortage returned `pending` with no deduction, but confirmation persisted the order after discarding that result. `.35` requires explicit physical-stock confirmation, revalidates changed balances, records only available stock plus an auditable unaccounted-consumption exception, and commits this atomically.
- Published release/source commit: `84d8e2b0bdfc090cd1de6a809cf6cf221525ec56`; Pages run `50241782967` succeeded. Live index, manifest, worker and inventory JavaScript are HTTP 200 and SHA-256 match the release tree. Application and service-worker cache both report `.35`.
- Live isolated Chrome/CDP: DEV manifest is `Laba Nice Day DEV` / `LND DEV`, standalone with relative start/scope; the `.35` worker controlled the page. Offline reload preserved a synthetic DEV marker. Stable custom origin `https://lnd.rbcepres.com/` remained v16.5.11 and did not contain that marker; no DEV badge or page errors appeared there.
- Remaining acceptance: owner physical retest of INV-10–14 changes; no physical pass is inferred. Other non-inventory physical checks deferred from .27 remain open. Published DEV `.34` is rollback; Stable v16.5.11/custom domain unchanged.

## DEV .34 — automated acceptance and physical gate — 2026-12-18

- Tested immutable application commit: `19b0753d7de02f908964e08ad51f8c60b857eea6`, version `v16.5.12-dev.2.2.34`, service-worker cache `lnd-demo-dev-v16.5.12-dev.2.2.34`.
- Inventory engine: **37/37 PASS**. Consolidated Playwright: **156/156 PASS**, one worker, synthetic data, installed Chrome/CDP, dedicated LND port 4174. The suite retains the prior baseline and covers package-attributed opening/consumption, FIFO, selection policies, atomicity, reconciliation, Basic/Packaged/Disabled conversion, reset safeguards, upgrade persistence, permissions, offline behavior, and unrelated checkout/customer/financial/printing regressions. JSON results: `artifacts/tablet-ux/v16.5.12-dev.2.2.34/final-regression-verified/`.
- The first consolidated browser attempt was **155/156**, with only the synthetic Stable-upgrade test timing out because `/upgrade/` returned `Not found`. The isolated worktree's default `LND_STABLE_ROOT` pointed to a nonexistent sibling. The repository's established Stable fixture `/Users/rcepres/LND/laba-nice-day-demo` was supplied; focused upgrade check passed 1/1, followed by the full 156/156 pass. No test assertions were weakened.
- Screenshot evidence was visually inspected at the actual CSS target 1097×634 (browser emulation), reduced-height landscape, and phone portrait. See `artifacts/tablet-ux/v16.5.12-dev.2.2.34/final-evidence/`. This does not constitute physical acceptance.
- The signed-in persisted `.33` upgrade fixture verifies the existing session and saved records without signing in again; Inventory Settings controls are rendered at nonzero dimensions, visible, enabled and interactive; migration retains stock and history; reload is idempotent; demo-label suppression and independent DEV branding remain correct; no uncaught page error was observed.
- DEV publication is verified: release/source commit `c2038feadb7dea0d65c845c5aba301dc5518af8f`; Pages legacy build `1477225882` is `built` for that SHA. Live root, `sw.js`, manifest and inventory assets match local hashes; app and service-worker cache both report `.34`; manifest retains DEV name, relative start/scope and standalone display. Isolated Chrome/CDP confirmed worker control, offline reload, DEV/Stable localStorage origin isolation, Stable v16.5.11, and zero page errors. Stable code/settings were not modified. `.33` is immediate rollback.
- Physical acceptance for .34 is pending. Earlier .33 physical acceptance items remain open, not passed. Non-inventory physical checks deferred from .27 also remain open. This publication does not close them.

## DEV .33 — INV-01 / REG-01 correction — published 2026-12-17

- The owner reported on physical .32 that Settings → Inventory was blank despite System Administrator sign-in and normal General settings. This is recorded as a .32 physical failure; remaining .32 physical inventory checks are deferred, not passed.
- Reproduced with persisted, unlocked `.31`-format synthetic state. Startup initialized Settings tabs before the dynamically created redesigned Inventory panel existed; a fixed panel-node list then kept the late panel hidden. No exception, authorization condition, CSS-only hiding, asset mismatch, PWA-only behavior, or service-worker inconsistency caused the reproduced failure. Existing settings-tab render timing in fresh sign-in fixtures had masked the issue.
- Correction verifies actual visible Inventory controls, initializes safe inventory settings structure before health checks, and shows a non-destructive data diagnostic when persisted inventory is invalid. Saved business state is not reset, cleared, or migrated by this correction. Custom category binding is synchronous to avoid a rapid-input race discovered in the final regression.
- Demo-label behavior: only generated `#demoHeaderBadge` is governed by Show demo labels. The visible System Administrator name is persisted account data; it remains. DEV badge/branding remains independent. No payment warnings or user identity text was removed.
- Evidence on immutable candidate `74742c3ecfe81e0ae416cd5ecbaac326160e4c9e`: persisted-state focused tests 4/4, inventory engine 30/30, full Playwright suite 154/154, one worker. Screenshot at 1097×634: `artifacts/tablet-ux/v16.5.12-dev.2.2.33/focused/inventory-settings-persisted-session.png`.
- Publication: Pages run `50018664129` completed successfully; Pages deployment `8627311623` state `success`, source SHA matches `74742c3`. Live app, manifest and service worker returned 200 and their SHA-256 values match the candidate. Live version .33, service-worker cache `lnd-demo-dev-v16.5.12-dev.2.2.33`; manifest name/short name `Laba Nice Day DEV` / `LND DEV`.
- Post-publication isolated Chrome smoke: DEV service worker controlled the page; the .33 cache was active; offline reload retained the app/version; a synthetic localStorage sentinel written on DEV was absent at Stable origin. Stable `lnd.rbcepres.com` remains v16.5.11. No Stable, Printer Bridge, GuestPix, or Hybrid Lab resource was changed.
- .32 is the immediate DEV rollback target. .33 physical acceptance is pending. Prior .30 inventory acceptance remains accepted; the .32 remaining inventory checklist and non-inventory .27 physical acceptance remain deferred/open as previously recorded.

## .32 baseline reproduction and .33 viewport matrix — 2026-12-18

The persisted-session regression failed on an untouched .32 archive: Settings tab visible, Inventory panel computed `display:none`, 0×0. A same-origin synthetic .31→.32 app-source transition retained schemaVersion 21 / inventory modelVersion 1 and reproduced the same result. For .32→.33, persisted Basic and Packaged configurations each rendered a 759×512 settings panel at 1097×634 CSS, DPR 1.75; computed display/visibility/opacity were block/visible/1. The mode control was visible, enabled, and interactive. There were no uncaught page exceptions. Headless display-mode standalone was false; this is not physical PWA evidence.

After adding DPR/geometry assertions to the focused Playwright spec, a follow-up run timed out during Chrome CDP startup before test execution. Memory showed about 6.4 GB swap in use; no repeat was attempted. The previous 154/154 result remains valid for unchanged application code. Direct source-matrix evidence is in `artifacts/tablet-ux/v16.5.12-dev.2.2.33/baseline-comparison.md`; expanded assertions remain for the next reliable regression run.

## Cross-project boundary — Hybrid Lab H8

Owner reports Fold 7 H8 native Android printing passed in the separate `lnd-hybrid-lab` project at checkpoint `5e58cf6`. This is not LND Classic, Printer Bridge, or Web Bluetooth acceptance evidence and does not change any LND Classic gate or test result. See `PRINTING_DIAGNOSTICS.md` for the limited cross-project reference.

## DEV .32 branding — published 2026-12-17

Candidate commit `5b61904b2653e7f0a1b1d25d3b18f0451eadbc2b` adds a DEV-specific install name, orange DEV-badged install/favicon assets and a DEV-only header indicator. It preserves the manifest URL, implicit identity (no explicit `id` existed), `start_url`, scope, standalone display, service-worker registration/scope, storage and offline data behavior. DEV assets are separately named and are not part of a Stable bundle; the runtime header/favicon guard is false on the production URL and Stable Pages path.

- Focused branding checks: **2/2 PASS** (manifest identity/name/icon metadata, icon PNG availability, worker precache listing, canonical DEV vs production path, header badge bounds at 1097×634 and 390×844).
- Inventory engine: **30/30 PASS**.
- Consolidated browser regression: **150/150 PASS**, one worker, synthetic data, port 4174, installed Chrome/CDP fixture. The full suite retains the previous .31 coverage and includes offline/service-worker, payment, inventory, backup and synthetic upgrade/rollback checks.
- Static checks: JavaScript syntax, manifest JSON, new asset presence, and `git diff --check` passed.
- Consolidated Playwright JSON: `artifacts/tablet-ux/v16.5.12-dev.2.2.32/final/playwright-results.json`; test-generated .32 outputs are separated from historical screenshot evidence.
- DEV Pages deployment `50010584646` succeeded for source commit `027adb771aacfadcbb90bb25b4c72898228909a1`; its app/service-worker files match tested candidate `5b61904b2653e7f0a1b1d25d3b18f0451eadbc2b`. All 21 precached files match tested candidate bytes. Live app shell, manifest and worker returned HTTP 200; live HTML carries .32 and the DEV indicator; manifest name/short name and standalone scope are correct; worker cache is `lnd-demo-dev-v16.5.12-dev.2.2.32`.
- No browser-local records were modified. Stable v16.5.11 remains unchanged. Published DEV .31 (`a354d3a741546170f4cd63d5ca5081c756de3867`) is retained as immediate rollback target; .30 is also preserved.
- Candidate Playwright tests cover service-worker control and offline reload; an additional live-origin offline browser run was not performed. DEV (`rbcepres.github.io`) and Stable (`lnd.rbcepres.com`) have distinct origins, preserving browser-enforced storage partitioning; a post-publication browser sentinel test was not run. Physical Android launcher name/icon propagation and installed-tablet header acceptance remain pending. Use `OWNER_DEVICE_ACCEPTANCE.md` and safe refresh instructions in `DEV_BRANDING.md`; do not uninstall, clear site storage or reset data.

This automated evidence applies to the exact application candidate commit above. Later project-documentation updates do not change application files. It is not physical device acceptance.

## .30 inventory physical acceptance — owner confirmed PASS — 2026-12-17

The owner confirms all 15 consolidated inventory acceptance items for published DEV v16.5.12-dev.2.2.30 passed without exceptions. Close inventory redesign milestone I8 and use .30 as the owner-accepted inventory baseline. This acceptance applies only to inventory redesign; non-inventory physical acceptance deferred from .27 remains pending. Stable v16.5.11 is unchanged.

## .31 inventory-only reset — verification status

Authorized scope: Settings → Inventory owner/System Administrator-only **Reset Stock Quantities** and **Reset Inventory Configuration**. Both require a full JSON backup download and explicit off-device verification, a required reason, and exact typed confirmation. Synthetic browser tests verify backup contents, stock/package zeroing, archival instead of deletion, cleared active consumable defaults, automatic-deduction setup gate, audit/movement history, preservation of orders/payments/customers/services and reload persistence. Cancel leaves state unchanged; attendant reset is rejected. Reset configuration is guarded against active transactions that still reference affected products.

Immutable application candidate `470043cfc86afdf607ad41a4fd0e01ac5ecf70f5`; final test tree `5e5182969d231435560e8f53992484538d66e272` contains only test-fixture/evidence path changes after the app candidate. Final consolidated run: **30/30 inventory-engine tests and 148/148 Playwright tests passed**, one worker, synthetic records, port 4174 and installed-Chrome CDP. This retains the full 143-test .30 browser coverage and adds five reset tests. The separate focused rerun for previously affected settings/mode flows and reset tests passed **14/14**. Earlier initial full-run failures came from stale test selectors/counts after moving mode settings into Settings → Inventory, and an omitted local Stable fixture environment variable; after correcting those test setup issues, the consolidated run passed. No physical acceptance is claimed for .31 solely from browser automation. .30 remains the rollback release. Do not use reset against actual business records as a test; production data has separate backup and release safeguards.

### .31 DEV publication/runtime — 2026-12-17

- DEV Pages source remains legacy `main`/root. Release commit `412c7ca4c51ed78d14bb32e0e6094b951086f923` is at remote `main`; Pages build `1472967597` reports `built` for that commit.
- Live app version: `v16.5.12-dev.2.2.31`; active service-worker cache: `lnd-demo-dev-v16.5.12-dev.2.2.31`. Live index, worker, manifest, inventory engine, inventory adapter and v27 script matched local tested candidate SHA-256. Manifest start URL and scope are `./`, display is `standalone`.
- Fresh isolated Chrome smoke passed: DEV worker controls the app, offline reload serves .31 with local app data intact, and a synthetic DEV marker is absent from Stable origin `https://lnd.rbcepres.com/`. Temporary Chrome profile and marker were removed. Stable still serves v16.5.11 and `lnd-demo-v16.5.11`.
- Test/application lineage: app commit `470043cfc86afdf607ad41a4fd0e01ac5ecf70f5`; final tested tree `5e5182969d231435560e8f53992484538d66e272`; release commit `412c7ca4c51ed78d14bb32e0e6094b951086f923`. Final evidence is 30/30 engine and 148/148 Playwright, one worker. The release commit changed documentation only relative to the final tested tree.
- Immediate rollback is published DEV .30 at `802901037f3ba5e8349ca47fdf307b2bbd792c31`. No .31 physical acceptance is implied; non-inventory physical acceptance deferred from .27 remains open.

## .30 inventory visual correction — owner physical acceptance PASS — 2026-12-17

Owner reports DEV .29 physical acceptance item #1 failed on the Infinix tablet. The corrected candidate is `v16.5.12-dev.2.2.30` and is prepared for DEV-only publication; .29 remains the rollback target. This correction does not change the inventory engine, accounting, migration, permissions, movement history, order integration, financial rules, or storage.

Application candidate: `4c08e40a2bab18a85c112b56a78ae348eaa62632`; final immutable tree used for consolidated tests: `c1851b1ff8ee352f1c8652a8526b1af32cc994b2` (app files identical; test-only fixture corrections). Final evidence: 27/27 engine tests and 143/143 one-worker Playwright tests passed. This preserves the previous 141 Playwright cases and adds two targeted checks. Focused layout/product checks passed 2/2. Assertions measure shared header/row column geometry, no horizontal overflow, content/list scroll containment, bounded status pills, panel widths and responsive geometry. Synthetic stock only.

Nine final screenshots were captured and visually inspected against the approved inventory mockup: `artifacts/tablet-ux/v16.5.12-dev.2.2.30/`. The exact actual tablet photograph was not available in the repository attachments; comparison used the approved mockup and the .29 implementation screenshot, plus the owner's written observed defects. This does not replace physical tablet acceptance.

Final full-run fixture corrections: the restore quota injection now occurs immediately before restore commit (the earlier test injected it before navigating away and accidentally failed the navigation save); the category test now selects the capitalized display label; and the synthetic upgrade server is given the actual local Stable root. The focused rerun passed those 3 cases, and final full suite passed. These were test-fixture mismatches, not .30 application failures.

At this checkpoint, physical acceptance was pending; the owner subsequently confirmed all 15 inventory acceptance items passed without exception. I8 is closed. This does not infer non-inventory acceptance deferred from .27. The .30 publication and live deployment verification are recorded below.

### .30 DEV publication and runtime verification — 2026-12-17

Published release commit: `802901037f3ba5e8349ca47fdf307b2bbd792c31`; it is a documentation-only descendant of final tested tree `c1851b1ff8ee352f1c8652a8526b1af32cc994b2`, with application files unchanged. GitHub Pages uses legacy `main`/root source and reports the build for `8029010` as `built` (updated 2026-12-16 21:14:27 UTC). Live DEV URL: https://rbcepres.github.io/laba-nice-day-demo-dev/; live HTML reports .30 and `sw.js` cache is `lnd-demo-dev-v16.5.12-dev.2.2.30`. Live index, worker, manifest, inventory redesign and v27 script SHA-256 values match local release files. Manifest remains relative-root scoped and `standalone`.

An isolated installed-Chrome headless smoke passed: DEV worker controlled the page, .30 cache was active, offline reload served .30 with app data present, and a temporary same-key marker stayed separate between DEV and Stable `https://lnd.rbcepres.com/`. The browser context and synthetic markers were cleaned up. Stable remains v16.5.11. This is browser-emulated runtime evidence, not physical acceptance. Immediate rollback remains published .29 app commit `d4c3079708b7a165266b7f69d87d9aa8e8dd8fc5`.

## Latest status — 2026-12-16

Stable v16.5.11 production physical acceptance remains pending. DEV .25 remains the latest owner-accepted physical candidate. Local v16.5.12-dev.2.2.27 is unpublished and has fresh consolidated automated evidence of 129/129. Physical acceptance of .26/.27 is still open; do not infer physical acceptance or publication from automated results.

## .23 physical acceptance and .24 DEV publication — 2026-12-16

Owner reports physical acceptance of DEV .23 complete, with all checklist items passing except the eight items approved for correction in .24: compact consumables summaries; configurable initial cash received; pinch behavior; merchant GCash QR controls/attendant display; duplicate-name detection; receipt amount-column wrapping; transaction-details affordance; and Basic inventory stock-list presentation. This records the owner's .23 result; it does not imply the changes below have been physically accepted.

Published DEV commit: `33930a0aba165d612305d83265b8627b55e29a46`, v16.5.10-dev.2.2.24, based on .23 (`d470fd7bd550ef93b08d72c15466e0f7853dfcc6`). GitHub Pages deployment `8581014721` succeeded; deployment status is `success` at `https://rbcepres.github.io/laba-nice-day-demo-dev/`. Live app, service-worker cache, manifest, `v24.js`, and `v24.css` returned HTTP 200; app and cache markers both report .24. The local runner covered 105 tests (96 retained plus 9 new): 102 passed on first attempt and 3 passed on retry after browser setup/auth timeouts. The four timeout cases in the initial no-retry run were separately rerun and passed 4/4. Synthetic data, isolated contexts, dedicated port 4174. Evidence/screenshots: `artifacts/tablet-ux/v16.5.10-dev.2.2.24/final-retry/`.

### Automated run environment note — not application failures

The first consolidated run had four timeouts during browser/page setup or an unstable UI click; all four cases passed in a focused rerun. A second consolidated run passed 102 on the first attempt and three cases only after retrying transient auth/page setup delays. Final runner status was passed with zero final failures. No `.24` product assertion failed in the final run. Retain the timeout traces separately from application acceptance failures.

Targeted coverage checks compact summaries without renaming products; zero/exact Cash Received defaults and no payment before confirmation; merchant QR owner controls, attendant display, IndexedDB persistence/offline availability; normalized duplicate-name matching and explicit separate creation; pinch suppression with image zoom exception; Basic stock filters and responsive layout; Cards/List details cue; receipt monetary-column geometry; retained financial, inventory, offline, service-worker, backup, and workflow regressions. Screenshots include populated New Order, Cards, List, Details, receipt, QR settings, and Basic inventory at tablet/phone viewports.

Focused owner retest for .24 only: verify all-load and per-load compact names/icons; Cash Received Zero and Exact preference including confirmation; owner upload/preview/replace/remove merchant QR and attendant display offline; same-name customer selection and explicit distinct-customer confirmation in Customers and New Order; receipt amount alignment in preview and printed receipt; details affordance in Cards and List; Basic inventory filters, stock quantities/status/actions on the Infinix tablet and phone. Existing physical passes for .23 remain accepted unless one of these changes affects that workflow. QR image remains outside JSON backup, available only on the device through IndexedDB; this limitation is accepted for MVP. Browser pinch suppression is best-effort and cannot override all OS/browser accessibility gestures.

Candidate `.24` is published to DEV. Its physical retest remains open; do not infer physical acceptance from Playwright. Preserve .23 as immediate rollback. No Stable promotion is authorized.

## MVP closure — 2026-12-15

**MVP completion: 100%. All six gates are closed.** Accepted production baseline: Stable LND v16.5.10, source/Pages commit 1a4a28492fe1844cde81508b27884d87d8bc597f, GitHub Pages deployment 8553823134, existing production URL https://rbcepres.github.io/laba-nice-day-demo/.

- Gates 1–3: core workflows, workflow improvements and owner monitoring complete.
- Gate 4: owner-reported tablet and hardware acceptance complete, transport accepted. Physical cash-drawer-on-Cash and no-drawer-on-GCash tests remain explicit owner-approved exceptions: not tested and not passes. Any remediation is deferred; attendant has physical keys.
- Gate 5: owner verified an off-device JSON backup and approved promotion; Stable app and service-worker cache versions match.
- Gate 6: owner production smoke PASS for launch/version, existing records/payments/settings/reports, offline reload with records intact, and reconnect without loss or duplication.

Stable app version is v16.5.10; service-worker cache is lnd-demo-v16.5.10. The Gate 6 owner evidence is recorded in this acceptance record and the project handover. The detailed release provenance and preserved rollback target are in RELEASE_READINESS.md.

## Gate 4 closure — owner physical acceptance and exceptions — 2026-12-15

Owner evidence for published DEV .19:
- Tablet-only checks: **12/12 PASS** (aggregate; no per-check mapping was supplied).
- Printer Bridge READY, receipt printing, released receipt reprint, individual and multiple load labels, offline printing, disconnect/reconnect recovery, and reboot/background reliability: **PASS**.
- Transport: **PASS** — actual negotiated MTU 240, acknowledged job chunk 237 bytes, and successful write callbacks.

Owner-approved exceptions — **deferred, not PASS**:
- Physical drawer activation on Cash payment was not tested; deferred by owner. Attendant has physical drawer keys.
- No-drawer behavior for GCash-only payment was not tested; deferred by owner. Attendant has physical drawer keys.
- Any remediation resulting from these two unperformed tests is also deferred.

Gate 4 is **CLOSED with the two owner-approved exceptions recorded above**. Do not infer that drawer behavior was physically tested. Do not repeat accepted checks. All six MVP gates are now closed.

## Current DEV release

- Published: v16.5.10-dev.2.2.19. Pages source commit `e96d0acdd9c521beba5e5078a33851707afbced4` on DEV `main`.
- GitHub Pages: `built` at 2026-12-14 22:50:36 UTC; build record `1465905398` matches the approved source commit.
- Live application: HTTP 200, version .19. Service-worker cache: `lnd-demo-dev-v16.5.10-dev.2.2.19`.
- DEV URL: https://rbcepres.github.io/laba-nice-day-demo-dev/.
- Immediate rollback baseline: .18 Pages source `75ef473f01aa5c0d2aef180b263fa02f5f13d5da`; application implementation `aacd9febb9c51fe27f964fa113a05d5f1cdb6f6b`. This commit remains an ancestor of .19 on remote main.
- Stable remained at v16.5.7 when DEV .19 was published; the later v16.5.10 production deployment is recorded at the top of this file.

## .19 pre-production correction — published; owner physical results recorded above

- Candidate v16.5.10-dev.2.2.19 is published as described above; .18 remains the preserved rollback baseline.
- The existing .19 correction preserves side navigation and three-panel New Order in regular Chrome landscape at the 1097 CSS-pixel tablet width down to 450px available height. This explains the previously observed fallback when browser chrome reduced the viewport; `display-mode: standalone` remains determined by how Android launches the app and was not changed by these source updates.
- Landscape receipt and load-label print previews now use two columns: printer/status/settings and fixed print/dismiss actions on the left; an independently scrollable preview on the right. At 1097×634 the full synthetic receipt fits; at 1097×450 the preview scrolls while controls remain inside the modal. Portrait 800×1280 remains single-column.
- Targeted preview tests passed 3/3. The final one-worker Playwright suite passed **63/63 in 54.3 seconds**, retaining the prior 62 checks and adding the receipt/label preview layout/content checks. Synthetic records only; local port 4174. Screenshot evidence: `artifacts/tablet-ux/v16.5.10-dev.2.2.19/receipt-preview-two-column-1097x634.png`, `receipt-preview-two-column-1097x450.png`, `label-preview-two-column-1097x450.png`, and `receipt-preview-single-column-800x1280.png`. Full JSON: `artifacts/tablet-ux/v16.5.10-dev.2.2.19/playwright/playwright-results.json`.
- The source diff changes print-preview classes/CSS only; receipt text generation, load-label rendering, ESC/POS payload builders, cash calculations, and Printer Bridge calls were not changed. Preview DOM content was asserted unchanged across viewport changes. This is browser acceptance, not physical printer acceptance.
- Publication verification: remote DEV `main` equals `e96d0acdd9c521beba5e5078a33851707afbced4`; Pages build record `1465905398` is `built` for that commit. Live DEV returned HTTP 200, displayed version .19, and served `lnd-demo-dev-v16.5.10-dev.2.2.19` from `sw.js`.

## Receipt payment fields — current behavior inspected, no semantic change

- `Cash` is the payment method. Its displayed amount is the ledger payment amount applied to the balance (`payment.amount`), capped at the amount due.
- `Cash received` is the actual tender supplied (`payment.tendered`) and appears only when the stored tender/change pair passes validation. `Change` is `payment.change`. Missing values on older payment entries are left undisclosed; no tender amount is inferred.
- Exact tender: applied amount equals tender, change is zero. Excess cash tender: applied amount is capped at the balance due and the excess is shown as change. Partial cash tender, when partial payments are enabled: tender is applied, change is zero, and the remaining balance stays due. If partial payments are disabled, a new below-balance payment is rejected. Existing partial balances can still be settled.
- Receipt `AMOUNT PAID` currently uses the total of valid recorded payment entries (`recordedTotal`), not only the verified total. Thus a valid pending GCash entry is included in this label under current behavior. A missing legacy ledger produces no invented payment/tender fields. Label wording review remains explicitly deferred in the post-production roadmap.

## Automated evidence

- .17 consolidated Playwright: **55/55 passed**, one headless worker, synthetic data, dedicated port 4174; 42.5 seconds.
- Coverage retains the accepted .16 50-test set and adds phone sticky-navigation geometry, transaction action placement/details, emoji navigation, Settings category geometry, and Prewash migration coverage.
- Build/test artifact and screenshots: `artifacts/tablet-ux/v16.5.10-dev.2.2.17/`.
- Exact owner physical acceptance checklist: `OWNER_DEVICE_ACCEPTANCE.md`.

## Physical acceptance — .19 owner report and owner-approved exceptions

| Acceptance item | Current evidence |
|---|---|
| Tablet-only acceptance | Owner-reported 12/12 PASS; aggregate only, with no test-by-test mapping supplied |
| Bridge readiness, receipt, released receipt reprint, individual/multiple labels, offline printing, disconnect/reconnect, reboot/background reliability | Owner-reported PASS |
| Cash drawer activation on a qualifying Cash payment | Owner-approved exception: deferred, not tested/pass; attendant has physical drawer keys |
| No cash drawer activation for GCash-only payment | Owner-approved exception: deferred, not tested/pass; attendant has physical drawer keys |
| Negotiated MTU, effective job chunk, acknowledged write mode | PASS — MTU 240; 237-byte chunks; successful write callbacks |

The owner-confirmed checks do not need to be repeated unless a later change or defect affects them. Because the tablet-only result was supplied as an aggregate, this record does not infer individual outcomes for Amend Order, mixed-payment reconciliation, keyboard, or other checklist substeps. The owner checklist preserves historical procedures and records the completed production smoke; no MVP acceptance action remains open.


Prior automated financial, restore, backup, responsive emulation, and upgrade/rollback tests are not being repeated manually here. Hardware commands and mocked Printer Bridge endpoints do not constitute physical printing acceptance.

OWNER_DEVICE_ACCEPTANCE.md preserves the acceptance procedures and owner results. No further MVP smoke test is outstanding.

## Release disposition

All six MVP gates are closed. Stable v16.5.10 is the accepted production baseline. Gate 4 drawer tests remain owner-approved exceptions, not passes.


## .17 physical review findings and .18 retest

Owner physical review was on Infinix XPAD 30, landscape CSS viewport 1097×634 at DPR 1.75. Confirmed .17 passes retained: phone navigation, navigation emoji, Settings category rail, transaction detail access, view preference persistence, and tested payment workflows. Cards/List presentation and transaction action sizing require correction. Prewash post-creation add-on behavior passed; New Order selection was missing. Native keyboard limitation is documented as device-level by owner; no custom keypad/redesign in .18. Amend Order, physical offline, and printer/drawer remain unconfirmed.

Candidate .18 corrects Cards/List geometry, transaction detail Close control and payment status colors; adds New Order Prewash with load association and receipt snapshot. Targeted suite passed 5/5. The retained 55-test suite plus five new checks passed 60/60. No owner physical acceptance is inferred from browser tests.


## .18 published candidate automated evidence

- Consolidated Playwright: **60/60 passed** in 48.1 seconds, one headless Chromium worker, synthetic records, isolated port 4174. This retains all 55 accepted .17 checks plus five .18 geometry/modal/payment/Prewash checks.
- Targeted .18 run: 5/5 passed.
- Candidate source commit: `aacd9febb9c51fe27f964fa113a05d5f1cdb6f6b`. Version/cache: `v16.5.10-dev.2.2.18` / `lnd-demo-dev-v16.5.10-dev.2.2.18`.
- Screenshots and final JSON results: `artifacts/tablet-ux/v16.5.10-dev.2.2.18/`. Screenshots: `cards-single-1097x634.png`, `cards-multiple-incomplete-row-1097x634.png`, `list-populated-1097x634.png`, `transaction-details-close-1097x634.png`, `new-order-prewash-selected-1097x634.png`.
- The regression verified single/multiple/incomplete-row card geometry; six aligned list columns and no overlap; phone page width; normal Close geometry; text/color payment states; Prewash configured price, quantity, load association, total, receipt preview and offline reload persistence.
- DEV publication is verified. Owner physical retest remains pending; browser tests do not establish actual tablet keyboard, offline hardware, printing, or drawer acceptance. .17 remains the immediate rollback baseline.


## .19 physical diagnostic finding and local correction

Owner diagnostic on the Infinix XPAD 30 reports PWA standalone = No. Chrome tabs/address bar are visible. Preserve local records; do not uninstall, clear site data, reset storage, or reinstall as the first recovery step.

Source comparison found no install configuration regression: the manifest (start_url: ./, scope: ./, display: standalone) has the same SHA-256 at the .14 physical-layout baseline, .17 and .18. The service-worker registration block also matches byte-for-byte; .18's service-worker change is only its versioned cache key. The evidence does not identify why Android/Chrome opened a browser tab. A standard Chrome URL launch is not standalone; the existing installed app icon should be used to test installed mode.

The layout regression is explained by the shared min-height:600px condition on the landscape rail, three-panel New Order CSS and JavaScript mode switch. Chrome's browser controls reduce available CSS viewport height; below 600px, all three revert together, causing cramped horizontal navigation, two-panel order entry, and the checkout dock portal.

The local .19 correction removes the height gate while retaining compact short-height styling. On the 1097px target it keeps navigation accessible and three panels at heights 450, 500, 599, 600 and 634. No storage or financial changes were made.

- .19 full Playwright regression: 62/62 passed in 51.4 seconds, one headless worker, synthetic data, dedicated port 4174. Includes the retained 60 checks and two targeted PWA/reduced-height checks.
- Evidence: artifacts/tablet-ux/v16.5.10-dev.2.2.19/, including regular-Chrome screenshots at 1097x450 and 1097x634 and final JSON results.
- Initial .19 reduced-height regression was 62/62 before the receipt/label preview layout was added. The final .19 suite is 63/63 and publication is recorded at the top of this file. Physical launcher-mode and reduced-height device retests remain pending; Stable was not deployed.


## Post-MVP candidate .20 — automated and DEV publication evidence

Stable v16.5.10 remains the accepted production baseline. Owner approved M1–M3 work only. Candidate v16.5.10-dev.2.2.20 is published to DEV; no Stable deployment occurred.

M1: targeted 1/1; M2: targeted 2/2; M3: targeted 2/2. These focused checks cover landscape panel geometry/scrolling and Settings rail, partial customer search, zero-value unpaid order creation, mixed Cash/GCash receipt fields, compatible add-on grouping, and unknown legacy payment disclosure.

The final consolidated run passed **68/68** in 1.4 minutes on one headless worker, using synthetic data and port 4174. It retains the .19 coverage and includes M1–M3 regressions. The first runs identified stale .19/cache/receipt/consumables expectations and a measured checkout footer extending about 7px beyond an 800px layout viewport. The suite was updated to the verified Stable v16.5.10 fixture and .20 application/cache version; border-box sizing and a reduced panel height budget corrected the geometry. The final suite passed. Candidate viewport screenshots are preserved under `artifacts/tablet-ux/v16.5.10-dev.2.2.20-final/screenshots/`; final test results: `artifacts/tablet-ux/v16.5.10-dev.2.2.20-final2/playwright-results.json`. Do not record earlier runs as final acceptance.

M4 source audit: active model has products, packages, dispensing containers, movements, thresholds and service consumption rules; no independent Disabled/Basic/Advanced mode exists. Older helpers reference `inventory.items`, but the v15 IIFE replaces active consumption/render functions before normal UI interaction. Effective consumption uses products/containers. Automatic deduction is invoked through washer machine assignment; the no-machine stage-start path does not visibly invoke it. The asynchronous `inventoryConsumed` boolean is not a per-event idempotency key and does not robustly handle partial failure. Payment, release and print are not current deduction triggers. Movement history is capped at 1,000. No inventory change is included in .20.

Active AI-assisted effort ranges, owner wait and physical-test exclusions are recorded in ROADMAP.md. Next task is the one-worker consolidated regression; then update this checkpoint with exact result and assemble the owner review package.


### .20 owner acceptance after DEV publication

No physical acceptance is inferred from automated tests. On the published DEV .20, use the Infinix tablet at landscape 1097×634 to verify: expanded consumables does not move service/customer controls or displace payment; panel content scrolls independently while Payment/Confirm remain stationary; standard and customized per-load consumables summary is correct; customer search matches name/phone/address; Unpaid / PHP 0 creates an unpaid order; and full/partial/mixed payment labels and calculations remain accurate. With the Printer Bridge, print a synthetic mixed Cash+GCash receipt and confirm readable applied-payment, tender, change, previous/current and balance fields, plus compatible add-on grouping. Record pass/fail and a screenshot/photo for each failure. Do not alter actual records during this acceptance.

Owner actions: physical acceptance of published .20 and review of the inventory workflow proposal. Stable v16.5.10 remains the production baseline; Stable v16.5.11 promotion requires a separate future approval after M5/M6.

### .20 DEV deployment verification

- Application implementation: `df8e6a14b8367c0435036e839de74d05c9bd246d`.
- Pages source commit: `0a0e97bc4a9a1efb355485d294b68c26e89a8c6e` (documentation-only child; served application files match implementation commit).
- Pages deployment run `49451308628`: completed successfully. Live URL returned HTTP 200; version and service-worker cache both match .20.
- Live/local SHA-256 matches: `index.html` `aa813269ee0eccfe6445840d7f828c50d3afd20dbbeb0b29a3da6abd1bb64988`; `sw.js` `e535da7d6a42127ec31e1ccb5d18a972c43c7b8e5471e7cdf77bfe5e2e6d1674`.
- DEV rollback tag: `dev-rollback/v16.5.10-dev.2.2.19` → `e96d0acdd9c521beba5e5078a33851707afbced4`. Stable remains v16.5.10 at `1a4a28492fe1844cde81508b27884d87d8bc597f`.
- M4 proposal: [INVENTORY_WORKFLOW_PROPOSAL.md](INVENTORY_WORKFLOW_PROPOSAL.md). This is assessment only, not authorization to implement inventory behavior.


## Historical post-MVP M4 implementation .21 — local parent, unpublished

- Baseline: published DEV .20 implementation `df8e6a14b8367c0435036e839de74d05c9bd246d`; immediate DEV rollback remains .20. Accepted Stable baseline remains v16.5.10 commit `1a4a28492fe1844cde81508b27884d87d8bc597f`.
- Candidate application and service-worker cache versions both identify v16.5.10-dev.2.2.21. Implementation commit `53c5db40197436ca981840b54fdd44d08509c68a` is local and unpublished.
- Owner-approved implementation includes inventory modes, Basic stock UI, Advanced preservation, disabled-mode history, exact-once deductions/retries, amendments/cancellations, and disabled-by-default establishment support. Details and source evidence are in `INVENTORY_WORKFLOW_PROPOSAL.md`.
- The 22 M4 checks cover migration defaults; mode/data preservation; Disabled behavior; Basic products/units/receiving/adjustments/thresholds; exact-once and atomic deductions; Basic Order Management and Sales Recorder confirmation triggers; stage start with/without a machine; tracking-setting changes; shortage/retry; amendments/cancellation/restoration; offline persistence; and establishment preservation. Exact combined test evidence will be recorded after final regression.
- The retained 68-test regression baseline remains included in the final 90-test run. No physical acceptance is inferred from candidate tests.
- The trigger decision is resolved and implemented: Operations Tracking OFF → order confirmation; ON → relevant stage start independent of machine assignment; automatic deduction OFF → manual movements. Physical M1–M4 acceptance remains open.
- Physical acceptance remains outstanding for affected M1–M4 UX and inventory screen at 1097×634/reduced-height Chrome landscape. Do not alter existing stock data; use isolated synthetic data. Gate 4’s drawer tests remain owner-approved exceptions, not PASS.

## .21 final automated regression checkpoint — 2026-12-15

- Result: **90/90 passed**, zero skipped/flaky, 70.2 seconds; one headless worker, synthetic data, isolated contexts, dedicated local port 4174. This retains the prior 68 tests and adds 22 M4 tests.
- Evidence: `artifacts/tablet-ux/v16.5.10-dev.2.2.21-final-90/` (JSON and screenshots at 1097×634, 1097×450 and 390×844). A preliminary 89/90 run failed only because the test interacted before the asynchronous custom-category handler was attached; the test now waits for readiness, the targeted rerun passed 1/1, and the final suite passed 90/90. Failure evidence is preserved under `failed-run-before-test-wait-fix/`.
- Coverage includes modes/migrations, Basic stock operations, preservation, confirmation and stage triggers, machine-independent stage start, no duplicate deductions after settings changes, shortage/retry, amendment/cancellation/restoration, offline persistence, backup/restore, establishment toggle and existing financial/UX checks.
- No physical acceptance is inferred. Consolidated M1–M4 tablet acceptance remains open. The trigger decision is resolved.
- Conflict assessment found no unfamiliar LND changes or remote branches. Direct Pages deployment history was not accessible; see `PROJECT_HANDOVER.md`.

## .22 inventory correction and DEV publication — 2026-12-15

- Published DEV candidate: v16.5.10-dev.2.2.22. Package, UI, backup export, and service-worker cache version markers match. DEV .20 remains the rollback target; Stable remains v16.5.10.
- Confirmed .21 gap: a washer-stage start attempted the inventory deduction after the operation had already advanced. When detergent was short, the event stayed pending but the load could already be treated as started, limiting cancellation/retry recovery.
- Correction: for washer starts with and without machine assignment, apply the entire inventory event before advancing the load. If stock is short, no products or movements change and the load remains queued/not started; an authorized cancellation remains available. Restocking and retrying a replacement synthetic order applies the full event once. Capacity/queue rejection remains ahead of deduction. Confirmation-time trigger for tracking-disabled profiles is unchanged.
- Establishment support is owner/sysadmin-configurable, defaults OFF for fresh and missing-setting configurations, persists across reload, hides the New Order selector while OFF, and preserves historical customer/order associations. No establishment-specific customer-management filters/fields exist in the current application. Add Customer from Customers and wider Customers layout are implemented in published .23; see the .23 acceptance section.
- Final one-worker Playwright regression: **91/91 passed**, zero skipped/flaky, 68.6 seconds, synthetic data, isolated contexts and port 4174. This retains the prior 90 checks and adds the Dot shortage → cancel → restock → retry regression for both machine-assigned and unassigned stage starts; the expanded Dot test then passed a focused 1/1 rerun. Establishment coverage verifies default, persistence and data preservation. JSON and run summary: `artifacts/tablet-ux/v16.5.10-dev.2.2.22-final-91/`. Existing .21 responsive screenshots remain representative because .22 changes inventory-stage ordering only.
- A preliminary full run had 90/91 because its establishment visibility assertion inspected a field inside collapsed Customer details after reload. The saved setting and field hidden property were correct; the test now expands Customer details before checking visibility. The focused rerun passed 2/2 and the final full suite passed 91/91. Preliminary diagnostics remain in the local workspace and are excluded from the publication commit.
- Pages source commit `99ed1fc84692561017e9deedf733df0118037311` was published by successful Pages workflow run `49482653773` (build, report-build-status and deploy jobs succeeded). The live DEV URL returned HTTP 200 and served application version `v16.5.10-dev.2.2.22` with cache `lnd-demo-dev-v16.5.10-dev.2.2.22`. The deployed commit is a fast-forward descendant of rollback commit .20 `0a0e97bc4a9a1efb355485d294b68c26e89a8c6e`.
- Physical acceptance remains outstanding; automated tests do not infer device acceptance. No Stable source or deployment was changed.

## .23 Customers and custom-domain readiness — 2026-12-15

- Published DEV: v16.5.10-dev.2.2.23; Pages source commit `d470fd7bd550ef93b08d72c15466e0f7853dfcc6`; Pages run `49499321518` succeeded; app/cache both report .23. Published .22 (`99ed1fc84692561017e9deedf733df0118037311`) remains the immediate rollback target.
- Customers tab now supports owner/manager Add Customer, required name/contact validation, normalized contact duplicate detection, optional address, and Customer Type only while Establishment Support is enabled. New records use existing customer shape (`visits: 0`, `spend: 0`), audit creation, save to existing browser state, appear in Customers immediately, and are selectable in New Order. Existing edit flow now uses an in-scope HTML escape helper; table fields are rendered escaped.
- Customers layout uses available width at 1097×634 while preserving search, actions and a horizontally contained mobile table at 390×844.
- Five new targeted customer tests passed 5/5, including attendant permission denial. Full suite passed **96/96** in about 1.3 minutes, one headless worker, synthetic data, isolated contexts and port 4174. Three pre-existing backup/service-worker/upgrade tests initially had stale .22 expectations; after changing expectations to .23, those three passed 3/3 and the final full suite passed 96/96. First-run failure evidence remains under the earlier `.23-final` artifact folder; final JSON and run output are under `artifacts/tablet-ux/v16.5.10-dev.2.2.23-final-consolidated/`.
- Tablet and phone screenshots: `artifacts/tablet-ux/v16.5.10-dev.2.2.23/customers/`.
- Custom-domain assessment/runbook: `CUSTOM_DOMAIN_MIGRATION.md`. Stable Pages custom domain is set and verified; owner-created CNAME resolves at authoritative/public DNS, but HTTPS enforcement is off and TLS hostname validation currently fails. Further DNS/domain changes are paused per the latest owner instruction pending separate approval.
- M1–M4 physical acceptance remains owner-pending; perform the .23 Customers workflow/layout check in `OWNER_DEVICE_ACCEPTANCE.md`. Stable app/cache remain v16.5.10.

## Stable custom-origin verification — 2026-12-15

- Pages API reports `lnd.rbcepres.com`, `status=built`, `https_enforced=true`. Live TLS and GET checks returned 200 for the app shell, manifest, service worker, and 192/512 icons. Stable version/cache: `v16.5.10` / `lnd-demo-v16.5.10`.
- Manifest: `start_url: ./`, `scope: ./`, `display: standalone`. Old GitHub Pages Stable URL redirects to the custom origin; the completed chain ends at HTTPS 200. DEV remains at its existing origin, version/cache `.23`.
- Not verified: service-worker runtime control, offline reload, PWA installation/standalone launch, and browser-level DEV/Stable storage isolation. Two bounded headless Chrome attempts stalled before producing browser results. Physical tablet acceptance remains necessary; automated HTTP results do not replace it.
- Owner prefers a fresh custom-origin PWA and separate settings configuration, without importing synthetic transactions. Retain the existing PWA and its data until new-origin physical acceptance passes. Intended host is `lnd.rbcepres.com`; `lnd.cepres.com` is not the Pages-configured name.
- Owner accepts infrastructure verification only; browser runtime and physical acceptance remain open. Perform new-origin physical acceptance only after DEV .23 acceptance and separately approved Stable v16.5.11 promotion. Preserve the old PWA and browser-local data until the new installation passes. No current authorization for Stable promotion or feature expansion.

### Candidate source reference

Implementation commit: `53c5db40197436ca981840b54fdd44d08509c68a` on `feature/stable-v16.5.11-m1-m3`. Not pushed, published, or physically accepted.

## .24 physical acceptance follow-up and .25 correction candidate — 2026-12-16

Owner-reported .24 results: duplicate-customer flow **PARTIAL** (existing matches appeared only after Save and required opening the record from the warning); transaction-details affordance **NOT ACCEPTED** (tiny chevron under the order number did not communicate its purpose). These findings are recorded against .24 and are not converted into passes. Other .24 physical checks remain at their previously recorded state; no additional .24 physical acceptance is inferred.

Local .25 scope corrects both findings and adds a Dashboard reporting-period selector using the existing date predicate and `reportTotals` logic. Customers and New Order show matching names during typing with contact/address details and direct existing-customer selection/opening. Save-time checks and explicit confirmation for creating a distinct same-name customer remain. Transactions uses the owner-approved subtitle and a readable `Details ›` affordance in Cards and List. The date selector supports Today, Yesterday, Monday–Sunday This/Last Week, calendar This/Last Month, year-to-date/last calendar year, All Time, Single Date and validated inclusive Custom Range using Asia/Manila calendar dates. It filters the Dashboard and its sales/collections exports only; it does not filter actionable Transactions. Existing order-date sales, payment-date collections, undated legacy payment handling and outstanding-balance semantics are unchanged.

Fresh automated evidence is not complete. An initial focused run passed the Customers live-match, preset-boundary and inclusive reporting/legacy-payment checks; it exposed a missing Same name cue in the New Order picker and a repeated-render issue in the transaction affordance test. Both were corrected. Subsequent focused attempts stalled during local headless Chrome setup and were interrupted; they provide no pass evidence for the corrected code. The existing Playwright regression files are retained. Do not publish .25 or mark these checks accepted until a clean focused run and consolidated regression complete.

### .25 focused and consolidated regression — 2026-12-16

- Browser setup diagnosis: the interrupted Playwright result recorded `Fixture "browser" timeout of 0ms exceeded during setup` under `Launch browser`; no page or application code had run in that attempt. System checks found no orphaned LND browser/server process and port 4174 was free. At diagnosis, memory available was 34–40%; swap use was about 5.0–5.5 GB with no sustained swap-out growth in the sampled checks. A direct Playwright debug launch of Google Chrome 158.0.8127.108 succeeded and closed normally. Chrome logged repeated macOS `CVDisplayLinkCreateWithCGDisplay failed (-6670)` and allocator warnings, but these did not block startup. A later focused run confirmed browser setup and test execution. These setup timeouts are infrastructure events, separate from the following actual test findings.
- Focused .25 suite: **6/6 passed**. It covers live duplicate discovery in Customers and New Order, Cards/List Details label and subtitle, all date preset boundaries, inclusive custom ranges, legacy undated-payment handling, and Dashboard/CSV boundary parity. The CSV test confirms Order Sales uses order creation dates while Collections uses payment dates, including payments on earlier-created orders; undated payments are excluded from date ranges and included in All Time. Existing outstanding and payment semantics remain unchanged.
- Consolidated suite: **111/111 passed**, zero failed/flaky/skipped, one headless worker, synthetic contexts, dedicated port 4174, 1.4 minutes. Result JSON: `artifacts/tablet-ux/playwright-results.json` (111 expected, 0 unexpected, 0 flaky, 0 skipped). The run retains all prior tracked suites and adds six .25 checks.
- Initial consolidated run was 110/111 because the new visible Details label added a line to phone List rows; measured heights were 227.2px and 226.2px against the existing <220px assertion. The label now stays inline beside the order number on phone List view. The original geometry assertion passed in a focused rerun and the final 111-test run.
- The first CSV test attempt used an incorrect synthetic UTC timestamp that maps to March 4 at midnight in Manila, placing those orders inside the selected range. The fixture was corrected to 15:00Z (March 3, 23:00 PHT); final dashboard and CSV assertions passed. This was a fixture correction, not an accounting change.
- Candidate remains local and unpublished. .24 remains the rollback target. Physical retest of the .24 findings is still pending for the .25 DEV candidate; no physical acceptance is inferred from these automated results.

## .25 DEV publication and physical retest gate — 2026-12-16

- Owner-approved DEV publication is complete. Candidate tree and DEV `main` source commit: `2b4d244eda9079bf4ebc910f88bbb409a33f0f72`; Pages workflow run `49691340726` completed successfully (build, deploy and report jobs all success). Latest Pages build reports `built` for the same commit.
- Live DEV `https://rbcepres.github.io/laba-nice-day-demo-dev/` returned HTTP 200 and serves application `v16.5.10-dev.2.2.25`; `sw.js` returned HTTP 200 with cache `lnd-demo-dev-v16.5.10-dev.2.2.25`; manifest returned HTTP 200. Published app and service-worker cache markers match.
- Immediate DEV rollback remains .24 source commit `33930a0aba165d612305d83265b8627b55e29a46`. Stable was not modified: `https://lnd.rbcepres.com/` and its worker return HTTP 200 and continue to identify `v16.5.10` / `lnd-demo-v16.5.10`.
- The retained one-worker synthetic Playwright suite passed 111/111, zero unexpected/flaky/skipped. Focused .25 tests passed 6/6. Browser fixture setup timeouts occurred before application execution and are recorded separately from application findings.
- Owner physical retest remains open. Use the single nine-step consolidated .24/.25 checklist in `OWNER_DEVICE_ACCEPTANCE.md`; do not repeat previously accepted, unaffected workflows. No physical result is inferred from browser tests.
- No Stable deployment, production-domain change, Printer Bridge change, or GuestPix access/change occurred. No further .16.11 feature expansion is authorized. After owner confirms focused physical acceptance, prepare Stable promotion readiness for separate approval.

## .25 owner physical acceptance and Stable .11 preflight — 2026-12-16

- Owner confirms all DEV .25 physical acceptance checks passed. The consolidated .24/.25 focused retest is closed PASS; the previously accepted unaffected physical checks and owner-approved drawer exceptions remain as recorded. This confirms DEV acceptance only, not production-origin physical acceptance.
- Stable v16.5.11 promotion is owner-approved. Current Stable root is the custom-domain commit `b7aef408cbc1e680aa85cef9e239a09225793a6b`; it is the rollback target because it preserves the `CNAME` file. Prepared promotion commit `8495c3e58cd8fe8e9dd8bbb6cf05bf9386c723bd` is a fast-forward child.
- Prepared promotion files: `index.html`, `sw.js`, `v24.css`, `v24.js`, `v25.css`, `v25.js`, and `tablet-viewport-diagnostic.html`. Manifest, icons and CNAME remain from Stable. App version and backup-export metadata are normalized to `16.5.11`; cache name is `lnd-demo-v16.5.11`; worker cleanup targets prior Stable cache names only. The `CNAME` still reads `lnd.rbcepres.com`.
- Stable and DEV both report schema version 21. No schema-version migration is introduced. A temporary isolated-browser smoke on the normalized bundle passed HTTP 200, linked asset availability, active worker control, cache `lnd-demo-v16.5.11`, offline reload, and no page errors. This is bundle evidence, not production-origin acceptance.
- The last owner-confirmed off-device JSON backup predates the current Stable release state. Release instructions require a fresh verified backup before publishing. Deployment is held until the owner confirms a current backup is saved off-device and accessible. No Stable files or remote refs have been changed; no Pages deployment has been triggered.
- After deployment, verify production version/cache, manifest, worker control/offline reload, and browser storage isolation from DEV. Production physical acceptance remains a separate owner gate.

## Stable v16.5.11 and v16.5.12 DEV checkpoint — 2026-12-16

### Final .27 automated regression — 2026-12-16

- Browser diagnostic: Playwright's normal browser launch was blocked in the managed sandbox, while a directly spawned installed Chrome connected over CDP worked. The workaround is isolated to LND, uses one worker, a temporary browser profile, port 4174 and synthetic data. This is an execution-environment limitation, not a product failure.
- First full attempt passed 117/129 and identified stale candidate literals/cache expectations, a signed-out navigation setup in one offline test, an attendant-permission expectation inconsistent with the approved customer-create permission, mismatched inventory status text, a duplicate-name selector mismatch, and two package test fixtures that did not match the expected accounting. It also exposed a real missing refresh of order stock-status UI when the lexical cart renderer ran. The status refresh was corrected; the affected 13 scenarios passed focused 13/13.
- Consolidated regression: **129/129 passed**, one worker, synthetic data, dedicated port 4174. This includes all 111 retained tests and 18 targeted tests. Result JSON: `/private/tmp/lnd-full-129-final/playwright-results.json`.
- Coverage includes customer lifecycle and audit rendering, Stock History switching, package opening/reconciliation, Dot shortage recovery, inventory atomicity and retry, modal/background scroll behavior, page restoration, financial and payment behavior, offline persistence and upgrade/rollback. No APK, hardware, printer or physical-device acceptance is inferred.
- Candidate .27 remains local/unpublished. DEV .25 remains the latest owner-accepted physical candidate. Stable .11 production physical acceptance remains open. Next owner action: review the consolidated M1–M8 physical acceptance session after candidate review; DEV publication still needs explicit approval.

Stable .11 source `8495c3e58cd8fe8e9dd8bbb6cf05bf9386c723bd` deployed successfully in Pages run `49705848140`; app/cache, manifest/assets, service-worker control, offline reload and ephemeral DEV/Stable storage isolation were verified. Production physical acceptance is still **OPEN**, not passed.

DEV v16.5.12 local candidate .26, based on owner-accepted .25 `2b4d244eda9079bf4ebc910f88bbb409a33f0f72`, is uncommitted/unpublished. Targeted results: M1 nested modal scroll/position restoration PASS; M1 selected-page restoration and unavailable-page fallback PASS; M1/M2 Settings navigation/search PASS; M3 malformed consumption plans produce no stock/movement mutation PASS; M3 movement history retains 1,005 added events PASS; existing inventory M4 regressions 23/23 PASS in the earlier focused run; M5 stock summary/category/search/status/sorting/list check PASS in one successful focused launch. M6 Stock History has **no result** yet: a recent run failed during Playwright browser fixture setup before the page/test body. This is browser infrastructure failure, not an application failure. A combined launch was interrupted after repeating the same stall. No broad regression was run for .26; retain .25's 111/111 evidence separately.

Remaining M1–M6 automated work: test custom stock item creation/persistence/filter/count, role enforcement and owner-only history, reliable M6 navigation/filter rendering, complete the approved audit cases, then run retained 111 and consolidated suite once each after focused checks are stable. Physical acceptance remains later and distinct.

Open owner decision gates before associated implementation: customer deletion policy (unused hard-delete vs archive/dependency behavior, roles, confirmation/reason and archive restoration/discovery); Packaged mode accounting/migration, deterministic package selection, automatic vs attendant-select opening policy and treatment of unclassified stock. No deletion or Packaged-mode implementation has been made.

Follow-up: an M6 test did reach the app and exposed a real defect: clicking Stock History left the stock panel visible. A direct `onclick` panel-switch fix is now present but still needs a successful browser rerun. Separate runs also encountered Chrome setup stalls before test execution. Do not classify that setup event as an app defect, and do not call M6 passed until the panel, history content and filters all pass. The first movement-history test draft called a private closure helper and failed as a test-harness error; it was replaced by a persisted synthetic >1,000-movement check plus static guard against restoring the cap. Its rerun is pending.
# DEV .27 verification checkpoint — 2026-12-16

- Owner approved the customer lifecycle and Packaged inventory decision gates. No DEV publication is authorized yet.
- Candidate identifier: v16.5.12-dev.2.2.27 (local only, unpublished). DEV .25 remains the latest owner-accepted physical candidate. Stable v16.5.11 is unchanged; production physical acceptance remains pending.
- Retained regression test inventory is present. Playwright discovery reports 129 tests across 18 files, including the prior 111-test suite and 10 new .27 tests. Discovery succeeded only after redirecting result artifacts to `/private/tmp` because the DEV artifact directory is not writable from this execution context.
- Static JavaScript checks passed for v27.js, v26.js, v24.js, the new .27 Playwright spec and sw.js.
- All ten inline JavaScript blocks in index.html parsed. A Node VM harness executed the actual package-selection function and returned `small` for a 420-unit need (smallest sufficient single package), `small + large` for 1,250 (two-package minimum), and no selection for an insufficient 501-unit need. This verifies only the pure selector helper, not browser/UI or transaction behavior.
- Browser verification is blocked by infrastructure reliability: the single focused Playwright run reached Chromium fixture setup but spent about 67 seconds in `Launch browser` without reaching page navigation. It was interrupted; no application assertion ran. Prior sessions also recorded fixture startup timeouts. This is not an application pass or failure.
- M6 Stock History panel switching remains unverified after the .26 handler correction; retain it as a required regression gate.
- The .27 focused browser tests cover deterministic package choice, zero-net opening versus consumption movements, atomic shortage behavior, owner reconciliation after package mismatch, and archived-customer filtering/restoration. Their execution remains pending reliable browser fixture startup.
- Historical .27 pre-decision note superseded by the owner's explicit audit-only deletion approval and the passing 129-test regression: audit-only references do not block permanent deletion; audit snapshots remain renderable after the customer row is deleted. Transaction/payment/balance/linked business dependencies still require archival.
- Owner's physical acceptance reporting convention: unmentioned checklist items count as passed. Assess each reported comment individually as a defect, usability concern, or enhancement request; do not mark every comment as a failed test or repeat unaffected accepted checks.
- Production physical acceptance of Stable v16.5.11 remains an owner gate. Do not infer it from DEV or automated results.
# v16.5.12 inventory redesign — current candidate evidence — 2026-12-16

Status: implementation/acceptance in progress; not published. Starting reference is published DEV .27 commit `200bb252b9cd86af13fba30723550c5a97726d31`. Stable remains accepted v16.5.11. This redesign work is on isolated branch `feature/inventory-redesign-v16.5.12` at `/private/tmp/lnd-inventory-redesign`.

- Fresh standalone inventory accounting tests: **20/20 PASS** (`node --test tests/inventory-engine.test.mjs`). Includes fixed-point quantities, exhaustive package-choice oracle, package opening/consumption separation, atomic multi-product shortage and retry, attendant selection, zero-net reconciliation, compensation, mode conversion, persistence failure, authorization, Basic synthetic package normalization, Advanced container migration and malformed-data rejection.
- Focused installed-Chrome Playwright acceptance: **7/7 PASS**, one worker, synthetic state, isolated profile, port 4174. Covers .27 migration, Basic packaging-free UI, product creation/filter/reload, Packaged distribution/presentation preference, atomic Confirm Order stock+movement+marker persistence, idempotent legacy Advanced migration, and 1097×634 / reduced-height / phone geometry.
- Browser fixture investigation: initial attempt could not bind 127.0.0.1:4174 inside the sandbox (`EPERM`), which prevented app execution. With approved unsandboxed local browser test execution, Chrome and server started normally. This was a sandbox network binding restriction, not a Chrome/Playwright launch failure. Do not count the first attempt as an application failure.
- The prior inventory-only 23-test `.27` suite was run once against this redesign and is now stale: it expects active Advanced mode, container screens, old Basic UI selectors and legacy inventory fields. It also exposed an old-render compatibility exception after the UI shell changed; the hidden legacy compatibility DOM was restored so unrelated `renderAll()` callers remain safe. Rewrite or replace these assertions while preserving test intent and keeping the separately approved establishment-support regression.

### Candidate .28 focused acceptance — 2026-12-16

- Pure shared inventory engine: **27/27 PASS** (`node --test tests/inventory-engine.test.mjs`).
- Inventory M4 browser suite: **29/29 PASS** after adding Basic replenishment/adjustment, Dot’s cancel/restock/retry, manual-only deduction and amendments.
- Inventory redesign browser tests: **15/15 PASS** (`tests/inventory-redesign.spec.mjs`).
- The 129-test .27 Playwright result remains the prior baseline; candidate .28 consolidated regression is not yet run. The old M4 test file was replaced because active Advanced/container screens are explicitly retired. Relevant prior Basic/Packaged, disabled, migration, stock safety, Dot shortage/cancellation/retry, permissions, stage-trigger, cancellation, offline persistence, amendment, responsive and establishment-setting intent is retained with redesigned assertions. Discovery should total 150 browser tests (106 unchanged from the prior suite, 29 current M4, 15 redesign UI); the independent Node suite has 27 tests.
- A sandboxed server start failed with `listen EPERM` before a browser launched. The same focused runs succeeded with the isolated local-server permission, one worker and port 4174. This is an environment permission issue, not an application assertion failure.
- A real duplicate deduction on machine assignment was corrected: the previous wrapper invoked the legacy supply mutation before the new engine. The targeted assigned-machine test and all focused suites now pass; final consolidated regression is still required.
- Physical acceptance, DEV publication and Stable promotion remain open/not authorized.

Not yet verified: full retained 129-test regression; complete stage-start operations and physical-machine paths after the newest fixes; shortage/restock/retry via app UI; return/cancellation integration; amendment integration; every role permission; packaging reconciliation UI; full history filters; all offline/restore/browser migration edge cases; screenshots; physical acceptance. No physical or release acceptance is inferred.

## Inventory redesign candidate .29 — prepublication verification checkpoint — 2026-12-16

This section supersedes the .28 pending status above and is followed by the publication record below. Candidate .29 is in isolated worktree `/private/tmp/lnd-inventory-redesign`, branch `feature/inventory-redesign-v16.5.12`, based on published .27 commit `200bb252b9cd86af13fba30723550c5a97726d31`.

- Pure accounting engine: 27/27 PASS.
- Affected focused browser group: 67/67 PASS, one worker, installed Chrome/CDP, synthetic state, dedicated port 4174. It includes 29 inventory-M4 checks, 15 redesigned inventory UI checks, responsive layouts, customer lifecycle and retained Settings/modal checks.
- Corrective rerun after test reconciliation: responsive, page restoration, malformed consumption plans, movement retention, and role checks: 11/11 PASS.
- A broader 67-test attempt before correction had five failures: four stale selectors/fixtures from the retired Advanced UI/model and one incompatible unit accepted by the adapter. The selector/fixture failures were repaired without weakening business assertions. The adapter now rejects incompatible explicit units before invoking any stock mutation. The corrected run is 67/67.
- Application regressions found/fixed: Inventory screen CSS previously overrode inactive screen visibility; machine assignment could call legacy inventory mutation before the new engine; retry/amendment recovery did not consistently route through the new engine; incompatible unit input could reach consumption. Corresponding regression checks pass in the focused group.
- The .27 129/129 result remains historical baseline evidence, not evidence for .29. Obsolete Advanced/container test assertions were replaced by current Disabled/Basic/Packaged coverage. Customer deletion, permissions, Settings, transaction and other unrelated tests remain.

At this checkpoint the immutable candidate and consolidated regression were complete; DEV publication and physical acceptance were still open. No physical acceptance is inferred.

### Candidate .29 consolidated result — 2026-12-16

- Immutable application commit: `d4c3079708b7a165266b7f69d87d9aa8e8dd8fc5`; version/cache `v16.5.12-dev.2.2.29`.
- Exact tested source: the application and service worker at this commit. No app-source change followed the run.
- `npm run test:all`: **27/27 Node + 141/141 Playwright PASS**; zero skipped, flaky or unexpected. Playwright used one worker, installed Chrome through isolated CDP, synthetic records, and port 4174. Full results: `artifacts/tablet-ux/playwright-results.json`.
- Legacy-suite reconciliation: 9 Advanced/container-specific UI cases were retired and their applicable intent is covered by current engine/M4/redesign tests. The other prior baseline tests remain; current browser suite contains 141 cases. Historical .27 129/129 remains separate.
- Screenshots: `artifacts/tablet-ux/inventory-redesign/basic-1097x634.png`, `reduced-height-1097x450.png`, `phone-390x844.png`; broader suite images remain under `artifacts/tablet-ux/`.
- Physical acceptance was pending at the time of this checkpoint; see the publication/current acceptance status below.

### DEV publication and postpublication verification — 2026-12-16

- DEV publication was authorized and completed. GitHub Pages deployment `8603500045` is `success`, targeting `main` at `d3e7d29daaabab9ff2de43154d82bb7b898a5743`.
- Application equivalence: tested app commit `d4c3079708b7a165266b7f69d87d9aa8e8dd8fc5`; the deployment commit adds documentation only. `index.html`, `sw.js`, `manifest.webmanifest`, `inventory-engine.js`, and `inventory-redesign.js` match the tested commit exactly.
- Live DEV HTML version: `v16.5.12-dev.2.2.29`. Live worker cache: `lnd-demo-dev-v16.5.12-dev.2.2.29`. `manifest.webmanifest` and `sw.js` return HTTP 200; the manifest retains `start_url: ./`, `scope: ./`, and `display: standalone`.
- Assets listed in the worker cache manifest were statically present in the published candidate. Stable v16.5.11 remains unchanged. Published .27 source commit `200bb252b9cd86af13fba30723550c5a97726d31` is the rollback target.
- Postpublication isolated Chrome/CDP smoke passed: DEV service worker took control; an offline reload served the .29 app and retained a synthetic DEV localStorage marker; a same-name synthetic marker was absent on Stable and the DEV marker remained intact after returning. The first sandboxed launch timed out before test execution; one bounded outside-sandbox retry passed. The disposable Chrome profile and markers were removed. The 27/27 engine and 141/141 Playwright suite remains the prepublication automated evidence against the exact app tree.
- Owner physical inventory acceptance is pending; non-inventory .27 physical checks remain deferred. I8 stays open until owner reports physical results.

### Inventory-only reset capability assessment

No inventory-only reset action exists in the candidate. The existing `Reset Demo Data` control is a whole-application reset and also removes the payment-proof IndexedDB database; it must not be used to prepare inventory. The engine has archival and conversion operations but no inventory reset.

Recommended, not implemented: add owner/admin-only **Reset Stock Quantities** and **Reset Inventory Configuration** actions under Settings → Inventory. Both should require a current JSON backup, explicit confirmation of affected item counts, a reason, and engine-enforced authorization; commit stock/movements atomically and append audit entries. Stock reset zeroes loose quantities and unopened package counts while retaining product/package configuration and all prior movements. Configuration reset should archive products and deactivate package definitions rather than delete referenced IDs, retain historical order/movement references and pricing, and clear only live consumable mappings tied to archived products so no stale mapping can trigger deductions. Require reconfiguration before automatic deductions resume. Preserve orders, payments, customers, service pricing, and unrelated settings. No reset was executed.

## DEV .35 acceptance record — pending — 2026-12-18

Reported .34 findings INV-10–INV-14 are defects under correction. Existing unmentioned .34 checks are not reclassified by this partial feedback; the remaining .34 physical items and deferred non-inventory .27 items remain open. No .35 physical acceptance is claimed.

Automated evidence to date: 40/40 independent Node engine tests pass. Six targeted Playwright exception/package workflows passed in one focused run; the first of the retained inventory visual tests also passed. The run later failed at fixture startup (no LND localStorage initialization) and a later Chrome CDP startup exceeded 10 seconds. This is recorded as browser-fixture infrastructure, not as a product pass or confirmed product failure. Full retained Playwright acceptance is pending. Captures/visual review are under `artifacts/tablet-ux/v16.5.12-dev.2.2.35/visual/`; package-selection states are pending a fresh successful capture run.

No deployment occurred. Published DEV .34 is the rollback target; Stable v16.5.11 is unchanged.

## .35 acceptance status — NOT RELEASE-VERIFIED

Inventory engine: **40/40 PASS** (fresh run). JS syntax checks and source diff whitespace checks passed. Targeted Playwright coverage has **not** completed against the final tree: the latest attempt was blocked before test startup by Chrome CDP fixture startup exceeding 10 seconds with empty stderr. A prior partial focused run predates the final backup/restore case and does not establish acceptance. Full retained Playwright regression, final package-opening visual captures and immutable-candidate verification remain outstanding.

No .35 deployment or physical acceptance is claimed. Published DEV `.34` remains the immediate rollback target; Stable v16.5.11 is unchanged.

## .35 browser fixture — BLOCKED

Unverified local implementation checkpoint: `79dc762`. A fresh Node engine run previously passed 40/40, but browser acceptance has not run on the current tree. A minimal data-URL smoke failed for installed Chrome after 45 seconds with no DevToolsActivePort and empty stdout/stderr; a second bounded comparison failed for bundled Chromium after 20 seconds before remote-debugging-pipe startup. Both task-owned profiles/processes were cleaned up. Port 4174 was free. This is infrastructure startup evidence, not an application regression result. Do not publish or claim browser acceptance until a minimal smoke and complete retained suite pass.

## .35 focused evidence — full suite pending

A minimal isolated Chrome 159 CDP smoke passed (645 ms). Focused browser acceptance passed **17/17** with one worker. Target tablet screenshot specs use 1097×634 CSS pixels and DPR 1.75; required images were visually inspected. Coverage includes order confirmation shortage, renewed confirmation after a stock change, cancellation without mutation, exception review/resolution, backup/restore, package selection and persisted settings/branding upgrade.

The `.34` root cause was confirmed from the published source path: insufficient deduction returned `pending`; New Order discarded that result and persisted the order. No partial stock deduction occurred. Full one-worker retained Playwright regression and a fresh 40-test inventory-engine run remain release gates. No `.35` publication or physical acceptance is claimed.


## DEV .35 physical acceptance — owner confirmed PASS (2026-12-19)

The owner confirms all physical acceptance in Sections A–D passed for DEV v16.5.12-dev.2.2.35. The accepted tested application is `2b03a29c1e90e1016e4bf80b31f3209132c26915`, published as DEV release `84d8e2b0bdfc090cd1de6a809cf6cf221525ec56`; documentation checkpoint `d0d49de321fb6171c7c500af20ddb583798a6c9f`. This owner confirmation supersedes earlier pending .35 status text in this record. It does not close unrelated or previously deferred physical acceptance. Outstanding UX requests remain separate backlog items and are excluded from .12.

## Stable v16.5.12 promotion checkpoint — awaiting backup gate

Promotion bundle prepared from current Stable rollback commit `8495c3e58cd8fe8e9dd8bbb6cf05bf9386c723bd` (v16.5.11, including `CNAME=lnd.rbcepres.com`) and exact accepted .35 application assets. The production-normalized application removes only DEV branding/assets, sets app metadata to v16.5.12 and the worker cache to `lnd-demo-v16.5.12`; Stable manifest, identity, icons, colors, scope, start URL, domain, printer configuration and storage origin are preserved. No business data is copied from DEV. Regression evidence: accepted candidate 40/40 inventory-engine and 164/164 Playwright (one worker); targeted persisted .11-to-.35 upgrade 1/1. A local production-normalized offline/SW smoke passed on the prepared bundle. Promotion is not yet published: a fresh off-device Stable backup is a mandatory remaining gate.

JSON backup warning: exported JSON is unencrypted and contains sensitive business data. GCash proof image blobs in IndexedDB are not included; existing same-origin media should remain through this application upgrade, but this backup cannot restore those images on another browser/device.


## Authentication activation deferral — automated evidence only

The separate `v16.5.13-auth-deferred.1` candidate passed a four-test config smoke, 42/42 auth-disabled focused tests, and 47/47 Node plus 208/208 auth-enabled cumulative browser tests using managed Chrome and synthetic data. Tests verify enabled and disabled config, role boundaries, migration and offline cache identity. This is not physical PWA acceptance. Production remains NO-GO; the focused Android physical checklist must verify old PIN behavior, record/media preservation, rollback-supported existing orders, offline reload and forward recovery. Full evidence paths are in `AUTH_ACTIVATION_DEFERRED_HANDOVER.md`.


## 2026-12-26 reconciliation — accepted DEV .23 and revised Production candidate

Owner accepted hosted DEV `v16.5.13-dev.2.2.23`: Version, Edit User/PIN reset, default consumables, premium pricing, saved order/usage, data preservation/offline all PASS. The owner also accepted the unchanged affected scenarios from `.22`. This closes AUTH-DEFERRAL implementation and applicable physical acceptance. Enhanced authentication is retained and deferred for Production, not abandoned; its enabled-mode tests and future activation/recovery records remain.

The distinct revised Production candidate is `v16.5.13-auth-deferred.2`, branch `release/v16.5.13-auth-deferred-final`, commit `d9a67fe6a8542704e9cee1dc02939603f9140876`, worktree `/Users/rcepres/LND/worktrees/lnd-v16.5.13-auth-deferred-final`. Git common directory is `/Users/rcepres/LND/laba-nice-day-demo/.git`. The prior `.1` checkpoint `dffe320ba5e0ca666aee22c3ac0b34b25aca24a5` and original frozen authentication-enabled `.13` candidate `d4611941f0aa8928583a6959a5a0d0bed7bbfde0` are preserved. Candidate release config is immutable and sets `authenticationEnabled: false`; the retained auth implementation can be enabled only by a future release configuration and separate owner approval.

Candidate source is reconciled to the accepted `.23` application. Environment-only differences are Production branding/configuration/versioning. The added asset URL query version and matching service-worker precache URLs isolate `.13` assets from the `.12-authcompat.1` worker during rollback. A verified same-origin test caught the former unversioned-cache collision; the correction was tested against the exact synthetic auth-compatible rollback artifact. No live data or Stable environment was used.

Fresh managed Chrome evidence, one worker and synthetic persisted fixtures:

- Authentication-disabled focused cumulative suite: **53/53 PASS**, `artifacts/tablet-ux/host-side-runs/20261226T015824Z-44700-auth-disabled`.
- Authentication-enabled engine suite: **47/47 PASS**; cumulative browser suite: **219/219 PASS**, `artifacts/tablet-ux/host-side-runs/20261226T020436Z-46375-auth-enabled`. It used the exact auth-compatible rollback fixture for the same-origin transition case.
- Exact `.12-authcompat.1` upgrade/cache/rollback/credential/role/data/media test: **1/1 PASS**, `artifacts/tablet-ux/host-side-runs/20261226T020938Z-47718-rollback-compat`.
- `git diff --check`, JavaScript syntax checks and shell syntax check passed.

**Production remains NO-GO.** Required owner actions: fresh verified off-device shop business-data backup; co-owner coordination and agreed maintenance window; review of exact artifacts/runbook and stop conditions; explicit release-specific Stable deployment approval. The JSON export excludes IndexedDB GCash proof images and the merchant GCash QR image. Existing media must be preserved by the same-origin upgrade; the JSON export alone cannot restore it. Physical rollback and forward-recovery rehearsal remains **NOT TESTED — owner-approved exception**, with automated rollback evidence retained. During emergency rollback, use only verified existing-order operations; normally pause new orders; any temporary `.12` new-order pricing requires explicit owner authorization and co-owner/attendant notice; never reprice recovery-period orders on forward recovery. No Stable deployment is authorized.

UX-MODAL-01 remains separate. G01 `.24` is based on `.23` and is published for review; `.24` physical acceptance is pending. The newly verified asset-query/cache isolation correction must be reconciled into G01 before its physical acceptance. G02 remains gated on G01 owner acceptance. No modal changes are included in this Production candidate. INT-02 remains paused. Encrypted off-device preservation of private recovery material remains outstanding.


## G01 .25 publication update — 2026-12-26

After the G01 cache-isolation reconciliation and passing applicable automated checks, G01 `.25` was fast-forwarded to shared DEV `main` as commit `c042757532a6ba0ea806b910ff5bf38fac45794a`, parent `.24` checkpoint `7d8df89577bacf0efc4677e632f995f311a3bf11`. GitHub Pages workflow `51884160111` succeeded. Live app, service worker, release config, manifest and foundation CSS/JS matched the commit byte-for-byte. DEV reports `.25`, authentication activation disabled. The owner physical G01 checklist is `UXM_G01_DEV25_PHYSICAL_ACCEPTANCE.md`; physical acceptance is still pending and G02 remains gated.

Production candidate `.2` is unchanged and contains no UX-MODAL-01 UI work. Production remains NO-GO pending the fresh verified off-device backup, co-owner/maintenance coordination and explicit Stable approval. Rollback rehearsal remains NOT TESTED — owner-approved exception.


## Recovery and G01 publication reconciliation — 2026-12-26

Latest readiness documentation checkpoint is `2067d12792519671fe5c49ee4e3bf96b22525edd`; the Production application candidate remains `d9a67fe6a8542704e9cee1dc02939603f9140876`. Updated candidate bundle `/Users/rcepres/LND/recovery/lnd-production-auth-deferred-2-final-20261226.bundle` was independently restored and passed `git fsck --full`; SHA-256 `5e7e48fdea8e4e1069c20093691efd8a57488e0ef1fd40e5878b64fe1349671f`. The earlier verified candidate bundle is preserved.

G01 `.25` is published to DEV as app commit `c042757532a6ba0ea806b910ff5bf38fac45794a`; Pages workflow `51884160111` succeeded and live application/service-worker/config/manifest/foundation files matched the commit. G01 physical owner acceptance remains pending, and G02 remains gated. This does not alter the Production candidate or its NO-GO disposition.
