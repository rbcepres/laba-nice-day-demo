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

## Deployment completed — 2026-12-19

Owner-confirmed backup gate satisfied before push. Stable commit `141ff414aa28b8f094eb7c9832f4ed8a8b1edd7c` deployed successfully in Pages run `50440786651`. Production origin and all app asset hashes match the release commit; version/cache are v16.5.12 / `lnd-demo-v16.5.12`. Manifest identity/scope/start URL, HTTPS, custom domain, stable icons/branding and CNAME are preserved. Isolated Chrome verified controlling service worker, offline reload and no shared localStorage between Stable and DEV. No application or business data import/reset occurred. Gate still open: owner physical production smoke confirmation.
