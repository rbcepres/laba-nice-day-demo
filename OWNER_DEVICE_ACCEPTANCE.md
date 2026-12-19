# LND Physical Acceptance Checklist

## DEV .34 — focused inventory retest after publication

Use the existing installed DEV PWA on the Infinix tablet, landscape CSS viewport 1097×634, DPR 1.75. Confirm the app identifies as `v16.5.12-dev.2.2.34`. Use synthetic/test inventory only; do not reset or replace real records. Report only failures or additional comments; unmentioned items count as passed.

1. Upgrade in place from .33 and open Settings → Inventory while remaining in the existing signed-in session. Confirm Inventory settings and controls render and remain usable; products, quantities, settings, orders and history remain present after reload. Do not uninstall or clear site data.
2. In Packaged → By Packaging, inspect products with multiple package sizes, a preferred definition, zero unopened count with opened stock, and a loose-only product. Confirm one row per package definition, correct unopened/opened/derived totals, compact Default indicator, no duplicated product totals, and aligned headings.
3. Switch to By Product. Compare each consolidated total with the sum of its package rows; expand/collapse a product and verify package details and preference markers. Confirm view choice survives reload and is scoped to the signed-in profile.
4. Verify opened-stock FIFO: consume existing opened stock before reserve, oldest opening first across package sizes and repeated openings. For any new package opening, confirm the chosen package is communicated and can be changed before commit. Confirm opening is zero-net and consumption is separate in Stock History.
5. Exercise the owner’s Remember Preferred, Always Confirm and Fully Automatic settings with synthetic orders. Check initial preference selection and default-on remember option, reuse of an available preferred package, fallback when unavailable/insufficient without overwriting preference, deterministic alternative selection, and cancellation with no stock/order/stage/preference change.
6. As attendant, verify stock awareness shows total stock and preferred packaging availability separately from actual product shortage. Confirm attendant cannot replenish, adjust, reconcile, configure packaging or inspect detailed history. As owner/admin, reconcile packaging with a reason and verify before/after attribution, actor/time, unchanged product total and preserved consumption history.
7. Verify stock adjustment/replenishment remain separate from zero-net reconciliation; reject negative or fractional unopened counts. Confirm package definitions with remaining stock cannot be archived and invalid preferred references are handled safely.
8. Switch among Packaged, Basic and Disabled using synthetic data. Confirm quantities/history are conserved, Disabled performs no retroactive deduction, Basic consolidates stock, and re-entering Packaged requires a fresh physical packaging reconciliation. No Advanced/container controls should appear.
9. Repeat one order/consumption cycle offline, reload, reconnect and retry. Confirm the stock movement, FIFO/package counts, order/stage marker and selected view persist without partial or duplicate changes.

Browser tests and screenshots are not physical acceptance. Outstanding non-inventory physical checks deferred from .27 and prior .33 checks remain separate/open unless previously owner-confirmed.

## DEV .33 focused INV-01 / REG-01 retest — pending

Use the existing installed DEV PWA on the Infinix tablet, connected to Wi-Fi. Confirm `v16.5.12-dev.2.2.33`. Do not uninstall, clear browser/site storage, reset inventory, or use actual business records. Report only failures or additional comments; unmentioned checks count as passed.

1. While signed in as System Administrator with the existing saved records/settings, open Settings → General, then Inventory. Confirm Inventory settings content appears and the mode, deduction/package policy, and inventory maintenance controls are visible and usable. Navigate away and back, then reload and repeat. Existing data must remain unchanged.
2. On General, toggle **Show demo labels** OFF and then ON. OFF should suppress the generated DEMO badge/wording controlled by that preference; ON should restore it. The DEV badge should remain in both states. The signed-in account name (including “Demo Sys Admin User” if that is the saved name) must remain visible as account data. Do not treat this persisted name as the generated DEMO badge.
3. If a non-destructive inventory integrity diagnostic appears, photograph or transcribe its text and stop before any reset or repair action. Do not alter records.

Automated/browser checks passed; they do not replace this tablet retest. All other .32 physical inventory checks remain deferred, not passed. Non-inventory physical acceptance deferred from .27 remains open.

Scope: LND Classic only. Fold 7 H8 belongs to the separate Hybrid Lab project and is not acceptance evidence for this checklist's Printer Bridge or Web Bluetooth workflows.

## DEV .32 branding check — after authorized DEV publication

No data reset or reinstall is needed. Use the existing installed DEV PWA and retain its data:

1. Connect the tablet to Wi-Fi and launch the existing DEV app. Confirm the page identifies the DEV environment with a small orange `DEV` header badge.
2. If Chrome offers **Review app update** from the app's three-dot menu, review and accept the new launcher name/icon. Otherwise close the app and allow Chrome to refresh its manifest metadata through its normal update cycle.
3. Reopen the existing launcher icon. Confirm its label is `LND DEV` or `Laba Nice Day DEV` and its orange LND icon visibly includes a `DEV` badge. Confirm the app still launches standalone.
4. Confirm existing local records and settings remain available. Do not uninstall the PWA, clear Chrome/site data, or reset the application to refresh branding.

Chrome may apply the service-worker/app-shell update before presenting the security-sensitive launcher name/icon update. A missing immediate launcher change is not an application-data failure; report the Chrome version and whether **Review app update** is present. Browser/OEM launchers may shorten the displayed label.

The .32 defect was reproduced with synthetic persisted `.31 → .32` state; `.32 → .33` Basic and Packaged settings were verified at 1097×634 CSS and DPR 1.75. Headless Chrome did not emulate standalone PWA mode; the installed tablet remains the required confirmation.

## .30 inventory acceptance — owner confirmed PASS — 2026-12-17

Owner confirms all 15 consolidated inventory acceptance items on DEV v16.5.12-dev.2.2.30 passed without exception. Inventory redesign milestone I8 is closed; .30 is the owner-accepted inventory baseline. Non-inventory physical acceptance deferred from .27 remains open. Stable v16.5.11 is unchanged.

## .31 inventory maintenance — post-publication review

The following are new controls; they were validated with synthetic Playwright data and have not yet been reported as physical checks. Do not test with actual business inventory. If reviewing on the tablet, first use a fresh synthetic test setup and verify a downloaded full backup is saved off-device:

1. As Owner, open Settings → Inventory. Confirm both reset actions are visible. Sign in as Attendant and confirm neither control nor Inventory settings are available.
2. For **Reset Stock Quantities**, enter the reason, download the JSON backup, verify it is accessible off-device, acknowledge that step, enter the exact confirmation phrase, and confirm. Verify product/package setup remains while balances become zero and history/audit records the reset.
3. For **Reset Inventory Configuration**, use only synthetic products. Confirm the same backup and phrase safeguards; verify products/package definitions are archived rather than erased, prior history and business records remain, defaults referring to archived products are cleared, and automatic deduction stays paused until an active consumable product is selected in Settings → Services and re-enabled.
4. Cancel either confirmation once and verify no state changes. Do not initiate configuration reset while any active order depends on inventory products.

Report exceptions only; unmentioned checks count as passed under the owner’s reporting rule. These checks do not reopen I8 or alter the .30 physical acceptance record.

## Historical DEV .30 inventory layout retest — physical acceptance pending at checkpoint — 2026-12-17

Published DEV .29 item #1 failed on the tablet. DEV .30 is the authorized layout-correction candidate; verify its live version before testing. Preserve .29 as rollback. Device target: Infinix XPAD 30, landscape 1097×634 CSS pixels, DPR 1.75. Use a fresh JSON backup first and synthetic inventory only. Avoid replenishment, consumption, reconciliation, adjustment, mode conversion, or deleting products during layout-only checks; restore the original mode/presentation preference afterward if changed.

1. **Basic layout.** Open Inventory in Basic mode. Confirm the heading is left aligned and + Stock Item right aligned; status filters, search/category/sort/presentation controls use the full workspace beside the navigation rail. Confirm no duplicate bottom category bar, no centered narrow panel, no clipped text, and product/quantity/status/action alignment. Open Add Stock Item and cancel; confirm labels and fields are styled and fit. Open a product overflow menu and close it without choosing a stock action.
2. **Packaged Collapsed.** In the authorized synthetic test inventory, inspect the product table columns Product, Packaging (Unopened), Opened, Total Stock and actions. Confirm compact rows, small expanders, pill-sized status indicators, correct title-case categories, no overlap, and no package breakdown in the collapsed presentation.
3. **Packaged Expanded.** Expand one product with multiple package definitions. Confirm breakdown appears directly beneath its own row with package size, unopened count and equivalent quantity aligned; shared opened stock appears once at product level.
4. **Packaged Compact breakdown.** Confirm unopened package counts and opened quantity are concise in the product row, totals remain readable, and the per-user presentation control stays on Inventory.
5. **Stock History.** Open Stock History. Confirm it replaces the stock list (not below it), has its own scroll area and filters, and does not change balances. Confirm package-opening, reconciliation and consumption movements remain distinguishable where present.
6. **Scroll containment and viewport adaptation.** On the tablet, scroll the product/history list. Heading, toolbar, tabs and table headings must stay stationary; only the list content moves. Repeat at reduced landscape height (about 1097×450), then phone portrait. Check no page-level horizontal overflow, clipped headings, misaligned columns, duplicate summaries, oversized controls, or inaccessible actions.
7. **Data safety.** Reload and reopen the installed PWA. Confirm current products, quantities, package breakdowns, history and presentation preference remain unchanged. Do not infer inventory-engine or non-inventory physical acceptance from these layout checks.

Report only exceptions/additional comments; unmentioned items count as passed per the owner’s reporting rule. For a defect, include DEV version, mode/presentation, viewport and orientation, expected vs actual, and a screenshot/short recording. Browser screenshots are visual evidence but do not constitute physical acceptance.

## Candidate status

- Owner later confirmed all 15 .30 inventory acceptance items passed without exceptions, closing I8 and making .30 the accepted inventory baseline. Non-inventory physical acceptance from .27 remains deferred.
- Current reset-flow follow-up candidate: v16.5.12-dev.2.2.32; automated checks passed, physical review has not been claimed. Use the new owner-only maintenance steps above only with synthetic stock and an off-device backup.
- DEV .31 is published at https://rbcepres.github.io/laba-nice-day-demo-dev/; live version and worker cache match. .30 remains the rollback release. Optional physical review of the new reset controls is separate from the completed .30 I8 acceptance.

- Published DEV: v16.5.12-dev.2.2.30, Pages source/release commit `802901037f3ba5e8349ca47fdf307b2bbd792c31`; the legacy Pages build is `built`. Live app and service-worker cache match .30.
- Immediate DEV rollback target: published .29 application commit `d4c3079708b7a165266b7f69d87d9aa8e8dd8fc5`.
- Accepted production baseline: Stable v16.5.11 at `https://lnd.rbcepres.com/`; custom-domain configuration is recorded in `CUSTOM_DOMAIN_MIGRATION.md`.
- DEV: https://rbcepres.github.io/laba-nice-day-demo-dev/
- Device: Infinix XPAD 30. Previously measured landscape CSS viewport 1097×634, DPR 1.75.

## Focused .24 physical retest — only the eight changed behaviors

Owner reports .23 physical acceptance complete except the eight findings corrected in .24. Preserve all other .23 passes. Use the dedicated DEV profile and synthetic records; do not enter actual Stable data. Tablet target is 1097×634 CSS pixels. For the printed-receipt check, use the existing shop printer and a synthetic DEV order; do not take or record a real payment. Do not scan the merchant QR to send money.

Prerequisites: confirm DEV v16.5.10-dev.2.2.24; sign in once as Owner and once as Attendant; have the approved merchant QR image available; have the printer ready for item 6. Record Pass/Fail/Not tested per item. For a failure, include screen, expected/actual result, launch mode, viewport/orientation, and a screenshot or short recording. Avoid capturing PINs or QR contents in failure evidence.

1. **Compact consumables summary.** On New Order, inspect an unmodified standard load and then a customized individual load. Expected: detergent uses 🧴 and fabcon 🌸, each shows the short product name on its own readable line; all-load and individual-load summaries are compact. Inventory product names and selections remain full names.
2. **Cash Received default.** In owner Settings → Payments, select Zero, reload New Order, and check the initial cash field is 0 and no payment is recorded before confirmation. Select Exact amount due and confirm the field prefills the current amount due; edit tender to an excess amount and verify change. Payment appears only after the existing confirmation. Confirm the setting persists.
3. **Pinch-to-zoom.** On normal New Order and Transactions screens, try a two-finger pinch while scrolling/tapping; page zoom should be suppressed where Chrome permits. Open a GCash proof image and merchant QR image, then pinch each; the image should zoom. Confirm normal one-finger scrolling and keyboard use still work. Android/Chrome accessibility gestures may impose exceptions.
4. **Merchant GCash QR.** As Owner, open Settings → Payments: upload, preview, replace, then remove a test image; configure the approved merchant QR again. Go offline and show it from a GCash payment flow. Sign in as Attendant and confirm the QR can be displayed but Settings cannot upload, replace, or remove it. Do not initiate a transfer. Merchant QR is device-local IndexedDB data and is not included in JSON backup.
5. **Duplicate customer names.** In Customers, enter a name matching an existing record after case/space normalization. Expected: matching contact and address appear; selecting the match opens that existing record. Repeat in New Order and select the existing customer. Then confirm the explicit separate-customer action and verify a distinct record is created without merging or changing the original.
6. **Receipt amount formatting — one actual print required.** Create one synthetic DEV Cash order whose receipt includes Cash Received and Change (for example, a PHP 300 order with PHP 500 tender). Inspect preview, then print that receipt once. Expected: monetary amounts remain on one line and labels/status wrap separately; printed values show due/applied amount, cash received, and change correctly. The receipt preview alone does not pass this check.
7. **Transaction details cue.** In Transactions, inspect populated Cards and List views. Expected: the subtle details affordance is visible, tapping the row/order opens transaction details, and primary/overflow actions continue to work.
8. **Basic inventory stock list.** At tablet landscape, inspect product name, available quantity/unit, stock status, and actions. Filter All, Detergent, Fabcon, and a configured custom category; confirm rows update without changing stock. Confirm the list stays aligned at 1097×634 and remains usable on the owner's phone.

This is a focused retest; do not repeat previously accepted phone navigation, Settings rail, Cards/List preference persistence, payment workflows, offline printing, or Printer Bridge tests unless one of these changes exposes a regression.

## Owner-reported .19 acceptance results and Gate 4 disposition — 2026-12-15

- Tablet-only acceptance: **12/12 PASS**. The owner supplied the aggregate count, not a per-test result mapping; accept the aggregate and do not repeat these tablet-only checks unless a later defect is reported.
- Printer Bridge READY, physical receipt, released receipt reprint, individual and multiple labels, offline printing, disconnect/reconnect recovery, and tablet reboot/background reliability: **PASS**.
- Transport diagnostics: **PASS** — negotiated MTU **240**, acknowledged job chunk **237 bytes**, and successful write callbacks.
- Cash drawer activation on Cash and no drawer activation on GCash-only: **owner-approved exceptions**, deferred and **not tested / not PASS**. The attendant has physical drawer keys. Any remediation based on those tests is likewise deferred.

Gate 4 is **CLOSED with the two explicit exceptions above**. Do not repeat the accepted checks or run drawer tests unless separately requested.

Use the dedicated DEV browser profile and synthetic orders only. Preserve existing local records. Do not clear browser data, reinstall, change Stable settings, or edit actual business records. A temporary DEV-only setting for the synthetic mixed-payment test may be enabled and must be restored afterward. Record Pass / Fail / Not tested. For a failure include version, step, expected and actual result, launch mode, viewport/DPR/orientation, and a screenshot or short recording. Do not repeat previously confirmed phone navigation, navigation emoji/order, Settings category rail, transaction detail access, Cards/List preference persistence, and accepted payment workflows unless the .19 changes expose a regression.

## A. Tests that do not require printer hardware

### PWA launch and responsive layout — Infinix tablet

1. Open the existing LND installed-app icon. Use **Settings → General → Tablet viewport diagnostic · read-only**. Record PWA standalone mode and the launch icon used. Expected installed-icon mode: Yes, without Chrome tabs/address bar.
2. Open the DEV URL directly in Chrome. Expected: standalone No and browser chrome visible. Confirm the app remains usable in this mode. Do not reset storage if launch mode differs.
3. In landscape, record the CSS viewport. At width about 1097 and heights available from 450–634, verify every navigation destination remains reachable, New Order retains the three-panel layout where space permits, and Confirm Order remains accessible in Payment. Natural page scrolling is acceptable; clipped tabs, overlap, or inaccessible checkout are failures.
4. Open synthetic Receipt Preview and a load-label preview. At 1097×634 verify the two columns; allow Chrome bars to reduce height and confirm the preview scrolls independently while Print/Close/Skip stay visible. In portrait/narrow view, verify the single-column fallback. Do not send a print job for this layout check.
5. If the existing installed icon opens a Chrome tab or is missing, report the launch path and diagnostic result. Do not uninstall, clear data, reset records, or reinstall as the initial recovery.

### Transactions, Prewash and mixed-payment receipt — synthetic data

1. In Transactions → Cards, confirm individual cards have bounded widths, multiple cards share a row when possible, and Unpaid/Paid sections stay separate. Switch to List and confirm aligned, non-overlapping columns with primary actions accessible and no horizontal page scrolling. Verify payment labels remain accurate. The view preference should survive reload.
2. In New Order, apply Prewash to two loads. Confirm configured price per load (default PHP 100), quantities/load association, immediate total update and receipt-preview itemization. Do not alter configured prices.
3. Use a synthetic order totaling PHP 500 with Allow Partial Payments enabled in the dedicated DEV test configuration. Record Cash tender PHP 200, then GCash PHP 150, then Cash tender PHP 200 against the remaining PHP 150. Expected receipt breakdown: Cash applied PHP 200 + PHP 150; GCash PHP 150; total recorded / AMOUNT PAID PHP 500; cash received PHP 200 + PHP 200; change PHP 0 + PHP 50; outstanding balance PHP 0. GCash verification remains governed by its existing status. Do not infer that a receipt preview proves payment verification.
4. If the available synthetic catalog cannot produce PHP 500, use any total **T** divisible by 10 and scale the sequence to Cash tender 40% of T, GCash 30% of T, then Cash tender 40% of T against the remaining 30%. Expected recorded payments = T, cash applied = 70% T, GCash = 30% T, cash received = 80% T, change = 10% T, balance = 0. Restore any temporary test-only setting afterward.
5. Confirm mixed receipt fields come from the stored payment entries: method/applied amounts, tender, change, aggregate recorded payments and current balance. Do not edit saved historical payment records.

### Amend Order, keyboard and offline operations

1. Where operational tracking is enabled, use a synthetic order with remaining stages. Confirm Amend Order offers only eligible remaining stages, cancellation leaves the order unchanged, and an authorized approval/reason changes only the selected stage with an audit entry. Payment and total remain unchanged.
2. Briefly confirm a focused field remains reachable and checkout recovers after dismissing the native keyboard. The owner classifies the keyboard size/mode limitation as device-level; no custom keypad is included.
3. With DEV already cached, enable Airplane mode. Create a synthetic order, record a payment, update status if enabled, and view local customer/transaction/report data. Reload offline, then reconnect. Confirm records persist without loss or duplication. First-time offline installation is not required.

## B. Tests requiring the shop printer and cash drawer

Use Printer Bridge v0.3.2.3 and synthetic transactions. Successful status or command transmission is not proof of physical output or drawer movement.

Already accepted for .19: READY, receipt/reprint, individual and multiple labels, offline printing, disconnect/reconnect, and reboot/background reliability. Do not repeat these accepted tests.

### Owner-approved exception — physical cash drawer tests deferred

These tests were not performed. The owner accepts deferring both and any resulting remediation; the attendant has physical drawer keys. This is an exception, not a pass. Do not perform unless the owner reopens the test.

### Completed transport diagnostic evidence — retained procedure

These checks only read existing diagnostics. Do not reinstall, rebuild, change settings, clear logs, or modify either app.

1. While the printer is idle, open **LND Printer Bridge v0.3.2.3** on the tablet and scroll its **Diagnostic Log**. Find the current connection's `EEE1 properties=0x... writable=true`, `requestMtu(247) -> ...`, and `MTU negotiated: N bytes; acknowledged job chunk=C bytes` entries. Record the actual values; do not assume the requested MTU 247 was accepted. If the log has rolled over or has no current connection entry, use **Reconnect Saved Printer** only while the printer is idle, then reread the log.
2. Use a recently completed synthetic receipt/label job if its log is still available. Otherwise, when safe to print one small synthetic diagnostic, use the existing LND **Settings → Printing → Raster Transmission Benchmark → Tiny 32×32** control. This sends a small real printer job but creates no order/payment. Do not run it during counter activity.
3. In the Bridge Diagnostic Log, record the corresponding `JOB START: B bytes in K chunks of C (MTU N)` and `JOB TIMING: OK ... chunkBytes=C mtu=N chunks=K ...` lines. Confirm the reported chunks and bytes are consistent. For successful acknowledged writes, the job log should show `WRITE callback: status=0 SUCCESS` repeatedly; do not infer acknowledged mode from successful paper output alone.
4. Decode the reported EEE1 properties if needed: `PROPERTY_WRITE` is bit `0x08`; `PROPERTY_WRITE_NO_RESPONSE` is bit `0x04`. v0.3.2.3 selects `WRITE_TYPE_DEFAULT` when the `0x08` acknowledged-write bit is present; successful per-chunk callbacks corroborate it. Record both bits if both are present. A characteristic with only `0x04` does not provide acknowledged write callbacks.
5. Optional read-only cross-check: while the Bridge is running, open `http://127.0.0.1:8765/status` on the same tablet. Record `state`, `ready`, `lastLog`, and `lastJobTiming`; redact `savedAddress`. This GET does not change Bridge state. Do not call `/connect`, `/raw`, `/drawer`, or POST endpoints for diagnostics.
6. LND's **Bridge timing** value reflects the Bridge `lastJobTiming`. The nearby LND benchmark's displayed `20-byte chunks` is an LND-side estimate, not the actual Bridge chunk size; use Bridge `JOB START` / `JOB TIMING` as the source of actual chunk size.

Owner-recorded result: negotiated MTU 240, effective acknowledged job chunk 237 bytes, successful write callbacks. This satisfies transport acceptance. The procedure above is retained to document where the values came from; no repeat is required.

## Results

```text
DEV version / Pages commit:
Device / Android:
Launch method / standalone:
Viewport / DPR / orientation:
A Tablet-only checks: 12/12 PASS (aggregate; no per-test mapping reported)
B Bridge READY / receipt / reprint / labels / offline print / reconnect / reboot: PASS
B Cash drawer on Cash: OWNER-APPROVED EXCEPTION — deferred, not tested/pass (attendant has physical keys)
B No drawer on GCash: OWNER-APPROVED EXCEPTION — deferred, not tested/pass (attendant has physical keys)
B MTU / chunk / acknowledged-write diagnostics: PASS — MTU 240; chunk 237 bytes; successful callbacks
Failures and evidence:
```


## C. Stable production smoke check — owner-confirmed PASS; Gate 6 closed

Owner confirms all four checks below PASS. No drawer test or deferred feature test was performed or is implied. Avoid creating or changing real transactions.

1. Launch and version confirmation: PASS — existing installed LND opens and shows v16.5.10. No uninstall, data clear or reinstall was required.
2. Existing records, payments, settings and reports: PASS — owner confirmed they remain accessible.
3. Offline reload with records intact: PASS.
4. Reconnect without lost or duplicated records: PASS. No customer data or screenshots were required.

Gate 6 is CLOSED based on the owner’s physical-device and existing-record smoke confirmation. The separate headless check remains supplementary evidence.


## D. Consolidated M1–M4 plus Customers acceptance — after .23 publication

After publication, confirm app version `v16.5.10-dev.2.2.23` and service-worker cache `lnd-demo-dev-v16.5.10-dev.2.2.23`. Use the dedicated DEV profile on the Infinix XPAD 30. Do not clear data, reinstall, change Android scaling, modify Stable, or use real customer, transaction, or inventory data. Use synthetic records only. If the DEV profile contains real business data, do not perform state-changing checks and report the blocker.

Previously accepted .19 device checks and Gate 4 results above remain valid. Do not repeat printer, receipt, label, offline print, disconnect/reconnect, reboot, transport, drawer, navigation emoji, phone-navigation, payment, or Cards/List checks unless a .21 regression is observed. Drawer tests remain owner-approved exceptions, not passes.

### Tablet checks — no printer hardware required

1. **Launch and layout:** At landscape CSS viewport about 1097×634 (DPR previously 1.75), verify navigation, New Order and payment controls are usable. Also open DEV directly in Chrome and check the reduced-height landscape layout. Do not change display scaling or reinstall the PWA.
2. **M1 panels:** In a synthetic New Order, expand/collapse Standard and customized consumables. Check service selection stays at the top, Customer & Service content remains in place, and touch targets/readability remain comfortable. Scroll Items & Charges and verify customer and payment panels stay positioned; payment and Confirm Order remain stationary. In Settings, scroll content and confirm the category rail stays stationary.
3. **M2 counter use:** Search a synthetic customer using partial name, phone and address. Confirm immediate filtering. Use `Unpaid / PHP 0` and verify the order has no payment entry.
4. **M3 receipt preview:** Preview synthetic Cash-only, GCash-only and mixed Cash+GCash transactions, including a prior payment where available. Confirm applied amounts, cash received, change, previous/current payments and balance; irrelevant fields are hidden and receipt totals remain accurate. This is preview-only; no printer test is requested.
5. **M4 Basic stock:** Verify quantities, low-stock cues, estimated loads, configured standard consumables and product variants. Receive synthetic stock and make a reasoned adjustment; verify displayed quantities and movement history.
6. **M4 mode preservation:** Record current Inventory mode and auto-deduction setting. With synthetic inventory only, switch Basic → Advanced → Disabled → restore original mode. Verify Advanced packages/containers/rules and movement history are retained; Disabled hides Inventory navigation and exposes read-only history; re-enabled mode restores the same records. Restore original mode and auto setting.
7. **M4 confirmation trigger:** With Operations Tracking disabled and automatic deduction enabled, create a synthetic Basic Order Management order. Confirm stock is deducted once on successful order confirmation. Payment collection, release and receipt reprint must not create another movement.
8. **M4 stage/manual triggers:** With Operations Tracking enabled and machine assignment disabled, start a synthetic consumption stage without assigning a machine. Confirm one deduction. With automatic deduction disabled, confirm stock is unchanged and manual movements remain available.
9. **M4 shortage and amendments:** With tracking enabled, try starting a synthetic multi-item load with detergent short. Expected: no item is deducted, the load does not enter Washing or complete, and cancellation remains available. Cancel with authorized reason, replenish synthetic stock, then retry using a replacement test order; verify one complete deduction and no repeats after reload. Amend another test order before deduction (no movement) and after deduction (only increased usage is deducted; consumed stock is not silently returned). On another synthetic cancellation, confirm “used” is the default; verify an authorized “unused” return with reason creates one compensating movement and cannot be repeated.
10. **Offline and establishment:** After DEV is cached, use Airplane mode to create a synthetic order and perform an applicable inventory action; reload offline, then reconnect and confirm no loss or duplicate. Confirm establishment controls are hidden when disabled and synthetic historical associations remain when toggled on/off. Restore the original setting.
11. **Customers tab additions:** At 1097×634, open Customers, search a synthetic record, add one synthetic customer, and confirm it appears in the table and New Order suggestions. When establishment support is enabled, confirm Customer Type is available; when disabled, confirm it is hidden and a new record is Regular. Confirm formatted duplicate contact is rejected without changing the original record. At 390×844, verify the search and Add Customer button remain usable without document-level horizontal overflow. Automated coverage already verifies field validation, duplicate behavior, persistence, permissions/gating, and selection; keep the physical check to one create/search/layout pass.

### Results

```text
DEV app/cache version / Pages commit / deployment run: v16.5.10-dev.2.2.23 / d470fd7bd550ef93b08d72c15466e0f7853dfcc6 / 49499321518 (success)
Device / Android / launch mode:
Landscape CSS viewport / DPR / orientation; reduced-height Chrome:
M1 panels / payment / Settings rail:
M2 customer search / Unpaid quick selection:
M3 Cash / GCash / mixed receipt preview:
M4 Basic stock / mode preservation:
M4 confirmation / stage / manual-only triggers:
M4 shortage / amendment / cancellation:
Offline persistence / reconnect:
Establishment setting:
Original mode and auto-deduction setting restored: Yes/No
Failures, expected vs actual, and evidence path:
```

## Consolidated .24/.25 focused physical retest — DEV .25

Owner confirms all DEV .25 physical acceptance checks passed. This closes the focused .24/.25 retest on DEV; no item-level notes were provided. It does not establish production-origin physical acceptance. The checklist below is retained as the test record. Do not repeat the previously accepted .19/.23 unrelated workflows (printing, offline printing/recovery, reboot, transport, drawer exceptions, payment workflows, navigation, or inventory operations).

1. **Standard consumables summary:** In New Order, check the unmodified All Loads and an individual-load summary. Expect concise detergent/fabcon icons and short names (for example Ariel/Downy), while inventory/product names remain unchanged. Confirm customized quantities remain identifiable.
2. **Cash received default:** In Settings, verify the configured default (Zero or Exact Amount Due). In a synthetic order, Zero does not record a payment; Exact Amount Due prefills only. Edit tender, confirm excess cash change and partial-payment behavior remain unchanged. No payment is recorded before the existing confirmation action.
3. **Pinch zoom:** On ordinary app screens, test accidental pinch while retaining normal scroll and keyboard use. Open a GCash proof or QR image and verify it can still be zoomed. Note any browser-imposed gesture limitation.
4. **Merchant GCash QR:** As owner, open Settings and upload, preview, replace and remove a synthetic QR image; verify it remains available offline. As an attendant, confirm the QR can be displayed during GCash payment but cannot be changed. Do not use a real customer proof image; remember merchant QR is not in the JSON backup.
5. **Duplicate customers:** In Customers → Add Customer, type an existing name gradually; verify live matches show enough contact/address to distinguish records and open/select directly. In New Order, repeat and select the match without leaving the order. Confirm save-time safeguard remains and a distinct same-name person can be added only after explicit confirmation; records must not merge silently.
6. **Receipt payment layout and print:** Preview and print one synthetic receipt with cramped/long payment labels and large amounts. Confirm currency values stay on one line where paper width permits, labels/status can wrap independently, and the preview matches the printed receipt. Check Cash Received alongside applied payment, change, and balance; values and financial semantics must agree.
7. **Transaction details:** In Cards and List, confirm the subtitle “Tap any transaction to view details and more actions.” and visible `Details ›` affordance. Tap a card/row to open details; confirm eligible quick actions remain directly usable without being triggered by the details tap.
8. **Basic inventory list:** In Basic mode, filter All, Detergent, Fabcon and applicable custom categories. Confirm the compact list shows product, quantity/unit, stock status and actions at tablet width, and remains usable on phone. Do not change real stock.
9. **Reporting date ranges and exports (.25):** On Owner Dashboard, check Today, Yesterday, This Week, Last Week, This Month, Last Month, This Year, Last Year, All Time, Single Date and Custom Range. Confirm immediate presets, local dates, Monday–Sunday weeks, inclusive custom dates and validation of reversed ranges. Compare Dashboard totals with downloaded Sales and Collections CSV boundaries using synthetic/test records if available. Confirm sales use order date, collections use payment date, undated payments appear only in All Time, and report filters do not hide older actionable transactions.

Owner result: **all DEV .25 physical acceptance tests PASS** (aggregate confirmation, 2026-12-16). No failures were reported. Do not infer production-origin physical acceptance from this result.

## v16.5.12-dev.2.2.27 — consolidated physical retest (not yet publishable)

Candidate .27 is local and unpublished. Run this once on the Infinix tablet after automated acceptance, DEV publication approval and deployment. Use synthetic records only; keep Stable and the production PWA untouched. Target landscape CSS viewport is 1097×634. Include a short 390×844 phone check for adaptive customer/settings/inventory layouts. Previously accepted .25 physical workflows and .19 printer behavior do not need repetition unless a step below exposes a regression. Stable v16.5.11 production physical acceptance is a separate pending gate.

1. **Modal and page recovery:** Open a long Transaction Details modal, scroll the modal, and try to scroll the background; only the modal should move. Close and confirm the page returns to the same scroll position. Repeat once with a nested modal and once with the keyboard open. Refresh on Customers, Inventory and Settings; each permitted page should return, and unavailable pages should fall back safely.
2. **Customer roles, deletion and history:** As attendant, create and edit a synthetic customer; confirm no archive/delete/restore controls. As owner, archive one customer linked to a synthetic canceled transaction/payment and confirm the transaction remains intact and the customer disappears from normal selection. Use Archived filter to restore it; if a same-name/contact customer exists, confirm restoration keeps separate records. Permanently delete an unused synthetic customer with no transaction (including canceled), payment, balance or linked business dependency, even if it has audit-only entries. Verify the audit log still renders the deletion event with customer identification, actor, timestamp and reason after the customer row is gone. Also verify a previously edited unused duplicate remains deletable and historical-dependent customers are archived instead.
3. **Settings search and navigation:** Search for an existing setting and open the result; confirm the setting is brought into view and the category rail remains fixed while content scrolls. Confirm Settings is positioned between Dashboard and Audit Log and selected icons remain legible.
4. **Inventory roles and shortage safety:** As attendant, confirm stock receive, adjustment, packaging configuration/reconciliation and detailed history are unavailable. As owner, use a synthetic two-item load with one item short; confirm neither item changes and the load does not complete. Replenish and retry once; confirm all deductions and movements occur exactly once.
5. **Packaged automatic opening:** Confirm policy defaults to automatic. With synthetic 500 mL and 1 L packages, verify opened stock is used first, the smallest sufficient package is chosen, and the selected package count decreases only when consumption succeeds. Confirm Stock History shows a zero-net package-opening transfer separately from consumption. Repeat on a multi-package requirement and reload; totals and movements must remain stable.
6. **Packaged attendant choice and failure:** As owner, switch the policy to attendant selection. Start a synthetic consumption event needing unopened stock; choose the actual package(s) once in the single prompt. Cancel a separate prompt and confirm no stock transfer or consumption. Turn off automatic deductions and confirm no package prompt/deduction occurs.
7. **Packaging reconciliation and modes:** Reproduce the approved example: after 30 mL consumption, system distribution is 500 mL package opened with 470 mL remaining and one 1 L package unopened; physically assume the 1 L bottle was opened instead. Owner reconciliation should set 500 mL unopened and 1 L opened with 970 mL, preserving the same total and consumption history. Reject fractional unopened counts, negative quantities and any non-zero-total change. Switch Packaged → Basic → Advanced → Disabled → Packaged; verify totals, definitions and history persist. Use Stock Adjustment only for a genuine total discrepancy.
8. **Stock History and offline recovery:** Open Stock History and verify it replaces the stock panel, shows movement before/after values, actor, reason and related order where present; return to current stock. After the app is cached, create one synthetic offline order and inventory event, reload offline, reconnect and confirm no lost or duplicate transaction/movement.
9. **Phone adaptation:** On 390×844, verify Customers, Settings search, inventory list/history, dialogs and primary controls remain readable, operable and free of page-level horizontal overflow.

```text
DEV .27 application/cache version / commit / Pages deployment:
Device / Android / launch mode / viewport / DPR:
1–3 UI and customer role/history result:
4–7 stock safety, package policy and reconciliation result:
8 offline recovery result:
9 phone adaptation result:
Failures (step, expected, actual) / evidence paths:
```
# v16.5.12 inventory redesign physical acceptance — not yet ready

No inventory-redesign candidate has been published, and physical acceptance has not started. Do not test this worktree against the shop tablet until a candidate is approved and deployed to DEV. Preserve the existing accepted Stable and DEV installations.

When ready, consolidate physical tests for the new Basic and Packaged inventory workflows: tablet list geometry; owner product creation/replenishment/adjustment; expanded and compact package breakdowns; zero-net package opening; automatic package selection; optional attendant selection; owner packaging reconciliation; role-based attendant/owner controls; Stock History; mode switching and reload/offline persistence. Use only synthetic data. Browser test evidence does not establish physical acceptance.

## Focused inventory redesign acceptance for candidate .28 — pending automation and publication

After .28 is consolidated, approved for DEV and available on the tablet, run once with synthetic products only:

1. Inventory list: on the Infinix tablet in landscape at its normal installed-PWA viewport, verify compact stationary controls, independently scrolling product list, status/category/search filters, product creation visibility, and no page-level horizontal overflow. Check one phone-width layout.
2. Basic mode: create a synthetic detergent and a countable item, set thresholds/usage, replenish and adjust stock as owner. Verify totals and Stock History. As attendant, verify stock awareness but no configuration/replenishment/adjustment/history access.
3. Packaged mode: configure two sizes for one detergent; receive whole packages and loose stock; verify shared opened quantity and derived total. Check Collapsed, Expanded and Compact presentations and their per-user persistence.
4. Consumption: confirm one synthetic order in a no-tracking configuration and one operational consumption stage. Verify loose stock first, zero-net package opening, one consumption movement, and no second deduction on payment, release, print, refresh or repeated action. If attendant package selection is enabled, verify cancel leaves stock unchanged and selection handles multiple packages once.
5. Shortage and retry: attempt a multi-product operation with one short product. Verify no product or package is partially changed and the operation remains incomplete; replenish then retry once and confirm one complete ledger entry per consumed product.
6. Owner controls: verify manual package opening, zero-net packaging reconciliation with reason, and physical stock adjustment as separate actions. Verify Attendant cannot invoke those operations.
7. Migration and offline: on a synthetic .27 backup/profile only, verify migration report and totals before/after; test Disabled → Basic → Packaged conversions, offline reload, and no retroactive deduction. Do not import or reset the production profile.
8. Report failures with step, expected/actual result, app version, mode, role, viewport and screenshot/exported synthetic evidence. Automated checks do not substitute for this device session.

## Inventory redesign physical acceptance — .29 candidate (not published)

Do not test this local candidate yet. After a separate DEV publication approval and successful deployment, replace `.29` below with the verified live build identity and run this inventory-only section alongside any other still-open owner acceptance. Do not repeat unaffected prior physical passes.

1. **Compact Inventory page:** On the tablet in landscape, verify heading/action/filters/search/category/sort/presentation controls remain stationary while only the stock list scrolls. Verify no page-level horizontal scroll. Check one phone viewport.
2. **Basic workflow:** As Owner, add a synthetic liquid product and countable product, set thresholds, replenish, adjust to a physical count and inspect Stock History. As Attendant, confirm clear stock status is visible but product setup, replenishment, adjustments, reconciliation and detailed history are unavailable.
3. **Packaged workflow:** Configure two package sizes for one synthetic product; receive unopened packages and loose stock; compare total to independently calculated package contents plus loose quantity. Check Collapsed, Expanded and Compact display and per-user preference persistence.
4. **Package use:** With automatic selection, confirm one eligible synthetic order/stage, verify loose stock first, package opening has no total change, and consumption is a separate movement. With attendant selection enabled, verify prompt occurs only when needed, cancel leaves quantities unchanged, and selecting multiple packages completes once.
5. **Shortage and retry:** Cause a shortage on one line of a multi-product operation. Verify no partial stock movement, package transfer or completed marker. Replenish, retry once, then verify exactly one consumption per required product.
6. **Owner inventory controls:** Test manual package opening, zero-net packaging reconciliation with a reason, and physical Stock Adjustment as distinct actions. Verify all before/after quantities in Stock History and confirm Attendant cannot invoke them.
7. **Migration and offline:** Use a synthetic .27-only profile/backup, verify migration totals/report and Advanced container quantity accounting. Test Disabled → Basic → Packaged conversions, reload offline, and reconnect; verify no retroactive deductions or duplicate movements.

Record application and service-worker cache version, candidate commit, device/Android version, PWA mode, viewport/DPR, role, inventory mode, step result, and screenshot/evidence paths. Never use actual business transactions for acceptance.

### .29 automation handoff

Candidate `d4c3079708b7a165266b7f69d87d9aa8e8dd8fc5`, version/cache `.29`, is automated-test complete (27/27 engine, 141/141 browser) but not deployed or physically accepted. The numbered list above is the consolidated inventory acceptance plan; use it only after a separately approved DEV publication and verify the live commit/version before testing. All records must be synthetic.

## DEV .35 focused physical retest — after verified DEV publication

The .34 findings INV-10–INV-14 are recorded as reported defects; do not infer other unmentioned .34 checks passed. Test only after confirming live .35 version/cache. Use synthetic products and orders on the Infinix tablet in installed standalone landscape at 1097×634 CSS px / DPR 1.75. No physical acceptance is claimed by browser evidence.

1. **Product terms and contextual actions:** Open Inventory, verify Product/Add Product/Add Stock terminology. Open a row menu; verify anchored popover, edge repositioning, outside/Escape dismissal, no clipping and retained list scroll. Verify actions are grouped as Add Stock, Open Packaging when applicable, Correct Stock, Manage Product and View History; check packaging-row context and permissions.
2. **Correct Stock and validation:** Verify Packaging Breakdown opens reconciliation and Actual Stock Quantity opens adjustment. Submit each applicable reason-required form blank/whitespace; dialog must stay open, entered quantities persist, Reason is visibly required, and stock/audit remain unchanged. Add a valid reason, save, and verify one successful movement.
3. **Package opening:** In Packaged mode exercise first preferred selection, remembered default, preferred reuse, unavailable preference/temporary alternative, Always Confirm and Fully Automatic. Verify wording explains what to open, selection can be corrected, cancel writes no stock/preference/order/stage changes, and confirmed checkout/stage executes once.
4. **Shortage exception:** With one and then multiple products recorded insufficient, confirm no order/stage changes until the checked physical availability confirmation. Verify product requirements, available/shortage quantities and default package/count are clear. Back/cancel without confirmation; verify no movement/order/stage change. For actual synthetic availability, confirm once and verify only recorded stock is deducted, remainder is an Inventory Exception, balances remain nonnegative, and payment/release/print/reprint do not deduct again. Do not test a false physical confirmation with real stock.
5. **Owner exception review:** As Owner, verify the Dashboard/Inventory unresolved count and direct review list; inspect order/load/stage, product, actor/time and unaccounted quantity. Resolve once with a reason and optional real correction reference, both with and without a stock correction. Verify no deferred deduction, replenishment does not auto-resolve, repeated resolution is blocked, and exception remains in audit/history. Confirm Attendant cannot inspect or resolve.
6. **Packaging observation, amendment, cancellation and return:** Where relevant, record the physically used packaging as an observation without changing preference/package balances. Cancel or amend a synthetic order after consumption; verify exceptions and historical deductions remain. Return only recoverable recorded quantities; never return unaccounted consumption automatically.
7. **Backup, reset, offline and upgrade:** Export a fresh JSON backup after an unresolved synthetic exception, confirm it contains the exception, restore to an isolated synthetic profile and verify the unresolved record persists. Verify mode changes/resets preserve exception history, offline reload retains records, and service-worker reload causes no duplicate consumption. Do not use actual business records.

Report exceptions and additional comments only. Unmentioned items follow the existing acceptance-by-exception policy. Previously deferred non-inventory physical acceptance remains open.

## .35 owner retest — not ready

Do not begin .35 physical acceptance yet: browser regression and DEV publication have not passed. The .34 reported INV-10–14 findings remain the scoped correction target; no .35 physical result is claimed. After verified publication, use the focused retest list in the release handover covering Product terminology/contextual actions, required-reason validation, all insufficient-stock confirmation paths, owner exception review/resolution, and the simplified package-opening choices. Retain the exception-based reporting policy and do not repeat unaffected physical checks.

## .35 retest status

Physical retest is not ready: the browser fixture smoke failed for both installed and bundled Chromium, so `.35` has not passed automated browser acceptance or been published. Do not treat the local checkpoint `79dc762` as an accepted release. Once published, the focused owner retest will cover only corrected INV-10–14 workflows and affected package-opening/exception cases; retain exception-based reporting and do not repeat unaffected physical checks.

## .35 physical retest status

The focused 17-test suite and visual review passed at the emulated Infinix CSS viewport 1097×634, DPR 1.75. This is not physical acceptance. After successful DEV publication, retest only the changes: contextual inventory actions and product terminology; required Stock Adjustment reason behavior; zero/partial/multiple shortage confirmation, cancel and changed-stock revalidation; exception dashboard/review/resolution; and initial/preferred/unavailable package-opening instructions. Also confirm exception records survive backup/restore. Report only failures or additional comments; do not repeat unrelated previously accepted checks.


## Stable v16.5.12 post-upgrade smoke (after deployment)

Use the existing production PWA and records; do not reinstall or clear data. Confirm: (1) application displays v16.5.12; (2) existing orders/customers/payments and settings remain; (3) inventory products, quantities, package attribution, history and exception resolution remain; (4) merchant QR, GCash proof references and printer configuration remain available; (5) create/use only a synthetic transaction if operationally safe, and verify offline reload retains local data; (6) reconnect without lost/duplicated records. Report failures only; previously accepted .35 Sections A–D need not be repeated. Physical production results remain pending until owner reports them.

## Stable v16.5.12 production upgrade smoke — after deployment

1. Launch the existing PWA from `https://lnd.rbcepres.com/`; verify it displays v16.5.12 and opens without a DEV badge.
2. Confirm existing customers, orders, payments, reports and settings remain intact.
3. Confirm inventory products, balances, packaging attribution, movement history and exception/resolution records remain intact.
4. Confirm merchant QR/proof references and printer configuration remain available; do not alter printer setup.
5. With the normal network connection, verify the app remains usable. If convenient, use a synthetic workflow only; do not create an actual business transaction for this check.
6. Close/reopen or reload once and confirm records remain. If shop workflow permits, briefly reload offline and confirm local records remain, then reconnect and confirm no loss or duplication.
7. Report only failures or additional comments. Browser automation passed service-worker control, offline reload and DEV/Stable isolation; this list is the remaining owner physical production check. Do not repeat the already passed DEV .35 Sections A–D.
