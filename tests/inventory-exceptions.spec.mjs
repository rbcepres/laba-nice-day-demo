import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { test, expect } from './chrome-cdp-fixtures.mjs';

const evidence='artifacts/tablet-ux/v16.5.13-dev.2.2.15/visual';

const key = 'lndPublicDemo';

test.use({ deviceScaleFactor: 1.75 });

async function owner(page,width=1097,height=634) {
  await page.setViewportSize({width,height});
  await page.goto('/');
  await page.waitForFunction(k => !!localStorage.getItem(k), key);
  const overlay = page.locator('#authOverlay');
  if (await overlay.isVisible()) {
    await page.locator('#authUserList [data-auth-user="owner"]').click();
    await page.locator('#authPin').fill('567890');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
}

async function state(page) {
  return page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
}

async function authorizeSensitiveAction(page, selector) {
  await page.locator(selector).click();await expect(page.locator('#laApprover')).toBeVisible();
  if(await page.locator('#laApprover option[value=owner]').count())await page.locator('#laApprover').selectOption('owner');
  await page.locator('#laPin').fill('567890');await page.locator('#laOK').click();await expect(page.locator('#genericModal')).toBeHidden();
}


test('out-of-stock confirmation requires explicit physical-stock confirmation and records an exception', async ({ page }) => {
  await mkdir(evidence,{recursive:true});await owner(page,1097,634);
  const setup = await page.evaluate(() => {
    const engine = window.lndInventoryEngineV2.engine();
    const inventory = engine.snapshot();
    const detergent = inventory.products.find(product => product.id === 'det-default');
    const reset = engine.adjust({ operationId: 'inv35-repro-zero-ariel', actor: 'Owner', reason: 'Synthetic .34 shortage reproduction' }, detergent.id, { looseQuantity: 0, packageCounts: Object.fromEntries(inventory.packageDefinitions.filter(definition => definition.productId === detergent.id).map(definition => [definition.id, 0])), openedTicksByPackage: {} });
    state.uiSettings.operationsTracking = false;
    save();
    return { reset: reset.ok, mode: engine.snapshot().mode, automatic: engine.snapshot().automaticDeduction, detergent: detergent.name, total: engine.total(detergent.id), defaultDetergent: state.inventory.defaults.detergent, plan: window.buildInventoryPlan({ id: 'synthetic-probe', serviceId: 'wash', workflow: ['wash'], consumables: { detergent: detergent.id, fabcon: 'customer' } }) };
  });
  expect(setup.reset).toBeTruthy();
  console.log('INV-13 corrected-flow scenario setup', JSON.stringify(setup));
  await page.locator('#nav [data-screen="pos"]').click();
  const service = page.locator('#services .svc').filter({ hasText: 'Standard Full Service' }).first();
  await expect(service).toBeVisible();
  await service.click();
  await page.locator('#customerIdentityDetails').evaluate(element => { element.open = true; });
  await page.locator('#custName').fill('Synthetic .34 Inventory Shortage');
  await page.locator('#custPhone').fill('09170003501');
  if (await page.locator('#selectUnpaidPayment').isVisible()) await page.locator('#selectUnpaidPayment').click();
  await page.locator('#checkout').click();
  await expect(page.locator('#genericModal')).toContainText('Check Available Stock');
  await expect.poll(async () => (await state(page)).transactions.length).toBe(0);
  await expect(page.locator('#irStockContinue')).toBeDisabled();
  await page.screenshot({path:path.join(evidence,'insufficient-stock-confirmation-1097x634.png')});
  await page.locator('#irPhysicalStockConfirmed').check();
  await expect(page.locator('#irStockContinue')).toBeEnabled();
  await page.locator('#irStockContinue').click();
  await expect.poll(async () => (await state(page)).transactions.length).toBe(1);
  const result = await page.evaluate(() => {
    const transaction = state.transactions.at(-1);
    const load = transaction.loads[0];
    const product = state.inventoryCore.products.find(entry => entry.id === 'det-default');
    const engine = window.lndInventoryEngineV2.engine();
    return {
      transactionConfirmed: !!transaction,
      inventoryTrigger: load.inventoryTrigger,
      requiredPlan: load.inventoryPlan,
      deduction: load.inventoryDeduction,
      totalRecordedStock: engine.total(product.id),
      shortageMovementCount: engine.snapshot().movements.filter(movement => movement.related?.loadId === load.id).length,
      exceptionCount: (engine.snapshot().exceptions || []).length,
      exception: engine.snapshot().exceptions?.[0], auditException: state.audit.some(entry=>entry.action==='INVENTORY_SHORTAGE_CONFIRMED'),
      checkStockDialogVisible: !!document.querySelector('#inventoryExceptionDialog')
    };
  });
  console.log('INV-13 corrected-flow scenario result', JSON.stringify(result));
  expect(result.transactionConfirmed).toBeTruthy();
  expect(result.inventoryTrigger).toBe('confirm_order');
  expect(result.totalRecordedStock).toBe(0);
  expect(result.exceptionCount).toBeGreaterThan(0);
  expect(result.checkStockDialogVisible).toBeFalsy();
  expect(result.deduction?.status).toBe('applied_with_exception');
  expect(result.deduction?.exceptionIds?.length).toBeGreaterThan(0);
  expect(result.exception.requiredTicks).toBeGreaterThan(result.exception.recordedDeductionTicks);
  expect(result.exception.unaccountedTicks).toBe(result.exception.requiredTicks-result.exception.recordedDeductionTicks);
  expect(result.exception.actor).toBeTruthy();expect(result.auditException).toBeTruthy();
  await page.reload();await owner(page);await page.locator('#nav [data-screen="inventory"]').click();await expect(page.locator('[data-ir-exception-review]')).toContainText('Exceptions 1');await page.locator('[data-ir-exception-review]').click();await expect(page.locator('#genericModal')).toContainText('Unaccounted use');await page.screenshot({path:path.join(evidence,'owner-exception-review-1097x634.png')});await page.locator('[data-ir-resolve]').click();await page.locator('#irExceptionResolveConfirm').click();await expect(page.locator('#irExceptionResolutionError')).toBeVisible();await page.locator('#irExceptionResolutionReason').fill('Synthetic physical stock verified; no further correction');await expect(page.locator('#irExceptionResolutionError')).toBeHidden();await page.screenshot({path:path.join(evidence,'exception-resolution-1097x634.png')});await page.locator('#irExceptionResolveConfirm').click();await expect(page.locator('#genericModal')).toContainText('Inventory Exceptions');expect(await page.evaluate(()=>window.lndInventoryEngineV2.engine().snapshot().exceptions[0].status)).toBe('resolved');
});

test('inventory overflow is an anchored contextual menu and stock reason validation keeps the form open', async ({page}) => {
  await owner(page);
  await page.evaluate(() => { const engine=window.lndInventoryEngineV2.engine();engine.setMode({operationId:'inv35-basic-menu',actor:'Owner'},'basic');const p=engine.snapshot().products.find(x=>x.id==='det-default');engine.replenish({operationId:'inv35-menu-stock',actor:'Owner',reason:'Synthetic menu test'},p.id,{looseQuantity:100}); });
  await page.locator('#nav [data-screen="inventory"]').click();
  const anchor=page.locator('[data-ir-actions="det-default"]').first();await anchor.click();
  const menu=page.locator('#irContextMenu');await expect(menu).toBeVisible();await expect(menu).toContainText('Add Stock');await expect(menu).toContainText('Correct Stock');await expect(menu).toContainText('Manage Product');await expect(menu).toContainText('View History');await mkdir(evidence,{recursive:true});await page.screenshot({path:path.join(evidence,'anchored-overflow-menu-1097x634.png')});
  const geometry=await page.evaluate(()=>{const a=document.querySelector('[data-ir-actions="det-default"]'),m=document.querySelector('#irContextMenu'),r=a.getBoundingClientRect(),b=m.getBoundingClientRect();return{anchored:Math.abs(b.right-r.right)<5||b.left>=r.left-300,inside:b.left>=0&&b.right<=innerWidth,modal:!!document.querySelector('#genericModal.show')}});
  expect(geometry.anchored).toBeTruthy();expect(geometry.inside).toBeTruthy();expect(geometry.modal).toBeFalsy();
  await menu.locator('[data-ir-submenu="correct"]').click();await page.screenshot({path:path.join(evidence,'correct-stock-choices-1097x634.png')});await menu.locator('[data-ir-menu="adjust"]').click();
  const modal=page.locator('#genericModal');await expect(modal).toBeVisible();const before=await page.evaluate(()=>({quantity:window.lndInventoryEngineV2.engine().total('det-default'),audit:state.audit.length}));
  await page.locator('#irActualLoose').fill('75');await page.locator('#irReason').fill('   ');await page.locator('#irSubmit').click();
  await expect(modal).toBeVisible();await page.screenshot({path:path.join(evidence,'required-reason-validation-1097x634.png')});await expect(page.locator('#irReason')).toHaveAttribute('aria-invalid','true');await expect(modal.locator('.ir-inline-error')).toContainText('required');await expect(page.locator('#irActualLoose')).toHaveValue('75');
  expect(await page.evaluate(()=>({quantity:window.lndInventoryEngineV2.engine().total('det-default'),audit:state.audit.length}))).toEqual(before);
  await page.locator('#irReason').fill('Synthetic physical count');await page.locator('#irSubmit').click();await expect(modal).toBeHidden();
  expect(await page.evaluate(()=>window.lndInventoryEngineV2.engine().total('det-default'))).toBe(75);
  await page.locator('[data-ir-actions="det-default"]').click();const management=page.locator('#irContextMenu');await management.locator('[data-ir-submenu="manage"]').click();await page.screenshot({path:path.join(evidence,'manage-product-actions-1097x634.png')});await page.keyboard.press('Escape');
});

test('multiple-product physical stock confirmation groups all shortages and cancellation changes nothing',async({page})=>{
  await mkdir(evidence,{recursive:true});await owner(page,1097,634);
  await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine();for(const id of ['det-default','fab-default']){const model=e.snapshot();e.adjust({operationId:`inv35-multi-zero-${id}`,actor:'Owner',reason:'Synthetic multiple shortage'},id,{looseQuantity:0,packageCounts:Object.fromEntries(model.packageDefinitions.filter(d=>d.productId===id).map(d=>[d.id,0])),openedTicksByPackage:{}});}state.uiSettings.operationsTracking=false;save();});
  await page.locator('#nav [data-screen="pos"]').click();await page.locator('#services .svc').filter({hasText:'Standard Full Service'}).first().click();await page.locator('#customerIdentityDetails').evaluate(element=>element.open=true);await page.locator('#custName').fill('Synthetic multiple shortage');await page.locator('#custPhone').fill('09170003505');if(await page.locator('#selectUnpaidPayment').isVisible())await page.locator('#selectUnpaidPayment').click();const before=await page.evaluate(()=>({transactions:state.transactions.length,movements:window.lndInventoryEngineV2.engine().snapshot().movements.length}));
  await page.locator('#checkout').click();await expect(page.locator('#genericModal')).toContainText('Check Available Stock');await expect(page.locator('#genericModal')).toContainText('Ariel Liquid Detergent');await expect(page.locator('#genericModal')).toContainText('Downy Fabric Conditioner');await page.screenshot({path:path.join(evidence,'multiple-product-shortage-1097x634.png')});
  await page.locator('#irStockBack').click();await expect(page.locator('#genericModal')).toBeHidden();expect(await page.evaluate(()=>({transactions:state.transactions.length,movements:window.lndInventoryEngineV2.engine().snapshot().movements.length}))).toEqual(before);
});

test('inventory changes while shortage confirmation is open require renewed confirmation and deduct only current recorded stock',async({page})=>{
  await owner(page,1097,634);
  await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),snapshot=e.snapshot(),p=snapshot.products.find(item=>item.id==='det-default');const configured=e.updateProduct({operationId:'inv35-revalidate-usage',actor:'Owner',reason:'Explicit 80 mL accounting fixture'},p.id,{consumption:{...p.consumption,usagePerLoad:80}});if(!configured.ok)throw new Error(configured.code);e.adjust({operationId:'inv35-revalidate-zero',actor:'Owner',reason:'Synthetic revalidation fixture'},p.id,{looseQuantity:0,packageCounts:Object.fromEntries(snapshot.packageDefinitions.filter(definition=>definition.productId===p.id).map(definition=>[definition.id,0])),openedTicksByPackage:{}});state.uiSettings.operationsTracking=false;save();});
  await page.locator('#nav [data-screen="pos"]').click();await page.locator('#services .svc').filter({hasText:'Standard Full Service'}).first().click();await page.locator('#customerIdentityDetails').evaluate(element=>element.open=true);await page.locator('#custName').fill('Synthetic shortage revalidation');await page.locator('#custPhone').fill('09170003506');if(await page.locator('#selectUnpaidPayment').isVisible())await page.locator('#selectUnpaidPayment').click();
  await page.locator('#checkout').click();await expect(page.locator('#genericModal')).toContainText('Recorded available: 0 mL');await page.locator('#irPhysicalStockConfirmed').check();await expect(page.locator('#irStockContinue')).toBeEnabled();
  await page.evaluate(()=>window.lndInventoryEngineV2.engine().replenish({operationId:'inv35-revalidate-restock',actor:'Owner',reason:'Synthetic stock changed while confirmation open'},'det-default',{looseQuantity:20}));
  await page.locator('#irStockContinue').click();await expect(page.locator('#genericModal')).toContainText('Recorded available: 20 mL');await expect(page.locator('#genericModal')).toContainText('Shortage: 60 mL');await expect(page.locator('#irPhysicalStockConfirmed')).not.toBeChecked();await expect(page.locator('#irStockContinue')).toBeDisabled();
  await page.locator('#irPhysicalStockConfirmed').check();await page.locator('#irStockContinue').click();await expect.poll(async()=>(await state(page)).transactions.length).toBe(1);
  const committed=await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),load=state.transactions.at(-1).loads[0],exception=e.snapshot().exceptions[0];return{stock:e.total('det-default'),deducted:load.inventoryDeduction.deductedPlan.find(item=>item.productId==='det-default')?.qty,required:exception.requiredTicks,recorded:exception.recordedDeductionTicks,unaccounted:exception.unaccountedTicks,movements:e.snapshot().movements.filter(item=>item.operationId===load.inventoryDeduction.id&&item.kind==='consumption').length,exceptions:e.snapshot().exceptions.length};});
  expect(committed.stock).toBe(0);expect(committed.deducted).toBe(20);expect(committed.required-committed.recorded).toBe(committed.unaccounted);expect(committed.unaccounted).toBe(60000);expect(committed.movements).toBe(2);expect(committed.exceptions).toBe(1);
});

test('auto deduction disabled permits an unpaid order without a shortage exception',async({page})=>{
  await owner(page);
  await page.evaluate(()=>{const engine=window.lndInventoryEngineV2.engine(),model=engine.snapshot(),p=model.products.find(x=>x.id==='det-default');engine.adjust({operationId:'inv35-zero-auto-off',actor:'Owner',reason:'Synthetic test'},p.id,{looseQuantity:0,packageCounts:Object.fromEntries(model.packageDefinitions.filter(d=>d.productId===p.id).map(d=>[d.id,0])),openedTicksByPackage:{}});engine.configure({operationId:'inv35-auto-off',actor:'Owner'},{automaticDeduction:false});state.uiSettings.operationsTracking=false;save();});
  await page.locator('#nav [data-screen="pos"]').click();await page.locator('#services .svc').filter({hasText:'Standard Full Service'}).first().click();await page.locator('#customerIdentityDetails').evaluate(element=>element.open=true);await page.locator('#custName').fill('Synthetic auto off order');await page.locator('#custPhone').fill('09170003502');if(await page.locator('#selectUnpaidPayment').isVisible())await page.locator('#selectUnpaidPayment').click();await page.locator('#checkout').click();
  await expect(page.locator('#genericModal')).toBeHidden();await expect.poll(async()=>(await state(page)).transactions.length).toBe(1);
  const result=await page.evaluate(()=>({status:state.transactions.at(-1).loads[0].inventoryDeduction?.status,exceptions:window.lndInventoryEngineV2.engine().snapshot().exceptions.length,stock:window.lndInventoryEngineV2.engine().total('det-default')}));expect(result.status).toBe('skipped');expect(result.exceptions).toBe(0);expect(result.stock).toBe(0);
});

test('inventory exception ledger adds safely to signed-in legacy v2 state without replacing business records',async({page})=>{
  await owner(page);
  const before=await page.evaluate(()=>{delete state.inventoryCore.exceptions;state.transactions.push({id:'SYN-35-LEGACY',createdAt:1700000000000,customer:'Synthetic Legacy',payments:[],loads:[]});state.customers.push({name:'Synthetic Legacy Customer',phone:'09170003503',address:'Synthetic address'});save();return{transactions:structuredClone(state.transactions),customers:structuredClone(state.customers),settings:structuredClone(state.uiSettings),modelVersion:state.inventoryCore.modelVersion};});
  await page.reload();await owner(page);
  const after=await page.evaluate(()=>({transactions:state.transactions,customers:state.customers,settings:state.uiSettings,modelVersion:state.inventoryCore.modelVersion,exceptions:state.inventoryCore.exceptions,migration:state.inventoryExceptionMigration}));
  expect(after.transactions).toEqual(before.transactions);expect(after.customers).toEqual(before.customers);expect(after.settings).toEqual(before.settings);expect(after.modelVersion).toBe(2);expect(after.exceptions).toEqual([]);expect(after.migration?.sourceModelVersion).toBe(2);
});


test('package-choice cancellation is mutation-free and confirmed multi-product selection completes checkout once',async({page})=>{
  await owner(page);
  const before=await page.evaluate(()=>{
    const engine=window.lndInventoryEngineV2.engine();
    engine.setMode({operationId:'inv35-package-mode',actor:'Owner'},'packaged');
    const products={};
    for(const id of ['det-default','fab-default']){
      const model=engine.snapshot(),definition=model.packageDefinitions.find(item=>item.productId===id&&item.active!==false);
      const counts=Object.fromEntries(model.packageDefinitions.filter(item=>item.productId===id).map(item=>[item.id,0]));
      const product=model.products.find(item=>item.id===id);
      const configured=engine.updateProduct({operationId:`inv35-package-usage-${id}`,actor:'Owner',reason:'Explicit 80 mL accounting fixture'},id,{consumption:{...product.consumption,usagePerLoad:80}});
      if(!configured.ok)throw new Error(configured.code);
      engine.adjust({operationId:`inv35-package-zero-${id}`,actor:'Owner',reason:'Synthetic package-choice test'},id,{looseQuantity:0,packageCounts:counts,openedTicksByPackage:{}});
      engine.replenish({operationId:`inv35-package-seed-${id}`,actor:'Owner',reason:'Synthetic package-choice test'},id,{looseQuantity:0,packageCounts:{[definition.id]:1}});
      products[id]={packageId:definition.id,sizeTicks:definition.sizeTicks};
    }
    state.uiSettings.operationsTracking=false;save();
    return{products,total:['det-default','fab-default'].reduce((sum,id)=>sum+engine.total(id),0),movementCount:engine.snapshot().movements.length};
  });
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services .svc').filter({hasText:'Standard Full Service'}).first().click();
  await page.locator('#customerIdentityDetails').evaluate(element=>element.open=true);
  await page.locator('#custName').fill('Synthetic package opening');await page.locator('#custPhone').fill('09170003504');
  if(await page.locator('#selectUnpaidPayment').isVisible())await page.locator('#selectUnpaidPayment').click();
  await page.locator('#checkout').click();await expect(page.locator('#genericModal')).toContainText('Which package are you opening?');
  await expect.poll(()=>page.locator('#irPackagePlanCancel').evaluate(element=>typeof element.onclick==='function')).toBe(true);
  await page.locator('#irPackagePlanCancel').click();await expect(page.locator('#genericModal')).toBeHidden();
  await expect.poll(async()=>(await state(page)).transactions.length).toBe(0);
  expect(await page.evaluate(()=>({total:['det-default','fab-default'].reduce((sum,id)=>sum+window.lndInventoryEngineV2.engine().total(id),0),movements:window.lndInventoryEngineV2.engine().snapshot().movements.length}))).toEqual({total:before.total,movements:before.movementCount});
  await page.locator('#checkout').click();await expect(page.locator('#genericModal')).toContainText('Which package are you opening?');
  for(const id of ['det-default','fab-default']) await page.locator(`[data-package-plan="${id}"] [data-package-pick]`).first().click();
  await expect.poll(()=>page.locator('#irPackagePlanConfirm').evaluate(element=>typeof element.onclick==='function')).toBe(true);
  await expect(page.locator('#irPackagePlanConfirm')).toBeEnabled();
  await page.locator('#irPackagePlanConfirm').click();
  await expect.poll(async()=>(await state(page)).transactions.length).toBe(1);
  const result=await page.evaluate(()=>{const engine=window.lndInventoryEngineV2.engine(),model=engine.snapshot(),transaction=state.transactions.at(-1);return{totals:['det-default','fab-default'].map(id=>engine.total(id)),openings:model.movements.filter(item=>item.kind==='package_opening').length,consumption:model.movements.filter(item=>item.kind==='consumption').length,exceptions:model.exceptions.length,preferred:['det-default','fab-default'].map(id=>model.products.find(item=>item.id===id).preferredPackageId),deduction:transaction.loads[0].inventoryDeduction};});
  expect(result.totals).toEqual(['det-default','fab-default'].map(id=>before.products[id].sizeTicks/1000-80));
  expect(result.openings).toBe(2);expect(result.consumption).toBe(2);expect(result.exceptions).toBe(0);expect(result.preferred.every(Boolean)).toBeTruthy();expect(result.deduction.status).toBe('applied');
});


test('inventory exception records survive supported JSON backup and restore',async({page})=>{
  await owner(page);
  const created=await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),p=e.snapshot().products.find(item=>item.id==='det-default'),snapshot=e.snapshot(),zero=e.adjust({operationId:'inv35-backup-zero-stock',actor:'Owner',reason:'Synthetic backup exception fixture'},p.id,{looseQuantity:0,packageCounts:Object.fromEntries(snapshot.packageDefinitions.filter(definition=>definition.productId===p.id).map(definition=>[definition.id,0])),openedTicksByPackage:{}});if(!zero.ok)return{ok:false,error:zero.message||zero.code};const r=e.consume({operationId:'inv35-backup-exception',actor:'Owner',related:{transactionId:99035,stage:'confirm_order'}},[{productId:p.id,quantity:5000,unit:p.baseUnit}],null,{physicalStockConfirmed:true});return{ok:r.ok,exception:r.exceptions?.[0],error:r.message||r.code};});
  expect(created.ok,created.error).toBeTruthy();expect(created.exception).toBeTruthy();await page.locator('#nav [data-screen="dashboard"]').click();
  const started=page.waitForEvent('download');await authorizeSensitiveAction(page,'#exportBackup');const download=await started;const payload=JSON.parse(await readFile(await download.path(),'utf8'));
  const candidateVersion=await page.evaluate(()=>window.__lndCandidateVersion?.replace(/^v/,''));expect(payload.appVersion).toBe(candidateVersion);expect(payload.data.inventoryCore.exceptions).toContainEqual(created.exception);
  await page.evaluate(()=>{state.inventoryCore.exceptions=[];save();});await page.reload();await owner(page);expect(await page.evaluate(()=>window.lndInventoryEngineV2.engine().snapshot().exceptions.length)).toBe(0);
  await page.locator('#nav [data-screen="dashboard"]').click();await authorizeSensitiveAction(page,'#restoreBackup');
  await page.locator('#restoreFile').setInputFiles({name:'synthetic-exception-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
  await expect(page.locator('#toast')).toContainText('Backup restored');expect(await page.evaluate(()=>window.lndInventoryEngineV2.engine().snapshot().exceptions)).toContainEqual(created.exception);
});
