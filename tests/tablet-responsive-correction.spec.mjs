import { test, expect } from './chrome-cdp-fixtures.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const stage = process.env.LND_LAYOUT_STAGE === 'before' ? 'before' : 'after';
const evidenceDir = path.resolve(process.env.LND_UX_RELEASE_EVIDENCE_DIR ? path.join(process.env.LND_UX_RELEASE_EVIDENCE_DIR,'responsive',stage) : path.join('artifacts/tablet-ux/v16.5.10-dev.2.2.17',stage));

async function signIn(page) {
  await page.goto('/');
  await page.waitForFunction(() => !!localStorage.getItem('lndPublicDemo'));
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('lndPublicDemo'));
    state.uiSettings.operationsTracking = true;
    state.uiSettings.machineTracking = true;
    localStorage.setItem('lndPublicDemo', JSON.stringify(state));
  });
  await page.reload();
  const overlay = page.locator('#authOverlay');
  if (await overlay.isVisible()) {
    await page.locator('#authUserList button').filter({ hasText: 'Sys Admin' }).first().click();
    await page.locator('#authPin').fill('098765');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
}

async function setViewport(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  ));
}

async function addRepresentativeOrder(page) {
  await page.locator('#services .svc-regular').click();
  await page.locator('#services .svc-full').click();
  await page.locator('#useExactPayment').click();
}

test('counter layout uses three panels at target and boundary landscape viewports', async ({ page }) => {
  await signIn(page);
  await addRepresentativeOrder(page);
  await mkdir(evidenceDir, { recursive: true });

  for (const [width, height] of [[1097, 634], [1024, 600], [1180, 800], [1280, 800]]) {
    await setViewport(page, width, height);
    if (width === 1097) await page.screenshot({ path: path.join(evidenceDir, 'new-order-1097x634.png') });
    await expect(page.locator('#newOrderLayoutRoot')).toHaveClass(/wide-landscape/);
    const geometry = await page.evaluate(() => {
      const box = selector => {
        const { x, y, width, height, right, bottom } = document.querySelector(selector).getBoundingClientRect();
        return { x, y, width, height, right, bottom };
      };
      const nav = box('#nav');
      const header = box('.top');
      const left = box('.order-left');
      const middle = box('.order-middle');
      const right = box('.order-right');
      const amount = box('#paymentAmount');
      const checkout = box('#checkout');
      return {
        viewport: { width: innerWidth, height: innerHeight, pageWidth: document.documentElement.scrollWidth },
        nav, header, left, middle, right, amount, checkout,
        dockInBody: document.querySelector('#lndCheckoutDock').parentElement === document.body,
        checkoutInPaymentPanel: document.querySelector('#checkout').closest('.order-right') === document.querySelector('.order-right'),
        heading: document.querySelector('.lnd-wide-items-heading')?.textContent?.trim()
      };
    });
    expect(geometry.viewport.pageWidth).toBeLessThanOrEqual(width);
    expect(geometry.header.height).toBeLessThanOrEqual(58);
    expect(geometry.nav.width).toBeGreaterThanOrEqual(76);
    expect(geometry.left.width).toBeGreaterThanOrEqual(215);
    expect(geometry.middle.width).toBeGreaterThanOrEqual(335);
    expect(geometry.right.width).toBeGreaterThanOrEqual(280);
    expect(geometry.left.right).toBeLessThanOrEqual(geometry.middle.x + 1);
    expect(geometry.middle.right).toBeLessThanOrEqual(geometry.right.x + 1);
    expect(geometry.checkoutInPaymentPanel).toBe(true);
    expect(geometry.dockInBody).toBe(false);
    expect(geometry.heading).toBe('Items & Charges');
    expect(geometry.checkout.y).toBeGreaterThanOrEqual(0);
    expect(geometry.checkout.bottom).toBeLessThanOrEqual(height + 2);
    expect(geometry.checkout.y < geometry.amount.bottom && geometry.checkout.bottom > geometry.amount.y).toBe(false);
  }
});

test('keyboard focus preserves the three-panel mode and checkout recovers after dismissal', async ({ page }) => {
  await setViewport(page, 1097, 634);
  await signIn(page);
  await addRepresentativeOrder(page);
  await expect(page.locator('#newOrderLayoutRoot')).toHaveClass(/wide-landscape/);

  await page.locator('#paymentAmount').focus();
  await expect(page.locator('body')).toHaveClass(/keyboard-open/);
  await expect(page.locator('body')).not.toHaveClass(/keyboard-resized/);
  await expect(page.locator('#newOrderLayoutRoot')).toHaveClass(/wide-landscape/);
  await page.evaluate(() => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { width: 1097, height: 226, offsetTop: 0, offsetLeft: 0, scale: 1, addEventListener() {}, removeEventListener() {} }
    });
    window.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('body')).toHaveClass(/keyboard-resized/);
  await expect(page.locator('#newOrderLayoutRoot')).toHaveClass(/wide-landscape/);
  await expect.poll(async () => {
    const field = await page.locator('#paymentAmount').boundingBox();
    const action = await page.locator('#checkout').boundingBox();
    return !!field && !!action && field.y + field.height <= 226 && action.y + action.height <= 226;
  }).toBe(true);

  const focused = await page.locator('#paymentAmount').boundingBox();
  const checkout = await page.locator('#checkout').boundingBox();
  expect(focused).not.toBeNull();
  expect(checkout).not.toBeNull();
  expect(focused.y + focused.height).toBeLessThanOrEqual(226);
  expect(checkout.y + checkout.height).toBeLessThanOrEqual(226);

  await page.evaluate(() => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { width: 1097, height: 634, offsetTop: 0, offsetLeft: 0, scale: 1, addEventListener() {}, removeEventListener() {} }
    });
    window.dispatchEvent(new Event('resize'));
  });
  await page.locator('#paymentAmount').press('Enter');
  await expect(page.locator('body')).not.toHaveClass(/keyboard-open/);
  await page.setViewportSize({ width: 1097, height: 634 });
  await expect(page.locator('#newOrderLayoutRoot')).toHaveClass(/wide-landscape/);
  const recovered = await page.locator('#checkout').boundingBox();
  expect(recovered.y + recovered.height).toBeLessThanOrEqual(634);
});

test('landscape pages use compact breakpoints at the target tablet dimensions', async ({ page }) => {
  await signIn(page);
  const pagesDir = path.resolve(process.env.LND_UX_PAGE_EVIDENCE_DIR || (process.env.LND_UX_RELEASE_EVIDENCE_DIR ? path.join(process.env.LND_UX_RELEASE_EVIDENCE_DIR,'responsive','pages') : 'artifacts/tablet-ux/v16.5.10-dev.2.2.17/pages'));
  await mkdir(pagesDir, { recursive: true });
  for (const [width, height] of [[1097, 634], [1024, 600]]) {
    await setViewport(page, width, height);
    for (const screen of ['dashboard', 'orders', 'customers', 'operations', 'servicesAdmin', 'inventory', 'audit']) {
      await page.locator(`#nav [data-screen="${screen}"]`).click();
      await expect(page.locator(`#${screen}`)).toHaveClass(/active/);
      if (width === 1097) {
        if (screen === 'dashboard') {
          await page.locator('#reportPeriod').selectOption('all');
          await expect(page.locator('#reportContent')).toBeVisible();
        }
        if (screen === 'inventory') await expect(page.locator('#inventoryRedesignRoot')).toBeVisible();
        await page.screenshot({ path: path.join(pagesDir, `${screen}-landscape-1097x634.png`) });
      }
      const geometry = await page.evaluate(() => ({
        screenWidth: document.querySelector('.screen.active').getBoundingClientRect().width,
        pageWidth: document.documentElement.scrollWidth,
        activeScreens: document.querySelectorAll('.screen.active').length,
        settingsColumns: getComputedStyle(document.querySelector('#servicesAdmin')).gridTemplateColumns.split(' ').length,
        dashboardColumns: getComputedStyle(document.querySelector('#dashboard .report-grid')).gridTemplateColumns.split(' ').length
      }));
      expect(geometry.activeScreens).toBe(1);
      expect(geometry.pageWidth).toBeLessThanOrEqual(width);
      expect(geometry.screenWidth).toBeGreaterThan(0);
      if (screen === 'dashboard') expect(geometry.dashboardColumns).toBe(6);
      if (screen === 'servicesAdmin') expect(geometry.settingsColumns).toBe(2);
    }
  }
});
