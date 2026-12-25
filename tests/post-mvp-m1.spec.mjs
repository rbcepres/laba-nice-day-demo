import { test, expect } from './chrome-cdp-fixtures.mjs';

const key = 'lndPublicDemo';

async function openOwner(page) {
  await page.setViewportSize({ width: 1097, height: 634 });
  await page.goto('/');
  await page.waitForFunction(k => !!localStorage.getItem(k), key);
  const overlay = page.locator('#authOverlay');
  if (await overlay.isVisible()) {
    await page.locator('#authUserList button').filter({ hasText: 'Owner' }).first().click();
    await page.locator('#authPin').fill('567890');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
}

test('M1: landscape panels scroll independently, payment stays fixed, consumables summary and Settings rail remain usable', async ({ page }) => {
  await openOwner(page);
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services .svc-full').click();

  await expect(page.locator('#newOrderLayoutRoot')).toHaveClass(/wide-landscape/);
  { const compactText = await page.locator('#orderSupplySummary').innerText(); expect(compactText).toContain('All Loads:'); expect(compactText).toContain('🧴 Ariel'); expect(compactText).toContain('🌸 Downy'); }
  await page.locator('#orderSupplyDetails > summary').click();
  await expect(page.locator('#orderSupplyDetails')).toHaveAttribute('open', '');

  const initial = await page.evaluate(() => {
    const rect = e => { const r = e.getBoundingClientRect(); return { x:r.x, y:r.y, right:r.right, bottom:r.bottom, width:r.width, height:r.height }; };
    const root = document.querySelector('#newOrderLayoutRoot');
    const left = root.querySelector('.order-left'), middle = root.querySelector('.order-middle'), right = root.querySelector('.order-right');
    return {
      viewport: { width: innerWidth, height: innerHeight, pageHeight: document.documentElement.scrollHeight },
      panels: [left,middle,right].map(e => e ? rect(e) : null),
      overflow: [left,middle,right].map(e => e ? getComputedStyle(e).overflowY : 'missing'),
      paymentOverflow: document.querySelector('.order-confirm-footer') ? getComputedStyle(document.querySelector('.order-confirm-footer')).overflowY : 'missing',
      checkout: rect(document.querySelector('#checkout')),
      servicesY: rect(left.querySelector('.order-services')).y,
      customerY: rect(left.querySelector('#orderCustomerBlock')).y,
      expanded: rect(middle.querySelector('#orderSupplyDetails'))
    };
  });
  expect(initial.viewport.width).toBe(1097);
  expect(initial.viewport.height).toBe(634);
  for (const panel of initial.panels) expect(panel.bottom).toBeLessThanOrEqual(635);
  expect(initial.overflow.slice(0,2)).toEqual(['auto','auto']);
  expect(initial.overflow[2]).toBe('hidden');
  expect(initial.paymentOverflow).toBe('auto');
  expect(initial.checkout.y).toBeGreaterThanOrEqual(initial.panels[2].y);
  expect(initial.checkout.bottom).toBeLessThanOrEqual(initial.panels[2].bottom);
  expect(initial.servicesY).toBeLessThan(initial.customerY);
  expect(initial.expanded.x).toBeGreaterThanOrEqual(initial.panels[1].x);
  expect(initial.expanded.right).toBeLessThanOrEqual(initial.panels[1].right);

  await page.locator('#modifyOrderSupplies').click();
  const fullDetergent = page.locator('#genericModal [data-cp-source="detergent"]').first();
  await expect(fullDetergent.locator('option[value="customer"]')).toHaveCount(0);
  await expect(fullDetergent.locator('option[value="none"]')).toHaveCount(0);
  await page.locator('#cpCancel').click();
  await expect(page.locator('#total')).toContainText('210');
  { const compactText = await page.locator('#orderSupplySummary').innerText(); expect(compactText).toContain('All Loads:'); expect(compactText).toContain('🧴 Ariel'); expect(compactText).toContain('🌸 Downy'); }

  const scroll = await page.evaluate(() => {
    const layout = document.querySelector('#newOrderLayoutRoot');
    const panels = [...layout.querySelectorAll('.order-left,.order-middle,.order-right')];
    const pageY = window.scrollY;
    for (const panel of panels.slice(0,2)) panel.scrollTop = panel.scrollHeight;
    const payment = panels[2].querySelector('.order-confirm-footer');
    payment.scrollTop = payment.scrollHeight;
    return { pageY, afterPageY: window.scrollY, checkoutBottom:document.querySelector('#checkout').getBoundingClientRect().bottom, footer:payment.getBoundingClientRect().toJSON() };
  });
  expect(scroll.afterPageY).toBe(scroll.pageY);
  expect(scroll.checkoutBottom).toBeLessThanOrEqual(635);

  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  const rail = page.locator('#settingsTabs');
  const activePanel = page.locator('#servicesAdmin .settings-panel.active');
  const settingsBefore = await page.evaluate(() => ({ screen:document.querySelector('#servicesAdmin').getBoundingClientRect().height, rail:document.querySelector('#settingsTabs').getBoundingClientRect().top, panelClient:document.querySelector('#servicesAdmin .settings-panel.active').clientHeight, panelScroll:document.querySelector('#servicesAdmin .settings-panel.active').scrollHeight }));
  expect(settingsBefore.screen).toBeLessThanOrEqual(635);
  expect(settingsBefore.panelScroll).toBeGreaterThan(settingsBefore.panelClient);
  await activePanel.evaluate(e => { e.scrollTop = e.scrollHeight; });
  await expect.poll(() => activePanel.evaluate(e => e.scrollTop)).toBeGreaterThan(0);
  expect(await rail.evaluate(e => e.getBoundingClientRect().top)).toBeCloseTo(settingsBefore.rail, 0);
});
