import { test, expect } from './chrome-cdp-fixtures.mjs';
import { readFile } from 'node:fs/promises';

const key='lndPublicDemo';
async function owner(page){
  await page.setViewportSize({width:1097,height:634});await page.goto('/');
  await page.waitForFunction(k=>!!localStorage.getItem(k),key);
  if(await page.locator('#authOverlay').isVisible()){
    await page.locator('#authUserList [data-auth-user="owner"]').click();
    await page.locator('#authPin').fill('567890');await page.locator('#authSignIn').click();
    await expect(page.locator('#authOverlay')).toBeHidden();
  }
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await expect(page.locator('[data-settings-tab="inventory"]')).toBeVisible();
  await page.locator('[data-settings-tab="inventory"]').click();
}
async function snapshot(page){return page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)}
async function seedStock(page){
  return page.evaluate(()=>{
    const e=window.lndInventoryEngineV2.engine(),id='det-default',p=e.snapshot().products.find(x=>x.id===id);
    const mode=e.setMode({operationId:'synthetic-reset-packaged-mode',actor:'Synthetic Owner',reason:'Synthetic fixture'},'packaged');
    if(!mode.ok)throw Error(mode.message||mode.code);
    const packageId=e.snapshot().packageDefinitions.find(x=>x.productId===id)?.id;
    if(!p||!packageId)throw Error('Synthetic fixture requires the default detergent and a package definition');
    const result=e.replenish({operationId:'synthetic-reset-seed',actor:'Synthetic Owner',reason:'Synthetic reset fixture'},id,{looseQuantity:125,packageCounts:{[packageId]:2}});
    if(!result.ok)throw Error(result.message||result.code);
    return{productId:id,packageId};
  });
}
async function confirmReset(page,{kind,reason='Preparing synthetic inventory for shop use'}={}){
  const phrase=kind==='configuration'?'RESET INVENTORY CONFIGURATION':'RESET STOCK QUANTITIES';
  const downloadEvent=page.waitForEvent('download');
  await page.locator(kind==='configuration'?'#resetInventoryConfiguration':'#resetInventoryStock').click();
  await expect(page.locator('#irResetConfirm')).toBeDisabled();
  await page.locator('#irResetDownload').click();
  const download=await downloadEvent;
  const artifactPath=await download.path();
  const backup=JSON.parse(await readFile(artifactPath,'utf8'));
  await page.locator('#irResetBackupAck').check();
  await page.locator('#irResetReason').fill(reason);
  await page.locator('#irResetPhrase').fill(phrase);
  await expect(page.locator('#irResetConfirm')).toBeEnabled();
  await page.locator('#irResetConfirm').click();
  await expect(page.locator('#laApprover')).toBeVisible();
  await page.locator('#laApprover').selectOption('owner');
  await page.locator('#laPin').fill('567890');
  await page.locator('#laOK').click();
  await expect(page.locator('#genericModal')).toBeHidden();
  return backup;
}

test('Reset Stock Quantities backs up first and zeros balances without removing configuration or business records',async({page})=>{
  await owner(page);const ids=await seedStock(page);const before=await snapshot(page);
  const backup=await confirmReset(page,{kind:'stock'});
  expect(backup.data.inventoryCore.balances[ids.productId].looseTicks).toBeGreaterThan(0);
  expect(backup.data.users.every(user=>!('credential' in user)&&!('pinHash' in user)&&!('legacyPinHash' in user)&&!('recoveryVerifier' in user))).toBe(true);
  const after=await snapshot(page),model=after.inventoryCore;
  expect(model.products).toEqual(before.inventoryCore.products);
  expect(model.packageDefinitions).toEqual(before.inventoryCore.packageDefinitions);
  expect(Object.values(model.balances).every(b=>b.looseTicks===0&&b.openedLots.length===0&&Object.values(b.unopenedCounts).every(n=>n===0))).toBe(true);
  expect(model.movements.length).toBeGreaterThan(before.inventoryCore.movements.length);
  expect(model.movements.at(-1).kind).toBe('stock_quantities_reset');
  expect(after.transactions).toEqual(before.transactions);expect(after.customers).toEqual(before.customers);
  expect(after.services).toEqual(before.services);
  expect(after.audit.at(-1).action).toBe('INVENTORY_STOCK_QUANTITIES_RESET');
  expect(after.audit.at(-1).reason).toBe('Preparing synthetic inventory for shop use');
  expect(after.audit.at(-1).actorId).toBe('owner');expect(after.audit.at(-1).approverId).toBe('owner');
  await page.reload();await owner(page);
  expect((await snapshot(page)).inventoryCore.balances[ids.productId].looseTicks).toBe(0);
});

test('Reset Inventory Configuration archives referenced products and package definitions and pauses deductions',async({page})=>{
  await owner(page);const ids=await seedStock(page);const before=await snapshot(page);
  const backup=await confirmReset(page,{kind:'configuration',reason:'Synthetic catalogue replacement'});
  expect(backup.data.inventoryCore.balances[ids.productId].looseTicks).toBeGreaterThan(0);
  const after=await snapshot(page),model=after.inventoryCore;
  expect(model.products).toHaveLength(before.inventoryCore.products.length);
  expect(model.products.every(p=>p.active===false&&p.archived===true)).toBe(true);
  expect(model.packageDefinitions).toHaveLength(before.inventoryCore.packageDefinitions.length);
  expect(model.packageDefinitions.every(p=>p.active===false)).toBe(true);
  expect(Object.values(model.balances).every(b=>b.looseTicks===0&&b.openedLots.length===0&&Object.values(b.unopenedCounts).every(n=>n===0))).toBe(true);
  expect(model.movements.length).toBeGreaterThan(before.inventoryCore.movements.length);
  expect(model.automaticDeduction).toBe(false);expect(model.configurationNeedsSetup).toBe(true);
  expect(after.inventory.defaults.detergent).toBe('');expect(after.inventory.defaults.fabcon).toBe('');
  expect(after.transactions).toEqual(before.transactions);expect(after.payments).toEqual(before.payments);
  expect(after.customers).toEqual(before.customers);expect(after.services).toEqual(before.services);
  expect(after.audit.at(-1).action).toBe('INVENTORY_CONFIGURATION_RESET');
  expect(after.audit.at(-1).reason).toBe('Synthetic catalogue replacement');
  await expect(page.locator('#inventoryResetSetupNotice')).toBeVisible();
  await expect(page.locator('#inventoryAutoDeduct')).toBeDisabled();
  const denied=await page.evaluate(()=>window.lndInventoryEngineV2.engine().configure({operationId:'synthetic-premature-auto-enable'},{automaticDeduction:true}));
  expect(denied.code).toBe('INVENTORY_SETUP_REQUIRED');
  await page.reload();await owner(page);
  expect((await snapshot(page)).inventoryCore.configurationNeedsSetup).toBe(true);
});

test('canceling reset confirmation leaves inventory and audit state unchanged',async({page})=>{
  await owner(page);await seedStock(page);const before=await snapshot(page);
  await page.locator('#resetInventoryStock').click();
  await page.locator('#irResetCancel').click();
  await expect(page.locator('#genericModal')).toBeHidden();
  expect(await snapshot(page)).toEqual(before);
});

test('automatic deductions stay paused until a new active consumable default is selected',async({page})=>{
  await owner(page);await seedStock(page);
  await confirmReset(page,{kind:'configuration',reason:'Synthetic setup gate test'});
  await page.locator('#nav [data-screen="inventory"]').click();
  await page.locator('[data-ir-add]').click();
  await page.locator('#irNewName').fill('Synthetic New Detergent');
  await page.locator('#irNewCategory').selectOption('Detergent');
  await page.locator('#irNewUnit').selectOption('mL');
  await page.locator('#irCreate').click();
  await expect(page.locator('#inventoryRedesignRoot')).toContainText('Synthetic New Detergent');
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="services"]').click();
  await expect(page.locator('#defaultDetergent')).toBeVisible();
  const productId=await page.evaluate(()=>window.lndInventoryEngineV2.model().products.find(p=>p.name==='Synthetic New Detergent').id);
  await page.locator('#defaultDetergent').selectOption(productId);
  await expect.poll(()=>page.evaluate(()=>window.lndInventoryEngineV2.model().configurationNeedsSetup)).toBe(false);
  await page.locator('[data-settings-tab="inventory"]').click();
  await expect(page.locator('#inventoryAutoDeduct')).toBeEnabled();
  await page.locator('#inventoryAutoDeduct').check();
  await expect.poll(()=>page.evaluate(()=>window.lndInventoryEngineV2.model().automaticDeduction)).toBe(true);
});

test('attendant cannot access reset controls or invoke reset engine operations',async({page})=>{
  await owner(page);
  await page.evaluate(k=>{const value=JSON.parse(localStorage.getItem(k));value.session.userId='staff';value.session.locked=false;localStorage.setItem(k,JSON.stringify(value))},key);
  await page.reload();await page.goto('/');await page.waitForFunction(k=>!!localStorage.getItem(k),key);
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await expect(page.locator('[data-settings-tab="inventory"]')).toBeHidden();
  const result=await page.evaluate(()=>window.lndInventoryEngineV2.engine().resetStockQuantities({operationId:'synthetic-attendant-reset',actor:'Synthetic Attendant',reason:'unauthorized'}));
  expect(result.code).toBe('UNAUTHORIZED');
});
