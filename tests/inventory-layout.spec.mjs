import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { test, expect } from './chrome-cdp-fixtures.mjs';

const key='lndPublicDemo';
const evidence=process.env.LND_UX_RELEASE_EVIDENCE_DIR||'artifacts/tablet-ux/v16.5.12-dev.2.2.35';

test.use({ deviceScaleFactor: 1.75 });

async function owner(page,width=1097,height=634){
  await page.setViewportSize({width,height});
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

async function mode(page,value){
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="inventory"]').click();
  await page.locator('#inventoryModeSelect').selectOption(value);
  await expect.poll(()=>page.evaluate(()=>state.inventoryCore.mode)).toBe(value);
  await expect.poll(()=>page.locator('#toast').evaluate(el=>el.classList.contains('show'))).toBe(false);
}

async function seedVisualProducts(page){
  const result=await page.evaluate(()=>{
    const e=window.lndInventoryEngineV2.engine(),E=window.LNDInventoryEngine;
    const add=(id,name,category,baseUnit,quantity,low,approaching)=>{
      const r=e.addProduct({operationId:`layout:add:${id}`,actor:'Synthetic Owner',reason:'Synthetic visual fixture'},
        {id,name,category,baseUnit,openingStockTicks:E.toTicks(quantity),lowStockTicks:E.toTicks(low),approachingLowTicks:E.toTicks(approaching),consumption:{usagePerLoad:0,automaticDeduction:false}});
      if(!r.ok)throw Error(`${id}: ${r.message||r.code}`);
    };
    const pkg=(id,packageId,label,size)=>{const r=e.definePackage({operationId:`layout:pkg:${packageId}`,actor:'Synthetic Owner',reason:'Synthetic visual fixture'},id,{id:packageId,label,size});if(!r.ok)throw Error(`${packageId}: ${r.message||r.code}`)};
    add('visual-ariel','Ariel Liquid Detergent — Concentrate','detergent','mL',3850,400,1200);
    pkg('visual-ariel','visual-ariel-1000','1 L bottle',1000);
    pkg('visual-ariel','visual-ariel-500','500 mL bottle',500);
    let r=e.reconcilePackaging({operationId:'layout:reconcile:ariel',actor:'Synthetic Owner',reason:'Synthetic visual fixture'},'visual-ariel',{looseQuantity:0,packageCounts:{'visual-ariel-1000':2,'visual-ariel-500':3},openedTicksByPackage:{'visual-ariel-500':350000}});if(!r.ok)throw Error(r.message||r.code);
    add('visual-downy','Downy Fabric Conditioner Professional','fabcon','mL',4300,300,900);
    pkg('visual-downy','visual-downy-1000','1 L bottle',1000);
    r=e.reconcilePackaging({operationId:'layout:reconcile:downy',actor:'Synthetic Owner',reason:'Synthetic visual fixture'},'visual-downy',{looseQuantity:0,packageCounts:{'visual-downy-1000':4},openedTicksByPackage:{'visual-downy-1000':300000}});if(!r.ok)throw Error(r.message||r.code);
    add('visual-powder','Powder Detergent — Bulk Refill','detergent','g',1150,200,500);
    pkg('visual-powder','visual-powder-1000','1 kg bag',1000);
    r=e.reconcilePackaging({operationId:'layout:reconcile:powder',actor:'Synthetic Owner',reason:'Synthetic visual fixture'},'visual-powder',{looseQuantity:0,packageCounts:{'visual-powder-1000':1},openedTicksByPackage:{'visual-powder-1000':150000}});if(!r.ok)throw Error(r.message||r.code);
    r=e.setPreferredPackage({operationId:'layout:preferred:ariel',actor:'Synthetic Owner',reason:'Synthetic default packaging'},'visual-ariel','visual-ariel-1000');if(!r.ok)throw Error(r.message||r.code);
    add('visual-tape','Laundry Tags and Packaging Tape Rolls','Packaging','pc',0,2,5);
    add('visual-bags','Laundry Bags — Heavy Duty','Laundry Packaging','pc',21,5,12);
    return {ok:true};
  });
  expect(result.ok).toBeTruthy();
}

async function chooseView(page,value){
  await page.locator('[data-ir-view]').click();
  await page.locator(`[data-ir-view-choice="${value}"]`).click();
  await expect(page.locator('[data-ir-view-menu]')).toBeHidden();
}

async function assertLayout(page,modeName,width,height){
  const layout=await page.evaluate(({modeName})=>{
    const rect=el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};
    const root=document.querySelector('#inventoryRedesignRoot'),section=document.querySelector('#inventory'),heading=root.querySelector('.ir-heading'),panel=root.querySelector('.ir-list-panel'),head=root.querySelector('.ir-table-head'),row=root.querySelector('.ir-product .ir-row'),list=root.querySelector('.ir-list-scroll');
    const headCells=head?[...head.children].map(rect):[],rowCells=row?[...row.children].map(rect):[];
    const status=root.querySelector('.ir-status');
    return {viewport:{width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight},
      root:rect(root),view:root.classList.contains('ir-view-by-packaging')?'by-packaging':root.classList.contains('ir-view-by-product')?'by-product':'basic',section:rect(section),heading:rect(heading),add:root.querySelector('[data-ir-add]')?rect(root.querySelector('[data-ir-add]')):null,
      panel:rect(panel),head:head?rect(head):null,list:rect(list),article:rect(row.closest('.ir-product')),row:rect(row),headCells,rowCells,
      status:status?rect(status):null,statusText:status?.textContent,mode:root.className,
      headerColumns:head?getComputedStyle(head).gridTemplateColumns:'',rowColumns:row?getComputedStyle(row).gridTemplateColumns:'',headStyle:head?{padding:getComputedStyle(head).padding,width:getComputedStyle(head).width}:null,rowStyle:row?{padding:getComputedStyle(row).padding,width:getComputedStyle(row).width,boxSizing:getComputedStyle(row).boxSizing}:null,
      rootAlign:getComputedStyle(root).alignItems,legacyVisible:['legacyInventoryCompatibility','invStockPanel','invContainersPanel','invMovementsPanel'].filter(id=>{const el=document.getElementById(id);return el&&el.getBoundingClientRect().width>0&&getComputedStyle(el).display!=='none'}),
      overflowRows:[...root.querySelectorAll('.ir-product')].length,scrollHeight:list.scrollHeight,clientHeight:list.clientHeight,documentScroll:document.scrollingElement.scrollTop};
  },{modeName});
  expect(layout.viewport.scrollWidth).toBeLessThanOrEqual(width);
  expect(layout.rootAlign).toBe('stretch');
  expect(layout.legacyVisible).toEqual([]);
  expect(Math.abs(layout.heading.x-layout.panel.x)).toBeLessThanOrEqual(3);
  expect(Math.abs(layout.heading.right-layout.panel.right)).toBeLessThanOrEqual(3);
  expect(layout.panel.width).toBeGreaterThan(width-150);
  if(modeName==='packaged'){
    const expected=layout.view==='by-packaging'?7:6;
    expect(layout.headCells).toHaveLength(expected);
    expect(layout.rowCells).toHaveLength(expected);
  }else{
    expect(layout.headCells).toHaveLength(3);
    expect(layout.rowCells).toHaveLength(3);
  }
  for(let i=0;i<Math.min(layout.headCells.length,layout.rowCells.length);i++){
    if((modeName==='packaged'&&(i===0||i===layout.headCells.length-1))||(modeName==='basic'&&i===layout.headCells.length-1)){
      const headCenter=(layout.headCells[i].x+layout.headCells[i].right)/2,rowCenter=(layout.rowCells[i].x+layout.rowCells[i].right)/2;
      expect(Math.abs(headCenter-rowCenter)).toBeLessThanOrEqual(1.5);
    }else{
      expect(Math.abs(layout.headCells[i].x-layout.rowCells[i].x)).toBeLessThanOrEqual(1.5);
      expect(Math.abs(layout.headCells[i].right-layout.rowCells[i].right)).toBeLessThanOrEqual(1.5);
    }
  }
  for(let i=1;i<layout.rowCells.length;i++)expect(layout.rowCells[i-1].right).toBeLessThanOrEqual(layout.rowCells[i].x+1);
  if(layout.status)expect(layout.status.width).toBeLessThan(160);
  // The list is inset by the panel's two one-pixel borders.
  expect(Math.abs(layout.list.width-layout.panel.width)).toBeLessThanOrEqual(2.1);
  return layout;
}

test('By Packaging and By Product, Basic mode and all main controls use full-width aligned layout',async({page})=>{
  await mkdir(evidence,{recursive:true});
  await owner(page,1097,634);
  await mode(page,'packaged');
  await seedVisualProducts(page);
  await page.locator('#nav [data-screen="inventory"]').click();
  const collapsed=await assertLayout(page,'packaged',1097,634);
  await expect(page.locator('#v24InventoryFilters')).toBeHidden();
  await expect(page.locator('[data-package-id="visual-ariel-1000"]')).toContainText('Default');
  await expect(page.locator('[data-package-id="visual-ariel-1000"] .ir-opened')).toHaveText('—');
  expect(collapsed.scrollHeight).toBeGreaterThan(collapsed.clientHeight);
  await page.screenshot({path:path.join(evidence,'by-packaging-1097x634.png')});
  const before=await page.evaluate(()=>({heading:document.querySelector('.ir-heading').getBoundingClientRect().y,toolbar:document.querySelector('.ir-toolbar').getBoundingClientRect().y,tableHead:document.querySelector('.ir-table-head').getBoundingClientRect().y,documentScroll:document.scrollingElement.scrollTop,list:document.querySelector('.ir-list-scroll')}));
  await page.evaluate(()=>document.querySelector('.ir-list-scroll').scrollTop=90);
  const after=await page.evaluate(()=>({heading:document.querySelector('.ir-heading').getBoundingClientRect().y,toolbar:document.querySelector('.ir-toolbar').getBoundingClientRect().y,tableHead:document.querySelector('.ir-table-head').getBoundingClientRect().y,documentScroll:document.scrollingElement.scrollTop,firstRow:document.querySelector('.ir-product').getBoundingClientRect().y}));
  expect(after.heading).toBe(before.heading);expect(after.toolbar).toBe(before.toolbar);expect(after.tableHead).toBe(before.tableHead);expect(after.documentScroll).toBe(before.documentScroll);expect(after.firstRow).toBeLessThan(before.tableHead);
  await page.evaluate(()=>document.querySelector('.ir-list-scroll').scrollTop=0);

  await chooseView(page,'by-product');
  const productLayout=await assertLayout(page,'packaged',1097,634);
  expect(productLayout.headCells).toHaveLength(6);expect(productLayout.rowCells).toHaveLength(6);
  const expanded=page.locator('[data-product-id="visual-ariel"]');
  await expect(expanded.locator('.ir-breakdown')).toHaveCount(0);
  await expanded.locator('[data-ir-expand]').click();
  await expect(expanded.locator('.ir-breakdown')).toBeVisible();
  const parentBox=await expanded.locator('.ir-row').boundingBox(),detailBox=await expanded.locator('.ir-breakdown').boundingBox();
  expect(detailBox.y).toBeGreaterThanOrEqual(parentBox.y+parentBox.height-1);
  expect(detailBox.x).toBeGreaterThan(parentBox.x+20);
  await page.screenshot({path:path.join(evidence,'by-product-expanded-1097x634.png')});
  await expanded.locator('[data-ir-expand]').click();
  await expect(expanded.locator('.ir-breakdown')).toHaveCount(0);
  await page.screenshot({path:path.join(evidence,'by-product-collapsed-1097x634.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1097);

  await mode(page,'basic');
  await page.locator('#nav [data-screen="inventory"]').click();
  const basic=await assertLayout(page,'basic',1097,634);
  expect(await page.locator('.ir-expand').count()).toBe(0);
  expect(await page.locator('[data-ir-view]').count()).toBe(0);
  expect(await page.locator('.ir-product[data-product-id="visual-tape"]').count()).toBe(1);
  await page.screenshot({path:path.join(evidence,'basic-1097x634.png')});

  await page.locator('[data-ir-add]').click();
  await expect(page.locator('#genericModal')).toBeVisible();
  await expect(page.locator('#irCustomCategoryWrap')).toBeHidden();
  const modalGeometry=await page.locator('#genericModal .ir-product-form input:not([type=checkbox])').first().evaluate(el=>({width:el.getBoundingClientRect().width,display:getComputedStyle(el.parentElement).display}));
  expect(modalGeometry.width).toBeGreaterThan(200);expect(modalGeometry.display).toBe('grid');
  await page.screenshot({path:path.join(evidence,'add-stock-item-modal-1097x634.png')});
  await page.locator('#irCancel').click();
  await page.locator('[data-ir-actions="visual-bags"]').click();
  const overflow=page.locator('#irContextMenu');await expect(overflow).toBeVisible();await expect(overflow).toContainText('Add Stock');await expect(overflow).toContainText('Manage Product');
  await page.screenshot({path:path.join(evidence,'product-overflow-menu-1097x634.png')});
  await page.keyboard.press('Escape');await expect(overflow).toHaveCount(0);

  await mode(page,'packaged');
  await page.locator('#nav [data-screen="inventory"]').click();
  await page.locator('[data-ir-page="history"]').click();
  await expect(page.locator('.ir-history-scroll .ir-history-tools')).toBeVisible();
  await expect(page.locator('.ir-list-panel')).toContainText('Synthetic visual fixture');
  await page.screenshot({path:path.join(evidence,'stock-history-1097x634.png')});

  await page.locator('[data-ir-page="stock"]').click();
  await page.setViewportSize({width:1097,height:450});
  const reduced=await assertLayout(page,'packaged',1097,450);
  expect(reduced.list.height).toBeGreaterThan(80);
  await page.screenshot({path:path.join(evidence,'packaged-reduced-height-1097x450.png')});

  await page.setViewportSize({width:390,height:844});
  const phone=await page.evaluate(()=>({width:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,heading:document.querySelector('.ir-heading').getBoundingClientRect().toJSON(),tableHead:getComputedStyle(document.querySelector('.ir-table-head')).display,row:getComputedStyle(document.querySelector('.ir-row')).gridTemplateColumns}));
  expect(phone.width).toBeLessThanOrEqual(phone.client);
  expect(phone.tableHead).toBe('none');
  await expect(page.locator('[data-ir-add]')).toBeVisible();
  await page.screenshot({path:path.join(evidence,'packaged-phone-390x844.png')});
});

test('package-selection, preferred-unavailable, stock-alert and reconciliation visuals remain usable',async({page})=>{
  await mkdir(evidence,{recursive:true});await owner(page,1097,634);await mode(page,'packaged');await seedVisualProducts(page);
  const setup=await page.evaluate(()=>{
    const e=window.lndInventoryEngineV2.engine(),E=window.LNDInventoryEngine;
    const add=(id,name)=>{const r=e.addProduct({operationId:`visual-extra:add:${id}`,actor:'Synthetic Owner',reason:'Synthetic visual fixture'},{id,name,category:'Detergent',baseUnit:'mL',openingStockTicks:0,lowStockTicks:0,approachingLowTicks:100,consumption:{usagePerLoad:0,automaticDeduction:false}});if(!r.ok)throw Error(r.message||r.code)};
    add('visual-initial','Initial Preference Detergent');
    for(const [id,label,size] of [['visual-initial:p500','500 mL pouch',500],['visual-initial:p1000','1 L bottle',1000]]){const r=e.definePackage({operationId:`visual-extra:pkg:${id}`,actor:'Synthetic Owner'},'visual-initial',{id,label,size});if(!r.ok)throw Error(r.message||r.code)}
    let r=e.replenish({operationId:'visual-extra:stock-initial',actor:'Synthetic Owner',reason:'Synthetic fixture'},'visual-initial',{packageCounts:{'visual-initial:p500':1,'visual-initial:p1000':1}});if(!r.ok)throw Error(r.message||r.code);
    add('visual-short','Preferred Unavailable Detergent');
    for(const [id,label,size] of [['visual-short:p500','500 mL pouch',500],['visual-short:p1000','1 L bottle',1000]]){r=e.definePackage({operationId:`visual-extra:pkg:${id}`,actor:'Synthetic Owner'},'visual-short',{id,label,size});if(!r.ok)throw Error(r.message||r.code)}
    r=e.replenish({operationId:'visual-extra:stock-short',actor:'Synthetic Owner',reason:'Synthetic fixture'},'visual-short',{packageCounts:{'visual-short:p500':2}});if(!r.ok)throw Error(r.message||r.code);
    r=e.setPreferredPackage({operationId:'visual-extra:preferred-short',actor:'Synthetic Owner',reason:'Synthetic fixture'},'visual-short','visual-short:p1000');if(!r.ok)throw Error(r.message||r.code);
    r=e.setPreferredPackage({operationId:'visual-extra:preferred-ariel',actor:'Synthetic Owner',reason:'Synthetic fixture'},'visual-ariel','visual-ariel-1000');if(!r.ok)throw Error(r.message||r.code);
    state.inventory.defaults.detergent='visual-ariel';localStorage.setItem('lndPublicDemo',JSON.stringify(state));
    return {policy:e.snapshot().packageOpeningPolicy,initial:e.totalTicks('visual-initial'),short:e.totalTicks('visual-short')};
  });
  expect(setup.policy).toBe('remember-preferred');
  await page.locator('#nav [data-screen="inventory"]').click();
  await expect(page.locator('[data-package-id="visual-ariel-1000"]')).toContainText('Default');
  await expect(page.locator('[data-package-id="visual-ariel-500"] .ir-opened')).toHaveText('350 mL');
  await page.screenshot({path:path.join(evidence,'by-packaging-preferred-and-opened-1097x634.png')});

  await page.evaluate(()=>window.applyInventoryDeduction({id:'VISUAL-INITIAL-OPEN',inventoryPlan:[{productId:'visual-initial',quantity:100,unit:'mL'}]},'stage_start'));
  const initial=page.locator('#genericModal');await expect(initial).toContainText('Which package are you opening?');await expect(page.locator('[data-package-remember="visual-initial"]')).toBeChecked();
  await page.screenshot({path:path.join(evidence,'initial-preferred-package-selection-1097x634.png')});
  await page.locator('[data-package-pick="visual-initial"][data-package-id="visual-initial:p1000"]').click();
  await page.locator('#irPackagePlanConfirm').click();await expect(initial).toBeHidden();
  expect(await page.evaluate(()=>window.lndInventoryEngineV2.engine().snapshot().products.find(p=>p.id==='visual-initial').preferredPackageId)).toBe('visual-initial:p1000');
  await page.evaluate(()=>window.applyInventoryDeduction({id:'VISUAL-PREFERRED-TEMPORARY-ALTERNATIVE',inventoryPlan:[{productId:'visual-initial',quantity:1000,unit:'mL'}]},'stage_start'));
  const alternative=page.locator('#genericModal');await expect(alternative).toContainText('Default packaging 1 L bottle is unavailable');await expect(alternative).toContainText('temporary alternative will not change the saved default');
  await page.screenshot({path:path.join(evidence,'preferred-alternative-review-1097x634.png')});
  await page.locator('[data-package-pick="visual-initial"][data-package-id="visual-initial:p500"]').click();
  await expect(page.locator('#irPackagePlanConfirm')).toBeEnabled();
  await page.locator('#irPackagePlanConfirm').click();await expect(alternative).toBeHidden();
  expect(await page.evaluate(()=>window.lndInventoryEngineV2.engine().snapshot().products.find(p=>p.id==='visual-initial').preferredPackageId)).toBe('visual-initial:p1000');

  await page.evaluate(()=>window.applyInventoryDeduction({id:'VISUAL-PREFERRED-UNAVAILABLE',inventoryPlan:[{productId:'visual-short',quantity:600,unit:'mL'}]},'stage_start'));
  const unavailable=page.locator('#genericModal');await expect(unavailable).toContainText('Default packaging 1 L bottle is unavailable');await expect(unavailable).toContainText('500 mL pouch');await expect(unavailable).toContainText('2 unopened available');
  await page.screenshot({path:path.join(evidence,'preferred-packaging-unavailable-1097x634.png')});
  await page.locator('#irPackagePlanCancel').click();expect(await page.evaluate(()=>window.lndInventoryEngineV2.engine().totalTicks('visual-short'))).toBe(setup.short);

  await page.locator('[data-ir-actions="visual-ariel"]').click();await page.locator('[data-ir-submenu="correct"]').click();await page.locator('[data-ir-menu="reconcile"]').click();
  await expect(page.locator('#genericModal')).toContainText('Total stock remains');
  await page.screenshot({path:path.join(evidence,'packaging-reconciliation-1097x634.png')});await page.locator('#irCancel').click();

  await page.locator('#nav [data-screen="pos"]').click();
  await page.evaluate(()=>{state.inventory.defaults.detergent='visual-ariel';window.renderOrderSupplySummary?.();});
  const alert=page.locator('.v26-order-stock-status');await expect(alert).toBeVisible();await expect(alert).toContainText('Preferred');await expect(alert).toContainText('1 L bottle');
  await page.screenshot({path:path.join(evidence,'attendant-stock-alert-1097x634.png')});
});

test('custom-category stock item created through the compact modal appears immediately without legacy panels',async({page})=>{
  await owner(page,1097,634);
  await page.locator('#nav [data-screen="inventory"]').click();
  await page.locator('[data-ir-add]').click();
  await page.locator('#irNewName').fill('Visual Regression Custom Tape');
  await page.locator('#irNewCategory').selectOption('custom');
  await page.locator('#irCustomCategory').fill('Laundry Packaging');
  await page.locator('#irNewUnit').selectOption('pc');
  await page.locator('#irOpeningStock').fill('7');
  await page.locator('#irCreate').click();
  await expect(page.locator('.ir-product').filter({hasText:'Visual Regression Custom Tape'})).toBeVisible();
  await expect(page.locator('#irCategory')).toContainText('Laundry Packaging');
  await expect(page.locator('#legacyInventoryCompatibility')).toBeHidden();
});
