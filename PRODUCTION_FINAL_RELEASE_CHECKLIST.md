# v16.5.13 Production release checklist

**Current disposition: NO-GO.** Stable is unchanged. This checklist does not authorize a Stable deployment.

## Exact release artifacts

- Revised Production candidate: `v16.5.13-auth-deferred.2`, application and tests commit `d9a67fe6a8542704e9cee1dc02939603f9140876`, branch `release/v16.5.13-auth-deferred-final`, worktree `/Users/rcepres/LND/worktrees/lnd-v16.5.13-auth-deferred-final`.
- Candidate readiness documentation checkpoint: `2067d12792519671fe5c49ee4e3bf96b22525edd`.
- Owner-accepted DEV source baseline: `.23`, app commit `9edaa4e01af4f75f4c311d742e6ad0592a2b681e`. The candidate differs in release config, Production PWA identity/domain, version/cache metadata and asset-version query strings.
- Original frozen authentication-enabled candidate: `v16.5.13`, app commit `d4611941f0aa8928583a6959a5a0d0bed7bbfde0` (preserved unchanged).
- Temporary authentication-compatible recovery fallback: `v16.5.12-authcompat.1`, app commit `8d33bc2914558bf4d5cfec8bc0986815eb96392e` (preserved unchanged).
- Candidate local recovery bundle: `/Users/rcepres/LND/recovery/lnd-production-auth-deferred-2-final-20261226.bundle`, mode 0600, independently fetched and `git fsck --full` verified; SHA-256 `5e7e48fdea8e4e1069c20093691efd8a57488e0ef1fd40e5878b64fe1349671f`. Earlier non-overwriting bundle `/Users/rcepres/LND/recovery/lnd-production-auth-deferred-2-20261226.bundle` is also preserved. Encrypted off-device preservation remains outstanding.
- Combined local recovery bundle: `/Users/rcepres/LND/recovery/lnd-production-auth-deferred-2-plus-authcompat-20261226.bundle`, mode 0600, SHA-256 `9ea2857ed7797f60390147b846bb55c5c10642ca3e9e455ec62585c75d088d13`. Independently cloned from the bundle; both candidate `d9a67fe6a8542704e9cee1dc02939603f9140876` and rollback `8d33bc2914558bf4d5cfec8bc0986815eb96392e` objects were present and `git fsck --full` completed. This is still local and unencrypted; it does not satisfy off-device preservation.

## Verification and acceptance

- Owner accepted hosted DEV `.23`: version, Edit User/PIN reset, defaults, premium pricing, saved order/usage, data preservation and offline all PASS. Unaffected `.22` acceptance remains applicable.
- Authentication-disabled automated cumulative: 53/53 PASS, evidence `artifacts/tablet-ux/host-side-runs/20261226T015824Z-44700-auth-disabled`.
- Authentication-enabled automated: 47/47 Node and 219/219 Playwright PASS, evidence `artifacts/tablet-ux/host-side-runs/20261226T020436Z-46375-auth-enabled`.
- Exact same-origin upgrade/cache/rollback against `.12-authcompat.1`: 1/1 PASS, evidence `artifacts/tablet-ux/host-side-runs/20261226T020938Z-47718-rollback-compat`.
- The new query-qualified app assets prevent the candidate worker from serving its newer scripts to rollback HTML. Synthetic tests retained LocalStorage business snapshots, IndexedDB proof/merchant QR records, credential verification and role restrictions.
- Physical rollback/forward-recovery rehearsal: **NOT TESTED — owner-approved exception**. This is not a passed physical test. Automated rollback evidence and the recovery artifact/runbook remain.
- DEV `.23` physical acceptance is accepted. No additional physical business-rule retest is requested for unchanged app behavior. Release/install/cache observations remain subject to the coordinated post-deployment checks below.

## Required before Stable deployment

1. The shop owner and co-owner confirm the current shop is ready for an upgrade and select a maintenance window.
2. Immediately before the window, the shop owner exports a fresh business-data JSON backup from the live Stable app. Allow about 10–15 minutes; use the shop tablet and its normal browser/PWA profile. In the app, open **Settings → Data Management → Export Backup**. Wait for the download, then use the tablet's Files/Downloads view to confirm a new, non-empty JSON file with the current time. Do not edit it or send it through chat. Transfer it to an owner-controlled encrypted off-device location and confirm the copy is present and readable there; a separate phone or computer is sufficient, and Mac/USB access is not required if an approved encrypted transfer method is available. Keep the backup confidential because exports can contain credential verifiers. If no encrypted off-device destination is available, stop before deployment.
3. State the backup limitations before proceeding: JSON excludes GCash proof images in IndexedDB and the merchant GCash QR image. Existing same-origin media must survive the update; the JSON file alone cannot restore it.
4. Confirm the candidate, recovery artifact, publication target, stop conditions and rollback runbook with the owner. Obtain explicit release-specific Stable deployment approval.
5. Record the exact deployment and recovery artifacts used. Preserve the current Stable application and all live browser data.

Before the maintenance window, verify that any existing merchant QR image is visible in the app and that existing GCash proof images can be opened from their payment records. This is a preservation check, not an export: the media remains in same-origin IndexedDB. During upgrade and recovery, do not clear site data, remove/reinstall the PWA, switch origins, or import a backup. After the update, verify the same QR and proof images remain available. If either is missing, stop; the JSON export cannot restore it. No reset or restore rehearsal is permitted on the live tablet.

## Deployment verification and stop conditions

Stop and restore the prior application code only through the reviewed application rollback procedure if any of these occur: unexpected version/cache identity; service worker does not update and control the app; the app fails to reload offline after being installed/cached; sign-in or existing role restrictions change; existing orders, payment history, inventory snapshots or media are missing or interpreted incorrectly; or the live app reports save failure. Do not clear site data or restore an old data backup as an application rollback.

After an authorized deployment, verify the exact app/version and service-worker cache, manifest/Production domain, existing user sign-in and roles, existing records and media, expected order/stock values, and offline reload. Check DEV and Stable remain isolated. Record findings separately from automated test results.

## Emergency rollback policy

Prioritize forward recovery to `.13`. While using `.12-authcompat.1`, continue only existing-order operations verified on the recovery build. Normally pause new order creation because `.12` has older pricing behavior. If recovery is delayed and new orders become operationally necessary, get explicit owner authorization to use `.12` pricing and tell the co-owner and attendants about the limitation before proceeding. Track recovery-period orders with existing records or shop procedures. Preserve every historical price, payment, inventory snapshot and audit record; do not reprice those orders on forward recovery.

## Final owner gate

Stable remains NO-GO until the fresh verified off-device backup, co-owner/maintenance coordination and explicit release-specific deployment approval are confirmed. No Stable deployment has occurred.
