import { test, expect } from './chrome-cdp-fixtures.mjs';
import { readFile } from 'node:fs/promises';

const storageKey = 'lndPublicDemo';
const dateParts = Object.fromEntries(new Intl.DateTimeFormat('en', {
  timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit'
}).formatToParts(new Date()).map(part => [part.type, part.value]));
const today = dateParts.year + '-' + dateParts.month + '-' + dateParts.day;
const dayStart = Date.parse(today + 'T01:00:00Z');
const phtDayTimestamp = Date.parse(today + 'T00:00:00Z') - (7.5 * 60 * 60 * 1000);

async function authorizeSensitiveAction(page, selector, pin='567890') {
  await page.locator(selector).click();
  await expect(page.locator('#laApprover')).toBeVisible();
  if (await page.locator('#laApprover option[value=owner]').count()) await page.locator('#laApprover').selectOption('owner');
  await page.locator('#laPin').fill(pin);
  await page.locator('#laOK').click();
  await expect(page.locator('#genericModal')).toBeHidden();
}

async function waitForApp(page) {
  await page.goto('/');
  await page.waitForFunction(key => !!localStorage.getItem(key), storageKey);
}

async function signInOwner(page) {
  const overlay = page.locator('#authOverlay');
  if (await overlay.isVisible()) {
    await page.locator('#authPin').fill('567890');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
}

async function applyPreset(page, value) {
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="operations"]').click();
  await page.locator('#workflowPreset').selectOption(value);
  const apply = page.locator('#applyWorkflowPreset');
  if (await apply.isEnabled()) await apply.click();
  await expect.poll(async () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).uiSettings, storageKey))
    .toMatchObject(value === 'sales'
      ? { operationsTracking: false, customerIdentification: 'conditional' }
      : value === 'basic'
        ? { operationsTracking: false, customerIdentification: 'required' }
        : { operationsTracking: true, machineTracking: true });
}

async function fillCustomer(page, name, phone) {
  const shortcut = page.locator('[data-cw="customer"]');
  if (await shortcut.isVisible()) {
    await shortcut.click();
    await page.locator('#custName').fill(name);
    await page.locator('#custPhone').fill(phone);
    await page.locator('#cwDone').click();
    return;
  }
  const details = page.locator('#customerIdentityDetails');
  if (!(await details.evaluate(el => el.open))) await details.locator('summary').click();
  await page.locator('#custName').fill(name);
  await page.locator('#custPhone').fill(phone);
}

async function openNewOrder(page) {
  await page.locator('#nav [data-screen="pos"]').click();
  await expect(page.locator('#services button').first()).toBeVisible();
}

async function addFirstService(page) {
  await page.locator('#services button').first().click();
  await expect.poll(async () => page.locator('#total').innerText()).not.toContain('₱0');
}

async function state(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
}

test.beforeEach(async ({ page, context }, testInfo) => {
  // Never call a real local printer or cash drawer during synthetic tests.
  const bridgeIntegration = /Printer Bridge UI|offline/i.test(testInfo.title);
  await context.route('http://127.0.0.1:8765/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (bridgeIntegration && path === '/status') return route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ ready: true, savedPrinter: 'Synthetic Test Printer' })
    });
    if (bridgeIntegration && path === '/job') return route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, complete: true })
    });
    if (bridgeIntegration && path === '/drawer') return route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ accepted: true })
    });
    return route.fulfill({
      status: 503, contentType: 'application/json',
      body: JSON.stringify({ ready: false, state: 'synthetic-test-disabled' })
    });
  });
  if (!/synthetic Stable v16.5.10/.test(testInfo.title)) await waitForApp(page);
});

test('report source characterization: dates, order lifecycle, cancellation, legacy and current due', async ({ page }) => {
  const fixture = {
    transactions: [{
      id: 101,
      createdAt: phtDayTimestamp,
      customer: 'Synthetic Active',
      charges: [{ amount: 100 }],
      payments: [{ method: 'Cash', amount: 30, timestamp: dayStart, status: 'Verified' }]
    }],
    history: [
      {
        id: 102,
        status: 'Released',
        createdAt: Date.parse('2026-12-13T02:00:00Z'),
        reportSnapshot: {
          id: 102, createdAt: Date.parse('2026-12-13T02:00:00Z'), customer: 'Synthetic Released', total: 50,
          charges: [{ amount: 50 }], payments: [{ method: 'GCash', amount: 50, timestamp: dayStart, status: 'Verified' }]
        }
      },
      {
        id: 103,
        status: 'Cancelled',
        createdAt: dayStart,
        reportSnapshot: {
          id: 103, createdAt: dayStart, customer: 'Synthetic Cancelled', total: 20,
          charges: [{ amount: 20 }], payments: [{ method: 'Cash', amount: 10, timestamp: dayStart, status: 'Verified' }]
        }
      }
    ],
    audit: []
  };
  const result = await page.evaluate(({ fixture, today, phtDayTimestamp }) => ({
    day: reportDay(phtDayTimestamp),
    report: reportTotals(fixture, today)
  }), { fixture, today, phtDayTimestamp });

  expect(result.day).toBe(today); // UTC timestamp falls on the next Philippine calendar day.
  expect(result.report.sales).toBe(100);
  expect(result.report.collections).toBe(90);
  expect(result.report.cash).toBe(40);
  expect(result.report.gcash).toBe(50);
  expect(result.report.due).toBe(70);
  expect(result.report.cancelled).toBe(1);
  expect(result.report.released).toBe(0);
});

test('report source characterization: undated legacy payments are disclosed, not assigned a date', async ({ page }) => {
  const fixture = {
    transactions: [{ id: 104, createdAt: dayStart, total: 75, payments: [{ method: 'Cash', amount: 25 }] }],
    history: [], audit: []
  };
  const result = await page.evaluate(({ fixture, today }) => ({
    selected: reportTotals(fixture, today), all: reportTotals(fixture)
  }), { fixture, today });

  expect(result.selected.collections).toBe(0);
  expect(result.selected.quality.undatedPayments).toBe(1);
  expect(result.selected.quality.undatedPaymentAmount).toBe(25);
  expect(result.all.collections).toBe(25);
});

test('report source characterization: released sales remain, missing ledgers leave balance unknown', async ({ page }) => {
  const fixture = {
    transactions: [{ id: 105, createdAt: dayStart, customer: 'Synthetic Incomplete', total: 40 }],
    history: [{
      id: 106, status: 'Released', createdAt: dayStart,
      reportSnapshot: {
        id: 106, createdAt: dayStart, customer: 'Synthetic Released Today', total: 50,
        charges: [{ amount: 50 }], payments: [{ method: 'Cash', amount: 50, timestamp: dayStart, status: 'Verified' }]
      }
    }],
    audit: []
  };
  const result = await page.evaluate(({ fixture, today }) => reportTotals(fixture, today), { fixture, today });
  expect(result.sales).toBe(90);
  expect(result.released).toBe(1);
  expect(result.collections).toBe(50);
  expect(result.due).toBe(0);
  expect(result.unknownDue).toBe(1);
  expect(result.quality.missingLedger).toBe(1);
});

test('cancelling a partially paid order retains its payment as a separate collected record', async ({ page }) => {
  await signInOwner(page);
  await applyPreset(page, 'full');
  await page.locator('#machineTracking').uncheck();
  await page.locator('#postConfirmStageAssignment').uncheck();
  await openNewOrder(page);
  await addFirstService(page);
  const total = await page.evaluate(() => Number(document.getElementById('total').textContent.replace(/[^0-9.]/g, '')));
  const payment = Math.max(1, Math.floor(total / 2));
  await fillCustomer(page, 'Synthetic Cancelled Customer', '09170000003');
  await page.locator('#paymentAmount').fill(String(payment));
  await page.locator('#checkout').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  // Full workflow preset offers a receipt preview; dismiss it before opening transaction details.
  const skipPrint = page.locator('#btPreviewCancel');
  if (await skipPrint.isVisible()) await skipPrint.click();

  const card = page.locator('#activeTransactions .txn-card').first();
  await card.locator('[data-open-details]').click();
  await page.locator('#genericModalBox .txn-detail-actions').getByRole('button', { name: 'Cancel Order' }).click();
  await page.locator('#cancelReason').fill('Synthetic test cancellation');
  await page.locator('#cancelApprover').selectOption('owner');
  await page.locator('#cancelPass').fill('567890');
  await page.locator('#cancelApprove').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(0);
  const current = await state(page);
  expect(current.history.at(-1).status).toBe('Cancelled');
  expect(current.history.at(-1).reportSnapshot.payments).toHaveLength(1);
  expect(current.history.at(-1).reportSnapshot.payments[0].amount).toBe(payment);
  await expect(page.locator('#history')).toContainText('Cancelled');
  const report = await page.evaluate(({ key, today }) => reportTotals(JSON.parse(localStorage.getItem(key)), today), { key: storageKey, today });
  expect(report.sales).toBe(0);
  expect(report.collections).toBe(payment);
  expect(report.retained).toBe(payment);
});

test('Sales Recorder preset permits a synthetic walk-in cash order and persists it', async ({ page }) => {
  await signInOwner(page);
  await page.evaluate(() => { state.uiSettings.defaultCashReceived='exact'; resetOrderPaymentDefaults(); save(); });
  await applyPreset(page, 'sales');
  await openNewOrder(page);
  await addFirstService(page);
  await page.locator('#checkout').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  const created = await state(page);
  expect(created.transactions[0].operationsTracked).toBe(false);
  expect(created.transactions[0].payments.length).toBe(1);
  expect(created.transactions[0].customer).toBe('Walk-in');
  await page.reload();
  expect((await state(page)).transactions).toHaveLength(1);
});

test('Basic Order Management requires identity, records partial and cash change, then releases', async ({ page }) => {
  await signInOwner(page);
  await applyPreset(page, 'basic');
  await openNewOrder(page);
  await addFirstService(page);
  const total = await page.evaluate(() => Number(document.getElementById('total').textContent.replace(/[^0-9.]/g, '')));
  const firstPayment = Math.max(1, Math.floor(total / 2));
  await page.locator('#paymentAmount').fill(String(firstPayment));
  await page.locator('#checkout').click();
  expect((await state(page)).transactions).toHaveLength(0);

  await page.locator('#custName').fill('Synthetic Order Customer');
  await page.locator('#custPhone').fill('09170000001');
  await page.locator('#cwEditor').getByRole('button', { name: 'Done' }).click();
  await page.locator('#checkout').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  let current = await state(page);
  expect(current.transactions[0].operationsTracked).toBe(false);
  expect(current.transactions[0].customer).toBe('Synthetic Order Customer');
  expect(current.transactions[0].payments[0].amount).toBe(firstPayment);
  expect(current.transactions[0].payments[0].status).toBe('Verified');
  expect(current.transactions[0].total - current.transactions[0].payments[0].amount).toBeGreaterThan(0);

  const card = page.locator('#activeTransactions .txn-card').first();
  await expect(card.locator('[data-pay]')).toBeVisible();
  await card.locator('[data-pay]').click();
  const due = current.transactions[0].total - firstPayment;
  await page.locator('#payAmount').fill('500');
  await expect(page.locator('#paySummary')).toContainText(/change/i);
  await page.locator('#payRecord').click();
  await expect.poll(async () => (await state(page)).transactions[0]?.payments.length).toBe(2);
  current = await state(page);
  const followup = current.transactions[0].payments[1];
  expect(followup.amount).toBe(due);
  expect(followup.tendered).toBe(500);
  expect(followup.change).toBe(500 - due);
  expect(current.transactions[0].total - current.transactions[0].payments.reduce((sum, payment) => sum + payment.amount, 0)).toBe(0);

  await expect(card.locator('[data-release]')).toBeVisible();
  await card.locator('[data-release]').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(0);
  current = await state(page);
  expect(current.history.at(-1).status).toBe('Released');
  expect(current.history.at(-1).printSnapshot.payments).toHaveLength(2);
});

test('cash allocation caps applied payment at due and computes change; GCash rejects overpayment', async ({ page }) => {
  const result = await page.evaluate(() => ({
    cash: paymentAllocation('Cash', 500, 120),
    gcash: paymentAllocation('GCash', 500, 120)
  }));
  expect(result.cash).toMatchObject({ amount: 120, tendered: 500, change: 380, remaining: 0 });
  expect(result.gcash.error).toMatch(/cannot exceed/i);
});

test('Owner Dashboard renders the order, collections and outstanding metrics', async ({ page }) => {
  await signInOwner(page);
  await page.evaluate(() => { state.uiSettings.defaultCashReceived='exact'; resetOrderPaymentDefaults(); save(); });
  await applyPreset(page, 'sales');
  await openNewOrder(page);
  await addFirstService(page);
  const total = await page.evaluate(() => Number(document.getElementById('total').textContent.replace(/[^0-9.]/g, '')));
  await page.locator('#checkout').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  await page.locator('#nav [data-screen="dashboard"]').click();
  await expect(page.locator('#reportContent')).toBeVisible();
  const metric = selector => page.locator(selector).evaluate(node => Number(node.textContent.replace(/[^0-9.]/g, '')));
  await expect.poll(() => metric('#salesMetric')).toBe(total);
  await expect.poll(() => metric('#collectionsMetric')).toBe(total);
  await expect.poll(() => metric('#dueMetric')).toBe(0);
  await expect(page.locator('#reportOrderBreakdown')).toContainText('Active orders');
});

test('synthetic order survives backup export, restore and reload', async ({ page }) => {
  await signInOwner(page);
  await page.evaluate(() => { state.uiSettings.defaultCashReceived='exact'; resetOrderPaymentDefaults(); save(); });
  await applyPreset(page, 'sales');
  await openNewOrder(page);
  await addFirstService(page);
  await page.locator('#checkout').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  const original = (await state(page)).transactions[0];
  const inventorySnapshot = await page.evaluate(() => {
    state.inventory.mode='basic';
    const p={id:'backup-m4-product',name:'Synthetic backup detergent',type:'detergent',unit:'g',stockQty:735,reorderAt:200,reorderAlertEnabled:true,usagePerLoad:15,basicAutoDeduct:true,packages:[]};
    state.inventory.products.push(p);
    state.inventory.movements.unshift({id:'backup-m4-movement',ts:1234,productId:p.id,qty:735,kind:'opening',reason:'Synthetic opening stock'});
    save();return {mode:state.inventory.mode,product:structuredClone(p),movement:structuredClone(state.inventory.movements[0])};
  });

  await page.locator('#nav [data-screen="dashboard"]').click();
  await expect(page.locator('#exportBackup')).toBeVisible();
  const downloadStarted = page.waitForEvent('download');
  await authorizeSensitiveAction(page, '#exportBackup');
  const download = await downloadStarted;
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
  const candidateVersion = await page.evaluate(() => window.__lndCandidateVersion?.replace(/^v/, ''));
  expect(backup.appVersion).toBe(candidateVersion);
  expect(backup.data.transactions[0]).toMatchObject({ id: original.id, total: original.total, customer: 'Walk-in' });
  expect(backup.data.inventory).toMatchObject({mode:'basic'});
  expect(backup.data.inventory.products.find(p=>p.id==='backup-m4-product')).toEqual(inventorySnapshot.product);
  expect(backup.data.inventory.movements[0]).toEqual(inventorySnapshot.movement);

  await page.evaluate(key => {
    const current = JSON.parse(localStorage.getItem(key));
    current.transactions = [];
    localStorage.setItem(key, JSON.stringify(current));
  }, storageKey);
  await page.reload();
  await page.locator('#nav [data-screen="dashboard"]').click();
  await authorizeSensitiveAction(page, '#restoreBackup');
  await page.locator('#restoreFile').setInputFiles({
    name: 'synthetic-lnd-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup))
  });
  await expect(page.locator('#toast')).toContainText('Backup restored');
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  const restored=await state(page);
  expect(restored.transactions[0]).toMatchObject({ id: original.id, total: original.total, customer: 'Walk-in' });
  expect(restored.inventory.mode).toBe('basic');
  expect(restored.inventory.products.find(p=>p.id==='backup-m4-product')).toEqual(inventorySnapshot.product);
  expect(restored.inventory.movements[0]).toEqual(inventorySnapshot.movement);
  await page.reload();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  const reloaded=await state(page);
  expect(reloaded.transactions[0]).toMatchObject({ id: original.id, total: original.total, customer: 'Walk-in' });
  expect(reloaded.inventory.products.find(p=>p.id==='backup-m4-product')).toEqual(inventorySnapshot.product);
  expect(reloaded.inventory.movements[0]).toEqual(inventorySnapshot.movement);
});

test('malformed and unsupported backups are rejected without changing existing data', async ({ page }) => {
  await signInOwner(page);
  const before = await page.evaluate(key => localStorage.getItem(key), storageKey);
  await page.locator('#nav [data-screen="dashboard"]').click();

  const choose = async file => {
    await authorizeSensitiveAction(page, '#restoreBackup');
    await page.locator('#restoreFile').setInputFiles(file);
  };
  await choose({ name: 'malformed.json', mimeType: 'application/json', buffer: Buffer.from('{not json') });
  await expect(page.locator('#toast')).toContainText('Invalid backup file');
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(before);

  await choose({
    name: 'future-schema.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 22, data: { transactions: [] } }))
  });
  await expect(page.locator('#toast')).toContainText('schema is not supported');
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(before);
});

test('cancelling restore leaves persisted and visible app state unchanged', async ({ page }) => {
  await signInOwner(page);
  const before = await page.evaluate(key => localStorage.getItem(key), storageKey);
  const backup = { app: 'Laba Nice Day Demo', appVersion: '16.5.10-dev.2.2.18', schemaVersion: 21, data: await state(page) };
  backup.data.customers[0].name = 'Synthetic Cancelled Restore';
  await page.locator('#nav [data-screen="dashboard"]').click();
  await page.locator('#restoreBackup').click();
  await page.locator('#laCancel').click();
  await expect(page.locator('#genericModal')).toBeHidden();
  await page.locator('#restoreFile').setInputFiles({
    name: 'synthetic-cancelled-restore.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup))
  });
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(before);
  expect((await state(page)).customers[0].name).not.toBe('Synthetic Cancelled Restore');
});

test('restore migration failure preserves existing persisted and in-memory order data', async ({ page }) => {
  await signInOwner(page);
  await page.evaluate(() => { state.uiSettings.defaultCashReceived='exact'; resetOrderPaymentDefaults(); save(); });
  await applyPreset(page, 'sales');
  await openNewOrder(page);
  await addFirstService(page);
  await page.locator('#checkout').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  const before = await page.evaluate(key => localStorage.getItem(key), storageKey);
  const backup = JSON.parse(before);
  backup.transactions[0].customer = 'Synthetic Candidate State';
  await page.evaluate(() => { window.LNDRestoreMigrations.inventoryV15 = () => { throw new Error('synthetic migration failure'); }; });
  await page.locator('#nav [data-screen="dashboard"]').click();
  await authorizeSensitiveAction(page, '#restoreBackup');
  await page.locator('#restoreFile').setInputFiles({
    name: 'synthetic-failing-restore.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 21, data: backup }))
  });
  await expect(page.locator('#toast')).toContainText('existing data was preserved');
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(before);
  expect((await state(page)).transactions[0].customer).not.toBe('Synthetic Candidate State');
  await page.locator('#nav [data-screen="orders"]').click();
  await expect(page.locator('#activeTransactions')).toContainText('Walk-in');
});

test('storage write failure rolls back to the previous persisted and in-memory data', async ({ page }) => {
  await signInOwner(page);
  await page.evaluate(() => { state.uiSettings.defaultCashReceived='exact'; resetOrderPaymentDefaults(); save(); });
  await applyPreset(page, 'sales');
  await openNewOrder(page);
  await addFirstService(page);
  await page.locator('#checkout').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  const before = await page.evaluate(key => localStorage.getItem(key), storageKey);
  const backup = JSON.parse(before);
  backup.transactions[0].customer = 'Synthetic Candidate Before Quota Error';
  await page.locator('#nav [data-screen="dashboard"]').click();
  await authorizeSensitiveAction(page, '#restoreBackup');
  await page.evaluate(key => {
    const original = Storage.prototype.setItem;
    let failNextAppWrite = true;
    Storage.prototype.setItem = function (name, value) {
      if (name === key && failNextAppWrite) {
        failNextAppWrite = false;
        throw new DOMException('Synthetic storage quota error', 'QuotaExceededError');
      }
      return original.call(this, name, value);
    };
  }, storageKey);
  await page.locator('#restoreFile').setInputFiles({
    name: 'synthetic-quota-failure.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 21, data: backup }))
  });
  await expect(page.locator('#toast')).toContainText('existing data was preserved');
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(before);
  expect((await state(page)).transactions[0].customer).not.toBe('Synthetic Candidate Before Quota Error');
  await page.locator('#nav [data-screen="orders"]').click();
  await expect(page.locator('#activeTransactions')).toContainText('Walk-in');
});

test('restores the historical 16.4.4 schema 4 backup envelope and inventory items', async ({ page }) => {
  await signInOwner(page);
  const legacy = await state(page);
  legacy.schemaVersion = 4;
  legacy.transactions = [{
    id: 1644, createdAt: dayStart, customer: 'Synthetic Legacy Customer', total: 60,
    charges: [{ amount: 60 }], payments: [{ method: 'Cash', amount: 20 }],
    loads: [{ id: '1644-1', serviceId: 'regular', workflow: ['wash'], stage: 'new', machine: null }]
  }];
  legacy.inventory = {
    items: [{ id: 'det-default', name: 'Synthetic Legacy Detergent', category: 'detergent', unit: 'mL', stock: 6500, reorderAt: 500 }],
    defaults: { detergent: 'det-default', fabcon: 'fab-default' }
  };
  const payload = { app: 'Laba Nice Day Demo', appVersion: '16.4.4', schemaVersion: 4, exportedAt: '2025-01-01T00:00:00.000Z', data: legacy };
  await page.locator('#nav [data-screen="dashboard"]').click();
  await authorizeSensitiveAction(page, '#restoreBackup');
  await page.locator('#restoreFile').setInputFiles({
    name: 'synthetic-16.4.4-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload))
  });
  await expect(page.locator('#toast')).toContainText('Backup restored');
  const restored = await state(page);
  expect(restored.schemaVersion).toBe(21);
  expect(restored.transactions[0].payments).toEqual([{ method: 'Cash', amount: 20 }]);
  expect(restored.inventory.products.find(item => item.id === 'det-default')).toBeTruthy();
  expect(restored.inventory.items).toEqual([]);
  await page.reload();
  expect((await state(page)).transactions[0].id).toBe(1644);
});

test('checkout dock stays in the viewport, follows navigation and yields to a modal', async ({ page }) => {
  await signInOwner(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const dock = page.locator('#lndCheckoutDock');
  await expect(dock).toBeVisible();
  await page.waitForFunction(() => {
    const dock = document.getElementById('lndCheckoutDock');
    return dock && dock.getBoundingClientRect().right <= innerWidth + 1;
  });
  const geometry = await page.evaluate(() => {
    const dock = document.getElementById('lndCheckoutDock');
    const rect = dock.getBoundingClientRect();
    return { parent: dock.parentElement.tagName, position: getComputedStyle(dock).position, left: rect.left, right: rect.right, bottom: rect.bottom, height: innerHeight, innerWidth, layoutWidth: document.documentElement.clientWidth, visualWidth: visualViewport?.width };
  });
  expect(geometry.position).toBe('fixed');
  expect(geometry.left).toBeGreaterThanOrEqual(0);
  expect(geometry.right).toBeLessThanOrEqual(390);
  expect(geometry.bottom).toBeLessThanOrEqual(844);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(dock).toBeVisible();
  await page.evaluate(() => { void openModal('<p>Synthetic overlay</p>'); });
  await expect(dock).toBeHidden();
  await page.evaluate(() => closeModal(null));
  await expect(dock).toBeVisible();
  await page.locator('#nav [data-screen="orders"]').click();
  await expect(dock).toBeHidden();
  await page.locator('#nav [data-screen="pos"]').click();
  await expect(dock).toBeVisible();

  const keyboardGeometry = await page.evaluate(() => checkoutViewportGeometry(390, 844, { offsetLeft: 0, offsetTop: 0, width: 390, height: 300 }));
  expect(keyboardGeometry).toEqual({ left: 0, width: 390, bottom: 544 });
});

test('service worker controls the app and serves cached navigation offline', async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10_000 });
  const cacheNames = await page.evaluate(() => caches.keys());
  const candidateVersion = await page.evaluate(() => window.__lndCandidateVersion);
  expect(cacheNames).toContain('lnd-demo-v16.5.13-auth-deferred-2');
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#pos')).toBeVisible();
  await expect(page.locator('body')).toContainText(candidateVersion);
});

test('cached app records a partial order offline and keeps it after restart and reconnect', async ({ page, context }) => {
  const bridgeCalls = [];
  page.on('request', request => {
    if (request.url().startsWith('http://127.0.0.1:8765/')) bridgeCalls.push(new URL(request.url()).pathname);
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10_000 });
  await signInOwner(page);
  await applyPreset(page, 'basic');
  await context.setOffline(true);
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);

  await openNewOrder(page);
  await addFirstService(page);
  const total = await page.evaluate(() => Number(document.getElementById('total').textContent.replace(/[^0-9.]/g, '')));
  const firstPayment = Math.max(1, Math.floor(total / 2));
  await fillCustomer(page, 'Synthetic Offline Customer', '09170000002');
  await page.locator('#paymentAmount').fill(String(firstPayment));
  await page.locator('#checkout').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  await page.locator('#nav [data-screen="pos"]').click();
  await page.reload();
  await expect(page.locator('#pos')).toBeVisible();
  let current = await state(page);
  expect(current.transactions[0].customer).toBe('Synthetic Offline Customer');
  expect(current.transactions[0].payments).toHaveLength(1);
  await page.locator('#nav [data-screen="customers"]').click();
  await expect(page.locator('#customerTable')).toContainText('Synthetic Offline Customer');

  await page.locator('#nav [data-screen="orders"]').click();
  let card = page.locator('#activeTransactions .txn-card').first();
  await expect(card.locator('[data-pay]')).toBeVisible();
  await card.locator('[data-pay]').click();
  const due = current.transactions[0].total - firstPayment;
  await page.locator('#payAmount').fill(String(due));
  await page.locator('#payRecord').click();
  await expect.poll(async () => (await state(page)).transactions[0]?.payments.length).toBe(2);
  current = await state(page);
  expect(current.transactions[0].total - current.transactions[0].payments.reduce((sum, payment) => sum + payment.amount, 0)).toBe(0);

  await page.locator('#nav [data-screen="dashboard"]').click();
  const collections = await page.locator('#collectionsMetric').innerText();
  expect(Number(collections.replace(/[^0-9.]/g, ''))).toBe(total);
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="printing"]').click();
  await expect(page.locator('#bridgeTestPrint')).toBeEnabled();
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  await page.locator('#bridgeTestPrint').click();
  await expect.poll(() => bridgeCalls.filter(path => path === '/job').length).toBe(1);
  expect(bridgeCalls).toContain('/drawer');
  await page.locator('#nav [data-screen="orders"]').click();
  card = page.locator('#activeTransactions .txn-card').first();
  await expect(card.locator('[data-release]')).toBeVisible();
  await card.locator('[data-release]').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(0);
  current = await state(page);
  expect(current.history.at(-1).status).toBe('Released');
  expect(current.history.at(-1).printSnapshot.payments).toHaveLength(2);

  await page.reload();
  expect((await state(page)).history.at(-1).status).toBe('Released');
  await context.setOffline(false);
  await page.reload();
  expect((await state(page)).transactions).toHaveLength(0);
  expect((await state(page)).history.filter(item => item.id === current.history.at(-1).id)).toHaveLength(1);
});

test('Printer Bridge UI calls only the synthetic status, test-job and drawer endpoints', async ({ page }) => {
  const calls = [];
  page.on('request', request => {
    if (request.url().startsWith('http://127.0.0.1:8765/')) {
      calls.push({ method: request.method(), path: new URL(request.url()).pathname, body: request.postData() });
    }
  });
  await signInOwner(page);
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="printing"]').click();
  await expect(page.locator('#bridgeTestPrint')).toBeEnabled();
  await page.locator('#bridgeTestPrint').click();
  await expect.poll(() => calls.filter(call => call.path === '/job').length).toBe(1);
  expect(calls.find(call => call.path === '/job')).toMatchObject({ method: 'POST' });
  await page.locator('#bridgeCashDrawerTest').click();
  await expect.poll(() => calls.filter(call => call.path === '/drawer').length).toBe(1);
  expect(calls.filter(call => call.path === '/status').length).toBeGreaterThan(0);
});

test('synthetic Stable v16.5.12 data survives candidate upgrade, worker replacement, and authentication-compatible code rollback', async ({ page, browser }) => {
  await page.goto('/upgrade/');
  await page.waitForFunction(key => !!localStorage.getItem(key), storageKey);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
  });
  const seeded = await state(page);
  const tx = {
    id: 99001, createdAt: dayStart, customer: 'Synthetic Upgrade Customer', phone: '0000000000',
    total: 100, subtotal: 100, items: [['Wash', 1, 100]], charges: [{ name: 'Synthetic service', amount: 100 }],
    payments: [
      { paymentId: 'synthetic-legacy-undated', transactionId: 99001, amount: 25, method: 'Cash', status: 'Verified' },
      { paymentId: 'synthetic-timestamped', transactionId: 99001, timestamp: dayStart, amount: 10, method: 'Cash', status: 'Verified' },
      { paymentId: 'synthetic-upgrade-proof', transactionId: 99001, gcashProofId: 'synthetic-upgrade-proof', proofId: 'synthetic-upgrade-proof', amount: 5, method: 'GCash', status: 'Pending Verification' }
    ],
    loads: [{ id: '99001-1', serviceId: 'wash', workflow: ['wash'], stage: 'new', machine: null, cancelledStages: [] }]
  };
  seeded.transactions = [tx];
  seeded.history = [{ id: 99000, customer: 'Synthetic Historical Customer', total: 60, payment: 'Cash', loadCount: 1, status: 'Released', createdAt: dayStart, releasedAt: dayStart + 60000, durationMin: 1, printSnapshot: structuredClone(tx) }];
  seeded.customers.push({ name: 'Synthetic Upgrade Customer', phone: '0000000000', address: 'Synthetic', visits: 1, spend: 100 });
  seeded.inventory.products.push({ id: 'synthetic-upgrade-stock', name: 'Synthetic Upgrade Stock', type: 'detergent', unit: 'mL', reorderAlertEnabled: true, reorderAt: 100, packages: [{ id: 'synthetic-upgrade-pack', label: 'test pouch', sizeMl: 1000, unopenedCount: 2, openedRemainingMl: 100 }] });
  seeded.uiSettings = { ...seeded.uiSettings, operationsTracking: false, customerIdentification: 'required', newOrderLayout: 'classic', machineTracking: false };
  seeded.printSettings = { ...(seeded.printSettings || {}), transport: 'bridge', paperWidthMm: 80, receiptShopName: 'Synthetic Upgrade Shop', offerReceiptAfterOrder: false, offerLabelsAfterOrder: false };
  await page.evaluate(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), { key: storageKey, data: seeded });
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('lndDevPaymentProofsV1', 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('proofs')) request.result.createObjectStore('proofs', { keyPath: 'id' }); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXsAAAAASUVORK5CYII='), c => c.charCodeAt(0));
    await new Promise((resolve, reject) => {
      const tx = db.transaction('proofs', 'readwrite');
      tx.objectStore('proofs').put({ id: 'synthetic-upgrade-proof', txnId: 99001, ref: '1234', date: '2026-12-14', createdAt: Date.now(), blob: new Blob([bytes], { type: 'image/png' }) });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('lndMerchantGcashQrV1', 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('images')) request.result.createObjectStore('images', { keyPath: 'id' }); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/fWQAAAAASUVORK5CYII='), c => c.charCodeAt(0));
    await new Promise((resolve, reject) => {
      const tx = db.transaction('images', 'readwrite');
      tx.objectStore('images').put({ id: 'merchant-gcash-qr', blob: new Blob([bytes], { type: 'image/png' }), updatedAt: Date.now() });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.reload();
  await page.waitForFunction(key => !!JSON.parse(localStorage.getItem(key))?.transactions?.length, storageKey);
  const before = await state(page);
  expect(before.transactions[0].payments[0]).not.toHaveProperty('timestamp');
  const readSyntheticProof = target => target.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('lndDevPaymentProofsV1', 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('proofs')) request.result.createObjectStore('proofs', { keyPath: 'id' }); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction('proofs', 'readonly'), request = tx.objectStore('proofs').get('synthetic-upgrade-proof');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return record ? { id: record.id, txnId: record.txnId, type: record.blob.type, size: record.blob.size } : null;
  });
  const readSyntheticMerchantQr = target => target.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('lndMerchantGcashQrV1', 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('images')) request.result.createObjectStore('images', { keyPath: 'id' }); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction('images', 'readonly'), request = tx.objectStore('images').get('merchant-gcash-qr');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return record ? { id: record.id, type: record.blob.type, size: record.blob.size } : null;
  });
  expect(await readSyntheticProof(page)).toMatchObject({ id: 'synthetic-upgrade-proof', txnId: 99001, type: 'image/png' });
  const merchantBefore = await readSyntheticMerchantQr(page);
  expect(merchantBefore).toMatchObject({ id: 'merchant-gcash-qr', type: 'image/png' });
  expect(merchantBefore.size).toBeGreaterThan(0);
  const stableCaches = await page.evaluate(() => caches.keys());
  const rollbackCacheName = process.env.LND_STABLE_CACHE_NAME || 'lnd-demo-v16.5.12';
  expect(stableCaches).toContain(rollbackCacheName);

  await page.request.post('/__test__/upgrade-candidate');
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const previous = registration.active;
    await registration.update();
    const installing = registration.installing;
    if (!installing) throw new Error('Candidate service worker was not installed');
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Candidate service worker did not activate')), 10_000);
      const check = () => {
        if (installing.state === 'activated' && registration.active !== previous) { clearTimeout(timeout); resolve(); }
        if (installing.state === 'redundant') { clearTimeout(timeout); reject(new Error('Candidate service worker install was rejected')); }
      };
      installing.addEventListener('statechange', check);
      check();
    });
  });
  const candidateCaches = await page.evaluate(() => caches.keys());
  const candidateCache = candidateCaches.find(name => name === 'lnd-demo-v16.5.13-auth-deferred-2');
  expect(candidateCache).toBeTruthy();
  expect(candidateCaches).toContain(rollbackCacheName);
  expect(candidateCaches).toContain('lnd-demo-v16.5.13-auth-deferred-2');
  await page.reload();
  expect(await page.evaluate(() => window.__lndCandidateVersion)).toBe('v16.5.13-auth-deferred.2');
  const upgraded = await state(page);
  expect(upgraded.transactions[0]).toMatchObject({ id: 99001, customer: 'Synthetic Upgrade Customer' });
  expect(upgraded.transactions[0].payments).toHaveLength(3);
  expect(upgraded.transactions[0].payments[0]).not.toHaveProperty('timestamp');
  expect(upgraded.transactions[0].payments[1].timestamp).toBe(dayStart);
  expect(upgraded.history[0]).toMatchObject({ id: 99000, status: 'Released' });
  expect(upgraded.customers).toContainEqual(expect.objectContaining({ name: 'Synthetic Upgrade Customer', phone: '0000000000' }));
  expect(upgraded.inventory.products).toContainEqual(expect.objectContaining({ id: 'synthetic-upgrade-stock', name: 'Synthetic Upgrade Stock' }));
  expect(upgraded.uiSettings).toMatchObject({ operationsTracking: false, customerIdentification: 'required', newOrderLayout: 'classic' });
  expect(upgraded.printSettings).toMatchObject({ transport: 'bridge', paperWidthMm: 80, receiptShopName: 'Synthetic Upgrade Shop' });
  expect(await readSyntheticProof(page)).toMatchObject({ id: 'synthetic-upgrade-proof', type: 'image/png' });
  expect(await readSyntheticMerchantQr(page)).toEqual(merchantBefore);

  // A migrated account written while authentication is disabled must remain
  // usable by the .12 authentication-compatible recovery build.
  const migratedCredential = await page.evaluate(async key => {
    const current = JSON.parse(localStorage.getItem(key));
    const pin = '246810';
    const salt = Uint8Array.from({ length: 16 }, (_, index) => index + 23);
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    const verifier = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, material, 256));
    const encode = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    const credential = { version: 1, algorithm: 'PBKDF2-HMAC-SHA-256', iterations: 600000, salt: encode(salt), verifier: encode(verifier) };
    current.users.push({ id: 'synthetic-migrated-attendant', name: 'Synthetic Migrated Attendant', role: 'attendant', active: true, credential, pinSetupRequired: false, mustChangePin: false, authFailures: 0, authLockLevel: 0, authLockedUntil: 0 });
    current.session = { userId: null, shiftStart: null, shiftUserId: null, locked: true };
    localStorage.setItem(key, JSON.stringify(current));
    return credential;
  }, storageKey);

  // Represent a legitimate record written while the new application is active.
  // The snapshot fields are deliberately retained as historical data on rollback.
  await page.evaluate(() => {
    const current = JSON.parse(localStorage.getItem('lndPublicDemo'));
    current.transactions.push({
      id: 99002, createdAt: Date.now(), customer: 'Synthetic Post-Upgrade Customer', phone: '0000000001',
      total: 225, subtotal: 225, items: [['Full Service', 1, 210], ['Extra Detergent', 1, 15]],
      charges: [{ component: 'service', name: 'Full Service', amount: 210 }, { component: 'detergent-extra', name: 'Extra Detergent', amount: 15 }],
      payments: [{ paymentId: 'synthetic-post-upgrade-payment', transactionId: 99002, amount: 50, method: 'Cash', status: 'Verified' }],
      loads: [{ id: '99002-1', serviceId: 'full', consumablePricing: {
        version: 2, serviceId: 'full', serviceName: 'Full Service', actorId: 'owner', actorName: 'Synthetic Owner', servicePriceSnapshot: 210,
        supplies: [{ kind: 'detergent', source: 'shop', productId: 'synthetic-upgrade-stock', productName: 'Synthetic Upgrade Stock',
          actualQuantity: 110, initialQuantity: 70, extraServingQuantity: 40, paidServingCount: 1, complimentaryExtraQuantity: 0,
          paidExtraCharge: 15, premiumSurchargePerLoad: 0, priceSnapshot: { initialCharge: 0, premiumSurcharge: 0, paidExtraCharge: 15 } }]
      } }]
    });
    localStorage.setItem('lndPublicDemo', JSON.stringify(current));
  });

  const restartState = await page.context().storageState();
  const restartedContext = await browser.newContext({ storageState: restartState });
  try {
    const restartedPage = await restartedContext.newPage();
    await restartedPage.goto('/upgrade/');
    await restartedPage.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.transactions?.some(t => t.id === 99001), storageKey);
    const restarted = await state(restartedPage);
    expect(restarted.transactions[0]).toMatchObject({ id: 99001, customer: 'Synthetic Upgrade Customer' });
    expect(restarted.transactions[0].payments[0]).not.toHaveProperty('timestamp');
    expect(restarted.customers).toContainEqual(expect.objectContaining({ name: 'Synthetic Upgrade Customer' }));
    expect(restarted.printSettings).toMatchObject({ receiptShopName: 'Synthetic Upgrade Shop', paperWidthMm: 80 });
    expect(await readSyntheticProof(restartedPage)).toBeNull();
  } finally {
    await restartedContext.close();
  }

  await page.request.post('/__test__/upgrade-stable');
  await page.reload();
  await page.waitForFunction(key => !!localStorage.getItem(key), storageKey);
  const rolledBack = await state(page);
  expect(rolledBack.transactions[0]).toMatchObject({ id: 99001, customer: 'Synthetic Upgrade Customer' });
  expect(rolledBack.transactions[1]).toMatchObject({
    id: 99002, customer: 'Synthetic Post-Upgrade Customer', total: 225,
    payments: [{ paymentId: 'synthetic-post-upgrade-payment', amount: 50, method: 'Cash', status: 'Verified' }],
    loads: [{ consumablePricing: { version: 2, serviceId: 'full', servicePriceSnapshot: 210,
      supplies: [{ productId: 'synthetic-upgrade-stock', actualQuantity: 110, paidServingCount: 1, paidExtraCharge: 15 }] } }]
  });
  expect(rolledBack.transactions[0].payments[0]).not.toHaveProperty('timestamp');
  expect(rolledBack.history[0]).toMatchObject({ id: 99000, status: 'Released' });
  expect(rolledBack.inventory.products).toContainEqual(expect.objectContaining({ id: 'synthetic-upgrade-stock' }));
  expect(rolledBack.printSettings).toMatchObject({ transport: 'bridge', paperWidthMm: 80, receiptShopName: 'Synthetic Upgrade Shop' });
  expect(await readSyntheticProof(page)).toMatchObject({ id: 'synthetic-upgrade-proof', type: 'image/png' });
  expect(await readSyntheticMerchantQr(page)).toEqual(merchantBefore);
  expect(rolledBack.users).toContainEqual(expect.objectContaining({ id: 'synthetic-migrated-attendant', credential: migratedCredential }));
  expect(rolledBack.users.find(user => user.id === 'synthetic-migrated-attendant')).toMatchObject({ pinSetupRequired: false, mustChangePin: false });
  expect(rolledBack.users.find(user => user.id === 'synthetic-migrated-attendant')).not.toHaveProperty('pinHash');
  const rollbackAuthRuntime = await page.evaluate(() => ({ verifier: typeof window.verifyLndUserPin, crypto: typeof window.lndLocalAuthCrypto, scripts: [...document.scripts].map(script => script.src).filter(src => src.includes('local-auth')),
    resources: performance.getEntriesByType('resource').map(entry => entry.name).filter(name => name.includes('local-auth')) }));
  expect(rollbackAuthRuntime, 'rollback authentication verifier loaded').toMatchObject({ verifier: 'function', crypto: 'object' });
  expect(await page.evaluate(() => window.verifyLndUserPin?.(state.users.find(user => user.id === 'synthetic-migrated-attendant'), '246810'))).toBeTruthy();
  await expect(page.locator('#authOverlay')).toBeVisible();
  await page.locator('#authUserList button').filter({ hasText: 'Synthetic Migrated Attendant' }).click();
  await page.locator('#authPin').fill('246810');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  expect(await page.evaluate(() => ({ role: window.currentUser()?.role, canAdjustStock: window.hasPermission?.('inventory.adjust') }))).toEqual({ role: 'attendant', canAdjustStock: false });
});
