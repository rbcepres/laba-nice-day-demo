import { test, expect } from './chrome-cdp-fixtures.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const evidence = path.resolve('artifacts/tablet-ux/v16.5.10-dev.2.2.19');
const storageKey = 'lndPublicDemo';

async function signIn(page) {
  await page.goto('/');
  await page.waitForFunction(key => !!localStorage.getItem(key), storageKey);
  const overlay = page.locator('#authOverlay');
  if (await overlay.isVisible()) {
    await page.locator('#authUserList button').filter({ hasText: 'Owner' }).first().click();
    await page.locator('#authPin').fill('567890');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
}

test('manifest standalone settings and service worker scope remain consistent', async ({ page }) => {
  await signIn(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const pwa = await page.evaluate(async () => {
    const response = await fetch('./manifest.webmanifest');
    const manifest = await response.json();
    const registration = await navigator.serviceWorker.getRegistration('./');
    return {
      manifest, manifestURL: response.url, registrationScope: registration?.scope,
      serviceWorkerScript: registration?.active?.scriptURL,
      displayModeStandalone: matchMedia('(display-mode: standalone)').matches,
    };
  });
  const manifestURL = new URL(pwa.manifestURL);
  expect(pwa.manifest.display).toBe('standalone');
  expect(pwa.manifest.start_url).toBe('./');
  expect(pwa.manifest.scope).toBe('./');
  expect(new URL(pwa.manifest.start_url, manifestURL).pathname).toBe(new URL('./', manifestURL).pathname);
  expect(new URL(pwa.manifest.scope, manifestURL).pathname).toBe(new URL('./', manifestURL).pathname);
  expect(pwa.registrationScope).toBe(new URL('./', manifestURL).href);
  expect(new URL(pwa.serviceWorkerScript).pathname).toBe(new URL('./sw.js', manifestURL).pathname);
  // Playwright runs this as a regular Chrome tab; installed-app mode still needs device confirmation.
  expect(pwa.displayModeStandalone).toBe(false);
});

test('reduced-height Chrome landscape keeps navigation and New Order usable', async ({ page }) => {
  await signIn(page);
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services button').first().click();
  await expect(page.locator('#checkout')).toBeVisible();
  await mkdir(evidence, { recursive: true });

  for (const height of [450, 500, 599, 600, 634]) {
    await page.setViewportSize({ width: 1097, height });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(page.locator('#newOrderLayoutRoot')).toHaveClass(/wide-landscape/);
    await expect(page.locator('#nav')).toHaveCSS('position', 'fixed');

    const layout = await page.evaluate(() => {
      const box = selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return { x:r.x, y:r.y, right:r.right, bottom:r.bottom, width:r.width, height:r.height };
      };
      const nav=box('#nav'),header=box('.top'),main=box('main.wrap');
      const left=box('#pos .order-left'),middle=box('#pos .order-middle'),right=box('#pos .order-right');
      const dock=document.querySelector('#lndCheckoutDock'),checkout=box('#checkout');
      return {
        viewport:{width:innerWidth,height:innerHeight,pageWidth:document.documentElement.scrollWidth},
        nav,header,main,left,middle,right,checkout,
        dockPortal:dock.classList.contains('dock-portal'),dockInBody:dock.parentElement===document.body,
        checkoutInPayment:document.querySelector('#checkout').closest('.order-right')===document.querySelector('.order-right'),
      };
    });

    expect(layout.viewport.pageWidth).toBeLessThanOrEqual(1097);
    expect(layout.nav.bottom).toBeLessThanOrEqual(height+1);
    expect(layout.nav.y).toBeGreaterThanOrEqual(layout.header.bottom-1);
    expect(layout.nav.right).toBeLessThanOrEqual(layout.main.x+1);
    expect(layout.left.width).toBeGreaterThanOrEqual(215);
    expect(layout.middle.width).toBeGreaterThanOrEqual(315);
    expect(layout.right.width).toBeGreaterThanOrEqual(265);
    expect(layout.left.right).toBeLessThanOrEqual(layout.middle.x+1);
    expect(layout.middle.right).toBeLessThanOrEqual(layout.right.x+1);
    expect(layout.checkoutInPayment).toBe(true);
    expect(layout.dockPortal).toBe(false);
    expect(layout.dockInBody).toBe(false);
    expect(layout.checkout.bottom).toBeLessThanOrEqual(height+1);
    expect(layout.checkout.width).toBeGreaterThanOrEqual(120);

    const nav=page.locator('#nav'),tabs=nav.locator('button:visible');
    expect(await tabs.count()).toBeGreaterThanOrEqual(5);
    const last=tabs.last();
    await last.scrollIntoViewIfNeeded();
    const navBox=await nav.boundingBox(),tabBox=await last.boundingBox();
    expect(tabBox.x).toBeGreaterThanOrEqual(navBox.x-1);
    expect(tabBox.x+tabBox.width).toBeLessThanOrEqual(navBox.x+navBox.width+1);
    expect(tabBox.y).toBeGreaterThanOrEqual(navBox.y-1);
    expect(tabBox.y+tabBox.height).toBeLessThanOrEqual(navBox.y+navBox.height+1);
    await last.click();
    await expect(last).toHaveClass(/active/);
    await page.locator('#nav [data-screen="pos"]').click();
    await expect(page.locator('#newOrderLayoutRoot')).toHaveClass(/wide-landscape/);

    if (height===450 || height===634) {
      await page.screenshot({ path: path.join(evidence, 'regular-chrome-landscape-1097x'+height+'.png') });
    }
  }
});

test('receipt and label previews use landscape columns, keep controls fixed, and preserve preview content', async ({ page }) => {
  await page.route('http://127.0.0.1:8765/**', route => {
    const endpoint = new URL(route.request().url()).pathname;
    const body = endpoint === '/status'
      ? { ready: true, savedPrinter: 'Synthetic Preview Printer' }
      : endpoint === '/drawer' ? { accepted: true } : { ok: true, complete: true };
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await signIn(page);
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services button').first().click();
  await page.locator('#useExactPayment').click();
  await page.locator('#checkout').click();
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)).transactions.length, storageKey)).toBe(1);
  const transaction = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).transactions[0], storageKey);
  await mkdir(evidence, { recursive: true });
  await page.evaluate(t => btPrintReceipt(t), transaction);
  const modal = page.locator('#genericModalBox.print-preview-modal');
  await expect(modal).toBeVisible();
  const receiptPreview = page.locator('#genericModalBox .bt-preview-scroll');
  await expect(receiptPreview).toContainText('Total payments recorded');
  await expect(receiptPreview).toContainText('Cash');
  await expect(receiptPreview).toContainText('Cash received');
  await expect(receiptPreview).toContainText('Change');
  const receiptMarkupBeforeResize = await receiptPreview.evaluate(e => e.innerHTML);

  const readLayout = async () => page.evaluate(() => {
    const box = e => { if(!e)return null;const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}; };
    const modal=document.querySelector('#genericModalBox'),preview=document.querySelector('.bt-preview-scroll');
    const footer=document.querySelector('.bt-preview-footer'),cancel=document.querySelector('#btPreviewCancel'),print=document.querySelector('#btPreviewPrint');
    return {
      display:getComputedStyle(modal).display,
      columns:getComputedStyle(modal).gridTemplateColumns,
      modal:box(modal),preview:box(preview),footer:box(footer),cancel:box(cancel),print:box(print),
      previewOverflow:getComputedStyle(preview).overflowY,
      previewScrollHeight:preview.scrollHeight,previewClientHeight:preview.clientHeight,
      transport:box(document.querySelector('.bt-preview-transport')),
    };
  });
  for (const height of [634,450]) {
    await page.setViewportSize({width:1097,height});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const g=await readLayout();
    expect(g.display).toBe('grid');
    expect(g.columns.trim().split(/\s+/)).toHaveLength(2);
    expect(g.preview.x).toBeGreaterThanOrEqual(g.transport.right-1);
    expect(g.preview.x).toBeGreaterThan(g.modal.x+g.modal.width*0.43);
    expect(g.preview.width).toBeGreaterThan(400);
    expect(g.previewOverflow).toBe('auto');
    expect(await receiptPreview.evaluate(e => e.innerHTML)).toBe(receiptMarkupBeforeResize);
    expect(g.footer.y).toBeGreaterThanOrEqual(g.modal.y);
    expect(g.footer.bottom).toBeLessThanOrEqual(g.modal.bottom+1);
    for (const action of [g.cancel,g.print]) {
      expect(action).not.toBeNull();
      expect(action.y).toBeGreaterThanOrEqual(g.footer.y-1);
      expect(action.bottom).toBeLessThanOrEqual(g.footer.bottom+1);
    }
    if (height===634) await page.screenshot({path:path.join(evidence,'receipt-preview-two-column-1097x634.png')});
    if (height===450) await page.screenshot({path:path.join(evidence,'receipt-preview-two-column-1097x450.png')});
  }
  await page.locator('#btPreviewCancel').click();

  const load=transaction.loads[0];
  await page.evaluate(({t,l})=>window.printLoadLabel(t,l),{t:transaction,l:load});
  await expect(page.locator('#btLabelPreviewNext')).toBeVisible();
  const labelPreview=page.locator('#genericModalBox .bt-preview-scroll');
  const labelMarkupBeforeResize=await labelPreview.evaluate(e=>e.innerHTML);
  await page.setViewportSize({width:1097,height:450});
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const labelLayout=await readLayout();
  expect(labelLayout.display).toBe('grid');
  expect(labelLayout.preview.x).toBeGreaterThanOrEqual(labelLayout.transport.right-1);
  expect(labelLayout.preview.x).toBeGreaterThan(labelLayout.modal.x+labelLayout.modal.width*0.43);
  expect(labelLayout.footer.bottom).toBeLessThanOrEqual(labelLayout.modal.bottom+1);
  const labelPrint=await page.locator('#btLabelPreviewNext').boundingBox();
  expect(labelPrint.y).toBeGreaterThanOrEqual(labelLayout.footer.y-1);
  expect(labelPrint.y+labelPrint.height).toBeLessThanOrEqual(labelLayout.footer.bottom+1);
  expect(await labelPreview.evaluate(e=>e.innerHTML)).toBe(labelMarkupBeforeResize);
  await page.screenshot({path:path.join(evidence,'label-preview-two-column-1097x450.png')});
  await page.locator('#btLabelPreviewCancel').click();

  await page.setViewportSize({width:800,height:1280});
  await page.evaluate(t=>window.btPrintReceipt(t),transaction);
  await expect(modal).toBeVisible();
  const portrait=await readLayout();
  expect(portrait.display).not.toBe('grid');
  expect(portrait.preview.y).toBeGreaterThanOrEqual(portrait.transport.y);
  expect(portrait.footer.y).toBeGreaterThanOrEqual(portrait.preview.y);
  await page.screenshot({path:path.join(evidence,'receipt-preview-single-column-800x1280.png')});
});
