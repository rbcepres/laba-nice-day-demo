import { test, expect } from './chrome-cdp-fixtures.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const key = 'lndPublicDemo';
const evidence = path.resolve(process.env.LND_UX_RELEASE_EVIDENCE_DIR || 'artifacts/tablet-ux/v16.5.10-dev.2.2.25/owner-refinements');
await mkdir(evidence, { recursive: true });
async function ready(page, width = 1097, height = 634, user = 'owner') {
  await page.setViewportSize({ width, height }); await page.goto('/');
  await page.waitForFunction(k => !!localStorage.getItem(k), key);
  const overlay = page.locator('#authOverlay');
  if (await overlay.isVisible()) {
    await page.locator('#authUserList [data-auth-user="' + user + '"]').click();
    await page.locator('#authPin').fill(user === 'owner' ? '567890' : '123456');
    await page.locator('#authSignIn').click(); await expect(overlay).toBeHidden();
  }
  await page.waitForFunction(() => window.__lndV24Ready === true);
}
async function addLoad(page) {
  const service = page.locator('#services .svc').filter({ hasText: 'Standard Full Service' }).first(); await expect(service).toBeVisible();
  await service.click(); await expect(page.locator('#total')).not.toHaveText('₱0');
}

test('compact consumable summary shortens display names without renaming inventory', async ({ page }) => {
  await ready(page); await addLoad(page);
  const summary = page.locator('#orderSupplySummary');
  await expect(summary).toContainText('All Loads:'); await expect(summary).toContainText('🧴 Ariel'); await expect(summary).toContainText('🌸 Downy');
  await expect(summary).not.toContainText('Ariel Liquid Detergent'); await expect(summary).not.toContainText('Downy Fabric Conditioner');
  expect(await page.evaluate(() => state.inventory.products.map(p => p.name))).toContain('Ariel Liquid Detergent');
  await page.screenshot({ path: path.join(evidence, 'new-order-compact-consumables.png'), fullPage: true });
});

test('Cash Received zero and exact defaults preserve confirmation and payment semantics', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => { delete state.uiSettings.defaultCashReceived; save(); }); await page.reload(); await ready(page);
  expect(await page.evaluate(() => state.uiSettings.defaultCashReceived)).toBe('zero');
  await addLoad(page); expect(Number(await page.locator('#paymentAmount').inputValue())).toBe(0);
  await page.locator('#customerIdentityDetails').evaluate(e => e.open = true);
  await page.locator('#custName').fill('Synthetic Cash Zero'); await page.locator('#custPhone').fill('09175550301');
  await page.locator('#checkout').click();
  expect(await page.evaluate(() => state.transactions.at(-1).payments.length)).toBe(0);
  await page.locator('#nav [data-screen="servicesAdmin"]').click(); await page.locator('[data-settings-tab="payments"]').click();
  await page.locator('#v24DefaultCashReceived').selectOption('exact');
  await page.reload(); await ready(page);
  expect(await page.evaluate(() => state.uiSettings.defaultCashReceived)).toBe('exact');
  await page.locator('#nav [data-screen="pos"]').click(); await addLoad(page);
  await page.locator('#customerIdentityDetails').evaluate(e => e.open = true);
  await page.locator('#custName').fill('Synthetic Cash Exact'); await page.locator('#custPhone').fill('09175550302');
  const due = Number((await page.locator('#total').innerText()).replace(/[^\d.]/g, ''));
  expect(Number(await page.locator('#paymentAmount').inputValue())).toBeCloseTo(due, 2);
  expect(await page.evaluate(() => state.transactions.at(-1).payments.length)).toBe(0);
  await page.screenshot({ path: path.join(evidence, 'cash-exact-prefill-before-confirm.png'), fullPage: true });
  await page.locator('#checkout').click();
  const result = await page.evaluate(() => ({ paid: state.transactions.at(-1).payments.reduce((n,p) => n + Number(p.amount || 0),0), due: state.transactions.at(-1).total }));
  expect(result.paid).toBeCloseTo(result.due, 2);
});

test('merchant QR persists locally and remains readable offline', async ({ page, context }) => {
  await ready(page); await page.locator('#nav [data-screen="servicesAdmin"]').click(); await page.locator('[data-settings-tab="payments"]').click();
  await expect(page.locator('#v24MerchantQrSettings')).toBeVisible();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/fWQAAAAASUVORK5CYII=', 'base64');
  await page.locator('#v24MerchantQrFile').setInputFiles({ name:'synthetic-merchant-qr.png', mimeType:'image/png', buffer:png });
  await expect(page.locator('#v24MerchantQrPreview')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__lndV24MerchantQrAvailable())).toBe(true);
  await page.reload(); await ready(page); await expect.poll(() => page.evaluate(() => window.__lndV24MerchantQrAvailable())).toBe(true);
  await context.setOffline(true); expect(await page.evaluate(() => window.__lndV24MerchantQrAvailable())).toBeTruthy(); await context.setOffline(false);
  await page.locator('#nav [data-screen="servicesAdmin"]').click(); await page.locator('[data-settings-tab="payments"]').click();
  await expect(page.locator('#v24MerchantQrRemove')).toBeVisible();
  await page.evaluate(() => { state.session.userId='staff'; state.session.locked=false; save(); });
  await page.evaluate(() => { window.__v24QrFlow = window.gcashPaymentFlow('SYN-QR',100); });
  await expect(page.locator('#genericModalBox img[alt="Merchant GCash QR"]')).toBeVisible();
  await page.locator('#gcCancel').click(); expect(await page.evaluate(() => window.__v24QrFlow)).toBeNull();
  await page.screenshot({ path: path.join(evidence, 'merchant-gcash-qr-settings.png'), fullPage: true });
});

test('normalized duplicate customer name reveals contact and address and requires explicit confirmation', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => { state.customers.push({ name:'María Santos', phone:'09175550111', address:'Synthetic Unit 4', type:'individual', visits:2, spend:300 }); save(); });
  await page.locator('#nav [data-screen="customers"]').click(); await page.locator('#addCustomerBtn').click();
  await page.locator('#acName').fill(' MARIA   SANTOS '); await page.locator('#acPhone').fill('09175550112'); await page.locator('#acSave').click();
  await expect(page.locator('#acDuplicateMatches')).toContainText('09175550111'); await expect(page.locator('#acDuplicateMatches')).toContainText('Synthetic Unit 4');
  await page.locator('#v24CreateSameName').click(); await expect(page.locator('#genericModal')).toBeHidden();
  const rows = await page.evaluate(() => state.customers.filter(c => ['09175550111','09175550112'].includes(c.phone)));
  expect(rows).toHaveLength(2); expect(rows.map(c => c.phone)).toEqual(['09175550111','09175550112']);
});

test('New Order duplicate name offers existing customer selection before checkout', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => { state.customers.push({ name:'Synthetic Order Customer', phone:'09175550201', address:'Synthetic address', type:'individual', visits:0, spend:0 }); save(); });
  await addLoad(page); const details = page.locator('#customerIdentityDetails');
  if (!(await details.evaluate(e => e.open))) await details.locator('summary').click();
  await page.locator('#custName').fill('synthetic order customer'); await page.locator('#custPhone').fill('09175550202');
  await page.locator('#checkout').click(); await expect(page.locator('#genericModal')).toContainText('Synthetic address');
  await page.locator('[data-v24-open-customer]').click(); await expect(page.locator('#genericModal')).toBeHidden();
  await expect.poll(() => page.evaluate(() => state.transactions.some(t => t.phone === '09175550201'))).toBe(true);
});

test('pinch suppression preserves pinch gesture on images', async ({ page }) => {
  await ready(page);
  const value = await page.evaluate(() => {
    const fire = target => { const e = new Event('touchstart', { bubbles:true, cancelable:true }); Object.defineProperty(e,'touches',{value:[{},{}]}); target.dispatchEvent(e); return e.defaultPrevented; };
    const image = document.createElement('img'); image.className='v24-zoomable'; document.getElementById('genericModalBox').append(image);
    return [fire(document.getElementById('pos')), fire(image)];
  });
  expect(value).toEqual([true,false]);
});

test('Basic stock list filters category and fits tablet and phone widths', async ({ page }) => {
  await ready(page);
  await page.locator('#nav [data-screen="inventory"]').click();
  await page.locator('[data-ir-add]').click();
  await page.locator('#irNewName').fill('Synthetic Custom Powder');
  await page.locator('#irNewCategory').selectOption('custom');
  await page.locator('#irCustomCategory').fill('Stain care');
  await page.locator('#irNewUnit').selectOption('g');
  await page.locator('#irOpeningStock').fill('1200');
  await page.locator('#irCreate').click();
  await expect(page.locator('.ir-product').filter({hasText:'Synthetic Custom Powder'})).toBeVisible();
  await page.locator('#irCategory').selectOption({label:'Stain Care'});
  await expect(page.locator('.ir-product')).toHaveCount(1);
  await page.screenshot({ path:path.join(evidence,'basic-inventory-tablet.png'),fullPage:true });
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  await page.screenshot({path:path.join(evidence,'basic-inventory-phone.png'),fullPage:true});
});

test('transaction cards and List view show the details affordance', async ({ page }) => {
  await ready(page); await page.evaluate(() => { state.transactions.push({id:'SYN-V24',createdAt:Date.now(),customer:'Synthetic Transaction',phone:'09175550888',customerSnapshot:{name:'Synthetic Transaction',phone:'09175550888',address:''},items:[],charges:[{name:'Synthetic order',amount:100}],payments:[],total:100,loads:[],operationsTracked:false}); renderTransactions(); }); await page.locator('#nav [data-screen="orders"]').click({force:true});
  await expect(page.locator('.txn-detail-link .v24-details-cue').first()).toContainText('›');
  await page.screenshot({path:path.join(evidence,'transactions-details-cards.png'),fullPage:true});
  const list = page.locator('[data-transaction-view="list"]');
  await list.click(); await expect(page.locator('.txn-detail-link .v24-details-cue').first()).toContainText('›');
  await page.screenshot({path:path.join(evidence,'transactions-details-list.png'),fullPage:true});
});

test('receipt preview keeps monetary amount columns unwrapped with Cash Received and Change', async ({ page }) => {
  await ready(page); await addLoad(page);
  const html = await page.evaluate(() => {
    const t={id:'SYN-24',createdAt:Date.now(),customer:'Synthetic Receipt',phone:'09175550999',total:100,charges:[{name:'Synthetic service',amount:100}],payments:[newPaymentEntry('SYN-24','Cash',50,{tendered:100,change:50}),newPaymentEntry('SYN-24','GCash',50)]};
    const modal=document.getElementById('genericModal');modal.classList.add('show');
    const host=document.createElement('div');host.style.width='270px';host.innerHTML=window.btPreviewReceiptHtml(t);document.getElementById('genericModalBox').append(host);
    return {html:host.innerHTML,text:host.textContent,pairs:[...host.querySelectorAll('.v24-receipt-pair')].map(r=>({w:r.getBoundingClientRect().width,a:r.lastElementChild.getBoundingClientRect().width,white:getComputedStyle(r.lastElementChild).whiteSpace}))};
  });
  expect(html.html).toContain('v24-receipt-pair'); expect(html.text).toContain('Cash received'); expect(html.text).toContain('Change'); expect(html.text).toContain('Pending verification');
  expect(html.pairs.length).toBeGreaterThan(0); expect(html.pairs.every(p => p.white==='nowrap' && p.a>0 && p.a<p.w)).toBe(true);
  await page.screenshot({path:path.join(evidence,'receipt-amount-geometry.png'),fullPage:true});
});
