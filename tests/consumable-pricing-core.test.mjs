import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const core=require('../consumable-pricing-core.js');

test('shop actual use is initial plus product-specific paid servings and complimentary quantity',()=>{
  const line=core.calculateLine({source:'shop',productId:'ariel',initialQuantity:70,extraServingQuantity:20,paidServingCount:3,complimentaryExtraQuantity:15,pricePerServing:15,premiumSurchargePerLoad:30});
  assert.deepEqual(line,{source:'shop',productId:'ariel',initialQuantity:70,extraServingQuantity:20,paidServingCount:3,paidExtraQuantity:60,complimentaryExtraQuantity:15,actualQuantity:145,paidExtraCharge:45,premiumSurchargePerLoad:30});
});

test('Customer-provided use remains distinct from None and neither deducts shop stock',()=>{
  const customer=core.calculateLine({source:'customer',initialQuantity:80,extraServingQuantity:20});
  const none=core.calculateLine({source:'none',initialQuantity:80,extraServingQuantity:20});
  assert.equal(customer.actualQuantity,80);assert.equal(customer.productId,null);assert.equal(customer.paidExtraCharge,0);
  assert.equal(none.actualQuantity,0);assert.equal(none.source,'none');
  assert.throws(()=>core.calculateLine({source:'customer',initialQuantity:80,paidServingCount:1,extraServingQuantity:20}),/require a shop product/);
});

test('Regular pricing charges selected shop supplies while Full Service requires and includes both',()=>{
  assert.equal(core.regularServicePrice([{source:'customer'},{source:'none'}]).total,190);
  assert.equal(core.regularServicePrice([{source:'shop',premiumSurchargePerLoad:30},{source:'customer'}]).total,235);
  assert.equal(core.regularServicePrice([{source:'shop'},{source:'shop'}]).total,220);
  assert.equal(core.regularServicePrice([{source:'shop',premiumSurchargePerLoad:30},{source:'shop'}]).total,250);
  assert.equal(core.regularServicePrice([{source:'shop',premiumSurchargePerLoad:30},{source:'shop',premiumSurchargePerLoad:30}]).total,280);
  assert.equal(core.fullServicePrice([{source:'shop'},{source:'shop'}]).total,210);
  assert.equal(core.fullServicePrice([{source:'shop',premiumSurchargePerLoad:30},{source:'shop'}]).total,240);
  assert.equal(core.fullServicePrice([{source:'shop',premiumSurchargePerLoad:30},{source:'shop',premiumSurchargePerLoad:30}]).total,270);
  assert.throws(()=>core.fullServicePrice([{source:'shop'},{source:'customer'}]),/requires shop-provided/);
});

test('automatic Full Service conversion compares configured prices and reports actual savings',()=>{
  const lines=[{source:'shop',premiumSurchargePerLoad:30},{source:'shop',premiumSurchargePerLoad:0}];
  assert.deepEqual(core.compareRegularToFull(lines),{eligible:true,regularTotal:250,fullTotal:240,savings:10,regular:{base:190,shopCount:2,initialCharges:30,premiumSurcharge:30,paidExtras:0,total:250},full:{base:210,shopCount:2,premiumSurcharge:30,paidExtras:0,total:240}});
  assert.equal(core.compareRegularToFull(lines,{regularBase:200,fullBase:215}).savings,15);
});

test('invalid quantities and fractional paid-serving counts are rejected',()=>{
  assert.throws(()=>core.calculateLine({source:'shop',productId:'x',initialQuantity:-1}),/non-negative/);
  assert.throws(()=>core.calculateLine({source:'shop',productId:'x',paidServingCount:1.5}),/whole number/);
  assert.throws(()=>core.calculateLine({source:'shop'}),/product ID/);
  assert.equal(core.applyDiscount(105,10),94.5);
});

test('manual per-load quantity is an absolute total and explicit zero wins over snapshots and configured defaults',()=>{
  assert.equal(core.resolveActualQuantity({manualOverride:105,snapshotQuantity:175,configuredQuantity:70}),105);
  assert.equal(core.resolveActualQuantity({manualOverride:0,snapshotQuantity:175,configuredQuantity:70}),0);
  assert.equal(core.resolveActualQuantity({snapshotQuantity:175,configuredQuantity:70}),175);
  assert.equal(core.resolveActualQuantity({configuredQuantity:70}),70);
  assert.throws(()=>core.resolveActualQuantity({manualOverride:-1,configuredQuantity:70}),/non-negative/);
});

test('premium surcharges are per premium product per load, while non-full initial products use standalone pricing',()=>{
  const perLoad=core.fullServicePrice([
    core.calculateLine({source:'shop',productId:'ariel',initialQuantity:70,extraServingQuantity:20,premiumSurchargePerLoad:30}),
    core.calculateLine({source:'shop',productId:'downy',initialQuantity:80,extraServingQuantity:20,premiumSurchargePerLoad:30})
  ]);
  assert.equal(perLoad.total,270);
  const standalone=core.calculateLine({source:'shop',productId:'ariel',initialQuantity:70,extraServingQuantity:20,paidServingCount:2,pricePerServing:15,premiumSurchargePerLoad:30});
  assert.equal(standalone.premiumSurchargePerLoad,30);
  assert.equal(standalone.paidExtraCharge,30);
  assert.equal(standalone.actualQuantity,110);
});
