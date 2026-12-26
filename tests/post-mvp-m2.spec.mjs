import { test, expect } from './chrome-cdp-fixtures.mjs';

const key = 'lndPublicDemo';

async function ready(page) {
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

test('M2: customer search immediately matches partial name, contact number, and address without mutating records', async ({ page }) => {
  await ready(page);
  const before = await page.evaluate(k => {
    const state = JSON.parse(localStorage.getItem(k));
    state.customers.push({ name:'Synthetic Celina Ramos', phone:'0917-700-3219', address:'Cedar Grove, Angeles', visits:2, spend:380 });
    localStorage.setItem(k, JSON.stringify(state));
    return state.customers.length;
  }, key);
  await page.reload();
  await ready(page);
  await page.locator('#nav [data-screen="customers"]').click();
  const search = page.locator('#customerSearch');
  const table = page.locator('#customerTable');
  await search.fill('celi');
  await expect(table.locator('tr')).toHaveCount(1);
  await expect(table).toContainText('Synthetic Celina Ramos');
  await search.fill('700-32');
  await expect(table.locator('tr')).toHaveCount(1);
  await expect(table).toContainText('0917-700-3219');
  await search.fill('cedar gro');
  await expect(table.locator('tr')).toHaveCount(1);
  await expect(table).toContainText('Cedar Grove, Angeles');
  await search.fill('no such synthetic match');
  await expect(table).toContainText('No customers match this search');
  await search.fill('');
  await expect(table.locator('tr')).toHaveCount(before);
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).customers.length, key)).toBe(before);
});

test('M2: Unpaid PHP 0 quick selection creates an unpaid order without a payment entry', async ({ page }) => {
  await ready(page);
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services .svc-regular').click();
  await page.locator('#selectUnpaidPayment').click();
  await expect(page.locator('#paymentAmount')).toHaveValue('0');
  await expect(page.locator('#orderPaymentSummary')).toContainText('Remaining balance');
  await page.locator('#custName').fill('Synthetic Unpaid Customer');
  await page.locator('#custPhone').fill('09170004321');
  await page.locator('#checkout').click();
  const order = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).transactions.at(-1), key);
  expect(order).toBeTruthy();
  expect(order.payments).toEqual([]);
  expect(order.total).toBeGreaterThan(0);
});
