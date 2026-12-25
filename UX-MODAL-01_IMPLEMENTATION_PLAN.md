# UX-MODAL-01 — Approved decisions and implementation handover

**Decision record:** 2026-12-25
**Disposition:** all 38 design decisions approved with the owner’s refinements below. This authorizes planning only. It does not authorize implementation, DEV publication, physical acceptance, or Stable promotion.
**Current release order:** complete the v16.5.13 Production readiness and secure rollback work first. Keep UX-MODAL-01 out of that Production candidate.

The full refined requirements for all 38 IDs, including the complete G01–G05 constraints, are preserved in `UX-MODAL-01_OWNER_DECISION_DETAILS.md`. The matrix below remains the concise traceability index; use the detailed register as the normative design record where a short matrix entry omits a safeguard.

## Current release reconciliation

The following are recorded handover references and have been reconciled against the current persistent worktrees and fresh verification:

- Accepted DEV `.21`: `v16.5.13-dev.2.2.21`; exact application commit `a4d528b4d4cf0b3d0d3eee9c52a6bd4637ff1949` was recovered and verified in persistent repository `/Users/rcepres/LND/worktrees/lnd-dev-recovery`, branch `feature/dev19-scroll-modal-audit`; the commit is an ancestor of the branch’s recorded `.21` acceptance/publication commits. Direct GitHub verification was blocked by DNS/network unavailability, so cached remote-tracking refs are not treated as a fresh remote check.
- Frozen Production candidate: `v16.5.13`, application commit `d4611941f0aa8928583a6959a5a0d0bed7bbfde0`; readiness documentation commit `d494de36eac62178ba4f6f867b4fc95498566dce`.
- Last public Stable baseline: `v16.5.12`, source commit `141ff414aa28b8f094eb7c9832f4ed8a8b1edd7c`. Read-only public checks on `https://lnd.rbcepres.com/` returned the `.12` app, manifest and service worker.
- Secure rollback-compatible build is prepared from `.12` in persistent worktree `/Users/rcepres/LND/worktrees/lnd-stable-v16.5.13-auth-rollback`, branch `release/stable-v16.5.13-auth-rollback`; app checkpoint `8d33bc2914558bf4d5cfec8bc0986815eb96392e`, latest documentation checkpoint `e7cac6b41c0ceab4f678e8a416f65314602cee4d` before the owner-policy update. Owner has approved this only as a temporary emergency fallback subject to physical PWA acceptance and release safeguards. No Stable deployment occurred.
- Candidate verification on 2026-12-25: 12/12 focused consumable tests, 47/47 inventory engine tests and 204/204 cumulative browser tests passed. Rollback gated synthetic suite: 2/2 focused and 2/2 cumulative tests passed. These do not imply Production readiness or owner approval.

**Production remains NO-GO.** A fresh, verified off-device business-data backup, coordinated maintenance window and explicit release-specific Stable approval remain required. Existing GCash proof and merchant QR images are same-origin IndexedDB data; the current JSON export does not include them. This limitation must remain explicit in the release handover.

The emergency rollback policy is now explicit: while the `.12` recovery build is active, continue only verified existing-order operations and normally pause new orders; a temporary exception to create new orders using `.12` pricing requires separate explicit owner authorization and advance co-owner/attendant notice. Track those orders and never reprice them on return to `.13`. See `ROLLBACK_PHYSICAL_ACCEPTANCE.md` and the rollback worktree runbook.

The focused separate-device PWA test is not yet physically accepted. Use the isolated local-origin environment in `ROLLBACK_PHYSICAL_ACCEPTANCE.md`; it does not deploy any artifact to public Stable. The exact accepted `.21` object has been recovered, removing that traceability gap. This does not change the current NO-GO: physical PWA acceptance, fresh off-device backup, co-owner maintenance coordination and explicit final deployment approval are still outstanding.

## Immutable decision register and traceability

Decision statuses below mean **design approved** only. They do not mean implemented, automatically verified, physically accepted or released.

| Immutable ID | Approved decision / trace target | Implementation group | Current status |
|---|---|---|---|
| UXM-D01 | Four variants: Compact, Form, Operational, Preview; retain specialized auth/printing and incremental migration | G01 | Design approved; awaiting post-release kickoff |
| UXM-D02 | Context-aware hierarchy; concise purpose, useful details, clear consequences | G01 | Design approved; awaiting post-release kickoff |
| UXM-D03 | Predictable secondary/primary actions; persistent footer for long dialogs; contextual labels | G01 | Design approved; awaiting post-release kickoff |
| UXM-D04 | Landscape, portrait, phone, short viewport, keyboard and rotation behavior | G01 | Design approved; awaiting post-release kickoff |
| UXM-D05 | One visible dialog preferred; preserve parent state; exact scoped approvals invalidated by material changes | G01 | Design approved; awaiting post-release kickoff |
| UXM-D06 | Compact touch-first controls, approx. 44 CSS px where practical, appropriate steppers/selectors | G01 | Design approved; awaiting post-release kickoff |
| UXM-D07 | Inline field feedback, persistent consequential failures, duplicate-submit prevention and truthful success | G01 | Design approved; awaiting post-release kickoff |
| UXM-D08 | Contextual focus, safe Back/Escape, focus containment/restoration and accessible controls | G01 | Design approved; awaiting post-release kickoff |
| UXM-F01 | “Choose supplies,” service/load context, concise usage/charge explanation, “Save load choices” | G02 | Design approved; awaiting post-release kickoff |
| UXM-F02 | Separate Detergent/Fabcon groups; exact “Customer provided” and “None” alternatives | G02 | Design approved; awaiting post-release kickoff |
| UXM-F03 | Paid serving stepper and direct entry; show configured mL/price; separate free mL | G02 | Design approved; awaiting post-release kickoff |
| UXM-F04 | Live “Stock to use” and extra-charge totals; show useful nonzero breakdowns and always show charge | G02 | Design approved; awaiting post-release kickoff |
| UXM-F05 | Role-aware, reason-specific unavailable-extra guidance; hide unusable controls; never convert paid to free | G02 | Design approved; awaiting post-release kickoff |
| UXM-F06 | Preserve accepted package-opening behavior; accurately distinguish opening from consumption | G03-B | Design approved; awaiting post-release kickoff |
| UXM-F07 | “Correct recorded stock,” explicit Add/Remove, signed result preview, existing reason/role/audit rules | G03-B | Design approved; awaiting post-release kickoff |
| UXM-F08 | “Correct package counts,” preserve rows, show totals, enforce zero-net reconciliation | G03-B | Design approved; awaiting post-release kickoff |
| UXM-F09 | Explain exception, order/load/product, recorded discrepancy, finding and action; retain owner gate | G03-B | Design approved; awaiting post-release kickoff |
| UXM-F10 | Accurately label JSON export and media exclusions; distinguish download from verified backup/restore | G03-D | Design approved; awaiting post-release kickoff |
| UXM-F11 | Separate zeroing balances from archiving configuration; retain exact typed phrases and destructive safeguards | G03-D | Design approved; awaiting post-release kickoff |
| UXM-F12 | Context-specific cash/GCash labels, visible pending and confirmed payments, no duplicate collection | G03-C | Design approved; awaiting post-release kickoff |
| UXM-F13 | Distinguish no configuration, ineligible progress, no eligible loads and generic unavailability | G04-A | Design approved; awaiting post-release kickoff |
| UXM-F14 | Identity-aware approval with exact operation context; preserve actor/approver distinction and boundary checks | G03-A | Design approved; awaiting post-release kickoff |
| UXM-F15 | Target identity, accurate PIN reset consequences, existing constraints/reason/audit; no false session claims | G03-A | Design approved; awaiting post-release kickoff |
| UXM-F16 | Saved historical total authoritative; never reconstruct from current prices or invent missing breakdowns | G03-C | Design approved; awaiting post-release kickoff |
| UXM-F17 | Distinguish owner review from tracking off; explain actual deduction effect and role-specific next step | G03-B | Design approved; awaiting post-release kickoff |
| UXM-F18 | Consistent Add/Save/Apply/Confirm/Continue/Back/Cancel/Close/Done/Discard vocabulary | G04-D | Design approved; awaiting post-release kickoff |
| UXM-F19 | Machine display name and task-specific availability impact; preserve assignments and restrictions | G04-C | Design approved; awaiting post-release kickoff |
| UXM-F20 | Scope-aware amendment/cancel impact for work, stock, price and payment; no implicit refunds | G03-C | Design approved; awaiting post-release kickoff |
| UXM-F21 | “Correct recorded steps · Load n”; show before/after; preserve lifecycle and audit rules | G03-C | Design approved; awaiting post-release kickoff |
| UXM-F22 | Distinct Add/Edit customer actions, actual required fields, prefill and preserve order context | G04-A | Design approved; awaiting post-release kickoff |
| UXM-F23 | Plain-language service effects from real configuration; owner-only advanced details | G04-C | Design approved; awaiting post-release kickoff |
| UXM-F24 | Separate saved-order and print status; name actual destination and truthful transmission/completion state | G04-B | Design approved; awaiting post-release kickoff |
| UXM-F25 | “Correct actual use · Load n”; absolute quantity, clear delta, price unchanged, existing stock/audit rules | G03-B | Design approved; awaiting post-release kickoff |
| UXM-G01 | Incremental reusable dialog foundation for D01–D08, isolated worktree/checkpoint/rollback | G01 | Approved group; not started |
| UXM-G02 | Consumables reference modal with strict business-logic parity; owner acceptance before later groups | G02 | Approved group; not started |
| UXM-G03 | Four separately checkpointed risk groups A–D, then combined acceptance | G03 | Approved group; not started |
| UXM-G04 | Four workflow checkpoints A–D; controlled consistency sweep, no open-ended redesign | G04 | Approved group; not started |
| UXM-G05 | Incremental and final cumulative regression, visual review, physical checks and traceability | G05 | Approved acceptance requirements; apply throughout, not started |

## Project-wide constraints carried into implementation

- Presentation/interaction work only. Do not rewrite business engines or change pricing, inventory, payment, order lifecycle, machine, authorization, audit, backup, offline, printing or rollback semantics to make dialogs consistent.
- Preserve accepted Inventory and package-opening behavior. Inspect the active handler before editing; `inventory-redesign.js`, `local-auth.js` and `consumable-pricing.js` override some older markup/handlers.
- Keep plain HTML/CSS/JS and existing dependencies. Avoid global CSS leakage and unrelated cleanup.
- Preserve state, selections, parent forms, scroll position and focused input across nested dialogs and viewport/keyboard changes.
- No extra confirmation/tap unless existing rules require it. Do not say a save, backup, payment or print succeeded until its actual operation succeeded.
- Stable is live Production. All testing uses isolated synthetic data; never use the shop tablet for synthetic/destructive testing.
- INT-02 remains paused and excluded. No Stable promotion without explicit release approval, maintenance window and verified off-device backup.

## Sequencing and implementation plan

Implementation begins only after the current Production candidate is finalized and the owner confirms UX-MODAL-01 kickoff on the post-release baseline.

1. **G01 — Shared foundation.** Build four variants incrementally; leave unmigrated dialogs functioning and visually unchanged. Checkpoint and focused/cumulative regression.
2. **G02 — Consumables.** Apply F01–F05; compare matched baseline/candidate order totals, charges, per-load snapshots, stock movement and package attribution. Owner accepts this reference before proceeding.
3. **G03-A — Authentication/authorization:** F14–F15.
4. **G03-B — Inventory integrity:** F06–F09, F17, F25.
5. **G03-C — Financial/operations:** F12, F16, F20–F21.
6. **G03-D — Backup/destructive operations:** F10–F11. Synthetic destructive tests only. Complete combined G03 regression/acceptance before G04.
7. **G04-A — Daily orders:** F13, F22.
8. **G04-B — Printing/previews:** F24; preserve Printer Bridge, Bluetooth and browser routes and existing layouts. Re-measure comparable tap-to-transmission behavior without changing bridge internals.
9. **G04-C — Administration:** F19, F23 and remaining user forms under shared patterns.
10. **G04-D — Bounded consistency sweep:** F18 and remaining applicable dialogs, including transaction detail/low-risk confirmations.
11. **G05 — Final cumulative acceptance:** preserve test assertions; matched workflow parity; visual evidence; physical tablet, keyboard, rotation, approval and printing checks; secure rollback and release review.

Each internal checkpoint gets focused tests and a checkpoint commit. G03/G04 internal checkpoints are not separate DEV publications by default. Final acceptance requires cumulative regression, applicable physical acceptance, owner acceptance and merge-back to the intended main development baseline.

## Acceptance and traceability requirements

Maintain `ID → implementation group → active handler/files → implementation commit → automated test → visual evidence → physical requirement → status → blocker` for all 38 IDs. Use exact statuses: Not started; Implemented; Automated verification passed; DEV published; Physical acceptance pending; Owner accepted; Blocked; or Not applicable with justification.

For G01–G05, preserve:

- One-worker focused and cumulative test evidence in persistent, ignored artifacts, indexed by commit and fixture.
- Same business outcomes for matched workflows except explicitly approved finding changes: order/price snapshots, product identities, inventory/movements/packages, actual-use corrections, exceptions, payments, history, audit/authorization, machine/order lifecycle and backup compatibility.
- Visual evidence at tablet landscape/portrait, phone and reduced-height/keyboard states, with long names/quantities, validation, empty/pending/failed states, approvals and destructive prompts.
- Physical tablet evidence where browser automation cannot establish Android touch, keyboard, rotation, Back/Escape or native printing. Synthetic screenshots are not physical acceptance.
- Release identity, manifest/service-worker consistency, offline reload, same-origin storage preservation and rollback behavior.

Do not mark an ID complete because code exists. Explain accepted unchanged physical behavior rather than silently waiving it.

## Effort and dependencies

| Group | Provisional active engineering estimate | Dependency / exit gate |
|---|---:|---|
| G01 | 5–7 h | Post-release baseline; shared decisions D01–D08; focused/cumulative and responsive checks |
| G02 | 4–6 h | G01; matched behavior parity; owner acceptance of Consumables reference |
| G03 | 8–12 h | G02; four internal checkpoints A–D; combined regression/acceptance |
| G04 | 5–7 h | G03 accepted; four workflow checkpoints; printing remains independently verified |
| G05 | 4–6 h | Incremental throughout; final cumulative, physical and release evidence |
| **Total** | **26–38 h** | Provisional planning arithmetic, reassess after finalized baseline |

These are active engineering estimates. Test execution, owner review/waiting and physical testing are tracked separately; do not double-count focused regression included in group estimates. Any discovered functional change outside this approved scope stops for a separate owner decision.

## Release and checkpoint controls

- Use a persistent feature branch/worktree from the finalized post-release baseline. Record the actual base SHA and Git common directory; preserve existing owner work.
- Commit identifiable implementation and internal checkpoint changes. Verify remote feature branch behavior before push; do not trigger Pages unintentionally. Preserve an independent recovery copy and verify it.
- Track explicit merge-back. Reconcile accepted intervening changes without branch-wide overwrite.
- Existing automatic DEV publication authorization applies after kickoff and all automated safeguards pass. It does not authorize Stable, waive physical/owner acceptance or permit scope expansion.
- Stable remains approval-gated. The next Stable promotion needs a fresh off-device backup, named limitations, migration/rollback plan, coordinated maintenance and explicit release-specific approval.
