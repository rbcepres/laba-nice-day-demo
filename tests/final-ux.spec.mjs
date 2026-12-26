import { test, expect } from './chrome-cdp-fixtures.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const key='lndPublicDemo';
const evidence=path.resolve(process.env.LND_UX_RELEASE_EVIDENCE_DIR || 'artifacts/tablet-ux/v16.5.10-dev.2.2.17');

async function ready(page,width=1097,height=634){
  await page.setViewportSize({width,height});
  await page.goto('/');
  await page.waitForFunction(k=>!!localStorage.getItem(k),key);
  const overlay=page.locator('#authOverlay');
  if(await overlay.isVisible()){
    await page.locator('#authUserList button').filter({hasText:'Sys Admin'}).first().click();
    await page.locator('#authPin').fill('098765');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
}

async function createOrder(page,{paid=false}={}){
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services button').first().click();
  const details=page.locator('#customerIdentityDetails');if(!(await details.evaluate(e=>e.open)))await details.locator('summary').click();
  await page.locator('#custName').fill('Synthetic Final UX '+Date.now());await page.locator('#custPhone').fill('09179990000');
  if(paid){
    const total=await page.locator('#total').innerText().catch(()=>null);
    if(total)await page.locator('#paymentAmount').fill(total.replace(/[^0-9.]/g,''));
  }
  await page.locator('#checkout').click();
  const duplicate=page.locator('#v24CreateDistinct');if(await duplicate.isVisible().catch(()=>false))await duplicate.click();
}

test('phone navigation remains stacked, sticky and clear of page headings',async({page})=>{
  await ready(page,390,844);
  await mkdir(evidence,{recursive:true});
  const nav=page.locator('#nav'),header=page.locator('.top');
  await page.screenshot({path:path.join(evidence,'phone-navigation-390x844.png')});
  const initial=await page.evaluate(()=>({header:document.querySelector('.top').getBoundingClientRect().height,navTop:getComputedStyle(document.querySelector('#nav')).top,measured:document.documentElement.style.getPropertyValue('--lnd-header-height')}));
  expect(Number.parseFloat(initial.measured)).toBeGreaterThanOrEqual(initial.header-1);
  await page.evaluate(()=>window.scrollTo(0,700));
  await expect.poll(async()=>{
    const h=await header.boundingBox(),n=await nav.boundingBox();
    return !!h&&!!n&&n.y>=h.y+h.height-1&&n.y<70;
  }).toBe(true);
  await page.locator('#nav [data-screen="dashboard"]').click();
  const heading=page.locator('#dashboard h2').first();
  await heading.scrollIntoViewIfNeeded();
  const geometry=await page.evaluate(()=>{const h=document.querySelector('#dashboard h2').getBoundingClientRect(),n=document.querySelector('#nav').getBoundingClientRect();return{headingTop:h.top,navBottom:n.bottom,width:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}});
  expect(geometry.headingTop).toBeGreaterThanOrEqual(geometry.navBottom-1);
  expect(geometry.width).toBeLessThanOrEqual(geometry.client);
});

test('transaction primary actions and overflow stay compact in Cards and List',async({page})=>{
  await ready(page);
  await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.uiSettings.operationsTracking=true;localStorage.setItem(k,JSON.stringify(s))},key);
  await page.reload();
  const auth=page.locator('#authOverlay');
  if(await auth.isVisible()){
    await page.locator('#authUserList button').filter({hasText:'Sys Admin'}).first().click();
    await page.locator('#authPin').fill('098765');
    await page.locator('#authSignIn').click();
  }
  await createOrder(page);
  await createOrder(page,{paid:true});
  await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.transactions[0].payments=[];for(const load of s.transactions[1].loads||[]){load.stage='ready';load.machine=null;load.completedStages=[...(load.workflow||[])]}localStorage.setItem(k,JSON.stringify(s))},key);
  await page.reload();
  const overlay=page.locator('#authOverlay');
  if(await overlay.isVisible()){
    await page.locator('#authUserList button').filter({hasText:'Sys Admin'}).first().click();
    await page.locator('#authPin').fill('098765');
    await page.locator('#authSignIn').click();
  }
  await page.locator('#nav [data-screen="orders"]').click();
  for(const view of ['cards','list']){
    if(view==='list')await page.locator('[data-transaction-view="list"]').click();
    const unpaid=page.locator('#unpaidTransactions .transaction-entry').first();
    const paid=page.locator('#paidTransactions .transaction-entry').first();
    const collect=unpaid.locator('[data-pay]'),release=paid.locator('[data-release]');
    await expect(collect).toBeVisible();
    await expect(release).toBeVisible();
    const actionWidths=[];
    for(const row of [unpaid,paid]){
      const menu=row.locator('[data-menu]'),primary=row.locator('[data-pay],[data-release]');
      const boxA=await primary.boundingBox(),boxB=await menu.boundingBox();
      expect(boxA.width).toBeLessThanOrEqual(145);
      actionWidths.push(boxA.width);
      expect(boxB.width).toBeGreaterThanOrEqual(44);
      expect(Math.abs(boxA.y-boxB.y)).toBeLessThanOrEqual(5);
      await menu.click();
      const pop=row.locator('.action-pop');
      await expect(pop).toBeVisible();
      await expect(pop.locator('[data-print-receipt]')).toBeVisible();
      await expect(pop.locator('[data-amend],[data-cancel-txn],[data-activity],[data-open-details]')).toHaveCount(0);
      await menu.click();
    }
    expect(Math.abs(actionWidths[0]-actionWidths[1])).toBeLessThanOrEqual(18);
    await page.screenshot({path:path.join(evidence,`transactions-actions-${view}-1097x634.png`)});
    await unpaid.locator('[data-open-details]').click();
    const modal=page.locator('#genericModal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.txn-detail-actions')).toBeVisible();
    await expect(modal.locator('.txn-detail-actions')).toContainText('View Activity');
    await expect(modal.locator('.txn-detail-actions')).toContainText('Cancel Order');
    await expect(modal.locator('.txn-detail-actions [data-print-receipt]')).toHaveCount(0);
    await modal.locator('#txnDetailClose').click();
    if(view==='cards'){
      await unpaid.locator('[data-open-details]').click();
      await page.locator('#genericModalBox .txn-detail-actions').getByRole('button',{name:'Amend Order'}).click();
      await expect(page.locator('#amendReason')).toBeVisible();
      await expect(page.locator('#amendPass')).toBeVisible();
      await page.locator('#amendClose').click();
      expect((await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).transactions.length,key))).toBe(2);
    }
  }
});

test('navigation renders approved emoji and readable labels with Audit Log last',async({page})=>{
  await ready(page);
  await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.uiSettings.operationsTracking=true;localStorage.setItem(k,JSON.stringify(s))},key);
  await page.reload();
  const overlay=page.locator('#authOverlay');
  if(await overlay.isVisible()){
    await page.locator('#authUserList button').filter({hasText:'Sys Admin'}).first().click();
    await page.locator('#authPin').fill('098765');
    await page.locator('#authSignIn').click();
  }
  const expected={pos:'🧺',orders:'🧾',customers:'👥',operations:'🫧',servicesAdmin:'⚙️',inventory:'📦',dashboard:'📊',audit:'📋'};
  for(const [screen,emoji] of Object.entries(expected)){
    const button=page.locator(`#nav [data-screen="${screen}"]`);
    await expect(button).toBeVisible();
    await expect(button.locator('.nav-icon')).toHaveText(emoji);
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  const screens=await page.locator('#nav button').evaluateAll(bs=>bs.map(b=>b.dataset.screen));
  expect(screens.at(-1)).toBe('audit');
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('landscape Settings categories form a readable vertical rail beside content',async({page})=>{
  await ready(page);
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  const categories=page.locator('#settingsTabs .settings-tab:visible');
  await expect(categories).toHaveCount(9);
  const geo=await page.evaluate(()=>{
    const tabs=[...document.querySelectorAll('#settingsTabs .settings-tab')].filter(x=>getComputedStyle(x).display!=='none');
    const boxes=tabs.map(x=>x.getBoundingClientRect());
    const content=document.querySelector('#servicesAdmin .settings-panel.active').getBoundingClientRect();
    const rail=document.querySelector('#settingsTabs').getBoundingClientRect();
    return{rail,content,boxes,scrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth,buttonOverflow:tabs.map(x=>x.scrollWidth-x.clientWidth)};
  });
  expect(geo.content.x).toBeGreaterThanOrEqual(geo.rail.right-1);
  expect(geo.boxes.every((r,i)=>i===0||r.y>geo.boxes[i-1].y)).toBe(true);
  expect(geo.buttonOverflow.every(x=>x<=1)).toBe(true);
  expect(geo.scrollWidth).toBeLessThanOrEqual(geo.clientWidth);
  await mkdir(evidence,{recursive:true});
  await page.screenshot({path:path.join(evidence,'settings-vertical-category-rail-1097x634.png')});
  await page.setViewportSize({width:800,height:1280});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(800);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
