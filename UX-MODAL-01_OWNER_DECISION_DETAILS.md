# UX-MODAL-01 — Detailed owner decision record

**Disposition:** all 38 immutable decisions below are approved with the refinements recorded here. Approval is for design/planning only. It is not implementation kickoff, physical acceptance, release approval or Stable deployment authorization.

**Sequence:** finish v16.5.13 Production readiness and deployment first; establish the post-release baseline; then obtain a separate owner kickoff. Implement G01→G02→G03→G04 with G05 requirements applied throughout. Keep INT-02 paused and excluded.

## Shared design decisions

### UXM-D01 — Reusable modal variants

Use four variants: Compact for short confirmations/decisions; Form for routine entry/configuration; Operational for complex grouped choices and computed summaries; Preview for receipts, labels and documents. Preserve specialized authentication controls and printing behavior. Adopt incrementally; retain accepted Inventory layouts and do not globally replace dialogs.

### UXM-D02 — Context-aware content hierarchy

Use an optional context label where useful, a required plain-language task title, and a short description only when it adds value. Group relevant details and explain consequences involving stock, money, security or destructive actions. Avoid redundant headings and role-inappropriate jargon.

### UXM-D03 — Consistent action placement

Prefer secondary action left and primary right when space permits. Long operational dialogs use a persistent footer. Stack actions only for viewport constraints. Use contextual labels where scope or outcome is otherwise ambiguous; style only genuinely destructive actions as destructive. Keep existing persistence boundaries and do not add confirmations without a current rule requiring them.

### UXM-D04 — Responsive layout and keyboard handling

Support tablet landscape/portrait, phone-sized and reduced-height viewports, open on-screen keyboards, rotation and viewport changes. Adapt dialog sizing, use scrollable content and compact headers when needed, keep the active field and relevant action accessible, preserve entered state, and avoid nested scroll traps, hidden actions and horizontal overflow. Physical tablet keyboard acceptance is required.

### UXM-D05 — Nested dialogs and state preservation

Prefer one visible dialog. Preserve parent state while child choices or scoped approvals are open; provide an explicit parent action/Back path that restores selections. Scope approvals to the exact operation and consequential details; invalidate them if those details change. Retain existing execution/authorization rules and do not add confirmations merely to implement navigation.

### UXM-D06 — Compact touch-friendly controls

Use compact touch-first controls with approximately 44 CSS-pixel targets where practical. Use steppers with direct numeric entry where appropriate, compact rows for small choice sets and searchable selectors for larger catalogs. Keep persistent labels and suitable numeric/phone keyboards. Do not force all choices into large cards.

### UXM-D07 — Risk-based validation and feedback

Use inline field validation; brief routine success feedback where suitable; persistent feedback for consequential failures, warnings and unresolved conditions. Preserve entered values after failure, prevent duplicate submissions, give actionable recovery guidance and report success only after persistence/execution succeeds. Do not rely on color alone or routine blocking alerts.

### UXM-D08 — Focus, accessibility and navigation

Use context-aware focus/autofocus (including appropriate PIN entry), safe Android Back/Escape, modal focus containment and restoration, accessible labels and targets. Do not autofocus destructive actions or let shortcuts, Back, Escape or focus bypass approval/confirmation. Verify touch and external-keyboard behavior.

## Individual findings

### UXM-F01 — Consumables title and instructions

Use a compact title such as “Choose supplies” with service/load context. Briefly state that shop products use recorded stock, paid extras add price and free extras use more stock without extra charge; put details near controls. Rename the current save action “Save load choices.” Preserve order context and save/cancel behavior.

### UXM-F02 — Unified supply selection

Use separate Detergent and Fabcon headings, without repeating them as selector labels. Present named shop products with the exact choices “Customer provided” and “None.” Do not change “Customer provided” to “Customer brought.” Keep “Fabcon,” concise contextual descriptions and distinct shop-stock/customer-provided/no-supply meanings.

### UXM-F03 — Paid and free extra controls

Use a paid-serving stepper with direct numeric entry. Show configured mL and price per paid serving. Use a separate numeric mL field for free extras. Update summaries immediately, show controls only when applicable, and preserve defaults, saved values, validation and calculations without extra interactions.

### UXM-F04 — Live stock and extra-charge summary

Show stock and extra-charge totals prominently, side by side where space allows. Say “Stock to use” while configuring and “Stock used” only for actual recorded use. Show initial/paid/free breakdown when useful, omit irrelevant zero rows, and always show the extra charge, including ₱0. Reuse existing calculations and snapshots.

### UXM-F05 — Unavailable paid extras

Give contextual, role-aware feedback only when the actual reason is reliably known. Hide unusable paid controls rather than showing misleading disabled controls. Give attendants appropriate guidance (for example, ask a manager when configuration requires intervention); give owners permitted configuration detail. Retain free extras where allowed. Never convert paid extras to free or alter historical charges/add approvals. Do not show irrelevant paid-extra warnings for Customer provided or None.

### UXM-F06 — Package opening

Preserve the accepted layout and behavior. Use “Needed for this load,” “Available opened stock,” “Additional amount needed” and “Selected package contents” where applicable. Say “Open selected packages” only when the action records opening; if it only confirms a plan, use “Confirm package plan” or equivalent. Opening transfers sealed stock to opened stock and does not consume stock.

### UXM-F07 — Recorded stock correction

Use “Correct recorded stock.” Require explicit Add/Remove selection and a positive correction amount. Preview signed correction and resulting stock. Keep existing signed engine behavior, reasons, authorization, audit attribution and packaging constraints. Do not bypass validation; distinguish from restocking/package-count reconciliation.

### UXM-F08 — Package-count correction

Use “Correct package counts.” Preserve accepted package rows and multi-size support; show current/corrected totals and enforce existing zero-net reconciliation. Never silently change another quantity to balance, add an automatic balancing button, or route real shortages/surpluses into this workflow. Preserve reason/authorization/audit and protect unfinished edits from silent save/discard.

### UXM-F09 — Inventory exception review

Use an investigation layout: what happened; related order/load/product; recorded discrepancy; findings; action taken. Keep “Unaccounted stock use” with plain explanation. Distinguish stock at exception time from current stock; preserve historical values. Resolution must not duplicate deductions. Support existing correction references (including multiple) and prefer a selector if feasible without scope expansion, retaining manual fallback. Keep owner-only restrictions and audit attribution.

### UXM-F10 — Backup assurance

Call the export “business-data JSON backup.” Explicitly say it excludes IndexedDB GCash payment proof images and the merchant GCash QR image. Distinguish downloaded from verified backup and independently verified restore. Keep applicable owner confirmation of secure off-device storage, checks and limitations. Require a fresh backup before destructive operations as currently specified; recommend encrypted off-device storage. A checkbox alone is not independent verification. Preserve typed confirmation/authorization. No new backup engine, media export or encryption feature.

### UXM-F11 — Destructive inventory operations

Explain affected scope and consequences. Distinguish “Set all recorded quantities to zero” from “Archive inventory configuration.” Preserve exact existing typed phrases; the known stock reset phrase is `RESET STOCK QUANTITIES`. Verify the archive phrase in code, do not invent one. Keep backup/authorization/validation; invalidate confirmation after material changes; prevent Enter/Escape/Back/autofocus/duplicate submission from executing accidentally. Report success only after completion. Do not promise unsupported Undo or preservation not verified.

### UXM-F12 — Payment recording

Use contextual labels such as “Record ₱{amount} cash” and “Record ₱{amount} GCash as pending” only if they exactly match existing behavior. Show confirmed payments, pending verification and remaining balance; expose pending payments to deter duplicate collection. A proof image is not proof of receipt. Preserve zero-value orders, partial/multiple payments, proof requirements, validation, offline behavior and records. Prevent duplicate submits; reuse the payment engine; do not add confirmation or change payment/release/approval rules. Verify actual amount limits, wording and verification requirements before implementation.

### UXM-F13 — Add-on availability

Give role-aware, reason-specific explanations only when reliable. Distinguish no configured add-ons, incompatible order/load progress, no applicable loads and generic unknown unavailability. Give attendants suitable guidance and owners configuration guidance. Do not escalate routine unavailability unnecessarily, expose unauthorized settings, change eligibility/price/stock, auto-enable options or create an eligibility engine.

### UXM-F14 — Scoped authorization

Use identity-aware approval titled for the task (for example, “Approve stock correction”), with exact operation and consequential details. Keep the actor active; approval must not switch session to approver. List only eligible approvers for the operation and label input “Approver PIN.” Preserve identity/verification/lockout/role rules, clear PIN on cancellation/material change, invalidate approval when details change, distinguish actor and approver, never log secrets, and retain action-boundary authorization. No privilege escalation, approval layers or auth mechanism changes.

### UXM-F15 — Secure PIN reset

Show target account name and role. Explain the old PIN stops working after an authorized successful reset. Use an accurate action label such as “Set new PIN” at the real execution boundary. Preserve actual existing PIN constraints, confirmation, reason, role and audit rules. Mask/clear sensitive entry appropriately; invalidate approval after target/credential changes; prevent duplicate execution; report only persisted success. Never display PIN or claim sessions were logged out unless verified. Do not change session, lockout, recovery or verifier behavior.

### UXM-F16 — Historical pricing details

Distinguish detectable legacy absence of snapshots from genuine data issues. Saved order total remains authoritative under existing financial rules. Never recompute historical prices using current rates or invent breakdowns; preserve snapshots. Viewing history cannot alter prices, payments, balances or receipts. Use neutral legacy explanation and warn only for reliably detected issues. No migration or acknowledgment step.

### UXM-F17 — Inventory status and tracking mode

Use state-/role-aware feedback to distinguish owner review from normal inventory tracking off. Use “Inventory needs an owner check” and “Inventory tracking is off” where accurate. Explain actual order/stock-deduction effect, give the proper role-specific next step, and claim stock was not replaced only if verified. Preserve history/read-only access. Dismissing must not enable tracking or migrate data; do not block routine work for normal disabled state. Preserve Basic↔Packaged switching including per-item package counts.

### UXM-F18 — Context-aware action vocabulary

Use Add=create record; Save=persist; Apply=apply selection/draft; Confirm=confirm decision/plan; Continue=advance; Back=previous step; Cancel=abandon unfinished work; Close=dismiss view; Done=exit completed work; Discard changes=explicitly abandon edits. Use scope-specific labels when needed; generic terms are fine when already clear. Keep persistence boundaries; do not imply Cancel/Close reverses a recorded action; preserve unsaved-edit protections; add no unnecessary taps.

### UXM-F19 — Machine availability

Show machine display name prominently and internal identifier secondarily. Use task-specific text such as “Take Washer 3 out of service?” Explain that new loads cannot be assigned while unavailable where true. Show current status and affected existing assignments/stages as applicable. Preserve occupied-machine restrictions, reasons, validation, authorization/audit and existing return-to-service flow. Never auto-reassign/cancel/complete loads or alter stock, price or payment; no maintenance module/extra confirmation.

### UXM-F20 — Cancellation and order amendments

Use scope-aware amendment/cancel UI with eligible selected work and impact. Separate work status, stock, order price and payment consequences. Keep existing stage-level cancellation and useful ineligible reasons. Never automatically return consumed supplies or alter/refund payments. State actual price effects; an unchanged payment does not imply unchanged order total. Preserve authorization/reason/audit/lifecycle rules, contextual labels and duplicate-submit protection.

### UXM-F21 — Recorded progress correction

Use “Correct recorded steps · Load n.” Show before/after and meaningful change. Permit only applicable physically completed steps under current rules. Preserve owner/admin restrictions, stage dependency and eligibility. Reject unchanged saves; preserve actor/audit; do not invent historical timestamps. Explain consequential stock/machine effects only as verified; verify inventory, occupancy, release and payment effects without bypassing the lifecycle engine.

### UXM-F22 — Customer forms

Distinguish Add customer and Edit customer, with accurate actions (“Add customer,” “Save customer details”). Identify required/optional fields from current validation; do not assume only name is required. Prefill edit; use phone keyboard; keep routine entry compact. Preserve unfinished order context and select a newly added customer where supported. Preserve search/duplicate detection; never auto-merge. Preserve IDs, linked orders and receipt history; add no required fields, permissions, confirmations, migrations or customer features.

### UXM-F23 — Service configuration

Explain actual business effect in plain words, e.g. “What does this service do?” and “Charge only” only when accurate. Derive summaries from actual settings: load creation, workflow, machine needs, consumables, pricing and add-on eligibility. Do not invent service types/mappings. Keep advanced technical settings owner-only under existing permissions. Preserve types, mappings, validation, save boundaries, historical snapshots and active-order rules; no workflow engine/extra confirmation.

### UXM-F24 — Printing and previews

Separate persisted order result from printing. Say “Order saved” only after persistence. Name actual destination, connection and transport. Use “Skip receipt,” “Skip labels” for applicable post-order paths and “Close preview” for dismissal. Distinguish connection, print dialog invocation, transmission and physical completion; never claim unsupported success. A print failure does not mean the order failed. Prevent accidental duplicate requests but permit intentional reprint; retries cannot create a second order. Preserve native Bridge/Bluetooth/browser routes, layouts, numbering, totals, payment details, offline printing and Bridge performance. No protocol, MTU, receipt-content or engine changes.

### UXM-F25 — Actual consumable-use correction

Use “Correct actual use · Load n.” Enter absolute actual detergent/Fabcon use, not an ambiguous increment; zero is valid where supported. Show configured, previously saved and actual quantities. Calculate stock delta against the prior saved quantity, including prior corrections. Keep INV-OVERRIDE-01. Do not alter price, paid extras or payments. Preserve product identities, customer-provided semantics, shortages, package attribution, existing reason/authorization/audit, and idempotency. No extra approvals or inventory-engine rewrite.

## Approved implementation groups

### UXM-G01 — Incremental shared dialog foundation

Build the four variants and D01–D08 in an isolated persistent feature worktree from finalized post-release baseline. Adopt patterns incrementally; do not replace all dialogs. Preserve unmigrated functionality and prevent global CSS leakage. Keep specialized auth/printing. Required exit: all shared decisions represented; current dialogs unaffected; responsive/keyboard/focus/nested state verified; offline/storage unchanged; focused+cumulative tests pass; commit and rollback instructions recorded; merge-back tracked. Planning estimate remains provisional 5–7 active hours.

### UXM-G02 — Consumables with strict business-logic parity

Implement F01–F05 using G01. Treat Consumables as the reference operational modal. Preserve independent per-load and apply-to-all, initial/paid/free serving calculations, identities, Basic/Packaged stock, package opening/deduction, pricing/inventory snapshots, Full Service conversion/savings and editable original choices. Do not alter conversion thresholds or formulas. Compare identical synthetic baseline/candidate totals, charges, snapshots, movements, package attribution, service conversion, payments and authorization. Cover single/multi-load, long labels, large quantities, unavailable config, validation/cancel/offline/responsive. Independent checkpoint and owner acceptance are required before later operational groups. Provisional 4–6 active hours.

### UXM-G03 — Risk-separated high-risk implementation

Use four internal checkpoints (not automatically four DEV releases): A auth/authorization F14–F15; B inventory F06–F09, F17, F25; C finance/operations F12, F16, F20–F21; D backup/destructive F10–F11. Each gets focused tests and commit; proceed between internal steps when tests pass and no blocker/scope change. Combined regression/acceptance before G04. Preserve auth/stock/financial/destructive/offline safeguards. Provisional planning range 8–12 active hours, to be reassessed.

### UXM-G04 — Workflow-prioritized operational completion

Use four internal checkpoints: A daily orders F13/F22; B printing/previews F24 with separate performance verification; C administration F19/F23 and remaining user forms using shared patterns; D bounded consistency sweep F18 and remaining applicable dialogs/transaction details. Keep out of scope navigation/dashboard redesign, new customer features, maintenance module, auth expansion, printing-engine changes, INT-02 and unrelated cleanup. Preserve Bridge performance (historical 1.16–1.28 sec real transmission is reference only; obtain fresh comparable baseline), routes, acceptance and rollback. Focused+cumulative tests, physical printing acceptance, checkpoint and rollback plan required. Provisional 5–7 active hours.

### UXM-G05 — Cumulative regression and visual acceptance

Apply continuously through G01–G04, then final combined acceptance. Keep existing meaningful assertions and one-worker runner. Verify tests for pricing, inventory, Playwright, auth/approval, payments/GCash, lifecycle/machines, synthetic backup/restore, offline/SW, DEV/Stable isolation and secure rollback. Compare baseline/candidate business outcomes for totals, stock, packages, actual-use, exceptions, payments/history, authorization/audit, lifecycle and backup; explain all differences by approved findings. Capture visual evidence across landscape/portrait/phone/short/keyboard, long names, multi-load, validation, empty/pending/failed, approvals and destructive state. Require physical checks for real Android touch/keyboard/rotation, auth, Printer Bridge/native printing and offline. Do not repeat unaffected accepted evidence without reason. Verify release identity, assets, upgrade, records, rollback usability and no DEV-only diagnostics. Maintain a 38-row trace matrix with exact status. Final completion requires cumulative, applicable physical and owner acceptance plus merge-back. Provisional 4–6 active hours, incremental regression already counted once.

## Status and estimates

All 38 IDs: **Design approved**. Application implementation: **Not started**. DEV publication: **not applicable/not authorized**. Physical modal acceptance: **not started**. Kickoff waits until v16.5.13 Production release is finalized and the owner separately authorizes implementation. Provisional total remains 26–38 active engineering hours; re-estimate against the final post-release base. Track automated execution, owner waiting/review and physical test time separately; do not double-count focused regression. A genuine functional change outside these decisions requires a separate owner decision.
