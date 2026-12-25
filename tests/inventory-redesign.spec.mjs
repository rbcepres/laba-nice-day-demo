import { test, expect } from './chrome-cdp-fixtures.mjs';

const key='lndPublicDemo';
async function owner(page,width=1097,height=634){await page.setViewportSize({width,height});await page.goto('/');await page.waitForFunction(k=>!!localStorage.getItem(k),key);const overlay=page.locator('#authOverlay');if(await overlay.isVisible()){await page.locator('#authUserList [data-auth-user="owner"]').click();await page.locator('#authPin').fill('567890');await page.locator('#authSignIn').click();await expect(overlay).toBeHidden();}}
async function data(page){return page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)}

test('legacy .27 state receives inventory model v2 migration while unrelated transaction data is preserved',async({page})=>{
  await owner(page);
  const s=await data(page);
  expect(s.inventoryCore.modelVersion).toBe(2);
  expect(s.inventoryMigration.version).toBe(1);
  expect(s.inventoryLegacyBackup.products.length).toBeGreaterThan(0);
  expect(s.inventoryCore.mode).toBe('basic');
  expect(s.inventoryCore.products.some(p=>p.id==='det-default')).toBeTruthy();
  expect(s.transactions).toEqual([]);
  expect(await page.locator('#inventoryModeSelect option').allTextContents()).toEqual(['Disabled','Basic','Packaged']);
});

test('signed-in .33 persisted inventory upgrades to v2 atomically and Inventory Settings render with usable controls',async({page})=>{
  const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.message));await owner(page);
  const before=await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k)),old=structuredClone(s.inventoryCore);old.modelVersion=1;delete old.nextOpenedSequence;delete old.migrations;old.packageOpeningPolicy='automatic';for(const p of old.products)delete p.preferredPackageId;for(const b of Object.values(old.balances)){b.looseTicks+=(b.openedLots||[]).reduce((sum,l)=>sum+l.quantityTicks,0);delete b.openedLots;}s.inventoryCore=old;s.uiSettings.showDemoLabels=false;localStorage.setItem(k,JSON.stringify(s));return{transactions:structuredClone(s.transactions),customers:structuredClone(s.customers),catalog:structuredClone(s.catalog)}},key);
  await page.reload();await expect(page.locator('#authOverlay')).toBeHidden();
  await page.locator('#nav [data-screen="servicesAdmin"]').click();await page.locator('[data-settings-tab="inventory"]').click();
  const inventoryPanel=page.locator('[data-settings-panel="inventory"]');await expect(inventoryPanel).toBeVisible();await expect(page.locator('#inventoryModeSelect')).toBeVisible();await expect(page.locator('#inventoryAutoDeduct')).toBeVisible();
  const geometry=await page.locator('#inventoryModeSelect').evaluate(el=>({rect:el.getBoundingClientRect().toJSON(),display:getComputedStyle(el).display,visibility:getComputedStyle(el).visibility,disabled:el.disabled}));expect(geometry.rect.width).toBeGreaterThan(100);expect(geometry.rect.height).toBeGreaterThan(20);expect(geometry.display).not.toBe('none');expect(geometry.visibility).toBe('visible');expect(geometry.disabled).toBe(false);
  await page.locator('#inventoryModeSelect').selectOption('basic');await expect(page.locator('#inventoryModeSelect')).toHaveValue('basic');
  const after=await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));return{version:s.inventoryCore.modelVersion,migration:s.inventoryMigration.modelVersion,transactions:s.transactions,customers:s.customers,catalog:s.catalog,policy:s.inventoryCore.packageOpeningPolicy}},key);
  expect(after).toMatchObject({version:2,migration:2,transactions:before.transactions,customers:before.customers,catalog:before.catalog,policy:'remember-preferred'});expect(pageErrors).toEqual([]);
  await expect(page.locator('#demoHeaderBadge')).toBeHidden();
  await page.evaluate(()=>{history.replaceState(null,'','/laba-nice-day-demo-dev/');window.lndApplyEnvironmentBranding();});
  await expect(page.locator('#lndDevIndicator')).toBeVisible();
});

test('Basic inventory list omits packaging controls and the screen uses the shared stock/history view',async({page})=>{
  await owner(page);
  await page.locator('#nav [data-screen="inventory"]').click();
  await expect(page.locator('#inventoryRedesignRoot')).toContainText('Inventory');
  await expect(page.locator('#inventoryRedesignRoot')).toContainText('Ariel Liquid Detergent');
  await expect(page.locator('#inventoryRedesignRoot')).toContainText('Stock History');
  await expect(page.locator('#inventoryRedesignRoot')).not.toContainText('Container');
  await expect(page.locator('#inventoryRedesignRoot [data-ir-expand]')).toHaveCount(0);
});

test('product creation persists immediately and respects active filters by returning to All',async({page})=>{
  await owner(page);
  await page.locator('#nav [data-screen="inventory"]').click();
  await page.locator('[data-ir-filter="low"]').click();
  await page.locator('[data-ir-add]').click();
  await page.locator('#irNewName').fill('Synthetic Tape');
  await page.locator('#irNewCategory').selectOption('Packaging');
  await page.locator('#irNewUnit').selectOption('pc');
  await page.locator('#irCreate').click();
  await expect(page.locator('#inventoryRedesignRoot')).toContainText('Synthetic Tape');
  const s=await data(page);
  expect(s.inventoryCore.products.filter(p=>p.name==='Synthetic Tape')).toHaveLength(1);
  expect(s.inventoryCore.products.find(p=>p.name==='Synthetic Tape').category).toBe('Packaging');
  await page.reload();
  await owner(page);
  await page.locator('#nav [data-screen="inventory"]').click();
  await expect(page.locator('#inventoryRedesignRoot')).toContainText('Synthetic Tape');
});

test('Packaged mode uses package-attributed opened stock and remembers By Packaging/By Product per user',async({page})=>{
  await owner(page);
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="inventory"]').click();
  await page.locator('#inventoryModeSelect').selectOption('packaged');
  const productId=await page.evaluate(()=>state.inventoryCore.products.find(p=>p.id==='det-default').id);
  const setup=await page.evaluate(pid=>{const e=window.lndInventoryEngineV2.engine();let r=e.definePackage({operationId:'spec:pkg1',actor:'Owner',reason:'synthetic'},pid,{id:'spec-p500',label:'500 mL pouch',size:500});if(!r.ok)return r;const target=e.totalTicks(pid),opened=target-2500000;if(opened<0)return{ok:false,code:'test fixture insufficient'};r=e.reconcilePackaging({operationId:'spec:reconcile',actor:'Owner',reason:'synthetic'},pid,{looseQuantity:0,packageCounts:{'ariel-36l':0,'spec-p500':5},openedTicksByPackage:{'spec-p500':opened}});return r;},productId);
  expect(setup.ok).toBeTruthy();
  await page.locator('#nav [data-screen="inventory"]').click();
  await expect(page.locator('[data-package-id="spec-p500"]')).toBeVisible();
  await expect(page.locator('[data-package-id="spec-p500"] .ir-opened')).toHaveText('2.7 L');
  await page.locator('[data-ir-view]').click();await page.locator('[data-ir-view-choice="by-product"]').click();
  await expect(page.locator('#inventoryRedesignRoot [data-ir-expand="det-default"]')).toHaveCount(1);
  await page.locator('#inventoryRedesignRoot [data-ir-expand="det-default"]').click();
  await expect(page.locator('[data-product-id="det-default"] .ir-breakdown')).toContainText('500 mL pouch');
  await page.locator('[data-ir-view]').click();await page.locator('[data-ir-view-choice="by-packaging"]').click();
  const pref=await page.evaluate(()=>state.inventoryViewByUser);
  expect(Object.values(pref)).toContain('by-packaging');
  const snap=await data(page);
  expect(snap.inventoryCore.balances[productId].openedLots.find(lot=>lot.packageId==='spec-p500').quantityTicks).toBeGreaterThan(0);
  expect(snap.inventoryCore.balances[productId].unopenedCounts['spec-p500']).toBe(5);
  await page.reload();await owner(page);await page.locator('#nav [data-screen="inventory"]').click();await expect(page.locator('#inventoryRedesignRoot')).toHaveClass(/ir-view-by-packaging/);
});

test('Confirm Order consumption commits stock, movements and the load idempotency marker together',async({page})=>{
  await owner(page);
  const outcome=await page.evaluate(()=>{const model=window.lndInventoryEngineV2.model(),p=model.products.find(x=>x.id==='det-default'),before=window.lndInventoryEngineV2.engine().totalTicks(p.id);const load={id:'INV-SYNTH-7001',inventoryTrigger:'confirm_order',inventoryAutomaticAtOrder:true,inventoryPlan:[{productId:p.id,qty:25,unit:p.baseUnit}]};state.transactions.push({id:'INV-SYNTH-TXN-7001',createdAt:Date.now(),loads:[load]});const first=window.applyInventoryDeduction(load,'confirm_order');const after=window.lndInventoryEngineV2.model();const second=window.applyInventoryDeduction(load,'confirm_order');return{first:first.status,duplicate:second.duplicate,before,remaining:window.lndInventoryEngineV2.engine().totalTicks(p.id),marker:load.inventoryDeduction?.status,loadStored:after.movements.filter(m=>m.related?.loadId===load.id).length,localMarker:JSON.parse(localStorage.getItem('lndPublicDemo')).transactions.at(-1).loads[0].inventoryDeduction?.status};});
  expect(outcome).toMatchObject({first:'applied',duplicate:true,marker:'applied',localMarker:'applied',loadStored:1});
  expect(outcome.remaining).toBe(outcome.before-25000);
});

test('legacy Advanced conversion is idempotent and preserves total while retiring containers from active mode',async({page})=>{
  await owner(page);
  await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));delete s.inventoryCore;delete s.inventoryMigration;s.inventory=structuredClone(s.inventoryLegacyBackup);s.inventory.mode='advanced';s.inventory.products.find(p=>p.id==='det-default').packagedModeManaged=true;localStorage.setItem(k,JSON.stringify(s));},key);
  await page.reload();await owner(page);
  const migrated=await data(page);
  expect(migrated.inventoryCore.mode).toBe('packaged');
  expect(migrated.inventoryLegacyBackup.containers.length).toBeGreaterThan(0);
  expect(migrated.inventory.containers).toEqual([]);
  const once=JSON.stringify(migrated.inventoryCore);await page.reload();await owner(page);expect(JSON.stringify((await data(page)).inventoryCore)).toBe(once);
});

test('tablet and reduced-height layouts keep inventory controls visible with a bounded list scroll area',async({page},testInfo)=>{
  await owner(page,1097,634);await page.locator('#nav [data-screen="inventory"]').click();
  await page.screenshot({path:'artifacts/tablet-ux/inventory-redesign/basic-1097x634.png',fullPage:true});
  for(const [width,height] of [[1097,634],[1097,450],[390,844]]){
    await page.setViewportSize({width,height});
    const box=await page.locator('#inventoryRedesignRoot').boundingBox();
    const list=await page.locator('.ir-list-scroll').boundingBox();
    expect(box.width).toBeLessThanOrEqual(width);
    expect(list.height).toBeGreaterThan(100);
    if(width===1097&&height===450)await page.screenshot({path:'artifacts/tablet-ux/inventory-redesign/reduced-height-1097x450.png',fullPage:true});
    if(width===390)await page.screenshot({path:'artifacts/tablet-ux/inventory-redesign/phone-390x844.png',fullPage:true});
  }
});

test('a stale second-tab stock write is rejected without overwriting the newer saved inventory',async({page})=>{
  await owner(page);
  const result=await page.evaluate(k=>{
    const current=JSON.parse(localStorage.getItem(k)),product=current.inventoryCore.products.find(p=>p.id==='det-default'),id=product.id;
    const before=window.lndInventoryEngineV2.engine().totalTicks(id);
    // Simulate another same-origin tab committing its stock revision.
    current.inventoryCore.balances[id].looseTicks+=1000;
    localStorage.setItem(k,JSON.stringify(current));
    const attempt=window.lndInventoryEngineV2.engine().replenish({operationId:'stale-tab-write',actor:'Owner'},id,{looseQuantity:5});
    const after=JSON.parse(localStorage.getItem(k));
    return {code:attempt.code,message:attempt.message,memory:window.lndInventoryEngineV2.engine().totalTicks(id),saved:after.inventoryCore.balances[id].looseTicks};
  },key);
  expect(result.code).toBe('PERSIST_FAILED');
  expect(result.message).toContain('another tab');
  expect(result.memory).not.toBe(result.saved);
});

test('Stock History is an authorized inventory destination with useful product, type and date filters',async({page})=>{
  await owner(page);
  await page.evaluate(()=>window.lndInventoryEngineV2.engine().replenish({operationId:'history-synthetic-stock',actor:'Owner',reason:'Synthetic receipt'},'det-default',{looseQuantity:12}));
  await page.locator('#nav [data-screen="inventory"]').click();
  await page.locator('[data-ir-page="history"]').click();
  await expect(page.locator('.ir-history-list')).toContainText('replenishment');
  await expect(page.locator('.ir-history-list')).toContainText('Synthetic receipt');
  await expect(page.locator('.ir-history-list')).toContainText('+12 mL');
  await page.locator('#irMovementProduct').selectOption('det-default');
  await page.locator('#irMovementFilter').selectOption('replenishment');
  const rows=page.locator('.ir-movement');
  await expect(rows.filter({hasText:'Synthetic receipt'})).toBeVisible();
  await page.locator('#irMovementFilter').selectOption('consumption');
  await expect(rows.filter({hasText:'Synthetic receipt'})).toBeHidden();
});

test('stage-start deduction commits the stock movement and completed stage in one inventory transaction without a machine',async({page})=>{
  await owner(page);
  const result=await page.evaluate(()=>{
    state.uiSettings=state.uiSettings||{};state.uiSettings.operationsTracking=true;state.uiSettings.machineTracking=false;
    const model=window.lndInventoryEngineV2.model(),p=model.products.find(x=>x.id==='det-default'),engine=window.lndInventoryEngineV2.engine(),before=engine.totalTicks(p.id);
    const load={id:'INV-SYNTH-STAGE-7002',stage:'new',nextCycle:'wash',inventoryTrigger:'stage_start',inventoryAutomaticAtOrder:true,inventoryPlan:[{productId:p.id,qty:17,unit:p.baseUnit}],workflow:['wash'],completedStages:[],cancelledStages:[]};
    state.transactions.push({id:'INV-SYNTH-TXN-7002',createdAt:Date.now(),loads:[load]});
    const started=window.startStageWithoutMachine(load,'W');
    const saved=JSON.parse(localStorage.getItem('lndPublicDemo')),stored=saved.transactions.at(-1).loads[0];
    return{started,stage:stored.stage,marker:stored.inventoryDeduction?.status,before,after:engine.totalTicks(p.id),movements:engine.snapshot().movements.filter(m=>m.related?.loadId===load.id).length};
  });
  expect(result.started).toBeTruthy();expect(result.marker).toBe('applied');expect(result.stage).toBe('washing');expect(result.after).toBe(result.before-17000);expect(result.movements).toBe(1);
});

test('insufficient stock cancels the whole multi-product event and a restock retry applies exactly once',async({page})=>{
  await owner(page);
  const result=await page.evaluate(()=>{
    const e=window.lndInventoryEngineV2.engine(),m=e.snapshot(),det=m.products.find(x=>x.id==='det-default'),fab=m.products.find(x=>x.id==='fab-default');if(!fab)return{skip:'default fabcon absent'};
    const detBefore=e.totalTicks(det.id);
    // Set up a synthetic deficit through an audited count adjustment, then retry the same operation ID.
    const detDef=e.snapshot().packageDefinitions.filter(x=>x.productId===det.id),fabDef=e.snapshot().packageDefinitions.filter(x=>x.productId===fab.id);
    e.adjust({operationId:'shortage-fixture-det',actor:'Owner',reason:'Synthetic test fixture'},det.id,{looseQuantity:50,packageCounts:Object.fromEntries(detDef.map(d=>[d.id,0]))});
    e.adjust({operationId:'shortage-fixture-fab',actor:'Owner',reason:'Synthetic test fixture'},fab.id,{looseQuantity:0,packageCounts:Object.fromEntries(fabDef.map(d=>[d.id,0]))});
    const before=e.snapshot();
    const plan=[{productId:det.id,quantity:20},{productId:fab.id,quantity:20}];
    const first=e.consume({operationId:'atomic-shortage-7003',actor:'Attendant'},plan);
    const afterShort=e.snapshot();
    e.replenish({operationId:'restock-shortage-fab',actor:'Owner'},fab.id,{looseQuantity:25});
    const retry=e.consume({operationId:'atomic-shortage-7003',actor:'Attendant'},plan);
    const duplicate=e.consume({operationId:'atomic-shortage-7003',actor:'Attendant'},plan);
    return{first:first.code,unchanged:JSON.stringify(afterShort)===JSON.stringify(before),retry:retry.status,duplicate:duplicate.duplicate,detBefore,detAfter:e.totalTicks(det.id),fabAfter:e.totalTicks(fab.id),moves:e.snapshot().movements.filter(x=>x.operationId==='atomic-shortage-7003').length};
  });
  expect(result.first).toBe('INSUFFICIENT_STOCK');expect(result.unchanged).toBeTruthy();expect(result.retry).toBe('applied');expect(result.duplicate).toBeTruthy();expect(result.moves).toBe(2);expect(result.detAfter).toBe(30000);expect(result.fabAfter).toBe(5000);expect(result.detAfter).toBeLessThan(result.detBefore);
});

test('a legacy mode-less .27 inventory maps to Packaged without deleting its physical package records',async({page})=>{
  await owner(page);
  const result=await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.inventory=structuredClone(s.inventoryLegacyBackup);delete s.inventoryCore;delete s.inventoryMigration;delete s.inventory.mode;localStorage.setItem(k,JSON.stringify(s));return true;},key);
  expect(result).toBeTruthy();await page.reload();await owner(page);
  const s=await data(page);expect(s.inventoryCore.mode).toBe('packaged');expect(s.inventoryMigration.sourceMode).toBe('advanced');
  expect(s.inventoryCore.products.find(p=>p.id==='det-default')).toBeTruthy();
  expect(s.inventoryCore.packageDefinitions.some(p=>p.id==='ariel-36l')).toBeTruthy();
});

test('new stock item opening balance is immediately listed and duplicate normalized product names do not create duplicate records',async({page})=>{
  await owner(page);await page.locator('#nav [data-screen="inventory"]').click();await page.locator('[data-ir-add]').click();
  await page.locator('#irNewName').fill('Synthetic opening stock');await page.locator('#irNewCategory').selectOption('custom');await page.locator('#irCustomCategory').fill('Custom Supplies');
  await page.locator('#irNewUnit').selectOption('mL');await page.locator('#irOpeningStock').fill('3850');await page.locator('#irCreate').click();
  await expect(page.locator('#inventoryRedesignRoot')).toContainText('Synthetic opening stock');
  let s=await data(page),p=s.inventoryCore.products.find(x=>x.name==='Synthetic opening stock');expect(s.inventoryCore.balances[p.id].looseTicks).toBe(3850000);
  expect(s.inventoryCore.movements.filter(m=>m.productId===p.id&&m.kind==='opening_balance')).toHaveLength(1);
  await page.locator('[data-ir-add]').click();await page.locator('#irNewName').fill('synthetic  opening   stock');await page.locator('#irNewCategory').selectOption('custom');await page.locator('#irCustomCategory').fill('Custom Supplies');await page.locator('#irNewUnit').selectOption('mL');await page.locator('#irCreate').click();
  await expect(page.locator('#toast')).toContainText('already uses this product name');
  s=await data(page);expect(s.inventoryCore.products.filter(x=>x.name.toLocaleLowerCase().includes('synthetic opening stock'))).toHaveLength(1);
});

test('Packaged mode adds optional package sizes without altering existing stock and receives integer packages',async({page})=>{
  await owner(page);await page.locator('#nav [data-screen="servicesAdmin"]').click();await page.locator('[data-settings-tab="inventory"]').click();await page.locator('#inventoryModeSelect').selectOption('packaged');
  const id='det-default',before=await page.evaluate(pid=>window.lndInventoryEngineV2.engine().totalTicks(pid),id);
  await page.locator('#nav [data-screen="inventory"]').click();await page.locator(`[data-ir-actions="${id}"]`).click();await page.locator('#irContextMenu [data-ir-submenu="manage"]').click();await page.locator('#irContextMenu [data-ir-menu="manage-packages"]').click();
  await page.locator('#irPackageLabel').fill('Synthetic 500 mL bottle');await page.locator('#irPackageSize').fill('500');await page.locator('#irPackageSave').click();
  const afterDefine=await page.evaluate(pid=>({total:window.lndInventoryEngineV2.engine().totalTicks(pid),defs:window.lndInventoryEngineV2.model().packageDefinitions.filter(d=>d.productId===pid)}),id);
  expect(afterDefine.total).toBe(before);expect(afterDefine.defs.some(d=>d.label==='Synthetic 500 mL bottle')).toBeTruthy();
  await page.locator(`[data-ir-actions="${id}"]`).click();await page.locator('#irContextMenu [data-ir-menu="add-stock"]').click();await page.locator('[data-package-count]').last().fill('2');await page.locator('#irSubmit').click();
  expect(await page.evaluate(pid=>window.lndInventoryEngineV2.engine().totalTicks(pid),id)).toBe(before+1000000);
});

test('attendant cannot access detailed inventory history or stock-management controls',async({page})=>{
  await page.goto('/');await page.waitForFunction(k=>!!localStorage.getItem(k),key);
  await page.locator('#authUserList [data-auth-user="staff"]').click();await page.locator('#authPin').fill('123456');await page.locator('#authSignIn').click();await expect(page.locator('#authOverlay')).toBeHidden();
  await page.locator('#nav [data-screen="inventory"]').click();
  await expect(page.locator('[data-ir-add]')).toHaveCount(0);await expect(page.locator('[data-ir-page="history"]')).toHaveCount(0);await expect(page.locator('[data-ir-actions]')).toHaveCount(0);
});
