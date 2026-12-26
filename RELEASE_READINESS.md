# Stable v16.5.13 production readiness — current assessment (2026-12-25)

**Status: NO-GO.** No Stable deployment has been made. The isolated production candidate is based on accepted DEV `.21`; automated business/data upgrade checks pass, but rollback after local-auth migration cannot preserve staff sign-in against the current Stable `.12` application. Resolve this before scheduling promotion.

## Candidate and provenance

- Proposed version: `v16.5.13` (sequence follows Stable `v16.5.12`).
- Stable baseline: `141ff414aa28b8f094eb7c9832f4ed8a8b1edd7c` (`v16.5.12`).
- Accepted DEV application: `a4d528b4d4cf0b3d0d3eee9c52a6bd4637ff1949` (`v16.5.13-dev.2.2.21`). Documentation/release checkpoint: `fd511d966d131f9c3d88c5f67e638e817749ba9f`.
- The candidate is held on the isolated `release/stable-v16.5.13-candidate` branch. It uses the accepted `.21` application source, keeps the Stable manifest, production icons and `CNAME`, removes the DEV-only scroll diagnostic script, excludes its module from precache, and normalizes production version markers and the Stable worker cache to `.13`.
- Diagnostic code only held gesture metadata in memory and exposed it for copy; it did not write diagnostic records to LocalStorage or IndexedDB. There is no diagnostic dataset to delete. No business storage was read or changed.
- UX-MODAL-01 remains paused; INT-02 remains paused and excluded.

## Fresh automated evidence

Run `20261225T074324Z-30420-gated` used managed Chrome, a private profile, one Playwright worker and the synthetic Stable fixture at `/Users/rcepres/LND/worktrees/lnd-stable-v16.5.12-regression`.

- Focused consumable-pricing/browser checks: 12/12 passed.
- Inventory/pricing engine tests: 47/47 passed.
- Cumulative Playwright suite: 204/204 passed.
- The persisted `.12`-to-candidate synthetic upgrade test verifies transactions, payment history, customer, inventory, settings, printer settings, GCash proof and merchant QR blobs on the same origin; service-worker update/offline and `.12` code rollback are covered. These tests used synthetic records only.
- A separate 1/1 synthetic rollback assessment confirmed the authentication incompatibility below. A passing result here means the incompatibility was reproduced and asserted, not that rollback is safe.

Evidence is under `artifacts/tablet-ux/host-side-runs/20261225T074324Z-30420-gated/` and `artifacts/release-readiness/auth-rollback-clean/` in this candidate worktree. The existing `.21` owner acceptance remains authoritative; no physical acceptance is inferred from these browser tests.

## Blocking rollback incompatibility

Stable `.12` authenticates from the legacy `users[].pinHash` SHA-256 field. Candidate startup migrates that value to `legacyPinHash`; completing the required PIN setup replaces it with a PBKDF2 verifier and removes the legacy hash. Stable `.12` does not understand either candidate verifier and cannot authenticate the migrated account after rollback. The synthetic browser test confirmed the rollback app stays locked with no `pinHash`.

The service-worker correction is in place: `.13` serves assets only from its own versioned cache and retains `.12`'s cache for a code rollback. The synthetic upgrade and rollback test passes for business data and app assets. This cache correction does **not** solve auth-data compatibility. Application rollback and data/auth rollback are separate.

Recommended resolution: prepare a tested rollback build based on `.12` business behavior that can read the accepted `.13` credential format and identity/session rules, then use that as the rollback target. This preserves the accepted stronger credential scheme. Do not silently retain or regenerate weak SHA-256 PIN verifiers to make old `.12` work. After resolving the strategy, rerun focused legacy-user migration, owner recovery, staff access, post-upgrade-write rollback, service-worker/cache rollback and full regression tests. Until then, do not promote.

The current suite verifies an upgrade from persisted `.12` state and the retention of historical records/media through asset changes. It does not claim that reverting app assets reverses any later business-data writes. A rollback window must stop shop writes, preserve a fresh current JSON export, deploy only a compatible app, keep the same origin storage, and verify the latest records and ledger before normal operation resumes. Never restore an old JSON snapshot over post-upgrade data as a code rollback step.

## Backup coverage and pre-upgrade gate

The mandatory backup is a fresh `.12` JSON export of the browser's LocalStorage business state, transferred to an owner-controlled encrypted off-device location and verified readable there. Treat it as confidential: the current legacy export may contain SHA-256 PIN verifiers. Do not send the file through chat or commit it.

The JSON export excludes IndexedDB media: GCash proof image blobs and the merchant GCash QR image. This limitation is owner-accepted for this release. A same-origin asset-only upgrade does not clear those databases; the existing synthetic upgrade test confirms the blobs remain on that same browser profile. The export cannot restore them to a replacement tablet. Do not clear site data, uninstall/reset the PWA, or restore JSON during promotion.

Before deployment, require all three owner gates: (1) coordinated closed-shop maintenance window and no concurrent orders/payments, (2) fresh verified off-device backup with the media limitation acknowledged, and (3) explicit final Stable deployment approval. These gates are not yet satisfied.

## Post-deployment checks if the blocker is resolved and deployment is approved

1. Confirm `v16.5.13`, `lnd-demo-v16.5.13`, Stable manifest/icons/custom domain and no DEV diagnostic asset.
2. Confirm existing shop users, owner identity/recovery, customers, transactions, payments, inventory, settings, printer configuration and locally held media remain present; do not create synthetic Production records.
3. Complete required PIN migration with the owner present; each existing user must be able to enroll or receive an authorized reset. Save the owner recovery code off the tablet before dismissing its setup prompt.
4. Confirm cached offline reload and reconnect without lost or duplicated records, and check the printer connection without changing print configuration.
5. Stop and preserve the device state if any identity, record, payment, stock or media discrepancy appears. Report by exception; do not reset or experiment with restore.

## Current deployment reachability

The accepted `.21` DEV publication and its physical acceptance are recorded in the DEV release evidence. Public endpoint reachability was not freshly verified during this readiness run, so final asset, manifest and service-worker checks at the public endpoints must be performed during the authorized deployment window. Stable has not been contacted with test data.

---

# LND Stable v16.5.10 — Accepted Production Baseline

## DEV .35 release verification — published successfully — 2026-12-18

The frozen application tree is `2b03a29c1e90e1016e4bf80b31f3209132c26915` (`v16.5.12-dev.2.2.35`). Verification checkpoint `ce8f427f6134e2764b83d9c321c6ca5e1feaad6f` and release source commit `84d8e2b0bdfc090cd1de6a809cf6cf221525ec56` preserve the tested app/SW bytes. Engine tests passed 40/40; focused browser checks 58/58; full one-worker Playwright suite 164/164. DEV Pages run `50241782967` succeeded; live app/cache are `.35`, live asset hashes match, and isolated browser verification confirmed service-worker control, offline reload and storage separation from Stable `lnd.rbcepres.com` v16.5.11. Preserve published `.34` main/source commit `462a6b02f5560dd67ce46dc9bb75f62191e8ed3f` (application candidate `19b0753d7de02f908964e08ad51f8c60b857eea6`) as rollback. No physical acceptance is inferred; Stable must remain unchanged.

## DEV .34 publication checkpoint

The `.34` candidate passed 37/37 inventory-engine tests and 156/156 Playwright tests on immutable app/test commit `19b0753d7de02f908964e08ad51f8c60b857eea6`. DEV source/release commit `c2038feadb7dea0d65c845c5aba301dc5518af8f` was published; GitHub Pages legacy build `1477225882` is `built` for that exact commit. Live app, cache, manifest, assets, offline reload, service-worker control and DEV/Stable origin isolation passed. Published `.33` (`74742c3ecfe81e0ae416cd5ecbaac326160e4c9e`) is the rollback point. This is a DEV-only release. Physical acceptance remains open; this does not authorize Stable promotion. Stable v16.5.11 remains unchanged.

## DEV .32 publication and future Stable promotion guard

DEV v16.5.12-dev.2.2.32 is published from source commit `027adb771aacfadcbb90bb25b4c72898228909a1`; Pages deployment `50010584646` succeeded. Tested application candidate `5b61904b2653e7f0a1b1d25d3b18f0451eadbc2b` passed 150/150 Playwright and 30/30 inventory-engine tests; published app/SW files are identical. Live version, manifest, worker cache and assets were verified. .31 (`a354d3a741546170f4cd63d5ca5081c756de3867`) is the immediate rollback. Stable remains v16.5.11 and was not changed. For any future Stable promotion, use Stable's own manifest and production icons; do not copy the DEV manifest or `dev-*` assets. Verify production name/short name, scope/effective identity and cache, and confirm DEV badge/favicon are absent. Physical installed-PWA identity refresh remains pending; browser-level offline behavior was tested on the candidate but not separately against the published origin. See `DEV_BRANDING.md`.

## MVP closure

MVP completion is 100%; all six gates are closed. Gate 6 owner production smoke passed: launch/version; existing records, payments, settings and reports; offline reload with records intact; reconnect without lost or duplicated records.

## Accepted deployment

- Production app version: v16.5.10.
- Stable Pages source commit: 1a4a28492fe1844cde81508b27884d87d8bc597f.
- GitHub Pages deployment: 8553823134, success.
- Production URL: https://rbcepres.github.io/laba-nice-day-demo/.
- Service-worker cache: lnd-demo-v16.5.10.
- Live page, manifest and service worker returned HTTP 200. Manifest display is standalone with relative start_url and scope.
- Isolated headless check confirmed active service-worker registration and offline reload; owner separately confirmed installed-app launch and retained production records.
- Previous Stable rollback baseline: commit 63ff30144423048993189c2b4f0b3b7597170f44. Rollback requires a new Pages deployment and does not undo browser-local data changes.

## DEV .25 deployment checkpoint — 2026-12-16

- DEV URL: https://rbcepres.github.io/laba-nice-day-demo-dev/.
- Published source tree: `2b4d244eda9079bf4ebc910f88bbb409a33f0f72`; Pages workflow `49691340726` completed successfully and latest Pages build is `built` for this commit.
- Live application `v16.5.10-dev.2.2.25` and service-worker cache `lnd-demo-dev-v16.5.10-dev.2.2.25` match; root, worker and manifest returned HTTP 200.
- DEV rollback target: .24 source `33930a0aba165d612305d83265b8627b55e29a46`.
- Stable production was read-only verified at v16.5.10 / `lnd-demo-v16.5.10`; no Stable or production-domain changes were made.
- At the time of this .25 deployment checkpoint, focused physical retest was pending. It is now owner-confirmed PASS per the preflight below. Production-origin physical acceptance remains open and Stable promotion still requires explicit owner authorization.

## Stable v16.5.11 promotion preflight — owner-authorized, not yet deployed

- DEV .25 physical acceptance is owner-confirmed PASS. Approved DEV source tree: `2b4d244eda9079bf4ebc910f88bbb409a33f0f72`.
- Current Stable main/CNAME baseline: `b7aef408cbc1e680aa85cef9e239a09225793a6b`; keep as rollback target. Prepared fast-forward promotion commit: `8495c3e58cd8fe8e9dd8bbb6cf05bf9386c723bd`.
- The bundle copies the accepted .25 `index.html`, `.25` assets and supporting `.24` assets/diagnostic. App and backup metadata normalize to v16.5.11; service-worker cache normalizes to `lnd-demo-v16.5.11`. The manifest, icons and `CNAME` (`lnd.rbcepres.com`) are retained. Pages source remains `main`/root, HTTPS enforcement remains enabled. No DNS or Pages setting changes are part of this release.
- DEV and Stable source both carry `schemaVersion: 21`; this release does not increment schema version or introduce a new data migration. It retains browser-local storage and does not clear origin data.
- Local package smoke passed version, assets, SW control and offline reload. Production-origin browser checks remain to be performed after publishing; production physical acceptance remains separately open.
- **Pre-push safeguard:** the last owner-confirmed off-device backup is from the previous Stable release. The established procedure requires a fresh backup of current Stable state, saved off-device and verified accessible. The promotion commit is prepared but not pushed until that is confirmed.
- After confirmation: fast-forward push only; verify Pages deployment; check app/cache/manifest/CNAME, worker control and offline reload; test DEV/Stable origin storage separation in ephemeral contexts; preserve `b7aef40` for rollback. Rollback is a new Pages deployment of that parent; it cannot reverse local data changes.

The release came from accepted DEV .19 app source commit e96d0acdd9c521beba5e5078a33851707afbced4. Only index.html and sw.js were changed in Stable. The app/cache version identifiers match. Existing untracked owner documents in the Stable checkout were preserved.

## Gate 4 owner-approved exceptions and limitations

Physical Cash drawer activation and GCash-only non-activation were not tested; both are owner-approved exceptions and are not passes. Any resulting remediation is deferred; the attendant has physical keys. Printer transport acceptance passed with negotiated MTU 240, acknowledged 237-byte chunks and successful write callbacks. Other owner-reported physical acceptance and the tablet-only 12/12 passed in aggregate.

The MVP is browser-local with no backend/cloud sync. Stable and DEV share a web origin; separate browser profiles/devices remain the interim isolation method. JSON backup omits GCash proof images in IndexedDB; accepted for MVP. Do not treat code rollback as data rollback. These limits remain visible in ACCEPTANCE.md and the handover.

## Release operations

The owner verified an off-device JSON backup before deployment. For future releases, verify a fresh backup and application/cache pairing, preserve the prior Stable files, review the exact diff, obtain explicit approval before publishing, verify Pages build and live version/cache, and run owner-approved smoke checks. Restore the prior app files through a new Pages deployment if rollback is needed.

## Post-MVP work

Custom-domain status update (2026-12-15): Stable `lnd.rbcepres.com` now reports valid HTTPS and enforcement enabled; the live app and static assets return 200. Stable v16.5.10 and DEV .23 are unchanged. Runtime offline/PWA/origin-isolation browser checks and physical tablet acceptance remain open; retain the old PWA/data until they pass. See `CUSTOM_DOMAIN_MIGRATION.md`.

DEV .24 is published (commit `33930a0aba165d612305d83265b8627b55e29a46`, Pages deployment `8581014721` succeeded); .23 (`d470fd7bd550ef93b08d72c15466e0f7853dfcc6`) is the immediate rollback target. Live app and service-worker cache both report .24. Focused .24 physical acceptance is pending; the owner's previously passed .23 results remain accepted. Stable v16.5.10 and its working custom domain, DNS, and HTTPS remain unchanged. The custom-origin status and acceptance limits are in `CUSTOM_DOMAIN_MIGRATION.md`.
# DEV .33 correction release record — 2026-12-17

- Published candidate: `v16.5.12-dev.2.2.33`, source/deployment SHA `74742c3ecfe81e0ae416cd5ecbaac326160e4c9e`.
- Pages workflow `50018664129`: success. Pages deployment `8627311623`: success, environment URL https://rbcepres.github.io/laba-nice-day-demo-dev/.
- App, manifest and service-worker assets are byte-identical to candidate. Live version .33; worker cache `lnd-demo-dev-v16.5.12-dev.2.2.33`; manifest `Laba Nice Day DEV` / `LND DEV`, `./` start/scope and standalone display.
- Candidate safeguards: no schema/storage migration or data reset; invalid inventory state is shown as a non-destructive diagnostic. Previous published DEV .32 (`027adb771aacfadcbb90bb25b4c72898228909a1`) is preserved as immediate rollback. Stable v16.5.11 unchanged.
- Evidence: inventory engine 30/30; Playwright 154/154, one worker; live isolated Chrome smoke passed service-worker control, offline reload, and DEV/Stable origin storage separation. Physical acceptance remains pending.


## Stable v16.5.12 promotion readiness — backup is the only owner gate

**Target:** `https://lnd.rbcepres.com/`
**Stable baseline / rollback:** `8495c3e58cd8fe8e9dd8bbb6cf05bf9386c723bd` (v16.5.11).
**Accepted DEV source:** tested app `2b03a29c1e90e1016e4bf80b31f3209132c26915`; release `84d8e2b0bdfc090cd1de6a809cf6cf221525ec56`; docs checkpoint `d0d49de321fb6171c7c500af20ddb583798a6c9f`.

Owner confirmed physical .35 Sections A–D PASS. Accepted candidate regression evidence: 40/40 inventory-engine, 164/164 Playwright (one worker), and targeted persisted .11 upgrade 1/1. Stable normalization preserves its manifest identity, icons, branding/colors, custom-domain file and scope; removes DEV indicator/assets; and sets app/service-worker to v16.5.12 / `lnd-demo-v16.5.12`. Production-normalized local service-worker/offline smoke passed. Live production physical acceptance remains a post-deployment owner check and is not claimed.

**Hard gate before push:** owner must create a fresh backup from Stable Settings → Data Management → Export Backup, verify it is valid/non-empty, save a copy off-device and confirm it is accessible. Export JSON is unencrypted and sensitive. It omits GCash proof image blobs stored in IndexedDB. Do not clear/reset browser data or import DEV data.

After confirmation: publish only the reviewed Stable release commit to `main`; verify Pages deployment and live HTML/assets/hashes, app and SW versions, manifest, service-worker control/update, offline reload, and two-way DEV/Stable storage isolation. Preserve .11 rollback. Rollback changes application files only; never roll back business data. Owner production smoke remains required.


## Authentication activation deferral — separate candidate; Production still NO-GO

The frozen `.13` candidate and auth-compatible rollback remain unchanged. A separate auth-deferred candidate `v16.5.13-auth-deferred.1` uses immutable `release-config.js`; disabled mode retains Stable `.12` local PIN and role controls without new credential migration or recovery writes. This does not make original `.12` business rollback fully compatible with `.13` pricing/actual-use snapshots. Keep the verified auth-compatible rollback and emergency existing-order-only policy. Final automated results are 42/42 disabled and 47 Node + 208 browser enabled. Physical PWA acceptance, fresh verified off-device backup, co-owner window and exact final Stable approval remain outstanding. See `AUTH_ACTIVATION_DEFERRED_HANDOVER.md`.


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
