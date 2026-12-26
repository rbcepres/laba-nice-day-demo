import { test, expect } from './chrome-cdp-fixtures.mjs';

const key='lndPublicDemo';

async function owner(page){
  await page.goto('/');
  await page.waitForFunction(k=>!!localStorage.getItem(k),key);
  const overlay=page.locator('#authOverlay');
  if(await overlay.isVisible()){
    await page.locator('#authUserList [data-auth-user="owner"]').click();
    await page.locator('#authPin').fill('567890');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
}

test('responsive inventory gives vertical touch scrolling to the document in portrait and to the list in tablet landscape',async({page},testInfo)=>{
  await page.setViewportSize({width:480,height:1026});
  await owner(page);
  await page.evaluate(()=>{
    const engine=window.lndInventoryEngineV2.engine();
    if(!engine.setMode({operationId:'ownership:mode',actor:'Owner',reason:'Synthetic scrolling fixture'},'packaged').ok)throw Error('Could not enable Packaged mode');
    for(let i=0;i<32;i++){
      const id=`ownership-product-${i}`;
      if(!engine.addProduct({operationId:`${id}:add`,actor:'Owner',reason:'Synthetic scrolling fixture'},{id,name:`Ownership Product ${String(i).padStart(2,'0')}`,category:'Detergent',baseUnit:'mL',openingStock:0,openingStockTicks:0,approachingLowTicks:0,lowStockTicks:0,consumption:{usagePerLoad:0,automaticDeduction:false}}).ok)throw Error('Could not add synthetic product');
      if(!engine.definePackage({operationId:`${id}:package`,actor:'Owner',reason:'Synthetic scrolling fixture'},id,{id:`${id}-500`,label:'500 mL pouch',size:500}).ok)throw Error('Could not define synthetic package');
    }
    state.inventoryPage='stock';state.inventoryStatusFilter='all';window.setInventoryView?.('by-packaging');window.renderInventory?.();save();
  });
  await page.locator('#nav [data-screen="inventory"]').click();
  const list=page.locator('#inventoryRedesignRoot .ir-list-scroll');
  await expect(list).toBeVisible();
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  const snapshot=()=>page.evaluate(()=>{
    const list=document.querySelector('.ir-list-scroll'),names=['list','panel','root','inventory','main','body','html'],nodes=[list,list?.parentElement,list?.closest('#inventoryRedesignRoot'),document.querySelector('#inventory'),document.querySelector('main.wrap'),document.body,document.documentElement];
    return{viewport:[innerWidth,innerHeight],standalone:matchMedia('(display-mode: standalone)').matches,document:{top:document.scrollingElement.scrollTop,client:document.scrollingElement.clientHeight,height:document.scrollingElement.scrollHeight,range:document.scrollingElement.scrollHeight-document.scrollingElement.clientHeight},list:{top:list.scrollTop,client:list.clientHeight,height:list.scrollHeight,range:list.scrollHeight-list.clientHeight,overflow:getComputedStyle(list).overflowY,overscroll:getComputedStyle(list).overscrollBehaviorY,touch:getComputedStyle(list).touchAction,rect:(()=>{const r=list.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})()},ancestors:nodes.map((e,i)=>e?{name:names[i],top:e.scrollTop,range:e.scrollHeight-e.clientHeight,overflow:getComputedStyle(e).overflowY,overscroll:getComputedStyle(e).overscrollBehaviorY}:null).filter(Boolean)};
  });
  const swipe=async()=>{
    const before=await snapshot(),x=Math.round(before.list.rect.x+before.list.rect.width/2),y=Math.round(Math.max(160,Math.min(before.viewport[1]-80,before.list.rect.y+Math.min(360,before.list.height*.48))));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
    for(const d of [25,55,90,130,175,220])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-d,id:1}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForTimeout(150);
    return{before,after:await snapshot(),gesture:{x,y,dx:0,dy:-220}};
  };
  const portrait=[];
  for(const view of ['by-packaging','by-product']){
    const root=page.locator('#inventoryRedesignRoot');
    if(!(await root.evaluate((e,v)=>e.classList.contains(`ir-view-${v}`),view))){await page.locator('[data-ir-view]').click();await page.getByRole('menuitemradio',{name:view==='by-product'?/By Product/:/By Packaging/}).click();}
    await page.evaluate(()=>window.scrollTo(0,0));
    const result=await swipe();
    expect(result.before.list.range,`${view} portrait list should expand with content`).toBe(0);
    expect(result.before.document.range).toBeGreaterThan(0);
    expect(result.before.list.overscroll).toBe('auto');
    expect(result.after.document.top,`${view} portrait touch should scroll the document`).toBeGreaterThan(0);
    portrait.push({view,...result});
  }
  await page.setViewportSize({width:1097,height:634});
  await page.evaluate(()=>document.querySelector('.ir-list-scroll').scrollTop=0);
  const landscape=await swipe();
  expect(landscape.before.list.range).toBeGreaterThan(0);
  expect(landscape.before.list.overscroll).toBe('contain');
  expect(landscape.after.list.top).toBeGreaterThan(0);
  expect(landscape.after.document.top).toBe(landscape.before.document.top);
  await testInfo.attach('responsive-scroll-ownership.json',{body:JSON.stringify({portrait,landscape},null,2),contentType:'application/json'});
  await cdp.detach();
});
