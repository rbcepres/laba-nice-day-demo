import { test, expect } from './chrome-cdp-fixtures.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

test.use({ deviceScaleFactor: 1.75 });
const key='lndPublicDemo';
const evidence=process.env.LND_UX_RELEASE_EVIDENCE_DIR||'artifacts/tablet-ux/v16.5.12-dev.2.2.36';
async function owner(page,width=1097,height=634){
  await page.setViewportSize({width,height});await page.goto('/');await page.waitForFunction(k=>!!localStorage.getItem(k),key);
  const overlay=page.locator('#authOverlay');if(await overlay.isVisible()){await page.locator('#authUserList [data-auth-user="owner"]').click();await page.locator('#authPin').fill('567890');await page.locator('#authSignIn').click();await expect(overlay).toBeHidden();}
}
test('inventory .36 isolated Chrome fixture smoke and modal wrapper renders useable controls',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await owner(page);await page.locator('#nav [data-screen="inventory"]').click();
  await expect(page.locator('#inventoryRedesignRoot')).toContainText('Inventory');
  await page.locator('[data-ir-add]').click();
  const modal=page.locator('#genericModalBox .ir-inventory-dialog');await expect(modal).toBeVisible();
  await expect(modal.locator('.ir-dialog-header h2')).toHaveText('Add Product');
  await expect(modal.locator('.ir-dialog-body #irNewName')).toBeVisible();
  await expect(modal.locator('.ir-dialog-footer #irCancel')).toBeVisible();
  await modal.locator('#irCancel').click();await expect(page.locator('#genericModal')).not.toHaveClass(/show/);
  expect(errors).toEqual([]);
});

async function packagedOwner(page){
  await owner(page);
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="inventory"]').click();
  await page.locator('#inventoryModeSelect').selectOption('packaged');
  await expect.poll(()=>page.evaluate(()=>state.inventoryCore.mode)).toBe('packaged');
  await page.locator('#nav [data-screen="inventory"]').click();
}

test('inventory overflow toggles on the same anchor and replaces a different open menu',async({page})=>{
  await packagedOwner(page);
  const buttons=page.locator('#inventoryRedesignRoot [data-ir-actions]');
  const first=buttons.first(),second=buttons.nth(1);
  await first.click();await expect(page.locator('#irContextMenu')).toBeVisible();
  await expect(page.locator('#irContextMenu > [data-ir-menu]')).toHaveCount(2);
  await expect(page.locator('#irContextMenu > .ir-menu-group')).toHaveCount(2);
  const separatorCount=await page.locator('#irContextMenu').evaluate(el=>[...el.children].filter(child=>getComputedStyle(child).borderBottomWidth!=='0px').length);
  expect(separatorCount).toBeGreaterThan(0);
  await first.click();await expect(page.locator('#irContextMenu')).toHaveCount(0);
  await first.click();await second.click();await expect(page.locator('#irContextMenu')).toBeVisible();
  await page.keyboard.press('Escape');await expect(page.locator('#irContextMenu')).toHaveCount(0);
  await first.click();await page.locator('body').click({position:{x:10,y:10}});await expect(page.locator('#irContextMenu')).toHaveCount(0);
});

test('package choice is touch-first, one sufficient package replaces another and steppers support an explicit mixed plan',async({page})=>{
  await packagedOwner(page);
  const setup=await page.evaluate(()=>{
    const e=window.lndInventoryEngineV2.engine(),id='det-default';
    const configured=e.configure({operationId:'ux36-policy',actor:'Owner',reason:'Synthetic UX fixture'},{packageOpeningPolicy:'always-confirm'});
    const defs=e.snapshot().packageDefinitions.filter(d=>d.productId===id&&d.active!==false);
    const initial=e.adjust({operationId:'ux36-zero',actor:'Owner',reason:'Synthetic UX fixture'},id,{looseQuantity:0,packageCounts:Object.fromEntries(defs.map(d=>[d.id,0])),openedTicksByPackage:Object.fromEntries(defs.map(d=>[d.id,0]))});
    const pkg=e.definePackage({operationId:'ux36-750',actor:'Owner',reason:'Synthetic UX fixture'},id,{id:'ux36-750',label:'750 mL pouch',size:750});
    const stock=e.replenish({operationId:'ux36-stock',actor:'Owner',reason:'Synthetic UX fixture'},id,{packageCounts:{'ariel-36l':1,'ux36-750':2}});
    const load={id:'ux36-selector-load',inventoryTrigger:'confirm_order',inventoryPlan:[{productId:id,qty:600,unit:'mL'}]};
    const result=window.applyInventoryDeduction(load,'confirm_order');window.__ux36Load=load;
    return{configured:configured.ok,initial:initial.ok,pkg:pkg.ok,stock:stock.ok,result,defs:e.snapshot().packageDefinitions.filter(d=>d.productId===id&&d.active!==false).map(d=>({id:d.id,size:d.sizeTicks,count:e.snapshot().balances[id].unopenedCounts[d.id]||0}))};
  });
  expect(setup).toMatchObject({configured:true,initial:true,pkg:true,stock:true,result:{status:'pending'}});
  const dialog=page.locator('#genericModalBox .ir-inventory-dialog');await expect(dialog).toBeVisible();
  await expect(dialog.locator('.ir-package-choice-card')).toHaveCount(2);
  expect(await dialog.locator('.ir-package-stepper button').first().evaluate(el=>el.getBoundingClientRect().width)).toBeGreaterThanOrEqual(44);
  const large=dialog.locator('[data-package-pick="det-default"][data-package-id="ariel-36l"]');
  const pouch=dialog.locator('[data-package-pick="det-default"][data-package-id="ux36-750"]');
  await large.click();await expect(large).toHaveAttribute('aria-pressed','true');
  await pouch.click();await expect(pouch).toHaveAttribute('aria-pressed','true');await expect(large).toHaveAttribute('aria-pressed','false');
  await dialog.locator('[data-package-card="det-default"][data-package-id="ux36-750"] [data-package-step="1"]').click();
  await expect(dialog.locator('[data-package-card="det-default"][data-package-id="ux36-750"] [data-package-count-output]')).toHaveText('2');
  await expect(dialog.locator('[data-package-summary]')).toContainText('750 mL pouch × 2');
  await dialog.locator('#irPackagePlanConfirm').click();await expect(dialog).toBeHidden();
  const after=await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),id='det-default',s=e.snapshot();return{total:e.totalTicks(id),count:s.balances[id].unopenedCounts['ux36-750'],open:s.balances[id].openedLots.filter(x=>x.packageId==='ux36-750').reduce((n,x)=>n+x.quantityTicks,0),moves:s.movements.filter(m=>m.operationId==='ux36-selector-load:consumption').map(m=>m.kind)}});
  expect(after.total).toBe(5100000-600000);expect(after.count).toBe(0);expect(after.open).toBe(900000);expect(after.moves).toContain('package_opening');expect(after.moves).toContain('consumption');
});

test('Remember Preferred asks for an initial physical package choice and requires an explicit selection',async({page})=>{
  await packagedOwner(page);
  await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),id='det-default',s=e.snapshot(),defs=s.packageDefinitions.filter(d=>d.productId===id&&d.active!==false);e.configure({operationId:'ux36-initial-policy',actor:'Owner',reason:'Synthetic fixture'},{packageOpeningPolicy:'remember-preferred'});e.updateProduct({operationId:'ux36-clear-preference',actor:'Owner',reason:'Synthetic fixture'},id,{preferredPackageId:null});e.adjust({operationId:'ux36-initial-zero',actor:'Owner',reason:'Synthetic fixture'},id,{looseQuantity:0,packageCounts:Object.fromEntries(defs.map(d=>[d.id,0])),openedTicksByPackage:Object.fromEntries(defs.map(d=>[d.id,0]))});e.replenish({operationId:'ux36-initial-stock',actor:'Owner',reason:'Synthetic fixture'},id,{packageCounts:{[defs[0].id]:1}});window.applyInventoryDeduction({id:'ux36-initial-choice',inventoryTrigger:'confirm_order',inventoryPlan:[{productId:id,qty:100,unit:'mL'}]},'confirm_order');});
  const dialog=page.locator('.ir-inventory-dialog');await expect(dialog).toBeVisible();await expect(dialog.locator('[data-package-pick][aria-pressed="true"]')).toHaveCount(0);await expect(dialog.locator('[data-package-remember]')).toBeChecked();await expect(dialog.locator('#irPackagePlanConfirm')).toBeDisabled();
  await dialog.locator('[data-package-pick]').first().click();await expect(dialog.locator('#irPackagePlanConfirm')).toBeEnabled();
  await expect(dialog.locator('[data-package-summary]')).toContainText('Open:');
});

test('required stock adjustment reason stays inline and preserves entered values until successful commit',async({page})=>{
  await packagedOwner(page);
  const before=await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine();return{total:e.totalTicks('det-default'),moves:e.snapshot().movements.length};});
  const row=page.locator('[data-ir-actions="det-default"]');await row.click();await page.locator('#irContextMenu [data-ir-submenu="correct"]').click();await page.locator('#irContextMenu [data-ir-menu="adjust"]').click();
  const dialog=page.locator('#genericModalBox .ir-inventory-dialog');await expect(dialog).toBeVisible();await dialog.locator('#irActualLoose').fill('123');
  await dialog.locator('#irSubmit').click();
  await expect(dialog).toBeVisible();await expect(dialog.locator('#irReason')).toHaveAttribute('aria-invalid','true');await expect(dialog.locator('#irReason').locator('xpath=following-sibling::*[contains(@class,"ir-inline-error")]')).toContainText('required');await expect(dialog.locator('#irActualLoose')).toHaveValue('123');
  expect(await page.evaluate(()=>({total:window.lndInventoryEngineV2.engine().totalTicks('det-default'),moves:window.lndInventoryEngineV2.engine().snapshot().movements.length}))).toEqual(before);
  await dialog.locator('#irReason').fill('Synthetic physical count');await dialog.locator('#irSubmit').click();await expect(dialog).toBeHidden();
  expect(await page.evaluate(()=>window.lndInventoryEngineV2.engine().totalTicks('det-default'))).toBe(123000);
});

test('capture .36 inventory modal and interaction visual states at tablet viewport',async({page})=>{
  await mkdir(evidence,{recursive:true});await packagedOwner(page);
  await page.addStyleTag({content:'#toast{display:none!important}'});
  await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),id='det-default',defs=e.snapshot().packageDefinitions.filter(x=>x.productId===id&&x.active!==false);e.adjust({operationId:'ux36-visual-initial-zero',actor:'Owner',reason:'Synthetic visual fixture'},id,{looseQuantity:0,packageCounts:Object.fromEntries(defs.map(x=>[x.id,0])),openedTicksByPackage:Object.fromEntries(defs.map(x=>[x.id,0]))});e.replenish({operationId:'ux36-visual-initial-stock',actor:'Owner',reason:'Synthetic visual fixture'},id,{packageCounts:{[defs[0].id]:2}});});
  const capture=async name=>page.screenshot({path:path.join(evidence,name),fullPage:false});
  await page.locator('[data-ir-add]').click();await expect(page.locator('.ir-inventory-dialog')).toBeVisible();await capture('01-add-product-1097x634.png');await page.locator('#irCancel').click();
  await page.locator('[data-ir-actions="det-default"]').click();await capture('02-context-overflow-1097x634.png');await page.locator('#irContextMenu [data-ir-menu="add-stock"]').click();await capture('03-add-stock-1097x634.png');await page.locator('#irCancel').click();
  await page.locator('[data-ir-actions="det-default"]').click();await page.locator('#irContextMenu [data-ir-submenu="manage"]').click();await page.locator('#irContextMenu [data-ir-menu="manage-packages"]').click();await capture('04-packaging-configuration-1097x634.png');await page.locator('#irCancel').click();
  await page.locator('[data-ir-actions="det-default"]').click();await page.locator('#irContextMenu [data-ir-submenu="manage"]').click();await page.locator('#irContextMenu [data-ir-menu="edit-product"]').click();await capture('05-edit-product-1097x634.png');await page.locator('#irCancel').click();
  await page.locator('[data-ir-actions="det-default"]').click();await page.locator('#irContextMenu [data-ir-submenu="correct"]').click();await page.locator('#irContextMenu [data-ir-menu="reconcile"]').click();await capture('06-packaging-reconciliation-1097x634.png');await page.locator('#irCancel').click();
  await page.locator('[data-ir-actions="det-default"]').click();await page.locator('#irContextMenu [data-ir-submenu="correct"]').click();await page.locator('#irContextMenu [data-ir-menu="adjust"]').click();await page.locator('#irSubmit').click();await capture('07-adjustment-validation-1097x634.png');await page.locator('#irCancel').click();
  await page.locator('[data-ir-actions="det-default"]').click();await page.locator('#irContextMenu [data-ir-menu="open-package"]').click();await expect(page.locator('.ir-inventory-dialog')).toBeVisible();await capture('08-manual-package-opening-1097x634.png');await page.locator('#irPackagePlanCancel').click();
  await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),p=e.snapshot().products.find(x=>x.id==='det-default'),defs=e.snapshot().packageDefinitions.filter(x=>x.productId===p.id&&x.active!==false);e.configure({operationId:'ux36-visual-policy',actor:'Owner',reason:'Synthetic visual fixture'},{packageOpeningPolicy:'remember-preferred'});e.updateProduct({operationId:'ux36-visual-clear-preference',actor:'Owner',reason:'Synthetic visual fixture'},p.id,{preferredPackageId:null});e.adjust({operationId:'ux36-visual-zero',actor:'Owner',reason:'Synthetic visual fixture'},p.id,{looseQuantity:0,packageCounts:Object.fromEntries(defs.map(x=>[x.id,0])),openedTicksByPackage:Object.fromEntries(defs.map(x=>[x.id,0]))});const d=defs[0];e.replenish({operationId:'ux36-visual-stock',actor:'Owner',reason:'Synthetic visual fixture'},p.id,{packageCounts:{[d.id]:1}});const load={id:'ux36-visual-selector',inventoryTrigger:'confirm_order',inventoryPlan:[{productId:p.id,qty:100,unit:p.baseUnit}]};window.applyInventoryDeduction(load,'confirm_order');});
  await expect(page.locator('.ir-inventory-dialog')).toBeVisible();await expect(page.locator('#irPackagePlanConfirm')).toBeDisabled();await capture('09-initial-package-selection-1097x634.png');await page.locator('[data-package-pick]').first().click();await expect(page.locator('#irPackagePlanConfirm')).toBeEnabled();await capture('10-selected-package-plan-1097x634.png');await page.locator('#irPackagePlanCancel').click();
  await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),id='det-default',defs=e.snapshot().packageDefinitions.filter(x=>x.productId===id&&x.active!==false);e.definePackage({operationId:'ux36-visual-500-def',actor:'Owner',reason:'Synthetic visual fixture'},id,{id:'ux36-visual-500',label:'500 mL pouch',size:500});e.adjust({operationId:'ux36-visual-alt-zero',actor:'Owner',reason:'Synthetic visual fixture'},id,{looseQuantity:0,packageCounts:Object.fromEntries([...defs.map(x=>[x.id,0]),['ux36-visual-500',0]]),openedTicksByPackage:Object.fromEntries(defs.map(x=>[x.id,0]))});e.replenish({operationId:'ux36-visual-alt-stock',actor:'Owner',reason:'Synthetic visual fixture'},id,{packageCounts:{'ux36-visual-500':2}});e.updateProduct({operationId:'ux36-visual-set-default',actor:'Owner',reason:'Synthetic visual fixture'},id,{preferredPackageId:defs[0].id});const load={id:'ux36-visual-preferred-unavailable',inventoryTrigger:'confirm_order',inventoryPlan:[{productId:id,qty:100,unit:'mL'}]};window.applyInventoryDeduction(load,'confirm_order');});
  await expect(page.locator('.ir-inventory-dialog')).toContainText('Default packaging');await capture('11-preferred-package-unavailable-1097x634.png');await page.locator('#irPackagePlanCancel').click();
  await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),id='det-default',defs=e.snapshot().packageDefinitions.filter(x=>x.productId===id&&x.active!==false);e.adjust({operationId:'ux36-visual-shortage-zero',actor:'Owner',reason:'Synthetic visual fixture'},id,{looseQuantity:0,packageCounts:Object.fromEntries(defs.map(x=>[x.id,0])),openedTicksByPackage:Object.fromEntries(defs.map(x=>[x.id,0]))});const load={id:'ux36-visual-shortage',inventoryTrigger:'confirm_order',inventoryPlan:[{productId:id,qty:100,unit:'mL'}]};window.applyInventoryDeduction(load,'confirm_order');});
  await expect(page.locator('#irPhysicalStockConfirmed')).toBeVisible();await expect(page.locator('#irStockContinue')).toBeDisabled();await capture('12-shortage-confirmation-1097x634.png');await page.locator('#irStockBack').click();
  await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),r=e.consume({operationId:'ux36-visual-exception',actor:'Demo Owner User',reason:'Synthetic visual exception'},[{productId:'det-default',quantity:100}],null,{physicalStockConfirmed:true});if(!r.ok)throw Error(r.message||r.code);window.renderInventory();});
  await expect(page.locator('[data-ir-exception-review]')).toBeVisible();await page.locator('[data-ir-exception-review]').click();await expect(page.locator('.ir-inventory-dialog')).toContainText('Inventory Exceptions');expect(await page.locator('.ir-exception-actions button').last().evaluate(el=>el.getBoundingClientRect().width)).toBeLessThan(400);await capture('13-owner-exception-review-1097x634.png');await page.locator('[data-ir-resolve]').click();await capture('14-exception-resolution-1097x634.png');await page.locator('#irExceptionResolveCancel').click();await page.locator('#irExceptionClose').click();
  await page.locator('#nav [data-screen="servicesAdmin"]').click();await page.locator('[data-settings-tab="inventory"]').click();await page.locator('#resetInventoryStock').click();await expect(page.locator('.ir-inventory-dialog')).toBeVisible();await capture('15-inventory-reset-confirmation-1097x634.png');await page.locator('#irResetCancel').click();await page.locator('#nav [data-screen="inventory"]').click();
  await page.setViewportSize({width:1097,height:460});await page.locator('[data-ir-add]').click();await capture('16-add-product-reduced-height.png');await page.locator('#irCancel').click();
  await page.setViewportSize({width:1097,height:226});await page.locator('[data-ir-add]').click();
  const viewportLayout=await page.locator('.ir-inventory-dialog').evaluate(dialog=>{const header=dialog.querySelector('.ir-dialog-header').getBoundingClientRect(),body=dialog.querySelector('.ir-dialog-body'),footer=dialog.querySelector('.ir-dialog-footer').getBoundingClientRect();return{headerBottom:header.bottom,footerBottom:footer.bottom,viewportHeight:innerHeight,bodyScrollHeight:body.scrollHeight,bodyClientHeight:body.clientHeight}});
  expect(viewportLayout.headerBottom).toBeGreaterThan(0);expect(viewportLayout.footerBottom).toBeLessThanOrEqual(viewportLayout.viewportHeight);expect(viewportLayout.bodyScrollHeight).toBeGreaterThan(viewportLayout.bodyClientHeight);
  await capture('17-add-product-keyboard-height-226.png');await expect(page.locator('.ir-dialog-footer #irCancel')).toBeVisible();await page.locator('#irCancel').click();
  await page.setViewportSize({width:390,height:844});await page.locator('[data-ir-add]').click();await capture('18-add-product-phone-portrait.png');await page.locator('#irCancel').click();
});
