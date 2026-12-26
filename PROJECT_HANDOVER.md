# LND Project Handover

## Current handover — DEV .35 published; awaiting physical retest — 2026-12-18

Worktree: `/private/tmp/lnd-inventory-redesign`, branch `feature/inventory-exceptions-v16.5.12-dev.2.2.35`. Published DEV `.34` remains the rollback target; Stable v16.5.11 unchanged.

Application candidate `2b03a29c1e90e1016e4bf80b31f3209132c26915` contains the frozen `.35` application. Verification checkpoint `ce8f427f6134e2764b83d9c321c6ca5e1feaad6f` differs only in two test files; application and service-worker assets match byte-for-byte. Engine tests: **40/40**. Focused Playwright: **58/58**. Full retained Playwright suite: **164/164**, one worker, installed Chrome/CDP, synthetic state, port 4174 and `LND_STABLE_ROOT` set to the actual Stable checkout. Screenshot evidence was visually inspected at 1097×634/DPR1.75, 1097×450 and phone dimensions.

Chrome fixture recovered after the owner closed applications. Memory free is 51% versus 55% immediately after cleanup and 33% before; swap is 4.88/6 GiB versus 5.56/7 GiB immediately after cleanup and 8.17/9 GiB before. Isolated Chrome/CDP smoke completed in 592 ms. No unrelated processes or projects were changed.

Initial 160/164 failures were environmental/stale test expectations, not application defects: `LND_STABLE_ROOT` was omitted; two selectors still referenced old action labels; and the Dot scenario asserted the superseded absolute shortage block. Corrected tests passed; Dot confirms cancel is mutation-free, restock enables same-load retry, and duplicate retry does not deduct again. `.34` root cause and `.35` correction are documented in the acceptance/status records.

DEV publication succeeded from release/source commit `84d8e2b0bdfc090cd1de6a809cf6cf221525ec56`; GitHub Pages run `50241782967` completed successfully. The live root, manifest, service worker and inventory scripts return HTTP 200 and match local SHA-256. Live app and cache are `.35`. Browser smoke verified standalone install metadata, the correct controlled worker and cache, offline reload with a synthetic DEV marker, and absence of that marker on Stable `https://lnd.rbcepres.com/` v16.5.11. No page exceptions occurred. The isolated Chrome profile was cleaned up.

**Next:** owner performs focused physical retest of INV-10–14; do not repeat unaffected accepted checks. No .35 physical acceptance is claimed until owner reports. Published .34 remains rollback; Stable, Printer Bridge and all other projects remain unchanged. After instructions are provided, stop pending owner results.

## Current checkpoint — DEV .33 persisted settings correction published — 2026-12-17

DEV .33 (`v16.5.12-dev.2.2.33`) is published from `74742c3ecfe81e0ae416cd5ecbaac326160e4c9e`; Pages deployment `8627311623` succeeded. Immediate rollback is published .32 at `027adb771aacfadcbb90bb25b4c72898228909a1`. Live root, manifest and `sw.js` hashes match the candidate; live app and cache are .33. Isolated live browser smoke verified service-worker control, offline reload and distinct DEV/Stable storage origins. Stable remains v16.5.11.

The .32 Inventory Settings blank view was reproduced with an already-signed-in persisted `.31`-shape session. The tab initializer captured existing settings panels before the redesigned Inventory panel was added; selecting Inventory changed the active tab while the late panel remained hidden. Fix: resolve the current panel list on every tab selection and ensure settings structure/diagnostic renders before inventory-health checks. New tests cover persisted startup, usable visible controls, invalid-state non-mutation, and demo-label persistence. Fresh sign-in fixtures missed the order-dependent defect because sign-in performed a later full render. The generated DEMO badge remains controlled by its preference; the admin’s “Demo Sys Admin User” header text is persisted account identity. The orange DEV indicator remains separate.

Verification: inventory engine 30/30; one-worker Playwright 154/154; live HTTP asset hashes match `index.html`, `manifest.webmanifest`, and `sw.js` in the candidate. An isolated Chrome test confirmed active `.33` cache, controlled reload offline, and no synthetic DEV storage sentinel on Stable. Focused screenshot: `artifacts/tablet-ux/v16.5.12-dev.2.2.33/focused/inventory-settings-persisted-session.png`. These results do not constitute physical acceptance. Owner should run only the focused .33 retest in `OWNER_DEVICE_ACCEPTANCE.md`; do not clear site data, uninstall the PWA, or reset inventory. .32 remaining inventory checks remain deferred; non-inventory checks deferred from .27 remain open. No Stable or other-project changes.

Follow-up baseline matrix (2026-12-18): archived .32 and a same-origin synthetic `.31 → .32` transition reproduce the saved-session defect with a hidden 0×0 panel. `.32 → .33` Basic and Packaged state render a 759×512 panel at 1097×634 CSS/DPR 1.75; controls are interactive and uncaught page exceptions absent. Headless Chrome does not reproduce standalone display mode. A subsequent Playwright launch timed out before tests due to Chrome CDP startup; no new Playwright pass is claimed. Full details are in `artifacts/tablet-ux/v16.5.12-dev.2.2.33/baseline-comparison.md`.

## Cross-project boundary — Hybrid Lab Fold 7 H8 — 2026-12-17

Fold 7 H8 native Android printing and runtime diagnostics belong to the separate `lnd-hybrid-lab` project; owner reports implementation at checkpoint `5e58cf6`. Its reported result is not LND Classic, Printer Bridge, or Web Bluetooth acceptance. Bridge-versus-native comparison is deferred. No LND Classic runtime work, acceptance gate, or .32 candidate status changes. See `PRINTING_DIAGNOSTICS.md` for this boundary reference only.

## Current checkpoint — DEV branding .32 published — 2026-12-17

DEV .32 is published: application version `v16.5.12-dev.2.2.32`, tested app commit `5b61904b2653e7f0a1b1d25d3b18f0451eadbc2b`, source/deployment commit `027adb771aacfadcbb90bb25b4c72898228909a1`, Pages run `50010584646` success. The release commit includes documentation-only descendants; app and service-worker files match the immutable tested tree. Focused branding 2/2, inventory engine 30/30, and consolidated one-worker Playwright 150/150 passed. The suite uses synthetic state, port 4174, installed Chrome/CDP, and covers cached service-worker/offline behavior. Live app/manifest/worker HTTP checks passed; live worker cache and manifest values match .32. Immediate rollback target is published DEV .31 at `a354d3a741546170f4cd63d5ca5081c756de3867`; .30 remains preserved. Stable v16.5.11 and its production domain are unchanged. Physical Android launcher name/icon refresh remains open; browser-level live-origin offline reload was not separately repeated.

The candidate sets the DEV manifest name/short name to `Laba Nice Day DEV` / `LND DEV`, supplies orange DEV-badged regular/maskable icons and favicon assets, and shows a small header badge only at the canonical DEV Pages path. Stable/production runtime paths suppress the badge and use the existing generic favicon/title. Manifest URL, absence of explicit `id`, `start_url`, `scope`, standalone mode, origin-local storage, and worker registration behavior remain unchanged; the worker cache only advances and precaches the new DEV assets. See `DEV_BRANDING.md` for the promotion exclusion guard and safe installed-PWA refresh instructions.

At that .32 checkpoint, owner publication approval was still pending. It was later published and superseded by .33 as recorded above. Preserve .32 as the immediate rollback target. Stable v16.5.11 and `lnd.rbcepres.com` are unchanged. Non-inventory physical acceptance deferred from .27 remains open. No LND Online implementation is authorized.

## Owner-accepted .30 baseline and .31 inventory preparation actions — 2026-12-17

Owner confirms all 15 physical inventory checks on DEV v16.5.12-dev.2.2.30 passed with no exceptions. I8 is closed; .30 is the owner-accepted inventory baseline. Non-inventory physical acceptance carried forward from .27 remains deferred/open. Stable v16.5.11 is unchanged.

The current authorized DEV work is .31 inventory-only maintenance. `Reset Stock Quantities` zeros loose stock and unopened package counts while retaining product and package setup and all prior history. `Reset Inventory Configuration` zeros balances, archives products and definitions instead of deleting referenced IDs, clears defaults that reference archived products, and pauses automatic deductions pending a new active consumable mapping. Both flows preserve orders, payments, customers, service prices and unrelated settings; require owner/System Administrator authorization, a downloaded full JSON backup acknowledged as saved off-device, a reason and typed confirmation; and append movement/audit evidence. Reset is blocked if active transactions still depend on products being archived. Do not test destructive flows with actual business records.

The Services settings panel now refreshes active inventory products so post-reset products can be selected as defaults. Candidate is `v16.5.12-dev.2.2.31`; published .30 remains the rollback baseline. Stable promotion, Printer Bridge work, GuestPix access, and non-inventory feature work remain out of scope. See top entries in `ACCEPTANCE.md` and `DEVELOPMENT_STATUS.md` for exact verification and deployment evidence.

Immutable .31 application candidate: `470043cfc86afdf607ad41a4fd0e01ac5ecf70f5`; final tested tree: `5e5182969d231435560e8f53992484538d66e272` (only test fixture/evidence path changes follow the app commit). Final automated evidence: 30/30 independent Node inventory-engine tests and 148/148 one-worker Playwright tests with synthetic data on port 4174 and the installed-Chrome/CDP fixture. Published DEV release/docs commit `412c7ca4c51ed78d14bb32e0e6094b951086f923`; Pages build `1472967597` reports built. Live app/cache, manifest, asset hashes, offline reload and DEV/Stable origin isolation passed. `.31/final/` contains final reports and screenshots. Current rollback: published DEV .30 at `802901037f3ba5e8349ca47fdf307b2bbd792c31`. Stable remains v16.5.11. No .31 physical acceptance is claimed.

## Historical workspace checkpoint — DEV .30 inventory layout candidate — 2026-12-17

Active workspace: `/private/tmp/lnd-inventory-redesign`, branch `fix/inventory-layout-v16.5.12-dev.2.2.30`. DEV v16.5.12-dev.2.2.30 is now live at https://rbcepres.github.io/laba-nice-day-demo-dev/. GitHub Pages legacy `main`/root build for release commit `802901037f3ba5e8349ca47fdf307b2bbd792c31` reports `built`; application files equal final tested tree `c1851b1ff8ee352f1c8652a8526b1af32cc994b2` (the app implementation commit is `4c08e40a2bab18a85c112b56a78ae348eaa62632`, with `c1851b1` adding test-fixture-only corrections). Version/cache, live asset hashes, manifest, offline reload and DEV/Stable origin storage isolation are verified. Published .29 (`d4c3079708b7a165266b7f69d87d9aa8e8dd8fc5`) remains the immediate rollback target. Stable remains v16.5.11 and unchanged.

The .29 physical inventory failure was visual: inherited legacy CSS and an unhidden v24 category-filter sibling conflicted with the redesigned root, while Basic/Packaged grid tracks, status layout, and native control styles were incomplete. The .30 patch centralizes grid definitions by mode, aligns sticky headings and rows inside one scroll-width context, suppresses the old filter/panels, and scopes responsive control/modal styling. No inventory accounting, persistence, financial, permission or historical data logic changed. See the top entries in `DEVELOPMENT_STATUS.md` and `ACCEPTANCE.md`.

Verification on the immutable tree: 27/27 engine tests, 143/143 Playwright tests, one worker, synthetic test data, isolated installed-Chrome/CDP fixture on port 4174. Nine visually inspected screenshots are under `artifacts/tablet-ux/v16.5.12-dev.2.2.30/`. The synthetic upgrade regression points `LND_STABLE_ROOT` to `/Users/rcepres/LND/laba-nice-day-demo`. The owner subsequently passed all 15 physical .30 inventory items. Reset controls were then separately authorized and are in .31. Current state appears at the top of this handover.

## Current workspace checkpoint — 2026-12-16

Active inventory-redesign checkout: `/private/tmp/lnd-inventory-redesign`, branch `feature/inventory-redesign-v16.5.12`. DEV .29 is published at `https://rbcepres.github.io/laba-nice-day-demo-dev/`; Stable v16.5.11 is unchanged and is not authorized for promotion. The exact .29 app candidate `d4c3079708b7a165266b7f69d87d9aa8e8dd8fc5` passed 27/27 engine and 141/141 Playwright tests. Postpublication Chrome/CDP smoke confirmed service-worker control, offline reload with synthetic data intact, and DEV/Stable origin storage isolation. Owner physical inventory acceptance is pending; non-inventory physical acceptance deferred from .27 remains unaccepted. Detailed deployment evidence is recorded in `ACCEPTANCE.md` and `DEVELOPMENT_STATUS.md`.

## Isolated inventory redesign workspace — 2026-12-16

The inventory redesign began from published DEV .27 commit `200bb252b9cd86af13fba30723550c5a97726d31`. The published .29 source is release commit `d3e7d29daaabab9ff2de43154d82bb7b898a5743`; its application/service-worker files equal tested app commit `d4c3079708b7a165266b7f69d87d9aa8e8dd8fc5`. GitHub Pages deployment `8603500045` succeeded. .27 is the rollback target. Current release, exact test evidence and remaining runtime checks are in `ACCEPTANCE.md` and `DEVELOPMENT_STATUS.md`.

## Current checkpoint — DEV .25 accepted; Stable .11 promotion prepared — 2026-12-16

Active DEV workspace: `/Users/rcepres/LND/laba-nice-day-demo-dev`, branch `feature/stable-v16.5.11-m1-m3`. Owner-approved DEV tree `2b4d244eda9079bf4ebc910f88bbb409a33f0f72` is published to DEV `main`; Pages workflow `49691340726` succeeded and live app/cache match .25. Owner confirms the consolidated focused .24/.25 physical acceptance passed.

Immediate DEV rollback source: .24 `33930a0aba165d612305d83265b8627b55e29a46`. Stable remains v16.5.10 at `1a4a28492fe1844cde81508b27884d87d8bc597f`; public production app and worker still report v16.5.10 / `lnd-demo-v16.5.10`. Stable, production domain, Printer Bridge, and GuestPix were not changed or accessed.

Stable .11 promotion is approved. An isolated Stable checkout in `/private/tmp/lnd-stable-promote-16.5.11` contains prepared fast-forward commit `8495c3e58cd8fe8e9dd8bbb6cf05bf9386c723bd`, parent `b7aef408cbc1e680aa85cef9e239a09225793a6b`, preserving the custom-domain CNAME. App/backup metadata and SW cache are normalized; all required .25 runtime assets are included. Stable schema remains 21. Local bundle browser smoke passed worker control and offline reload. The release procedure's fresh verified off-device backup is not yet confirmed for the current production state, so the commit has not been pushed and no Pages deployment has been triggered. After backup confirmation, publish and verify production runtime/storage isolation; keep production-origin physical acceptance explicitly open. Begin .12 only after Stable deployment verification succeeds.

## Active DEV correction checkpoint — 2026-12-16

Work only in `/Users/rcepres/LND/laba-nice-day-demo-dev`. DEV .24 is published at commit `33930a0aba165d612305d83265b8627b55e29a46`; Pages deployment `8581014721` succeeded and live app/cache versions match .24. DEV URL: https://rbcepres.github.io/laba-nice-day-demo-dev/. Published .23 (`d470fd7bd550ef93b08d72c15466e0f7853dfcc6`) is the immediate DEV rollback target. Stable v16.5.10 remains production baseline (`1a4a28492fe1844cde81508b27884d87d8bc597f`) at the owner-approved production domain. No Stable deployment, DNS, or production-domain changes were made.

Final one-worker regression covers 105 cases: 96 retained plus 9 new. Runner status passed with 102 first-attempt passes and 3 transient setup/auth flakes passing on retry; four initial timeout cases passed in isolation. Synthetic data, local port 4174. See `ACCEPTANCE.md` for the separate timeout note and `OWNER_DEVICE_ACCEPTANCE.md` for the focused physical retest. Do not treat automation as physical acceptance.

For .24, v24.js/v24.css extend the existing static PWA and inventory/receipt/customer workflows. Merchant QR is stored in device-local IndexedDB and is not included in JSON backups; GCash proof images retain their separately accepted backup limitation. Browser-level pinch suppression is best effort and must preserve image zoom and accessibility gestures. No persistence architecture, financial semantics, Printer Bridge, or product identity changes are intended.

## Accepted production baseline and MVP closure — 2026-12-15

LND MVP is **100% complete; all six gates are closed**.

- Stable version: v16.5.10.
- Stable commit: 1a4a28492fe1844cde81508b27884d87d8bc597f.
- GitHub Pages deployment: 8553823134, success.
- Production URL: https://rbcepres.github.io/laba-nice-day-demo/.
- Service-worker cache: lnd-demo-v16.5.10.
- Previous Stable rollback baseline: 63ff30144423048993189c2b4f0b3b7597170f44.
- Gate 6 owner smoke: PASS for launch/version, records/payments/settings/reports, offline reload with records intact, and reconnect without loss or duplication.
- Gate 4 owner-approved exceptions remain: drawer-on-Cash and no-drawer-on-GCash were not tested and are not passes; attendant has physical keys; remediation deferred.
- Transport acceptance: negotiated MTU 240, acknowledged chunks 237 bytes, successful callbacks.

The prior fresh off-device JSON backup was verified before MVP release. At that closure checkpoint no post-MVP implementation had occurred; current post-MVP status is recorded in the dated continuation entries below.

## Product and operating models

Laba Nice Day is one modular browser-local PWA supporting Sales Recorder and configurable basic order management. Preserve accepted terminology, financial semantics, operating presets, permissions, low-tap counter workflow, offline use and existing printing behavior.

## Architecture and environments

- Static HTML/JavaScript PWA, no backend. Core business data is in localStorage; GCash proof images are stored in IndexedDB.
- Essential operations work offline after caching. There is no cloud synchronization or server-side authorization.
- DEV: https://rbcepres.github.io/laba-nice-day-demo-dev/, live v16.5.10-dev.2.2.20. Application files come from implementation commit `df8e6a14b8367c0435036e839de74d05c9bd246d`; Pages source is `0a0e97bc4a9a1efb355485d294b68c26e89a8c6e`, a docs-only descendant. Pages deployment run `49451308628` succeeded; live app and service-worker cache versions match .20. Rollback tag `dev-rollback/v16.5.10-dev.2.2.19` points to .19 commit `e96d0acdd9c521beba5e5078a33851707afbced4`.
- Stable: https://rbcepres.github.io/laba-nice-day-demo/, accepted v16.5.10 at commit above.
- DEV and Stable URLs share a browser origin and localStorage namespace. Use separate browser profiles/devices until approved isolation work is delivered.
- JSON backup excludes IndexedDB proof images. This limitation was accepted for MVP; complete image backup/recovery is a post-MVP requirement.
- No infrastructure stack is selected. IndexedDB remains a candidate for future durable local persistence.

## Accepted capabilities and business rules

- Sales Recorder and configurable Basic Order Management workflows coexist.
- Order Sales uses order creation date; Collections uses actual payment date; known outstanding balances are monetary amounts. Existing approved partial-payment and payment-ledger behavior remains unchanged.
- Unpaid, Paid and Released presentation does not merge payment and release states. Released balances remain collectible where eligible.
- Prewash is a configured-price per-load add-on; Hand Wash fresh-install default is PHP 100. Existing customized prices and historical order snapshots are retained.
- DEV .19 was the accepted release candidate; automated regression passed 63/63 on one headless worker with synthetic data. Physical results and production smoke are owner-reported and separately recorded in ACCEPTANCE.md.
- Printer Bridge v0.3.2.3 is the accepted restricted single-shop implementation. Receipt/label/offline/recovery tests passed. Drawer tests are exceptions, not passes. Hardening remains deferred until after the restricted pilot unless a blocking issue is reported.

## Historical work status — at published DEV .20

MVP feature development is complete. All six MVP gates are closed. M1–M3 were implemented in DEV .20 and automated acceptance passed 68/68; M4 was then assessment only. Current .21 implementation status appears in the latest checkpoint below. No DNS/custom-domain migration, backend, storage migration, Printer Bridge hardening, or Stable deployment is authorized.

Stable production deployment and rollback records are in RELEASE_READINESS.md. The Stable rollback changes code only and does not restore browser data; use the owner’s verified backup and explicit direction for data recovery.

## Approval boundaries

Any post-MVP implementation requires an approved scope and acceptance criteria. Custom-domain/DNS/hosting changes, data migration, new paid services, business-rule changes, infrastructure provisioning and production deployments require explicit owner approval. Preserve the drawer exceptions and all known limitations.


## Historical post-MVP work checkpoint — published DEV .20

- Accepted production remains Stable v16.5.10, commit `1a4a28492fe1844cde81508b27884d87d8bc597f`; no production source or data was touched.
- Owner approved M1–M3 implementation for proposed next Stable iteration v16.5.11. Current DEV candidate .20 is published; served app files match implementation commit `df8e6a14b8367c0435036e839de74d05c9bd246d`. Pages source commit, run, live version/cache, and rollback tag are recorded above.
- M1–M3 scope and active AI-assisted estimates are in ROADMAP.md. The final full suite passed 68/68, one headless worker, synthetic data; evidence is preserved under `artifacts/tablet-ux/v16.5.10-dev.2.2.20-final2/`. No owner physical acceptance is inferred.
- M4 remains assessment only. No inventory mode, stock workflow, deduction behavior, or data migration was implemented. Current findings and proposed Basic/Advanced/Disabled workflows are in INVENTORY_WORKFLOW_PROPOSAL.md. Owner review is needed for fresh-install mode, Sales Recorder deduction trigger, simplified liquid stock entry, Disabled-mode history access, and post-deduction amendment/cancellation handling.
- M1–M3 targeted checks passed 5/5 and the final full suite passed 68/68 in 1.4 minutes on one headless worker with synthetic data. The final test JSON is in `artifacts/tablet-ux/v16.5.10-dev.2.2.20-final2/playwright-results.json`; generated viewport screenshots are in `artifacts/tablet-ux/v16.5.10-dev.2.2.20-final/screenshots/`. No owner physical acceptance is inferred.
- Post-MVP remains release-gated: owner physical acceptance of .20, owner review and separate authorization of inventory behavior implementation, then release readiness and explicit Stable approval for v16.5.11.
- Existing Gate 4 drawer exceptions, GCash proof-image backup limitation, restricted Printer Bridge disposition, offline behavior and deferred roadmap items remain unchanged.


## Post-MVP M4 implementation checkpoint — 2026-12-15

Stable remains at accepted v16.5.10 commit `1a4a28492fe1844cde81508b27884d87d8bc597f`. Published DEV remains .20 with rollback implementation commit `df8e6a14b8367c0435036e839de74d05c9bd246d`. Local branch contains the committed, unpublished .21 candidate (`16.5.10-dev.2.2.21`) with matching application and service-worker versions. Do not publish or promote without explicit owner approval.

M4 implementation is approved and underway in `index.html`; no separate inventory engine, backend or data migration is introduced. Requirements and evidence are in INVENTORY_WORKFLOW_PROPOSAL.md. Test work is in `tests/inventory-m4.spec.mjs`; retained suite uses Playwright/Chromium, one worker, synthetic data, local port 4174. Do not treat physical tablet acceptance as passed from browser automation.

The earlier `.git/index.lock` permission issue was safely resolved: no lock was present, and scoped staging/commits succeeded. Do not delete/replace future lock files without confirming they are stale. Preserve the remaining untracked local test artifacts; no destructive Git operation was used.

The owner resolved the Basic Order Management trigger mismatch: when Operations Tracking is OFF, deduction occurs on successful confirmation; when ON, deduction occurs on the relevant stage start independently of machine assignment. M1–M4 physical acceptance remains pending on the Infinix XPAD 30; use synthetic data only and do not modify actual stock. Owner-approved cash drawer exceptions, Printer Bridge and Gate 4 records remain unchanged.

Additional approved requirement implemented locally: establishment support setting OFF by default, preserving stored establishment associations when hidden. Next counter-iteration additions (Add Customer from Customers; landscape Customers horizontal utilization) are deferred and recorded in ROADMAP.md.

## Conflict assessment and permanent project isolation — 2026-12-15

The dedicated LND checkout was verified at `/Users/rcepres/LND/laba-nice-day-demo-dev`. Its branch is `feature/stable-v16.5.11-m1-m3`; local HEAD and remote `main` both match known .20 documentation commit `0a0e97bc4a9a1efb355485d294b68c26e89a8c6e`. GitHub branch search found only `main`; recent remote commits are the known .20 application commit and its acceptance documentation. No unfamiliar remote branch or commit was found. The local uncommitted source, test, documentation and candidate evidence changes match the active .21 M4 work. Playwright regenerated 39 tracked screenshot fixtures; copies were preserved in the .21 evidence folder and tracked fixtures restored.

The Stable checkout remains at accepted production commit `1a4a28492fe1844cde81508b27884d87d8bc597f`; its pre-existing untracked handover/acceptance documentation and attachments were left untouched. The separate Printer Bridge checkout is clean on `baseline-import` at `c3fa075`, with the verified `v0.3.2.3-source` tag intact. No GuestPix paths, resources, or processes were inspected.

GitHub Actions lookup returned no push-triggered run for the known .20 implementation or Pages-source commits. The available GitHub connector did not expose a Pages deployment listing, while direct network resolution to GitHub and the live Pages URL was unavailable; the last recorded successful DEV deployment remains Pages run `49451308628` for .20. The remote source branch still points to the documented .20 baseline. No unexpected source publication or workflow activity was found, but the live deployment record was not independently queried in this assessment.

Future sessions must follow the LND-only rules in `AGENTS.md`: reject GP-targeted requests in this session, clarify mixed scope, avoid GP resources entirely, and verify checkout/environment before commands. No reconciliation of unfamiliar work is required based on this assessment. The Basic Order Management trigger rule was subsequently approved and is recorded in the latest M4 checkpoint.

## .21 implementation commit checkpoint — 2026-12-15

The initial approved inventory implementation checkpoint was `af29a1e`; the final .21 application implementation, including the approved trigger correction, is `53c5db40197436ca981840b54fdd44d08509c68a` on `feature/stable-v16.5.11-m1-m3`. The .21 final 90/90 Playwright run and screenshots are in `artifacts/tablet-ux/v16.5.10-dev.2.2.21-final-90/`. The .22 correction and current DEV publication are recorded below.


## M4 completion and DEV candidate ready for review — 2026-12-15

M4 implementation and automated acceptance are complete. The general inventory event rule is: Operations Tracking disabled → deduct once on successful order confirmation, including Basic Order Management; Operations Tracking enabled → deduct once when the relevant consumption stage starts, regardless of machine assignment; automatic deduction disabled → manual movements only. Load trigger snapshots, atomic stock/movement commit, whole-plan shortage handling, pending retry, amendments and cancellation returns remain in place. Operational preset changes cannot repeat applied consumption.

Candidate `.21` was superseded by .22. The consolidated M1–M4 physical checklist is `OWNER_DEVICE_ACCEPTANCE.md`.

Remaining gate: owner approves DEV publication, then completes the one consolidated physical tablet session. Stable v16.5.10 and published DEV .20 remain unchanged. Pages deployment history still cannot be independently queried with available tooling; remote source branch and known .20 references showed no unexpected deployment evidence.

## .22 correction and DEV publication — 2026-12-15

The owner authorized DEV publication after verifying establishment support, Dot’s detergent-shortage retry defect, and the Customers-tab roadmap items. Establishment support was verified OFF by default, owner/sysadmin-configurable, persistent, and history-preserving; no establishment-specific customer-management filters or fields exist. `ROADMAP.md` retains Add Customer directly from Customers and improved landscape horizontal utilization.

The .21 washer-stage path attempted deduction after the load advanced. The .22 correction commits the whole inventory event before washer-stage advancement, both with and without machine assignment. Insufficient stock leaves the load queued/not started and cancellable with no partial movements. Restock/retry applies once. Sales Recorder and tracking-disabled Basic Order Management confirmation triggers remain unchanged. Final synthetic one-worker regression passed 91/91. Published app/package/backup/service-worker cache versions are `v16.5.10-dev.2.2.22`; evidence is under `artifacts/tablet-ux/v16.5.10-dev.2.2.22-final-91/`.

Pages source branch `main` now points to `99ed1fc84692561017e9deedf733df0118037311`. Workflow run `49482653773` completed successfully, including deploy; the live URL returned HTTP 200 and served application .22 with the matching service-worker cache. This is a fast-forward from DEV .20 rollback commit `0a0e97bc4a9a1efb355485d294b68c26e89a8c6e`. Stable remains v16.5.10 at `1a4a28492fe1844cde81508b27884d87d8bc597f` and was not modified. Physical M1–M4 acceptance remains pending; use `OWNER_DEVICE_ACCEPTANCE.md` for the consolidated session.

## Current checkpoint — .23 Customers candidate and domain migration plan

Working directory: `/Users/rcepres/LND/laba-nice-day-demo-dev`, branch `feature/stable-v16.5.11-m1-m3`. Published .22 source commit `99ed1fc84692561017e9deedf733df0118037311` is the immediate DEV rollback baseline. Stable v16.5.10 remains production at commit `1a4a28492fe1844cde81508b27884d87d8bc597f`.

Published .23 implements Add Customer from Customers and wider landscape customer management. It retains existing records and fields, manager/owner edit permission, establishment support gating, customer persistence and New Order selection. It also fixes a rendering/edit escape-helper scope defect. Five targeted tests passed; final Playwright suite passed 96/96 on one worker. Final result JSON is under `artifacts/tablet-ux/v16.5.10-dev.2.2.23-final-consolidated/`; tablet/phone screenshots are under `artifacts/tablet-ux/v16.5.10-dev.2.2.23/customers/`. Published DEV commit `d470fd7bd550ef93b08d72c15466e0f7853dfcc6`, Pages run `49499321518` succeeded; published .22 (`99ed1fc84692561017e9deedf733df0118037311`) is the immediate rollback baseline.

DEV .23 is published. Physical M1–M4 plus Customers acceptance remains pending. Stable application v16.5.10 is unchanged. Its custom-domain CNAME is saved and resolves, but HTTPS is not ready; further custom-domain changes are paused pending separate owner approval.

Custom-domain migration to `lnd.rbcepres.com` is a mandatory production gate before actual shop operations. Ownership is verified and Stable Pages is configured on legacy `main`/root. Generated CNAME-only commit `b7aef408cbc1e680aa85cef9e239a09225793a6b` is based on Stable v16.5.10 commit `1a4a28492fe1844cde81508b27884d87d8bc597f`; Pages build `1467211246` succeeded. The owner-saved CNAME resolves, but TLS hostname validation fails and HTTPS enforcement remains off. Further domain changes are paused pending separate approval. Read `CUSTOM_DOMAIN_MIGRATION.md` for origin/storage implications, settings preservation, PWA/offline/Printer Bridge checks, and rollback. Keep counter operations paused until custom-origin HTTPS and acceptance pass. Check for Updates/service-worker lifecycle work remains queued after .23.

Current progress: M1–M4 code/automated work is complete, but physical acceptance is pending. .23 Customers UI/layout acceptance should be combined with the outstanding owner session. Post-MVP effort and owner wait estimates are in `DEVELOPMENT_STATUS.md` and `ROADMAP.md`.

## Custom-domain update — 2026-12-15

This supersedes older certificate-pending statements above. Stable Pages now reports `lnd.rbcepres.com`, built, HTTPS enforced. TLS `/` returned 200; manifest, worker, and icons returned 200. Stable remains v16.5.10/cache `lnd-demo-v16.5.10`; old GitHub Pages URL redirects through to HTTPS. DEV remains `.23` at its original URL/cache. Headless Chrome runtime acceptance stalled, so worker control, offline reload, installability, and browser-level origin isolation remain open. Owner prefers a fresh production PWA with settings configured separately; retain the old PWA/data until physical acceptance. The intended hostname is `lnd.rbcepres.com` (not `lnd.cepres.com`). No app, DNS, or Pages settings were changed by this verification. See `CUSTOM_DOMAIN_MIGRATION.md` for evidence and remaining acceptance.

Owner accepted custom-domain infrastructure verification only. Keep browser runtime and physical acceptance open. Sequence new-origin physical checks after DEV .23 acceptance and separately approved Stable v16.5.11 promotion. Preserve the old PWA and its local data until the new installation passes. No further Stable promotion or feature expansion is authorized at this time.

## Current local work — .25 physical acceptance corrections (2026-12-16)

Work is in `/Users/rcepres/LND/laba-nice-day-demo-dev`, branch `feature/stable-v16.5.11-m1-m3`. Published .24 source commit `33930a0aba165d612305d83265b8627b55e29a46` remains the DEV rollback target. Stable baseline v16.5.10 is unchanged. No DEV publication has been made for .25.

The owner reported duplicate detection on .24 only after Save (partial acceptance) and the tiny Details chevron as insufficient (not accepted). .25 adds live matching and contact/address records in the Customers add form, direct opening of existing records, same-name identification and selection while typing in New Order, and retains save-time checking plus explicit confirmation for a distinct same-name customer. Transactions gets the exact requested subtitle and visible `Details ›` affordance in both views.

A contained date selector uses existing Dashboard `reportTotals` selection and sales/collections CSV export path. It supports standard calendar presets, retained Single Date, All Time and inclusive validated Custom Range. Dates follow existing Asia/Manila reporting timezone and weeks run Monday–Sunday. It is Dashboard-only and does not narrow Transactions. Financial definitions, undated legacy inclusion rules and outstanding calculations remain unchanged.

Local candidate markers are app/package `v16.5.10-dev.2.2.25` and service-worker cache `lnd-demo-dev-v16.5.10-dev.2.2.25`, with `v25.js`/`v25.css` cached. A five-check Playwright spec is present. Initial focused run passed 3 checks and exposed two issues; those changes were corrected. Subsequent test launches stalled in headless Chrome setup, were interrupted, and do not count as acceptance. Inspect `DEVELOPMENT_STATUS.md`/`ACCEPTANCE.md` for exact current evidence. Complete one clean focused rerun and consolidated regression before candidate review. Preserve current unrelated uncommitted docs/artifacts; do not stage them with application changes unless explicitly reviewed. No Stable, DNS, Printer Bridge or GuestPix work occurred.

## .25 verification resolved — 2026-12-16

The earlier local browser-test stall was isolated to Playwright `Launch browser` fixture setup before a page existed. There were no orphaned LND test processes or port conflicts. A bounded Playwright debug launch of installed Chrome 158 succeeded; macOS CVDisplayLink and allocator diagnostic messages were non-fatal. The focused .25 suite then passed 6/6. The consolidated suite passed **111/111** (one worker; zero skipped, flaky or unexpected; synthetic data; port 4174; 1.4 minutes). Evidence is `artifacts/tablet-ux/playwright-results.json`.

CSV boundary coverage confirms the Dashboard metrics, sales export and collections export all use the shared selected range. Sales still attributes to order creation date, collections to payment recording date, and undated legacy payments appear only in All Time. A first full run found a phone List-row height regression from the visible Details cue; the cue is now inline on narrow List rows, and focused plus consolidated geometry checks pass.

Candidate .25 is still local/unpublished, with markers and service-worker cache aligned. DEV .24 commit `33930a0aba165d612305d83265b8627b55e29a46` remains rollback. Request owner approval before DEV publication. Physical acceptance for the .24 customer/details findings is not passed; after publication, use the focused .25 retest checklist in `OWNER_DEVICE_ACCEPTANCE.md`. Stable v16.5.10 and the production domain are unchanged.

Exact local .25 implementation commit for owner review: `fbdf7d29a2b839af65e6aba477826afc3b1edf63` (`feature/stable-v16.5.11-m1-m3`). It has not been pushed or deployed. Published .24 source `33930a0aba165d612305d83265b8627b55e29a46` remains rollback. Consolidated automated evidence is 111/111; physical .25 acceptance is pending owner approval/publication and later device retest.

## Current handover — Stable .11 and DEV .12 — 2026-12-16

Stable v16.5.11 is deployed from `8495c3e58cd8fe8e9dd8bbb6cf05bf9386c723bd` (Pages run `49705848140`). Live `lnd.rbcepres.com` app/cache version, manifest/assets, worker control, offline reload and DEV-origin storage isolation were verified. Owner confirmed fresh Stable backup before promotion. Production physical acceptance is not complete; do not claim it passed. Do not deploy a later Stable version without new explicit approval.

Current development workspace is `/Users/rcepres/LND/laba-nice-day-demo-dev`, branch `feature/stable-v16.5.12-m1-m3`, based on owner-accepted .25 `2b4d244eda9079bf4ebc910f88bbb409a33f0f72`. Working tree contains implementation and owner-generated artifacts; preserve them. Candidate marker .26 is local, uncommitted and unpublished; .25 remains last accepted DEV baseline. Stable and GuestPix resources are out of scope.

M1/M2 and scoped pieces of M3–M6 are in progress. See `DEVELOPMENT_STATUS.md`, `ACCEPTANCE.md`, `DECISIONS.md`, `ROADMAP.md` and `INVENTORY_WORKFLOW_PROPOSAL.md` for specific implementation and test evidence. Playwright remains one worker on port 4174 with synthetic data. Intermittent browser fixture startup timeout remains separate from application failures. Do not repeatedly launch the full suite; focused checks first.

The customer lifecycle and Packaged inventory decision gates were closed by the owner on 2026-12-16; see the current checkpoint below. DEV publication still requires explicit approval. No Stable changes, Printer Bridge changes, backend/infra work or GuestPix inspection.
# Handover checkpoint — 2026-12-16

Stable v16.5.11 remains the accepted deployed application baseline. Production physical acceptance is still pending. Do not alter Stable or publish the current DEV work without owner approval.

The active DEV worktree is `/Users/rcepres/LND/laba-nice-day-demo-dev`, branch `feature/stable-v16.5.12-m1-m3`. Its local unpublished candidate is v16.5.12-dev.2.2.27. It incorporates the previous .26 local work and the newly approved customer lifecycle and Packaged inventory decisions. DEV .25 remains the latest owner-accepted physical candidate; .26/.27 are not published or physically accepted.

The Packaged mode implementation reuses the existing `lnd-m4-inventory` engine. Its in-memory helpers are exposed through `window.lndInventoryEngine` so the continuation script can coordinate the existing deduction path. Package openings use zero-net movement records, with consumption movements separate. Packaging reconciliation is owner/admin only and preserves product totals. Existing loose stock remains separately accounted for while package definitions are introduced; initial package definitions are zero stock until a zero-net reconciliation or explicit replenishment.

Customer archive/delete/restore follows the owner's approved policy: audit-only references do not block permanent deletion. Existing audit entries remain readable after deletion, and the new deletion entry captures customer identification, actor, timestamp and reason. Transactions (including canceled), payments, balances and linked business dependencies require archival. Restoring a duplicate leaves records separate.

Known verification blocker: browser fixture launch intermittently stalls before page navigation. The latest .27 focused attempt spent about 67 seconds in Playwright's Chromium launch fixture and was interrupted. Do not treat this as an application failure. Keep one worker, synthetic data, port 4174 and artifact output under a writable isolated temporary directory while diagnosing. Do not repeat the full suite until a focused launch succeeds.

The current suite discovers 129 tests, including the retained 111-test regression and 18 targeted checks. Final .27 results are now recorded below; this earlier blocker note is superseded.

## Final v16.5.12 local .27 checkpoint — 2026-12-16

The current DEV workspace is `/Users/rcepres/LND/laba-nice-day-demo-dev`, branch `feature/stable-v16.5.12-m1-m3`, local unpublished candidate v16.5.12-dev.2.2.27. Preserve the existing working tree, owner-generated artifacts and .25 accepted baseline. Stable v16.5.11 is unchanged; production physical acceptance remains pending.

The consolidated Playwright suite passed **129/129** with one worker, synthetic data and port 4174, including all 111 retained cases and 18 targeted cases. Result JSON: `/private/tmp/lnd-full-129-final/playwright-results.json`. Direct Chromium process launch is blocked in the managed sandbox; dedicated installed Chrome via CDP was used and cleaned up. The initial 117/129 result was triaged; 13 affected scenarios passed a focused rerun before the final suite.

A real UI integration gap was corrected: stock status in New Order was not refreshed by the lexical cart-rendering path. The targeted observer now refreshes it on summary changes. Package multi-opening, consumption/amendment movements, Stock History switching, audit-only customer deletion and role enforcement pass synthetic browser checks.

No physical device acceptance is inferred. DEV publication requires separate approval; no Stable modification/deployment, Printer Bridge work, online infrastructure work or GuestPix access occurred. LND Classic remains actively refined until shop adoption and the additional owner-approved 1–2-week feedback period; LND Online implementation is gated on final Classic baseline approval.

The owner superseded the initial request to publish `398047f92e89f8c8a7d70327ff081b236a9b0075`, which is a documentation checkpoint with .25 markers. A new release commit is being created from the already-tested .27 source tree. The consolidated one-worker run passed 129/129 (zero skipped/flaky/unexpected); see `DEVELOPMENT_STATUS.md` for evidence. .25 remains the deployed rollback target until Pages verification succeeds. The installed-Chrome/CDP test fixture and safe task-owned cleanup procedure are documented in `AGENTS.md`.
# Active inventory redesign checkpoint — 2026-12-16

Worktree: `/private/tmp/lnd-inventory-redesign` on `feature/inventory-redesign-v16.5.12`, branched from published DEV .27 commit `200bb252b9cd86af13fba30723550c5a97726d31`. Keep this isolated worktree for redesign. Do not modify the Stable checkout or published DEV .27 checkout. No redesign publication is authorized yet. Stable remains v16.5.11. The owner has not accepted physical .27 features outside prior explicit evidence.

Latest owner direction supersedes old inventory documents: active modes are Disabled, Basic and Packaged; retire Advanced and containers from active operations. Basic and Packaged use one engine. See `DECISIONS.md` and `INVENTORY_ARCHITECTURE.md` for the approved accounting, migration and UI reference. No v17, authentication or online infrastructure work is in scope.

Implementation checkpoint: `inventory-engine.js` pure accounting core and `inventory-redesign.js` Classic adapter/UI are in progress. 20/20 Node engine tests and 7/7 focused Playwright browser checks pass. The initial browser fixture required unsandboxed local bind permission for port 4174; once granted, installed Chrome worked. A one-time run of the old 23-test inventory suite is not valid redesign acceptance because it asserts Advanced/container UI and old data shape; it exposed a legacy renderer DOM dependency, since patched with a hidden compatibility shell. Test reconciliation remains required. No full regression or physical tests are claimed.

No new stack or server. App state stays in `localStorage['lndPublicDemo']`; the candidate adds versioned `inventoryCore` while preserving `inventoryLegacyBackup`. Migration uses verified old formulas and should fail closed when ambiguous. Test only with synthetic records and preserve browser backups for any physical migration evaluation.

## Inventory redesign handover — candidate .29 checkpoint — 2026-12-16

Active work is isolated at `/private/tmp/lnd-inventory-redesign`, branch `feature/inventory-redesign-v16.5.12`, starting at published DEV .27 commit `200bb252b9cd86af13fba30723550c5a97726d31`. Stable v16.5.11 and the published DEV checkout have not been changed. Candidate `.29` is local and unpublished; `.28` commit `7c73c4711ce793e09c360288375cc25daf3ae745` is an earlier immutable test checkpoint, not a release candidate.

The redesign uses a pure shared accounting core (`inventory-engine.js`) and Classic adapter/UI (`inventory-redesign.js`). Active modes are Disabled, Basic and Packaged only. The core covers products, fixed-point balances, packages, append-only movements, operations, authorization, exact package selection, atomic consumption, adjustments, reconciliation, returns and mode conversion. Legacy Advanced migration is versioned and retains provenance; ambiguous data fails closed. Inventory UI is list-oriented, owner/role-gated, and has separate Stock History. No container workflow is active.

Fresh verification: `npm run test:inventory-engine` passed 27/27. Corrected affected Playwright group passed 67/67 with installed Chrome via isolated CDP, one worker, synthetic state and port 4174; a narrower corrective rerun passed 11/11. Prior 67-test run failures were triaged; one was a real incompatible-unit adapter validation issue and has been fixed, while four were stale old Advanced selectors/fixtures. These are not consolidated acceptance: the full suite must still run against the next immutable candidate commit. See `ACCEPTANCE.md` and `DEVELOPMENT_STATUS.md`.

Next: inspect staged diff; ensure generated evidence files and unrelated data are excluded; commit immutable `.29`; run the complete retained-plus-targeted regression on that exact hash with `LND_STABLE_ROOT=/Users/rcepres/LND/laba-nice-day-demo`; then update acceptance and release handover with exact test counts/hash. Physical acceptance is still outstanding and must be consolidated before requesting DEV publication approval. No publication or Stable promotion is authorized. Preserve DEV .27 and Stable .11. LND Classic adoption/refinement/freeze strategy remains; no v17 or infrastructure implementation.

### Final candidate .29 automation checkpoint — 2026-12-16

Tested app commit: `d4c3079708b7a165266b7f69d87d9aa8e8dd8fc5`; version/cache `v16.5.12-dev.2.2.29`. Full `npm run test:all` against that immutable commit passed 27/27 Node accounting tests and 141/141 one-worker Playwright tests, with zero skipped/flaky/unexpected. Result JSON is `artifacts/tablet-ux/playwright-results.json`. The suite used synthetic fixtures and installed Chrome via isolated CDP on port 4174. `LND_STABLE_ROOT` was explicitly set to the Stable checkout. No app source changed after this test.

The pre-test 150-browser discovery dropped to 141 after replacing nine Advanced/container-specific tests with tests against the owner-approved new model; unrelated prior suite tests remain. The 129/129 .27 result remains historical. Screenshots reside in ignored `artifacts/tablet-ux/inventory-redesign/` and the standard suite evidence directories. Historical tracked screenshots modified by fixture runs were restored; pre-existing untracked .23/.25 artifact directories remain untouched and unstaged.

I1–I7 are implemented and automated acceptance is complete for .29. I8 is still open: physical acceptance, then release review and separate owner authorization for DEV publication. Candidate is unpublished. Preserve published DEV .27 and Stable v16.5.11. No Stable promotion, Printer Bridge change, GuestPix access, authentication work, or v17/online infrastructure work has occurred.
# Current checkpoint — DEV .34 inventory refinement — 2026-12-18

Published DEV .33 (`74742c3ecfe81e0ae416cd5ecbaac326160e4c9e`) is the baseline; Stable v16.5.11 is unchanged. The owner-authorized .34 candidate is immutable app/test commit `19b0753d7de02f908964e08ad51f8c60b857eea6`, version/cache `.34`. It implements per-package opened-stock FIFO lots, idempotent v1→v2 stock-conserving migration, preferred package policies, By Packaging and By Product presentations, and per-user view persistence. Independent engine tests pass 37/37; full Playwright passes 156/156 on one worker using synthetic data, installed Chrome/CDP, port 4174 and `LND_STABLE_ROOT=/Users/rcepres/LND/laba-nice-day-demo`.

The first full Playwright attempt produced 155/156 because the synthetic Stable upgrade fixture defaulted to a nonexistent sibling checkout and returned Not Found. The specific `LND_STABLE_ROOT` fix was confirmed with 1/1 focused pass and the full suite then passed; no assertion or application change was needed. Screenshot files are in `artifacts/tablet-ux/v16.5.12-dev.2.2.34/final-evidence/`; result JSON is in `.../final-regression-verified/`. Artifacts are not release source and are not staged.

DEV publication is complete. Application release commit is `c2038feadb7dea0d65c845c5aba301dc5518af8f` and its legacy Pages build `1477225882` is `built`; documentation-only `main` checkpoint `0e38331104cbe84cd1bf228c9a0c5885ab1620db` also built successfully as Pages build `1477238033`. Live app and `sw.js` are .34, deployed application assets match the tested app tree, and the manifest preserves DEV identity, scope/start URL and standalone mode. Chrome/CDP smoke verified worker control, offline reload, DEV/Stable localStorage isolation, Stable v16.5.11 and no page errors. Published .33 (`74742c3ecfe81e0ae416cd5ecbaac326160e4c9e`) is the rollback target. Stop and await .34 physical acceptance. Outstanding .33 and non-inventory checks deferred from .27 are not silently closed. Stable promotion is not authorized.

# Current handover — DEV .35 inventory exceptions — 2026-12-18

Work only in `/private/tmp/lnd-inventory-redesign`, branch `feature/inventory-exceptions-v16.5.12-dev.2.2.35`, based on published DEV .34 app commit `19b0753d7de02f908964e08ad51f8c60b857eea6`. Version and cache markers are set to v16.5.12-dev.2.2.35. This candidate is not yet immutable, fully tested, or published. Preserve .34 as the rollback target; Stable v16.5.11 remains unchanged.

Implementation includes owner-approved INV-10–14 changes. Confirmed original INV-13 failure before application edits: .34 confirmed a valid order with required Ariel 80 mL at zero stock, but wrote no deduction and no exception; load status remained pending. `.35` blocks before confirmation and then commits actual recorded deductions plus the explicit unaccounted amount and exception only after physical-stock confirmation. A discovered `confirmInventoryPackageOpenings` Promise wiring bug is fixed; an end-to-end browser regression verifies cancel preserves stock/order and selection completes one order with one opening/consumption per product.

Tests so far: independent engine 40/40; the targeted exception group passed 6/6 before the last backup/restore test was added; layout run passed initial visual case, but later tests were blocked by browser launch/context startup. Do not treat full suite or package-selection screenshot acceptance as complete. The app captures already visually reviewed are in `artifacts/tablet-ux/v16.5.12-dev.2.2.35/visual/`.

The current blocker is installed Chrome/CDP fixture reliability, not a verified application regression: the fixture failed to initialize page localStorage, then an independent bounded Chrome start exceeded 10 seconds without stderr. System memory showed 38% free. A read-only process check found an unrelated isolated Playwright Chrome with its working directory in another project; it was not touched. Do not terminate other project processes. Resume after browser resources/setup are available, run focused checks and the full retained suite (one worker, synthetic data, port 4174, `LND_STABLE_ROOT=/Users/rcepres/LND/laba-nice-day-demo`), inspect all required screenshots, freeze an immutable candidate, and publish DEV only when release checks pass.

Owner actions: none currently. No Stable promotion. No access to Printer Bridge, Hybrid Lab, LND Online or GuestPix.

## Current handover — DEV .35 blocked before browser regression

Continue only in `/private/tmp/lnd-inventory-redesign`, branch `feature/inventory-exceptions-v16.5.12-dev.2.2.35`. Published DEV `.34` remains the rollback target. The approved implementation is in the worktree; no immutable release commit or publication exists. Stable `.11` is unchanged.

The fresh inventory-engine run passed 40/40. Browser test execution is blocked at fixture setup: sandbox web server bind to 127.0.0.1:4174 returned EPERM; one authorized elevated focused run started the server, but task-owned Chrome did not create DevToolsActivePort within 10 seconds and stderr was empty. Do not repeatedly run the full suite or stop unrelated processes. Resume with a bounded diagnostic of the task-owned Chrome launch/profile/permissions, then focused Playwright, visual captures, full retained regression, immutable commit, and only then standing-authorized DEV release.

## Resume .35 after bounded browser diagnostics

Local app checkpoint: `79dc762`, explicitly unverified. Branch remains `feature/inventory-exceptions-v16.5.12-dev.2.2.35`; published DEV `.34` remains rollback, Stable `.11` unchanged. The Chrome fixture now has a bounded 45-second startup and diagnostics; this follow-up is not yet part of a tested immutable candidate.

Installed Chrome failed isolated startup after 45 seconds without a port file or output; bundled Chromium failed after 20 seconds using pipe transport. Memory pressure was 33% free with 8174.88 MiB swap in use. The test server port had no listener. No task-owned profile remained; fresh profile mode was 700. Underlying cause is not known. Do not repeatedly retry. After the host browser startup issue is resolved, run one minimal smoke, then focused `.35` tests, capture/inspect remaining package-opening images, run the full one-worker suite, create immutable tested candidate, and perform standing-authorized DEV publication and live checks. No DEV deployment has occurred.

## .35 verification resume point — focused green

Checkpoint `79dc762` preserves the initial unverified implementation. Subsequent local working-tree changes fix the backup/restore engine reinitialization gap, clear resolution validation feedback correctly, add a concurrent-stock revalidation test, and set the tablet screenshot specs to DPR 1.75. Focused Playwright set passed 17/17. Chrome fixture recovered after owner freed Mac resources; isolated Chrome 159 CDP smoke passed in 645 ms.

`.34` root cause: `deduction()` returned `pending` for insufficient recorded stock with no stock commit; the order confirmation path ignored the return and continued persisting the order. `.35` now asks for explicit physical confirmation, revalidates changed shortage data and atomically commits valid deductions plus exceptions. Backup restore now reinitializes the engine from restored state and rollback from prior state.

Next: refresh the inventory engine Node suite; create the immutable final application candidate from the current working tree; run the complete one-worker retained Playwright suite against that commit; correct any `.35` defects and repeat affected tests. After every required test passes, the standing authorization permits DEV-only publication and live verification. `.34` is rollback. Stable `.11` unchanged.


## Stable .12 release handover — backup gate open (2026-12-19)

.35 Sections A–D physical acceptance is owner-confirmed PASS. Promotion is prepared in `/private/tmp/lnd-stable-v16.5.12-release`, branch `release/stable-v16.5.12-from-11`, based on Stable .11 commit `8495c3e58cd8fe8e9dd8bbb6cf05bf9386c723bd`. The exact accepted .35 app candidate is `2b03a29c1e90e1016e4bf80b31f3209132c26915` (DEV release `84d8e2b0bdfc090cd1de6a809cf6cf221525ec56`, docs `d0d49de321fb6171c7c500af20ddb583798a6c9f`). Test evidence: engine 40/40, Playwright 164/164 one worker, persisted .11 upgrade 1/1; production-normalized local SW/offline smoke passed.

Do not publish until the owner confirms a fresh Stable JSON backup is saved off-device and accessible. The JSON is unencrypted and omits IndexedDB GCash proof images. Preserve production-origin local data; an application rollback must never restore or roll back business data. Rollback target is Stable .11 commit above, deployed as an application-only Pages rollback if needed. INT-01 remains open; no authentication code is included. .36 requests remain backlog only.


## Current handover — authentication activation deferred

The new persistent feature branch and isolated candidate are documented in `AUTH_ACTIVATION_DEFERRED_HANDOVER.md`. No Stable or shared DEV deployment occurred. Fresh managed results: 4/4 auth-mode smoke, 42/42 disabled mode, and 47 Node + 208 browser enabled mode. Preserve the frozen candidate and rollback artifact. The UX-MODAL-01 branch is ready to reconcile against the auth-deferred checkpoint before G01; keep publication held. Production physical acceptance and backup/maintenance/final approval gates remain open.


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
