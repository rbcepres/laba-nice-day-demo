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

const syntheticReceipt = {
  id: 'SYN-M3-01', customer: 'Synthetic Receipt Customer', phone: '09170009999', createdAt: 1750000000000,
  items: [['Regular Service',1,190],['Prewash',2,100]], initialCycleItemsIncluded: true, discountPct: 0,
  charges: [
    { name:'Initial order', amount:390 },
    { name:'Add-on: Prewash', amount:100, qty:1, unitPrice:100, kind:'txn_addon', catalogId:'prewash' },
    { name:'Add-on: Prewash', amount:100, qty:1, unitPrice:100, kind:'txn_addon', catalogId:'prewash' },
    { name:'Add-on: Prewash', amount:150, qty:1, unitPrice:150, kind:'txn_addon', catalogId:'prewash' }
  ], total:740,
  payments: [
    { paymentId:'pay-old-cash', method:'Cash', amount:100, tendered:100, change:0, timestamp:1749990000000 },
    { paymentId:'pay-old-gcash', method:'GCash', amount:50, status:'Pending Verification', timestamp:1749991000000 },
    { paymentId:'pay-current', method:'Cash', amount:590, tendered:600, change:10, timestamp:1750000000000 }
  ]
};

test('M3: receipt presentation groups only compatible add-ons and distinguishes applied payments, tender, change, and current payment', async ({ page }) => {
  await ready(page);
  const view = await page.evaluate(t => window.LNDReceiptPresentation(t, { currentPaymentId:'pay-current' }), syntheticReceipt);
  expect(view.total).toBe(740);
  expect(view.recordedTotal).toBe(740);
  expect(view.balance).toBe(0);
  expect(view.items.find(x => x.presentationName === 'Add-on: Prewash')).toMatchObject({ qty:2, unitPrice:100, amount:200 });
  const grouped = view.extras.filter(x => x.presentationName === 'Add-on: Prewash');
  expect(grouped).toHaveLength(2);
  expect(grouped.map(x => [x.qty,x.unitPrice,x.amount])).toEqual([[2,100,200],[1,150,150]]);
  expect(view.payments.map(x => x.label)).toEqual(['Previous · Cash applied','Previous · GCash applied','Current · Cash applied']);
  expect(view.payments[1].status).toBe('Pending Verification');
  expect(view.payments[0].cash).toMatchObject({ tendered:100, change:0 });
  expect(view.payments[1].cash).toBeNull();
  expect(view.payments[2].cash).toMatchObject({ tendered:600, change:10 });

  await page.evaluate(t => window.btPrintReceipt(t, { currentPaymentId:'pay-current' }), syntheticReceipt);
  const preview = page.locator('.bt-preview-scroll');
  await expect(preview).toContainText('Add-on: Prewash x2');
  await expect(preview).toContainText('PHP 150.00');
  await expect(preview).toContainText('Previous · Cash applied');
  await expect(preview).toContainText('Current · Cash applied');
  await expect(preview).toContainText('GCash applied · Pending');
  await expect(preview).toContainText('Cash received');
  await expect(preview).toContainText('Change');
  await expect(preview).toContainText('Total payments recorded');
  await expect(preview).toContainText('BALANCE DUE');

});

test('M3: GCash-only receipts omit cash tender/change and fresh-order payments are labeled current', async ({ page }) => {
  await ready(page);
  const gcash = { ...syntheticReceipt, id:'SYN-M3-02', total:390, charges:[{name:'Initial order',amount:390}], items:[['Regular Service',1,190],['Prewash',2,100]], payments:[{paymentId:'pay-gcash',method:'GCash',amount:390,status:'Pending Verification'}] };
  const view = await page.evaluate(t => window.LNDReceiptPresentation(t, { postOrder:true }), gcash);
  expect(view.payments).toHaveLength(1);
  expect(view.payments[0].label).toBe('Current · GCash applied');
  expect(view.payments[0].status).toBe('Pending Verification');
  expect(view.payments[0].cash).toBeNull();
  await page.evaluate(t => window.btPrintReceipt(t, { postOrder:true }), gcash);
  const preview = page.locator('.bt-preview-scroll');
  await expect(preview).toContainText('Current · GCash applied');
  await expect(preview).toContainText('Pending');
  await expect(preview).not.toContainText('Cash received');
  await expect(preview).not.toContainText('Change');

  const legacy = {id:'SYN-M3-LEGACY',customer:'Synthetic Legacy',items:[],charges:[{name:'Initial order',amount:100}],total:100};
  const unknown = await page.evaluate(t => window.LNDReceiptPresentation(t), legacy);
  expect(unknown.paymentLedgerKnown).toBe(false);
  expect(unknown.recordedTotal).toBeNull();
  expect(unknown.balance).toBeNull();
  expect(unknown.payments).toEqual([]);
  await page.evaluate(t => window.btPrintReceipt(t), legacy);
  await expect(page.locator('.bt-preview-scroll')).toContainText('PAYMENT HISTORY INCOMPLETE');
  await expect(page.locator('.bt-preview-scroll')).not.toContainText('BALANCE DUE P');
});
