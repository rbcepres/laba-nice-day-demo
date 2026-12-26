import { test, expect } from '@playwright/test';

// These tests replace the release config per scenario. A service worker would
// cache the default auth-off file and hide the test route on reload; worker
// update/offline behavior remains covered by the cumulative PWA regressions.
test.use({ serviceWorkers: 'block' });

const key = 'lndPublicDemo';
const enabledConfig = `window.LND_RELEASE_CONFIG = Object.freeze({ candidateId: 'test-auth-enabled', authenticationEnabled: true });`;

async function openWithAuthMode(page, enabled) {
  await page.route('**/release-config.js*', route => route.fulfill({
    status: 200,
    contentType: 'text/javascript',
    body: enabled ? enabledConfig : `window.LND_RELEASE_CONFIG = Object.freeze({ candidateId: 'v16.5.13-auth-deferred.2', authenticationEnabled: false });`
  }));
  await page.setViewportSize({ width: 1097, height: 634 });
  await page.goto('/');
  await page.waitForFunction(k => !!localStorage.getItem(k), key);
}

async function signInLegacyOwner(page) {
  const overlay = page.locator('#authOverlay');
  await expect(overlay).toBeVisible();
  await page.locator('#authUserList [data-auth-user="owner"]').click();
  await page.locator('#authPin').fill('5678');
  await page.locator('#authSignIn').click();
  await expect(overlay).toBeHidden();
}

async function seedPersistedV6MixedCredentials(page) {
  await page.evaluate(async k => {
    const state = JSON.parse(localStorage.getItem(k));
    const hash = async pin => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin)))].map(v => v.toString(16).padStart(2, '0')).join('');
    const credential = async (pin, seed) => {
      const salt = Uint8Array.from({ length: 16 }, (_, index) => (seed + index) & 255);
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
      const verifier = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, key, 256));
      const encode = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
      return { version: 1, algorithm: 'PBKDF2-HMAC-SHA-256', iterations: 600000, salt: encode(salt), verifier: encode(verifier) };
    };
    const migratedCredential = await credential('654321', 17);
    const enhancedOnlyCredential = await credential('234567', 41);
    const legacyOwnerPin = await hash('5678');
    state.authDefaultsVersion = 6;
    state.authBootstrapRequired = false;
    state.users = [
      { id: 'migrated-owner', name: 'Synthetic Migrated Owner', role: 'owner', active: true, credential: migratedCredential, legacyPinHash: legacyOwnerPin, pinSetupRequired: false, mustChangePin: false, authFailures: 0, authLockLevel: 0, authLockedUntil: 0 },
      { id: 'enhanced-attendant', name: 'Synthetic New Attendant', role: 'attendant', active: true, credential: enhancedOnlyCredential, pinSetupRequired: false, mustChangePin: false, authFailures: 0, authLockLevel: 0, authLockedUntil: 0 },
      { id: 'legacy-owner', name: 'Synthetic Legacy Owner', role: 'owner', active: true, pinHash: await hash('7890') }
    ];
    state.transactions = [{ id: 'synthetic-auth-record', total: 205, payments: [{ paymentId: 'synthetic-auth-payment', amount: 100 }], loads: [{ id: 'synthetic-auth-load', consumablePricing: { version: 2, servicePriceSnapshot: 205, supplies: [{ productId: 'synthetic-detergent', actualQuantity: 70 }] } }] }];
    state.session = { userId: null, shiftStart: null, shiftUserId: null, locked: true };
    localStorage.setItem(k, JSON.stringify(state));
  }, key);
  await page.reload();
}

test('auth-disabled release retains Stable .12 PIN and role behavior without enhanced auth writes', async ({ page }) => {
  await openWithAuthMode(page, false);
  await expect(page.locator('#authOverlay')).toBeVisible();
  const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(before.users.some(user => user.pinHash)).toBeTruthy();
  expect(before.users.some(user => user.credential || user.legacyPinHash)).toBeFalsy();
  expect(before.users.some(user => user.pinSetupRequired)).toBeFalsy();
  expect(before.authDefaultsVersion).toBe(5);
  expect(await page.evaluate(() => window.lndLocalAuthCrypto)).toBeUndefined();
  await signInLegacyOwner(page);
  const ownerAccess = await page.evaluate(() => ({
    owner: window.currentUser()?.role,
    configureInventory: window.hasPermission('inventory.configure'),
    resetInventory: window.hasPermission('inventory.reset'),
    appReset: window.hasPermission('app.reset'),
    config: window.LND_RELEASE_CONFIG
  }));
  expect(ownerAccess.owner).toBe('owner');
  expect(ownerAccess.configureInventory).toBe(true);
  expect(ownerAccess.resetInventory).toBe(true);
  expect(ownerAccess.appReset).toBe(false); // Stable .12 reserves application reset for Sys Admin.
  expect(ownerAccess.config.authenticationEnabled).toBe(false);
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await expect(page.locator('#authRecoveryStart')).toBeHidden();
  const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(stored.users.some(user => user.credential || user.legacyPinHash || user.recoveryVerifier)).toBeFalsy();
  expect(stored.users.some(user => user.pinHash)).toBeTruthy();
  expect(stored.authDefaultsVersion).toBe(5);
  expect(await page.getByText(/Authentication enabled|Disable authentication/i).count()).toBe(0);
  await page.locator('#authOverlay').evaluate(node => node.style.display = 'flex');
  await page.locator('#authUserList [data-auth-user="staff"]').click();
  await page.locator('#authPin').fill('1234');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  expect(await page.evaluate(() => ({
    role: window.currentUser()?.role,
    inventoryConfigure: window.hasPermission('inventory.configure'),
    appReset: window.hasPermission('app.reset')
  }))).toEqual({ role: 'attendant', inventoryConfigure: false, appReset: false });
});

test('enabled configuration retains migration and enhanced authentication path', async ({ page }) => {
  await openWithAuthMode(page, true);
  await page.evaluate(async k => {
    const state = JSON.parse(localStorage.getItem(k));
    const pinHash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('5678')))].map(v => v.toString(16).padStart(2, '0')).join('');
    const owner = state.users.find(user => user.id === 'owner');
    owner.pinHash = pinHash; owner.active = true; owner.role = 'owner';
    delete owner.credential; delete owner.legacyPinHash; owner.pinSetupRequired = false;
    state.authDefaultsVersion = 5; state.authBootstrapRequired = false;
    state.session = { userId: null, shiftUserId: null, shiftStart: null, locked: true };
    localStorage.setItem(k, JSON.stringify(state));
  }, key);
  await page.reload();
  const state = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const owner = state.users.find(user => user.id === 'owner');
  expect(state.authDefaultsVersion).toBe(6);
  expect(owner.pinSetupRequired).toBe(true);
  expect(owner.legacyPinHash).toMatch(/^[a-f0-9]{64}$/);
  expect(owner.pinHash).toBeUndefined();
  expect(await page.evaluate(() => !!window.lndLocalAuthCrypto)).toBe(true);
  expect(await page.evaluate(() => window.LND_RELEASE_CONFIG.authenticationEnabled)).toBe(true);
});


test('disabled compatibility approval keeps candidate destructive actions behind Stable .12 role checks', async ({ page }) => {
  await openWithAuthMode(page, false);
  await page.evaluate(async k => {
    const state = JSON.parse(localStorage.getItem(k));
    const managerHash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('2222')))].map(v => v.toString(16).padStart(2, '0')).join('');
    state.users.push({ id: 'synthetic-manager', name: 'Synthetic Manager', role: 'manager', active: true, pinHash: managerHash });
    state.session = { userId: 'owner', shiftUserId: 'owner', shiftStart: Date.now(), locked: false };
    localStorage.setItem(k, JSON.stringify(state));
  }, key);
  await page.reload();

  await page.evaluate(() => { window.__approvalResult = window.lndFreshApproval('inventory.reset', 'Reset inventory'); });
  await expect(page.locator('#approvalUser')).toBeVisible();
  await page.locator('#approvalUser').selectOption('synthetic-manager');
  await page.locator('#approvalPass').fill('2222');
  await page.locator('#approvalOk').click();
  expect(await page.evaluate(async () => await window.__approvalResult)).toBeNull();

  await page.evaluate(() => { window.__approvalResult = window.lndFreshApproval('inventory.reset', 'Reset inventory'); });
  await expect(page.locator('#approvalUser')).toBeVisible();
  await page.locator('#approvalUser').selectOption('owner');
  await page.locator('#approvalPass').fill('5678');
  await page.locator('#approvalOk').click();
  const grant = await page.evaluate(async () => await window.__approvalResult);
  expect(grant.actorId).toBe('owner');
  expect(grant.approverId).toBe('owner');
  expect(await page.evaluate(g => window.lndRecordApproval(g), grant)).toBe(true);
  expect(await page.evaluate(g => window.lndRecordApproval(g), grant)).toBe(false);
  expect(await page.evaluate(() => window.currentUser()?.id)).toBe('owner');
});

test('disabled-to-enabled activation migrates synthetic auth state without altering business records', async ({ page, browser }) => {
  let enabled = false;
  await page.route('**/release-config.js*', route => route.fulfill({
    status: 200,
    contentType: 'text/javascript',
    body: enabled ? enabledConfig : `window.LND_RELEASE_CONFIG = Object.freeze({ candidateId: 'test-auth-disabled', authenticationEnabled: false });`
  }));
  await page.goto('/');
  await page.waitForFunction(k => !!localStorage.getItem(k), key);
  await page.evaluate(async k => {
    const state = JSON.parse(localStorage.getItem(k));
    const pinHash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('5678')))].map(v => v.toString(16).padStart(2, '0')).join('');
    const owner = state.users.find(user => user.id === 'owner');
    owner.pinHash = pinHash; owner.active = true; owner.role = 'owner';
    delete owner.credential; delete owner.legacyPinHash; owner.pinSetupRequired = false;
    state.authDefaultsVersion = 5; state.authBootstrapRequired = false;
    state.session = { userId: null, shiftUserId: null, shiftStart: null, locked: true };
    localStorage.setItem(k, JSON.stringify(state)); window.showLogin?.();
  }, key);
  await signInLegacyOwner(page);
  await page.evaluate(k => {
    const state = JSON.parse(localStorage.getItem(k));
    state.transactions = [{ id: 'synthetic-auth-activation-order', total: 205, loads: [{ id: 'synthetic-load', detergent: { productId: 'synthetic-detergent', qty: 70 }, fabcon: { source: 'customer' }, inventoryDeduction: { plan: [{ productId: 'synthetic-detergent', qty: 70 }] } }], payments: [{ paymentId: 'synthetic-payment', method: 'cash', amount: 100 }] }];
    state.inventory.products = state.inventory.products || [];
    state.inventory.products.push({ id: 'synthetic-detergent', name: 'Synthetic detergent', unit: 'mL', stock: 1000 });
    localStorage.setItem(k, JSON.stringify(state));
  }, key);
  const savedSyntheticState = await page.evaluate(k => localStorage.getItem(k), key);
  enabled = true;
  const upgradedContext = await browser.newContext();
  try {
    await upgradedContext.addInitScript(({ storageKey, serialized }) => localStorage.setItem(storageKey, serialized), { storageKey: key, serialized: savedSyntheticState });
    const upgradedPage = await upgradedContext.newPage();
    await upgradedPage.route('**/release-config.js*', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: enabledConfig }));
    await upgradedPage.goto('/');
    await upgradedPage.waitForFunction(k => JSON.parse(localStorage.getItem(k)).authDefaultsVersion === 6, key);
    const migrated = await upgradedPage.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const owner = migrated.users.find(user => user.id === 'owner');
  expect(owner.pinSetupRequired).toBe(true);
  expect(owner.legacyPinHash).toMatch(/^[a-f0-9]{64}$/);
  expect(owner.credential).toBeUndefined();
  expect(migrated.transactions).toHaveLength(1);
  expect(migrated.transactions[0].total).toBe(205);
  expect(migrated.transactions[0].loads[0].inventoryDeduction.plan[0].qty).toBe(70);
  expect(migrated.transactions[0].payments[0].amount).toBe(100);
  } finally { await upgradedContext.close(); }
});

test('disabled release verifies persisted .21 and .12 credential formats without migration or downgrade', async ({ page }) => {
  await openWithAuthMode(page, false);
  await seedPersistedV6MixedCredentials(page);
  const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(before.authDefaultsVersion).toBe(6);
  expect(await page.evaluate(() => window.lndLocalAuthCrypto)).toBeUndefined();
  expect(await page.evaluate(() => window.LND_RELEASE_CONFIG.authenticationEnabled)).toBe(false);
  await expect(page.locator('#authOverlay')).toBeVisible();
  await expect(page.locator('#authRecoveryStart')).toBeHidden();

  await page.locator('#authUserList [data-auth-user="migrated-owner"]').click();
  await page.locator('#authPin').fill('5678'); // Old hash must not override a present PBKDF2 verifier.
  await page.locator('#authSignIn').click();
  await expect(page.locator('#toast')).toContainText('Incorrect PIN');
  await expect(page.locator('#authOverlay')).toBeVisible();
  await expect.poll(() => page.evaluate(k => JSON.parse(localStorage.getItem(k)).users.find(user => user.id === 'migrated-owner').authFailures, key)).toBe(1);
  await page.locator('#authPin').fill('654321');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  expect(await page.evaluate(() => ({ role: window.currentUser()?.role, inventoryReset: window.hasPermission('inventory.reset'), appReset: window.hasPermission('app.reset') })))
    .toEqual({ role: 'owner', inventoryReset: true, appReset: false });
  const approval = await page.evaluate(async () => ({ ok: await window.validateApprovalPin('654321', 'inventory.reset', 'migrated-owner'), name: window._approvalBy, id: window._lndLegacyApproverId }));
  expect(approval).toEqual({ ok: true, name: 'Synthetic Migrated Owner', id: 'migrated-owner' });
  const after = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(after.authDefaultsVersion).toBe(6);
  expect(after.users.find(user => user.id === 'migrated-owner').credential).toEqual(before.users.find(user => user.id === 'migrated-owner').credential);
  expect(after.users.find(user => user.id === 'migrated-owner').legacyPinHash).toBe(before.users.find(user => user.id === 'migrated-owner').legacyPinHash);
  expect(after.users.find(user => user.id === 'migrated-owner').pinHash).toBeUndefined();
  expect(after.transactions).toEqual(before.transactions);
});

test('enabled-to-disabled transition preserves and accepts an enhanced credential without changing records', async ({ page }) => {
  await openWithAuthMode(page, true);
  await seedPersistedV6MixedCredentials(page);
  const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  await page.evaluate(() => { state.session = { userId: null, shiftUserId: null, shiftStart: null, locked: true }; localStorage.setItem('lndPublicDemo', JSON.stringify(state)); });
  await page.route('**/release-config.js*', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: `window.LND_RELEASE_CONFIG = Object.freeze({ candidateId: 'v16.5.13-auth-deferred.2', authenticationEnabled: false });` }));
  await page.reload();
  expect(await page.evaluate(() => window.LND_RELEASE_CONFIG.authenticationEnabled)).toBe(false);
  await page.locator('#authUserList [data-auth-user="migrated-owner"]').click();
  await page.locator('#authPin').fill('654321');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  const after = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(after.users.find(user => user.id === 'migrated-owner').credential).toEqual(before.users.find(user => user.id === 'migrated-owner').credential);
  expect(after.users.find(user => user.id === 'migrated-owner').legacyPinHash).toEqual(before.users.find(user => user.id === 'migrated-owner').legacyPinHash);
  expect(after.transactions).toEqual(before.transactions);
});

test('disabled compatibility approval verifies the selected enhanced credential and retains its lockout protection', async ({ page }) => {
  await openWithAuthMode(page, false);
  await seedPersistedV6MixedCredentials(page);
  await page.evaluate(() => { state.session = { userId: 'migrated-owner', shiftUserId: 'migrated-owner', shiftStart: Date.now(), locked: false }; localStorage.setItem('lndPublicDemo', JSON.stringify(state)); });
  await page.reload();
  await page.evaluate(() => { window.__approvalResult = window.lndFreshApproval('inventory.reset', 'Reset stock'); });
  await expect(page.locator('#approvalUser')).toBeVisible();
  await page.locator('#approvalUser').selectOption('migrated-owner');
  await page.locator('#approvalPass').fill('111111');
  await page.locator('#approvalOk').click();
  await expect.poll(() => page.evaluate(k => JSON.parse(localStorage.getItem(k)).users.find(user => user.id === 'migrated-owner').authFailures, key)).toBe(1);
  await page.locator('#approvalPass').fill('654321');
  await page.locator('#approvalOk').click();
  const grant = await page.evaluate(async () => await window.__approvalResult);
  expect(grant).toMatchObject({ actorId: 'migrated-owner', approverId: 'migrated-owner' });
  const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(stored.users.find(user => user.id === 'migrated-owner').authFailures).toBe(0);
  expect(stored.users.find(user => user.id === 'migrated-owner').credential).toBeTruthy();
});

test('auth-disabled Edit User opens, preserves unchanged enhanced credentials, and keeps owner role limits', async ({ page }) => {
  await openWithAuthMode(page, false);
  await seedPersistedV6MixedCredentials(page);
  await page.evaluate(() => { state.session = { userId: 'migrated-owner', shiftUserId: 'migrated-owner', shiftStart: Date.now(), locked: false }; localStorage.setItem('lndPublicDemo', JSON.stringify(state)); });
  await page.reload();
  const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="access"]').click();
  await page.locator('[data-user-edit="enhanced-attendant"]').click();
  await expect(page.locator('#ueName')).toBeVisible();
  await expect(page.locator('#ueName')).toHaveValue('Synthetic New Attendant');
  await expect(page.locator('#uePin')).toBeVisible();
  const roleOptions = await page.locator('#ueRole option').evaluateAll(nodes => nodes.map(node => node.value));
  expect(roleOptions).toEqual(['manager', 'attendant']);
  await page.locator('#ueName').fill('Synthetic Edited Attendant');
  await page.locator('#ueSave').click();
  await expect(page.locator('#toast')).toContainText('User updated');
  const after = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(after.users.find(user => user.id === 'enhanced-attendant').name).toBe('Synthetic Edited Attendant');
  expect(after.users.find(user => user.id === 'enhanced-attendant').role).toBe('attendant');
  expect(after.users.find(user => user.id === 'enhanced-attendant').credential).toEqual(before.users.find(user => user.id === 'enhanced-attendant').credential);
  expect(after.users.find(user => user.id === 'migrated-owner').credential).toEqual(before.users.find(user => user.id === 'migrated-owner').credential);
});

test('auth-disabled legacy Edit User PIN reset preserves SHA-256 format and permits sign-in with the new PIN', async ({ page }) => {
  await openWithAuthMode(page, false);
  await seedPersistedV6MixedCredentials(page);
  await page.evaluate(() => { state.session = { userId: 'legacy-owner', shiftUserId: 'legacy-owner', shiftStart: Date.now(), locked: false }; localStorage.setItem('lndPublicDemo', JSON.stringify(state)); });
  await page.reload();
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="access"]').click();
  await page.locator('[data-user-edit="legacy-owner"]').click();
  await expect(page.locator('#ueName')).toBeVisible();
  await expect(page.locator('#ueRole option')).toHaveCount(1);
  await expect(page.locator('#ueRole')).toHaveValue('owner');
  await page.locator('#uePin').fill('789012');
  await page.locator('#ueSave').click();
  await expect(page.locator('#toast')).toContainText('User updated');
  const reset = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(reset.users.find(user => user.id === 'legacy-owner').pinHash).toMatch(/^[a-f0-9]{64}$/);
  expect(reset.users.find(user => user.id === 'legacy-owner').credential).toBeUndefined();
  expect(reset.users.find(user => user.id === 'legacy-owner').role).toBe('owner');
  expect(reset.users.find(user => user.id === 'legacy-owner').pinSetupRequired).not.toBe(true);
  await page.evaluate(() => { state.session = { userId: null, shiftUserId: null, shiftStart: null, locked: true }; localStorage.setItem('lndPublicDemo', JSON.stringify(state)); });
  await page.reload();
  await page.locator('#authUserList [data-auth-user="legacy-owner"]').click();
  await page.locator('#authPin').fill('7890');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#toast')).toContainText('Incorrect PIN');
  await page.locator('#authPin').fill('789012');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  expect(await page.evaluate(() => window.currentUser()?.id)).toBe('legacy-owner');
});

test('auth-disabled attendant cannot access Edit User controls', async ({ page }) => {
  await openWithAuthMode(page, false);
  await seedPersistedV6MixedCredentials(page);
  await page.evaluate(() => { state.session = { userId: 'enhanced-attendant', shiftUserId: 'enhanced-attendant', shiftStart: Date.now(), locked: false }; localStorage.setItem('lndPublicDemo', JSON.stringify(state)); });
  await page.reload();
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await expect(page.locator('#usersAccessSection')).toBeHidden();
  expect(await page.locator('[data-user-edit]:visible').count()).toBe(0);
});

test('auth-disabled Edit User reset keeps a migrated account in enhanced credential format', async ({ page }) => {
  await openWithAuthMode(page, false);
  await seedPersistedV6MixedCredentials(page);
  await page.evaluate(() => { state.session = { userId: 'migrated-owner', shiftUserId: 'migrated-owner', shiftStart: Date.now(), locked: false }; localStorage.setItem('lndPublicDemo', JSON.stringify(state)); });
  await page.reload();
  const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="access"]').click();
  await page.locator('[data-user-edit="enhanced-attendant"]').click();
  await expect(page.locator('#ueName')).toBeVisible();
  await page.locator('#uePin').fill('876543');
  await page.locator('#ueSave').click();
  await expect(page.locator('#toast')).toContainText('User updated');
  const reset = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(reset.users.find(user => user.id === 'enhanced-attendant').credential).toMatchObject({ algorithm: 'PBKDF2-HMAC-SHA-256', iterations: 600000 });
  expect(reset.users.find(user => user.id === 'enhanced-attendant').credential.verifier).not.toBe(before.users.find(user => user.id === 'enhanced-attendant').credential.verifier);
  expect(reset.users.find(user => user.id === 'enhanced-attendant').pinHash).toBeUndefined();
  expect(reset.users.find(user => user.id === 'enhanced-attendant').recoveryVerifier).toBeUndefined();
  expect(reset.users.find(user => user.id === 'migrated-owner').credential).toEqual(before.users.find(user => user.id === 'migrated-owner').credential);
  await page.evaluate(() => { state.session = { userId: null, shiftUserId: null, shiftStart: null, locked: true }; localStorage.setItem('lndPublicDemo', JSON.stringify(state)); });
  await page.reload();
  await page.locator('#authUserList [data-auth-user="enhanced-attendant"]').click();
  await page.locator('#authPin').fill('876543');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  expect(await page.evaluate(() => window.currentUser()?.id)).toBe('enhanced-attendant');
});

test('disabled release signs in enhanced-created and legacy accounts with their own role boundaries', async ({ page }) => {
  await openWithAuthMode(page, false);
  await seedPersistedV6MixedCredentials(page);
  await page.locator('#authUserList [data-auth-user="enhanced-attendant"]').click();
  await page.locator('#authPin').fill('234567');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  expect(await page.evaluate(() => ({ role: window.currentUser()?.role, inventoryView: window.hasPermission('inventory.view'), inventoryConfigure: window.hasPermission('inventory.configure'), reset: window.hasPermission('inventory.reset') })))
    .toEqual({ role: 'attendant', inventoryView: true, inventoryConfigure: false, reset: false });

  await page.evaluate(() => { state.session = { userId: null, shiftStart: null, shiftUserId: null, locked: true }; localStorage.setItem('lndPublicDemo', JSON.stringify(state)); });
  await page.reload();
  await page.locator('#authUserList [data-auth-user="legacy-owner"]').click();
  await page.locator('#authPin').fill('7890');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  expect(await page.evaluate(() => ({ role: window.currentUser()?.role, reset: window.hasPermission('inventory.reset') }))).toEqual({ role: 'owner', reset: true });
  const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(stored.authDefaultsVersion).toBe(6);
  expect(stored.users.find(user => user.id === 'enhanced-attendant').credential).toMatchObject({ algorithm: 'PBKDF2-HMAC-SHA-256', iterations: 600000 });
  expect(stored.users.find(user => user.id === 'legacy-owner').pinHash).toMatch(/^[a-f0-9]{64}$/);
  expect(stored.users.find(user => user.id === 'legacy-owner').credential).toBeUndefined();
});

test('disabled release continues existing lockout protection for enhanced credentials', async ({ page }) => {
  await openWithAuthMode(page, false);
  await seedPersistedV6MixedCredentials(page);
  await page.locator('#authUserList [data-auth-user="migrated-owner"]').click();
  for (let attempt = 0; attempt < 5; attempt++) {
    await page.locator('#authPin').fill('000000');
    await page.locator('#authSignIn').click();
    if (attempt < 4) await expect.poll(() => page.evaluate(k => JSON.parse(localStorage.getItem(k)).users.find(user => user.id === 'migrated-owner').authFailures, key)).toBe(attempt + 1);
    else await expect.poll(() => page.evaluate(k => JSON.parse(localStorage.getItem(k)).users.find(user => user.id === 'migrated-owner').authLockLevel, key)).toBe(1);
  }
  const locked = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).users.find(user => user.id === 'migrated-owner'), key);
  expect(locked.authFailures).toBe(0);
  expect(locked.authLockLevel).toBe(1);
  expect(locked.authLockedUntil).toBeGreaterThan(Date.now());
  await page.locator('#authPin').fill('654321');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeVisible();
});

test('disabled-to-enabled activation preserves already migrated credentials and business records', async ({ page, browser }) => {
  let enabled = false;
  await page.route('**/release-config.js*', route => route.fulfill({
    status: 200,
    contentType: 'text/javascript',
    body: enabled ? enabledConfig : `window.LND_RELEASE_CONFIG = Object.freeze({ candidateId: 'test-auth-disabled', authenticationEnabled: false });`
  }));
  await page.goto('/');
  await page.waitForFunction(k => !!localStorage.getItem(k), key);
  await seedPersistedV6MixedCredentials(page);
  await page.locator('#authUserList [data-auth-user="migrated-owner"]').click();
  await page.locator('#authPin').fill('654321');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  const serialized = await page.evaluate(k => localStorage.getItem(k), key);
  enabled = true;
  const activated = await browser.newContext();
  try {
    await activated.addInitScript(({ storageKey, data }) => localStorage.setItem(storageKey, data), { storageKey: key, data: serialized });
    const activatedPage = await activated.newPage();
    await activatedPage.route('**/release-config.js*', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: enabledConfig }));
    await activatedPage.goto('/');
    const state = await activatedPage.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    expect(state.authDefaultsVersion).toBe(6);
    expect(state.users.find(user => user.id === 'migrated-owner').credential).toEqual(JSON.parse(serialized).users.find(user => user.id === 'migrated-owner').credential);
    expect(state.transactions).toEqual(JSON.parse(serialized).transactions);
    expect(await activatedPage.evaluate(() => window.LND_RELEASE_CONFIG.authenticationEnabled)).toBe(true);
    expect(await activatedPage.evaluate(() => window.currentUser()?.id)).toBe('migrated-owner');
  } finally { await activated.close(); }
});
