/* Inventory redesign adapter and compact presentation for LND Classic. */
(() => {
  'use strict';
  const E = window.LNDInventoryEngine;
  if (!E || typeof state === 'undefined' || !state?.inventory) return;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const owner = () => ['owner','sysadmin','manager'].includes(window.currentUser?.()?.role);
  const canResetInventory = () => ['owner','sysadmin'].includes(window.currentUser?.()?.role) && permission('inventory.reset');
  const actor = () => window.currentUserName?.() || 'Unknown';
  const unitName = unit => ({mL:'mL',g:'g',pc:'pcs',serving:'servings'}[unit] || unit);
  const fmt = (ticks, unit) => {
    const amount = E.fromTicks(ticks);
    if (unit === 'mL' && amount >= 1000) return `${(amount / 1000).toLocaleString(undefined,{maximumFractionDigits:3})} L`;
    if (unit === 'g' && amount >= 1000) return `${(amount / 1000).toLocaleString(undefined,{maximumFractionDigits:3})} kg`;
    return `${amount.toLocaleString(undefined,{maximumFractionDigits:3})} ${unitName(unit)}`;
  };
  const permission = action => window.hasPermission?.(action) === true;
  function wrapInventoryDialog(markup) {
    const template=document.createElement('template');template.innerHTML=String(markup??'');
    const content=template.content;
    const kicker=content.querySelector('.instruction-kicker');
    const title=content.querySelector('h2');
    const groups=[...content.querySelectorAll('.actions')];
    const footerGroup=groups.filter(group=>group.querySelector('button.primary,button.danger')).at(-1)||groups.at(-1)||null;
    const header=document.createElement('header');header.className='ir-dialog-header';
    const body=document.createElement('div');body.className='ir-dialog-body';
    const footer=document.createElement('footer');footer.className='ir-dialog-footer';
    if(kicker)kicker.classList.add('ir-dialog-kicker');
    if(title)title.id=title.id||`irInventoryDialogTitle-${Date.now()}`;
    kicker?.remove();title?.remove();footerGroup?.remove();
    if(kicker)header.append(kicker);if(title)header.append(title);
    body.append(content);
    if(footerGroup)footer.append(footerGroup);
    const dialog=document.createElement('section');dialog.className='ir-inventory-dialog';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');if(title)dialog.setAttribute('aria-labelledby',title.id);
    if(header.childNodes.length)dialog.append(header);dialog.append(body);if(footerGroup)dialog.append(footer);
    return dialog.outerHTML;
  }
  const baseOpenModal=window.openModal;
  if(typeof baseOpenModal==='function'&&!baseOpenModal.__irInventoryWrapped){
    const inventoryOpenModal=function(markup,...args){
      const text=String(markup??'');
      const isInventory=/(?:class=["'][^"']*\bir-|id=["'](?:ir|lnd(?:Package|Receive|Reconcile|NewPackage|OpenPackage)|m4(?:Adj|Cfg))|INVENTORY|STOCK ADJUSTMENT|PURCHASE PACKAGING|RECEIVE STOCK|ADD PRODUCT)/i.test(text);
      return baseOpenModal.call(this,isInventory&&!text.includes('ir-inventory-dialog')?wrapInventoryDialog(text):markup,...args);
    };
    inventoryOpenModal.__irInventoryWrapped=true;window.openModal=inventoryOpenModal;
  }
  let migrationError = '';
  let activeContextMenuCleanup=null, activeContextMenuAnchor=null;
  function legacyForMigration(old) {
    const source = structuredClone(old || {});
    if (!Array.isArray(source.products)) source.products = [];
    for (const item of source.items || []) {
      if (source.products.some(product => product.id === item.id)) continue;
      source.products.push({ id:item.id, name:item.name, type:item.category || 'other', unit:item.unit || 'pc', stockQty:item.stock || 0, reorderAt:item.reorderAt || 0, packages:[] });
    }
    return source;
  }
  function loadInventoryModel() {
    if (state.inventoryCore?.modelVersion === 2) {
      const err = E.validateInventory(state.inventoryCore);
      if (!err && Array.isArray(state.inventoryCore.exceptions)) return structuredClone(state.inventoryCore);
      if (!err) {
        // Add the exception ledger as a versioned, additive migration. Existing
        // balances, movements, orders and payment records remain byte-for-byte
        // represented; the first exception is created only by an approved event.
        const beforeState=structuredClone(state);
        try {
          state.inventoryCore={...state.inventoryCore,exceptions:[]};
          state.inventoryExceptionMigration={version:1,at:Date.now(),sourceModelVersion:2};
          localStorage.setItem('lndPublicDemo',JSON.stringify(state));
          return structuredClone(state.inventoryCore);
        } catch(error) {
          state=beforeState;migrationError=`Inventory exception ledger migration could not be saved: ${error.message}`;return null;
        }
      }
      migrationError = `Saved inventory model is invalid: ${err}`;
      return null;
    }
    if (state.inventoryCore?.modelVersion === 1) {
      const beforeState=structuredClone(state),result=E.migrateInventoryModelV1ToV2(state.inventoryCore);
      if(!result.ok){migrationError=`Saved inventory model upgrade failed: ${result.message}`;return null;}
      try{
        state.inventoryCore=result.inventory;
        state.inventoryMigration={...(state.inventoryMigration||{}),modelVersion:2,at:result.report.at,report:result.report};
        state.inventory=legacyProjection(result.inventory,state.inventory);
        localStorage.setItem('lndPublicDemo',JSON.stringify(state));
        return structuredClone(result.inventory);
      }catch(error){state=beforeState;migrationError=`Inventory model upgrade could not be saved: ${error.message}`;return null;}
    }
    const old = legacyForMigration(state.inventory);
    if (!Object.hasOwn(old, 'mode') || old.mode == null || old.mode === '') old.mode = 'advanced';
    const result = E.migrateLegacyInventory(old);
    if (!result.ok) { migrationError = result.message; return null; }
    // Versioned migration is persisted before the new model is exposed. Legacy
    // source is retained verbatim for recovery and audit; migration is idempotent.
    const beforeState = structuredClone(state);
    try {
      state.inventoryCore = result.inventory;
      state.inventoryLegacyBackup = structuredClone(state.inventory);
      state.inventoryMigration = { version:1, sourceMode:result.report.sourceMode, targetMode:result.report.targetMode, at:Date.now(), report:result.report };
      state.inventory = legacyProjection(result.inventory, state.inventory);
      localStorage.setItem('lndPublicDemo', JSON.stringify(state));
      return structuredClone(result.inventory);
    } catch (error) {
      state = beforeState;
      migrationError = `Inventory migration could not be saved: ${error.message}`;
      return null;
    }
  }
  let engineData = loadInventoryModel();
  let consumptionContext = null;
  let cancellationContext = null;
  let engine = null;
  function persistCandidate(candidate, record) {
    if (!engineData) throw new Error(migrationError || 'Inventory migration needs review');
    const beforeState = structuredClone(state);
    try {
      // localStorage has no compare-and-swap primitive. Refuse to overwrite a
      // newer inventory revision from another tab; the user can reload and retry.
      const persisted = JSON.parse(localStorage.getItem('lndPublicDemo') || 'null');
      if (!persisted || JSON.stringify(persisted.inventoryCore) !== JSON.stringify(engineData)) {
        throw new Error('Inventory changed in another tab. Reload before retrying this stock action.');
      }
      if (record.action === 'inventory.resetConfiguration') {
        const clearing = new Set(record.result?.archivedProductIds || []);
        for (const transaction of state.transactions || []) for (const load of transaction.loads || []) {
          if (['applied','applied_with_exception','skipped'].includes(load.inventoryDeduction?.status)) continue;
          const references = [...(load.inventoryPlan || []).map(line=>line.productId), ...Object.values(load.consumables || {})].filter(value=>value && !['customer','shop'].includes(String(value)));
          if (references.some(productId=>clearing.has(String(productId)))) throw new Error(`Reset blocked: active order #${transaction.id} still depends on an inventory item being archived. Complete, cancel or amend that order first.`);
        }
      }
      if (record.action === 'inventory.resetConfiguration') {
        const cleared = new Set(record.result?.productIds || []);
        state.inventory = state.inventory || {};
        state.inventory.defaults = state.inventory.defaults || {};
        for (const key of ['detergent','fabcon']) if (cleared.has(String(state.inventory.defaults[key] || ''))) state.inventory.defaults[key] = '';
      }
      state.inventoryCore = candidate;
      state.inventory = legacyProjection(candidate, state.inventory);
      if (record.action === 'inventory.resetStock' || record.action === 'inventory.resetConfiguration') {
        state.audit = state.audit || [];
        const configuration = record.action === 'inventory.resetConfiguration';
        const actor=(state.users||[]).find(user=>user.id===record.authorization?.actorId),approver=(state.users||[]).find(user=>user.id===record.authorization?.approverId);
        state.audit.push({ts:record.timestamp,actor:actor?.name||record.actor,actorId:actor?.id||null,actorName:actor?.name||record.actor,approverId:approver?.id||null,approverName:approver?.name||'',approvedBy:approver?.name||'',action:configuration?'INVENTORY_CONFIGURATION_RESET':'INVENTORY_STOCK_QUANTITIES_RESET',entityType:'inventory',entityId:record.operationId,description:(configuration?'Inventory configuration reset':'Inventory quantities reset'),reason:record.reason});
      }
      if (record.action === 'inventory.setupComplete') {
        state.audit = state.audit || [];
        state.audit.push({ts:record.timestamp,actor:record.actor,action:'INVENTORY_CONFIGURATION_REACTIVATED',entityType:'inventory',entityId:record.operationId,description:`Inventory setup completed · ${record.result?.configuredMappings||0} active default mapping(s) configured`,reason:record.reason});
      }
      if(record.action==='inventory.exception.resolve'){
        const exception=(candidate.exceptions||[]).find(item=>item.id===record.result?.exceptionId);
        if(exception){state.audit=state.audit||[];state.audit.push({ts:record.timestamp,actor:record.actor,action:'INVENTORY_EXCEPTION_RESOLVED',entityType:'inventory_exception',entityId:exception.id,description:`Inventory exception for ${exception.productName} acknowledged`,reason:exception.resolution?.reason});}
      }
      if (consumptionContext && record.action === 'inventory.consume') {
        const result = record.result || {};
        if (result.status === 'applied' || result.status === 'applied_with_exception' || result.status === 'skipped') {
          if(consumptionContext.loads?.length){
            const loads=consumptionContext.loads,actualByProduct=new Map((result.plan||[]).map(line=>[line.productId,{remaining:Number(line.quantityTicks)||0,allocations:structuredClone(line.allocations||[])}]));
            for(const load of loads){const required=(load.inventoryPlan||[]).map(line=>({productId:line.productId,quantityTicks:E.toTicks(line.qty??line.quantity)||0})),deducted=[];let hasException=false;
              for(const line of required){const actual=actualByProduct.get(line.productId);if(!actual)continue;const used=Math.min(line.quantityTicks,actual.remaining);actual.remaining-=used;if(used){let toAllocate=used,allocations=[];while(toAllocate>0&&actual.allocations.length){const source=actual.allocations[0],quantityTicks=Math.min(toAllocate,source.quantityTicks);allocations.push({...source,quantityTicks});source.quantityTicks-=quantityTicks;toAllocate-=quantityTicks;if(!source.quantityTicks)actual.allocations.shift();}deducted.push({productId:line.productId,qty:E.fromTicks(used),unit:engineData.products.find(p=>p.id===line.productId)?.baseUnit,allocations});}if(used<line.quantityTicks&&(result.exceptions||[]).some(exception=>exception.productId===line.productId))hasException=true;
              }
              const pendingExceptions=(result.exceptions||[]).filter(exception=>(load.inventoryPlan||[]).some(line=>line.productId===exception.productId));
              load.inventoryDeduction={id:record.operationId,status:result.status==='skipped'?'skipped':(hasException?'applied_with_exception':'applied'),trigger:consumptionContext.trigger,plan:required.map(line=>({productId:line.productId,qty:E.fromTicks(line.quantityTicks),unit:engineData.products.find(p=>p.id===line.productId)?.baseUnit})),deductedPlan:deducted,movementIds:candidate.movements.filter(m=>m.operationId===record.operationId).map(m=>m.id),exceptionIds:pendingExceptions.map(exception=>exception.id),appliedAt:result.status==='skipped'?null:record.timestamp};load.inventoryConsumed=result.status!=='skipped';load.inventoryExceptionConfirmed=false;load.inventoryPackageSelections=null;load.inventoryPackagingObservations=null;
            }
          }else{
          const load = consumptionContext.load;
          const plan = result.plan || consumptionContext.plan || [];
          if(consumptionContext.amendment){
            const prior=structuredClone(load.inventoryDeduction||{}),totals=new Map();
            for(const line of prior.deductedPlan||prior.plan||[])totals.set(line.productId,(totals.get(line.productId)||0)+E.toTicks(line.qty??line.quantity)||0);
            for(const line of plan)totals.set(line.productId,(totals.get(line.productId)||0)+line.quantityTicks);
            load.inventoryDeduction={...prior,status:result.status,plan:consumptionContext.desired||prior.plan,deductedPlan:[...totals].map(([productId,quantityTicks])=>({productId,qty:E.fromTicks(quantityTicks),unit:candidate.products.find(p=>p.id===productId)?.baseUnit})),movementIds:[...new Set([...(prior.movementIds||[]),...candidate.movements.filter(m=>m.operationId===record.operationId).map(m=>m.id)])],pendingAdjustments:null,pendingPlan:null};
          }else{
          load.inventoryDeduction = {
            id:record.operationId, status:result.status, trigger:consumptionContext.trigger,
            plan:plan.map(line => ({productId:line.productId,qty:E.fromTicks(line.requiredTicks??line.quantityTicks),unit:engineData.products.find(p=>p.id===line.productId)?.baseUnit})),
            deductedPlan:result.status !== 'skipped' ? plan.map(line => ({productId:line.productId,qty:E.fromTicks(line.quantityTicks),unit:engineData.products.find(p=>p.id===line.productId)?.baseUnit})) : [],
            movementIds:candidate.movements.filter(m=>m.operationId===record.operationId).map(m=>m.id),
            exceptionIds:(result.exceptions||[]).map(exception=>exception.id),
            appliedAt:result.status !== 'skipped' ? record.timestamp : null
          };
          load.inventoryConsumed = result.status !== 'skipped';
          }
          }
          for(const exception of result.exceptions||[]){state.audit=state.audit||[];state.audit.push({ts:exception.timestamp,actor:exception.actor,action:'INVENTORY_SHORTAGE_CONFIRMED',entityType:'inventory_exception',entityId:exception.id,description:`${exception.productName}: ${E.fromTicks(exception.unaccountedTicks)} ${exception.unit} unaccounted consumption · ${exception.origin?.loadIds?.length||consumptionContext.loads?.length||1} affected load(s)`});}
        }
      }
      if (cancellationContext && record.action === 'inventory.return') {
        const {transaction, loads, reason} = cancellationContext;
        for (const load of loads) { load.inventoryDeduction.restoredAt=record.timestamp; load.inventoryDeduction.restoredBy=actor(); }
        state.audit=state.audit||[];
        state.audit.push({ts:record.timestamp,actor:actor(),action:'INVENTORY_CONSUMPTION_RESTORED',entityType:'transaction',entityId:String(transaction.id),description:`Unused consumables returned for transaction #${transaction.id}`,reason});
        state.audit.push({ts:record.timestamp,actor:actor(),action:'TRANSACTION_CANCELLED',entityType:'transaction',entityId:String(transaction.id),description:`Transaction #${transaction.id} cancelled · non-refundable`,reason});
        state.audit.push({ts:record.timestamp,actor:actor(),action:'ORDER_RELEASED',entityType:'transaction',entityId:String(transaction.id),description:`Order #${transaction.id} released`});
        state.history=state.history||[];
        state.history.push({id:transaction.id,customer:transaction.customer,total:window.chargeTotal?.(transaction)??transaction.total,payment:(transaction.payments||[]).map(p=>p.method).join(' + '),loadCount:(transaction.loads||[]).length,status:'Cancelled',createdAt:window.txnStartedAt?.(transaction)??transaction.createdAt,releasedAt:record.timestamp,durationMin:Math.max(0,Math.floor((record.timestamp-(transaction.createdAt||record.timestamp))/60000)),reportSnapshot:structuredClone(transaction)});
        state.transactions=state.transactions.filter(item=>item!==transaction);
      }
      // One localStorage write is the transaction boundary for inventory,
      // movement ledger, operation marker and order/load marker.
      localStorage.setItem('lndPublicDemo', JSON.stringify(state));
      engineData = candidate;
    } catch (error) {
      state = beforeState;
      throw error;
    }
  }
  function legacyProjection(model, previous) {
    const old = previous || {};
    const products = model.products.map(product => {
      const balance = model.balances[product.id];
      const defs = model.packageDefinitions.filter(d=>d.productId===product.id&&d.active!==false);
      const oldProduct = (old.products||[]).find(p=>p.id===product.id)||{};
      const usage=typeof product.consumption==='number'?product.consumption:product.consumption?.usagePerLoad;
      const common = {...oldProduct,id:product.id,name:product.name,type:product.category.toLocaleLowerCase()==='fabcon'?'fabcon':product.category.toLocaleLowerCase()==='detergent'?'detergent':product.category.toLocaleLowerCase()==='packaging'?'packaging':'other',categoryLabel:product.category,unit:product.baseUnit,reorderAt:E.fromTicks(product.lowStockTicks),approachingLowAt:E.fromTicks(product.approachingLowTicks),reorderAlertEnabled:true,archived:product.active===false,preferredPackageId:product.preferredPackageId||null,consumption:product.consumption,pricing:product.pricing||null,usagePerLoad:usage??oldProduct.usagePerLoad,basicUsagePerLoad:usage??oldProduct.basicUsagePerLoad,basicAutoDeduct:product.consumption?.automaticDeduction??oldProduct.basicAutoDeduct};
      if (model.mode==='packaged') {
        common.packagedModeManaged=true;
        common.stockQty=E.fromTicks(balance.looseTicks);
        common.stockPc=product.baseUnit==='pc'?common.stockQty:oldProduct.stockPc;
        common.packages=defs.map(d=>{const opened=(balance.openedLots||[]).filter(lot=>lot.packageId===d.id).reduce((sum,lot)=>sum+lot.quantityTicks,0);return{id:d.id,label:d.label,sizeBase:E.fromTicks(d.sizeTicks),sizeMl:product.baseUnit==='mL'?E.fromTicks(d.sizeTicks):undefined,unopenedCount:balance.unopenedCounts[d.id]||0,openedQty:E.fromTicks(opened),openedRemainingMl:E.fromTicks(opened),preferred:product.preferredPackageId===d.id};});
      } else {
        const qty=E.fromTicks(balance.looseTicks+(balance.openedLots||[]).reduce((sum,lot)=>sum+lot.quantityTicks,0)+model.packageDefinitions.filter(d=>d.productId===product.id).reduce((sum,d)=>sum+d.sizeTicks*(balance.unopenedCounts[d.id]||0),0));
        common.packagedModeManaged=false;
        common.stockQty=product.baseUnit==='mL'?undefined:qty;
        common.stockPc=product.baseUnit==='pc'?qty:undefined;
        const size=product.baseUnit==='mL'?1000:1;
        common.packages=qty>0&&product.baseUnit==='mL'?[{id:`basic-stock-${product.id}`,label:'Basic stock (unclassified)',sizeMl:size,unopenedCount:Math.floor(qty/size),openedRemainingMl:qty%size}]:[];
      }
      return common;
    });
    return {...old,mode:model.mode,automaticDeduction:model.automaticDeduction,products,containers:[],basicCategories:[...new Set(products.map(p=>p.categoryLabel).filter(Boolean))]};
  }
  const createInventoryEngine = data => E.createEngine(data, {
    authorize: action => action === 'inventory.consume' || (action === 'inventory.resetStock' || action === 'inventory.resetConfiguration' ? ['owner','sysadmin'].includes(window.currentUser?.()?.role) : owner() || permission(action)),
    persist: persistCandidate
  });
  if (engineData) engine = createInventoryEngine(engineData);
  window.reinitializeLNDInventoryAfterRestore = function(){
    const restored=loadInventoryModel();
    if(!restored)throw new Error(migrationError||'Restored inventory data needs review');
    engineData=restored;
    engine=createInventoryEngine(engineData);
  };
  const id = prefix => `${prefix}:${crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  const op = (prefix, reason = '') => ({operationId:id(prefix),actor:actor(),reason});
  function resultToast(result, success) {
    if (result?.ok) { if(success) window.toast?.(success); return true; }
    window.toast?.(result?.message || result?.code || 'Inventory operation was not saved');
    return false;
  }
  function refresh() { window.renderInventory?.(); }
  function inventorySummary() {
    if (!engine) return '';
    const active = engine.snapshot().products.filter(p=>p.active!==false);
    const counts = {'all':active.length,'approaching-low':0,'low':0,'out-of-stock':0};
    for (const p of active) { const s=engine.status(p.id); if(s==='approaching-low')counts['approaching-low']++; if(s==='low')counts.low++; if(s==='out-of-stock')counts['out-of-stock']++; }
    return counts;
  }
  function categoryDisplay(value) {
    const text=String(value||'Other').trim();
    const known={detergent:'Detergent',fabcon:'Fabcon',packaging:'Packaging',other:'Other'};
    return known[text.toLocaleLowerCase()]||text.replace(/\b\p{L}/gu,letter=>letter.toLocaleUpperCase());
  }
  function prefKey() { const u=window.currentUser?.(); return `${u?.id||u?.username||u?.name||u?.role||'local'}`; }
  function inventoryView() { const all=state.inventoryViewByUser||{};return all[prefKey()]==='by-product'?'by-product':'by-packaging'; }
  function setInventoryView(value) { state.inventoryViewByUser=state.inventoryViewByUser||{};state.inventoryViewByUser[prefKey()]=value;localStorage.setItem('lndPublicDemo',JSON.stringify(state)); }
  function openedBy(balance,packageId=null){return(balance.openedLots||[]).reduce((sum,lot)=>sum+(packageId==null||lot.packageId===packageId?lot.quantityTicks:0),0);}
  function unresolvedExceptions(){return(engine?.snapshot().exceptions||[]).filter(item=>item.status!=='resolved');}
  function renderExceptionBadges(){const pending=unresolvedExceptions(),dashboard=document.getElementById('dashboard');if(dashboard){let badge=document.getElementById('lndInventoryExceptionsDashboard');if(!badge){badge=document.createElement('button');badge.id='lndInventoryExceptionsDashboard';badge.type='button';badge.className='ir-exception-badge';badge.onclick=openExceptionReview;dashboard.querySelector('.report-heading')?.append(badge);}badge.hidden=!owner();badge.textContent=`⚠ Inventory Exceptions · ${pending.length}`;}const badge=document.querySelector('#inventoryRedesignRoot [data-ir-exception-review]');if(badge){badge.hidden=!owner()||pending.length===0;badge.textContent=`⚠ Exceptions ${pending.length}`;}}
  function packageSelectorMarkup(entries,{title='Which package are you opening?',intro='Select the package you will physically open. Package contents are transferred into opened stock; no quantity is lost by opening.',manual=false}={}){
    const body=entries.map(entry=>{
      const product=entry.product,preferred=entry.preferredPackageId||product.preferredPackageId||null,need=Number(entry.needTicks)||0;
      const opened=Number(entry.openedAvailableTicks)||0,required=Number(entry.requiredTicks)||need;
      const packages=entry.packages||[];
      const rows=packages.map(pack=>{
        const def=engine.snapshot().packageDefinitions.find(item=>item.id===pack.id),label=pack.label||def?.label||pack.id,count=Number(pack.count)||0,size=Number(pack.sizeTicks||def?.sizeTicks)||0;
        const selected=Number((entry.suggestedSelection||entry.suggested||{})[pack.id])||0,isPreferred=preferred===pack.id;
        return `<article class="ir-package-choice-card" data-package-card="${esc(product.id)}" data-package-id="${esc(pack.id)}" data-count="${selected}"><button type="button" class="ir-package-choice-pick ${selected?'selected':''}" data-package-pick="${esc(product.id)}" data-package-id="${esc(pack.id)}" aria-pressed="${selected>0}"><span><b>${esc(label)}</b><small>${count} unopened available · ${fmt(size,product.baseUnit)}</small></span><span class="ir-package-choice-flags">${isPreferred?'<em>Default</em>':''}<strong data-package-selection-label>${selected?'Selected':'Choose'}</strong></span></button><div class="ir-package-stepper" aria-label="${esc(label)} quantity"><button type="button" data-package-step="-1" aria-label="Remove one ${esc(label)}" ${selected<=0?'disabled':''}>−</button><output data-package-count-output>${selected}</output><button type="button" data-package-step="1" aria-label="Add one ${esc(label)}" ${selected>=count?'disabled':''}>+</button></div><details class="ir-package-direct"><summary>Enter quantity</summary><input type="number" min="0" max="${count}" step="1" value="${selected}" data-package-direct aria-label="${esc(label)} quantity"></details></article>`;
      }).join('');
      const preferredDef=preferred?engine.snapshot().packageDefinitions.find(item=>item.id===preferred):null;
      const preferredCount=preferred?(engine.snapshot().balances[product.id]?.unopenedCounts[preferred]||0):0;
      const remember=entry.policy==='remember-preferred'&&!preferred?`<label class="ir-package-remember"><input type="checkbox" data-package-remember="${esc(product.id)}" checked><span><b>Use this packaging by default next time</b><small>You can change it later in product settings.</small></span></label>`:'';
      return `<section class="ir-package-plan" data-package-plan="${esc(product.id)}" data-need-ticks="${need}" data-manual="${manual}"><header><b>${esc(product.name)}</b><span>${manual?'Choose package(s) to open':`Required: ${fmt(required,product.baseUnit)} · Opened now: ${fmt(opened,product.baseUnit)} · Additional needed: ${fmt(need,product.baseUnit)}`}</span>${preferredDef?`<small>${preferredCount?`Default packaging: ${esc(preferredDef.label)} · ${preferredCount} unopened`:`Default packaging ${esc(preferredDef.label)} is unavailable; a temporary alternative will not change the saved default.`}</small>`:''}</header><div class="ir-package-choice-options">${rows||'<p class="ir-inline-error">No unopened packages are available.</p>'}</div><details class="ir-package-direct-all"><summary>Enter quantities directly</summary><div>${packages.map(pack=>{const def=engine.snapshot().packageDefinitions.find(item=>item.id===pack.id);return `<label>${esc(pack.label||def?.label||pack.id)}<input type="number" min="0" max="${Number(pack.count)||0}" step="1" value="${Number((entry.suggestedSelection||entry.suggested||{})[pack.id])||0}" data-package-direct-all="${esc(product.id)}" data-package-id="${esc(pack.id)}"></label>`}).join('')}</div></details><p class="ir-package-plan-summary" role="status" data-package-summary></p><p class="ir-inline-error" role="alert" data-package-error hidden></p>${remember}</section>`;
    }).join('');
    return `<div class="instruction-kicker">PACKAGE OPENING</div><h2>${esc(title)}</h2><p>${esc(intro)}</p><div class="ir-package-plan-list">${body}</div>${manual?'<label class="ir-package-reason">Reason *<textarea id="irManualPackageReason" required rows="2" placeholder="Why is a package being opened?"></textarea><small class="ir-inline-error" data-package-reason-error hidden>A reason is required.</small></label>':''}<div class="actions"><button type="button" class="primary" id="irPackagePlanConfirm">${manual?'Open selected packages':'Confirm package plan'}</button><button type="button" class="secondary" id="irPackagePlanCancel">Cancel</button></div>`;
  }
  function bindPackageSelector(entries,{manual=false}={}){
    const plans=[...document.querySelectorAll('.ir-package-plan')];
    const update=plan=>{
      const productId=plan.dataset.packagePlan,entry=entries.find(item=>String(item.product.id)===String(productId)),need=Number(plan.dataset.needTicks)||0;
      let selectedTicks=0,countTotal=0;const selected=[];
      plan.querySelectorAll('.ir-package-choice-card').forEach(card=>{const count=Math.max(0,Math.min(Number(card.dataset.count)||0,Number(card.querySelector('[data-package-direct]')?.max)||0)),def=engine.snapshot().packageDefinitions.find(item=>item.id===card.dataset.packageId);if(def){selectedTicks+=def.sizeTicks*count;countTotal+=count;if(count)selected.push(`${def.label} × ${count}`)}const pick=card.querySelector('[data-package-pick]'),out=card.querySelector('[data-package-count-output]'),input=card.querySelector('[data-package-direct]'),minus=card.querySelector('[data-package-step="-1"]'),plus=card.querySelector('[data-package-step="1"]');if(out)out.textContent=String(count);if(input&&Number(input.value)!==count)input.value=String(count);const directAll=plan.querySelector(`[data-package-direct-all="${CSS.escape(productId)}"][data-package-id="${CSS.escape(card.dataset.packageId)}"]`);if(directAll&&Number(directAll.value)!==count)directAll.value=String(count);if(minus)minus.disabled=count<=0;if(plus)plus.disabled=count>=Number(input?.max||0);pick?.classList.toggle('selected',count>0);pick?.setAttribute('aria-pressed',String(count>0));const label=pick?.querySelector('[data-package-selection-label]');if(label)label.textContent=count?`${count} selected`:'Choose';});
      const summary=plan.querySelector('[data-package-summary]'),error=plan.querySelector('[data-package-error]'),remaining=Math.max(0,need-selectedTicks);
      if(summary)summary.textContent=manual?(selected.length?`To open: ${selected.join(' · ')}`:'Select at least one package to continue.'):(remaining?`Selected package contents: ${fmt(selectedTicks,entry.product.baseUnit)} · Still needed: ${fmt(remaining,entry.product.baseUnit)}`:`Open: ${selected.join(' · ')||'No package selected'} · Extra opened after use: ${fmt(Math.max(0,selectedTicks-need),entry.product.baseUnit)}`);
      const valid=manual?countTotal>0:(need===0||remaining===0);
      if(error)error.hidden=true;
      plan.dataset.selectionValid=String(valid);const confirm=document.querySelector('#irPackagePlanConfirm');if(confirm)confirm.disabled=plans.some(item=>item.dataset.selectionValid!=='true');
      return valid;
    };
    const syncProduct=(plan,packageId,value,{direct=false}={})=>{
      const card=plan.querySelector(`[data-package-card="${CSS.escape(plan.dataset.packagePlan)}"][data-package-id="${CSS.escape(packageId)}"]`);if(!card)return;
      const entry=entries.find(item=>String(item.product.id)===String(plan.dataset.packagePlan)),pack=entry.packages.find(item=>String(item.id)===String(packageId));if(!pack)return;
      let quantity=Math.max(0,Math.min(Number(pack.count)||0,Math.floor(Number(value)||0)));
      const selected=[...plan.querySelectorAll('.ir-package-choice-card')].reduce((sum,item)=>sum+(Number(item.dataset.count)||0),0),old=Number(card.dataset.count)||0;
      const explicit=plan.dataset.explicitMulti==='true';
      const isManual=plan.dataset.manual==='true';
      const canSingle=isManual||entry.packages.some(item=>Number(item.sizeTicks)>=Number(entry.needTicks||0)&&Number(entry.needTicks)>0);
      if(!direct&&quantity>0&&canSingle&&!explicit){plan.querySelectorAll('.ir-package-choice-card').forEach(item=>{if(item!==card)item.dataset.count='0'});quantity=1;}
      else if(!direct&&quantity>0&&!old&&selected>0)plan.dataset.explicitMulti='true';
      if(quantity>1)plan.dataset.explicitMulti='true';
      card.dataset.count=String(quantity);update(plan);
    };
    for(const plan of plans){
      plan.dataset.explicitMulti='false';
      plan.querySelectorAll('[data-package-pick]').forEach(button=>button.addEventListener('click',()=>{const card=button.closest('.ir-package-choice-card'),old=Number(card.dataset.count)||0;syncProduct(plan,button.dataset.packageId,old?old:1);}));
      plan.querySelectorAll('[data-package-step]').forEach(button=>button.addEventListener('click',()=>{const card=button.closest('.ir-package-choice-card'),old=Number(card.dataset.count)||0,step=Number(button.dataset.packageStep);if(step>0&&old>0)plan.dataset.explicitMulti='true';syncProduct(plan,card.dataset.packageId,old+step);}));
      plan.querySelectorAll('[data-package-direct]').forEach(input=>input.addEventListener('change',()=>syncProduct(plan,input.closest('.ir-package-choice-card').dataset.packageId,input.value,{direct:true})));
      plan.querySelectorAll('[data-package-direct-all]').forEach(input=>input.addEventListener('change',()=>syncProduct(plan,input.dataset.packageId,input.value,{direct:true})));
      update(plan);
    }
    document.querySelector('#irPackagePlanCancel').onclick=()=>window.closeModal(null);
    document.querySelector('#irPackagePlanConfirm').onclick=()=>{
      const valid=plans.every(plan=>update(plan));
      if(manual&&!document.querySelector('#irManualPackageReason')?.value.trim()){const error=document.querySelector('[data-package-reason-error]');if(error)error.hidden=false;document.querySelector('#irManualPackageReason')?.focus();return;}
      if(!valid){for(const plan of plans){if(!update(plan)){const error=plan.querySelector('[data-package-error]');error.hidden=false;error.textContent=manual?'Select one or more unopened packages.':'Select enough available packaging to cover the additional quantity.';plan.scrollIntoView({block:'nearest',behavior:'smooth'});break;}}return;}
      const selections={};for(const plan of plans){const productId=plan.dataset.packagePlan,selection={packageCounts:{},remember:false};plan.querySelectorAll('.ir-package-choice-card').forEach(card=>selection.packageCounts[card.dataset.packageId]=Number(card.dataset.count)||0);const remember=plan.querySelector('[data-package-remember]');selection.remember=!!remember?.checked;selections[productId]=selection;}
      window.closeModal(manual?{selections,reason:document.querySelector('#irManualPackageReason')?.value.trim()}:selections);
    };
  }
  function openPackageSelector(entries,options){const promise=window.openModal(packageSelectorMarkup(entries,options));bindPackageSelector(entries,options);return promise;}

  function openExceptionReview(){if(!owner())return;const entries=unresolvedExceptions(),snapshot=engine.snapshot();const rows=entries.map(item=>`<article class="ir-exception-card"><b>${esc(item.productName||item.productId)}</b><span>Order #${esc(item.origin?.transactionId||'—')} · Load${item.origin?.loadIds?.length>1?'s':''} ${esc(item.origin?.loadId||item.origin?.loadIds?.join(', ')||'—')} · ${esc(item.origin?.stage||'consumption')}</span><span>${new Date(item.timestamp).toLocaleString()} · ${esc(item.actor)}</span><strong>Unaccounted use: ${fmt(item.unaccountedTicks,item.unit)}</strong><small>Required ${fmt(item.requiredTicks,item.unit)} · recorded available ${fmt(item.recordedAvailableTicks,item.unit)} · deducted ${fmt(item.recordedDeductionTicks,item.unit)}</small><div class="ir-exception-actions"><button class="secondary" data-ir-exception-transaction="${esc(item.id)}">View transaction</button><button class="secondary" data-ir-exception-history="${esc(item.id)}">Stock history</button><button class="primary" data-ir-resolve="${esc(item.id)}">Review and resolve</button></div></article>`).join('')||'<p>No unresolved inventory exceptions.</p>';window.openModal(`<div class="instruction-kicker">OWNER REVIEW</div><h2>Inventory Exceptions</h2><p>Confirm the physical stock and use Correct Stock if the current balance needs adjustment. Resolving an exception never deducts its quantity again.</p><div class="ir-exception-list">${rows}</div><div class="actions"><button class="secondary" id="irExceptionClose">Close</button></div>`);setTimeout(()=>{document.querySelector('#irExceptionClose').onclick=()=>window.closeModal(false);document.querySelectorAll('[data-ir-resolve]').forEach(button=>button.onclick=()=>resolveExceptionDialog(button.dataset.irResolve));document.querySelectorAll('[data-ir-exception-transaction]').forEach(button=>button.onclick=()=>{const entry=(engine.snapshot().exceptions||[]).find(item=>item.id===button.dataset.irExceptionTransaction),id=entry?.origin?.transactionId,t=state.transactions.find(item=>String(item.id)===String(id)),historical=state.history.find(item=>String(item.id)===String(id)),record=t||historical?.reportSnapshot;window.closeModal(true);if(record){window.showScreen?.('orders');window.showTransactionDetails?.(record,{released:!t});}});document.querySelectorAll('[data-ir-exception-history]').forEach(button=>button.onclick=()=>{const entry=(engine.snapshot().exceptions||[]).find(item=>item.id===button.dataset.irExceptionHistory);state.inventoryHistoryProduct=entry?.productId||'';state.inventoryHistoryPackage='';state.inventoryPage='history';window.closeModal(true);renderInventory();});},0);}
  function resolveExceptionDialog(exceptionId){const entry=(engine.snapshot().exceptions||[]).find(item=>item.id===exceptionId);if(!entry||entry.status==='resolved')return;window.openModal(`<div class="instruction-kicker">RESOLVE INVENTORY EXCEPTION</div><h2>${esc(entry.productName||entry.productId)}</h2><p>Unaccounted consumption: <b>${fmt(entry.unaccountedTicks,entry.unit)}</b>. Replenishment alone does not resolve this record. If you corrected stock, reference the physical count and correction here.</p><label for="irExceptionResolutionReason">Resolution reason *</label><textarea id="irExceptionResolutionReason" rows="3"></textarea><label for="irExceptionCorrectionRefs">Related stock correction operation IDs (optional)</label><input id="irExceptionCorrectionRefs" placeholder="Comma-separated operation IDs"><small id="irExceptionResolutionError" class="ir-inline-error" role="alert" hidden>A reason is required.</small><div class="actions"><button class="primary" id="irExceptionResolveConfirm">Resolve exception</button><button class="secondary" id="irExceptionResolveCancel">Cancel</button></div>`);setTimeout(()=>{document.querySelector('#irExceptionResolveCancel').onclick=()=>window.closeModal(false);document.querySelector('#irExceptionResolutionReason').addEventListener('input',event=>{if(event.target.value.trim()){event.target.removeAttribute('aria-invalid');document.querySelector('#irExceptionResolutionError').hidden=true;}});document.querySelector('#irExceptionResolveConfirm').onclick=()=>{const field=document.querySelector('#irExceptionResolutionReason'),reason=field.value.trim(),error=document.querySelector('#irExceptionResolutionError');if(!reason){field.setAttribute('aria-invalid','true');error.hidden=false;field.focus();return;}const linkedOperationIds=document.querySelector('#irExceptionCorrectionRefs').value.split(',').map(value=>value.trim()).filter(Boolean);const result=engine.resolveException(op('exception-resolve',reason),exceptionId,{reason,linkedOperationIds});if(resultToast(result,'Inventory exception resolved')){window.closeModal(true);renderExceptionBadges();renderInventory();}};},0);}
  function renderInventory() {
    const root=document.getElementById('inventoryRedesignRoot'); if(!root)return;
    const nav=document.querySelector('#nav [data-screen="inventory"]');
    if (!engine) { root.innerHTML=`<h2>Inventory migration needs review</h2><p class="notice">${esc(migrationError)}</p><p>Existing inventory has not been replaced. Export a backup before resolving this record.</p>`; if(nav)nav.hidden=false;return; }
    const snap=engine.snapshot(), mode=snap.mode;
    if(nav){nav.hidden=mode==='disabled';nav.style.display=mode==='disabled'?'none':'';}
    if(mode==='disabled'){root.innerHTML='<h2>Inventory disabled</h2><p>Inventory records are retained and read-only in Settings.</p>';return;}
    if(!owner()&&state.inventoryPage==='history')state.inventoryPage='stock';
    const counts=inventorySummary(), query=(document.getElementById('irSearch')?.value||'').trim().toLocaleLowerCase(), category=document.getElementById('irCategory')?.value||'', filter=state.inventoryStatusFilter||'all';
    const expanded=snap.products.filter(p=>document.querySelector(`[data-ir-expand="${CSS.escape(p.id)}"]`)?.getAttribute('aria-expanded')==='true').map(p=>p.id);
    const defs=snap.packageDefinitions, active=snap.products.filter(p=>p.active!==false);
    const categories=[...new Set(active.map(p=>p.category))].sort((a,b)=>a.localeCompare(b));
    const filtered=active.filter(p=>{const status=engine.status(p.id);return (!query||`${p.name} ${p.category}`.toLocaleLowerCase().includes(query))&&(!category||p.category===category)&&(filter==='all'||status===filter);});
    const sort=state.inventorySort||'name-asc';
    filtered.sort((a,b)=>sort==='name-desc'?b.name.localeCompare(a.name):sort==='category'?a.category.localeCompare(b.category)||a.name.localeCompare(b.name):sort==='status'?engine.status(a.id).localeCompare(engine.status(b.id))||a.name.localeCompare(b.name):a.name.localeCompare(b.name));
    const canManage=permission('inventory.receive')||permission('inventory.adjust')||permission('inventory.configure');
    const history=state.inventoryPage==='history';
    const packaged=mode==='packaged';
    root.className=`ir-root ir-mode-${mode} ir-view-${packaged?inventoryView():'basic'}`;
    const view=packaged?inventoryView():'by-product';
    const rows=filtered.flatMap(p=>{
      const b=snap.balances[p.id],q=engine.totalTicks(p.id),status=engine.status(p.id);
      const hasDefs=packaged&&defs.some(d=>d.productId===p.id&&d.active!==false);
      const identity=`<div class="ir-name"><b title="${esc(p.name)}">${esc(p.name)}</b><small>${esc(categoryDisplay(p.category))}</small><span class="ir-status ${status}">${status.replaceAll('-',' ')}</span></div>`;
      const action=canManage?`<button type="button" class="ir-overflow" data-ir-actions="${esc(p.id)}" aria-label="${esc(p.name)} actions">⋮</button>`:'';
      if(!packaged||!hasDefs)return [`<article class="ir-product" data-product-id="${esc(p.id)}"><div class="ir-row ${packaged?'ir-loose-row':''}">${packaged?'<span class="ir-row-spacer"></span>':''}${identity}${packaged?`<span class="ir-package-label">Loose stock</span><span class="ir-count">—</span><span class="ir-opened">${fmt(b.looseTicks,p.baseUnit)}</span>`:''}<b class="ir-total">${fmt(q,p.baseUnit)}</b>${action}</div></article>`];
      if(view==='by-packaging')return [...defs.filter(d=>d.productId===p.id&&d.active!==false).map((d,index)=>{
        const count=b.unopenedCounts[d.id]||0,opened=openedBy(b,d.id),rowTotal=d.sizeTicks*count+opened,preferred=p.preferredPackageId===d.id;
        return `<article class="ir-product ir-packaging-row" data-product-id="${esc(p.id)}" data-package-id="${esc(d.id)}"><div class="ir-row"><span class="ir-row-spacer"></span><div class="ir-name"><b title="${esc(p.name)}">${index===0?esc(p.name):`<span class="ir-secondary-product">↳ ${esc(p.name)}</span>`}</b><small>${esc(categoryDisplay(p.category))} <span class="ir-status ${status}">${status.replaceAll('-',' ')}</span></small></div><span class="ir-package-label">${esc(d.label)} ${preferred?'<em class="ir-default-pill">Default</em>':''}</span><span class="ir-count">${count} ${count===1?'pc':'pcs'}</span><span class="ir-opened">${opened?fmt(opened,p.baseUnit):'—'}</span><b class="ir-total">${fmt(rowTotal,p.baseUnit)}</b>${index===0?action:''}</div></article>`;
      }),...(b.looseTicks>0?[`<article class="ir-product ir-packaging-row ir-loose-row" data-product-id="${esc(p.id)}"><div class="ir-row"><span class="ir-row-spacer"></span><div class="ir-name"><b title="${esc(p.name)}"><span class="ir-secondary-product">↳ ${esc(p.name)}</span></b><small>${esc(categoryDisplay(p.category))} <span class="ir-status ${status}">${status.replaceAll('-',' ')}</span></small></div><span class="ir-package-label">Loose / unclassified</span><span class="ir-count">—</span><span class="ir-opened">${fmt(b.looseTicks,p.baseUnit)}</span><b class="ir-total">${fmt(b.looseTicks,p.baseUnit)}</b></div></article>`]:[])];
      const isExpanded=expanded.includes(p.id), packageRows=defs.filter(d=>d.productId===p.id&&d.active!==false);
      const packageBreakdown=isExpanded?`<div class="ir-breakdown">${packageRows.map(d=>`<div class="ir-breakdown-row"><span>${esc(d.label)} ${p.preferredPackageId===d.id?'<em class="ir-default-pill">Default</em>':''}</span><span>${b.unopenedCounts[d.id]||0} pcs unopened</span><b>${fmt(d.sizeTicks*(b.unopenedCounts[d.id]||0),p.baseUnit)}</b><span>Opened ${openedBy(b,d.id)?fmt(openedBy(b,d.id),p.baseUnit):'—'}</span></div>`).join('')}</div>`:'';
      const unopened=packageRows.reduce((sum,d)=>sum+d.sizeTicks*(b.unopenedCounts[d.id]||0),0),opened=openedBy(b)+b.looseTicks;
      return [`<article class="ir-product" data-product-id="${esc(p.id)}"><div class="ir-row"><button type="button" class="ir-expand" data-ir-expand="${esc(p.id)}" aria-expanded="${isExpanded}" aria-label="Toggle packaging details for ${esc(p.name)}">${isExpanded?'⌄':'›'}</button>${identity}<div class="ir-packages">Unopened ${fmt(unopened,p.baseUnit)}</div><div class="ir-opened">Opened / loose ${fmt(opened,p.baseUnit)}</div><b class="ir-total">${fmt(q,p.baseUnit)}</b>${action}</div>${packageBreakdown}</article>`];
    }).join('');
    const heading=packaged&&view==='by-packaging'?'<div class="ir-table-head"><span class="ir-expander-space"></span><span>Product</span><span>Packaging</span><span class="ir-numeric">Quantity</span><span class="ir-numeric">Opened</span><span class="ir-numeric">Total</span><span aria-hidden="true"></span></div>':packaged?'<div class="ir-table-head"><span class="ir-expander-space"></span><span>Product</span><span>Unopened stock</span><span>Opened stock</span><span class="ir-numeric">Total</span><span aria-hidden="true"></span></div>':'<div class="ir-table-head"><span>Product</span><span class="ir-numeric">Total Stock</span><span aria-hidden="true"></span></div>';
    root.innerHTML=`<header class="ir-heading"><h2>Inventory</h2><div class="ir-heading-actions">${owner()?`<button type="button" class="secondary ir-exception-badge" data-ir-exception-review>⚠ Exceptions ${unresolvedExceptions().length}</button>`:''}${permission('inventory.configure')?'<button type="button" class="primary ir-add" data-ir-add>+ Add Product</button>':''}</div></header>
      <div class="ir-counts" role="group" aria-label="Filter inventory by stock status">${[['all','All',counts.all],['approaching-low','Approaching Low',counts['approaching-low']],['low','Low',counts.low],['out-of-stock','Out of Stock',counts['out-of-stock']]].map(([key,label,n])=>`<button type="button" class="ir-filter ${filter===key?'selected':''}" aria-pressed="${filter===key}" data-ir-filter="${key}">${label} <b>${n}</b></button>`).join('')}</div>
      <div class="ir-toolbar"><input id="irSearch" type="search" aria-label="Search products" placeholder="Search product or category" value="${esc(query)}"><select id="irCategory" aria-label="Filter category"><option value="">All categories</option>${categories.map(c=>`<option value="${esc(c)}" ${category===c?'selected':''}>${esc(categoryDisplay(c))}</option>`).join('')}</select><button type="button" class="ir-tool-button" data-ir-sort aria-label="Sort inventory">${esc(sortLabel())}</button>${packaged?`<div class="ir-presentation-wrap"><button type="button" class="ir-tool-button ir-presentation-button" data-ir-view aria-label="Inventory view: ${view==='by-packaging'?'By Packaging':'By Product'}" aria-expanded="false" title="Inventory view">☷</button><div class="ir-presentation-menu" data-ir-view-menu hidden role="menu"><b>Inventory view</b>${[['by-packaging','By Packaging'],['by-product','By Product']].map(([value,label])=>`<button type="button" role="menuitemradio" aria-checked="${view===value}" data-ir-view-choice="${value}">${label}${view===value?' ✓':''}</button>`).join('')}</div></div>`:''}</div>
      <nav class="ir-tabs" aria-label="Inventory pages"><button type="button" class="${!history?'active':''}" aria-current="${!history?'page':'false'}" data-ir-page="stock">Stock</button>${owner()?`<button type="button" class="${history?'active':''}" aria-current="${history?'page':'false'}" data-ir-page="history">Stock History</button>`:''}</nav>
      <section class="ir-list-panel" aria-label="${history?'Stock History':'Inventory stock'}">${history?`<div class="ir-list-scroll ir-history-scroll">${renderHistory(snap)}</div>`:`<div class="ir-list-scroll">${heading}${rows||'<p class="ir-empty">No stock items match these filters.</p>'}</div>`}</section>`;
    bindInventoryControls();
    renderExceptionBadges();
  }
  function sortLabel(){const s=state.inventorySort||'name-asc';return ({'name-asc':'Name ↑','name-desc':'Name ↓','category':'Category ↑','status':'Stock status'}[s]||'Name ↑');}
  function renderHistory(snap){
    const movements=snap.movements.concat(snap.legacyMovements.map((m,i)=>({...m,id:m.id||`legacy-${i}`,kind:m.kind||'legacy',timestamp:m.timestamp||m.ts,productId:m.productId||m.itemId,quantityDeltaTicks:null,legacy:true}))).filter(m=>(!state.inventoryHistoryProduct||String(m.productId)===String(state.inventoryHistoryProduct))&&(!state.inventoryHistoryPackage||String(m.packageId)===String(state.inventoryHistoryPackage)));
    return `<div class="ir-history-tools"><select id="irMovementProduct" aria-label="Filter history by product"><option value="">All products</option>${snap.products.map(p=>`<option value="${esc(p.id)}" ${state.inventoryHistoryProduct===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select><select id="irMovementFilter" aria-label="Filter movement type"><option value="">All movement types</option>${['opening_balance','replenishment','consumption','package_opening','packaging_reconciliation','stock_adjustment','stock_return','inventory_mode_conversion','package_configured','legacy'].map(v=>`<option value="${v}">${v.replaceAll('_',' ')}</option>`).join('')}</select><input id="irMovementDate" type="date" aria-label="Filter movements by date"></div><div class="ir-history-list">${movements.sort((a,b)=>(b.timestamp||0)-(a.timestamp||0)).map(m=>{const localDate=m.timestamp?`${new Date(m.timestamp).getFullYear()}-${String(new Date(m.timestamp).getMonth()+1).padStart(2,'0')}-${String(new Date(m.timestamp).getDate()).padStart(2,'0')}`:'';const amount=m.quantityDeltaTicks==null?(Number.isFinite(m.qty)?`${m.qty>0?'+':''}${m.qty} ${esc(m.unit||'')}`:'—'):`${m.quantityDeltaTicks>0?'+':''}${fmt(Math.abs(m.quantityDeltaTicks),m.unit||'pc')}`;return `<div class="ir-movement" data-kind="${esc(m.kind||'legacy')}" data-product="${esc(m.productId||'')}" data-date="${localDate}"><time>${m.timestamp?new Date(m.timestamp).toLocaleString():'Historical date unavailable'}</time><b>${esc(snap.products.find(p=>p.id===m.productId)?.name||m.productName||m.productId||'Historical inventory')}</b><span>${esc((m.kind||'movement').replaceAll('_',' '))}</span><span>${amount}</span><small>${esc(m.reason||m.notes||'')}</small><small>${esc(m.actor||'Historical actor unavailable')}</small></div>`}).join('')||'<p>No stock movements yet.</p>'}</div>`;
  }
  window.renderInventory=renderInventory;
  function bindInventoryControls(){
    const root=document.getElementById('inventoryRedesignRoot');
    root.querySelectorAll('[data-ir-filter]').forEach(b=>b.onclick=()=>{state.inventoryStatusFilter=b.dataset.irFilter;renderInventory();});
    root.querySelector('#irSearch')?.addEventListener('input',()=>{const v=root.querySelector('#irSearch').value, sel=root.querySelector('#irCategory').value;renderInventory();const x=document.querySelector('#irSearch');x.value=v;document.querySelector('#irCategory').value=sel;x.focus();x.setSelectionRange(v.length,v.length);});
    root.querySelector('#irCategory')?.addEventListener('change',renderInventory);
    root.querySelector('[data-ir-sort]')?.addEventListener('click',()=>{const opts=['name-asc','name-desc','category','status'],cur=state.inventorySort||'name-asc';state.inventorySort=opts[(opts.indexOf(cur)+1)%opts.length];localStorage.setItem('lndPublicDemo',JSON.stringify(state));renderInventory();});
    root.querySelector('[data-ir-view]')?.addEventListener('click',event=>{const menu=root.querySelector('[data-ir-view-menu]'),button=event.currentTarget,open=menu.hidden;menu.hidden=!open;button.setAttribute('aria-expanded',String(open));});
    root.querySelectorAll('[data-ir-view-choice]').forEach(button=>button.addEventListener('click',()=>{setInventoryView(button.dataset.irViewChoice);renderInventory();}));
    root.querySelectorAll('[data-ir-page]').forEach(b=>b.onclick=()=>{state.inventoryPage=b.dataset.irPage;if(state.inventoryPage!=='history')state.inventoryHistoryProduct='';localStorage.setItem('lndPublicDemo',JSON.stringify(state));renderInventory();});
    root.querySelectorAll('[data-ir-expand]').forEach(b=>b.onclick=()=>{b.setAttribute('aria-expanded',b.getAttribute('aria-expanded')!=='true');renderInventory();});
    root.querySelector('[data-ir-add]')?.addEventListener('click',addProductDialog);
    root.querySelector('[data-ir-exception-review]')?.addEventListener('click',openExceptionReview);
    root.querySelectorAll('[data-ir-actions]').forEach(b=>b.onclick=event=>{event.preventDefault();event.stopPropagation();productMenu(b.dataset.irActions,b);});
    root.querySelector('#irMovementFilter')?.addEventListener('change',filterHistory);
    root.querySelector('#irMovementDate')?.addEventListener('change',filterHistory);
    root.querySelector('#irMovementProduct')?.addEventListener('change',event=>{state.inventoryHistoryProduct=event.target.value;state.inventoryHistoryPackage='';filterHistory();});
  }
  function filterHistory(){const kind=document.querySelector('#irMovementFilter')?.value,date=document.querySelector('#irMovementDate')?.value,product=document.querySelector('#irMovementProduct')?.value;document.querySelectorAll('.ir-movement').forEach(row=>{row.hidden=!!kind&&row.dataset.kind!==kind||!!date&&row.dataset.date!==date||!!product&&row.dataset.product!==product;});}
  function addProductDialog(){if(!permission('inventory.configure'))return;const html=`<div class="ir-product-form"><h2>Add Product</h2><label>Name<input id="irNewName" maxlength="100"></label><label>Category<select id="irNewCategory"><option>Detergent</option><option>Fabcon</option><option>Packaging</option><option>Other</option><option value="custom">Custom category…</option></select></label><label id="irCustomCategoryWrap" hidden>Custom category name<input id="irCustomCategory" maxlength="60"></label><label>Base unit<select id="irNewUnit"><option value="mL">mL</option><option value="g">g</option><option value="pc">pieces</option><option value="serving">servings</option></select></label><label>Current stock / opening balance<input id="irOpeningStock" type="number" min="0" step="0.001" value="0"></label><div class="ir-form-grid"><label>Approaching Low threshold<input id="irApproach" type="number" min="0" step="0.001" value="0"></label><label>Low threshold<input id="irLow" type="number" min="0" step="0.001" value="0"></label><label>Initial usage per load (0 = none)<input id="irUsage" type="number" min="0" step="0.001" value="0"></label><label>Extra serving quantity (mL)<input id="irExtraServing" type="number" min="0" step="0.001" value="40"></label><label>Premium selection surcharge per load (PHP)<input id="irSurcharge" type="number" min="0" step="0.01" value="0"></label></div><label><input id="irAutoUsage" type="checkbox"> Automatically deduct usage per load</label><div class="actions"><button class="primary" id="irCreate">Create product</button><button class="secondary" id="irCancel">Cancel</button></div></div>`;window.openModal(html);const category=document.querySelector('#irNewCategory');let previousCategory=category.value;category.onchange=()=>{document.querySelector('#irCustomCategoryWrap').hidden=category.value!=='custom';const usageInput=document.querySelector('#irUsage'),priorDefault=previousCategory==='Fabcon'?80:previousCategory==='Detergent'?70:0;if(Number(usageInput.value)===0||Number(usageInput.value)===priorDefault)usageInput.value=category.value==='Fabcon'?'80':category.value==='Detergent'?'70':'0';document.querySelector('#irExtraServing').closest('label').hidden=!['Fabcon','Detergent'].includes(category.value);document.querySelector('#irSurcharge').closest('label').hidden=!['Fabcon','Detergent'].includes(category.value);previousCategory=category.value};category.onchange();document.querySelector('#irSurcharge').addEventListener('input',event=>{const extra=document.querySelector('#irExtraServing');if(Number(event.target.value)>0&&Number(extra.value)===40)extra.value=20;else if(Number(event.target.value)<=0&&Number(extra.value)===20)extra.value=40});document.querySelector('#irCreate').onclick=()=>{const name=document.querySelector('#irNewName')?.value.trim(),chosen=category.value,categoryName=chosen==='custom'?document.querySelector('#irCustomCategory')?.value.trim():chosen,baseUnit=document.querySelector('#irNewUnit')?.value,approaching=E.toTicks(document.querySelector('#irApproach')?.value||0),low=E.toTicks(document.querySelector('#irLow')?.value||0),openingStock=E.toTicks(document.querySelector('#irOpeningStock')?.value||0),usage=Number(document.querySelector('#irUsage')?.value||0),extraServing=Number(document.querySelector('#irExtraServing')?.value||0),surcharge=Number(document.querySelector('#irSurcharge')?.value||0);if(!name||!categoryName)return window.toast?.('Product name and category are required');if(approaching===null||low===null||openingStock===null||!Number.isFinite(usage)||usage<0||!Number.isFinite(extraServing)||extraServing<0||!Number.isFinite(surcharge)||surcharge<0)return window.toast?.('Enter valid non-negative quantities');const productId=`product-${crypto.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`}`;const result=engine.addProduct(op('product-create','Initial physical stock counted'),{id:productId,name,category:categoryName,baseUnit,openingStockTicks:openingStock,approachingLowTicks:approaching,lowStockTicks:low,consumption:{usagePerLoad:usage,extraServingQuantity:extraServing,automaticDeduction:document.querySelector('#irAutoUsage')?.checked},pricing:{surchargePerLoad:surcharge}});if(resultToast(result,'Product added')){window.audit?.('INVENTORY_PRODUCT_CREATED','inventory',productId,name);state.inventoryStatusFilter='all';localStorage.setItem('lndPublicDemo',JSON.stringify(state));window.closeModal(true);renderInventory();}};document.querySelector('#irCancel').onclick=()=>window.closeModal(false);}
  function productMenu(productId,anchor){
    if(activeContextMenuAnchor===anchor&&document.getElementById('irContextMenu')){activeContextMenuCleanup?.();return;}
    activeContextMenuCleanup?.();document.getElementById('irContextMenu')?.remove();const product=engine.snapshot().products.find(item=>item.id===productId);if(!product||!anchor)return;
    const snap=engine.snapshot(),packageId=anchor.closest('[data-package-id]')?.dataset.packageId||null,definition=packageId?snap.packageDefinitions.find(item=>item.id===packageId):null,count=definition?(snap.balances[productId]?.unopenedCounts[packageId]||0):0;
    const menu=document.createElement('div');menu.id='irContextMenu';menu.className='ir-context-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label',`${product.name} inventory actions`);
    const item=(key,label,icon,desc='')=>`<button type="button" role="menuitem" data-ir-menu="${key}"><span aria-hidden="true">${icon}</span><span><b>${label}</b>${desc?`<small>${desc}</small>`:''}</span></button>`;
    const entries=[];if(permission('inventory.receive'))entries.push(item('add-stock','Add Stock','＋'));
    if(snap.mode==='packaged'&&(!packageId||count>0)&&snap.packageDefinitions.some(d=>d.productId===productId&&d.active!==false&&(snap.balances[productId]?.unopenedCounts[d.id]||0)>0))entries.push(item('open-package','Open Packaging','📦',packageId?`${definition?.label||'Selected packaging'} · ${count} unopened`:'Choose unopened packaging'));
    if(permission('inventory.adjust')||permission('inventory.reconcile'))entries.push(`<div class="ir-menu-group"><button type="button" aria-haspopup="true" aria-expanded="false" data-ir-submenu="correct"><span>⚖️</span><span><b>Correct Stock</b><small>Choose what is incorrect</small></span><span aria-hidden="true">›</span></button><div class="ir-submenu" data-ir-submenu-panel="correct" hidden>${permission('inventory.reconcile')?item('reconcile','Packaging Breakdown','▤','Total is right; package counts differ'):''}${permission('inventory.adjust')?item('adjust','Actual Stock Quantity','↕','Physical total differs from recorded'):''}</div></div>`);
    if(permission('inventory.configure'))entries.push(`<div class="ir-menu-group"><button type="button" aria-haspopup="true" aria-expanded="false" data-ir-submenu="manage"><span>⚙️</span><span><b>Manage Product</b><small>Product setup and alerts</small></span><span aria-hidden="true">›</span></button><div class="ir-submenu" data-ir-submenu-panel="manage" hidden>${item('edit-product','Edit product details','✎')}${snap.mode==='packaged'?item('manage-packages','Manage packaging sizes','▦'):''}${snap.mode==='packaged'&&snap.packageDefinitions.some(d=>d.productId===productId&&d.active!==false)?item('preferred','Set default packaging','☆'):''}${item('edit-alerts','Configure stock alerts','◉')}${item('archive-product','Archive product','⌫')}</div></div>`);
    if(owner())entries.push(item('history','View History','◷','Movement history for this product'));menu.innerHTML=entries.join('');document.body.append(menu);
    const place=()=>{const rect=anchor.getBoundingClientRect(),box=menu.getBoundingClientRect(),pad=8;let left=Math.min(Math.max(pad,rect.right-box.width),innerWidth-box.width-pad),top=rect.bottom+4;if(top+box.height>innerHeight-pad)top=Math.max(pad,rect.top-box.height-4);menu.style.left=`${left}px`;menu.style.top=`${top}px`;};place();
    const close=()=>{menu.remove();document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',key);window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);if(activeContextMenuCleanup===close)activeContextMenuCleanup=null;if(activeContextMenuAnchor===anchor)activeContextMenuAnchor=null;};activeContextMenuCleanup=close;activeContextMenuAnchor=anchor;const outside=e=>{if(!menu.contains(e.target)&&!anchor.contains(e.target))close();};const key=e=>{if(e.key==='Escape'){close();anchor.focus();}};
    document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',key);window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
    menu.querySelectorAll('[data-ir-submenu]').forEach(button=>button.onclick=()=>{const panel=menu.querySelector(`[data-ir-submenu-panel="${button.dataset.irSubmenu}"]`),open=panel.hidden;menu.querySelectorAll('.ir-submenu').forEach(x=>x.hidden=true);menu.querySelectorAll('[data-ir-submenu]').forEach(x=>x.setAttribute('aria-expanded','false'));panel.hidden=!open;button.setAttribute('aria-expanded',String(open));place();});
    menu.querySelectorAll('[data-ir-menu]').forEach(button=>button.onclick=()=>{const action=button.dataset.irMenu;close();if(action==='add-stock')replenishDialog(product);else if(action==='open-package')openPackageDialog(product,packageId);else if(action==='adjust')adjustDialog(product);else if(action==='reconcile')reconcileDialog(product);else if(action==='edit-product'||action==='edit-alerts'||action==='preferred')configureDialog(product);else if(action==='manage-packages')packageDialog(product);else if(action==='archive-product'){if(engine.totalTicks(product.id)!==0)return window.toast?.('Reconcile stock to zero before archiving');if(window.confirm(`Archive ${product.name}? Product history is retained.`)){const result=engine.archiveProduct(op('archive'),product.id);if(resultToast(result,'Product archived'))renderInventory();}}else if(action==='history'){state.inventoryPage='history';state.inventoryHistoryProduct=product.id;state.inventoryHistoryPackage=packageId||'';localStorage.setItem('lndPublicDemo',JSON.stringify(state));renderInventory();}});
  }
  function simpleDialog(title,fields,submit){window.openModal(`<h2>${esc(title)}</h2>${fields}<div class="actions"><button class="primary" id="irSubmit">Save</button><button class="secondary" id="irCancel">Cancel</button></div>`);setTimeout(()=>{document.querySelector('#irSubmit').onclick=()=>{const required=[...document.querySelectorAll('#genericModalBox [required]')];let invalid=null;for(const field of required){const empty=field.type==='checkbox'?!field.checked:!String(field.value||'').trim();field.setAttribute('aria-invalid',String(empty));let message=field.parentElement?.querySelector('.ir-inline-error');if(empty){invalid=invalid||field;if(!message){message=document.createElement('small');message.className='ir-inline-error';message.setAttribute('role','alert');field.insertAdjacentElement('afterend',message);}message.textContent='This field is required.';}else if(message)message.remove();}if(invalid){invalid.focus();invalid.scrollIntoView({block:'center',behavior:'smooth'});return;}if(submit()===false)return;window.closeModal(true);};document.querySelector('#irCancel').onclick=()=>window.closeModal(false);},0);}
  function replenishDialog(p){const defs=engine.snapshot().packageDefinitions.filter(d=>d.productId===p.id&&d.active!==false);let fields=`<label>Loose quantity (${unitName(p.baseUnit)})<input id="irLoose" type="number" min="0" step="0.001" value="0"></label>`+ (engine.snapshot().mode==='packaged'?defs.map(d=>`<label>${esc(d.label)} received (whole packages)<input data-package-count="${esc(d.id)}" type="number" min="0" step="1" value="0"></label>`).join(''):'');simpleDialog(`Add Stock · ${p.name}`,fields,()=>{const packageCounts={};document.querySelectorAll('[data-package-count]').forEach(x=>packageCounts[x.dataset.packageCount]=Number(x.value)||0);const r=engine.replenish(op('receive', 'Stock received'),p.id,{looseQuantity:Number(document.querySelector('#irLoose').value)||0,packageCounts});if(resultToast(r,'Stock replenished'))renderInventory();else return false;return true;});}
  function adjustDialog(p){const s=engine.snapshot(),b=s.balances[p.id],defs=s.packageDefinitions.filter(d=>d.productId===p.id&&d.active!==false);simpleDialog(`Correct stock · ${p.name}`,`<p>Current: ${fmt(engine.totalTicks(p.id),p.baseUnit)}. Enter physical quantities; this records the actual stock difference.</p><label>Loose quantity<input id="irActualLoose" type="number" min="0" step="0.001" value="${E.fromTicks(b.looseTicks)}"></label>${s.mode==='packaged'?defs.map(d=>`<label>${esc(d.label)} unopened packages<input data-actual-package="${esc(d.id)}" type="number" min="0" step="1" value="${b.unopenedCounts[d.id]||0}"></label><label>${esc(d.label)} opened remaining<input data-actual-opened="${esc(d.id)}" type="number" min="0" step="0.001" value="${E.fromTicks(openedBy(b,d.id))}"></label>`).join(''):''}<label>Reason *<input id="irReason" required></label>`,()=>{const packageCounts={},openedTicksByPackage={};document.querySelectorAll('[data-actual-package]').forEach(x=>packageCounts[x.dataset.actualPackage]=Number(x.value));document.querySelectorAll('[data-actual-opened]').forEach(x=>openedTicksByPackage[x.dataset.actualOpened]=E.toTicks(x.value));const r=engine.adjust(op('adjust',document.querySelector('#irReason').value),p.id,{looseQuantity:Number(document.querySelector('#irActualLoose').value),packageCounts,openedTicksByPackage});if(resultToast(r,'Stock adjusted'))renderInventory();else return false;return true;});}
  function configureDialog(p){
    const usage=typeof p.consumption==='number'?p.consumption:p.consumption?.usagePerLoad||0;
    const defs=engine.snapshot().packageDefinitions.filter(d=>d.productId===p.id&&d.active!==false);
    // Legacy migration preserves category/unit spelling. Normalize only for
    // eligibility; do not rewrite the product or its historical references.
    const categoryKey=String(p.category||'').trim().toLocaleLowerCase();
    const unitKey=String(p.baseUnit||'').trim().toLocaleLowerCase();
    const consumable=['detergent','fabcon','fabric softener','fabric conditioner'].includes(categoryKey)&&unitKey==='ml';
    const extraField=consumable?'<label>Extra serving quantity (mL)<input id="irEditExtraServing" type="number" min="0" step="0.001" value="'+(p.consumption?.extraServingQuantity??40)+'"></label><label>Premium selection surcharge per load (PHP)<input id="irEditSurcharge" type="number" min="0" step="0.01" value="'+(p.pricing?.surchargePerLoad??0)+'"></label>':'';
    const packageField=engine.snapshot().mode==='packaged'?'<label>Preferred packaging<select id="irPreferredPackage"><option value="">No preference</option>'+defs.map(d=>'<option value="'+esc(d.id)+'" '+(p.preferredPackageId===d.id?'selected':'')+'>'+esc(d.label)+'</option>').join('')+'</select></label><small>Used by package-opening policy; opened stock is always consumed FIFO first.</small>':'';
    simpleDialog('Configure '+p.name,'<label>Product name<input id="irEditName" value="'+esc(p.name)+'"></label><label>Category<input id="irEditCategory" value="'+esc(p.category)+'"></label><label>Approaching Low<input id="irEditApproach" type="number" min="0" step="0.001" value="'+E.fromTicks(p.approachingLowTicks)+'"></label><label>Low<input id="irEditLow" type="number" min="0" step="0.001" value="'+E.fromTicks(p.lowStockTicks)+'"></label><label>Initial usage per load<input id="irEditUsage" type="number" min="0" step="0.001" value="'+usage+'"></label>'+extraField+'<label><input id="irEditAuto" type="checkbox" '+(p.consumption?.automaticDeduction?'checked':'')+'> Automatically deduct usage per load</label>'+packageField,()=>{
      const extraInput=document.querySelector('#irEditExtraServing'), surchargeInput=document.querySelector('#irEditSurcharge');
      const extra=extraInput?Number(extraInput.value):p.consumption?.extraServingQuantity;
      const surcharge=surchargeInput?Number(surchargeInput.value):p.pricing?.surchargePerLoad;
      if(!Number.isFinite(extra??0)||(extra??0)<0||!Number.isFinite(surcharge??0)||(surcharge??0)<0){window.toast?.('Enter valid non-negative serving and surcharge values');return false;}
      const r=engine.updateProduct(op('configure','Owner changed product configuration'),p.id,{name:document.querySelector('#irEditName').value,category:document.querySelector('#irEditCategory').value,approachingLowTicks:E.toTicks(document.querySelector('#irEditApproach').value),lowStockTicks:E.toTicks(document.querySelector('#irEditLow').value),consumption:{...p.consumption,usagePerLoad:Number(document.querySelector('#irEditUsage').value)||0,...(extraInput?{extraServingQuantity:extra}:{}),automaticDeduction:document.querySelector('#irEditAuto').checked},pricing:{...p.pricing,...(surchargeInput?{surchargePerLoad:surcharge}:{})},...(engine.snapshot().mode==='packaged'?{preferredPackageId:document.querySelector('#irPreferredPackage').value||null}:{})});
      if(resultToast(r,'Product updated'))renderInventory();else return false;return true;
    });
  }
  function openPackageDialog(p,selectedPackageId=null){
    const snap=engine.snapshot(),balance=snap.balances[p.id],packages=snap.packageDefinitions.filter(d=>d.productId===p.id&&d.active!==false).map(d=>({id:d.id,label:d.label,sizeTicks:d.sizeTicks,count:balance.unopenedCounts[d.id]||0})).filter(d=>d.count>0);
    if(!packages.length)return window.toast?.('No unopened packaging is available for this product.');
    const entries=[{product:p,needTicks:0,requiredTicks:0,openedAvailableTicks:openedBy(balance)+balance.looseTicks,packages,preferredPackageId:p.preferredPackageId||null,suggestedSelection:selectedPackageId?{[selectedPackageId]:1}:{}}];
    const promise=openPackageSelector(entries,{title:`Open packaging · ${p.name}`,intro:'Choose the package you are physically opening. Opening transfers its contents into opened stock and does not change total stock.',manual:true});
    promise.then(answer=>{if(!answer)return;const result=engine.openPackages(op('package-open',answer.reason),p.id,answer.selections[p.id]?.packageCounts||{});if(resultToast(result,'Package contents transferred to opened stock'))renderInventory();});
  }
  function reconcileDialog(p){const balance=engine.snapshot().balances[p.id],defs=engine.snapshot().packageDefinitions.filter(d=>d.productId===p.id&&d.active!==false);simpleDialog(`Reconcile packaging · ${p.name}`,`<p>Total stock remains ${fmt(engine.totalTicks(p.id),p.baseUnit)}. This changes packaging attribution only, not historical consumption.</p><label>Loose / unclassified stock<input id="irReconLoose" type="number" min="0" step="0.001" value="${E.fromTicks(balance.looseTicks)}"></label>${defs.map(d=>`<label>${esc(d.label)} unopened<input data-recon-count="${esc(d.id)}" type="number" min="0" step="1" value="${balance.unopenedCounts[d.id]||0}"></label><label>${esc(d.label)} opened remaining<input data-recon-opened="${esc(d.id)}" type="number" min="0" step="0.001" value="${E.fromTicks(openedBy(balance,d.id))}"></label>`).join('')}<label>Reason *<input id="irReconReason" required></label>`,()=>{const packageCounts={},openedTicksByPackage={};document.querySelectorAll('[data-recon-count]').forEach(x=>packageCounts[x.dataset.reconCount]=Number(x.value));document.querySelectorAll('[data-recon-opened]').forEach(x=>openedTicksByPackage[x.dataset.reconOpened]=E.toTicks(x.value));const r=engine.reconcilePackaging(op('reconcile',document.querySelector('#irReconReason').value),p.id,{looseQuantity:Number(document.querySelector('#irReconLoose').value),packageCounts,openedTicksByPackage});if(resultToast(r,'Packaging reconciled; total unchanged'))renderInventory();else return false;return true;});}
  function packageDialog(p){const defs=engine.snapshot().packageDefinitions.filter(d=>d.productId===p.id);const balance=engine.snapshot().balances[p.id];const html=`<h2>Package sizes · ${esc(p.name)}</h2><p>Package definitions do not change current stock. A size can be archived only after its unopened and opened stock is reconciled.</p><div class="ir-package-definitions">${defs.map(d=>{const remain=(balance.unopenedCounts[d.id]||0)>0||openedBy(balance,d.id)>0;return `<div class="ir-package-definition-row"><span>${esc(d.label)} · ${fmt(d.sizeTicks,p.baseUnit)}${p.preferredPackageId===d.id?' · Default':''}${d.active===false?' · archived':''}</span>${d.active!==false?`<button type="button" data-archive-package="${esc(d.id)}" ${remain?'disabled':''} title="${remain?'Reconcile remaining stock before archiving':'Archive package size'}">Archive</button>`:''}</div>`}).join('')||'<p>No package sizes defined.</p>'}</div><label>Package label<input id="irPackageLabel" maxlength="60" placeholder="e.g. 500 mL bottle"></label><label>Package quantity (${unitName(p.baseUnit)})<input id="irPackageSize" type="number" min="0.001" step="0.001"></label><div class="actions"><button class="primary" id="irPackageSave">Add size</button><button class="secondary" id="irCancel">Close</button></div>`;window.openModal(html);setTimeout(()=>{document.querySelector('#irPackageSave').onclick=()=>{const label=document.querySelector('#irPackageLabel').value.trim(),size=Number(document.querySelector('#irPackageSize').value);if(!label||!(size>0))return window.toast?.('Enter a label and positive package quantity');const id=`package-${crypto.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`}`,r=engine.definePackage(op('package-configure','Package definition added'),p.id,{id,label,size});if(resultToast(r,'Package size added')){window.closeModal(true);renderInventory();}};document.querySelectorAll('[data-archive-package]').forEach(button=>button.onclick=()=>{if(button.disabled)return;const r=engine.archivePackageDefinition(op('package-archive','Owner archived unused package definition'),p.id,button.dataset.archivePackage);if(resultToast(r,'Package definition archived')){window.closeModal(true);renderInventory();}});document.querySelector('#irCancel').onclick=()=>window.closeModal(false);},0);}
  function ensureMaintenanceSettings(){
    const tabs=document.getElementById('settingsTabs'),systemTab=tabs?.querySelector('[data-settings-tab="system"]'),systemPanel=document.querySelector('[data-settings-panel="system"]');
    if(!tabs||!systemPanel)return;
    if(!tabs.querySelector('[data-settings-tab="inventory"]')){const tab=document.createElement('button');tab.className='settings-tab';tab.dataset.settingsTab='inventory';tab.setAttribute('role','tab');tab.textContent='Inventory';tabs.insertBefore(tab,systemTab||null);}
    let panel=document.querySelector('[data-settings-panel="inventory"]');
    if(!panel){panel=document.createElement('div');panel.className='settings-panel';panel.dataset.settingsPanel='inventory';systemPanel.after(panel);}
    const modeCard=document.getElementById('inventoryModeSettings');if(modeCard&&modeCard.parentElement!==panel)panel.prepend(modeCard);
    let resetCard=document.getElementById('inventoryMaintenanceActions');
    if(!resetCard){resetCard=document.createElement('div');resetCard.id='inventoryMaintenanceActions';resetCard.className='card section';resetCard.innerHTML='<h3>Inventory maintenance</h3><p class="section-desc">Use these owner-only actions when preparing a clean inventory for shop operations. Download and verify a full backup saved off this device before continuing.</p><div class="notice" id="inventoryResetSetupNotice" role="status" hidden></div><div class="actions"><button class="secondary" id="resetInventoryStock">Reset Stock Quantities</button><button class="secondary danger" id="resetInventoryConfiguration">Reset Inventory Configuration</button></div><p class="section-desc">Stock reset keeps products and settings, but sets all balances and package counts to zero. Configuration reset archives active products and package definitions, clears matching defaults, and pauses automatic deductions. Orders, payments, customers, service pricing and unrelated settings are preserved.</p>';
      panel.append(resetCard);
      document.getElementById('resetInventoryStock').onclick=()=>resetInventory('stock');
      document.getElementById('resetInventoryConfiguration').onclick=()=>resetInventory('configuration');
    }
    if(typeof window.initSettingsTabs==='function')window.initSettingsTabs();
  }
  function resetInventoryBackup(){
    const stamp=new Date().toISOString();
    const backupData=window.LND_RELEASE_CONFIG?.authenticationEnabled===true
      ? (typeof window.lndCredentialFreeState==='function'?window.lndCredentialFreeState(state):(()=>{throw Error('Credential-safe backup export is unavailable')})())
      : structuredClone(state);
    if(typeof save==='function')save();else localStorage.setItem('lndPublicDemo',JSON.stringify(state));
    const payload={app:'Laba Nice Day Demo',appVersion:window.__lndCandidateVersion?.replace(/^v/,'')||'16.5.13',schemaVersion:state.schemaVersion||1,exportedAt:stamp,data:backupData};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=`laba-nice-day-pre-inventory-reset-${stamp.replace(/[:.]/g,'-')}.json`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    window.audit?.('INVENTORY_RESET_BACKUP_EXPORTED','inventory','inventory',`Full application backup download requested before inventory reset · ${stamp}`);
  }
  async function resetInventory(kind){
    if(!canResetInventory())return window.toast?.('Owner or System Administrator access is required');
    if(!engine)return window.toast?.('Inventory is unavailable');
    if(kind==='configuration'&&typeof cart!=='undefined'&&Object.values(cart||{}).some(quantity=>Number(quantity)>0))return window.toast?.('Finish or clear the current New Order draft before resetting inventory configuration');
    const config=kind==='configuration',snap=engine.snapshot(),active=snap.products.filter(product=>product.active!==false&&!product.archived),packages=snap.packageDefinitions.filter(definition=>definition.active!==false);
    if(config){const clearing=new Set(active.map(product=>product.id));for(const transaction of state.transactions||[])for(const load of transaction.loads||[]){if(['applied','applied_with_exception','skipped'].includes(load.inventoryDeduction?.status))continue;const references=[...(load.inventoryPlan||[]).map(line=>line.productId),...Object.values(load.consumables||{})].filter(value=>value&&!['customer','shop'].includes(String(value)));if(references.some(productId=>clearing.has(String(productId))))return window.toast?.(`Complete, cancel or amend active order #${transaction.id} before resetting its inventory configuration`);}}
    const phrase=config?'RESET INVENTORY CONFIGURATION':'RESET STOCK QUANTITIES',title=config?'Reset Inventory Configuration':'Reset Stock Quantities';
    const confirmation=window.openModal(`<div class="instruction-kicker">OWNER INVENTORY MAINTENANCE</div><h2>${title}?</h2><p>${config?`This will archive ${active.length} active products and deactivate ${packages.length} package definitions while retaining stock history and historical references.`:'This will set all product balances and unopened package counts to zero while keeping products, settings and history.'}</p><p>Orders, payments, customers, service prices and unrelated settings are preserved. Create a full JSON backup and verify it is saved off this device before confirming.</p><div class="actions"><button class="secondary" id="irResetDownload">Download full JSON backup</button><span id="irResetBackupDone" role="status" hidden>Backup downloaded</span></div><label class="setting-switch"><span><b>Off-device backup verified</b><small>Confirm that you saved the downloaded backup somewhere outside this device.</small></span><input id="irResetBackupAck" type="checkbox" disabled></label><div class="field"><label for="irResetReason">Reason *</label><textarea id="irResetReason" rows="2" placeholder="e.g. Preparing inventory for shop opening"></textarea></div><div class="field"><label for="irResetPhrase">Type ${esc(phrase)} to confirm</label><input id="irResetPhrase" autocomplete="off"></div><div class="actions"><button class="primary danger" id="irResetConfirm" disabled>Confirm reset</button><button class="secondary" id="irResetCancel">Cancel</button></div>`);
    setTimeout(()=>{
      const download=document.getElementById('irResetDownload'),ack=document.getElementById('irResetBackupAck'),reason=document.getElementById('irResetReason'),typed=document.getElementById('irResetPhrase'),confirm=document.getElementById('irResetConfirm');let backedUp=false;
      const refresh=()=>{confirm.disabled=!(backedUp&&ack.checked&&typed.value===phrase)};
      download.onclick=()=>{try{resetInventoryBackup();backedUp=true;ack.disabled=false;document.getElementById('irResetBackupDone').hidden=false;refresh()}catch(error){window.toast?.(`Backup could not be created: ${error.message}`)}};
      [ack,typed].forEach(element=>element.addEventListener('input',refresh));ack.addEventListener('change',refresh);
      confirm.onclick=()=>{if(confirm.disabled)return;if(!reason.value.trim()){reason.setAttribute('aria-invalid','true');let message=document.getElementById('irResetReasonError');if(!message){message=document.createElement('small');message.id='irResetReasonError';message.className='ir-inline-error';message.setAttribute('role','alert');reason.insertAdjacentElement('afterend',message);}message.textContent='A reason is required.';reason.focus();return;}window.closeModal({reason:reason.value.trim(),backupAcknowledged:ack.checked,phrase:typed.value})};
      document.getElementById('irResetCancel').onclick=()=>window.closeModal(null);
    },0);
    const answer=await confirmation;if(!answer)return;
    if(!canResetInventory()||!answer.backupAcknowledged||answer.phrase!==phrase||!answer.reason)return window.toast?.('Inventory reset confirmation is incomplete');
    const grant=await window.lndFreshApproval?.('inventory.reset',`Re-authenticate to ${title.toLowerCase()}`);if(!grant||grant.actorId!==window.currentUser?.()?.id||!canResetInventory())return window.toast?.('Inventory reset was not authorized');
    const operation=op(config?'inventory-reset-configuration':'inventory-reset-stock',answer.reason);
    operation.action=config?'inventory.resetConfiguration':'inventory.resetStock';
    operation.authorization={actorId:grant.actorId,approverId:grant.approverId};
    window.lndRecordApproval?.(grant,config?'INVENTORY_CONFIGURATION_RESET':'INVENTORY_STOCK_QUANTITIES_RESET');
    const result=config?engine.resetInventoryConfiguration(operation):engine.resetStockQuantities(operation);
    if(resultToast(result,config?'Inventory configuration archived safely; automatic deductions are paused':'Stock quantities reset; product settings and history remain')){applyInventoryModeVisibility();renderInventory();settingsRender();}
  }
  function settingsRender(){const select=document.getElementById('inventoryModeSelect'),auto=document.getElementById('inventoryAutoDeduct'),help=document.getElementById('inventoryModeHelp'),card=document.getElementById('inventoryModeSettings'),hist=document.getElementById('disabledInventoryHistory');if(!select)return;ensureMaintenanceSettings();const panel=document.querySelector('[data-settings-panel="inventory"]'),maintenance=document.getElementById('inventoryMaintenanceActions');let diagnostic=document.getElementById('inventorySettingsDiagnostic');if(!diagnostic&&panel){diagnostic=document.createElement('div');diagnostic.id='inventorySettingsDiagnostic';diagnostic.className='notice';diagnostic.setAttribute('role','alert');panel.prepend(diagnostic)}if(!engine){if(card)card.hidden=true;if(maintenance)maintenance.hidden=true;if(diagnostic){diagnostic.hidden=false;diagnostic.textContent=`Inventory could not be loaded: ${migrationError||'saved inventory needs review'}. Existing data was not replaced. Export a backup before seeking repair.`}return}if(diagnostic)diagnostic.hidden=true;card.hidden=!permission('inventory.configure');select.value=engine.snapshot().mode;auto.checked=engine.snapshot().automaticDeduction;auto.disabled=!permission('inventory.configure')||select.value==='disabled'||engine.snapshot().configurationNeedsSetup===true;if(help)help.textContent=engine.snapshot().configurationNeedsSetup?'Inventory setup is incomplete. Add products and choose active detergent or fabcon defaults in Settings → Services before automatic deductions can be re-enabled.':select.value==='disabled'?'Inventory is disabled. Data and Stock History are preserved read-only.':'Inventory mode is independent of order and machine tracking settings.';const setupNotice=document.getElementById('inventoryResetSetupNotice');if(setupNotice){setupNotice.hidden=!engine.snapshot().configurationNeedsSetup;setupNotice.textContent='Automatic deductions are paused. Add products, select at least one active default in Settings → Services, then enable automatic deductions here.'}const resetStock=document.getElementById('resetInventoryStock'),resetConfig=document.getElementById('resetInventoryConfiguration');if(resetStock)resetStock.hidden=!canResetInventory();if(resetConfig)resetConfig.hidden=!canResetInventory();ensurePolicyControl();select.onchange=()=>{if(!permission('inventory.configure'))return;const r=engine.setMode(op('mode-change'),select.value);if(!resultToast(r,'Inventory mode updated'))select.value=engine.snapshot().mode;applyInventoryModeVisibility();renderInventory();settingsRender();};auto.onchange=()=>{if(!permission('inventory.configure'))return;const r=engine.configure(op('deduction-policy'),{automaticDeduction:auto.checked});if(!resultToast(r,'Automatic deduction setting saved'))auto.checked=engine.snapshot().automaticDeduction;settingsRender();renderInventory();};if(hist){hist.hidden=select.value!=='disabled';if(!hist.hidden)hist.innerHTML=`<h4>Inventory records (read only)</h4>${engine.snapshot().products.map(p=>`<div class="cartrow"><span>${esc(p.name)}</span><b>${fmt(engine.totalTicks(p.id),p.baseUnit)}</b></div>`).join('')}<h4 class="section">Stock History</h4>${renderHistory(engine.snapshot())}<p class="inv-sub">No stock, package, or movement changes are allowed while inventory is disabled.</p>`;}}
  const originalSupplySettingsRender=window.renderSupplyConfig;
  if(typeof originalSupplySettingsRender==='function')window.renderSupplyConfig=function(...args){
    const rendered=originalSupplySettingsRender.apply(this,args);
    if(!engine?.snapshot().configurationNeedsSetup)return rendered;
    for(const kind of ['detergent','fabcon']){
      const select=document.getElementById(kind==='detergent'?'defaultDetergent':'defaultFabcon');if(!select)continue;
      const activeProducts=engine.snapshot().products.filter(product=>product.active!==false&&!product.archived&&String(product.category).trim().toLocaleLowerCase()===kind);
      select.innerHTML=`<option value="">Select active ${kind} default</option>${activeProducts.map(product=>`<option value="${esc(product.id)}">${esc(product.name)}</option>`).join('')}`;
      select.value=state.inventory?.defaults?.[kind]||'';
      if(select.dataset.irSetupBound==='1')continue;
      select.dataset.irSetupBound='1';const old=select.onchange;
      select.onchange=function(event){old?.call(this,event);setTimeout(()=>{
        if(!engine?.snapshot().configurationNeedsSetup)return;
        const mappings={detergent:state.inventory?.defaults?.detergent||'',fabcon:state.inventory?.defaults?.fabcon||''};
        const completion=engine.completeConfiguration({...op('inventory-setup-complete','Active consumable defaults configured'),action:'inventory.setupComplete'},mappings);
        if(resultToast(completion,'Active inventory mapping saved. Automatic deductions can now be enabled.'))settingsRender();
      },0)};
    }
    return rendered;
  };
  function ensurePolicyControl(){const card=document.getElementById('inventoryModeSettings');if(!card)return;let wrap=document.getElementById('irPackagePolicyWrap');if(!wrap){wrap=document.createElement('label');wrap.className='setting-switch';wrap.id='irPackagePolicyWrap';wrap.innerHTML='<span><b>Package opening</b><small>Opened stock is used FIFO first. Choose how new packages are selected.</small></span><select id="irPackagePolicy"><option value="always-confirm">Always confirm</option><option value="remember-preferred">Remember preferred packaging</option><option value="fully-automatic">Fully automatic</option></select>';card.append(wrap);}const field=wrap.querySelector('select');field.value=engine.snapshot().packageOpeningPolicy;wrap.hidden=engine.snapshot().mode!=='packaged'||!permission('inventory.configure');field.onchange=()=>{if(!permission('inventory.configure'))return;const r=engine.configure(op('package-policy'),{packageOpeningPolicy:field.value});if(!resultToast(r,'Package-opening policy saved'))field.value=engine.snapshot().packageOpeningPolicy;};}
  function applyInventoryModeVisibility(){const mode=engine?.snapshot().mode,nav=document.querySelector('#nav [data-screen="inventory"]'),screen=document.getElementById('inventory');if(nav){nav.hidden=mode==='disabled';nav.style.display=mode==='disabled'?'none':'';}if(mode==='disabled'&&screen?.classList.contains('active'))window.showScreen?.('servicesAdmin');}
  const modeSelect=document.getElementById('inventoryModeSelect');
  if(modeSelect&&!modeSelect.dataset.irEngineBound){modeSelect.dataset.irEngineBound='1';modeSelect.addEventListener('change',event=>{event.stopImmediatePropagation();if(!permission('inventory.configure')){modeSelect.value=engine.snapshot().mode;return;}const result=engine.setMode(op('mode-change'),modeSelect.value);if(!resultToast(result,'Inventory mode updated'))modeSelect.value=engine.snapshot().mode;applyInventoryModeVisibility();renderInventory();settingsRender();},true);}
  const autoSelect=document.getElementById('inventoryAutoDeduct');
  if(autoSelect&&!autoSelect.dataset.irEngineBound){autoSelect.dataset.irEngineBound='1';autoSelect.addEventListener('change',event=>{event.stopImmediatePropagation();if(!permission('inventory.configure')){autoSelect.checked=engine.snapshot().automaticDeduction;return;}const result=engine.configure(op('deduction-policy'),{automaticDeduction:autoSelect.checked});if(!resultToast(result,'Automatic deduction setting saved'))autoSelect.checked=engine.snapshot().automaticDeduction;renderInventory();},true);}
  const previousRenderAll=window.renderAll;
  if(typeof previousRenderAll==='function')window.renderAll=function(...args){const result=previousRenderAll.apply(this,args);settingsRender();applyInventoryModeVisibility();return result;};
  const priorDashboard=window.renderDashboard;if(typeof priorDashboard==='function')window.renderDashboard=function(...args){const result=priorDashboard.apply(this,args);renderExceptionBadges();return result;};
  const oldPlan=window.buildInventoryPlan;
  window.buildInventoryPlan=function(load){return oldPlan?oldPlan(load):[];};
  window.lndInventoryEngineV2={engine:()=>engine,model:()=>engine?.snapshot(),migrateLegacyInventory:E.migrateLegacyInventory};
  window.applyInventoryDeduction=function(load,trigger='stage_start',resume=null){
    if(!load||!engine)return{status:'pending',error:migrationError};
    if(load.inventoryTrigger&&load.inventoryTrigger!==trigger)return{status:'not-trigger'};
    if(['applied','applied_with_exception'].includes(load.inventoryDeduction?.status))return{status:load.inventoryDeduction.status,duplicate:true};
    if(load.inventoryDeduction?.status==='skipped')return{status:'skipped',duplicate:true};
    const lines=Array.isArray(load.inventoryPlan)&&load.inventoryPlan.length?load.inventoryPlan:window.buildInventoryPlan(load);
    if(!lines.length){load.inventoryDeduction={id:`${load.id}:consumption`,status:'skipped',trigger,at:Date.now()};return{status:'skipped'};}
    const aliases={ml:'mL',g:'g',gram:'g',grams:'g',pc:'pc',pcs:'pc',piece:'pc',pieces:'pc',serving:'serving',servings:'serving'};
    const productsById=new Map(engine.snapshot().products.map(product=>[product.id,product]));
    const incompatible=lines.find(line=>{if(!line.unit)return false;const product=productsById.get(line.productId);const unit=aliases[String(line.unit).toLocaleLowerCase()]||line.unit;return !product||unit!==product.baseUnit;});
    if(incompatible){const product=productsById.get(incompatible.productId);const error=`Consumption unit ${incompatible.unit} does not match ${product?.baseUnit||'a configured product unit'}`;load.inventoryDeduction={id:`${load.id}:consumption`,status:'pending',trigger,plan:structuredClone(lines),lastError:error};return{status:'pending',error};}
    const plan=lines.map(line=>({productId:line.productId,quantity:line.quantity??line.qty}));
    const context={load,trigger,plan};consumptionContext=context;
    let result;
    try{result=engine.consume({operationId:load.inventoryDeduction?.id||`${load.id}:consumption`,actor:actor(),related:{loadId:load.id,transactionId:window.txnForLoad?.(load)?.id,stage:trigger},reason:`Load #${load.id} · ${trigger}`},plan,load.inventoryPackageSelections||null,{physicalStockConfirmed:load.inventoryExceptionConfirmed===true,packagingObservations:load.inventoryPackagingObservations||{}});}
    catch(error){result={ok:false,code:'PERSIST_FAILED',message:error.message};}
    finally{consumptionContext=null;}
    if(result.status==='selection-required'){load.inventoryDeduction={id:`${load.id}:consumption`,status:'pending',trigger,plan:structuredClone(lines),selectionRequired:result.deficits};requestPackageSelection(load,trigger,plan,result.deficits,resume);return{status:'pending',missing:result.deficits};}
    if(!result.ok){if(result.code==='INSUFFICIENT_STOCK'&&load.inventoryExceptionConfirmed!==true){showStockExceptionDialog([load],()=>{load.inventoryExceptionConfirmed=true;if(trigger==='confirm_order')window.applyInventoryDeduction(load,trigger);else if(typeof resume==='function')resume();else window.startStageWithoutMachine?.(load,'W');},()=>{});return{status:'pending',exceptionConfirmation:true};}load.inventoryDeduction={id:`${load.id}:consumption`,status:'pending',trigger,plan:structuredClone(lines),lastError:result.message||result.code};return{status:'pending',error:result.message||result.code,missing:result.code==='INSUFFICIENT_STOCK'?[{productId:result.productId}]:[]};}
    if(result.status==='applied_with_exception')load.inventoryExceptionConfirmed=false;if(result.packageOpenings?.length)window.toast?.(`Opened ${result.packageOpenings.map(item=>item.label).join(', ')} for this load.`);
    return{status:result.status,duplicate:result.duplicate};
  };
  function shortageRows(loads){const rows=new Map(),snap=engine.snapshot();for(const load of loads){const lines=load.inventoryPlan?.length?load.inventoryPlan:window.buildInventoryPlan?.(load)||[];for(const line of lines){const product=snap.products.find(p=>p.id===line.productId);if(!product)continue;const required=E.toTicks(line.quantity??line.qty);if(!Number.isSafeInteger(required))continue;const row=rows.get(product.id)||{product,requiredTicks:0};row.requiredTicks+=required;rows.set(product.id,row);}}return [...rows.values()].map(row=>({...row,availableTicks:engine.totalTicks(row.product.id)||0,shortageTicks:Math.max(0,row.requiredTicks-(engine.totalTicks(row.product.id)||0))})).filter(row=>row.shortageTicks>0);}
  function showStockExceptionDialog(loads,onConfirm,onCancel){const shortages=shortageRows(loads);if(!shortages.length){onConfirm?.();return;}const captured=shortages.map(row=>`${row.product.id}:${row.availableTicks}:${row.requiredTicks}`).join('|');const content=`<div class="instruction-kicker">INVENTORY CHECK</div><h2>Check Available Stock</h2><p>The recorded stock is insufficient for this order. Please check the actual stock before continuing.</p><div class="ir-shortage-list">${shortages.map(row=>`<div class="ir-shortage-row"><b>${esc(row.product.name)}</b><span>Required: ${fmt(row.requiredTicks,row.product.baseUnit)}</span><span>Recorded available: ${fmt(row.availableTicks,row.product.baseUnit)}</span><strong>Shortage: ${fmt(row.shortageTicks,row.product.baseUnit)}</strong>${row.product.preferredPackageId?`<small>Default packaging: ${esc(engine.snapshot().packageDefinitions.find(d=>d.id===row.product.preferredPackageId)?.label||'Unavailable')} · ${engine.snapshot().balances[row.product.id]?.unopenedCounts[row.product.preferredPackageId]||0} unopened</small>`:''}${engine.snapshot().mode==='packaged'?`<label class="ir-observation">Packaging physically used (optional)<select data-ir-observed-package="${esc(row.product.id)}"><option value="">Not recorded</option>${engine.snapshot().packageDefinitions.filter(def=>def.productId===row.product.id&&def.active!==false).map(def=>`<option value="${esc(def.id)}">${esc(def.label)}</option>`).join('')}</select></label>`:''}</div>`).join('')}</div><label class="ir-physical-confirm"><input id="irPhysicalStockConfirmed" type="checkbox"> I checked the actual stock and there is enough for this order.</label><p id="irPhysicalStockError" role="alert" hidden>Confirm that physical stock is available before continuing.</p><div class="actions"><button class="secondary" id="irStockBack">${loads.some(load=>load.inventoryTrigger==='confirm_order')?'Back to Order':'Cancel'}</button><button class="primary" id="irStockContinue" disabled>Confirm &amp; Continue</button></div>`;
    window.openModal(content);setTimeout(()=>{const check=document.querySelector('#irPhysicalStockConfirmed'),button=document.querySelector('#irStockContinue');check?.addEventListener('change',()=>button.disabled=!check.checked);document.querySelector('#irStockBack').onclick=()=>{window.closeModal(false);onCancel?.();};button.onclick=()=>{if(!check.checked){document.querySelector('#irPhysicalStockError').hidden=false;return;}const current=shortageRows(loads),signature=current.map(row=>`${row.product.id}:${row.availableTicks}:${row.requiredTicks}`).join('|');if(signature!==captured){window.closeModal(false);showStockExceptionDialog(loads,onConfirm,onCancel);return;}const observations={};document.querySelectorAll('[data-ir-observed-package]').forEach(select=>{if(select.value)observations[select.dataset.irObservedPackage]={packageId:select.value,observation:'attendant_physical_stock_check'};});for(const load of loads)load.inventoryPackagingObservations={...(load.inventoryPackagingObservations||{}),...observations};window.closeModal(true);onConfirm?.();};},0);}
  window.confirmInventoryShortages=async function(loads){const snapshot=engine.snapshot();if(snapshot.mode==='disabled'||!snapshot.automaticDeduction)return true;const shortages=shortageRows(loads);if(!shortages.length)return true;return await new Promise(resolve=>showStockExceptionDialog(loads,()=>{loads.forEach(load=>load.inventoryExceptionConfirmed=true);resolve(true);},()=>resolve(false)));};
  window.confirmInventoryPackageOpenings=async function(loads){
    const snapshot=engine.snapshot();if(snapshot.mode!=='packaged'||!snapshot.automaticDeduction)return true;
    const needs=new Map();for(const load of loads)for(const line of load.inventoryPlan||[]){const product=snapshot.products.find(item=>item.id===line.productId),qty=E.toTicks(line.qty??line.quantity);if(!product||!Number.isSafeInteger(qty))continue;const entry=needs.get(product.id)||{product,requiredTicks:0};entry.requiredTicks+=qty;needs.set(product.id,entry);}
    const deficits=[],automaticSelections={};
    for(const entry of needs.values()){
      const balance=snapshot.balances[entry.product.id],opened=balance.looseTicks+(balance.openedLots||[]).reduce((sum,lot)=>sum+lot.quantityTicks,0),recordedUse=Math.min(entry.requiredTicks,engine.totalTicks(entry.product.id)||0),need=Math.max(0,recordedUse-opened);if(!need)continue;
      const packages=snapshot.packageDefinitions.filter(item=>item.productId===entry.product.id&&item.active!==false).map(item=>({id:item.id,label:item.label,sizeTicks:item.sizeTicks,count:balance.unopenedCounts[item.id]||0})).filter(item=>item.count>0);if(!packages.length)continue;
      const preferred=packages.find(item=>item.id===entry.product.preferredPackageId),suggestion=E.selectPackages(packages,need);let selected=null;
      if(!suggestion.ok&&loads.some(load=>load.inventoryExceptionConfirmed===true))continue;
      if(snapshot.packageOpeningPolicy==='remember-preferred'&&preferred){const count=Math.ceil(need/preferred.sizeTicks);if(count<=preferred.count)selected={[preferred.id]:count};}
      if(selected){automaticSelections[entry.product.id]={packageCounts:selected,remember:false};continue;}
      deficits.push({...entry,openedAvailableTicks:opened,needTicks:need,packages,preferredPackageId:entry.product.preferredPackageId||null,suggestedSelection:snapshot.packageOpeningPolicy==='remember-preferred'?{}:(suggestion.ok?suggestion.selection:{}),policy:snapshot.packageOpeningPolicy});
    }
    if(!deficits.length){if(Object.keys(automaticSelections).length)loads[0].inventoryPackageSelections=automaticSelections;return true;}
    const picked=await openPackageSelector(deficits,{title:'Which package are you opening?',intro:'Opened stock is used first. Choose the package or packages you will physically open for this order. Review the suggested plan; nothing changes until the order is confirmed.'});
    if(!picked)return false;loads[0].inventoryPackageSelections={...automaticSelections,...picked};
    if(snapshot.packageOpeningPolicy==='remember-preferred')for(const entry of deficits)if(!entry.product.preferredPackageId&&picked[entry.product.id]?.remember){};
    return true;
  };
  function requestPackageSelection(load,trigger,plan,deficits,resume=null){
    if(load.inventoryDeduction?.selectionPromptOpen)return;
    load.inventoryDeduction.selectionPromptOpen=true;const snap=engine.snapshot();
    const entries=deficits.map(deficit=>{const product=snap.products.find(p=>p.id===deficit.productId),balance=snap.balances[deficit.productId]||{looseTicks:0,openedLots:[],unopenedCounts:{}};return{...deficit,product,openedAvailableTicks:balance.looseTicks+(balance.openedLots||[]).reduce((sum,lot)=>sum+lot.quantityTicks,0),preferredPackageId:deficit.preferredPackageId||product?.preferredPackageId||null,suggestedSelection:snap.packageOpeningPolicy==='remember-preferred'?{}:(deficit.suggestedSelection||{}),requiredTicks:plan.filter(line=>line.productId===deficit.productId).reduce((sum,line)=>sum+(E.toTicks(line.quantity??line.qty)||0),0)};});
    openPackageSelector(entries,{title:'Which package are you opening?',intro:'There is not enough opened stock for this load. Choose the package or packages you will physically open. Nothing is recorded until you confirm.'}).then(answer=>{
      if(!answer){load.inventoryDeduction.selectionPromptOpen=false;load.inventoryExceptionConfirmed=false;load.inventoryPackagingObservations=null;return;}
      load.inventoryDeduction.selectionPromptOpen=false;
      if(typeof resume==='function'){load.inventoryPackageSelections=answer;resume();window.renderAll?.();return;}
      consumptionContext={load,trigger,plan:plan.map(line=>({productId:line.productId,quantity:E.fromTicks(E.toTicks(line.quantity??line.qty))}))};let result;
      try{result=engine.consume({operationId:load.inventoryDeduction.id,actor:actor(),related:{loadId:load.id,transactionId:window.txnForLoad?.(load)?.id,stage:trigger},reason:`Load #${load.id} · ${trigger}`},plan,answer,{physicalStockConfirmed:load.inventoryExceptionConfirmed===true,packagingObservations:load.inventoryPackagingObservations||{}});}finally{consumptionContext=null;}
      if(result.ok){window.toast?.('Package opening and stock consumption were recorded.');window.renderAll?.();}else window.toast?.(result.message||'Select enough available packages.');
    });
  }
  window.applyOrderInventoryConsumption=function(transaction){const loads=(transaction?.loads||[]).filter(load=>load.inventoryTrigger==='confirm_order');if(!loads.length)return{status:'not-trigger'};if(loads.every(load=>['applied','applied_with_exception','skipped'].includes(load.inventoryDeduction?.status)))return{status:'already-applied',duplicate:true};const combined=new Map();for(const load of loads)for(const line of load.inventoryPlan||[]){const quantity=E.toTicks(line.qty??line.quantity);if(!Number.isSafeInteger(quantity)||quantity<=0)continue;const existing=combined.get(line.productId)||{productId:line.productId,quantityTicks:0};existing.quantityTicks+=quantity;combined.set(line.productId,existing);}if(!combined.size){for(const load of loads)load.inventoryDeduction={id:`order:${transaction.id}:inventory-consumption`,status:'skipped',trigger:'confirm_order',plan:[],deductedPlan:[],appliedAt:null};return{status:'skipped'};}const plan=[...combined.values()],selections=loads.find(load=>load.inventoryPackageSelections)?.inventoryPackageSelections||null,operationId=`order:${transaction.id}:inventory-consumption`;consumptionContext={loads,trigger:'confirm_order',plan};let result;try{result=engine.consume({operationId,actor:actor(),related:{transactionId:transaction.id,loadIds:loads.map(load=>String(load.id)),stage:'confirm_order'},reason:`Order #${transaction.id} · confirm_order`},plan,selections,{physicalStockConfirmed:loads.some(load=>load.inventoryExceptionConfirmed===true),packagingObservations:Object.assign({},...loads.map(load=>load.inventoryPackagingObservations||{}))});}catch(error){result={ok:false,code:'PERSIST_FAILED',message:error.message};}finally{consumptionContext=null;}if(!result.ok){for(const load of loads)load.inventoryDeduction={id:operationId,status:'pending',trigger:'confirm_order',plan:structuredClone(load.inventoryPlan||[]),lastError:result.message||result.code};return{status:'pending',error:result.message||result.code};}for(const load of loads)load.inventoryPackageSelections=null;if(result.packageOpenings?.length)window.toast?.(`Package opened for ${result.packageOpenings.map(item=>engine.snapshot().products.find(p=>p.id===item.productId)?.name||item.label).join(', ')}.`);return{status:result.status,exceptions:result.exceptions||[]};};
  const baseStage=window.__lndInventoryBaseStartStage,baseAssign=window.__lndInventoryBaseAssignMachine;
  function restoreStage(load,before){for(const key of ['machine','activeCycle','nextCycle','stage','startedAt','queuedAt','priority']){if(before[key]===undefined)delete load[key];else load[key]=before[key];}}
  if(typeof baseStage==='function')window.startStageWithoutMachine=function(load,prefix,silent=false){
    if(prefix!=='W'||load?.inventoryTrigger==='confirm_order')return baseStage(load,prefix,silent);
    if((window.availableStageSlots?.(prefix)||0)<=0)return baseStage(load,prefix,silent);
    const before={machine:load.machine,activeCycle:load.activeCycle,nextCycle:load.nextCycle,stage:load.stage,startedAt:load.startedAt,queuedAt:load.queuedAt,priority:load.priority};
    const started=baseStage(load,prefix,true);if(!started)return false;
    const deduction=window.applyInventoryDeduction(load,'stage_start',()=>window.startStageWithoutMachine(load,prefix,silent));
    if(deduction.status==='pending'){restoreStage(load,before);window.save?.();return false;}
    window.save?.();if(!silent)window.toast?.(`✓ Load #${load.id} wash started`);return true;
  };
  if(typeof baseAssign==='function')window.assignMachine=function(load,machine,silent=false){
    if(!String(machine).startsWith('W')||load?.inventoryTrigger==='confirm_order'){baseAssign(load,machine,silent);return true;}
    const before={machine:load.machine,activeCycle:load.activeCycle,nextCycle:load.nextCycle,stage:load.stage,startedAt:load.startedAt,queuedAt:load.queuedAt,priority:load.priority};
    baseAssign(load,machine,true);
    const deduction=window.applyInventoryDeduction(load,'stage_start',()=>window.assignMachine(load,machine,silent));
    if(deduction.status==='pending'){restoreStage(load,before);window.save?.();return false;}
    window.save?.();if(!silent)window.toast?.(`✓ Load #${load.id} assigned to ${machine} — load into ${machine}`);return true;
  };
  window.reconcileInventoryPlan=function(load,desired=window.buildInventoryPlan?.(load)||[]){
    const marker=load?.inventoryDeduction;if(!load)return false;if(!marker||marker.status!=='applied'){load.inventoryPlan=structuredClone(desired);if(marker?.status==='pending'){marker.plan=structuredClone(desired);marker.pendingAdjustments=null;marker.pendingPlan=null;}window.save?.();return true;}
    const actual=new Map();for(const line of marker.deductedPlan||marker.plan||[])actual.set(line.productId,(actual.get(line.productId)||0)+Number((line.qty??line.quantity)??0));
    const wanted=new Map();for(const line of desired||[])wanted.set(line.productId,(wanted.get(line.productId)||0)+Number((line.qty??line.quantity)??0));
    const add=[];for(const [productId,quantity] of wanted){const diff=quantity-(actual.get(productId)||0);if(diff>1e-9)add.push({productId,quantity:diff});}
    if(!add.length){marker.plan=structuredClone(desired);if([...actual].some(([productId,q])=>q>(wanted.get(productId)||0)))window.audit?.('INVENTORY_AMENDMENT_RETAINED_USED_STOCK','load',load.id,'Reduced intended usage; already deducted stock was retained');return true;}
    const ticks=add.map(x=>({productId:x.productId,quantityTicks:E.toTicks(x.quantity)}));if(ticks.some(x=>!Number.isSafeInteger(x.quantityTicks))){window.toast?.('Amended stock quantity has unsupported precision');return false;}
    const operationId=`${load.id}:amend:${ticks.map(x=>`${x.productId}-${x.quantityTicks}`).sort().join('|')}`;
    consumptionContext={load,trigger:'amendment',plan:add,amendment:true,desired:structuredClone(desired)};
    let result;try{result=engine.consume({operationId,actor:actor(),related:{loadId:load.id,transactionId:window.txnForLoad?.(load)?.id},reason:`Amended consumables · Load #${load.id}`},ticks);}catch(error){result={ok:false,message:error.message};}finally{consumptionContext=null;}
    if(!result.ok){marker.pendingAdjustments=add;marker.pendingPlan=structuredClone(desired);window.toast?.(result.message||'Additional stock is required before this amendment can be completed');return false;}
    return true;
  };
  const previousCancel=window.cancelTransaction;
  window.cancelTransaction=async function(transaction){
    if(!transaction||!state.transactions.includes(transaction))return window.toast?.('Transaction is no longer active');
    const loads=(transaction.loads||[]).filter(load=>['applied','applied_with_exception'].includes(load.inventoryDeduction?.status)&&(load.inventoryDeduction?.deductedPlan||load.inventoryDeduction?.plan||[]).some(line=>Number(line.qty??line.quantity)>0));
    if(!loads.length)return previousCancel?.(transaction);
    if(!window.hasPermission?.('transactions.cancel'))return window.toast?.('Transaction cancellation permission required');
    const prompt=window.openModal(`<div class="instruction-kicker">CANCEL TRANSACTION</div><h2>Cancel #${esc(transaction.id)}?</h2><p>Payment is non-refundable. Record whether supplies were physically used.</p><fieldset><legend>Consumables</legend><label><input type="radio" name="irCancelStock" value="used" checked> Used — retain deduction</label><label><input type="radio" name="irCancelStock" value="unused"> Unused — return stock</label></fieldset><label>Reason *<input id="irCancelReason" required></label><label>Approver${window.lndApprovalOptions?.('transactions.cancel','irCancelApprover')||''}</label><label>Approver PIN<input id="irCancelPin" type="password" inputmode="numeric"></label><div class="actions"><button class="primary danger" id="irCancelConfirm">Approve Cancellation</button><button class="secondary" id="irCancelKeep">Keep Order</button></div>`);
    setTimeout(()=>{document.querySelector('#irCancelConfirm').onclick=()=>{const field=document.querySelector('#irCancelReason'),reason=field.value.trim();if(!reason){field.setAttribute('aria-invalid','true');let error=field.parentElement.querySelector('.ir-inline-error');if(!error){error=document.createElement('small');error.className='ir-inline-error';error.setAttribute('role','alert');field.insertAdjacentElement('afterend',error);}error.textContent='A cancellation reason is required.';field.focus();return;}window.closeModal({reason,pin:document.querySelector('#irCancelPin').value,approverId:document.querySelector('#irCancelApprover')?.value,unused:document.querySelector('[name="irCancelStock"]:checked')?.value==='unused'});};document.querySelector('#irCancelKeep').onclick=()=>window.closeModal(null);},0);
    const choice=await prompt;if(!choice)return;
    if(!choice.reason)return window.toast?.('Cancellation reason is required');
    if(!(await window.validateApprovalPin?.(choice.pin,'transactions.cancel',choice.approverId)))return window.toast?.('Cancellation not approved');
    const before=structuredClone(state);
    try{
      if(choice.unused){
        const sources=[...new Set(loads.map(load=>load.inventoryDeduction.id||`${load.id}:consumption`))].map(originId=>({originId,plan:loads.filter(load=>(load.inventoryDeduction.id||`${load.id}:consumption`)===originId).flatMap(load=>(load.inventoryDeduction.deductedPlan||[]).map(line=>({productId:line.productId,qty:line.qty??line.quantity,allocations:line.allocations||[]})))}));
        cancellationContext={transaction,loads,reason:choice.reason};
        const result=engine.returnConsumptionPlans(op('cancel-return',choice.reason),sources);
        cancellationContext=null;
        if(!result.ok)throw new Error(result.message||result.code);
      }else{
        const at=Date.now();
        window.audit?.('TRANSACTION_CANCELLED','transaction',transaction.id,`Transaction #${transaction.id} cancelled · non-refundable`,choice.reason);
        window.audit?.('ORDER_RELEASED','transaction',transaction.id,`Order #${transaction.id} released`);
        state.history.push({id:transaction.id,customer:transaction.customer,total:window.chargeTotal?.(transaction)??transaction.total,payment:(transaction.payments||[]).map(p=>p.method).join(' + '),loadCount:(transaction.loads||[]).length,status:'Cancelled',createdAt:window.txnStartedAt?.(transaction)??transaction.createdAt,releasedAt:at,durationMin:Math.max(0,Math.floor((at-(transaction.createdAt||at))/60000)),reportSnapshot:structuredClone(transaction)});
        state.transactions=state.transactions.filter(item=>item!==transaction);
        localStorage.setItem('lndPublicDemo',JSON.stringify(state));
      }
      window.renderTransactions?.();window.renderAll?.();window.toast?.(`Transaction #${transaction.id} cancelled · no refund`);
    }catch(error){cancellationContext=null;state=before;window.renderAll?.();window.toast?.(`Cancellation was not saved; no stock was returned. ${error.message}`);}
  };
  window.renderInventory=renderInventory;
  const style=document.createElement('style');style.id='lndInventoryRedesignStyles';style.textContent=`
    #inventory.ir-layout-active{box-sizing:border-box;width:100%;min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden}
    #inventory.ir-layout-active:not(.active){display:none!important}#inventory.ir-layout-active.active{display:flex!important}
    #inventory.ir-layout-active>#inventoryRedesignRoot{box-sizing:border-box;align-items:stretch!important;justify-content:flex-start;width:100%;max-width:none;min-width:0;min-height:0;flex:1 1 auto;display:flex;flex-direction:column;gap:7px;overflow:hidden}
    #inventory.ir-layout-active>#legacyInventoryCompatibility,#inventory.ir-layout-active>#invStockPanel,#inventory.ir-layout-active>#invContainersPanel,#inventory.ir-layout-active>#invMovementsPanel,#inventory.ir-layout-active>#v24InventoryFilters,#inventory.ir-layout-active>#v26InventoryControls{display:none!important}
    #inventoryRedesignRoot.ir-root{--ir-gap:8px;--ir-packaged-columns:30px minmax(230px,1.35fr) minmax(220px,1.3fr) minmax(115px,.65fr) minmax(125px,.7fr) 36px;--ir-basic-columns:minmax(0,1fr) minmax(145px,.32fr) 36px;box-sizing:border-box;width:100%;max-width:none;min-width:0;min-height:0;flex:1 1 auto;display:flex;flex-direction:column;align-items:stretch!important;gap:6px;text-align:left}
    #inventoryRedesignRoot .ir-heading{box-sizing:border-box;width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:34px;margin:0;padding:0 1px}
    #inventoryRedesignRoot .ir-heading h2{margin:0!important;font-size:20px;line-height:1.2;font-weight:750;color:var(--ink)}
    #inventoryRedesignRoot .ir-add{width:auto;min-height:36px;padding:7px 12px;border-radius:8px;font-size:13px;white-space:nowrap}
    #inventoryRedesignRoot .ir-counts{width:100%;min-width:0;display:flex;align-items:center;justify-content:flex-start;gap:6px;flex-wrap:wrap;margin:0}
    #inventoryRedesignRoot .ir-filter{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:31px;padding:4px 10px;border:1px solid #cbd9e2;border-radius:8px;background:#fff;color:#314b5b;font-size:12px;font-weight:650;white-space:nowrap;box-shadow:none}
    #inventoryRedesignRoot .ir-filter b{font-size:11px;font-weight:750;color:#526a78}
    #inventoryRedesignRoot .ir-filter.selected{border-color:#1684c2;background:#eaf5fc;color:#075b89}
    #inventoryRedesignRoot .ir-toolbar{position:relative;width:100%;min-width:0;display:grid;grid-template-columns:minmax(220px,1fr) minmax(150px,220px) auto auto;align-items:center;gap:6px;margin:0}
    #inventoryRedesignRoot .ir-toolbar input,#inventoryRedesignRoot .ir-toolbar select,#inventoryRedesignRoot .ir-history-tools input,#inventoryRedesignRoot .ir-history-tools select{box-sizing:border-box;width:100%;min-width:0;height:35px;min-height:35px;padding:5px 9px;border:1px solid #c8d6df;border-radius:7px;background:#fff;color:#263f50;font-size:12px}
    #inventoryRedesignRoot .ir-tool-button{display:inline-flex;align-items:center;justify-content:center;min-width:38px;height:35px;min-height:35px;padding:5px 9px;border:1px solid #c8d6df;border-radius:7px;background:#fff;color:#263f50;font-size:12px;font-weight:650;white-space:nowrap;box-shadow:none}
    #inventoryRedesignRoot .ir-tool-button:hover,#inventoryRedesignRoot .ir-filter:hover,#inventoryRedesignRoot .ir-tabs button:hover{border-color:#7eabc3;background:#f5fafc}
    #inventoryRedesignRoot .ir-presentation-wrap{position:relative;justify-self:end}
    #inventoryRedesignRoot .ir-presentation-button{width:38px;font-size:18px}
    #inventoryRedesignRoot .ir-presentation-menu{position:absolute;z-index:30;right:0;top:calc(100% + 4px);min-width:190px;padding:6px;background:#fff;border:1px solid #ccd9e1;border-radius:8px;box-shadow:0 5px 18px #173c5426}
    #inventoryRedesignRoot .ir-presentation-menu[hidden]{display:none!important}
    #inventoryRedesignRoot .ir-presentation-menu>b{display:block;padding:5px 8px;font-size:11px;color:#60727f}
    #inventoryRedesignRoot .ir-presentation-menu button{display:block;width:100%;min-height:36px;padding:6px 8px;border:0;border-radius:5px;background:#fff;color:#273f50;text-align:left;font-size:12px}
    #inventoryRedesignRoot .ir-presentation-menu button:hover,#inventoryRedesignRoot .ir-presentation-menu button[aria-checked=true]{background:#e9f5fc}
    #inventoryRedesignRoot .ir-tabs{display:flex;align-items:center;justify-content:flex-start;gap:3px;width:100%;min-height:31px;margin:0;border-bottom:1px solid #d8e2e8}
    #inventoryRedesignRoot .ir-tabs button{min-height:31px;padding:5px 12px;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:#526877;font-size:12px;font-weight:650}
    #inventoryRedesignRoot .ir-tabs button.active{border-bottom-color:#0878c9;color:#075b89;background:transparent}
    #inventoryRedesignRoot .ir-list-panel{box-sizing:border-box;width:100%;min-width:0;min-height:0;flex:1 1 auto;display:flex;flex-direction:column;overflow:hidden;border:1px solid #d4dfe6;border-radius:8px;background:#fff}
    #inventoryRedesignRoot .ir-table-head,#inventoryRedesignRoot .ir-row{box-sizing:border-box;width:100%;min-width:0;display:grid;gap:var(--ir-gap);align-items:center}
    #inventoryRedesignRoot.ir-mode-packaged .ir-table-head,#inventoryRedesignRoot.ir-mode-packaged .ir-row{grid-template-columns:var(--ir-packaged-columns)}
    #inventoryRedesignRoot.ir-mode-basic .ir-table-head,#inventoryRedesignRoot.ir-mode-basic .ir-row{grid-template-columns:var(--ir-basic-columns)}
    #inventoryRedesignRoot .ir-table-head{position:sticky;top:0;z-index:2;flex:0 0 auto;min-height:34px;padding:5px 9px;background:#f2f6f9;color:#415766;font-size:11px;font-weight:750;line-height:1.2}
    #inventoryRedesignRoot .ir-table-head .ir-numeric{text-align:right}
    #inventoryRedesignRoot .ir-list-scroll{box-sizing:border-box;width:100%;min-width:0;min-height:0;flex:1 1 auto;overflow-x:auto;overflow-y:auto;overscroll-behavior-x:contain;overscroll-behavior-y:contain;scrollbar-gutter:stable;background:#fff;touch-action:pan-y pinch-zoom;-webkit-overflow-scrolling:touch}
    #inventoryRedesignRoot .ir-product{box-sizing:border-box;width:100%;min-width:0;border-top:1px solid #e5ecef}
    #inventoryRedesignRoot .ir-row{min-height:52px;padding:6px 9px}
    #inventoryRedesignRoot .ir-name{min-width:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:1px;line-height:1.2}
    #inventoryRedesignRoot .ir-name>b{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:700;color:#173042}
    #inventoryRedesignRoot .ir-name small{display:block;font-size:10px;color:#607482;line-height:1.2}
    #inventoryRedesignRoot .ir-status{display:inline-flex;align-items:center;width:max-content;max-width:100%;min-height:18px;margin-top:2px;padding:2px 7px;border-radius:10px;background:#e8f6ed;color:#236642;font-size:9px;font-weight:700;line-height:1.1;white-space:nowrap}
    #inventoryRedesignRoot .ir-status.approaching-low{background:#fff4d9;color:#765300}
    #inventoryRedesignRoot .ir-status.low,#inventoryRedesignRoot .ir-status.out-of-stock{background:#fde9e9;color:#92262b}
    #inventoryRedesignRoot .ir-packages,#inventoryRedesignRoot .ir-opened{min-width:0;color:#435563;font-size:11px;line-height:1.3;overflow-wrap:anywhere}
    #inventoryRedesignRoot .ir-total{display:block;min-width:0;text-align:right;font-size:13px;font-weight:750;white-space:nowrap;color:#173042}
    #inventoryRedesignRoot .ir-expand{box-sizing:border-box;justify-self:center;display:inline-flex;align-items:center;justify-content:center;width:26px;height:28px;min-width:26px;min-height:28px;padding:0;border:0!important;border-radius:4px;background:transparent!important;color:#314e60;font-size:21px;font-weight:500;line-height:1;box-shadow:none!important}
    #inventoryRedesignRoot .ir-expand:disabled{visibility:hidden}
    #inventoryRedesignRoot .ir-expand:hover{background:#edf5f9!important;color:#075b89}
    #inventoryRedesignRoot .ir-overflow{box-sizing:border-box;justify-self:center;display:inline-flex;align-items:center;justify-content:center;width:30px;height:32px;min-width:30px;min-height:32px;padding:0;border:1px solid #d4dfe6;border-radius:6px;background:#fff;color:#314b5b;font-size:18px;line-height:1;box-shadow:none}
    #inventoryRedesignRoot .ir-breakdown{margin:0 44px 6px 38px;padding:5px 9px 6px;border-left:2px solid #9dc8df;background:#f7fafc}
    #inventoryRedesignRoot .ir-breakdown-head,#inventoryRedesignRoot .ir-breakdown-row{display:grid;grid-template-columns:minmax(130px,1fr) minmax(80px,.45fr) minmax(100px,.55fr);gap:8px;align-items:center}
    #inventoryRedesignRoot .ir-breakdown-head{padding:1px 0 3px;color:#627581;font-size:10px;font-weight:700}
    #inventoryRedesignRoot .ir-breakdown-row{padding:3px 0;border-top:1px solid #e4ebef;color:#334c5d;font-size:11px}
    #inventoryRedesignRoot .ir-breakdown-row>*:nth-child(2){text-align:center}
    #inventoryRedesignRoot .ir-breakdown-row>*:last-child{text-align:right}
    #inventoryRedesignRoot .ir-breakdown>small{display:block;padding-top:4px;color:#657784;font-size:10px}
    #inventoryRedesignRoot .ir-empty{margin:0;padding:15px;color:#627581;font-size:12px}
    #inventoryRedesignRoot .ir-history-tools{position:sticky;top:0;z-index:1;background:#f5f8fa;padding:7px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
    #inventoryRedesignRoot .ir-history-list{padding:0 8px}
    #inventoryRedesignRoot .ir-movement{display:grid;grid-template-columns:minmax(135px,.85fr) minmax(160px,1fr) minmax(130px,.8fr) minmax(95px,.55fr) minmax(130px,1fr) minmax(105px,.7fr);gap:7px;padding:7px 0;border-bottom:1px solid #e6edf1;color:#334b5b;font-size:11px;align-items:center}
    #inventoryRedesignRoot .ir-movement[hidden]{display:none}
    #inventoryRedesignRoot .ir-action-menu{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
    #inventoryRedesignRoot .ir-action-menu button{min-height:42px}
    #inventoryRedesignRoot .ir-package-definitions{max-height:150px;overflow:auto;background:#f6f9fb;padding:6px 9px;border-radius:7px}
    #inventoryRedesignRoot .ir-package-definitions>div{padding:4px 0;border-bottom:1px solid #e4ebef}
    #genericModal .ir-product-form{box-sizing:border-box;width:100%;max-width:100%;max-height:calc(100dvh - 56px);overflow:auto;display:grid;grid-template-columns:1fr 1fr;align-items:end;gap:10px 12px}
    #genericModal .ir-product-form [hidden]{display:none!important}
    #genericModal .ir-product-form h2,#genericModal .ir-product-form>.ir-form-grid,#genericModal .ir-product-form>.ir-checkbox,#genericModal .ir-product-form>.actions{grid-column:1/-1}
    #genericModal .ir-product-form h2{margin:0 0 2px;font-size:20px;line-height:1.2}
    #genericModal .ir-product-form>label{display:grid;gap:4px;min-width:0;color:#526979;font-size:12px;font-weight:650}
    #genericModal .ir-product-form input:not([type=checkbox]),#genericModal .ir-product-form select{box-sizing:border-box;width:100%;min-width:0;height:36px;padding:6px 9px;border:1px solid #c7d5df;border-radius:7px;background:#fff;color:#233d4e;font:inherit;font-weight:450}
    #genericModal .ir-product-form .ir-form-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
    #genericModal .ir-product-form .ir-form-grid label{display:grid;gap:4px;min-width:0;color:#526979;font-size:11px;font-weight:650}
    #genericModal .ir-product-form .ir-checkbox{display:flex;align-items:center;gap:8px;font-size:12px;color:#526979}
    #genericModal .ir-product-form .actions{display:flex;justify-content:flex-end;gap:8px;margin:0}
    #genericModal .ir-product-form .actions button{width:auto;min-width:112px;min-height:38px}
    @media (min-width:761px) and (orientation:landscape){
      body.lnd-inventory-active{overflow:hidden}
      body.lnd-inventory-active main.wrap{box-sizing:border-box;width:calc(100% - 76px);max-width:none;height:calc(100dvh - 52px);min-height:0;margin:0 0 0 76px;padding:6px 12px 10px 8px;overflow:hidden}
      #inventory.ir-layout-active.active{height:100%;max-height:100%;margin:0;padding:0}
    }
    @media (max-width:900px) and (orientation:landscape){
      #inventoryRedesignRoot{--ir-packaged-columns:28px minmax(175px,1.15fr) minmax(165px,1.1fr) minmax(90px,.6fr) minmax(100px,.7fr) 32px;--ir-basic-columns:minmax(0,1fr) minmax(120px,.35fr) 32px}
      #inventoryRedesignRoot .ir-toolbar{grid-template-columns:minmax(170px,1fr) minmax(130px,190px) auto auto}
      #inventoryRedesignRoot .ir-filter{padding-inline:7px;font-size:11px}
    }
    @media (max-width:760px),(orientation:portrait){
      #inventory.ir-layout-active.active{height:auto;max-height:none;min-height:calc(100dvh - 115px);overflow:visible}
      #inventoryRedesignRoot.ir-root{min-height:calc(100dvh - 145px);overflow:visible}
      /* In these layouts the document owns vertical scrolling and the list
         expands to its content. Containment on a non-scrollable list would
         trap the gesture instead of allowing it to chain to the document. */
      #inventoryRedesignRoot .ir-list-scroll{overscroll-behavior-y:auto}
      #inventoryRedesignRoot .ir-heading h2{font-size:19px}
      #inventoryRedesignRoot .ir-toolbar{grid-template-columns:minmax(0,1fr) auto auto}
      #inventoryRedesignRoot .ir-toolbar input{grid-column:1/-1}
      #inventoryRedesignRoot .ir-toolbar select{max-width:none}
      #inventoryRedesignRoot .ir-tabs{margin-top:0}
      #inventoryRedesignRoot .ir-table-head{display:none}
      #inventoryRedesignRoot.ir-mode-packaged .ir-row{grid-template-columns:26px minmax(0,1fr) minmax(80px,auto) 32px;gap:5px}
      #inventoryRedesignRoot.ir-mode-packaged .ir-name{grid-column:2;grid-row:1}
      #inventoryRedesignRoot.ir-mode-packaged .ir-packages{grid-column:2;grid-row:2}
      #inventoryRedesignRoot.ir-mode-packaged .ir-opened{grid-column:3;grid-row:1}
      #inventoryRedesignRoot.ir-mode-packaged .ir-total{grid-column:3;grid-row:2}
      #inventoryRedesignRoot.ir-mode-packaged .ir-overflow{grid-column:4;grid-row:1/3}
      #inventoryRedesignRoot.ir-mode-basic .ir-row{grid-template-columns:minmax(0,1fr) minmax(90px,auto) 32px;gap:6px}
      #inventoryRedesignRoot .ir-breakdown{margin:0 38px 6px 31px}
      #inventoryRedesignRoot .ir-movement{grid-template-columns:minmax(0,1fr) auto}
      #inventoryRedesignRoot .ir-movement>*:nth-child(n+3){grid-column:1/-1}
      #inventoryRedesignRoot .ir-history-tools{grid-template-columns:1fr 1fr}
      #inventoryRedesignRoot .ir-history-tools input{grid-column:1/-1}
      body.lnd-inventory-active main.wrap{height:auto;min-height:calc(100dvh - 108px);overflow:visible}
    }
    @media (max-height:520px) and (orientation:landscape){
      #inventoryRedesignRoot.ir-root{gap:4px}
      #inventoryRedesignRoot .ir-heading{min-height:30px}
      #inventoryRedesignRoot .ir-heading h2{font-size:18px}
      #inventoryRedesignRoot .ir-filter,#inventoryRedesignRoot .ir-tool-button{min-height:30px;height:30px}
      #inventoryRedesignRoot .ir-toolbar input,#inventoryRedesignRoot .ir-toolbar select{height:30px;min-height:30px}
      #inventoryRedesignRoot .ir-tabs,#inventoryRedesignRoot .ir-tabs button{min-height:28px;height:28px}
      #inventoryRedesignRoot .ir-row{min-height:44px}
      #genericModal .ir-product-form{max-height:calc(100dvh - 28px);gap:6px 10px}
      #genericModal .ir-product-form input:not([type=checkbox]),#genericModal .ir-product-form select{height:30px}
    }
    @media (max-width:600px),(orientation:portrait){#genericModal .ir-product-form{width:calc(100vw - 36px);grid-template-columns:1fr}#genericModal .ir-product-form h2,#genericModal .ir-product-form>.ir-form-grid,#genericModal .ir-product-form>.ir-checkbox,#genericModal .ir-product-form>.actions{grid-column:auto}#genericModal .ir-product-form .ir-form-grid{grid-template-columns:1fr}}
    #inventoryRedesignRoot.ir-view-by-packaging{--ir-packaged-columns:28px minmax(150px,1.5fr) minmax(145px,1.15fr) minmax(80px,.58fr) minmax(95px,.68fr) minmax(90px,.65fr) 32px}
    #inventoryRedesignRoot.ir-view-by-packaging .ir-table-head,#inventoryRedesignRoot.ir-view-by-packaging .ir-row{grid-template-columns:var(--ir-packaged-columns)}
    #inventoryRedesignRoot.ir-view-by-product .ir-table-head,#inventoryRedesignRoot.ir-view-by-product .ir-row{grid-template-columns:28px minmax(190px,1.3fr) minmax(175px,1fr) minmax(150px,.9fr) minmax(110px,.65fr) 32px}
    #inventoryRedesignRoot.ir-view-basic .ir-table-head,#inventoryRedesignRoot.ir-view-basic .ir-row{grid-template-columns:minmax(0,1fr) minmax(145px,.32fr) 36px}
    #inventoryRedesignRoot .ir-row-spacer{width:28px}
    #inventoryRedesignRoot .ir-package-label{min-width:0;color:#344f60;font-size:11px;line-height:1.2}
    #inventoryRedesignRoot .ir-count{text-align:right;white-space:nowrap;color:#405868;font-size:11px;font-variant-numeric:tabular-nums}
    #inventoryRedesignRoot .ir-opened,#inventoryRedesignRoot .ir-count,#inventoryRedesignRoot .ir-total{font-variant-numeric:tabular-nums}
    #inventoryRedesignRoot .ir-opened{text-align:right;white-space:nowrap;overflow-wrap:normal}
    #inventoryRedesignRoot .ir-default-pill{display:inline-block;margin-left:4px;padding:2px 5px;border-radius:8px;background:#e8f3fb;color:#17628e;font-size:9px;font-style:normal;font-weight:700;white-space:nowrap}
    #inventoryRedesignRoot .ir-secondary-product{color:#70828e;font-size:11px;font-weight:600}
    #inventoryRedesignRoot.ir-view-by-packaging .ir-packaging-row .ir-row{min-height:48px}
    #inventoryRedesignRoot .ir-breakdown{margin:0 43px 5px 38px;padding:3px 9px;border-left:2px solid #9dc8df;background:#f7fafc}
    #inventoryRedesignRoot .ir-breakdown-row{grid-template-columns:minmax(0,1.3fr) minmax(120px,.8fr) minmax(90px,.6fr) minmax(120px,.8fr);gap:7px}
    #inventoryRedesignRoot .ir-breakdown-row>*:nth-child(2){text-align:left}
    #inventoryRedesignRoot .ir-breakdown-row>*:last-child{text-align:left}
    #inventoryRedesignRoot .ir-breakdown-row b{white-space:nowrap;text-align:right}
    #inventoryRedesignRoot .ir-package-definition-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
    #inventoryRedesignRoot .ir-package-definition-row button{min-height:30px;padding:4px 8px;border:1px solid #ccd8e0;border-radius:5px;background:#fff;color:#344f60;font-size:11px}
    #inventoryRedesignRoot .ir-package-definition-row button:disabled{opacity:.5;cursor:not-allowed}
    @media (max-width:900px) and (orientation:landscape){#inventoryRedesignRoot.ir-view-by-packaging{--ir-packaged-columns:24px minmax(125px,1.35fr) minmax(120px,1.1fr) minmax(65px,.6fr) minmax(78px,.7fr) minmax(75px,.65fr) 30px}#inventoryRedesignRoot.ir-view-by-product .ir-table-head,#inventoryRedesignRoot.ir-view-by-product .ir-row{grid-template-columns:25px minmax(145px,1.2fr) minmax(125px,1fr) minmax(115px,.9fr) minmax(88px,.6fr) 30px}}
    @media (max-width:760px),(orientation:portrait){
      #inventoryRedesignRoot.ir-view-by-packaging .ir-table-head{display:none}
      #inventoryRedesignRoot.ir-view-by-packaging .ir-row{position:relative;grid-template-columns:minmax(0,1fr) auto auto auto 32px;grid-template-rows:auto auto;gap:3px 7px;min-height:62px;padding:6px 7px}
      #inventoryRedesignRoot.ir-view-by-packaging .ir-row-spacer{display:none}
      #inventoryRedesignRoot.ir-view-by-packaging .ir-name{grid-column:1/5;grid-row:1}
      #inventoryRedesignRoot.ir-view-by-packaging .ir-package-label{grid-column:1;grid-row:2}
      #inventoryRedesignRoot.ir-view-by-packaging .ir-count{grid-column:2;grid-row:2}
      #inventoryRedesignRoot.ir-view-by-packaging .ir-opened{grid-column:3;grid-row:2}
      #inventoryRedesignRoot.ir-view-by-packaging .ir-total{grid-column:4;grid-row:2}
      #inventoryRedesignRoot.ir-view-by-packaging .ir-overflow{grid-column:5;grid-row:1/3}
      #inventoryRedesignRoot.ir-view-by-product .ir-table-head{display:none}
      #inventoryRedesignRoot.ir-view-by-product .ir-row{grid-template-columns:26px minmax(0,1fr) minmax(80px,auto) 32px;gap:5px}
      #inventoryRedesignRoot.ir-view-by-product .ir-name{grid-column:2;grid-row:1}
      #inventoryRedesignRoot.ir-view-by-product .ir-packages{grid-column:2;grid-row:2}
      #inventoryRedesignRoot.ir-view-by-product .ir-opened{grid-column:3;grid-row:1}
      #inventoryRedesignRoot.ir-view-by-product .ir-total{grid-column:3;grid-row:2}
      #inventoryRedesignRoot.ir-view-by-product .ir-overflow{grid-column:4;grid-row:1/3}
      #inventoryRedesignRoot .ir-breakdown{margin:0 6px 5px 28px}
      #inventoryRedesignRoot .ir-breakdown-row{grid-template-columns:minmax(0,1fr) auto;gap:4px}
      #inventoryRedesignRoot .ir-breakdown-row>*:nth-child(n+3){grid-column:2}
    }
    .ir-context-menu{position:fixed;z-index:30000;width:min(285px,calc(100vw - 16px));max-height:calc(100dvh - 16px);overflow:auto;padding:5px;background:#fff;border:1px solid #cbd8e0;border-radius:10px;box-shadow:0 12px 34px #102b4633;color:#203b4d}
    .ir-context-menu [data-ir-menu],.ir-context-menu [data-ir-submenu]{box-sizing:border-box;width:100%;min-height:42px;padding:6px 9px;border:0;border-radius:7px;background:#fff;color:inherit;display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-items:center;gap:7px;text-align:left;cursor:pointer}
    .ir-context-menu [data-ir-menu]:hover,.ir-context-menu [data-ir-submenu]:hover{background:#f0f6fa}
    .ir-context-menu>[data-ir-menu],.ir-context-menu>.ir-menu-group{border-bottom:1px solid #edf1f3;border-radius:0}.ir-context-menu>:last-child{border-bottom:0}.ir-context-menu>.ir-menu-group:last-child{border-bottom:0}
    .ir-context-menu b{font-size:13px}.ir-context-menu small{display:block;margin-top:2px;color:#637783;font-size:11px;line-height:1.25}
    .ir-submenu{padding:3px 0 4px 15px;border-left:2px solid #c8deeb;margin:0 0 3px 8px}.ir-submenu[hidden]{display:none}
    .ir-inline-error[hidden]{display:none}.ir-inline-error{display:block;color:#a32626;font-size:12px;margin:4px 0}.ir-context-menu button:focus-visible{outline:2px solid #1676ac;outline-offset:1px}
    .ir-shortage-list,.ir-exception-list{display:grid;gap:8px;max-height:min(45dvh,330px);overflow:auto}.ir-shortage-row,.ir-exception-card{display:grid;gap:3px;padding:9px 11px;border:1px solid #d4e0e7;border-radius:8px;background:#f8fbfd;font-size:13px}.ir-shortage-row strong{color:#a32626}.ir-physical-confirm{display:flex;gap:9px;align-items:flex-start;margin:14px 0;padding:11px;border:1px solid #e2c77f;border-radius:8px;background:#fff9e8;font-weight:650}.ir-physical-confirm input{width:20px;height:20px;flex:none}.ir-exception-card button{justify-self:start;min-height:36px}.ir-exception-badge{min-height:34px;padding:6px 10px;border:1px solid #e4bd6c;border-radius:8px;background:#fff7e7;color:#805311;font-weight:700}
    .ir-heading-actions{display:flex;align-items:center;gap:7px}.ir-exception-badge[hidden]{display:none!important}
  `;document.head.append(style);
  const modalStyle=document.createElement('style');modalStyle.textContent=`
    #genericModal .modal-box:has(.ir-inventory-dialog){box-sizing:border-box;width:min(700px,calc(100vw - 24px));max-height:calc(var(--lnd-visual-height,100dvh) - 16px);padding:0!important;display:flex;flex-direction:column;overflow:hidden;overscroll-behavior:contain}
    .ir-inventory-dialog{display:flex;flex:1 1 auto;flex-direction:column;min-width:0;min-height:0;max-height:calc(var(--lnd-visual-height,100dvh) - 16px);color:var(--ink,#203b4d)}
    .ir-dialog-header{flex:0 0 auto;padding:14px 17px 9px;background:#f6fafc;border-bottom:1px solid #dce6ec}
    .ir-dialog-kicker{display:block;margin:0 0 4px;color:#547184;font-size:10px;font-weight:800;letter-spacing:.055em}
    .ir-dialog-header h2{margin:0;font-size:20px;line-height:1.2;color:#173e59}
    .ir-dialog-body{flex:1 1 auto;min-height:0;overflow:auto;padding:12px 17px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y}
    .ir-dialog-body>p:first-child{margin-top:0;color:#4d6472;line-height:1.4}
    .ir-dialog-footer{flex:0 0 auto;padding:9px 17px calc(9px + env(safe-area-inset-bottom,0px));background:#fff;border-top:1px solid #e0e8ed}
    .ir-dialog-footer .actions{display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:8px;margin:0}
    .ir-dialog-footer .actions button{width:auto!important;min-width:100px;min-height:44px;padding:9px 14px;border-radius:9px}
    .ir-dialog-footer button:disabled{opacity:.48;filter:grayscale(.35);cursor:not-allowed}
    .ir-inventory-dialog button:disabled{opacity:.48;filter:grayscale(.35);cursor:not-allowed}
    .ir-dialog-body label:not(.setting-switch):not(.ir-package-remember){display:grid;gap:5px;margin:0 0 8px;color:#334f5f;font-size:12px;font-weight:700}
    .ir-dialog-body label:has(>input[type="checkbox"]),.ir-dialog-body label:has(>input[type="radio"]){display:flex;align-items:center;gap:9px;padding:9px 10px;border:1px solid #e1e9ee;border-radius:9px;background:#f8fbfd;font-weight:600}
    .ir-dialog-body label:has(>input[type="checkbox"]) input[type="checkbox"],.ir-dialog-body label:has(>input[type="radio"]) input[type="radio"]{width:20px;height:20px;flex:0 0 20px;margin:0}
    .ir-dialog-body input:not([type="checkbox"]):not([type="radio"]),.ir-dialog-body select,.ir-dialog-body textarea{box-sizing:border-box;width:100%;min-width:0;min-height:42px;padding:8px 10px;border:1px solid #b9cbd5;border-radius:8px;background:#fff;color:#203b4d;font:inherit;font-size:14px}
    .ir-dialog-body textarea{min-height:82px;resize:vertical}
    .ir-dialog-body input:focus,.ir-dialog-body select:focus,.ir-dialog-body textarea:focus{outline:3px solid #b9dff3;border-color:#3285ad}
    .ir-dialog-body [aria-invalid="true"]{border-color:#b33131!important;box-shadow:0 0 0 1px #b33131}
    .ir-dialog-body fieldset{margin:8px 0;padding:10px;border:1px solid #dce6ec;border-radius:10px;background:#f9fbfc}
    .ir-dialog-body fieldset legend{padding:0 5px;color:#254b61;font-weight:750}
    .ir-dialog-body .ir-product-form{width:100%;max-width:none;max-height:none;overflow:visible;align-items:start}
    .ir-dialog-body .ir-product-form>label{display:grid;gap:5px;padding:0;border:0;background:transparent}
    .ir-dialog-body .ir-product-form>label:has(input[type="checkbox"]){display:flex;padding:8px;border:1px solid #e1e9ee;background:#f8fbfd}
    .ir-dialog-body .ir-product-form>label:has(input[type="checkbox"]){flex-direction:row;align-items:center;gap:9px}
    .ir-dialog-body .ir-shortage-list,.ir-dialog-body .ir-exception-list{max-height:none;overflow:visible}
    .ir-dialog-body .ir-exception-actions{display:flex;flex-wrap:wrap;align-items:center;gap:7px}
    .ir-dialog-body .ir-exception-actions button{width:auto!important;min-width:0;min-height:44px;justify-self:auto}
    .ir-package-plan-list{display:grid;gap:12px}
    .ir-package-plan{padding:10px;border:1px solid #dbe6ec;border-radius:12px;background:#fbfdfe}
    .ir-package-plan>header{display:grid;gap:3px;margin-bottom:9px}
    .ir-package-plan>header>b{font-size:16px;color:#183f59}
    .ir-package-plan>header>span{font-size:12px;color:#405c6c}
    .ir-package-plan>header>small{font-size:11px;color:#647a87}
    .ir-package-choice-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(225px,1fr));gap:8px}
    .ir-package-choice-card{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:5px;padding:7px;border:1px solid #d7e3e9;border-radius:10px;background:#fff}
    .ir-package-choice-pick{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;min-height:48px;padding:6px 8px;border:1px solid transparent;border-radius:8px;background:#f6f9fb;color:#203b4d;text-align:left;cursor:pointer}
    .ir-package-choice-pick>span:first-child{min-width:0;display:grid;gap:3px}
    .ir-package-choice-pick b{font-size:13px}.ir-package-choice-pick small{font-size:11px;color:#637987}
    .ir-package-choice-pick.selected{border-color:#3286ae;background:#eaf5fb;box-shadow:inset 0 0 0 1px #3286ae}
    .ir-package-choice-flags{display:grid;justify-items:end;gap:3px;white-space:nowrap;font-size:10px;color:#546e7c}
    .ir-package-choice-flags em{font-style:normal;padding:2px 6px;border-radius:999px;background:#e4f1f8;color:#155d80;font-weight:750}
    .ir-package-stepper{display:flex;align-items:center;gap:4px}
    .ir-package-stepper button{width:44px;height:44px;min-height:44px;border:1px solid #c8d7df;border-radius:8px;background:#fff;color:#184d69;font-size:20px;font-weight:700;touch-action:manipulation}
    .ir-package-stepper button:disabled{opacity:.4}
    .ir-package-stepper output{min-width:20px;text-align:center;font-weight:800;font-variant-numeric:tabular-nums}
    .ir-package-direct{grid-column:1/-1;font-size:11px;color:#58707e}
    .ir-package-direct summary,.ir-package-direct-all summary{min-height:32px;padding:6px;cursor:pointer}
    .ir-package-direct input{min-height:36px!important}
    .ir-package-direct-all{margin-top:8px;color:#526b79;font-size:11px}
    .ir-package-direct-all>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px}
    .ir-package-plan-summary{margin:8px 0 0;padding:7px 9px;border-radius:8px;background:#eef5f8;color:#2f5367;font-size:12px;font-weight:650}
    .ir-package-remember{display:flex;align-items:flex-start;gap:9px;margin-top:8px;padding:9px;border:1px solid #dbe7ed;border-radius:9px;background:#fff;font-size:12px}
    .ir-package-remember>span{display:grid;gap:2px}.ir-package-remember small{color:#617784}
    @media(max-width:560px),(orientation:portrait){#genericModal .modal-box:has(.ir-inventory-dialog){width:calc(100vw - 16px);max-height:calc(var(--lnd-visual-height,100dvh) - 12px)}.ir-dialog-header{padding:12px 13px 8px}.ir-dialog-body{padding:10px 13px}.ir-dialog-footer{padding:8px 13px calc(8px + env(safe-area-inset-bottom,0px))}.ir-dialog-footer .actions{display:grid;grid-template-columns:1fr 1fr}.ir-dialog-footer .actions button{min-width:0}.ir-package-choice-options{grid-template-columns:1fr}}
    @media(max-height:520px) and (orientation:landscape){#genericModal .modal-box:has(.ir-inventory-dialog){max-height:calc(var(--lnd-visual-height,100dvh) - 8px)}.ir-dialog-header{padding:7px 12px 5px}.ir-dialog-header h2{font-size:17px}.ir-dialog-body{padding:7px 12px}.ir-dialog-footer{padding:6px 12px}.ir-dialog-footer .actions button{min-height:38px}}
  `;document.head.append(modalStyle);

  if(!document.documentElement.dataset.irModalValidation){
    document.documentElement.dataset.irModalValidation='1';
    document.addEventListener('click',event=>{
      const button=event.target.closest('#genericModalBox .ir-inventory-dialog .actions button.primary, #genericModalBox .ir-inventory-dialog .actions button.danger');if(!button)return;
      const dialog=button.closest('.ir-inventory-dialog'),required=[...dialog.querySelectorAll('[required]')];let invalid=null;
      for(const field of required){const empty=field.type==='checkbox'?!field.checked:!String(field.value||'').trim();if(!empty){field.removeAttribute('aria-invalid');dialog.querySelector(`[data-required-error="${CSS.escape(field.id)}"]`)?.remove();continue;}invalid=invalid||field;field.setAttribute('aria-invalid','true');let message=dialog.querySelector(`[data-required-error="${CSS.escape(field.id)}"]`);if(!message){message=document.createElement('small');message.className='ir-inline-error';message.dataset.requiredError=field.id;message.setAttribute('role','alert');field.insertAdjacentElement('afterend',message);}message.textContent='This field is required.';}
      if(invalid){event.preventDefault();event.stopImmediatePropagation();invalid.focus();invalid.scrollIntoView({block:'center',behavior:'smooth'});}
    },true);
    document.addEventListener('input',event=>{const field=event.target.closest('#genericModalBox .ir-inventory-dialog [required]');if(!field||!String(field.value||'').trim())return;field.removeAttribute('aria-invalid');field.parentElement?.querySelector('.ir-inline-error')?.remove();});
  }
  const inventoryScreen=document.getElementById('inventory');
  inventoryScreen?.classList.add('ir-layout-active');
  const syncInventoryViewport=()=>document.body.classList.toggle('lnd-inventory-active',Boolean(inventoryScreen?.classList.contains('active')));
  if(inventoryScreen)new MutationObserver(syncInventoryViewport).observe(inventoryScreen,{attributes:true,attributeFilter:['class']});
  const originalShowScreen=window.showScreen;
  if(typeof originalShowScreen==='function'&&!originalShowScreen.__irViewportBound){
    const wrapped=function(...args){const result=originalShowScreen.apply(this,args);syncInventoryViewport();return result};
    wrapped.__irViewportBound=true;window.showScreen=wrapped;
  }
  syncInventoryViewport();
  const select=document.getElementById('inventoryModeSelect');if(select)select.onchange=null;
  settingsRender();applyInventoryModeVisibility();
  document.addEventListener('click',event=>{const target=event.target.closest('[data-screen="inventory"]');if(target)queueMicrotask(renderInventory);});
})();
