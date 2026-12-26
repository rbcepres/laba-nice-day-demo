import { readFile } from 'node:fs/promises';
import { test, expect } from './chrome-cdp-fixtures.mjs';

test('minimal managed-browser application smoke loads the isolated synthetic LND app',async({page})=>{
  await expect(page.locator('#authOverlay')).toBeVisible();
  await expect(page.locator('header.top')).toBeVisible();
  const result=await page.evaluate(()=>({candidate:window.LND_RELEASE_CONFIG?.candidateId,seed:!!localStorage.getItem('lndPublicDemo'),serviceWorker:!!navigator.serviceWorker}));
  expect(result.candidate).toBe('v16.5.13-auth-deferred.2');
  expect(result.seed).toBeTruthy();
  expect(result.serviceWorker).toBeTruthy();
});

async function ownerSession(page){
  const config=await page.evaluate(()=>window.LND_RELEASE_CONFIG||null);
  if(config?.authenticationEnabled===false){
    await page.evaluate(()=>{const owner=state.users.find(user=>user.role==='owner');state.session={userId:owner.id,shiftUserId:owner.id,shiftStart:Date.now(),locked:false};save();});
    await page.reload();
    await expect(page.locator('#authOverlay')).toBeHidden();
    return;
  }
  if(!config){
    await page.locator('#authUserList button').filter({hasText:'Owner'}).first().click();
    await page.locator('#authPin').fill('567890');
    await page.locator('#authSignIn').click();
    await expect(page.locator('#authOverlay')).toBeHidden();
    return;
  }
  await page.evaluate(async()=>{
    const owner=state.users.find(user=>user.role==='owner');
    owner.credential=await window.lndLocalAuthCrypto.makeVerifier('7654321');
    owner.pinSetupRequired=false;owner.mustChangePin=false;owner.authFailures=0;owner.authLockedUntil=0;
    state.authDefaultsVersion=6;state.authBootstrapRequired=false;
    state.session={userId:owner.id,shiftUserId:owner.id,shiftStart:Date.now(),locked:false};save();
  });
  await page.reload();
  await expect(page.locator('#authOverlay')).toBeHidden();
}

test('approved Regular and Full pricing tiers, per-load extras, and consumption snapshots are exact',async({page})=>{
  await ownerSession(page);
  const result=await page.evaluate(()=>{
    const engine=window.lndInventoryEngineV2.engine(),snapshot=engine.snapshot();
    const detergent=snapshot.products.find(item=>item.id===state.inventory.defaults.detergent),fabcon=snapshot.products.find(item=>item.id===state.inventory.defaults.fabcon);
    if(!detergent||!fabcon)throw new Error('Default consumable products are missing');
    for(const [p,usage,serving,surcharge] of [[detergent,70,40,0],[fabcon,80,20,30]]){
      const result=engine.updateProduct({operationId:'cp-config-'+p.id,actor:'Owner',reason:'Synthetic consumable pricing fixture'},p.id,{consumption:{...p.consumption,usagePerLoad:usage,extraServingQuantity:serving,automaticDeduction:true},pricing:{surchargePerLoad:surcharge}});
      if(!result.ok)throw new Error('Could not configure synthetic product: '+result.code);
    }
    state.inventory.automaticDeduction=true;
    cart={full:1};cartOptions={full:[{detergent:detergent.id,fabcon:fabcon.id,detergentPaidServings:2,detergentComplimentaryMl:25,fabconPaidServings:0,fabconComplimentaryMl:0}]};
    const price=window.cartSubtotal(),load=window.loadsFromCart('cp-price-fixture')[0],plan=window.buildInventoryPlan(load),charges=window.consumableOrderChargeLines();
    load.consumptionOverride={detergentMl:0};const zeroOverride={qty:window.requiredMl(load,'detergent'),price:window.cartSubtotal(),charges:window.consumableOrderChargeLines()};
    load.consumptionOverride={detergentMl:105};const arbitraryOverride={qty:window.requiredMl(load,'detergent'),price:window.cartSubtotal(),charges:window.consumableOrderChargeLines()};
    const fullLoad={price,actual:load.consumablePricing.supplies.map(item=>({kind:item.kind,source:item.source,actual:item.actualQuantity,paid:item.paidExtraCharge,premium:item.premiumSurchargePerLoad})),plan,charges,zeroOverride,arbitraryOverride};
    cart={regular:1};cartOptions={regular:[{detergent:'customer',fabcon:'customer'}]};const bothNotShop=window.cartSubtotal();
    cart={regular:1};cartOptions={regular:[{detergent:detergent.id,fabcon:'customer'}]};const oneShop=window.cartSubtotal(),oneShopCharges=window.consumableOrderChargeLines();
    cart={regular:1};cartOptions={regular:[{detergent:detergent.id,fabcon:'customer',detergentPaidServings:2}]};const oneShopWithExtras=window.cartSubtotal(),oneShopWithExtrasCharges=window.consumableOrderChargeLines();
    cart={regular:1};cartOptions={regular:[{detergent:'customer',fabcon:fabcon.id}]};const onePremiumPackage=window.cartSubtotal(),onePremiumPackageCharges=window.consumableOrderChargeLines();
    const standardFabcon=engine.updateProduct({operationId:'cp-standard-fab-config',actor:'Owner',reason:'Synthetic standard fabcon pricing fixture'},fabcon.id,{pricing:{surchargePerLoad:0}});if(!standardFabcon.ok)throw new Error(standardFabcon.code);
    cart={regular:1};cartOptions={regular:[{detergent:detergent.id,fabcon:fabcon.id}]};const bothShop=window.cartSubtotal(),bothShopService=cart.full?'full':'regular';
    cart={regular:1};cartOptions={regular:[{detergent:detergent.id,fabcon:fabcon.id}]};
    const mixedAdd=engine.addProduct({operationId:'cp-premium-det-add',actor:'Owner',reason:'Synthetic premium pricing fixture'},{id:'cp-premium-det',name:'Synthetic Premium Detergent',category:'Detergent',baseUnit:'mL',openingStock:1000,openingStockTicks:1000000,approachingLowTicks:0,lowStockTicks:0,consumption:{usagePerLoad:70,extraServingQuantity:20,automaticDeduction:true},pricing:{surchargePerLoad:30}});if(!mixedAdd.ok)throw new Error(mixedAdd.code);
    const premiumFabAdd=engine.addProduct({operationId:'cp-premium-fab-add',actor:'Owner',reason:'Synthetic premium pricing fixture'},{id:'cp-premium-fab',name:'Synthetic Premium Fabcon',category:'Fabcon',baseUnit:'mL',openingStock:1000,openingStockTicks:1000000,approachingLowTicks:0,lowStockTicks:0,consumption:{usagePerLoad:80,extraServingQuantity:20,automaticDeduction:true},pricing:{surchargePerLoad:30}});if(!premiumFabAdd.ok)throw new Error(premiumFabAdd.code);
    cart={regular:1};cartOptions={regular:[{detergent:'cp-premium-det',fabcon:fabcon.id}]};const mixedPremium=window.cartSubtotal();
    cart={regular:1};cartOptions={regular:[{detergent:'cp-premium-det',fabcon:'cp-premium-fab'}]};const bothPremium=window.cartSubtotal();
    cart={full:1};cartOptions={full:[{detergent:'customer',fabcon:fabcon.id}]};const invalidFull=window.validateConsumableOrder();
    cart={regular:1};cartOptions={regular:[{detergent:'customer',fabcon:'customer',detergentPaidServings:4,fabconComplimentaryMl:80}]};const noShopNoExtraPrice=window.cartSubtotal(),noShopNoExtra=window.loadsFromCart('cp-no-shop')[0],noShopNoExtraCharges=window.consumableOrderChargeLines();
    cart={full:2};cartOptions={full:[{detergent:detergent.id,fabcon:fabcon.id},{detergent:detergent.id,fabcon:fabcon.id}]};
    const twoLoadsPrice=window.cartSubtotal(),twoLoads=window.loadsFromCart('cp-multi').map(item=>item.consumablePricing.supplies.map(s=>s.actualQuantity));
    return {fullLoad,bothNotShop,oneShop,oneShopCharges,oneShopWithExtras,oneShopWithExtrasCharges,onePremiumPackage,onePremiumPackageCharges,bothShop,bothShopService,mixedPremium,bothPremium,invalidFull,noShopNoExtra:{price:noShopNoExtraPrice,lines:noShopNoExtra.consumablePricing.supplies.map(line=>({source:line.source,actual:line.actualQuantity,paid:line.paidServingCount,complimentary:line.complimentaryExtraQuantity})),charges:noShopNoExtraCharges,detPlan:window.buildInventoryPlan(noShopNoExtra).filter(x=>x.productId===detergent.id)},twoLoadsPrice,twoLoads};
  });
  expect(result.fullLoad.price).toBe(270);
  expect(result.fullLoad.actual).toEqual([{kind:'detergent',source:'shop',actual:175,paid:30,premium:0},{kind:'fabcon',source:'shop',actual:80,paid:0,premium:30}]);
  expect(result.fullLoad.plan).toEqual([{productId:expect.any(String),qty:175,unit:'mL',containerId:null},{productId:expect.any(String),qty:80,unit:'mL',containerId:null}]);
  const chargeComponents=charges=>charges.map(charge=>[charge.component,charge.amount]).sort(([a],[b])=>a.localeCompare(b));
  expect(result.fullLoad.charges).toHaveLength(2);
  expect(chargeComponents(result.fullLoad.charges)).toEqual([['paid_extra',30],['premium_surcharge',30]]);
  expect(result.fullLoad.zeroOverride).toMatchObject({qty:0,price:270});
  expect(result.fullLoad.zeroOverride.charges).toHaveLength(2);
  expect(chargeComponents(result.fullLoad.zeroOverride.charges)).toEqual([['paid_extra',30],['premium_surcharge',30]]);
  expect(result.fullLoad.arbitraryOverride).toMatchObject({qty:105,price:270});
  expect(result.fullLoad.arbitraryOverride.charges).toHaveLength(2);
  expect(chargeComponents(result.fullLoad.arbitraryOverride.charges)).toEqual([['paid_extra',30],['premium_surcharge',30]]);
  expect(result.bothNotShop).toBe(190);
  expect(result.oneShop).toBe(205);
  expect(result.oneShopCharges).toHaveLength(1);
  expect(chargeComponents(result.oneShopCharges)).toEqual([['initial_consumable',15]]);
  expect(result.oneShopWithExtras).toBe(235);
  expect(result.oneShopWithExtrasCharges).toHaveLength(2);
  expect(chargeComponents(result.oneShopWithExtrasCharges)).toEqual([['initial_consumable',15],['paid_extra',30]]);
  expect(result.onePremiumPackage).toBe(235);
  expect(result.onePremiumPackageCharges).toHaveLength(2);
  expect(chargeComponents(result.onePremiumPackageCharges)).toEqual([['initial_consumable',15],['premium_surcharge',30]]);
  expect(result.bothShop).toBe(210);
  expect(result.bothShopService).toBe('full');
  expect(result.mixedPremium).toBe(240);
  expect(result.bothPremium).toBe(270);
  expect(result.invalidFull).toMatch(/requires shop-provided detergent and fabcon/);
  expect(result.noShopNoExtra).toMatchObject({price:190,lines:[{source:'customer',actual:70,paid:0,complimentary:0},{source:'customer',actual:80,paid:0,complimentary:0}],charges:[],detPlan:[]});
  expect(result.twoLoadsPrice).toBe(420);
  expect(result.twoLoads).toEqual([[70,80],[70,80]]);
});

test('New Order per-load editor saves a customer-provided fabcon choice and prices the remaining shop detergent correctly',async({page},testInfo)=>{
  await page.setViewportSize({width:1097,height:634});
  await ownerSession(page);
  await page.evaluate(()=>{const e=window.lndInventoryEngineV2.engine(),p=e.snapshot().products.find(item=>item.id===state.inventory.defaults.fabcon);const r=e.updateProduct({operationId:'cp-ui-premium-config',actor:'Owner',reason:'Synthetic UI test'},p.id,{pricing:{surchargePerLoad:30},consumption:{...p.consumption,usagePerLoad:80,extraServingQuantity:20,automaticDeduction:true}});if(!r.ok)throw new Error(r.code);});
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services .svc-regular').click();
  await page.locator('#orderSupplyDetails > summary').click();
  await page.locator('#modifyOrderSupplies').click();
  const dialog=page.locator('#genericModal');
  await expect(dialog).toHaveClass(/show/);
  await expect(dialog.locator('.cp-load')).toHaveCount(1);
  await page.screenshot({path:testInfo.outputPath('per-load-consumable-editor.png'),fullPage:false});
  const det=dialog.locator('[data-cp-source="detergent"]');
  await expect(det.locator('option[value="none"]')).toHaveText('No consumable');
  await det.selectOption(await page.evaluate(()=>state.inventory.defaults.detergent));
  await dialog.locator('[data-cp-paid="detergent"]').fill('2');
  await dialog.locator('[data-cp-complimentary="detergent"]').fill('25');
  await dialog.locator('[data-cp-source="fabcon"]').selectOption('customer');
  await expect(dialog.locator('[data-cp-paid="fabcon"]')).toBeDisabled();
  await expect(dialog.locator('[data-cp-preview="detergent"]')).toContainText('175 mL');
  await dialog.locator('#cpSave').click();
  await expect(dialog).not.toHaveClass(/show/);
  await expect(page.locator('#total')).toContainText('235');
  const saved=await page.evaluate(()=>({options:cartOptions.regular[0],price:window.cartSubtotal(),charges:window.consumableOrderChargeLines(),plan:window.buildInventoryPlan(window.loadsFromCart('cp-editor-saved')[0])}));
  expect(saved.options.detergentPaidServings).toBe(2);
  expect(saved.options.detergentComplimentaryMl).toBe(25);
  expect(saved.options.fabcon).toBe('customer');
  // One shop-provided standard supply is PHP 205. Two paid extras add PHP 30.
  expect(saved.price).toBe(235);
  expect(saved.charges).toHaveLength(2);
  expect(saved.charges.map(charge=>[charge.component,charge.amount]).sort(([a],[b])=>a.localeCompare(b))).toEqual([['initial_consumable',15],['paid_extra',30]]);
  expect(saved.plan).toEqual([{productId:expect.any(String),qty:175,unit:'mL',containerId:null}]);
});

test('Full Service editor displays configured default IDs and keeps selected products, premiums, snapshots, and stock plans aligned',async({page})=>{
  await ownerSession(page);
  const fixture=await page.evaluate(()=>{
    const engine=window.lndInventoryEngineV2.engine(),defaults=state.inventory.defaults;
    const detergent=engine.snapshot().products.find(item=>item.id===defaults.detergent),fabcon=engine.snapshot().products.find(item=>item.id===defaults.fabcon);
    const update=(id,patch,op)=>{const result=engine.updateProduct({operationId:op,actor:'Owner',reason:'Synthetic Full Service default and premium fixture'},id,patch);if(!result.ok)throw new Error(result.code)};
    update(detergent.id,{name:'Wings',category:'detergent',consumption:{...detergent.consumption,usagePerLoad:70,extraServingQuantity:40,automaticDeduction:true},pricing:{surchargePerLoad:0}},'cp-fs-wings');
    update(fabcon.id,{name:'Champion Pink',category:'fabcon',consumption:{...fabcon.consumption,usagePerLoad:80,extraServingQuantity:20,automaticDeduction:true},pricing:{surchargePerLoad:0}},'cp-fs-champion');
    const add=(id,name,category)=>{const result=engine.addProduct({operationId:'cp-add-'+id,actor:'Owner',reason:'Synthetic Full Service premium fixture'},{id,name,category:category==='detergent'?'Detergent':'Fabcon',baseUnit:'mL',openingStock:1000,openingStockTicks:1000000,approachingLowTicks:0,lowStockTicks:0,consumption:{usagePerLoad:category==='detergent'?70:80,extraServingQuantity:category==='detergent'?40:20,automaticDeduction:true},pricing:{surchargePerLoad:30}});if(!result.ok)throw new Error(result.code)};
    add('cp-fs-ariel','Ariel','detergent');add('cp-fs-downy','Downy','fabcon');
    state.inventory.defaults={...state.inventory.defaults,detergent:detergent.id,fabcon:fabcon.id};
    state.inventory.automaticDeduction=true;
    return {detergentId:detergent.id,fabconId:fabcon.id,initialDet:engine.total(detergent.id),initialFab:engine.total(fabcon.id)};
  });
  const combinations=[
    {det:fixture.detergentId,fab:fixture.fabconId,names:['Wings','Champion Pink'],price:210,premiums:0},
    {det:'cp-fs-ariel',fab:fixture.fabconId,names:['Ariel','Champion Pink'],price:240,premiums:30},
    {det:fixture.detergentId,fab:'cp-fs-downy',names:['Wings','Downy'],price:240,premiums:30},
    {det:'cp-fs-ariel',fab:'cp-fs-downy',names:['Ariel','Downy'],price:270,premiums:60}
  ];
  const observed=[];
  for(const [index,combo] of combinations.entries()){
    await page.evaluate(()=>{cart={full:1};cartOptions={full:[{detergent:'shop',fabcon:'shop'}]};window.renderCart();});
    const beforeOpen=await page.evaluate(()=>({ids:[cartOptions.full[0].detergent,cartOptions.full[0].fabcon],price:window.cartSubtotal()}));
    await page.evaluate(()=>{window.manageServiceLoadSupplies('full');});
    const dialog=page.locator('#genericModal');await expect(dialog).toHaveClass(/show/);
    const det=dialog.locator('[data-cp-source="detergent"]').first(),fab=dialog.locator('[data-cp-source="fabcon"]').first();
    const displayName=(name,id,defaultId)=>name+(id===defaultId?' · Default':'');
    await expect(det.locator('option:checked')).toHaveText('Wings · Default');
    await expect(fab.locator('option:checked')).toHaveText('Champion Pink · Default');
    await det.selectOption(combo.det);await fab.selectOption(combo.fab);
    await expect(dialog.locator('[data-cp-source="detergent"] option:checked').first()).toHaveText(displayName(combo.names[0],combo.det,fixture.detergentId));
    await expect(dialog.locator('[data-cp-source="fabcon"] option:checked').first()).toHaveText(displayName(combo.names[1],combo.fab,fixture.fabconId));
    await dialog.locator('#cpSave').click();await expect(dialog).not.toHaveClass(/show/);
    const persisted=await page.evaluate(()=>{
      const load=window.loadsFromCart('cp-full-ui')[0],snapshot=load.consumablePricing,plan=window.buildInventoryPlan(load);
      return {options:structuredClone(cartOptions.full[0]),price:window.cartSubtotal(),serviceId:load.serviceId,summary:snapshot.supplies.map(line=>({productId:line.productId,name:line.productName,source:line.source,usage:line.actualQuantity,premium:line.premiumSurchargePerLoad})),plan};
    });
    observed.push({beforeOpen,options:persisted.options,price:persisted.price,serviceId:persisted.serviceId,summary:persisted.summary,plan:persisted.plan,names:combo.names,premiums:combo.premiums});
  }
  expect(observed.map(item=>item.beforeOpen)).toEqual(combinations.map(()=>({ids:['shop','shop'],price:210})));
  for(const [index,item] of observed.entries()){
    const combo=combinations[index];
    expect(item.options).toMatchObject({detergent:combo.det,fabcon:combo.fab});
    expect(item.price).toBe(combo.price);
    expect(item.serviceId).toBe('full');
    expect(item.summary.map(line=>line.name)).toEqual(combo.names);
    expect(item.summary.map(line=>line.productId)).toEqual([combo.det,combo.fab]);
    expect(item.summary.map(line=>line.usage)).toEqual([70,80]);
    expect(item.summary.reduce((sum,line)=>sum+line.premium,0)).toBe(combo.premiums);
    expect(item.plan.map(line=>line.productId)).toEqual([combo.det,combo.fab]);
    expect(item.plan.map(line=>line.qty)).toEqual([70,80]);
  }
  await page.evaluate(()=>{cart={full:1};cartOptions={full:[{detergent:'cp-fs-ariel',fabcon:'cp-fs-downy'}]};window.renderCart();});
  await expect(page.locator('#total')).toContainText('270');
  await page.evaluate(()=>{window.manageServiceLoadSupplies('full');});
  const revertDialog=page.locator('#genericModal');
  await revertDialog.locator('[data-cp-source="detergent"]').first().selectOption(fixture.detergentId);
  await revertDialog.locator('[data-cp-source="fabcon"]').first().selectOption(fixture.fabconId);
  await revertDialog.locator('#cpSave').click();
  await expect(page.locator('#total')).toContainText('210');
  const reverted=await page.evaluate(()=>({options:cartOptions.full[0],lines:window.loadsFromCart('cp-full-revert')[0].consumablePricing.supplies.map(line=>({productId:line.productId,premium:line.premiumSurchargePerLoad})),charges:window.consumableOrderChargeLines()}));
  expect(reverted.options).toMatchObject({detergent:fixture.detergentId,fabcon:fixture.fabconId});
  expect(reverted.lines.map(line=>line.premium)).toEqual([0,0]);
  expect(reverted.charges).toEqual([]);
  const final=await page.evaluate(async({detId,fabId})=>{
    cart={full:1};cartOptions={full:[{detergent:detId,fabcon:fabId}]};window.renderCart();
    const load=window.loadsFromCart('cp-default-full-confirm')[0];
    load.id='cp-default-full-confirm-load';load.inventoryTrigger='confirm_order';load.inventoryAutomaticAtOrder=true;load.inventoryPlan=window.buildInventoryPlan(load);
    const transaction={id:'cp-default-full-confirm',total:window.cartSubtotal(),loads:[load],items:[['Full Service',1,window.cartSubtotal()]],charges:window.consumableOrderChargeLines(),payments:[]};
    state.transactions.push(transaction);save();
    window.manageServiceLoadSupplies('full');
    const defaults={det:document.querySelector('[data-cp-source="detergent"] option:checked')?.textContent,fab:document.querySelector('[data-cp-source="fabcon"] option:checked')?.textContent};
    document.querySelector('#cpCancel').click();
    return {transaction:state.transactions.at(-1),defaults};
  },{detId:fixture.detergentId,fabId:fixture.fabconId});
  expect(final.transaction.total).toBe(210);
  expect(final.transaction.loads[0].consumablePricing.supplies.map(line=>line.productId)).toEqual([fixture.detergentId,fixture.fabconId]);
  expect(final.transaction.loads[0].consumablePricing.supplies.map(line=>line.productName)).toEqual(['Wings','Champion Pink']);
  expect(final.defaults).toEqual({det:'Wings · Default',fab:'Champion Pink · Default'});
});

test('Regular Wash/Dry/Fold options automatically become Full Service when both shop supplies are selected',async({page},testInfo)=>{
  await ownerSession(page);
  const result=await page.evaluate(()=>{
    cart={regular:1};cartOptions={};window.renderCart();
    const standard=window.cartSubtotal(),options=cartOptions.regular[0];
    options.detergent=state.inventory.defaults.detergent;
    const oneShop=window.cartSubtotal();
    options.fabcon=state.inventory.defaults.fabcon;
    const bothShop=window.cartSubtotal();
    const load=window.loadsFromCart('cp-regular')[0];
    const effectiveOptions=(cartOptions.full?.[0]||cartOptions.regular?.[0]);
    return {standard,oneShop,bothShop,cart:structuredClone(cart),defaults:{det:effectiveOptions?.detergent,fab:effectiveOptions?.fabcon},snapshot:load.consumablePricing};
  });
  await page.screenshot({path:testInfo.outputPath('regular-service-supply-tier.png'),fullPage:false});
  expect(result.standard).toBe(190);
  expect(result.oneShop).toBe(205);
  expect(result.bothShop).toBe(210);
  expect(result.snapshot.supplies.map(line=>line.source)).toEqual(['shop','shop']);
  expect(result.snapshot).toMatchObject({serviceId:'full',automaticFullService:true,autoSavings:10});
  expect(result.cart).toEqual({full:1});
});

test('automatic Full Service conversion reverses and reapplies per load while retaining selected extras',async({page})=>{
  await ownerSession(page);
  const result=await page.evaluate(()=>{
    const det=state.inventory.defaults.detergent,fab=state.inventory.defaults.fabcon;
    cart={regular:2};cartOptions={regular:[{detergent:det,fabcon:fab,detergentPaidServings:2,detergentComplimentaryMl:25},{detergent:'customer',fabcon:'customer'}]};window.renderCart();
    const converted={cart:structuredClone(cart),options:structuredClone(cartOptions.full),total:window.cartSubtotal(),note:document.querySelector('.cp-auto-full-note')?.textContent||''};
    cartOptions.full[0].fabcon='customer';window.renderCart();
    const reversed={cart:structuredClone(cart),options:structuredClone(cartOptions.regular),total:window.cartSubtotal()};
    cartOptions.regular[0].fabcon=fab;window.renderCart();
    const reapplied={cart:structuredClone(cart),options:structuredClone(cartOptions.full),total:window.cartSubtotal(),loads:window.loadsFromCart('cp-convert').map(load=>({serviceId:load.serviceId,consumablePricing:load.consumablePricing}))};
    return {converted,reversed,reapplied};
  });
  expect(result.converted.cart).toEqual({regular:1,full:1});
  expect(result.converted.total).toBe(430);
  expect(result.converted.note).toContain('₱10.00 less');
  expect(result.converted.options[0]).toMatchObject({detergentPaidServings:2,detergentComplimentaryMl:25,__autoFullFromRegular:true});
  expect(result.reversed.cart).toEqual({regular:2});
  expect(result.reversed.total).toBe(425);
  expect(result.reapplied.cart).toEqual({regular:1,full:1});
  expect(result.reapplied.total).toBe(430);
  expect(result.reapplied.loads.map(load=>load.serviceId).sort()).toEqual(['full','regular']);
  expect(result.reapplied.loads.find(load=>load.serviceId==='full').consumablePricing.supplies[0]).toMatchObject({actualQuantity:175,paidServingCount:2,complimentaryExtraQuantity:25});
});

test('conversion uses stable service IDs, handles selection order, and fails closed on invalid Full Service configuration',async({page})=>{
  await ownerSession(page);
  const result=await page.evaluate(()=>{
    const full=state.catalog.find(item=>item.id==='full'),det=state.inventory.defaults.detergent,fab=state.inventory.defaults.fabcon;
    full.name='Owner-renamed Full Service';
    cart={regular:1};cartOptions={regular:[{detergent:'customer',fabcon:fab}]};
    const fabFirst=window.cartSubtotal();cartOptions.regular[0].detergent=det;
    const converted=window.cartSubtotal(),effective=structuredClone(cart),name=state.catalog.find(item=>item.id==='full').name;
    full.active=false;cart={regular:1};cartOptions={regular:[{detergent:det,fabcon:fab}]};
    const disabled={price:window.cartSubtotal(),error:window.validateConsumableOrder()};
    full.active=true;full.workflow=['wash','dry'];
    const invalidMapping=window.validateConsumableOrder();
    return {fabFirst,converted,effective,name,disabled,invalidMapping};
  });
  expect(result.fabFirst).toBe(205);
  expect(result.converted).toBe(210);
  expect(result.effective).toEqual({full:1});
  expect(result.name).toBe('Owner-renamed Full Service');
  expect(result.disabled.price).toBe(220);
  expect(result.disabled.error).toMatch(/Full Service is unavailable or does not map/);
  expect(result.invalidMapping).toMatch(/Full Service is unavailable or does not map/);
});

test('existing legacy-category detergent editor exposes configuration without changing inventory identity or history',async({page})=>{
  await ownerSession(page);
  const identity=await page.evaluate(()=>{
    const engine=window.lndInventoryEngineV2.engine(),id=state.inventory.defaults.detergent,p=engine.snapshot().products.find(item=>item.id===id);
    const configured=engine.updateProduct({operationId:'cp-legacy-editor-fixture',actor:'Owner',reason:'Synthetic persisted legacy product'},id,{category:'detergent',consumption:{...p.consumption,usagePerLoad:0,extraServingQuantity:0,automaticDeduction:true},pricing:{surchargePerLoad:0}});if(!configured.ok)throw new Error(configured.code);
    state.transactions.push({id:'cp-legacy-reference',items:[],loads:[{id:'cp-legacy-load',consumables:{detergent:id}}],charges:[],payments:[]});save();
    const current=engine.snapshot();return {id,total:engine.totalTicks(id),packages:current.packageDefinitions.filter(item=>item.productId===id),movements:current.movements.filter(item=>item.productId===id),refs:state.transactions.at(-1).loads[0].consumables.detergent};
  });
  await page.locator('#nav [data-screen="inventory"]').click();
  await page.locator(`[data-ir-actions="${identity.id}"]`).click();
  await page.locator('[data-ir-submenu="manage"]').click();
  await page.locator('[data-ir-menu="edit-product"]').click();
  const dialog=page.locator('#genericModal');
  await expect(dialog.locator('#irEditUsage')).toBeVisible();
  await expect(dialog.locator('#irEditExtraServing')).toBeVisible();
  await expect(dialog.locator('#irEditSurcharge')).toBeVisible();
  await expect(dialog.locator('#irEditUsage')).toHaveValue('0');
  await expect(dialog.locator('#irEditExtraServing')).toHaveValue('0');
  await expect(dialog.locator('#irEditSurcharge')).toHaveValue('0');
  await dialog.locator('#irSubmit').click();
  const after=await page.evaluate(id=>{const e=window.lndInventoryEngineV2.engine(),p=e.snapshot().products.find(item=>item.id===id);return{id:p.id,category:p.category,usage:p.consumption.usagePerLoad,extra:p.consumption.extraServingQuantity,surcharge:p.pricing.surchargePerLoad,total:e.totalTicks(id),packages:e.snapshot().packageDefinitions.filter(item=>item.productId===id),movements:e.snapshot().movements.filter(item=>item.productId===id),ref:state.transactions.at(-1).loads[0].consumables.detergent};},identity.id);
  expect(after).toMatchObject({id:identity.id,category:'detergent',usage:0,extra:0,surcharge:0,total:identity.total,ref:identity.refs});
  expect(after.packages).toEqual(identity.packages);
  expect(after.movements).toEqual(identity.movements);
});

test('inventory product list accepts repeated vertical touch gestures in By Product and By Packaging views',async({page})=>{
  await page.setViewportSize({width:1097,height:634});
  await ownerSession(page);
  await page.evaluate(()=>{
    const engine=window.lndInventoryEngineV2.engine();
    if(!engine.setMode({operationId:'cp-scroll-packaged',actor:'Owner',reason:'Synthetic touch-scroll fixture'},'packaged').ok)throw new Error('Could not enable packaged inventory');
    for(let index=0;index<24;index++){
      const id=`cp-scroll-product-${index}`;
      const added=engine.addProduct({operationId:`${id}:create`,actor:'Owner',reason:'Synthetic touch-scroll fixture'},{id,name:`Scroll Product ${String(index).padStart(2,'0')}`,category:index%2?'Fabcon':'Detergent',baseUnit:'mL',openingStock:0,openingStockTicks:0,lowStockTicks:0,approachingLowTicks:0,consumption:{usagePerLoad:0,extraServingQuantity:40,automaticDeduction:false}});
      if(!added.ok)throw new Error(`Product fixture failed: ${added.code}`);
      const defined=engine.definePackage({operationId:`${id}:package`,actor:'Owner',reason:'Synthetic touch-scroll fixture'},id,{id:`${id}:500`,label:'500 mL pouch',size:500});
      if(!defined.ok)throw new Error(`Package fixture failed: ${defined.code}`);
    }
    state.inventoryPage='stock';state.inventoryStatusFilter='all';
    window.setInventoryView?.('by-product');window.renderInventory?.();save();
  });
  await page.locator('#nav [data-screen="inventory"]').click();
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  const swipeList=async()=>{
    const list=page.locator('#inventoryRedesignRoot .ir-list-scroll');
    await expect(list).toBeVisible();
    await list.evaluate(element=>{element.scrollTop=0;});
    const before=await list.evaluate(element=>({top:element.scrollTop,height:element.scrollHeight,client:element.clientHeight,rect:(()=>{const r=element.getBoundingClientRect();return{x:r.left,y:r.top,width:r.width,height:r.height}})(),touch:getComputedStyle(element).touchAction,overflow:getComputedStyle(element).overflowY}));
    expect(before.height).toBeGreaterThan(before.client);
    expect(before.touch).toContain('pan-y');
    expect(before.overflow).toBe('auto');
    const x=Math.round(before.rect.x+Math.min(before.rect.width/2,240)),startY=Math.round(before.rect.y+before.rect.height*0.72);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:startY,id:1}]});
    for(const delta of [35,75,115,155,195])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:startY-delta,id:1}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await expect.poll(()=>list.evaluate(element=>element.scrollTop)).toBeGreaterThan(0);
    return await list.evaluate(element=>element.scrollTop);
  };
  expect(await swipeList()).toBeGreaterThan(0);
  await page.locator('[data-ir-view]').click();
  await page.getByRole('menuitemradio',{name:/By Packaging/}).click();
  expect(await swipeList()).toBeGreaterThan(0);
  // Exercise the same list after modal scroll locking and repeated navigation.
  await page.locator('[data-ir-add]').click();
  await expect(page.locator('#genericModal')).toHaveClass(/show/);
  await page.locator('#irCancel').click();
  await page.locator('#nav [data-screen="dashboard"]').click();
  await page.locator('#nav [data-screen="inventory"]').click();
  expect(await swipeList()).toBeGreaterThan(0);
  await cdp.detach();
});

test('inventory scroll event diagnostics cover row controls, ancestors, and default prevention in both views',async({page},testInfo)=>{
  await page.setViewportSize({width:1097,height:634});
  await ownerSession(page);
  await page.addInitScript(()=>{
    window.__lndScrollDiag={listeners:[],events:[],prevented:[],captures:[]};
    const targetName=target=>target===window?'window':target===document?'document':target?.nodeType===1?`${target.tagName.toLowerCase()}${target.id?`#${target.id}`:''}${typeof target.className==='string'&&target.className.trim()?'.'+target.className.trim().split(/\s+/).join('.'):''}`:String(target);
    const originalAdd=EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener=function(type,listener,options){
      if(/^(touch|pointer|wheel)/.test(String(type)))window.__lndScrollDiag.listeners.push({type:String(type),target:targetName(this),capture:typeof options==='boolean'?options:!!options?.capture,passive:typeof options==='object'?options?.passive:null,registration:String(new Error().stack||'').split('\n').slice(2,5)});
      return originalAdd.call(this,type,listener,options);
    };
    const originalPrevent=Event.prototype.preventDefault;
    Event.prototype.preventDefault=function(){
      if(/^(touch|pointer|wheel)/.test(this.type))window.__lndScrollDiag.prevented.push({type:this.type,target:targetName(this.target),cancelable:this.cancelable,stack:String(new Error().stack||'').split('\n').slice(1,4)});
      return originalPrevent.call(this);
    };
    const originalCapture=Element.prototype.setPointerCapture;
    Element.prototype.setPointerCapture=function(id){window.__lndScrollDiag.captures.push({action:'set',id,target:targetName(this)});return originalCapture.call(this,id);};
    for(const type of ['touchstart','touchmove','touchend','touchcancel','pointerdown','pointermove','pointerup','pointercancel','wheel']){
      document.addEventListener(type,event=>{
        const list=document.querySelector('#inventoryRedesignRoot .ir-list-scroll');
        window.__lndScrollDiag.events.push({type,target:targetName(event.target),path:event.composedPath().slice(0,5).map(targetName),defaultPrevented:event.defaultPrevented,cancelable:event.cancelable,pointerType:event.pointerType||null,touches:event.touches?.length??null,scrollTop:list?.scrollTop??null});
      },{passive:true});
    }
  });
  await page.reload();
  await expect(page.locator('#authOverlay')).toBeHidden();
  await page.evaluate(()=>{
    const engine=window.lndInventoryEngineV2.engine();
    if(!engine.setMode({operationId:'scroll-diag-packaged',actor:'Owner',reason:'Synthetic scroll diagnostics'},'packaged').ok)throw Error('Packaged mode setup failed');
    for(let i=0;i<30;i++){
      const id=`scroll-diag-${i}`;
      if(!engine.addProduct({operationId:`${id}:product`,actor:'Owner',reason:'Synthetic scroll diagnostics'},{id,name:`Diagnostic Product ${i}`,category:i%2?'Fabcon':'Detergent',baseUnit:'mL',openingStock:0,openingStockTicks:0,approachingLowTicks:0,lowStockTicks:0,consumption:{usagePerLoad:0,extraServingQuantity:40,automaticDeduction:false}}).ok)throw Error('Synthetic product creation failed');
      if(!engine.definePackage({operationId:`${id}:package`,actor:'Owner',reason:'Synthetic scroll diagnostics'},id,{id:`${id}:500`,label:'500 mL pouch',size:500}).ok)throw Error('Synthetic package creation failed');
    }
    state.inventoryPage='stock';state.inventoryStatusFilter='all';window.setInventoryView?.('by-product');window.renderInventory?.();save();
  });
  await page.locator('#nav [data-screen="inventory"]').click();
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  const observed=[];
  for(const view of ['by-product','by-packaging']){
    if(await page.locator('[data-ir-view]').count()&&await page.locator('#inventoryRedesignRoot').evaluate((root,current)=>root.classList.contains('ir-view-'+current),view)===false){
      await page.locator('[data-ir-view]').click();
      await page.getByRole('menuitemradio',{name:view==='by-product'?/By Product/:/By Packaging/}).click();
    }
    const targets=view==='by-product'?['.ir-name b','.ir-status','.ir-expand','.ir-overflow']:['.ir-name b','.ir-status','.ir-package-label','.ir-overflow'];
    for(const selector of targets){
      const list=page.locator('#inventoryRedesignRoot .ir-list-scroll');
      await expect(list).toBeVisible();
      // Wait for native touch momentum from the preceding gesture to finish
      // before resetting scrollTop and measuring the next target.
      await page.waitForTimeout(400);
      await list.evaluate(element=>element.scrollTop=0);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const target=page.locator(`#inventoryRedesignRoot .ir-product:first-of-type ${selector}`).first();
      await expect(target).toBeVisible();
      const before=await target.evaluate(element=>{
        const chain=[];for(let node=element;node&&chain.length<10;node=node.parentElement){const s=getComputedStyle(node),r=node.getBoundingClientRect();chain.push({target:`${node.tagName.toLowerCase()}${node.id?'#'+node.id:''}${typeof node.className==='string'&&node.className.trim()?'.'+node.className.trim().split(/\s+/).join('.'):''}`,overflowX:s.overflowX,overflowY:s.overflowY,touchAction:s.touchAction,position:s.position,pointerEvents:s.pointerEvents,rect:{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)},scrollTop:node.scrollTop,scrollHeight:node.scrollHeight,clientHeight:node.clientHeight});}const r=element.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{rect:{x:r.x,y:r.y,width:r.width,height:r.height},hit:hit?`${hit.tagName.toLowerCase()}${hit.id?'#'+hit.id:''}${typeof hit.className==='string'&&hit.className.trim()?'.'+hit.className.trim().split(/\s+/).join('.'):''}`:null,hitIsTarget:!!hit&&(hit===element||element.contains(hit)),chain};
      });
      expect(before.hitIsTarget,`${view} ${selector} must be the actual touch hit target; diagnostic=${JSON.stringify(before)}`).toBeTruthy();
      const x=Math.round(before.rect.x+before.rect.width/2),startY=Math.round(before.rect.y+before.rect.height*0.75);
      if(startY<100||startY>560)throw Error(`Invalid diagnostic swipe point ${selector}: ${startY}`);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:startY,id:1}]});
      for(const delta of [30,60,90,120,150,180])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:startY-delta,id:1}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.waitForTimeout(400);
      const after=await list.evaluate(element=>({scrollTop:element.scrollTop,scrollHeight:element.scrollHeight,clientHeight:element.clientHeight}));
      observed.push({view,selector,before,after});
      if(after.scrollTop<=0)await testInfo.attach(`scroll-${view}-${selector.replace(/[^a-z0-9]+/gi,'-')}.json`,{body:JSON.stringify({observed,events:await page.evaluate(()=>window.__lndScrollDiag)},null,2),contentType:'application/json'});
      expect(after.scrollTop,`${view} gesture from ${selector} should scroll the owned list container`).toBeGreaterThan(0);
    }
  }
  await page.locator('[data-ir-add]').click();
  await expect(page.locator('#genericModal')).toHaveClass(/show/);
  const duringModal=await page.evaluate(()=>({classOpen:document.body.classList.contains('modal-open'),touchAction:getComputedStyle(document.body).touchAction,position:getComputedStyle(document.body).position}));
  expect(duringModal.classOpen).toBeTruthy();
  await page.locator('#irCancel').click();
  await expect(page.locator('#genericModal')).not.toHaveClass(/show/);
  const afterModal=await page.evaluate(()=>({classOpen:document.body.classList.contains('modal-open'),touchAction:getComputedStyle(document.body).touchAction,position:getComputedStyle(document.body).position}));
  expect(afterModal.classOpen).toBeFalsy();
  await page.locator('#irSearch').focus();
  await page.setViewportSize({width:1097,height:450});
  const reducedList=page.locator('#inventoryRedesignRoot .ir-list-scroll');
  await reducedList.evaluate(element=>element.scrollTop=0);
  const reducedTarget=page.locator('#inventoryRedesignRoot .ir-product:first-of-type .ir-name b').first();
  const reducedRect=await reducedTarget.boundingBox();
  const reducedPoint={x:Math.round(reducedRect.x+reducedRect.width/2),y:Math.round(reducedRect.y+reducedRect.height/2)};
  const reducedHit=await page.evaluate(({x,y})=>{const node=document.elementFromPoint(x,y);return node?.matches('.ir-name b')||!!node?.closest('.ir-name b')},{...reducedPoint});
  if(reducedHit){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...reducedPoint,id:1}]});
    for(const delta of [25,55,85,115])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:reducedPoint.x,y:reducedPoint.y-delta,id:1}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await expect.poll(()=>reducedList.evaluate(element=>element.scrollTop)).toBeGreaterThan(0);
  }
  await page.setViewportSize({width:1097,height:634});
  const events=await page.evaluate(()=>window.__lndScrollDiag);
  expect(events.prevented,JSON.stringify(events.prevented)).toEqual([]);
  expect(events.captures).toEqual([]);
  await testInfo.attach('inventory-touch-event-diagnostic.json',{body:JSON.stringify({observed,events,modal:{duringModal,afterModal},reducedViewport:{height:450,hit:reducedHit,scrollTop:await reducedList.evaluate(element=>element.scrollTop)}},null,2),contentType:'application/json'});
  await cdp.detach();
});

test('multiple loads retain independent product choices, premium fees, extra charges, and stock plans',async({page},testInfo)=>{
  await ownerSession(page);
  const result=await page.evaluate(()=>{
    const engine=window.lndInventoryEngineV2.engine(),snap=engine.snapshot(),standard=snap.products.find(p=>p.id===state.inventory.defaults.detergent);
    const premium={id:'cp-premium-detergent',name:'Synthetic Premium Detergent',category:'Detergent',baseUnit:'mL',openingStock:5000,openingStockTicks:5000000,approachingLowTicks:0,lowStockTicks:0,consumption:{usagePerLoad:70,extraServingQuantity:20,automaticDeduction:true},pricing:{surchargePerLoad:30}};
    const add=engine.addProduct({operationId:'cp-multi-premium-add',actor:'Owner',reason:'Synthetic multi-load fixture'},premium);
    if(!add.ok)throw new Error('Could not create synthetic premium detergent '+add.code);
    const stockDefault=engine.updateProduct({operationId:'cp-multi-default-config',actor:'Owner',reason:'Synthetic multi-load fixture'},standard.id,{consumption:{...standard.consumption,usagePerLoad:70,extraServingQuantity:40,automaticDeduction:true},pricing:{surchargePerLoad:0}});
    if(!stockDefault.ok)throw new Error(stockDefault.code);
    const defaultFab=engine.snapshot().products.find(p=>p.id===state.inventory.defaults.fabcon),fabConfig=engine.updateProduct({operationId:'cp-multi-fab-config',actor:'Owner',reason:'Synthetic multi-load fixture'},defaultFab.id,{consumption:{...defaultFab.consumption,usagePerLoad:80,extraServingQuantity:40,automaticDeduction:true},pricing:{surchargePerLoad:0}});if(!fabConfig.ok)throw new Error(fabConfig.code);
    state.inventory.automaticDeduction=true;cart={regular:2};cartOptions={regular:[{detergent:standard.id,fabcon:state.inventory.defaults.fabcon},{detergent:premium.id,fabcon:'customer',detergentPaidServings:1}]};
    const price=window.cartSubtotal(),loads=window.loadsFromCart('cp-mixed-loads');window.renderCart();return {price,loads:loads.map(load=>({serviceId:load.serviceId,product:load.consumablePricing.supplies.map(line=>line.productId),sources:load.consumablePricing.supplies.map(line=>line.source),actual:load.consumablePricing.supplies.map(line=>line.actualQuantity),plan:window.buildInventoryPlan(load)})),charges:window.consumableOrderChargeLines().map(line=>[line.component,line.amount])};
  });
  await page.screenshot({path:testInfo.outputPath('multiple-load-consumable-pricing.png'),fullPage:false});
  expect(result.price).toBe(460);
  expect(result.loads.map(load=>load.serviceId).sort()).toEqual(['full','regular']);
  expect(result.loads.find(load=>load.serviceId==='full').actual).toEqual([70,80]);
  const regularLoad=result.loads.find(load=>load.serviceId==='regular');
  expect(regularLoad.sources).toEqual(['shop','customer']);
  expect(regularLoad.actual).toEqual([90,80]);
  expect(regularLoad.plan).toEqual([{productId:expect.any(String),qty:90,unit:'mL',containerId:null}]);
  expect(result.charges).toEqual([['initial_consumable',15],['premium_surcharge',30],['paid_extra',15]]);
});

test('Stable pricing upgrade preserves custom catalog values, legacy charges and intentionally unlinked add-ons', async ({ page }) => {
  await page.request.post('/__test__/upgrade-stable');
  try {
    await page.evaluate(() => localStorage.clear());
    await page.goto('/upgrade/');
    await page.waitForFunction(() => !!localStorage.getItem('lndPublicDemo'));
    const before = await page.evaluate(() => {
      const key = 'lndPublicDemo';
      const data = JSON.parse(localStorage.getItem(key));
      data.catalog.find(item => item.id === 'full').price = 205;
      const linkedAddon=data.catalog.find(item => item.id === 'det');
      linkedAddon.price = 17;
      linkedAddon.inventoryCategory = 'detergent';
      const charges = [{name:'Full Service',amount:230},{name:'Manual premium add-on',amount:30}];
      data.transactions = [{id:99071,createdAt:Date.now(),customer:'Synthetic Legacy Pricing',total:260,subtotal:260,items:[['Full Service',1,230]],charges,payments:[],loads:[]}];
      localStorage.setItem(key, JSON.stringify(data));
      return {charges};
    });
    await page.request.post('/__test__/upgrade-candidate');
    await page.goto('/upgrade/');
    await page.waitForFunction(() => typeof window.calculateConsumableOrderPricing === 'function');
    await ownerSession(page);
    const upgraded = await page.evaluate(() => {
      cart = { regular:1 };
      cartOptions = { regular:[{detergent:state.inventory.defaults.detergent,fabcon:'customer',detergentPaidServings:2}] };
      const det = state.catalog.find(item => item.id === 'det');
      const customized = {price:det.price,category:det.inventoryCategory,total:window.cartSubtotal()};
      det.price = 0;
      const zeroPrice = {total:window.cartSubtotal(),servings:window.calculateConsumableOrderPricing()[0].lines[0].paidServingCount};
      det.price = 17;
      det.inventoryCategory = null;
      save();
      return {customized,zeroPrice,transaction:state.transactions.find(item => item.id === 99071)};
    });
  expect(upgraded.customized).toEqual({price:17,category:'detergent',total:239});
    expect(upgraded.zeroPrice).toEqual({total:205,servings:2});
    expect(upgraded.transaction).toMatchObject({total:260,charges:before.charges});
    expect(upgraded.transaction).not.toHaveProperty('consumablePricing');
    await page.reload();
    const unlinked = await page.evaluate(() => {
      cart = { regular:1 };
      cartOptions = { regular:[{detergent:state.inventory.defaults.detergent,fabcon:'customer',detergentPaidServings:2,detergentComplimentaryMl:25}] };
      const det = state.catalog.find(item => item.id === 'det');
      const line = window.calculateConsumableOrderPricing()[0].lines[0];
      return {category:det.inventoryCategory,price:det.price,total:window.cartSubtotal(),actual:line.actualQuantity,servings:line.paidServingCount};
    });
    expect(unlinked).toEqual({category:null,price:17,total:205,actual:95,servings:0});
  } finally {
    await page.request.post('/__test__/upgrade-stable');
  }
});

test('checkout persists linked charges and stock quantities through receipt and offline reload', async ({ page, context }) => {
  await ownerSession(page);
  const before = await page.evaluate(() => {
    state.uiSettings.operationsTracking = false;
    state.printSettings.offerReceiptAfterOrder = false;
    state.printSettings.offerLabelsAfterOrder = false;
    const id = state.inventory.defaults.detergent;
    const engine = window.lndInventoryEngineV2.engine();
    const product = engine.snapshot().products.find(item => item.id === id);
    const configured = engine.updateProduct({operationId:'cp-checkout-config',actor:'Owner',reason:'Synthetic pricing checkout'},id,{consumption:{...product.consumption,usagePerLoad:70,extraServingQuantity:40,automaticDeduction:true},pricing:{surchargePerLoad:0}});
    if (!configured.ok) throw new Error(configured.code);
    state.inventory.automaticDeduction = true;
    cart = {regular:1};
    cartOptions = {regular:[{detergent:id,fabcon:'customer',detergentPaidServings:2,detergentComplimentaryMl:25}]};
    window.renderCart();
    save();
    return {id,stock:engine.total(id),orders:state.transactions.length};
  });
  await expect(page.locator('#total')).toHaveText('₱235');
  await page.locator('#customerIdentityDetails').evaluate(element => { element.open = true; });
  await page.locator('#custName').fill('Synthetic Pricing Checkout');
  await page.locator('#custPhone').fill('09170000181');
  await page.locator('#selectUnpaidPayment').click();
  await page.locator('#checkout').click();
  await expect.poll(() => page.evaluate(() => state.transactions.length)).toBe(before.orders + 1);
  const confirmed = await page.evaluate(productId => {
    const t = state.transactions.at(-1), load = t.loads[0], receipt = window.LNDReceiptPresentation(t);
    return {id:t.id,total:t.total,payments:t.payments,stock:window.lndInventoryEngineV2.engine().total(productId),actual:load.consumablePricing.supplies[0],charges:receipt.extras.map(({amount})=>amount),receiptTotal:receipt.total};
  }, before.id);
  expect(confirmed).toMatchObject({total:235,payments:[],stock:before.stock-175,actual:{actualQuantity:175,paidServingCount:2,complimentaryExtraQuantity:25},charges:[15,30],receiptTotal:235});
  await page.locator('#nav [data-screen="dashboard"]').click();
  const file = page.waitForEvent('download');
  await page.locator('#exportDetailsCsv').click();
  if(await page.evaluate(()=>window.LND_RELEASE_CONFIG.authenticationEnabled)){
    await page.locator('#laApprover').selectOption('owner');
    await page.locator('#laPin').fill('7654321');
    await page.locator('#laOK').click();
  }
  const csv = await readFile(await (await file).path(), 'utf8');
  expect(csv).toContain('Detergent actual mL');
  expect(csv).toMatch(/,175,2,25,80,0,0(?=\r?\n|$)/);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  try {
    await page.reload();
    const persisted = await page.evaluate(id => state.transactions.find(t => t.id === id), confirmed.id);
    expect(persisted.total).toBe(235);
    expect(persisted.loads[0].consumablePricing.supplies[0]).toEqual(confirmed.actual);
  } finally {
    await context.setOffline(false);
  }
});
