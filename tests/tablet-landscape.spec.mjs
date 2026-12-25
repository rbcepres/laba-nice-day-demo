import { test, expect } from './chrome-cdp-fixtures.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const evidenceDir = path.resolve(process.env.LND_UX_EVIDENCE_DIR || 'artifacts/tablet-ux/after');

async function signIn(page) {
  await page.goto('/');
  const overlay = page.locator('#authOverlay');
  if (await overlay.isVisible()) {
    await page.locator('#authUserList button').filter({ hasText: 'Sys Admin' }).first().click();
    await page.locator('#authPin').fill('098765');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
  await page.locator('#nav [data-screen="pos"]').click();
  await expect(page.locator('#pos')).toBeVisible();
}

async function setViewport(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  ));
}

async function addRegularService(page) {
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services .svc-regular').click();
}

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test('wide landscape panels fit at the tested tablet CSS viewports and keep checkout visible', async ({ page }) => {
  for (const [width, height] of [[1280, 800], [1180, 800]]) {
    await setViewport(page, width, height);
    await expect(page.locator('#newOrderLayoutRoot')).toHaveClass(/wide-landscape/);
    await expect(page.locator('.order-left > .lnd-panel-heading')).toHaveText('Customer & Service');

    const geometry = await page.evaluate(() => {
      const header = document.querySelector('.top');
      const nav = document.querySelector('#nav');
      const rect = selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
      };
      return {
        header: { height: header.getBoundingClientRect().height, cssHeight: getComputedStyle(header).height },
        nav: { top: getComputedStyle(nav).top, y: nav.getBoundingClientRect().y },
        viewport: { width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth },
        left: rect('.order-left'),
        middle: rect('.order-middle'),
        right: rect('.order-right'),
        amount: rect('#paymentAmount'),
        checkout: rect('#checkout')
      };
    });

    expect(geometry.header.height).toBeLessThanOrEqual(60);
    expect(geometry.nav.y).toBeLessThanOrEqual(geometry.header.height + 1);
    expect(geometry.viewport.scrollWidth).toBeLessThanOrEqual(width);
    expect(geometry.left.width).toBeGreaterThanOrEqual(219);
    expect(geometry.middle.width).toBeGreaterThanOrEqual(349);
    expect(geometry.right.width).toBeGreaterThanOrEqual(289);
    expect(geometry.left.right).toBeLessThanOrEqual(geometry.middle.x + 1);
    expect(geometry.middle.right).toBeLessThanOrEqual(geometry.right.x + 1);
    expect(geometry.checkout.y).toBeGreaterThanOrEqual(0);
    expect(geometry.checkout.bottom).toBeLessThanOrEqual(height + 2);
    const overlapsAmount = geometry.checkout.y < geometry.amount.bottom && geometry.checkout.bottom > geometry.amount.y;
    expect(overlapsAmount).toBe(false);
  }

  await setViewport(page, 1023, 768);
  await expect(page.locator('#newOrderLayoutRoot')).not.toHaveClass(/wide-landscape/);
  const medium = await page.evaluate(() => {
    const dock = document.querySelector('#checkout').getBoundingClientRect();
    const amount = document.querySelector('#paymentAmount').getBoundingClientRect();
    return {
      scrollWidth: document.documentElement.scrollWidth,
      dockBottom: dock.bottom,
      overlap: dock.top < amount.bottom && dock.bottom > amount.top,
      dockVisible: getComputedStyle(document.querySelector('#lndCheckoutDock')).visibility !== 'hidden'
    };
  });
  expect(medium.scrollWidth).toBeLessThanOrEqual(1023);
  expect(medium.dockBottom).toBeLessThanOrEqual(770);
  expect(medium.dockVisible).toBe(true);
  expect(medium.overlap).toBe(false);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const summary = await page.locator('#orderPaymentSummary').boundingBox();
  const dock = await page.locator('#lndCheckoutDock').boundingBox();
  expect(summary).not.toBeNull();
  expect(dock).not.toBeNull();
  expect(summary.y + summary.height).toBeLessThanOrEqual(dock.y);
});

test('portrait and phone navigation reflows without losing destinations', async ({ page }) => {
  for (const [width, height] of [[800, 1280], [390, 844]]) {
    await setViewport(page, width, height);
    await expect(page.locator('#newOrderLayoutRoot')).not.toHaveClass(/wide-landscape/);
    const customers = page.locator('#nav [data-screen="customers"]');
    await customers.scrollIntoViewIfNeeded();
    await expect(customers).toBeVisible();
    await customers.click();
    await expect(page.locator('#customers')).toHaveClass(/active/);
    await page.locator('#nav [data-screen="pos"]').scrollIntoViewIfNeeded();
    await page.locator('#nav [data-screen="pos"]').click();
    await expect(page.locator('#pos')).toHaveClass(/active/);
    await expect(page.locator('#checkout')).toBeVisible();
  }
});

test('fresh and reset configuration defaults are Sales Recorder with optional print prompts off', async ({ page }) => {
  const firstState = await page.evaluate(() => JSON.parse(localStorage.getItem('lndPublicDemo') || 'null'));
  expect(firstState.uiSettings.showDemoLabels).toBe(false);
  expect(firstState.uiSettings.customerIdentification).toBe('conditional');
  expect(firstState.uiSettings.defaultPaymentMethod).toBe('Cash');
  expect(firstState.uiSettings.defaultPaymentAmount).toBe('exact');
  expect(firstState.uiSettings.operationsTracking).toBe(false);
  expect(firstState.uiSettings.machineTracking).toBe(false);
  expect(firstState.uiSettings.advancedOrderFields).toBe('collapsed');
  expect(firstState.printSettings.offerReceiptAfterOrder).toBe(false);
  expect(firstState.printSettings.offerLabelsAfterOrder).toBe(false);

  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('lndPublicDemo'));
    state.uiSettings.showDemoLabels = true;
    state.printSettings.offerReceiptAfterOrder = true;
    state.printSettings.offerLabelsAfterOrder = true;
    state.uiSettings.defaultPaymentAmount = 'zero';
    localStorage.setItem('lndPublicDemo', JSON.stringify(state));
  });
  await page.reload();
  await signIn(page);
  let saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lndPublicDemo')));
  expect(saved.uiSettings.showDemoLabels).toBe(true);
  expect(saved.printSettings.offerReceiptAfterOrder).toBe(true);
  expect(saved.printSettings.offerLabelsAfterOrder).toBe(true);
  expect(saved.uiSettings.defaultPaymentAmount).toBe('zero');

  const resetDefaults = await page.evaluate(() => {
    const fresh = createFreshDemoState();
    return {
      uiSettings: fresh.uiSettings,
      printSettings: fresh.printSettings
    };
  });
  expect(resetDefaults.uiSettings.showDemoLabels).toBe(false);
  expect(resetDefaults.uiSettings.customerIdentification).toBe('conditional');
  expect(resetDefaults.uiSettings.defaultPaymentAmount).toBe('exact');
  expect(resetDefaults.printSettings.offerReceiptAfterOrder).toBe(false);
  expect(resetDefaults.printSettings.offerLabelsAfterOrder).toBe(false);
});

test('standard consumables stay automatic, customized loads are identified, and restore uses shop defaults', async ({ page }) => {
  await setViewport(page, 1280, 800);
  await page.locator('#services .svc-full').click();
  { const compactText = await page.locator('#orderSupplySummary').innerText(); expect(compactText).toContain('All Loads:'); expect(compactText).toContain('🧴 Ariel'); expect(compactText).toContain('🌸 Downy'); }
  await expect(page.locator('#orderSupplyDetails')).not.toHaveAttribute('open', '');
  await page.locator('#orderSupplyDetails > summary').click();
  await page.locator('#modifyOrderSupplies').click();
  await expect(page.locator('#genericModal')).toHaveClass(/show/);
  const detergentChoice = page.locator('#genericModal [data-cp-source="detergent"]').first();
  await expect(detergentChoice.locator('option[value="customer"]')).toHaveCount(0);
  await expect(detergentChoice.locator('option[value="none"]')).toHaveCount(0);
  const alternative = await page.evaluate(() => window.supplyItems('detergent').find(item => item.id !== state.inventory.defaults.detergent)?.id || null);
  expect(alternative).toBeTruthy();
  await detergentChoice.selectOption(alternative);
  await page.locator('#cpSave').click();
  await expect(page.locator('#orderSupplyCustomized')).toBeVisible();
  await expect(page.locator('#orderSupplyCustomized')).toHaveText('Customized');
  const alternativeName = await page.evaluate(id => window.supplyName(id), alternative);
  await expect(page.locator('#orderSupplySummary')).toContainText(alternativeName.split(/\s+/)[0]);
  await page.locator('#restoreOrderSuppliesStandard').click();
  await expect(page.locator('#orderSupplyCustomized')).toBeHidden();
  await expect(page.locator('#genericModal')).not.toHaveClass(/show/);
  { const compactText = await page.locator('#orderSupplySummary').innerText(); expect(compactText).toContain('All Loads:'); expect(compactText).toContain('🧴 Ariel'); expect(compactText).toContain('🌸 Downy'); }
});

test('cash tender, change and order persistence retain existing payment calculations', async ({ page }) => {
  await setViewport(page, 1280, 800);
  await addRegularService(page);
  await expect(page.locator('#total')).toContainText('190');
  await page.locator('#paymentAmount').fill('200');
  await expect(page.locator('#orderPaymentSummary')).toContainText('10');
  await page.locator('#checkout').click();

  await expect.poll(async () => page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('lndPublicDemo') || 'null');
    return s?.transactions?.length || 0;
  })).toBe(1);

  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('lndPublicDemo')));
  const order = state.transactions[0];
  expect(Number(order.total)).toBe(190);
  expect(order.payments).toHaveLength(1);
  expect(order.payments[0].method).toBe('Cash');
  expect(Number(order.payments[0].amount)).toBe(190);
  expect(Number(order.payments[0].cashReceived ?? order.payments[0].tendered)).toBe(200);
  expect(Number(order.payments[0].change ?? order.payments[0].cashChange)).toBe(10);

  await page.locator('#nav [data-screen="pos"]').click();
  await page.reload();
  await signIn(page);
  const afterReload = await page.evaluate(() => JSON.parse(localStorage.getItem('lndPublicDemo')));
  expect(afterReload.transactions).toHaveLength(1);
  expect(afterReload.transactions[0].id).toBe(order.id);
});

test('direct payment controls preserve Cash and GCash semantics', async ({ page }) => {
  await setViewport(page, 1180, 800);
  await addRegularService(page);
  await page.locator('[data-payment-choice="GCash"]').click();
  await expect(page.locator('#payment')).toHaveValue('GCash');
  await expect(page.locator('[data-payment-choice="GCash"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-payment-choice="Cash"]').click();
  await expect(page.locator('#payment')).toHaveValue('Cash');
  await expect(page.locator('[data-payment-choice="Cash"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#total')).toContainText('190');
});

test('keyboard-sized visual viewport keeps checkout controls inside the visible area', async ({ page }) => {
  await setViewport(page, 1024, 768);
  await addRegularService(page);
  await page.locator('#paymentAmount').focus();
  await page.evaluate(() => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { width: 1024, height: 420, offsetTop: 0, offsetLeft: 0, scale: 1, addEventListener() {}, removeEventListener() {} }
    });
    window.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('body')).toHaveClass(/keyboard-resized/);
  await expect(page.locator('#newOrderLayoutRoot')).toHaveClass(/wide-landscape/);
  const checkout = await page.locator('#checkout').boundingBox();
  expect(checkout).not.toBeNull();
  expect(checkout.y + checkout.height).toBeLessThanOrEqual(420);
  await expect(page.locator('#paymentAmount')).toBeVisible();
});

test('receipt preview keeps content scrollable and actions visible without changing the receipt content', async ({ page }) => {
  await page.route('http://127.0.0.1:8765/**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ready: true }) })
  );
  await addRegularService(page);
  await page.locator('#paymentAmount').fill('190');
  await page.locator('#checkout').click();
  await expect.poll(async () => page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('lndPublicDemo') || 'null');
    return s?.transactions?.length || 0;
  })).toBe(1);
  await page.locator('#nav [data-screen="orders"]').click();
  await page.locator('#activeTransactions .txn-card [data-menu]').first().click();
  await page.locator('#activeTransactions .txn-card [data-print-receipt]').first().click();
  await expect(page.locator('#genericModalBox.print-preview-modal')).toBeVisible();
  await expect(page.locator('.bt-preview-scroll')).toContainText('TOTAL');
  await expect(page.locator('.bt-preview-scroll')).toContainText('Regular Service');
  const scroll = page.locator('.bt-preview-scroll');
  await scroll.evaluate(el => { el.scrollTop = el.scrollHeight; });
  const footer = await page.locator('.bt-preview-footer').boundingBox();
  const print = await page.locator('#btPreviewPrint').boundingBox();
  const close = await page.locator('#btPreviewCancel').boundingBox();
  expect(footer.y).toBeGreaterThanOrEqual(0);
  expect(footer.y + footer.height).toBeLessThanOrEqual(768);
  expect(print.y + print.height).toBeLessThanOrEqual(768);
  expect(close.y + close.height).toBeLessThanOrEqual(768);
  await page.locator('#btPreviewCancel').click();
  const actionPopup = page.locator('#activeTransactions .txn-card .action-pop').first();
  if (await actionPopup.isHidden()) await page.locator('#activeTransactions .txn-card [data-menu]').first().click();
  await page.locator('#activeTransactions .txn-card [data-print-label]').first().click();
  await expect(page.locator('#genericModalBox.print-preview-modal')).toBeVisible();
  await expect(page.locator('.bt-preview-scroll')).toContainText(/REGULAR SERVICE/i);
  await expect(page.locator('#btLabelPreviewCancel')).toHaveText('Close');
  const labelFooter = await page.locator('.bt-preview-footer').boundingBox();
  expect(labelFooter.y + labelFooter.height).toBeLessThanOrEqual(768);
});

test('service worker cache retains locally committed order through offline reload and reconnect', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    if ('serviceWorker' in navigator) await navigator.serviceWorker.ready;
  });
  await page.reload();
  await signIn(page);
  await addRegularService(page);
  await page.locator('#paymentAmount').fill('190');
  await page.locator('#checkout').click();
  await expect.poll(async () => page.evaluate(() =>
    JSON.parse(localStorage.getItem('lndPublicDemo') || 'null')?.transactions?.length || 0
  )).toBe(1);
  await page.locator('#nav [data-screen="pos"]').click();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#pos')).toBeVisible();
  let offline = await page.evaluate(() => JSON.parse(localStorage.getItem('lndPublicDemo')));
  expect(offline.transactions).toHaveLength(1);
  await context.setOffline(false);
  await page.reload();
  await signIn(page);
  const online = await page.evaluate(() => JSON.parse(localStorage.getItem('lndPublicDemo')));
  expect(online.transactions).toHaveLength(1);
  expect(online.transactions[0].id).toBe(offline.transactions[0].id);
});

test('captures tablet, portrait and phone before/after comparison screenshots', async ({ page }) => {
  await mkdir(evidenceDir, { recursive: true });
  await addRegularService(page);
  await page.locator('#paymentAmount').fill('200');
  for (const [name, width, height] of [
    ['tablet-landscape-1280x800', 1280, 800],
    ['tablet-landscape-1180x800', 1180, 800],
    ['tablet-landscape-1024x768', 1024, 768],
    ['tablet-portrait-800x1280', 800, 1280],
    ['phone-390x844', 390, 844]
  ]) {
    await setViewport(page, width, height);
    await page.screenshot({ path: path.join(evidenceDir, `${name}.png`), fullPage: false });
  }
});
