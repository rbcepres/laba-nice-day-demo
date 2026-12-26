import { test, expect } from './chrome-cdp-fixtures.mjs';

async function signInOwner(page) {
  await page.evaluate(async()=>{const owner=state.users.find(user=>user.role==='owner');owner.credential=await window.lndLocalAuthCrypto.makeVerifier('7654321');delete owner.pinHash;delete owner.legacyPinHash;owner.pinSetupRequired=false;owner.mustChangePin=false;owner.authFailures=0;owner.authLockedUntil=0;state.authDefaultsVersion=6;state.authBootstrapRequired=false;state.session={userId:owner.id,shiftUserId:owner.id,shiftStart:Date.now(),locked:false};save();});
  await page.reload();
  await expect(page.locator('#authOverlay')).toBeHidden();
}

test('INV-OVERRIDE-01: Stable .12 baseline masks explicit quantities; integrated upgrade honors overrides and customer-provided supply', async ({ page }) => {
  await page.request.post('/__test__/upgrade-stable');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/upgrade/');
  await page.waitForFunction(() => typeof window.buildInventoryPlan === 'function' && Array.isArray(state.inventory?.products));

  const baseline = await page.evaluate(() => {
    state.inventory.mode = 'basic';
    state.inventory.automaticDeduction = true;
    const detergent = state.inventory.products.find(p => p.id === state.inventory.defaults?.detergent && p.type === 'detergent');
    const fabcon = state.inventory.products.find(p => p.id === state.inventory.defaults?.fabcon && p.type === 'fabcon');
    if (!detergent || !fabcon) throw new Error('Stable fixture is missing default detergent/fabcon products');
    detergent.basicUsagePerLoad = 70;
    detergent.basicAutoDeduct = true;
    fabcon.basicUsagePerLoad = 80;
    fabcon.basicAutoDeduct = true;
    const plan = (consumables, consumptionOverride) => window.buildInventoryPlan({
      serviceId: 'full', weightKg: 7, consumables, consumptionOverride
    }).map(line => ({ productId: line.productId, qty: line.qty }));
    const result = {
      ids: { detergent: detergent.id, fabcon: fabcon.id },
      default: plan({ detergent: detergent.id, fabcon: 'customer' }, {}),
      explicit105: plan({ detergent: detergent.id, fabcon: 'customer' }, { detergentMl: 105 }),
      explicitZero: plan({ detergent: detergent.id, fabcon: 'customer' }, { detergentMl: 0 }),
      customerSupplied: plan({ detergent: 'customer', fabcon: 'customer' }, { detergentMl: 105, fabconMl: 100 })
    };
    window.__invOverrideFixture = result.ids;
    save();
    return result;
  });
  expect(baseline.default).toEqual([{ productId: baseline.ids.detergent, qty: 70 }]);
  // Reproduces Stable .12: configured 70 mL masks explicit 105 mL and 0 mL overrides.
  expect(baseline.explicit105).toEqual([{ productId: baseline.ids.detergent, qty: 70 }]);
  expect(baseline.explicitZero).toEqual([{ productId: baseline.ids.detergent, qty: 70 }]);
  expect(baseline.customerSupplied).toEqual([]);

  await page.request.post('/__test__/upgrade-candidate');
  await page.goto('/upgrade/');
  await page.waitForFunction(() => typeof window.buildInventoryPlan === 'function');
  await signInOwner(page);
  const upgraded = await page.evaluate(ids => {
    const product = state.inventory.products.find(p => p.id === ids.detergent);
    if (!product) throw new Error('Persisted detergent product disappeared during upgrade');
    const plan = (consumables, consumptionOverride) => window.buildInventoryPlan({
      serviceId: 'full', weightKg: 7, consumables, consumptionOverride
    }).map(line => ({ productId: line.productId, qty: line.qty }));
    const result = {
      productUsage: product.basicUsagePerLoad,
      default: plan({ detergent: ids.detergent, fabcon: 'customer' }, {}),
      explicit105: plan({ detergent: ids.detergent, fabcon: 'customer' }, { detergentMl: 105 }),
      explicitZero: plan({ detergent: ids.detergent, fabcon: 'customer' }, { detergentMl: 0 }),
      explicit25: plan({ detergent: ids.detergent, fabcon: 'customer' }, { detergentMl: 25 }),
      explicitFraction: plan({ detergent: ids.detergent, fabcon: 'customer' }, { detergentMl: 12.5 }),
      invalidNegativeFallsBack: plan({ detergent: ids.detergent, fabcon: 'customer' }, { detergentMl: -1 }),
      customerSupplied: plan({ detergent: 'customer', fabcon: 'customer' }, { detergentMl: 105, fabconMl: 100 }),
      twoLoads: [
        plan({ detergent: ids.detergent, fabcon: 'customer' }, { detergentMl: 105 }),
        plan({ detergent: 'customer', fabcon: ids.fabcon }, { fabconMl: 100 })
      ]
    };
    return result;
  }, baseline.ids);
  expect(upgraded).toMatchObject({ productUsage: 70, default: [{ productId: baseline.ids.detergent, qty: 70 }], explicit105: [{ productId: baseline.ids.detergent, qty: 105 }], explicitZero: [], explicit25: [{productId:baseline.ids.detergent,qty:25}], explicitFraction:[{productId:baseline.ids.detergent,qty:12.5}], invalidNegativeFallsBack:[{productId:baseline.ids.detergent,qty:70}], customerSupplied: [], twoLoads: [[{ productId: baseline.ids.detergent, qty: 105 }], [{ productId: baseline.ids.fabcon, qty: 100 }]] });
});

test('INV-OVERRIDE-01: per-load quantities drive exact basic and packaged consumption, shortage exceptions and idempotent retry',async({page})=>{
  await page.request.post('/__test__/upgrade-stable');await page.evaluate(()=>localStorage.clear());await page.goto('/upgrade/');
  await page.waitForFunction(()=>typeof window.buildInventoryPlan==='function'&&window.lndInventoryEngineV2?.engine());
  await page.request.post('/__test__/upgrade-candidate');await page.goto('/upgrade/');await page.waitForFunction(()=>typeof window.buildInventoryPlan==='function');await signInOwner(page);
  const result=await page.evaluate(()=>{
    const engine=window.lndInventoryEngineV2.engine(),snap=engine.snapshot();
    const detergent=snap.products.find(item=>item.id==='det-default'),fabcon=snap.products.find(item=>item.id==='fab-default');
    if(!detergent||!fabcon)throw new Error('Synthetic default products unavailable');
    const op=(operationId,reason)=>({operationId,actor:'Owner',reason});
    engine.setMode(op('override-basic-mode'),'basic');
    engine.configure(op('override-enable-deduction'),{automaticDeduction:true});
    engine.resetStockQuantities(op('override-basic-reset','Synthetic test reset'));
    engine.replenish(op('override-basic-det-stock','synthetic'),detergent.id,{looseQuantity:500});
    engine.replenish(op('override-basic-fab-stock','synthetic'),fabcon.id,{looseQuantity:500});
    const loadA={id:'override-load-a',serviceId:'full',weightKg:7,consumables:{detergent:detergent.id,fabcon:fabcon.id},consumptionOverride:{detergentMl:105,fabconMl:100}};
    const loadB={id:'override-load-b',serviceId:'full',weightKg:7,consumables:{detergent:detergent.id,fabcon:'customer'},consumptionOverride:{detergentMl:40}};
    const planA=window.buildInventoryPlan(loadA),planB=window.buildInventoryPlan(loadB),enginePlan=plan=>plan.map(line=>({productId:line.productId,quantity:line.qty}));
    const beforeA={det:engine.total(detergent.id),fab:engine.total(fabcon.id)};
    const appliedA=engine.consume({operationId:'override-consume-a',actor:'Attendant',related:{loadId:loadA.id}},enginePlan(planA));
    const afterA={det:engine.total(detergent.id),fab:engine.total(fabcon.id)};
    const duplicateA=engine.consume({operationId:'override-consume-a',actor:'Attendant'},enginePlan(planA));
    const appliedB=engine.consume({operationId:'override-consume-b',actor:'Attendant',related:{loadId:loadB.id}},enginePlan(planB));
    const afterB={det:engine.total(detergent.id),fab:engine.total(fabcon.id)};
    const pkg=engine.snapshot().packageDefinitions.filter(def=>def.productId===detergent.id&&def.active!==false).sort((a,b)=>a.sizeTicks-b.sizeTicks)[0];
    engine.setMode(op('override-packaged-mode'),'packaged');
    engine.resetStockQuantities(op('override-packaged-reset','Synthetic test reset'));
    engine.replenish(op('override-package-stock','synthetic'),detergent.id,{packageCounts:{[pkg.id]:1}});
    const packagedLoad={id:'override-packaged-load',serviceId:'full',weightKg:7,consumables:{detergent:detergent.id,fabcon:'customer'},consumptionOverride:{detergentMl:105}};
    const packagedPlan=window.buildInventoryPlan(packagedLoad),beforePackaged=engine.total(detergent.id);
    const packageNeed=engine.consume({operationId:'override-packaged-consume',actor:'Attendant',related:{loadId:packagedLoad.id}},enginePlan(packagedPlan));
    const selections=Object.fromEntries((packageNeed.deficits||[]).map(deficit=>[deficit.productId,{packageCounts:deficit.suggestedSelection,remember:false}]));
    const packagedApplied=packageNeed.status==='selection-required'?engine.consume({operationId:'override-packaged-consume',actor:'Attendant',related:{loadId:packagedLoad.id}},enginePlan(packagedPlan),selections):packageNeed;
    const packagedAfter=engine.total(detergent.id),packageMoves=engine.snapshot().movements.filter(move=>move.operationId==='override-packaged-consume').map(move=>({kind:move.kind,delta:move.quantityDeltaTicks/1000,transferred:move.transferredTicks/1000}));
    engine.setMode(op('override-shortage-basic-mode'),'basic');engine.resetStockQuantities(op('override-shortage-reset','Synthetic test reset'));engine.replenish(op('override-shortage-stock','synthetic'),detergent.id,{looseQuantity:20});
    const shortageLoad={id:'override-shortage-load',serviceId:'full',weightKg:7,consumables:{detergent:detergent.id,fabcon:'customer'},consumptionOverride:{detergentMl:105}};
    const shortagePlan=window.buildInventoryPlan(shortageLoad),beforeBlocked=engine.snapshot();
    const blocked=engine.consume({operationId:'override-shortage-consume',actor:'Attendant'},enginePlan(shortagePlan));
    const unchangedAfterBlock=JSON.stringify(beforeBlocked)===JSON.stringify(engine.snapshot());
    const confirmed=engine.consume({operationId:'override-shortage-consume',actor:'Attendant',related:{loadId:shortageLoad.id}},enginePlan(shortagePlan),null,{physicalStockConfirmed:true});
    const duplicateShortage=engine.consume({operationId:'override-shortage-consume',actor:'Attendant'},enginePlan(shortagePlan),null,{physicalStockConfirmed:true});
    const exception=engine.snapshot().exceptions.find(item=>item.origin?.loadId===shortageLoad.id)||engine.snapshot().exceptions.at(-1);
    const savedPlan={...loadA,inventoryPlan:planA};state.transactions.push({id:'override-history-synthetic',createdAt:Date.now(),loads:[savedPlan],payments:[],total:0});save();
    return{planA,planB,beforeA,afterA,afterB,appliedA:appliedA.status,appliedB:appliedB.status,duplicateA:duplicateA.duplicate,packagedPlan,packageSize:pkg.sizeTicks/1000,packageNeed:packageNeed.status,packagedApplied:packagedApplied.status,beforePackaged,packagedAfter,packageMoves,blocked:blocked.code,unchangedAfterBlock,confirmed:confirmed.status,shortageStockAfter:engine.total(detergent.id),exception:exception&&{required:exception.requiredTicks/1000,deducted:exception.recordedDeductionTicks/1000,unaccounted:exception.unaccountedTicks/1000},duplicateShortage:duplicateShortage.duplicate,transactionSaved:true,automatic:engine.snapshot().automaticDeduction};
  });
  expect(result.planA).toEqual([{productId:'det-default',qty:105,unit:'mL',containerId:null},{productId:'fab-default',qty:100,unit:'mL',containerId:null}]);
  expect(result.planB).toEqual([{productId:'det-default',qty:40,unit:'mL',containerId:null}]);
  expect(result).toMatchObject({beforeA:{det:500,fab:500},afterA:{det:395,fab:400},afterB:{det:355,fab:400},appliedA:'applied',appliedB:'applied',duplicateA:true,packageNeed:'selection-required',packagedApplied:'applied',blocked:'INSUFFICIENT_STOCK',unchangedAfterBlock:true,confirmed:'applied_with_exception',shortageStockAfter:0,exception:{required:105,deducted:20,unaccounted:85},duplicateShortage:true,transactionSaved:true});
  expect(result.packagedPlan[0]).toMatchObject({productId:'det-default',qty:105});expect(result.packagedAfter).toBe(result.packageSize-105);
  expect(result.packageMoves.map(move=>move.kind)).toEqual(['package_opening','consumption']);
  expect(result.packageMoves[0]).toMatchObject({delta:0,transferred:result.packageSize});
  expect(result.packageMoves[1].delta).toBe(-105);
  await page.reload();await signInOwner(page);
  const persisted=await page.evaluate(()=>({transactions:state.transactions.filter(tx=>tx.id==='override-history-synthetic').length,plan:state.transactions.find(tx=>tx.id==='override-history-synthetic')?.loads[0]?.inventoryPlan,exceptionCount:window.lndInventoryEngineV2.engine().snapshot().exceptions.length,movementIds:window.lndInventoryEngineV2.engine().snapshot().movements.filter(move=>move.operationId==='override-shortage-consume').length}));
  expect(persisted.transactions).toBe(1);expect(persisted.plan).toEqual(result.planA);expect(persisted.exceptionCount).toBe(1);expect(persisted.movementIds).toBeGreaterThan(0);
});
