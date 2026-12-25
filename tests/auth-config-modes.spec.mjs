import { test, expect } from '@playwright/test';

const key = 'lndPublicDemo';
const enabledConfig = `window.LND_RELEASE_CONFIG = Object.freeze({ candidateId: 'test-auth-enabled', authenticationEnabled: true });`;

async function openWithAuthMode(page, enabled) {
  await page.route('**/release-config.js', route => route.fulfill({
    status: 200,
    contentType: 'text/javascript',
    body: enabled ? enabledConfig : `window.LND_RELEASE_CONFIG = Object.freeze({ candidateId: 'v16.5.13-auth-deferred.1', authenticationEnabled: false });`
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
  await page.route('**/release-config.js', route => route.fulfill({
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
    await upgradedPage.route('**/release-config.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: enabledConfig }));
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
