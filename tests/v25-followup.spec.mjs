import { test, expect } from './chrome-cdp-fixtures.mjs';

const storageKey='lndPublicDemo';
async function ready(page,width=1097,height=634,user='owner'){
  await page.setViewportSize({width,height});await page.goto('/');
  await page.waitForFunction(k=>!!localStorage.getItem(k),storageKey);
  const overlay=page.locator('#authOverlay');
  if(await overlay.isVisible()){
    await page.locator(`#authUserList [data-auth-user="${user}"]`).click();
    await page.locator('#authPin').fill(user==='owner'?'567890':'123456');
    await page.locator('#authSignIn').click();await expect(overlay).toBeHidden();
  }
  await page.waitForFunction(()=>window.__lndV25Ready===true);
}

test('Customers duplicate names are surfaced while typing and open directly from the add form',async({page})=>{
  await ready(page);
  await page.evaluate(()=>{state.customers.push({name:'María Santos',phone:'09175550111',address:'Synthetic Unit 4',type:'individual'});save()});
  await page.locator('#nav [data-screen="customers"]').click();await page.locator('#addCustomerBtn').click();
  await page.locator('#acName').fill('maria santos');
  const match=page.locator('#acDuplicateMatches');await expect(match).toBeVisible();await expect(match).toContainText('09175550111');await expect(match).toContainText('Synthetic Unit 4');
  await match.locator('[data-v24-ac-open]').click();await expect(page.locator('#genericModal')).toContainText('Edit Customer');
  await expect(page.locator('#ecName')).toHaveValue('María Santos');
});

test('New Order shows a selectable exact-name match while the customer is being entered',async({page})=>{
  await ready(page);
  await page.evaluate(()=>{state.customers.push({name:'Synthetic Order Match',phone:'09175550201',address:'Synthetic South Road',type:'individual'});save()});
  await page.locator('#nav [data-screen="pos"]').click();
  const details=page.locator('#customerIdentityDetails');if(!(await details.evaluate(e=>e.open)))await details.locator('summary').click();
  await page.locator('#custName').fill('synthetic order match');
  const matches=page.locator('#customerSuggestions');await expect(matches).toBeVisible();await expect(matches).toContainText('Synthetic South Road');await expect(matches).toContainText('Same name');
  await matches.locator('[data-customer-suggestion]').filter({hasText:'Synthetic Order Match'}).click();
  await expect(page.locator('#custPhone')).toHaveValue('09175550201');await expect(page.locator('#custAddress')).toHaveValue('Synthetic South Road');
});

test('transaction details label is visible in Cards and List beside the approved subtitle',async({page})=>{
  await ready(page);
  await page.locator('#nav [data-screen="orders"]').click({force:true});
  await expect(page.locator('#orders .section-desc')).toHaveText('Tap any transaction to view details and more actions.');
  await page.evaluate(()=>{const root=document.getElementById('activeTransactions');root.insertAdjacentHTML('beforeend','<article class="txn-card"><button class="txn-detail-link" data-open-details><b>#SYN · Synthetic Card</b></button></article><article class="txn-list-row"><button class="txn-detail-link" data-open-details><b>#SYN</b></button></article>');window.__lndDecorateTransactionDetails()});
  await expect(page.locator('#activeTransactions .txn-card .txn-detail-link .v25-details-cue')).toHaveText('Details ›');
  await expect(page.locator('#activeTransactions .txn-list-row .txn-detail-link .v25-details-cue')).toHaveText('Details ›');
  await expect(page.locator('#activeTransactions [data-open-details]').first()).toHaveAttribute('aria-label',/Details and more actions/);
});

test('range presets use local calendar days and Monday-to-Sunday weeks',async({page})=>{
  await ready(page);
  const ranges=await page.evaluate(()=>Object.fromEntries(['today','yesterday','this-week','last-week','this-month','last-month','this-year','last-year'].map(p=>[p,reportDateRangeForPreset(p,'2024-03-04')])));
  expect(ranges.today).toMatchObject({start:'2024-03-04',end:'2024-03-04'});
  expect(ranges.yesterday).toMatchObject({start:'2024-03-03',end:'2024-03-03'});
  expect(ranges['this-week']).toMatchObject({start:'2024-03-04',end:'2024-03-10'});
  expect(ranges['last-week']).toMatchObject({start:'2024-02-26',end:'2024-03-03'});
  expect(ranges['this-month']).toMatchObject({start:'2024-03-01',end:'2024-03-04'});
  expect(ranges['last-month']).toMatchObject({start:'2024-02-01',end:'2024-02-29'});
  expect(ranges['this-year']).toMatchObject({start:'2024-01-01',end:'2024-03-04'});
  expect(ranges['last-year']).toMatchObject({start:'2023-01-01',end:'2023-12-31'});
});

test('custom date range is inclusive and retains report date semantics for legacy payments',async({page})=>{
  await ready(page);
  const fixture={transactions:[
    {id:1,createdAt:Date.parse('2024-03-04T04:00:00Z'),total:100,charges:[{amount:100}],payments:[{method:'Cash',amount:20,timestamp:Date.parse('2024-03-10T12:00:00Z'),status:'Verified'}]},
    {id:2,createdAt:Date.parse('2024-02-25T04:00:00Z'),total:50,charges:[{amount:50}],payments:[{method:'GCash',amount:10,status:'Pending Verification'}]}
  ],history:[],audit:[]};
  const result=await page.evaluate(f=>({range:reportTotals(f,{start:'2024-03-04',end:'2024-03-10',slug:'2024-03-04-to-2024-03-10'}),all:reportTotals(f,{all:true,slug:'all-time'})}),fixture);
  expect(result.range.sales).toBe(100);expect(result.range.collections).toBe(20);expect(result.range.quality.undatedPayments).toBe(1);
  expect(result.all.collections).toBe(30);expect(result.all.quality.undatedPaymentAmount).toBe(10);
  await page.locator('#nav [data-screen="dashboard"]').click();await page.locator('#reportPeriod').selectOption('custom-range');
  await page.locator('#reportRangeStart').fill('2024-03-10');await page.locator('#reportRangeEnd').fill('2024-03-04');
  await expect(page.locator('#reportRangeError')).toBeVisible();
  await page.locator('#reportRangeEnd').fill('2024-03-10');await expect(page.locator('#reportRangeError')).toBeHidden();
  await page.locator('#reportPeriod').selectOption('custom');await expect(page.locator('#reportDateField')).toBeVisible();
});

test('Dashboard totals and both CSV exports share inclusive range boundaries',async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    const stamp=value=>Date.parse(value);
    state.transactions=[
      {id:'RANGE-A',createdAt:stamp('2024-03-04T04:00:00Z'),customer:'Synthetic In Range',phone:'09170000001',items:[['Synthetic Wash',1]],charges:[{name:'Synthetic Wash',amount:100}],total:100,loads:[],payments:[{method:'Cash',amount:40,timestamp:stamp('2024-03-10T12:00:00Z'),status:'Verified'}]},
      {id:'RANGE-B',createdAt:stamp('2024-03-03T15:00:00Z'),customer:'Synthetic Earlier Order',phone:'09170000002',items:[['Synthetic Wash',1]],charges:[{name:'Synthetic Wash',amount:60}],total:60,loads:[],payments:[{method:'GCash',amount:30,timestamp:stamp('2024-03-04T01:00:00Z'),status:'Pending Verification'}]},
      {id:'RANGE-C',createdAt:stamp('2024-03-03T15:00:00Z'),customer:'Synthetic Undated Payment',phone:'09170000003',items:[['Synthetic Wash',1]],charges:[{name:'Synthetic Wash',amount:20}],total:20,loads:[],payments:[{method:'Cash',amount:7,status:'Verified'}]}
    ];state.history=[];state.audit=[];save();
  });
  await page.locator('#nav [data-screen="dashboard"]').click();await page.locator('#reportPeriod').selectOption('custom-range');
  await page.locator('#reportRangeStart').fill('2024-03-04');await page.locator('#reportRangeEnd').fill('2024-03-10');
  const metric=selector=>page.locator(selector).evaluate(node=>Number(node.textContent.replace(/[^0-9.]/g,'')));
  await expect.poll(()=>metric('#salesMetric')).toBe(100);await expect.poll(()=>metric('#collectionsMetric')).toBe(70);
  async function csvFor(selector){
    const pending=page.waitForEvent('download');await page.locator(selector).click();await expect(page.locator('#laApprover')).toBeVisible();await page.locator('#laApprover').selectOption('owner');await page.locator('#laPin').fill('567890');await page.locator('#laOK').click();const download=await pending,stream=await download.createReadStream(),chunks=[];
    for await(const chunk of stream)chunks.push(chunk);return Buffer.concat(chunks).toString('utf8');
  }
  const sales=await csvFor('#exportSalesCsv'),collections=await csvFor('#exportCollectionsCsv');
  expect(sales).toContain('RANGE-A');expect(sales).not.toContain('RANGE-B');expect(sales).not.toContain('RANGE-C');
  expect(collections).toContain('RANGE-A');expect(collections).toContain('RANGE-B');expect(collections).not.toContain('RANGE-C');
  expect(collections).toContain('40');expect(collections).toContain('30');
  await page.locator('#reportPeriod').selectOption('all');await expect.poll(()=>metric('#collectionsMetric')).toBe(77);
  const allCollections=await csvFor('#exportCollectionsCsv');expect(allCollections).toContain('RANGE-C');
});
