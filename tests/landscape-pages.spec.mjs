import { test, expect } from './chrome-cdp-fixtures.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const screenshotDir = path.resolve(process.env.LND_UX_PAGE_EVIDENCE_DIR || 'artifacts/tablet-ux/pages');

async function signInSysAdmin(page) {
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

async function openScreen(page, screen) {
  await page.locator(`#nav [data-screen="${screen}"]`).click();
  await expect(page.locator(`#${screen}`)).toHaveClass(/active/);
  await expect(page.locator('.screen:visible')).toHaveCount(1);
}

test('enabled screens adapt to landscape, portrait and phone without horizontal page overflow', async ({ page }) => {
  await signInSysAdmin(page);
  await openScreen(page, 'pos');
  await page.locator('#services .svc-regular').click();
  await page.locator('#paymentAmount').fill('190');
  await page.locator('#checkout').click();
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('lndPublicDemo'))?.transactions?.length || 0
  )).toBe(1);
  await expect(page.locator('#genericModal')).toHaveClass(/show/);
  const assignmentConfirm = page.locator('#baConfirm, #saConfirm').first();
  await assignmentConfirm.click();

  const viewports = [
    { name: 'landscape-1280x800', width: 1280, height: 800, landscape: true },
    { name: 'portrait-800x1280', width: 800, height: 1280, landscape: false },
    { name: 'phone-390x844', width: 390, height: 844, landscape: false }
  ];
  const screens = ['dashboard', 'orders', 'customers', 'operations', 'servicesAdmin', 'inventory', 'audit'];
  await mkdir(screenshotDir, { recursive: true });

  for (const viewport of viewports) {
    await setViewport(page, viewport.width, viewport.height);
    for (const screen of screens) {
      await openScreen(page, screen);
      if (screen === 'dashboard') {
        await page.locator('#reportPeriod').selectOption('all');
        await expect(page.locator('#reportContent')).toBeVisible();
        const kpis = await page.locator('#dashboard .report-grid').evaluate(el => ({
          columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          pageWidth: document.documentElement.scrollWidth
        }));
        if (viewport.landscape) expect(kpis.columns).toBe(6);
        expect(kpis.scrollWidth).toBeLessThanOrEqual(kpis.clientWidth + 1);
        if (viewport.name === 'landscape-1280x800') {
          await page.screenshot({ path: path.join(screenshotDir, `dashboard-${viewport.name}.png`) });
        }
      }
      if (screen === 'orders') {
        await expect(page.locator('#activeTransactions .txn-card')).toHaveCount(1);
        const cardBox = await page.locator('#activeTransactions .txn-card').first().boundingBox();
        expect(cardBox.width).toBeLessThanOrEqual(380);
        if (viewport.landscape) {
          const cols = await page.locator('#activeTransactions').evaluate(el =>
            getComputedStyle(el.querySelector('.transaction-cards')).gridTemplateColumns.split(' ').length
          );
          expect(cols).toBeGreaterThanOrEqual(2);
        }
        if (viewport.name === 'landscape-1280x800') {
          await page.screenshot({ path: path.join(screenshotDir, `transactions-${viewport.name}.png`) });
        }
      }
      if (screen === 'customers') {
        await expect(page.locator('#customerTable')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
        if (viewport.name === 'landscape-1280x800') {
          await page.screenshot({ path: path.join(screenshotDir, `customers-${viewport.name}.png`) });
        }
      }
      if (screen === 'operations') {
        await expect(page.locator('#opsDryerGrid')).toBeVisible();
        if (viewport.landscape) {
          const cols = await page.locator('#operations').evaluate(el =>
            getComputedStyle(el).gridTemplateColumns.split(' ').length
          );
          expect(cols).toBe(2);
        }
      }
      if (screen === 'servicesAdmin') {
        await expect(page.locator('#settingsTabs')).toBeVisible();
        for (const tab of ['general', 'services', 'operations', 'machines', 'printing', 'payments', 'access', 'system']) {
          const button = page.locator(`#settingsTabs [data-settings-tab="${tab}"]`);
          await expect(button).toBeVisible();
          if (tab === 'printing') {
            await button.click();
            await expect(page.locator('[data-settings-panel="printing"]')).toHaveClass(/active/);
            if (viewport.name === 'landscape-1280x800') {
              await page.screenshot({ path: path.join(screenshotDir, `settings-${viewport.name}.png`) });
            }
          }
        }
      }
      if (screen === 'inventory') {
        await expect(page.locator('#inventoryRedesignRoot')).toBeVisible();
        await expect(page.locator('.ir-list-scroll')).toBeVisible();
        await page.locator('[data-ir-page="history"]').click();
        await expect(page.locator('.ir-history-list')).toBeVisible();
        await page.locator('[data-ir-page="stock"]').click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
        if (viewport.name === 'landscape-1280x800') {
          await expect(page.locator('#inventoryRedesignRoot')).toBeVisible();
          await page.screenshot({ path: path.join(screenshotDir, `inventory-${viewport.name}.png`) });
        }
      }
      if (screen === 'audit') await expect(page.locator('#auditLog')).toBeVisible();

      const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(pageWidth, `${screen} at ${viewport.name}`).toBeLessThanOrEqual(viewport.width);
    }
  }
});

test('tablet viewport diagnostic is read-only and reports keyboard-sized viewport changes', async ({ page }) => {
  const initialStorageLength=await page.evaluate(()=>localStorage.length);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/tablet-viewport-diagnostic.html');
  await expect(page.locator('#cssViewport')).toContainText('1280 × 800');
  await expect(page.locator('#dpr')).not.toBeEmpty();
  await expect(page.locator('#orientation')).toContainText('landscape');
  await expect(page.locator('#standalone')).toHaveText('No');
  expect(await page.evaluate(() => localStorage.length)).toBe(initialStorageLength);

  await page.locator('#keyboardProbe').focus();
  await page.setViewportSize({ width: 1280, height: 420 });
  await expect(page.locator('#keyboardChange')).toContainText('Open · visible area reduced');
  expect(await page.evaluate(() => localStorage.length)).toBe(initialStorageLength);
  await page.locator('#keyboardProbe').blur();
  await expect(page.locator('#keyboardChange')).toHaveText('Closed / not detected');
});
