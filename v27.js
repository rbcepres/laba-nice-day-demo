/* LND v16.5.12 DEV .28 — customer lifecycle and packaged inventory controls */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const owner = () => ['owner', 'sysadmin'].includes(window.currentUser?.()?.role);
  const VERSION = window.LND_RELEASE_CONFIG?.candidateId || 'v16.5.13';
  window.__lndCandidateVersion = VERSION;
  const originalHeader = window.updateHeader;
  if (typeof originalHeader === 'function') window.updateHeader = function (...args) {
    const result = originalHeader.apply(this,args);
    const button=$('#sessionMenuBtn');if(button)button.innerHTML=button.innerHTML.replace(/v16\.5\.12-dev\.2\.2\.26/g,VERSION);
    return result;
  };
  const authBrand = $('#authOverlay .auth-brand');
  if(authBrand)authBrand.innerHTML=authBrand.innerHTML.replace(/v16\.5\.12-dev\.2\.2\.26|v16\.5\.13/g,VERSION);
  const sessionMenu=$('#sessionMenuBtn');if(sessionMenu)sessionMenu.innerHTML=sessionMenu.innerHTML.replace(/v16\.5\.12-dev\.2\.2\.26/g,VERSION);
  const backupButton=$('#exportBackup');
  if(backupButton)backupButton.onclick=()=>{
    const payload={app:'Laba Nice Day Demo',appVersion:VERSION.replace(/^v/,''),schemaVersion:state.schemaVersion||1,exportedAt:new Date().toISOString(),data:state};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),anchor=document.createElement('a');
    anchor.href=URL.createObjectURL(blob);anchor.download=`laba-nice-day-backup-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),1000);
    window.audit?.('BACKUP_EXPORTED','system','browser','Browser backup download requested');save();window.toast?.('Backup download started');
  };
  const inv = () => state.inventory;
  const engine = () => window.lndInventoryEngine;
  let activeConsumption = null;
  const num = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const permissionDenied = () => window.toast?.('Owner or authorized administrator access required');

  // Historical business dependencies include canceled and released transactions,
  // payments, balances, and linked records. Audit-only references are preserved
  // independently and do not prevent deleting an otherwise unused customer.
  function dependencies(customer) {
    const name = String(customer.name || '').trim().toLocaleLowerCase();
    const phone = String(customer.phone || '').replace(/\D/g, '');
    const hasId = customer.id !== undefined && customer.id !== null && customer.id !== '';
    const refers = record => {
      const snapshot = record.customerSnapshot || {};
      const recordName = String(record.customer || record.customerName || snapshot.name || '').trim().toLocaleLowerCase();
      const recordPhone = String(record.phone || snapshot.phone || '').replace(/\D/g, '');
      return (name && recordName === name) || (phone && recordPhone === phone)
        || (hasId && (record.customerId === customer.id || record.customerKey === customer.id));
    };
    const transactional = [...(state.transactions || []), ...(state.history || [])].some(record => refers(record)
      || (record.payments || []).some(payment => (hasId && payment.customerId === customer.id)
        || (phone && String(payment.customerPhone || '').replace(/\D/g, '') === phone)));
    if (transactional) return true;
    const linkedCollections = ['payments','orders','invoices','gcashProofs','customerNotes','accountsReceivable'];
    return linkedCollections.some(key => Array.isArray(state[key]) && state[key].some(refers));
  }

  // Customers with historical references never leave the dataset. Unused entries
  // can be removed only after explicit owner confirmation and an audit record.
  const baseRenderCustomers = window.renderCustomers;
  if (typeof baseRenderCustomers === 'function') {
    window.renderCustomers = function (...args) {
      ensureCustomerControls();
      const archivedOnly = $('#lndCustomerArchiveFilter')?.value === 'archived';
      const list = state.customers || [];
      const visible = list.map((customer, index) => ({ customer, index }))
        .filter(({ customer }) => Boolean(customer.archivedAt) === archivedOnly);
      const query = String($('#customerSearch')?.value || '').trim().toLocaleLowerCase();
      const filtered = visible.filter(({ customer }) => !query || [customer.name, customer.phone, customer.address].some(value => String(value || '').toLocaleLowerCase().includes(query)));
      const add = $('#addCustomerBtn'); if (add) add.hidden = !window.hasPermission?.('customers.edit');
      const table = $('#customerTable'); if (!table) return baseRenderCustomers.apply(this, args);
      table.innerHTML = filtered.length ? filtered.map(({ customer, index }) => {
        const privileged = owner();
        const action = customer.archivedAt
          ? (privileged ? `<button class="secondary" data-customer-restore="${index}">Restore</button>` : '<span>Archived</span>')
          : `<button class="secondary" data-editcustomer="${index}">Edit</button>${privileged ? dependencies(customer)
            ? `<button class="secondary" data-customer-archive="${index}">Archive</button>`
            : `<button class="secondary" data-customer-delete="${index}">Delete</button>` : ''}`;
        return `<tr><td><b>${esc(customer.name)}</b>${customer.archivedAt ? '<span class="lnd-archived-badge">Archived</span>' : ''}</td><td>${esc(customer.phone || '—')}</td><td>${esc(customer.address || '—')}</td><td>${num(customer.visits)}</td><td>${window.peso?.(customer.spend) ?? esc(customer.spend ?? 0)}</td><td class="lnd-customer-actions">${action}</td></tr>`;
      }).join('') : `<tr><td colspan="6"><div class="empty">${archivedOnly ? 'No archived customers.' : query ? 'No customers match this search.' : 'No customers found.'}</div></td></tr>`;
      table.querySelectorAll('[data-editcustomer]').forEach(button => button.onclick = () => window.editCustomer(Number(button.dataset.editcustomer)));
      table.querySelectorAll('[data-customer-archive]').forEach(button => button.onclick = () => archiveCustomer(Number(button.dataset.customerArchive)));
      table.querySelectorAll('[data-customer-delete]').forEach(button => button.onclick = () => deleteCustomer(Number(button.dataset.customerDelete)));
      table.querySelectorAll('[data-customer-restore]').forEach(button => button.onclick = () => restoreCustomer(Number(button.dataset.customerRestore)));
    };
  }
  function ensureCustomerControls() {
    const tools = $('.customers-tools'); if (!tools) return;
    let select=$('#lndCustomerArchiveFilter');
    if(!select){select = document.createElement('select'); select.id = 'lndCustomerArchiveFilter';
      select.setAttribute('aria-label', 'Customer records');
      select.innerHTML = '<option value="active">Active customers</option><option value="archived">Archived customers</option>';
      select.addEventListener('change', () => window.renderCustomers?.());tools.insertBefore(select, $('#addCustomerBtn'));
      const style = document.createElement('style'); style.textContent = '.lnd-customer-actions{display:flex;gap:6px;flex-wrap:wrap}.lnd-archived-badge{display:inline-block;margin-left:8px;padding:2px 7px;border-radius:10px;background:#e8edf1;color:#34485a;font-size:11px}#lndCustomerArchiveFilter{min-height:42px;border:1px solid #cbdbe4;border-radius:9px;padding:7px 9px;background:#fff}'; document.head.append(style);
    }
    select.hidden=!owner();if(!owner())select.value='active';
  }
  function archiveCustomer(index) {
    if (!owner()) return permissionDenied(); const customer = state.customers?.[index]; if (!customer || customer.archivedAt) return;
    const reason = prompt(`Archive ${customer.name}? Historical records will remain unchanged. Enter a reason:`);
    if (reason === null || !reason.trim()) return;
    customer.archivedAt = Date.now(); customer.archivedBy = window.currentUserName?.() || 'Owner'; customer.archiveReason = reason.trim();
    window.audit?.('CUSTOMER_ARCHIVED','customer',customer.phone,`Customer archived: ${customer.name}`,reason.trim()); save(); window.renderCustomers?.();
  }
  function deleteCustomer(index) {
    if (!owner()) return permissionDenied(); const customer = state.customers?.[index]; if (!customer || customer.archivedAt) return;
    if (dependencies(customer)) return archiveCustomer(index);
    const reason = prompt(`Permanently delete unused customer ${customer.name}? This cannot be undone. Enter a reason:`);
    if (reason === null || !reason.trim()) return;
    const identification = [
      `Name: ${customer.name || 'Unknown'}`,
      `Contact: ${customer.phone || 'Not recorded'}`,
      `Address: ${customer.address || 'Not recorded'}`
    ].join(' · ');
    window.audit?.('CUSTOMER_PERMANENTLY_DELETED','customer',customer.phone || customer.id,`Unused customer permanently deleted · ${identification}`,reason.trim());
    state.customers.splice(index,1); save(); window.renderCustomers?.();
  }
  function restoreCustomer(index) {
    if (!owner()) return permissionDenied(); const customer = state.customers?.[index]; if (!customer?.archivedAt) return;
    const duplicate = (state.customers || []).find(other => other !== customer && !other.archivedAt
      && (String(other.name || '').trim().toLocaleLowerCase() === String(customer.name || '').trim().toLocaleLowerCase()
        || (other.phone && other.phone === customer.phone)));
    const warning = duplicate ? ` An active record with the same name or contact exists (${duplicate.name}, ${duplicate.phone || 'no contact'}). It will remain a separate record.` : '';
    const reason = prompt(`Restore ${customer.name}?${warning} No records will be merged. Enter a reason:`);
    if (reason === null || !reason.trim()) return;
    delete customer.archivedAt; delete customer.archivedBy; delete customer.archiveReason;
    window.audit?.('CUSTOMER_RESTORED','customer',customer.phone,`Customer restored as a separate record: ${customer.name}`,reason.trim()); save(); window.renderCustomers?.();
  }
  const suggestionRows = window.customerSuggestionRows;
  if (typeof suggestionRows === 'function') window.customerSuggestionRows = function (query = '') {
    return suggestionRows.call(this, query).filter(customer => !customer.archivedAt);
  };

  // Mode changes preserve the entire existing engine state. Unclassified stock
  // remains in its current quantity fields and is never synthesized into packs.
  function ensurePackagedModeOption() {
    const select = $('#inventoryModeSelect');
    if (select && ![...select.options].some(option => option.value === 'packaged')) select.add(new Option('Packaged','packaged'), select.querySelector('option[value="advanced"]'));
    if (select && !$('#lndPackageOpeningPolicy')) {
      const field = document.createElement('div'); field.className = 'field'; field.id = 'lndPackagePolicyField';
      field.innerHTML = '<label for="lndPackageOpeningPolicy">When unopened stock is needed</label><select id="lndPackageOpeningPolicy"><option value="automatic">Open packages automatically (recommended)</option><option value="attendant">Ask attendant to select package</option></select><small>Only applies in Packaged mode when opened stock is insufficient.</small>';
      select.closest('.card')?.append(field);
      const policy = $('#lndPackageOpeningPolicy');
      policy.value = inv().packageOpeningPolicy || 'automatic';
      if(window.inventoryMode?.()==='packaged'&&!inv().packageOpeningPolicy){inv().packageOpeningPolicy='automatic';save()}
      policy.addEventListener('change', () => { if (!owner()) { policy.value = inv().packageOpeningPolicy || 'automatic'; return permissionDenied(); } inv().packageOpeningPolicy = policy.value; save(); });
      field.hidden = window.inventoryMode?.() !== 'packaged' || !owner();
    }
    if (select && !select.dataset.lndPackageModeBound) {
      select.dataset.lndPackageModeBound = '1';
      select.addEventListener('change', () => {
        const policy = $('#lndPackagePolicyField'); if (policy) policy.hidden = select.value !== 'packaged' || !owner();
        if (select.value === 'packaged' && !inv().packageOpeningPolicy) inv().packageOpeningPolicy = 'automatic';
        if (select.value === 'packaged') { (inv().products||[]).forEach(product=>{if(product.unit==='mL'&&product.packages?.length)product.packagedModeManaged=true}); save(); }
      });
    }
  }

  // Deterministic bounded search: minimize package count, then excess stock,
  // then prefer the lexically stable package-id sequence. Single sufficient
  // packages therefore choose the smallest size that covers the deficit.
  function choosePackages(packages, need) {
    const items = packages.filter(p => num(p.sizeBase ?? p.sizeMl) > 0 && Number.isInteger(num(p.unopenedCount)) && num(p.unopenedCount) > 0)
      .map(p => ({ id:String(p.id), size:num(p.sizeBase ?? p.sizeMl), count:num(p.unopenedCount) })).sort((a,b) => a.size-b.size || a.id.localeCompare(b.id));
    if (!(need > 1e-9)) return [];
    if (!items.length || items.reduce((sum,p)=>sum+p.size*p.count,0)+1e-9 < need) return null;
    const maxPackages = items.reduce((sum,p)=>sum+p.count,0);
    let nodes = 0;
    for (let targetCount = 1; targetCount <= maxPackages; targetCount++) {
      let best = null;
      const counts = Array(items.length).fill(0);
      const search = (i, remaining, total) => {
        if (++nodes > 80000) return;
        if (i === items.length) {
          if (remaining === 0 && total + 1e-9 >= need) {
            const chosen = counts.flatMap((count,ix)=>Array(count).fill(items[ix].id));
            const candidate = { total, chosen, tie: chosen.join('|') };
            if (!best || total < best.total - 1e-9 || (Math.abs(total-best.total)<=1e-9 && candidate.tie < best.tie)) best = candidate;
          }
          return;
        }
        const item=items[i], upper=Math.min(item.count,remaining);
        for(let count=upper;count>=0;count--){
          const next=total+count*item.size, left=remaining-count;
          const maxRest=items.slice(i+1).reduce((s,p)=>s+p.size*p.count,0);
          if(next+maxRest+1e-9 < need) continue;
          counts[i]=count; search(i+1,left,next);
        }
        counts[i]=0;
      };
      search(0,targetCount,0);
      if (best) return best.chosen;
      if (nodes > 80000) break;
    }
    // Bounded fallback remains deterministic and minimizes opened packages by
    // taking larger units first, with package id as a stable tie breaker.
    const chosen=[]; let remaining=need;
    for(const item of [...items].sort((a,b)=>b.size-a.size||a.id.localeCompare(b.id))){
      const count=Math.min(item.count,Math.max(0,Math.ceil((remaining-1e-9)/item.size)));
      chosen.push(...Array(count).fill(item.id)); remaining-=count*item.size; if(remaining<=1e-9) break;
    }
    return remaining<=1e-9?chosen:null;
  }
  window.lndChoosePackages = choosePackages;

  // The base deduction already snapshots all inventory and applies every stock
  // line atomically. This wrapper arranges the selected package order, delegates
  // consumption to that engine, then records zero-net transfers only on success.
  const e = engine();
  const planContexts=new WeakMap();
  window.__lndBeginPlanReconciliation=load=>{
    if(!load?.inventoryDeduction)return;
    const eventId=`${load.inventoryDeduction.id||load.id}:amend:${Date.now()}`;
    planContexts.set(load,{previous:activeConsumption,eventId});
    activeConsumption={load,eventId};
  };
  window.__lndEndPlanReconciliation=load=>{
    const context=planContexts.get(load);if(!context)return;
    activeConsumption=context.previous;planContexts.delete(load);
    const ids=(inv().movements||[]).filter(m=>m.kind==='package_opening'&&m.eventId===context.eventId).map(m=>m.id);
    if(load.inventoryDeduction)load.inventoryDeduction.movementIds=[...new Set([...(load.inventoryDeduction.movementIds||[]),...ids])];
  };
  if (e && !e.__v27) {
    e.__v27 = true;
    const baseTake=e.take;
    const orderedTake=function(product,quantity){
      const packageAccounting=product.packagedModeManaged||(window.inventoryMode?.()==='packaged'&&product.unit==='mL');
      if(!packageAccounting||!product.packages?.length)return baseTake(product,quantity);
      let left=num(quantity); if(left<=1e-9)return true;
      const packagesBefore=product.packages.map(pack=>({id:String(pack.id),label:pack.label||pack.name||'Package',size:num(pack.sizeBase??pack.sizeMl),unopened:num(pack.unopenedCount),opened:e.packageOpen(product,pack)}));
      // Spend loose opened containers and opened packages before transferring
      // unopened packages. All mutations are inside the base engine snapshot.
      if(product.unit==='mL')for(const container of (inv().containers||[]).filter(c=>c.productId===product.id)){
        const used=Math.min(left,num(container.qtyMl));container.qtyMl=num(container.qtyMl)-used;left-=used;if(left<=1e-9)break;
      }
      for(const pack of product.packages){const open=e.packageOpen(product,pack),used=Math.min(left,open);e.setPackageOpen(product,pack,open-used);left-=used;if(left<=1e-9)break}
      if(left<=1e-9)return true;
      if(product.packagedModeManaged) { const loose=Math.max(0,num(product.stockQty??product.stockPc)),used=Math.min(left,loose);product.stockQty=loose-used;if(product.unit==='pc')product.stockPc=product.stockQty;left-=used;if(left<=1e-9)return true; }
      let selection=state.__lndPackageSelection?.[product.id];
      if(!selection&&window.inventoryMode?.()==='packaged'&&inv().packageOpeningPolicy==='attendant')return false;
      if(!selection)selection=choosePackages(product.packages,left)||[];
      const selectedCounts=new Map();selection.forEach(id=>selectedCounts.set(String(id),(selectedCounts.get(String(id))||0)+1));
      for(const id of selection){
        if(left<=1e-9)break;const pack=product.packages.find(p=>String(p.id)===String(id));if(!pack||num(pack.unopenedCount)<1)return false;
        const size=num(pack.sizeBase??pack.sizeMl);if(size<=0)return false;
        pack.unopenedCount=num(pack.unopenedCount)-1;const used=Math.min(left,size);e.setPackageOpen(product,pack,size-used);left-=used;
      }
      if(left>1e-7)return false;
      const context=activeConsumption,eventId=context?.eventId||`inventory-opening:${product.id}:${Date.now()}`;
      for(const before of packagesBefore){
        const pack=product.packages.find(item=>String(item.id)===before.id);if(!pack)continue;
        const unopened=num(pack.unopenedCount),opened=e.packageOpen(product,pack),transferred=(before.unopened-unopened)*before.size;
        if(transferred<=1e-9||inv().movements.some(m=>m.kind==='package_opening'&&m.eventId===eventId&&m.packageId===before.id))continue;
        const id=`${eventId}:open:${before.id}`;
        inv().movements.unshift({id,ts:Date.now(),productId:product.id,packageId:before.id,kind:'package_opening',qty:0,unit:product.unit,eventId,loadId:context?.load?.id||null,transactionId:context?.load?window.txnForLoad?.(context.load)?.id||null:null,actor:window.currentUserName?.()||'User',reason:context?.load?.inventoryPackageReason||'Package opened to supply inventory operation',before:{unopenedCount:before.unopened,openedQuantity:before.opened},after:{unopenedCount:unopened,openedQuantity:opened},transferredQuantity:transferred});
      }
      return true;
    };
    e.take=orderedTake;e.replaceTake(orderedTake);
    const baseApply=window.applyInventoryDeduction;
    const invokeBase=(load,trigger)=>{
      const prior=activeConsumption;activeConsumption={load,eventId:load.inventoryDeduction?.id||`${load.id}:consumption`};
      let result;try{result=baseApply(load,trigger)}finally{activeConsumption=prior}
      if(result?.status==='applied'&&!result.duplicate){const ids=(inv().movements||[]).filter(m=>m.kind==='package_opening'&&m.eventId===(load.inventoryDeduction?.id||`${load.id}:consumption`)).map(m=>m.id);load.inventoryDeduction.movementIds=[...new Set([...(load.inventoryDeduction.movementIds||[]),...ids])];}
      return result;
    };
    if(typeof baseApply==='function') window.applyInventoryDeduction=function(load,trigger){
      if(!load || window.inventoryMode?.()!=='packaged' || inv().automaticDeduction===false) return invokeBase(load,trigger);
      const plan=Array.isArray(load.inventoryDeduction?.plan)?load.inventoryDeduction.plan:(window.buildInventoryPlan?.(load)||[]);
      const before=new Map(); const requested={}; const shortages=[];
      for(const line of plan){
        const product=inv().products.find(p=>p.id===line.productId); if(!product?.packages?.length||(product.unit!=='mL'&&!product.packagedModeManaged)) continue;
      const pkgs=product.packages, opened=pkgs.reduce((n,p)=>n+num(p.openedQty??p.openedRemainingMl),0)
          +(product.unit==='mL'?(inv().containers||[]).filter(c=>c.productId===product.id).reduce((n,c)=>n+num(c.qtyMl),0):0)
          +Math.max(0,num(product.stockQty??product.stockPc));
        const deficit=Math.max(0,num(line.qty)-opened); if(deficit<=1e-9) continue;
        const selected=load.inventoryPackageSelection?.[product.id] || (inv().packageOpeningPolicy==='attendant' ? null : choosePackages(pkgs,deficit));
        if(!selected){if(e.stock(product)+1e-9>=num(line.qty))shortages.push({product,deficit,packages:pkgs.filter(p=>num(p.unopenedCount)>0)});continue}
        const selection=selected.map(String); const supplied=selection.reduce((n,id)=>{const p=pkgs.find(x=>String(x.id)===id);return n+(p?num(p.sizeBase??p.sizeMl):0)},0);
        if(supplied+1e-9<deficit){shortages.push({product,deficit,packages:pkgs.filter(p=>num(p.unopenedCount)>0)});continue}
        requested[product.id]=selection;
        before.set(product.id,pkgs.map(p=>({id:String(p.id),label:p.label||p.name||p.sizeLabel||'Package',size:num(p.sizeBase??p.sizeMl),unopened:num(p.unopenedCount),opened:num(p.openedQty??p.openedRemainingMl)})));
      }
      if(shortages.length){
        if(inv().packageOpeningPolicy!=='attendant') return invokeBase(load,trigger);
        const pending=invokeBase(load,trigger);
        if(pending?.status==='applied')return pending;
        if(!load.__lndPackagePromptOpen) { load.__lndPackagePromptOpen=true; promptPackageSelection(load,trigger,shortages).finally(()=>{load.__lndPackagePromptOpen=false}); }
        return {...pending,packageSelectionRequired:true,missing:shortages.map(x=>({productId:x.product.id,qty:x.deficit}))};
      }
      const prior=state.__lndPackageSelection; state.__lndPackageSelection=requested;
      const result=invokeBase(load,trigger); state.__lndPackageSelection=prior;
      if(result?.status==='applied'&&!result.duplicate){
        const eventId=load.inventoryDeduction?.id || `${load.id}:consumption`;
        for(const [productId,oldPackages] of before){
          const product=inv().products.find(p=>p.id===productId); if(!product) continue;
          for(const old of oldPackages){
            const current=product.packages.find(p=>String(p.id)===old.id); if(!current) continue;
            const opened=num(current.openedQty??current.openedRemainingMl), unopened=num(current.unopenedCount);
            const transferred=(old.unopened-unopened)*old.size; if(transferred<=1e-9) continue;
            if((inv().movements||[]).some(m=>m.kind==='package_opening'&&m.eventId===eventId&&m.packageId===old.id)) continue;
            const openingId=`${eventId}:open:${old.id}`;
            inv().movements.unshift({id:openingId,ts:Date.now(),productId,packageId:old.id,kind:'package_opening',qty:0,unit:product.unit,eventId,loadId:load.id,transactionId:window.txnForLoad?.(load)?.id||null,actor:window.currentUserName?.()||'User',reason:load.inventoryPackageReason||'Package opened to supply consumption',before:{unopenedCount:old.unopened,openedQuantity:old.opened},after:{unopenedCount:unopened,openedQuantity:opened},transferredQuantity:transferred});
            load.inventoryDeduction.movementIds=[...(load.inventoryDeduction.movementIds||[]),openingId];
          }
        }
        save();
      }
      return result;
    };
    const originalRetry=window.retryInventoryDeductions;
    if(typeof originalRetry==='function')window.retryInventoryDeductions=function(){
      let applied=0,adjusted=0;
      for(const transaction of state.transactions||[])for(const load of transaction.loads||[]){
        if(load.inventoryDeduction?.status==='pending'&&window.applyInventoryDeduction(load,load.inventoryDeduction.trigger).status==='applied')applied++;
        else if(load.inventoryDeduction?.pendingAdjustments){window.__lndBeginPlanReconciliation?.(load);try{if(window.reconcileInventoryPlan?.(load,load.inventoryDeduction.pendingPlan||load.inventoryDeduction.plan||window.buildInventoryPlan(load)))adjusted++}finally{window.__lndEndPlanReconciliation?.(load)}}
      }
      save();const total=applied+adjusted;window.toast?.(total?`${total} pending inventory update${total===1?'':'s'} completed`:'No pending deductions could be completed');return total;
    };
  }

  async function promptPackageSelection(load,trigger,shortages){
    const html=`<div class="instruction-kicker">OPEN INVENTORY PACKAGE</div><h2>Select package opened</h2><p>Select the package quantity physically opened. Consumption starts only after all required stock is available.</p>${shortages.map((entry,index)=>`<fieldset class="lnd-package-choice"><legend>${esc(entry.product.name)} — ${entry.deficit} ${esc(entry.product.unit)} needed</legend>${entry.packages.map(p=>`<label><input type="number" min="0" step="1" max="${Math.max(0,num(p.unopenedCount))}" value="0" data-open-product="${esc(entry.product.id)}" data-open-package="${esc(p.id)}"> ${esc(p.label||p.name||`${p.sizeBase??p.sizeMl} ${entry.product.unit}`)} (${num(p.unopenedCount)} available)</label>`).join('')}</fieldset>`).join('')}<div class="field"><label>Reason</label><input id="lndPackageReason" value="Order consumption"></div><div class="actions"><button class="primary" id="lndPackageContinue">Open and continue</button><button class="secondary" id="lndPackageCancel">Cancel</button></div>`;
    const promise=window.openModal?.(html); if(!promise)return;
    setTimeout(()=>{$('#lndPackageContinue').onclick=()=>{const selection={};let valid=true;for(const entry of shortages){const selected=$$(`[data-open-product="${CSS.escape(entry.product.id)}"]`).filter(input=>num(input.value)>0);const ids=[];let total=0;for(const input of selected){const quantity=num(input.value);if(!Number.isInteger(quantity)||quantity<0||quantity>num(entry.packages.find(p=>String(p.id)===input.dataset.openPackage)?.unopenedCount)){valid=false;break}const pkg=entry.packages.find(p=>String(p.id)===input.dataset.openPackage);for(let i=0;i<quantity;i++){ids.push(String(pkg.id));total+=num(pkg.sizeBase??pkg.sizeMl)}}if(total+1e-9<entry.deficit)valid=false;selection[entry.product.id]=ids}if(!valid){window.toast?.('Select enough available packages using whole package counts.');return}window.closeModal?.({selection,reason:$('#lndPackageReason')?.value.trim()})};$('#lndPackageCancel').onclick=()=>window.closeModal?.(null)},0);
    const answer=await promise;if(!answer)return;
    load.inventoryPackageSelection=answer.selection; load.inventoryPackageReason=answer.reason||'Order consumption';
    const result=window.applyInventoryDeduction(load,trigger);
    if(result?.status==='applied'){
      delete load.inventoryPackageSelection; save();
      if(load.inventoryTrigger==='stage_start'){
        const transaction=window.txnForLoad?.(load),machine=load.machine;
        if(machine&&window.assignMachine)window.assignMachine(load,machine,true);else if(window.startStageWithoutMachine)window.startStageWithoutMachine(load,'W',true);
      }
    }
  }

  // Owner-only packaging reconciliation changes package distribution while
  // preserving the product's total on-hand quantity. Stock Adjustment remains
  // the separate route for real physical surplus or shortage.
  async function configurePackages(productId){
    if(!owner())return permissionDenied();const product=inv().products.find(p=>p.id===productId);if(!product)return;
    const promise=window.openModal?.(`<div class="instruction-kicker">PACKAGED INVENTORY</div><h2>Configure ${esc(product.name)}</h2><p>Existing stock (${engine().stock(product)} ${esc(product.unit)}) stays unchanged. Add package sizes with zero quantity, then use Reconcile Packaging to distribute existing stock without changing the total.</p><div class="field"><label>Package name</label><input id="lndNewPackageName" placeholder="e.g. 500 mL bottle"></div><div class="field"><label>Package size (${esc(product.unit)})</label><input id="lndNewPackageSize" type="number" min="0.000001" step="any"></div><div class="field"><label>Reason</label><input id="lndNewPackageReason" value="Packaging definition added"></div><div class="actions"><button class="primary" id="lndNewPackageSave">Save package size</button><button class="secondary" id="lndNewPackageCancel">Cancel</button></div>`);
    if(!promise)return;setTimeout(()=>{$('#lndNewPackageSave').onclick=()=>window.closeModal?.({name:$('#lndNewPackageName').value.trim(),size:Number($('#lndNewPackageSize').value),reason:$('#lndNewPackageReason').value.trim()});$('#lndNewPackageCancel').onclick=()=>window.closeModal?.(null)},0);
    const result=await promise;if(!result)return;if(!result.name||!Number.isFinite(result.size)||result.size<=0||!result.reason)return window.toast?.('Enter a valid package size and reason.');
    const before=structuredClone(inv()),oldTotal=engine().stock(product);try{product.packages=product.packages||[];const id=`pack-${product.id}-${Date.now()}`;product.packagedModeManaged=true;product.packages.push({id,label:result.name,sizeBase:result.size,...(product.unit==='mL'?{sizeMl:result.size}:{}),unopenedCount:0,openedQty:0,...(product.unit==='mL'?{openedRemainingMl:0}:{})});if(Math.abs(engine().stock(product)-oldTotal)>1e-9)throw Error('Package definition changed stock');inv().movements.unshift({id:`${id}:configured`,ts:Date.now(),productId:product.id,packageId:id,kind:'packaging_configured',qty:0,actor:window.currentUserName?.()||'Owner',reason:result.reason,before:{stock:oldTotal},after:{stock:engine().stock(product)}});window.audit?.('INVENTORY_PACKAGING_CONFIGURED','inventory',product.id,`Package size ${result.name} configured; stock unchanged`,result.reason);save();window.renderInventory?.()}catch(error){state.inventory=before;window.toast?.('Package configuration failed; inventory was restored.')}
  }
  async function receivePackages(productId){
    if(!owner())return permissionDenied();const product=inv().products.find(p=>p.id===productId);if(!product?.packages?.length)return;
    const choices=product.packages.map((p,i)=>`<label>${esc(p.label||p.name||p.sizeBase||p.sizeMl)}<input data-receive-package="${i}" type="number" min="0" step="1" value="0"></label>`).join('');
    const promise=window.openModal?.(`<div class="instruction-kicker">STOCK RECEIVED</div><h2>Replenish ${esc(product.name)}</h2>${choices}<div class="field"><label>Reason</label><input id="lndReceivePackageReason" value="Stock received"></div><div class="actions"><button class="primary" id="lndReceivePackageSave">Receive stock</button><button class="secondary" id="lndReceivePackageCancel">Cancel</button></div>`);if(!promise)return;
    setTimeout(()=>{$('#lndReceivePackageSave').onclick=()=>window.closeModal?.({counts:product.packages.map((p,i)=>Number($(`[data-receive-package="${i}"]`).value)),reason:$('#lndReceivePackageReason').value.trim()});$('#lndReceivePackageCancel').onclick=()=>window.closeModal?.(null)},0);
    const result=await promise;if(!result)return;if(result.counts.some(n=>!Number.isInteger(n)||n<0)||!result.counts.some(n=>n>0)||!result.reason)return window.toast?.('Enter one or more whole package quantities and a reason.');
    const before=structuredClone(inv());try{const changes=[];let addedQuantity=0;product.packages.forEach((p,i)=>{if(result.counts[i]){const old=num(p.unopenedCount),added=result.counts[i];p.unopenedCount=old+added;addedQuantity+=added*num(p.sizeBase??p.sizeMl);changes.push({id:String(p.id),before:old,after:p.unopenedCount,added})}});inv().movements.unshift({id:`package-receive:${product.id}:${Date.now()}`,ts:Date.now(),productId:product.id,kind:'package_replenishment',qty:addedQuantity,unit:product.unit,actor:window.currentUserName?.()||'Owner',reason:result.reason,before:{packages:changes.map(x=>({id:x.id,unopened:x.before}))},after:{packages:changes.map(x=>({id:x.id,unopened:x.after})),addedQuantity}});window.audit?.('INVENTORY_RECEIVED','inventory',product.id,`${addedQuantity} ${product.unit} received as packaged stock`,result.reason);save();window.renderInventory?.()}catch(error){state.inventory=before;window.toast?.('Replenishment failed; inventory was restored.')}
  }
  function bindReconcileButtons(){
    if(window.inventoryMode?.()!=='packaged'||!owner())return;
    $$('.m4-basic-row,[data-v26-product-id],.inv-product').forEach(row=>{
      const productId=row.dataset.v26ProductId||row.querySelector('[data-m4-configure]')?.dataset.m4Configure||row.querySelector('[data-m4-adjust]')?.dataset.m4Adjust;
      const product=inv().products.find(p=>p.id===productId); if(!product||row.querySelector('[data-lnd-reconcile-packaging]'))return;
      if(!product.packagedModeManaged&&product.unit!=='mL'){const configure=document.createElement('button');configure.type='button';configure.className='secondary';configure.dataset.lndConfigurePackages=product.id;configure.textContent='Configure packages';configure.onclick=()=>configurePackages(product.id);(row.querySelector('.m4-basic-actions')||row.querySelector('.inv-product-actions')||row).append(configure);return}
      if(!product.packages?.length){const configure=document.createElement('button');configure.type='button';configure.className='secondary';configure.dataset.lndConfigurePackages=product.id;configure.textContent='Configure packages';configure.onclick=()=>configurePackages(product.id);(row.querySelector('.m4-basic-actions')||row.querySelector('.inv-product-actions')||row).append(configure);return}
      const receive=document.createElement('button');receive.type='button';receive.className='secondary';receive.dataset.lndReceivePackages=product.id;receive.textContent='Receive packages';receive.onclick=async()=>{receive.disabled=true;try{await receivePackages(product.id)}finally{receive.disabled=false}};(row.querySelector('.m4-basic-actions')||row.querySelector('.inv-product-actions')||row).append(receive);
      const button=document.createElement('button');button.type='button';button.className='secondary';button.dataset.lndReconcilePackaging=product.id;button.textContent='Reconcile Packaging';button.onclick=async()=>{button.disabled=true;try{await reconcilePackaging(product.id)}finally{button.disabled=false}};(row.querySelector('.m4-basic-actions')||row.querySelector('.inv-product-actions')||row).append(button);
    });
  }
  async function reconcilePackaging(productId){
    if(!owner())return permissionDenied();const product=inv().products.find(p=>p.id===productId);if(!product?.packages?.length)return;
    const beforeTotal=engine().stock(product),packages=product.packages;
    const html=`<div class="instruction-kicker">OWNER INVENTORY</div><h2>Reconcile ${esc(product.name)} packaging</h2><p>Correct how stock is distributed between unopened packages, opened stock and loose/unclassified stock. Total available must remain ${beforeTotal} ${esc(product.unit)}. For a real count difference, use Stock Adjustment.</p><div class="field"><label>Loose / unclassified stock (${esc(product.unit)})</label><input id="lndReconcileLoose" type="number" min="0" step="any" value="${num(product.stockQty??product.stockPc)}"></div>${packages.map((p,i)=>`<fieldset><legend>${esc(p.label||p.name||`${p.sizeBase??p.sizeMl} ${product.unit}`)}</legend><div class="field"><label>Unopened packages (whole units)</label><input type="number" min="0" step="1" data-reconcile-unopened="${i}" value="${num(p.unopenedCount)}"></div><div class="field"><label>Opened stock (${esc(product.unit)})</label><input type="number" min="0" step="any" data-reconcile-opened="${i}" value="${num(p.openedQty??p.openedRemainingMl)}"></div></fieldset>`).join('')}<div class="field"><label>Reason</label><textarea id="lndReconcileReason"></textarea></div><div class="actions"><button class="primary" id="lndReconcileSave">Save reconciliation</button><button class="secondary" id="lndReconcileCancel">Cancel</button></div>`;
    const promise=window.openModal?.(html);if(!promise)return;
    setTimeout(()=>{$('#lndReconcileSave').onclick=()=>window.closeModal?.({values:packages.map((p,i)=>({unopened:Number($(`[data-reconcile-unopened="${i}"]`).value),opened:Number($(`[data-reconcile-opened="${i}"]`).value)})),loose:Number($('#lndReconcileLoose').value),reason:$('#lndReconcileReason').value.trim()});$('#lndReconcileCancel').onclick=()=>window.closeModal?.(null)},0);
    const answer=await promise;if(!answer)return;
    if(!answer.reason)return window.toast?.('A reconciliation reason is required.');
    if(!Number.isFinite(answer.loose)||answer.loose<0||answer.values.some(v=>!Number.isInteger(v.unopened)||v.unopened<0||!Number.isFinite(v.opened)||v.opened<0))return window.toast?.('Loose stock and opened quantities must be non-negative; package counts must be whole numbers.');
    const snapshot=structuredClone(inv()),old=packages.map(p=>({id:String(p.id),unopened:num(p.unopenedCount),opened:num(p.openedQty??p.openedRemainingMl)})),oldLoose=num(product.stockQty??product.stockPc);
    try{
      product.stockQty=answer.loose;if(product.unit==='pc')product.stockPc=answer.loose;packages.forEach((p,i)=>{p.unopenedCount=answer.values[i].unopened;engine().setPackageOpen(product,p,answer.values[i].opened)});
      const afterTotal=engine().stock(product);if(Math.abs(afterTotal-beforeTotal)>1e-7)throw Error('Packaging reconciliation must not change total stock');
      const eventId=`package-reconcile:${product.id}:${Date.now()}`;
      inv().movements.unshift({id:eventId,ts:Date.now(),productId:product.id,kind:'packaging_reconciliation',qty:0,unit:product.unit,eventId,actor:window.currentUserName?.()||'Owner',reason:answer.reason,before:{loose:oldLoose,packages:old,total:beforeTotal},after:{loose:answer.loose,packages:packages.map(p=>({id:String(p.id),unopened:num(p.unopenedCount),opened:num(p.openedQty??p.openedRemainingMl)})),total:afterTotal}});
      window.audit?.('INVENTORY_PACKAGING_RECONCILED','inventory',product.id,`Packaging distribution reconciled; total preserved at ${afterTotal} ${product.unit}`,answer.reason);save();window.renderInventory?.();window.toast?.('Packaging distribution reconciled; total stock unchanged.');
    }catch(error){state.inventory=snapshot;window.toast?.(error.message||'Reconciliation failed; inventory was restored.');}
  }
  const oldRenderInventory=window.renderInventory;
  if(typeof oldRenderInventory==='function')window.renderInventory=function(...args){ensurePackagedModeOption();const result=oldRenderInventory.apply(this,args);bindReconcileButtons();const field=$('#lndPackagePolicyField');if(field)field.hidden=window.inventoryMode?.()!=='packaged'||!owner();return result};

  ensureCustomerControls(); ensurePackagedModeOption();
  $('#customerSearch')?.addEventListener('input', () => window.renderCustomers?.());
  $('#nav [data-screen="customers"]')?.addEventListener('click', () => setTimeout(() => window.renderCustomers?.(), 0));
  window.renderCustomers?.();
  const style=document.createElement('style');style.textContent='.lnd-package-choice{margin:10px 0;padding:10px;border:1px solid #d7e0e6;border-radius:9px}.lnd-package-choice label{display:flex;align-items:center;gap:8px;margin:8px 0}.lnd-package-choice input[type=number]{width:76px;min-height:40px}#lndPackagePolicyField{margin-top:12px}';document.head.append(style);
})();
