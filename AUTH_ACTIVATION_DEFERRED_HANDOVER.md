# Authentication activation deferral — candidate handover

Date: 2026-12-25

## Disposition

Production remains **NO-GO**. No Stable deployment or shared DEV publication occurred. The frozen `v16.5.13` candidate (`d4611941f0aa8928583a6959a5a0d0bed7bbfde0`), accepted DEV `.21` (`a4d528b4d4cf0b3d0d3eee9c52a6bd4637ff1949`), and authentication-compatible rollback (`8d33bc2914558bf4d5cfec8bc0986815eb96392e`) are unchanged.

The separate candidate is `v16.5.13-auth-deferred.1`, cache `lnd-demo-v16.5.13-auth-deferred-1`. Its auth-off configuration is the immutable, code-controlled `release-config.js` setting `authenticationEnabled: false`; there is no application Settings toggle. The same retained implementation can be tested with `true` in the isolated test server only.

## Authentication behavior and security boundary

The earlier Stable `.12` application already had local PIN sign-in, user identities, role checks, scoped approval PINs for consequential actions, settings access restrictions, and actor/approver attribution. The `.13` authentication addition introduced the new PIN verifier/enrollment and migration, PBKDF2 verification, new session/lockout/recovery behavior, enhanced user credential flows, and new scoped approval APIs. These are separate from the existing `.12` controls.

With authentication disabled, the candidate skips the `.13` auth startup and `local-auth.js` path, so it does not migrate verifier records, request new PIN enrollment, write recovery verifiers, or enable the new auth settings and recovery controls. It retains the `.12` local PIN login and role/security boundaries. Existing `.12` PIN sign-in still applies; “disabled” means new `.13` authentication activation is deferred, not that the app runs without its existing access controls. A compatibility bridge for candidate-only inventory reset approval uses the old approver dialog and role map, verifies the action permission at the boundary, records actor/approver IDs, and consumes approval once. It is not a user bypass.

With authentication enabled, the existing `.13` implementation remains available without edits to its verifier or policy. Automated coverage exercises migration, sessions, lockouts, owner recovery/rotation, account switching, user-role boundaries, backup secrecy, scoped approval attribution and disabled-to-enabled activation against synthetic persisted business records.

## Branch and storage

- Branch: `feature/v16.5.13-auth-activation-flag`
- Worktree: `/Users/rcepres/LND/worktrees/lnd-v16.5.13-auth-activation-flag`
- Base: frozen `.13` app commit `d4611941f0aa8928583a6959a5a0d0bed7bbfde0`
- Git common directory: `/Users/rcepres/LND/laba-nice-day-demo/.git`
- Local automated-test origin: `127.0.0.1:4176`; the physical acceptance origin/port `4174` is untouched.
- Synthetic Stable fixture: `/Users/rcepres/LND/worktrees/lnd-stable-v16.5.12-regression`.

The branch is isolated from the frozen candidate, rollback worktree and UX-MODAL-01 worktree. Implementation/test checkpoint: `3cf9e56007d25eb6fe15680461bff8362fe16eb8`. The worktree’s Git common directory is persistent. A mode-0600 bundle is stored at `/Users/rcepres/LND/recovery/lnd-v16.5.13-auth-deferred-20261225.bundle`; `git bundle verify` passed and its explicit feature ref was restored into an independent temporary Git database, where the exact commit resolved and `git fsck --full --no-reflogs` passed. Bundle SHA-256: `81cba3ff38bbeab5a67806ea74f9ac651677b8ee32b12156b21a6452874cb259`.

The three final stage evidence directories are also archived at `/Users/rcepres/LND/recovery/lnd-auth-deferred-verification-20261225.tar.gz` (SHA-256 `520fce200529cda56f0cc7843014bfd1bf7c7e4383d0898058c30c08597824e2`). This is an independent local copy on the same Mac, not off-device protection. No remote push was made because current remote deployment triggers were not freshly verified. Encrypted off-device preservation remains outstanding under the existing project policy.

## Fresh automated verification

All runs used the managed Chrome workflow, one Playwright worker, fresh synthetic browser contexts, and an invocation-owned sandboxed Chrome with a unique profile and dynamic loopback CDP port.

- Authentication-mode smoke: **4/4 PASS**, evidence `artifacts/tablet-ux/host-side-runs/20261225T111136Z-56463-auth-smoke`.
- Authentication disabled focused suite: **42/42 PASS**, final evidence `artifacts/tablet-ux/host-side-runs/20261225T112756Z-60105-auth-disabled`.
- Authentication enabled Node suites: **47/47 PASS**; cumulative browser regression: **208/208 PASS**, final evidence `artifacts/tablet-ux/host-side-runs/20261225T112854Z-60401-auth-enabled`.
- The final cumulative suite covers synthetic `.12` upgrade/worker/cache/offline paths, the exact new candidate ID, pricing and inventory, payments, authentication and role-sensitive operations. Browser evidence is distinct from physical acceptance.

An initial full run exposed a stale visible version string after offline reload; the header and auth banner were then wired to the immutable release ID and the final suite passed. An earlier disabled test used the wrong synthetic legacy attendant PIN and was corrected to the recorded `.12` fixture PIN. Neither issue changed a business rule or weakened an assertion.

## Rollback and Production limits

Deferring new authentication removes the new-verifier migration as an expected blocker for old-code sign-in, but it does **not** make unrestricted rollback to the original `.12` business application safe. `.12` does not reproduce `.13` integrated consumable pricing and cannot edit all newer actual-use/pricing snapshots. Keep the authentication-compatible rollback artifact and its evidence. During emergency rollback, follow the approved policy: use only operations verified against existing orders; normally pause new order creation; prioritize forward recovery; allow temporary `.12` pricing only with explicit owner authorization and co-owner/attendant notice; keep rollback-period orders at their recorded prices.

The changed candidate still requires focused physical PWA acceptance on separate Android hardware with synthetic data: existing legacy PIN sign-in without new enrollment, role/approval boundaries, existing data/prices/stock, post-upgrade synthetic records, IndexedDB proof/merchant QR media, service-worker update, offline reload, supported existing-order operations during rollback and forward recovery. Do not repeat unaffected `.21` acceptance. No physical results are claimed here.

Production remains NO-GO pending physical acceptance, a fresh verified off-device business-data backup with the JSON media exclusions disclosed, co-owner maintenance coordination, post-backup verification and explicit release-specific Stable approval. No live shop data or public Stable was used.

## UX-MODAL-01 and exclusions

All 38 refined Option B decisions and the implementation matrix remain recorded in `UX-MODAL-01_OWNER_DECISION_DETAILS.md` and `UX-MODAL-01_IMPLEMENTATION_PLAN.md`. The previous pause on modal kickoff applied only until this auth-deferred baseline was established and automated-verified. The isolated modal worktree remains on provisional base `d4611941f0aa8928583a6959a5a0d0bed7bbfde0` with test harness only; it must be reconciled with this candidate before implementation continues. No modal UI changes were made in this worktree. G01 remains the next authorized implementation group once this candidate is checkpointed. Both auth configurations must remain in G05 regression. No modal changes belong in the Production candidate.

INT-02 remains paused. No unrelated infrastructure, global tooling, shared DEV, Stable or live shop data was changed.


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
