import { test, expect } from './chrome-cdp-fixtures.mjs';
import { readFileSync } from 'node:fs';

const key = 'lndPublicDemo';

async function owner(page, viewport = { width: 1097, height: 634 }) {
  await page.setViewportSize(viewport);
  await page.goto('/');
  await page.waitForFunction(k => !!localStorage.getItem(k), key);
  const overlay = page.locator('#authOverlay');
  if (await overlay.isVisible()) {
    await page.locator('#authUserList [data-auth-user="owner"]').click();
    await page.locator('#authPin').fill('567890');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
}

test('M1: modal locks background, scrolls itself at reduced height, nests, and restores page position', async ({ page }) => {
  await owner(page, { width: 1097, height: 226 });
  await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.id = 'modal-scroll-fixture';
    probe.style.cssText = 'height:1400px';
    document.body.append(probe);
    window.scrollTo(0, 360);
  });
  const initial = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => { window.openModal(`<h2>Outer fixture</h2><div style="height:900px">Outer scroll content</div><button id="outer-close">Close</button>`); });
  await expect(page.locator('#genericModal')).toHaveClass(/show/);
  const locked = await page.evaluate(() => ({ position: document.body.style.position, top: document.body.style.top, overflow: getComputedStyle(document.querySelector('#genericModalBox')).overflowY, maxHeight: getComputedStyle(document.querySelector('#genericModalBox')).maxHeight }));
  expect(locked.position).toBe('fixed');
  expect(locked.top).toBe(`-${initial}px`);
  expect(locked.overflow).toBe('auto');
  const modalBox = page.locator('#genericModalBox');
  await modalBox.evaluate(el => { el.scrollTop = el.scrollHeight; });
  expect(await modalBox.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await page.evaluate(() => { window.openModal('<h2>Nested fixture</h2><button id="nested-close">Close nested</button>'); });
  await expect(page.locator('#genericModalBox')).toContainText('Nested fixture');
  await page.evaluate(() => window.closeModal('nested'));
  await expect(page.locator('#genericModalBox')).toContainText('Outer fixture');
  await page.evaluate(() => window.closeModal('outer'));
  await expect(page.locator('#genericModal')).not.toHaveClass(/show/);
  expect(await page.evaluate(() => ({ y: window.scrollY, position: document.body.style.position }))).toEqual({ y: initial, position: '' });
});

test('M1: selected page restores after reload and unavailable inventory safely falls back', async ({ page }) => {
  await owner(page);
  await page.locator('#nav [data-screen="customers"]').click();
  await page.reload();
  await expect(page.locator('#customers')).toHaveClass(/active/);
  await page.evaluate(k => {
    const value = JSON.parse(localStorage.getItem(k));
    value.inventoryCore.mode = 'disabled';
    value.inventory.mode = 'disabled';
    localStorage.setItem(k, JSON.stringify(value));
    localStorage.setItem('lndCurrentScreen', 'inventory');
  }, key);
  await page.reload();
  await expect(page.locator('#pos')).toHaveClass(/active/);
  await expect(page.locator('#nav [data-screen="inventory"]')).toBeHidden();
});

test('M1/M2: navigation order and Settings search respect visible settings and navigate to result', async ({ page }) => {
  await owner(page);
  const navOrder = await page.locator('#nav [data-screen]').evaluateAll(nodes => nodes.map(node => node.dataset.screen));
  expect(navOrder.indexOf('dashboard')).toBeLessThan(navOrder.indexOf('servicesAdmin'));
  expect(navOrder.indexOf('servicesAdmin')).toBeLessThan(navOrder.indexOf('audit'));
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  const search = page.locator('#lndSettingsSearchInput');
  await search.fill('partial payments');
  await expect(page.locator('#lndSettingsSearchResults')).toBeVisible();
  await expect(page.locator('#lndSettingsSearchResults')).toContainText(/payment/i);
  await page.locator('#lndSettingsSearchResults button').first().click();
  await expect(page.locator('[data-settings-tab="payments"]')).toHaveClass(/active/);
  await expect(page.locator('#allowPartialPayments')).toBeVisible();
});

test('M3: malformed persisted consumption plans cannot mutate stock or create movements', async ({ page }) => {
  await owner(page);
  const result = await page.evaluate(() => {
    const product = window.lndInventoryEngineV2.model().products.find(item => item.id === 'det-default');
    const engine = window.lndInventoryEngineV2.engine();
    const before = engine.totalTicks(product.id);
    const load = { id: 'v26-invalid-plan', inventoryAutomaticAtOrder: true, inventoryTrigger: 'confirm_order', inventoryPlan: [{ productId: product.id, qty: -25, unit: product.baseUnit }] };
    state.transactions.push({ id: 992601, loads: [load] });
    const negative = window.applyInventoryDeduction(load, 'confirm_order');
    const afterNegative = engine.totalTicks(product.id);
    const wrongUnitLoad = { id: 'v26-wrong-unit', inventoryAutomaticAtOrder: true, inventoryTrigger: 'confirm_order', inventoryPlan: [{ productId: product.id, qty: 25, unit: 'pieces' }] };
    state.transactions.push({ id: 992602, loads: [wrongUnitLoad] });
    const wrongUnit = window.applyInventoryDeduction(wrongUnitLoad, 'confirm_order');
    return { before, afterNegative, negative, wrongUnit, moves: engine.snapshot().movements.filter(m => ['v26-invalid-plan', 'v26-wrong-unit'].includes(m.related?.loadId)).length };
  });
  expect(result.before).toBe(result.afterNegative);
  expect(result.negative.status).toBe('pending');
  expect(result.wrongUnit.status).toBe('pending');
  expect(result.negative.error || result.negative.code).toBeTruthy();
  expect(result.wrongUnit.error || result.wrongUnit.code).toBeTruthy();
  expect(result.moves).toBe(0);
});

test('M3/M6: inventory movement history is not truncated at 1,000 records', async ({ page }) => {
  await owner(page);
  const result = await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('lndPublicDemo'));
    const inv = saved.inventoryCore;
    const startingCount = inv.movements.length;
    inv.movements.push(...Array.from({ length: 1005 }, (_, i) => ({ id: `v26-history-${i}`, operationId: `v26-history-event-${i}`, timestamp: Date.now() + i, productId: 'det-default', quantityDeltaTicks: -1000, kind: 'stock_adjustment', baseUnit: 'mL', reason: 'Synthetic retention check' })));
    localStorage.setItem('lndPublicDemo', JSON.stringify(saved));
    return { startingCount, resultingCount: inv.movements.length, retained: inv.movements.filter(m => String(m.operationId || '').startsWith('v26-history-event-')).length };
  });
  expect(result.retained).toBe(1005);
  expect(result.resultingCount).toBe(result.startingCount + 1005);
  // Guard both movement writers against reintroducing silent ledger truncation.
  expect(readFileSync(new URL('../index.html', import.meta.url), 'utf8')).not.toMatch(/state\.inventory\.movements\.length\s*>\s*1000/);
  expect(readFileSync(new URL('../index.html', import.meta.url), 'utf8')).not.toMatch(/I\(\)\.movements\.length\s*>\s*1000/);
  await page.reload();
  const persisted = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).inventoryCore.movements.filter(m => String(m.operationId || '').startsWith('v26-history-event-')).length, key);
  expect(persisted).toBe(1005);
});

// The former M4/M5 and M6 browser cases targeted the retired inventory DOM and
// were replaced by the focused redesign acceptance in inventory-m4.spec.mjs and
// inventory-redesign.spec.mjs (filters, sorting, status, Stock History, persistence).

test('M4/M6: attendants cannot replenish or inspect detailed stock history', async ({ page }) => {
  await owner(page);
  await page.evaluate(k => {
    const value = JSON.parse(localStorage.getItem(k));
    value.session.userId = 'staff'; value.session.locked = false; value.inventoryCore.mode = 'basic';
    localStorage.setItem(k, JSON.stringify(value));
  }, key);
  await page.reload();
  await page.locator('#nav [data-screen="inventory"]').click();
  await expect(page.locator('#inventoryRedesignRoot')).toBeVisible();
  expect(await page.evaluate(() => window.hasPermission('inventory.receive'))).toBe(false);
  await expect(page.locator('[data-ir-add]')).toHaveCount(0);
  await expect(page.locator('[data-ir-actions]')).toHaveCount(0);
  await expect(page.locator('[data-ir-page="history"]')).toHaveCount(0);
});
