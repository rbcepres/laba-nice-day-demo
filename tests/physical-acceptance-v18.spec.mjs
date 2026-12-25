import { test, expect } from './chrome-cdp-fixtures.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const key='lndPublicDemo';
test.beforeEach(async({context})=>{await context.route('http://127.0.0.1:8765/**',route=>{const p=new URL(route.request().url()).pathname;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(p==='/status'?{ready:true,savedPrinter:'Synthetic'}:p==='/drawer'?{accepted:true}:{ok:true,complete:true})})})});
const evidence=path.resolve(process.env.LND_UX_RELEASE_EVIDENCE_DIR || 'artifacts/tablet-ux/v16.5.10-dev.2.2.18');

async function ready(page,width=1097,height=634){
  await page.setViewportSize({width,height});
  await page.goto('/');
  await page.waitForFunction(k=>!!localStorage.getItem(k),key);
  const overlay=page.locator('#authOverlay');
  if(await overlay.isVisible()){
    await page.locator('#authUserList button').filter({hasText:'Owner'}).first().click();
    await page.locator('#authPin').fill('567890');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
}

async function makeOrder(page,{name='Synthetic Tablet Customer',paid=false}={}){
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services button').first().click();
  const details=page.locator('#customerIdentityDetails');
  if(!(await details.evaluate(e=>e.open)))await details.locator('summary').click();
  await page.locator('#custName').fill(name);
  await page.locator('#custPhone').fill('09170002001');
  if(!paid)await page.locator('#paymentAmount').fill('0');
  await page.locator('#checkout').click();
  const duplicate=page.locator('#v24CreateDistinct');
  if(await duplicate.isVisible().catch(()=>false))await duplicate.click();
  await expect.poll(()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).transactions.length,key)).toBeGreaterThan(0);
}

async function seedRealisticTransactions(page,count=3){
  await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.transactions=[];s.nextId=1001;localStorage.setItem(k,JSON.stringify(s))},key);
  await page.reload();
  await makeOrder(page,{name:'Synthetic Original'});
  await page.evaluate(({k,count})=>{
    const s=JSON.parse(localStorage.getItem(k)),base=s.transactions[0];
    for(let n=1;n<count;n++){
      const t=structuredClone(base),id=base.id+n;
      t.id=id;t.nextId=undefined;t.customer=n===1?'Synthetic Customer With A Deliberately Long Name For Tablet Layout':'Synthetic Final Row Customer';
      t.phone=`09170002${String(id).padStart(4,'0')}`;
      t.items=[['Full Service Wash · Prewash · Fabric Conditioner',1,220],['Delicate Garment Care',1,80]];
      t.subtotal=300;t.total=300;t.charges=[{name:'Initial order',amount:300}];t.payments=n===1?[{paymentId:`pay-${id}`,transactionId:id,timestamp:Date.now(),amount:300,method:'Cash',status:'Verified'}]:[];
      t.loads=(t.loads||[]).map((l,i)=>({...l,id:`${id}-${i+1}`}));
      s.transactions.push(t);s.nextId=Math.max(s.nextId||0,id+1);
    }
    localStorage.setItem(k,JSON.stringify(s));
  },{k:key,count});
  await page.reload();
  await page.locator('#nav [data-screen="orders"]').click();
}

function bounds(box){return {left:box.x,right:box.x+box.width,top:box.y,bottom:box.y+box.height,width:box.width,height:box.height}}
function overlaps(a,b){return a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1}

test('Cards view uses bounded cards for one, multiple, and incomplete rows',async({page})=>{
  await ready(page);await mkdir(evidence,{recursive:true});
  await seedRealisticTransactions(page,1);
  const container=await page.locator('#unpaidTransactions').boundingBox();
  let cards=page.locator('#unpaidTransactions .txn-card');
  let one=await cards.first().boundingBox();
  expect(one.width).toBeLessThanOrEqual(360);
  expect(container.width-one.width).toBeGreaterThan(200);
  await page.locator('#unpaidTransactions').screenshot({path:path.join(evidence,'cards-single-1097x634.png')});
  await seedRealisticTransactions(page,4);
  cards=page.locator('#unpaidTransactions .txn-card');
  const boxes=(await cards.evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})));
  expect(boxes).toHaveLength(3);
  expect(boxes.every(b=>b.width<=360)).toBe(true);
  expect(boxes[0].x).not.toBe(boxes[1].x);
  expect(boxes[2].x).toBe(boxes[0].x);
  expect(boxes[2].y).toBeGreaterThan(boxes[0].y);
  await page.screenshot({path:path.join(evidence,'cards-multiple-incomplete-row-1097x634.png')});
});

test('List view is a compact aligned grid without overlap at tablet and adapts to phone',async({page})=>{
  await ready(page);await seedRealisticTransactions(page,4);
  await page.locator('[data-transaction-view="list"]').click();
  const rows=page.locator('#unpaidTransactions .txn-list-row');
  await expect(rows).toHaveCount(3);
  const geometry=await rows.evaluateAll(es=>es.map(row=>{
    const r=row.getBoundingClientRect(),cells=[...row.querySelectorAll(':scope > .list-cell,:scope > .list-actions')].map(e=>{const b=e.getBoundingClientRect();return{x:b.x,y:b.y,right:b.right,bottom:b.bottom,width:b.width,height:b.height}});
    return {height:r.height,cells,scrollWidth:row.scrollWidth,clientWidth:row.clientWidth};
  }));
  expect(geometry.every(r=>r.height<=115)).toBe(true);
  for(const row of geometry){expect(row.cells).toHaveLength(6);expect(row.cells.every(c=>c.width>0)).toBe(true);for(let i=1;i<row.cells.length;i++)expect(row.cells[i].x).toBeGreaterThanOrEqual(row.cells[i-1].right-1);expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth+1)}
  await page.locator('#unpaidTransactions').screenshot({path:path.join(evidence,'list-populated-1097x634.png')});
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const phoneRows=await page.locator('#unpaidTransactions .txn-list-row').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {scroll:e.scrollWidth,client:e.clientWidth,height:r.height}}));
  expect(phoneRows.every(r=>r.scroll<=r.client+1&&r.height<220)).toBe(true);
});

test('Transaction Details Close action remains normal-sized and anchored at modal footer',async({page})=>{
  await ready(page);await seedRealisticTransactions(page,2);
  await page.locator('#unpaidTransactions [data-open-details]').first().click();
  const modal=page.locator('#genericModalBox'),close=page.locator('#txnDetailClose');await expect(close).toBeVisible();
  const box=await modal.boundingBox(),button=await close.boundingBox(),buttonStyle=await close.evaluate(e=>({writing:getComputedStyle(e).writingMode,transform:getComputedStyle(e).transform}));
  expect(button.width).toBeLessThanOrEqual(125);expect(button.height).toBeGreaterThanOrEqual(44);expect(button.height).toBeLessThanOrEqual(52);
  expect(button.y+button.height).toBeGreaterThan(box.y+box.height-70);
  expect(buttonStyle.writing).toBe('horizontal-tb');expect(buttonStyle.transform).toBe('none');
  await page.screenshot({path:path.join(evidence,'transaction-details-close-1097x634.png')});
});

test('payment status pills use distinct readable colors and retain accurate labels',async({page})=>{
  await ready(page);await seedRealisticTransactions(page,3);
  await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k)),cash=s.transactions.find(t=>t.payments?.length&&t.payments[0].method==='Cash'),gcash=structuredClone(cash);gcash.id=Number(cash.id)+100;gcash.customer='Synthetic Paid GCash';gcash.payments=gcash.payments.map(p=>({...p,paymentId:'synthetic-gcash-'+gcash.id,transactionId:gcash.id,method:'GCash'}));s.transactions.push(gcash);localStorage.setItem(k,JSON.stringify(s))},key);
  await page.reload();await page.locator('#nav [data-screen="orders"]').click();await page.locator('[data-transaction-view="list"]').click();
  const unpaid=page.locator('#unpaidTransactions .payment-state').first();
  const cash=page.locator('#paidTransactions .payment-state').filter({hasText:'Paid Cash'});
  const gcash=page.locator('#paidTransactions .payment-state').filter({hasText:'Paid GCash'});
  await expect(unpaid).toContainText('Unpaid');await expect(cash).toBeVisible();await expect(gcash).toBeVisible();
  const colors=await Promise.all([unpaid,cash,gcash].map(e=>e.evaluate(x=>getComputedStyle(x).backgroundColor)));
  expect(colors[0]).not.toBe(colors[1]);expect(colors[1]).toBe(colors[2]);
  expect(await unpaid.evaluate(e=>getComputedStyle(e).color)).toBe('rgb(255, 255, 255)');
});

test('Prewash is selectable during New Order and snapshots quantity, load, price, total and receipt itemization offline',async({page,context})=>{
  await ready(page);await mkdir(evidence,{recursive:true});
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services button').first().click();
  const prewash=page.locator('#orderCycleAddons [data-order-addon="prewash"]');
  await expect(prewash).toBeVisible();
  await expect(prewash).toContainText('₱100 each');
  const base=Number((await page.locator('#total').innerText()).replace(/[^0-9.]/g,''));
  await prewash.locator('[data-addon-plus="prewash"]').click();
  await expect(page.locator('#cart')).toContainText('Prewash ×1');
  expect(Number((await page.locator('#total').innerText()).replace(/[^0-9.]/g,''))).toBe(base+100);
  const beforeSecondLoad=Number((await page.locator('#total').innerText()).replace(/[^0-9.]/g,''));
  await page.locator('#services button').first().click();
  await prewash.locator('[data-addon-plus="prewash"]').click();
  await expect(page.locator('#cart')).toContainText('Prewash ×2');
  expect(Number((await page.locator('#total').innerText()).replace(/[^0-9.]/g,''))).toBe(beforeSecondLoad+base+100);
  await page.screenshot({path:path.join(evidence,'new-order-prewash-selected-1097x634.png')});
  const details=page.locator('#customerIdentityDetails');if(!(await details.evaluate(e=>e.open)))await details.locator('summary').click();
  await page.locator('#custName').fill('Synthetic Prewash Customer');await page.locator('#custPhone').fill('09170002222');await page.locator('#paymentAmount').fill('0');
  await page.locator('#checkout').click();
  await expect.poll(()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).transactions.length,key)).toBe(1);
  const txn=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).transactions[0],key);
  expect(txn.items).toContainEqual(['Prewash',2,100]);
  expect(txn.loads.reduce((n,l)=>n+(l.addons||[]).filter(a=>a.name==='Prewash').length,0)).toBe(2);
  expect(txn.loads.filter(l=>(l.addons||[]).some(a=>a.name==='Prewash'))).toHaveLength(2);
  expect(txn.total).toBe(beforeSecondLoad+base+100);
  await page.evaluate(t=>window.printReceipt(t),txn);
  const preview=page.locator('.bt-preview-scroll');await expect(preview).toContainText('Prewash x2');await expect(preview).toContainText('PHP 200.00');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);await context.setOffline(true);await page.reload();
  const persisted=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).transactions[0],key);
  expect(persisted.items).toContainEqual(['Prewash',2,100]);expect(persisted.total).toBe(txn.total);
  expect(persisted.loads.filter(l=>(l.addons||[]).some(a=>a.name==='Prewash'))).toHaveLength(2);
  await context.setOffline(false);
});
