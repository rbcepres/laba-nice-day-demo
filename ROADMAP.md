# LND Roadmap

## DEV .34 — inventory refinement — published; awaiting physical acceptance

The owner-approved .34 scope replaces shared product-level opened stock with package-attributed FIFO lots, an idempotent v1→v2 migration, preferred packaging policies and two Packaged views (By Packaging default; By Product expandable). Engine tests pass 37/37 and the full retained Playwright suite passes 156/156 on immutable commit `19b0753d7de02f908964e08ad51f8c60b857eea6`. The initial 155/156 run was a missing Stable fixture path, corrected without changing assertions. Published release commit `c2038feadb7dea0d65c845c5aba301dc5518af8f`; Pages build `1477225882` built. Live app/cache, manifest, assets, worker control, offline reload and DEV/Stable storage isolation verified. Await .34 physical acceptance; preserve .33 as rollback. Stable .11 unchanged. Do not close outstanding .33 or non-inventory .27 physical checks.

## DEV .33 acceptance correction — published; awaiting focused physical retest

.32 physical acceptance reported INV-01 (Settings → Inventory blank for a signed-in System Administrator) and REG-01 (generated demo badge hidden preference did not suppress all intended demo wording). INV-01 was reproduced with persisted `.31`-shape state and corrected at the startup/tab initialization boundary; a visible safe diagnostic now handles invalid inventory state. REG-01 distinguishes the generated DEMO badge from persisted account identity and independent DEV branding. The custom-category rapid-input race was corrected during regression. Candidate `74742c3ecfe81e0ae416cd5ecbaac326160e4c9e`; engine 30/30, Playwright 154/154. Pages deployment `8627311623` succeeded; live version/cache .33 and isolated offline/storage smoke passed. .32 is rollback. Await focused owner physical retest; do not infer remaining .32 physical checks passed. Stable remains v16.5.11.

## DEV identity distinction — .32 published

Owner-requested DEV-only branding is published as `v16.5.12-dev.2.2.32`. Immutable app/test commit `5b61904b2653e7f0a1b1d25d3b18f0451eadbc2b`; Pages source `027adb771aacfadcbb90bb25b4c72898228909a1`, deployment `50010584646` success. Focused tests 2/2, engine 30/30, consolidated Playwright 150/150. Live app, manifest and service-worker checks passed. Physical Android launcher refresh remains pending. .31 is immediate rollback; .30 remains preserved. Stable unchanged.

## .30 accepted inventory baseline; .31 inventory maintenance — 2026-12-17

- Owner reports all 15 physical inventory acceptance items for DEV .30 passed without exception. I8 is closed and .30 is the owner-accepted inventory baseline. This does not close the non-inventory physical checks deferred from .27.
- Next authorized DEV-only revision .31 implements inventory-only preparation actions: zero stock/package counts while retaining configuration/history, or archive current configuration safely while preserving historical references. Both require off-device full backup acknowledgement, reason, exact confirmation, owner/admin authorization, atomic engine persistence, movement/audit evidence, and no modification of orders, payments, customers, prices, or unrelated settings.
- Automatic deductions remain paused after configuration reset until an active detergent or fabcon mapping is selected. Active orders that still depend on products are protected from configuration reset. Disabled/unrelated settings and historical movements remain intact.
- Stable remains v16.5.11; DEV .30 is rollback target. .31 deployment requires consolidated regression and runtime isolation verification; no Stable promotion is authorized.
- .31 immutable app candidate `470043cfc86afdf607ad41a4fd0e01ac5ecf70f5` plus test-only commits `671709a` and `5e51829` passed final consolidated 30/30 engine and 148/148 Playwright regressions; final tested tree is `5e5182969d231435560e8f53992484538d66e272`. Published DEV release commit `412c7ca4c51ed78d14bb32e0e6094b951086f923`; Pages build `1472967597` is built and live/runtime checks passed. .30 remains rollback baseline; Stable v16.5.11 unchanged.

## .30 inventory visual acceptance correction — 2026-12-17

The owner found the .29 inventory screen did not meet the approved mockup on the actual tablet. A scoped layout correction was published as DEV v16.5.12-dev.2.2.30; the inventory engine and stock accounting were unchanged. The measured .29 root causes and the responsive/table/panel correction are recorded in `DEVELOPMENT_STATUS.md` and `ACCEPTANCE.md`. Nine synthetic screenshots cover Basic, all three Packaged presentations, Stock History, product creation, overflow, reduced-height landscape and phone portrait. Automated acceptance was 27/27 engine and 143/143 Playwright on immutable candidate tree `c1851b1`; published release commit `8029010` contains no application changes relative to that tested tree. The owner subsequently confirmed all 15 physical inventory acceptance items passed; I8 is closed and .30 is the owner-accepted inventory baseline. Non-inventory physical acceptance deferred from .27 remains open.

Inventory-only reset assessment: the full-app Reset Demo Data is unsafe for inventory preparation. The owner authorized two dedicated owner/admin-only actions for .31: zeroing stock while retaining configuration/history, and archiving active configuration while preserving historical references. Both require a downloaded and off-device-verified full backup, explicit typed confirmation, reason/audit, safe mapping handling, and atomic movements. They are implemented in the .31 candidate; publication status is recorded at the top of this roadmap.

## v16.5.12 inventory redesign checkpoint — 2026-12-16

Owner-approved current scope is I1–I8 in `INVENTORY_ARCHITECTURE.md`. Work is isolated on `feature/inventory-redesign-v16.5.12` in `/private/tmp/lnd-inventory-redesign`, based exactly on published DEV .27 commit `200bb252b9cd86af13fba30723550c5a97726d31`. No Stable or DEV publication has occurred. Stable v16.5.11 and the published DEV checkout remain unchanged. The old Advanced active mode and its container workflows are being retired; I1 audit is complete and I2 is in progress.

Active AI-assisted estimate after I1: approximately 57–89 hours remaining across I2–I8, to be refined after the engine/UI migration integrations settle. Physical owner acceptance is separate (approximately 2–4 active owner hours, excluding scheduling/wait). Estimates exclude owner wait. Current fresh evidence: 20/20 standalone Node inventory-engine tests and 7/7 focused Playwright inventory integration checks passed after fixing three observed integration defects. The legacy 23-test inventory suite was run once; it contains stale Advanced/container/UI assertions and exposed a real compatibility-render exception, now addressed with an isolated hidden compatibility shell. Reconcile/rewrite those tests against the new design before consolidated regression; do not count the 129/129 .27 suite as current candidate acceptance.

Next: expand independent accounting and UI integration coverage; resolve remaining engine integration items; replace only tests made obsolete by the approved retirement of Advanced/container workflows while retaining all unrelated baseline tests. No publication is authorized.

## Current development status — 2026-12-16

Owner approved both v16.5.12 decision gates and authorized M1–M8 implementation. Local .27 remains unpublished. The isolated installed-Chrome CDP fixture completed the consolidated 129/129 one-worker regression on 2026-12-16. Stable v16.5.11 remains unchanged; DEV publication still requires owner approval.

### Inventory redesign revision — .28 in progress

Owner superseded the earlier four-mode/Advanced-preservation direction: active modes are now Disabled, Basic and Packaged, with Packaged extending Basic. The redesign branch is isolated from Stable and published DEV .27. Focused verification is green (27 pure engine, 25 M4 browser and 15 redesign browser checks). Candidate .28 is not yet consolidated or published. The legacy assigned-machine deduction hook was removed from the active integration path after focused testing found it could duplicate or bypass canonical inventory movements. Remaining I2–I8 work is consolidated baseline regression, any resulting integration fixes, migration/reliability audit, owner physical acceptance and release preparation. No DEV publication approval has been requested.

## MVP release baseline

MVP completion is **100%: all six gates are closed**. Accepted production baseline: Stable v16.5.10, commit 1a4a28492fe1844cde81508b27884d87d8bc597f, GitHub Pages deployment 8553823134, existing URL https://rbcepres.github.io/laba-nice-day-demo/.

Gate 4 exceptions are retained explicitly: Cash drawer activation on Cash and non-activation on GCash-only were not physically tested and are not passes. The owner deferred both tests and any remediation; the attendant has physical keys. Transport acceptance passed at negotiated MTU 240, 237-byte acknowledged chunks, and successful write callbacks. Gate 6 owner smoke passed for launch/version, records/payments/settings/reports, offline reload and reconnect integrity.

Roadmap entries distinguish owner-approved work from proposed items; this document does not itself authorize implementation. Estimates are planning ranges and are not commitments. The next Stable iteration should prioritize the approved UX corrections; the custom-domain migration is a mandatory production-origin gate before actual shop operations and still requires separate cutover approval.

## DEV .24 physical-acceptance corrections — 2026-12-16

The owner approved eight focused corrections after physical review of .23. They are implemented in a local .24 candidate and do not expand the feature roadmap: compact detergent/fabcon summaries; owner setting for Zero vs Exact initial Cash Received; best-effort pinch suppression outside images; owner-managed/offline merchant GCash QR with attendant display; normalized duplicate-name warning and explicit distinct-customer creation; non-wrapping receipt amount columns; transaction-details affordance; and a compact filterable Basic inventory stock list. Full inventory names and data, payment semantics, proof-image behavior, and Advanced mode remain preserved.

Automated coverage retains the .23 96-test suite and adds 9 focused tests (105 total). The consolidated run completed successfully with 3 browser setup/auth flakes passing on retry; the initial four timeout cases independently passed 4/4. Physical retest is pending and is limited to changed behavior. DEV .24 is published at commit `33930a0aba165d612305d83265b8627b55e29a46`, Pages deployment `8581014721` succeeded; .23 remains the immediate rollback target. Stable v16.5.10 remains unchanged. “Check for Updates” and service-worker lifecycle improvements remain deferred.

## Proposed milestones

### P0 — Immediate post-production UX corrections

**Scope:** Fix the malformed expanded Standard Consumables layout; show “Consumables: Standard” for unmodified quantities and concise configured detergent/fabric-conditioner names with recognizable emojis for customized quantities, preserving per-load associations; keep landscape New Order panel positions stationary with internal content scrolling and fixed Payment/checkout controls; keep the Settings category rail stationary while category content scrolls.

**Estimate:** 3–5 engineer-days implementation, plus 1–2 days regression/device acceptance.

**Dependencies:** Work from the accepted Stable v16.5.10 behavior and existing data model; no new consumable schema. Use the dedicated tablet viewport and preserve phone/portrait behavior.

**Acceptance:** At 1097×634 and reduced-height landscape, all four layouts pass geometry and touch/readability checks; service and customer information do not shift unexpectedly; per-load associations, prices, receipts and payment behavior are unchanged; portrait/phone layouts and offline persistence regressions pass.

### P0 — Custom domain and browser-origin migration for the next Stable iteration

**Scope:** After separate owner approval and physical acceptance, migrate Stable to lnd.rbcepres.com before actual shop operations. Preserve the existing GitHub Pages URL as the rollback route. Choose fresh production data versus full backup import or manual settings re-entry; browser origin changes do not migrate data. The new origin provides DEV/Stable browser storage and service-worker separation.

**Estimate:** 2–4 active engineering hours for the planned Pages/DNS/HTTPS cutover and deployment verification, plus 0.5–1 owner hour for DNS/PWA configuration and 1–2 physical hours for PWA/offline/Printer Bridge acceptance. DNS/certificate propagation may take up to 24 hours of non-active elapsed time. Migration tooling is not included or presently planned because no actual Stable business records exist; if a settings-only transfer is required, re-enter settings manually or use full-state import after accepting its test records.

**Dependencies:** .23 candidate and physical acceptance; owner confirms DNS-zone access and explicitly approves Pages/DNS cutover. Stable Pages is currently `main`/root. Verify the domain at GitHub before associating it; Pages custom-domain setting creates a root `CNAME` commit and deployment. Browser-local records do not follow a changed origin automatically. Document a verified backup and settings/data choice. Include the existing IndexedDB proof-image backup limitation in any full-state transfer decision.

**Acceptance:** DNS and HTTPS validate; Stable app/version, root-relative manifest and service-worker scope, PWA standalone install, offline operation, and Printer Bridge communication pass on the production origin; chosen data/settings state is verified; rollback to the existing URL is demonstrated without clearing either origin's data. DEV and Stable no longer share origin storage/service-worker effects. Actual shop use remains blocked until owner accepts the cutover. DNS/custom-hostname changes remain unauthorized until separate release approval.

### P1 — Counter workflow and receipt clarity

**Scope:** Retain the deferred pinned New Order payment panel and Unpaid / PHP 0 quick selection; add immediate customer search by partial name, contact number and address; improve receipt presentation for Cash, GCash and mixed payments; distinguish previous/current payments; hide irrelevant fields; group identical add-ons only when historical unit prices match; integrate verification state when Payment Ledger Gate 2 is approved.

**Estimate:** 4–7 engineer-days for the grouped UI items, plus 1–2 days regression and owner review. Payment Ledger Gate 2 integration is separate and requires its own estimate.

**Dependencies:** Confirmed existing financial rules and receipt field sources; preserve recorded-payment calculations, historical prices, payment verification and offline behavior.

**Acceptance:** Search filters immediately on partial matches without changing records; payment and receipt cases cover Cash, GCash, mixed, partial, historical and pending-verification records; incompatible add-on prices are never grouped; no print payload, ledger or financial total changes without approval.

### P1 — Data protection and operational controls assessment

**Scope:** Reassess backup/recovery including IndexedDB proof images; transaction history/audit trail; daily cash reconciliation/closing; opening float and Cash In/Cash Out. These are proposed candidates, not implementation commitments.

**Estimate:** 3–5 engineer-days discovery and business-rule confirmation; implementation estimate follows the selected scope.

**Dependencies:** Preserve current MVP data and append-oriented financial history. Owner approval is required for new accounting rules or changes to historical records.

**Acceptance:** Written scope distinguishes backup restore from audit history and cash reconciliation; each financial event and correction has an approved rule; restore rehearsals prove no partial replacement or silent data loss; no numeric reconciliation rules are invented.

### P2 — Configurable inventory (approved M4 implementation)

**Scope:** Assessment complete; owner approved implementation on 2026-12-15 using one existing engine for Disabled, Basic and Advanced modes. Current implementation is local/unpublished .21; approved details are in INVENTORY_WORKFLOW_PROPOSAL.md.

**Estimate:** initial implementation plan was 8–14 active AI-assisted execution hours. Implementation and automated regression are complete in approximately 3 active hours of local work; physical owner acceptance and any follow-up fixes are excluded. Owner waiting is excluded.

**Dependencies:** Trigger decision and automated regression are complete. Consolidated physical acceptance remains. Preserve existing stock/configuration/history; no destructive data migration.

**Acceptance:** Mode defaults/migration, mode switching, stock movement, idempotent deductions/retries, amendment/cancellation, offline, backup/restore and upgrade are verified with synthetic data; physical Basic workflow is accepted at tablet and phone layouts.

### P2 — Printer Bridge hardening after restricted pilot

**Scope:** Revisit the existing v0.3.2.3 source for minimum loopback endpoint security and transport reliability changes. Preserve acknowledged writes and the accepted LND contract unless a physical issue demonstrates otherwise.

**Estimate:** Previously assessed 3–4 engineer-days security, 2–3 reliability, and 1–2 days physical iteration. Optional enhancements require separate scope.

**Dependencies:** Initial restricted single-shop pilot and an observed blocking issue or separate owner approval. Do not rebuild or change the accepted APK as part of this planning milestone.

**Acceptance:** Threat review covers loopback endpoints, CORS, drawer endpoint, request limits and dedicated-device controls; transport tests cover MTU failures/timeouts and printer behavior; physical receipts/labels/offline/recovery pass; APK provenance/signing and rollback are documented.

### P3 — Offline-first infrastructure design

**Scope:** Compare architecture options for central data, authentication/accounts/roles, durable local persistence, automatic synchronization, transaction integrity, audit, backup/recovery, environment isolation, monitoring, printing and cost. Design the agreed single active Operations Control device model.

**Estimate:** 8–12 engineer-days for discovery, options and technical design. No stack has been selected.

**Dependencies:** Actual pilot feedback, validated MVP workflows, cross-origin/data migration findings and owner approval of business/accountability rules.

**Acceptance:** Decision package defines identifiers and timestamps, durable local queue, idempotency, bidirectional sync, conflict/reconciliation, offline authorization limits, recovery, observability and cost; includes safe control transfer, emergency takeover, late transaction retention and audit; preserves UI/UX and workflows. IndexedDB remains a candidate, not a decision.

### P4 — Infrastructure foundation (conditional, estimate for planning only)

**Scope:** After design approval, deliver an initial vertical slice for the single shop tablet with authenticated business/employee access, durable local operations and automatic sync when online; other devices initially monitor according to permissions.

**Estimate:** 30–50 engineer-days as a low-confidence planning range after design, not a commitment. Re-estimate when the stack and slice are approved.

**Dependencies:** Approved P3 architecture, data migration and recovery plan, operating-cost approval, security review and separate implementation authorization.

**Acceptance:** Offline orders, sales, payments, partial payments and status changes survive restarts and sync idempotently; original and server receipt timestamps are retained; interrupted/conflicting transactions remain recoverable; sole operations write control persists through restart and temporary outage; safe transfer/takeover is audited; pilot cutover and rollback are rehearsed.

### Later candidates — require prioritization

Customer history, sales export, expenses/profitability, broader inventory, notifications, multi-branch support, daily cash closing beyond approved scope, white-labeling and mobile-controlled build/deploy/rollback remain candidates. Define business outcomes, dependencies and cost before estimating or implementation.

## Preserved product rules and limitations

- Order Sales uses order creation date; Collections uses actual payment date; balances remain monetary amounts. Do not change financial semantics without approval.
- The two drawer checks are owner-approved exceptions, not passes.
- The browser-local MVP has no server-side authentication or cloud synchronization. DEV/Stable use separate browser profiles/devices as the temporary workaround.
- JSON backup omits GCash proof images in IndexedDB; accepted for MVP, with full image backup/recovery required in future planning.
- Native Android keyboard size/mode remains an owner-attributed device limitation. No custom keypad or Screen Wake Lock is approved.
- Custom-domain migration assessment and runbook are prepared. DNS, Pages, PWA-origin, storage, or service-worker changes remain unexecuted and require separate approval. Backend infrastructure remains deferred.


## Approved post-MVP work — Stable v16.5.11 candidate scope

Owner approved M1–M4 implementation against the accepted Stable v16.5.10 baseline. M1–M3 remain published as DEV .20. M4 and establishment-support toggle are implemented in local .21 commit `53c5db40197436ca981840b54fdd44d08509c68a`, unpublished. Stable remains unchanged at v16.5.10. M5 and M6 remain gated by consolidated physical acceptance and explicit Stable approval.

1. **M1 — Landscape UX corrections (P0.1):** compact and stable expanded consumables/customer layout; standard/customized summary; independent panel scrolling; stationary Payment/checkout area; stationary Settings category rail.
2. **M2 — Counter usability (P1.1):** immediate partial matching of customer name, contact number and address; Unpaid / PHP 0 payment quick selection.
3. **M3 — Receipt presentation (P1.2):** adaptive Cash/GCash/mixed breakdown; distinguish applied payment, cash tender, change, and previous/current payments; hide irrelevant fields; group only compatible add-ons with identical historic unit prices; retain recorded data and print compatibility.
4. **M4 — Configurable inventory (P2.1):** One-engine Disabled/Basic/Advanced modes, Basic stock workflows, event-based deductions, amendment/cancellation reconciliation and mode-independent configuration are implemented. Final automated acceptance passed 90/90. Trigger rule: Operations Tracking OFF → successful confirmation; ON → relevant consumption-stage start regardless of machine assignment; automatic deduction OFF → manual movements only.
5. **M5 — Consolidated regression and physical acceptance:** reuse deterministic suite; owner verifies only affected physical workflows and other outstanding acceptance. Automated evidence does not replace hardware acceptance.
6. **M6 — Production readiness and Stable promotion:** revalidate data protection, compatibility, backup, rollback and release evidence; require explicit owner approval before promotion.

### Active AI-assisted effort estimate

Planning ranges are active execution hours; they exclude owner response time, procurement, physical-device availability, owner testing and release-approval waits. No infrastructure or paid-service work is included.

| Milestone | Active effort estimate | Owner/device time outside estimate |
|---|---:|---|
| M1 | 3–6 h | Tablet review of panel scrolling and consumables layout
| M2 | 2–4 h | Owner workflow review if search/quick-pick behavior needs clarification
| M3 | 3–6 h | Receipt review and any required printer-device check
| M4 | Initial plan 8–14 active hours; implementation and automated regression completed in about 3 active hours | Owner physical acceptance, estimated 1–2 h
| M5 | 3–5 h automation consolidation and evidence; fixes re-estimated if found | Physical acceptance session, expected 1–3 h depending on findings
| M6 | 3–5 h readiness and promotion preparation | Owner backup confirmation and explicit deployment approval; wait time excluded

Estimates are planning ranges, not completion claims. M1–M3 implementation is published in DEV .20. M4 implementation and automated verification are complete in local .21; the final suite passed 90/90. Consolidated physical acceptance remains outstanding. .20 remains the rollback target until .21 publication is approved.

### M4 inventory audit — original .20 source findings (pre-implementation)

The following bullets document the historical .20 audit. The current approved implementation and trigger rule are described in the checkpoint below.

- Active v15+ inventory uses `inventory.products`, package stock, dispensing containers, product-linked movements, low-stock thresholds, configurable service consumption rules, per-load product selection, and optional operation-triggered consumption. Multiple products of detergent/fabcon types can exist; brand/variant/type distinctions are represented in product names and product type, not a structured variant hierarchy.
- No independent `inventoryMode` (Disabled/Basic/Advanced) setting was found. Inventory screens/capabilities and operational tracking are separate concepts, but automatic consumption is currently tied to machine/wash operational paths rather than a mode independent of tracking.
- Older helper definitions still reference `inventory.items`, but the later v15 IIFE replaces active supply, consumption, and inventory-render functions before normal interaction. The effective deduction helper uses products and containers. Deduction is called by washer machine assignment; `startStageWithoutMachine` does not call it. The current `inventoryConsumed` boolean is checked before asynchronous operations and set after both product steps; it is not a durable per-product idempotency key, and the caller ignores a failed/cancelled per-product result. Payment, release, and printing are not current triggers. The current movement list is capped at 1,000 entries. No inventory code was changed in .20.
- **Historical proposal (subsequently approved and implemented):** [INVENTORY_WORKFLOW_PROPOSAL.md](INVENTORY_WORKFLOW_PROPOSAL.md). Initial single-engine modes, record preservation, event idempotency and amendment/cancellation proposals were approved. The owner later confirmed confirmation-time deduction for tracking-disabled profiles; see the current trigger rule above.
- The initial proposal questions were resolved by owner approval. The final trigger rule appears in the current M4 milestone above. Stable remains unchanged; no mode/data migration has been deployed.


### New approved/deferred items recorded during M4

- **Contained v16.5.11 setting:** Establishment support is configurable and defaults OFF. Current DEV implementation only has an order customer-type control and stored customer `type`; there is no separate establishment-specific Customers-page field/filter. The toggle hides the order selector while retaining records and associations. Verify owner-only access and persistence in automated acceptance.
- **Next counter-usability iteration (implemented and published in .23):** Add Customer directly from Customers; use landscape horizontal space more effectively on Customers. Physical acceptance remains part of the consolidated owner session.
- **M4 trigger rule (approved):** Operations Tracking OFF → successful confirmation; ON → relevant consumption-stage start independent of machine assignment; automatic deduction OFF → manual movements only. No separate stage action was added when tracking is disabled.

Stable promotion remains unapproved. After .22 publication, proceed through one consolidated physical acceptance session and then M5/M6; no Stable deployment is authorized by this roadmap entry.

## M4 implementation checkpoint — 2026-12-15

Owner-approved Disabled/Basic/Advanced inventory modes, establishment default OFF, and the final trigger rule are implemented in local .21 commit `53c5db40197436ca981840b54fdd44d08509c68a`. The final Playwright suite passed 90/90; evidence is in `artifacts/tablet-ux/v16.5.10-dev.2.2.21-final-90/`. No physical acceptance is inferred. Stable v16.5.10 and published DEV .20 remain unchanged; .20 remains the rollback baseline.

The trigger decision is resolved. Physical M1–M4 acceptance and owner approval before DEV publication remain pending.

The LND/GuestPix separation incident was assessed at a safe checkpoint. No unexpected LND commit, branch, or local source change was identified. Permanent LND-only instructions are in `AGENTS.md`; see `PROJECT_HANDOVER.md` for the evidence and inspection limits.

## .22 pre-publication correction — 2026-12-15

The owner-approved .22 correction closes the Dot detergent-shortage recovery defect: washer-stage inventory is committed before the load advances, and an insufficient whole-plan check leaves the load queued and cancellable with zero partial movement. Restock/retry on a replacement synthetic order deducts once. The prior trigger policy remains unchanged. Establishment support is verified OFF by default and configurable; historical records remain intact. The final local suite passed 91/91. Physical M1–M4 acceptance remains pending; DEV .20 is the rollback target and Stable v16.5.10 remains the production baseline. Add Customer and Customers-page landscape space are retained as deferred counter-usability items.

### .21 local checkpoint

Final .21 application implementation commit `53c5db40197436ca981840b54fdd44d08509c68a` remains the pre-.22 history. The .22 inventory-stage correction is published to DEV as Pages source commit `99ed1fc84692561017e9deedf733df0118037311` (successful run `49482653773`); DEV serves .22. M4 remains open for consolidated physical acceptance. Stable remains v16.5.10 and was not deployed.

## .23 customer workflow and custom-domain production gate — 2026-12-15

Add Customer from the Customers tab and landscape space use are implemented and published in .23. Automated create/validation/duplicate/establishment/New Order availability and 1097×634/390×844 layout checks passed; consolidated suite passed 96/96 (zero skipped, flaky, or unexpected results). DEV Pages commit `d470fd7bd550ef93b08d72c15466e0f7853dfcc6` deployed successfully in run `49499321518`; .22 stays the published rollback target.

`lnd.rbcepres.com` is mandatory before actual shop operations. Domain ownership is verified; Stable Pages is configured on legacy `main`/root. Generated commit `b7aef408cbc1e680aa85cef9e239a09225793a6b` adds only `CNAME` over the Stable v16.5.10 baseline, and Pages build `1467211246` succeeded. Owner-saved CNAME resolves publicly, but TLS hostname validation fails and HTTPS enforcement is off. Further domain changes are paused pending separate approval; PWA, storage isolation, offline, and Printer Bridge acceptance remain. See `CUSTOM_DOMAIN_MIGRATION.md`. Check for Updates and service-worker lifecycle improvements remain subsequent pipeline work.

Remaining effort (active AI-assisted time, excluding owner wait): consolidated physical acceptance of affected M1–M4 and Customers flows 1–2 h. Custom-domain work is paused until separately authorized; once resumed, allow 1–3 engineering hours for TLS/provisioning verification, HTTPS enforcement, origin checks and procedure, plus 1–2 physical hours for new-origin PWA/offline/Printer Bridge acceptance. DNS/certificate propagation can add up to 24 h non-active elapsed time. Estimates do not authorize further domain changes or Stable application promotion.

## .25 pre-production correction candidate — current local work

Address the owner-reported .24 duplicate-customer discovery and transaction Details affordance defects. Add live normalized-name match rows with contact/address, direct existing-customer selection/opening, explicit separate-customer confirmation and retained save-time validation. Add readable `Details ›` in Cards and List with the approved Transactions subtitle. Keep transaction layout, quick actions, permissions and actionable records unchanged.

The approved conditional reporting addition is implemented through the existing Dashboard/reportTotals filter and shared CSV exports: Today, Yesterday, This Week, Last Week, This Month, Last Month, This Year, Last Year, All Time, Single Date and inclusive Custom Range. Use Asia/Manila date-only boundaries and Monday–Sunday weeks. It must not change financial definitions or filter operational Transactions. Single-date input remains available.

Status: source changes are local and uncommitted at version .25; .24 is rollback. Initial exploratory tests revealed two fixable issues; code was adjusted, but repeat runs stalled at headless Chrome setup. Final automated acceptance is still a gate before requesting publication. This is scoped Gate 4 acceptance correction work, not Stable promotion. Stable stays v16.5.10.

### .25 acceptance outcome — 2026-12-16

The .25 candidate passed focused 6/6 and consolidated 111/111 Playwright checks; it is published at DEV source `2b4d244eda9079bf4ebc910f88bbb409a33f0f72`, Pages workflow `49691340726`. The owner confirms its focused physical acceptance passed. DEV .24 (`33930a0aba165d612305d83265b8627b55e29a46`) remains rollback. Stable .11 promotion is approved and prepared as fast-forward commit `8495c3e58cd8fe8e9dd8bbb6cf05bf9386c723bd`, parent `b7aef408cbc1e680aa85cef9e239a09225793a6b`, retaining `lnd.rbcepres.com`. The local bundle smoke passed SW control and offline reload. Publish remains held pending confirmation of a fresh current off-device backup under the documented procedure. After Stable deployment verification, proceed to approved v16.5.12 M1–M3; M4 requires separate owner approval of accounting/mode proposal first. No Printer Bridge changes.

## v16.5.12 DEV roadmap checkpoint — 2026-12-16

Stable v16.5.11 is the accepted software production baseline from `8495c3e58cd8fe8e9dd8bbb6cf05bf9386c723bd`; deployment `49705848140` and production browser/offline/storage-isolation checks passed. Production physical acceptance remains outstanding. DEV development starts from physical-accepted .25 `2b4d244eda9079bf4ebc910f88bbb409a33f0f72`; local work is .26 and unpublished.

- **M1 General usability (automated checks pass):** modal scroll lock/nested restore, current-page restore, Settings navigation position/icon contrast, and owner/admin customer delete/archive/restore are implemented and covered. Audit-only references permit permanent deletion with retained customer identification in audit history; business dependencies require archival.
- **M2 Settings search (targeted check complete):** permission/capability-aware search with direct navigation and focus. Include in consolidated suite.
- **M3 Inventory accuracy audit (automated checks pass for the defined 129-case scope):** plan validation, multi-consumable atomicity, shortage/retry, amendments, cancellation returns, package transfer/consumption, mode switching and offline persistence covered. Physical acceptance remains separate.
- **M4 Inventory role boundaries (automated checks pass):** owner/admin controls are enforced; attendant operation and visibility coverage passes.
- **M5 Inventory layout/stock list (automated checks pass):** compact status/search/category/sort controls, custom items, responsive layout and order stock-status indicator pass.
- **M6 Stock History (automated checks pass):** separate filtered movement view, owner/manager restriction and panel switching are covered by the final consolidated run.
- **M7 Packaged mode (approved; automated checks pass):** uses the shared engine, deterministic package selection, zero-net opening transfers, atomic consumption, and owner packaging reconciliation. See `DECISIONS.md` and `INVENTORY_WORKFLOW_PROPOSAL.md` for approved behavior.
- **Customer deletion (owner-approved and implemented):** audit-only references are preserved but do not block permanent deletion; historical business dependencies require archival.
- **M8 regression:** retained 111 tests plus 18 targeted tests pass 129/129 in one worker. Physical verification remains separate from automation; prepare a consolidated M1–M8 owner session before any DEV acceptance claim.

No .27 publication, Stable change, DNS change, Printer Bridge work, backend work or GuestPix access occurred. Existing owner-generated artifacts are preserved. Automated acceptance is complete for this candidate; next is candidate review and consolidated physical acceptance, followed by separate DEV publication approval.
# v16.5.12 approved development continuation — checkpoint 2026-12-16

The owner approved both pending gates and authorized M1–M8 DEV work. Stable v16.5.11 remains unchanged. The packaged accounting and customer lifecycle rules are recorded in DECISIONS.md.

- M1 General usability: .26 local code covers modal background lock/scroll restoration, permission-safe page restore, Settings search and navigation refinements. .27 implements customer delete/archive/restore; owner-authorized audit-only deletion and audit rendering tests now pass.
- M2 Settings search: local .26 implementation exists; retain as a regression requirement.
- M3 Inventory engine accuracy: local .26 validation rejects malformed plans and retains movement history. The Dot shortage/replenishment/retry and existing 111-test inventory safeguards passed in the first full run.
- M4 Roles and responsibilities: keep attendants out of replenishment, adjustment, packaging configuration/reconciliation and detailed history. Owner/admin operations must enforce role checks in handlers.
- M5 Inventory layout: retain pinned controls, status filters, search, sorting and compact list from .26; verify generated custom products and order stock-status presentation after implementation changes.
- M6 Stock History: separate from current-stock list, reuse existing movements, and verify tab switching. A focused browser test now passes after correcting the plural-selector handler defect.
- M7 Packaged mode: .27 local implementation adds mode selection, package selection policy, deterministic package selection, zero-net opening movements, package receipt/configuration and owner reconciliation. Preserve loose/unclassified quantities and verify all unit/mode transitions before accepting this milestone.
- M8 Verification: maintain one worker, port 4174, isolated synthetic data and all 111 prior regression tests. Current suite discovery sees 129 tests. The CDP-backed first full run passed 117/129; 12 failures remain classified for corrections or updated candidate-relative assertions.

Remaining approval gate: owner approval is still required before publishing any new DEV candidate. No Stable deployment is authorized by this roadmap update.

## LND Classic adoption, freeze, and LND Online sequencing — owner-directed

- Keep LND Classic under active development until the shop successfully adopts it as its primary operational system. Do not treat v16.5.14 or any other planned version as the final Classic release; issue additional Classic versions as real operational needs require.
- Prioritize shop readiness, reliability, usability, financial and inventory accuracy, local authentication, and complete backup and recovery.
- After successful adoption, continue actual shop use and feedback-driven refinement for an additional 1–2 weeks. Freeze the Classic feature set, business workflows, and UI/UX only after this learning period and owner approval of the final Classic baseline.
- Do not begin LND Online v17 implementation before the owner approves that baseline. Architecture planning and documentation may continue; do not provision online infrastructure or develop a parallel application before approval.
- At the Classic freeze, preserve a verified reference baseline documenting accepted features and workflows; UI/UX and role permissions; financial and inventory rules; printing behavior; data schema and migration requirements; automated regression evidence; and owner physical acceptance evidence.
- LND Online must preserve the accepted Classic experience while introducing the approved Supabase-based offline-first architecture and online capabilities. This is a future direction; it does not authorize infrastructure provisioning now.

## v16.5.12 M1–M8 automation checkpoint — 2026-12-16

The browser setup stall was environmental: sandboxed direct Chromium launch was unreliable; the isolated, task-owned Chrome CDP fixture worked. The first full run exposed test expectation/setup issues and one real New Order inventory-status update gap. That status now updates when the existing lexical cart renderer changes its consumables summary. The 13 previously failing scenarios passed focused checks; the final retained-plus-targeted suite passed **129/129** with one worker and synthetic data. Result JSON: `/private/tmp/lnd-full-129-final/playwright-results.json`.

This does not establish physical acceptance. Stable v16.5.11 production physical acceptance remains pending. Local .27 remains unpublished and DEV .25 is the latest owner-accepted physical candidate. Next: inspect candidate diff and consolidate M1–M8 physical acceptance; request DEV publication approval only after review. No Stable change is authorized.

## Inventory subsystem redesign — current execution checkpoint — 2026-12-16

The owner-approved replacement direction is Disabled, Basic, and Packaged only; Advanced/container workflows are retired from active operations. One shared fixed-point accounting engine serves both Basic and Packaged. Work is isolated from Stable and published DEV .27 at `/private/tmp/lnd-inventory-redesign`; current app/cache candidate is `.29`, unpublished. I1 audit is complete; I2 engine and tests are complete; I3 Basic product/list workflows are implemented; I4 Packaged configuration/presentation and I5 consumption, selection, reconciliation, returns, retry and mode integration are implemented and under consolidated verification; I6 migration/conversion is implemented and covered; I7 regression and I8 release handover remain open. Focused evidence is 27/27 engine and 67/67 affected browser cases. A complete consolidated regression against an immutable candidate commit is the next release-readiness task. Physical acceptance and DEV publication are not complete/authorized. Refer to `INVENTORY_ARCHITECTURE.md`, `DEVELOPMENT_STATUS.md`, and `ACCEPTANCE.md` for evidence and limits.

The Classic adoption and feedback-refinement plan remains in force. Do not start Online v17 or infrastructure work.

### Inventory redesign candidate .29 consolidated checkpoint

Candidate `d4c3079708b7a165266b7f69d87d9aa8e8dd8fc5`, v16.5.12-dev.2.2.29, passed **27/27 independent engine tests and 141/141 Playwright tests** with no skips/flakes. I1–I7 implementation/automated verification are complete for this candidate; I8 requires owner-reviewed physical acceptance and subsequent release preparation. No DEV deployment is authorized yet. Preserve .27 as the current published DEV reference and Stable v16.5.11 as production baseline. Do not begin v17 or infrastructure work.

## DEV .35 — inventory usability and stock exceptions (in progress) — 2026-12-18

Owner-reported .34 findings INV-10–INV-14 are being addressed in isolated branch `feature/inventory-exceptions-v16.5.12-dev.2.2.35`, based on published DEV .34 (`19b0753d7de02f908964e08ad51f8c60b857eea6`). Scope is inventory terminology/context menus, required-reason validation, explicit physical-stock shortage exceptions, owner exception review, and plain-language package-opening selection. Stable v16.5.11 is unchanged.

The former absolute shortage-blocking rule is superseded only when an attendant explicitly confirms that checked physical stock is sufficient. Recorded balances remain nonnegative; available recorded stock is consumed, the remainder is recorded as unaccounted consumption, and an owner-review exception is linked to the operation. Automatic deductions remain at Confirm Order when Operations Tracking is off and stage start when it is on. With automatic deduction disabled or Inventory Disabled, inventory does not block order processing. Payment, release and printing do not consume stock. Cancellation and retries remain atomic/idempotent.

Confirmed .34 reproduction: Basic inventory, Operations Tracking off, Ariel at zero and automatic deduction on allowed Confirm Order without a stock dialog; the load remained `pending`, no deduction/exception was written, and stock remained zero. The corrected flow now requires an explicit physical-stock confirmation and records an exception. One checkout package-selection continuation deadlock was found and corrected while adding an end-to-end test.

Verification so far: 40/40 independent inventory-engine tests pass. The six targeted exception/package workflows passed before the final backup-restore regression was added. The retained layout test's initial screens passed, and candidate screenshots were visually inspected. The consolidated Playwright run is not complete: Chrome fixture setup later failed to initialize app localStorage; a subsequent bounded installed-Chrome CDP startup exceeded 10 seconds with no stderr. System memory reported 38% free. Process inspection found a separate isolated Playwright Chrome whose working directory is another project; it was left untouched. This is an unresolved test infrastructure blocker, not a confirmed application failure. Do not publish .35 until the complete retained suite and required visual checks pass.

Next: resume from this branch after the independent browser workload permits the LND installed-Chrome fixture to start reliably; finish focused tests/screenshots (including package-selection and backup/restore), then run the immutable-candidate full regression. Published .34 remains the rollback target; no Stable promotion is authorized.

## DEV .35 status — inventory exceptions and usability

The scoped implementation is present in the isolated `.35` worktree based on published DEV `.34`. It covers INV-10–14, explicit physically confirmed stock exceptions, owner exception review, package-opening wording and idempotent exception records. The new shortage rule intentionally replaces absolute shortage blocking only when an attendant explicitly confirms physical stock; other atomicity and nonnegative balance protections remain.

Verification is incomplete: inventory engine tests pass **40/40**. Playwright fixture setup is currently blocked before test execution (sandbox port bind denial; elevated focused retry then Chrome CDP startup timeout with empty stderr). Do not publish until the targeted and retained consolidated browser suites pass. `.34` remains published DEV rollback; Stable `.11` is unchanged.

## .35 browser verification blocker update — 2026-12-18

Implementation checkpoint `79dc762` is local and explicitly unverified. The CDP fixture now uses a 45-second bounded startup, checks Chrome process health and the HTTP `/json/version` endpoint, captures stdout/stderr/profile/port diagnostics, and cleans up only its task-owned process/profile. A minimal standalone smoke still failed: installed Google Chrome remained alive for 45 seconds without `DevToolsActivePort` or output; Playwright-bundled Chromium also timed out after 20 seconds before its pipe transport became ready. Therefore no focused or consolidated browser regression was run and no DEV release is authorized by evidence yet.

## .35 verification progress — 2026-12-18

The local `.35` candidate now includes a tested restore reinitialization fix and clearer owner exception validation. The original `.34` INV-13 path is confirmed: the deduction routine returned `pending` when recorded stock was insufficient, while New Order ignored that result and continued committing the order. The strict deduction itself made no partial stock movement; the order proceeded with a pending marker and no explicit physical-stock confirmation/exception record. The owner’s tablet observation matches this control-flow defect.

Focused browser acceptance now passes **17/17** with one worker. Inventory screenshot specs use the target 1097×634 CSS viewport at DPR 1.75; required workflow screenshots were visually inspected. The complete retained regression and fresh engine suite remain required before DEV publication.


## Classic .12 promotion state (2026-12-19)

The owner accepted DEV .35 physical Sections A–D. Stable .12 is prepared from the exact accepted app source, with only production version/cache and DEV-to-Stable branding normalization. No .36 enhancements or Local Authentication are included. The next action is the required fresh off-device Stable backup confirmation, then publish and verify. Preserve Stable .11 as application rollback. Keep INT-01 open; keep other deferred physical acceptance and .36 UX requests separately tracked.


## Authentication activation deferral — 2026-12-25

Owner deferred activation, not implementation. Isolated candidate `v16.5.13-auth-deferred.1` retains the enhanced auth code behind immutable release config and uses existing Stable `.12` PIN/role controls while disabled. Final managed tests: disabled 42/42; enabled 47 Node + 208 browser; physical acceptance pending. Production remains NO-GO. The former modal hold ended when this baseline was automated-verified; reconcile `feature/ux-modal-01` with the auth-deferred checkpoint before G01. See `AUTH_ACTIVATION_DEFERRED_HANDOVER.md`.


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
