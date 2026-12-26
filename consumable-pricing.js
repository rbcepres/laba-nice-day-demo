/* Per-load consumable pricing and use snapshots. Historical loads are never recalculated. */
(()=>{
  const appState=()=>typeof state!=='undefined'?state:window.state;
  const appCart=()=>typeof cart!=='undefined'?cart:window.cart;
  const appOptions=()=>typeof cartOptions!=='undefined'?cartOptions:window.cartOptions;
  const baseCartSubtotal=window.cartSubtotal;
  const baseRenderCart=window.renderCart;
  const baseEnsureOptions=window.ensureCartOptions;
  const baseLoadsFromCart=window.loadsFromCart;
  const baseServiceUsesSupplies=window.serviceUsesSupplies;
  const baseServiceSupplyNeeds=window.serviceSupplyNeeds;
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const money=value=>Number.isFinite(Number(value))&&Number(value)>=0?Number(value):0;
  const kindCategory=value=>{const key=String(value||'').trim().toLocaleLowerCase();if(key==='detergent')return'detergent';if(['fabcon','fabric softener','fabric conditioner'].includes(key))return'fabcon';return null;};
  // The inventory engine owns the canonical product catalog; state.inventory is
  // retained for settings/default references and older persisted installations.
  const products=()=>window.lndInventoryEngineV2?.engine?.()?.snapshot?.().products||appState()?.inventory?.products||[];
  const product=id=>products().find(item=>String(item.id)===String(id)&&item.active!==false&&item.archived!==true);
  const productFor=(value,kind)=>product(value==='shop'?(kind==='detergent'?appState()?.inventory?.defaults?.detergent:appState()?.inventory?.defaults?.fabcon):value);
  const defaultProduct=kind=>kind==='detergent'?appState()?.inventory?.defaults?.detergent:appState()?.inventory?.defaults?.fabcon;
  const isShopSelection=(value,kind)=>!!productFor(value,kind)&&value!=='customer'&&value!=='none';
  const usageFor=(p,kind)=>{
    const raw=p?.consumption?.usagePerLoad??p?.usagePerLoad??p?.basicUsagePerLoad;
    const n=Number(raw);return raw!==undefined&&raw!==null&&Number.isFinite(n)&&n>=0?n:(kind==='detergent'?70:80);
  };
  const extraFor=p=>{
    const raw=p?.consumption?.extraServingQuantity??p?.extraServingQuantity;
    const n=Number(raw);return raw!==undefined&&raw!==null&&Number.isFinite(n)&&n>=0?n:(money(p?.pricing?.surchargePerLoad)>0?20:40);
  };
  const loadAddon=kind=>(appState()?.catalog||[]).find(item=>item.active!==false&&item.kind==='load_addon'&&item.inventoryCategory===kind);
  const addonPrice=kind=>money(loadAddon(kind)?.price);
  const workflowKey=service=>[...(service?.workflow||[])].map(x=>String(x).toLowerCase()).sort().join('|');
  const expectedWorkflow=['dry','fold','wash'].join('|');
  if(baseServiceUsesSupplies)window.serviceUsesSupplies=service=>service?.id==='regular'||baseServiceUsesSupplies(service);
  if(baseServiceSupplyNeeds)window.serviceSupplyNeeds=service=>['regular','full'].includes(service?.id)?{...baseServiceSupplyNeeds(service),detergent:true,fabcon:true}:baseServiceSupplyNeeds(service);
  function packageServices(){
    const catalog=appState()?.catalog||[],regular=catalog.find(item=>item.id==='regular'),full=catalog.find(item=>item.id==='full');
    return {regular,full};
  }
  function serviceConfigurationError(){
    const {regular,full}=packageServices();
    if(!regular||regular.active===false||regular.kind!=='service'||workflowKey(regular)!==expectedWorkflow)return 'The Regular Wash/Dry/Fold service mapping is missing or invalid. In Settings → Services, restore the active Regular service with Wash, Dry and Fold.';
    if(!full||full.active===false||full.kind!=='service'||workflowKey(full)!==expectedWorkflow)return 'Full Service is unavailable or does not map to Wash, Dry and Fold. In Settings → Services, restore the active Full Service mapping.';
    if(!Number.isFinite(Number(regular.price))||Number(regular.price)<0||!Number.isFinite(Number(full.price))||Number(full.price)<0)return 'Regular and Full Service prices must be valid non-negative amounts.';
    if(!window.serviceSupplyNeeds?.(full)?.detergent||!window.serviceSupplyNeeds?.(full)?.fabcon)return 'Full Service must include both detergent and fabcon. In Settings → Services, enable both supply categories.';
    if(!products().some(p=>p.active!==false&&kindCategory(p.category)==='detergent'&&String(p.baseUnit||'').toLowerCase()==='ml')||!products().some(p=>p.active!==false&&kindCategory(p.category)==='fabcon'&&String(p.baseUnit||'').toLowerCase()==='ml'))return 'Full Service needs an active mL detergent product and fabcon product. Add or reactivate both products in Inventory.';
    const initialTotal=Number(regular.price)+30, savings=initialTotal-Number(full.price);
    if(!(savings>0))return 'Full Service must be less than Regular Wash/Dry/Fold plus the two ₱15 initial shop servings. Review service prices in Settings → Services.';
    return null;
  }
  function originalEnsure(serviceId,count){
    const options=appOptions()?.[serviceId],before=options?.length||0;
    baseEnsureOptions?.(serviceId,count);
    if(serviceId==='regular'){
      const rows=appOptions()?.regular||[];
      for(let i=before;i<rows.length;i++)rows[i]={...rows[i],detergent:'customer',fabcon:'customer'};
    }
    if(serviceId==='full'){
      const rows=appOptions()?.full||[];
      for(let i=before;i<rows.length;i++){delete rows[i].__autoFullFromRegular;delete rows[i].__autoFullOriginalServiceId;}
    }
  }
  if(baseEnsureOptions)window.ensureCartOptions=originalEnsure;

  function reconcileAutoFullConversions(){
    const current=appCart(),options=appOptions();if(!current||!options)return;
    if(Number(current.regular)>0)originalEnsure('regular',Number(current.regular));
    if(Number(current.full)>0)originalEnsure('full',Number(current.full));
    const regularRows=Number(current.regular)>0?(options.regular||[]).slice(0,Number(current.regular)):[];
    const fullRows=Number(current.full)>0?(options.full||[]).slice(0,Number(current.full)):[];
    const nextRegular=[],nextFull=[];
    for(const row of fullRows){
      if(row.__autoFullFromRegular&&!['detergent','fabcon'].every(kind=>isShopSelection(row[kind],kind))){
        const back={...row};delete back.__autoFullFromRegular;delete back.__autoFullOriginalServiceId;nextRegular.push(back);
      }else nextFull.push(row);
    }
    const configError=serviceConfigurationError();
    for(const row of regularRows){
      const eligible=['detergent','fabcon'].every(kind=>isShopSelection(row[kind],kind));
      if(eligible&&!configError)nextFull.push({...row,__autoFullFromRegular:true,__autoFullOriginalServiceId:'regular'});
      else nextRegular.push(row);
    }
    if(nextRegular.length)current.regular=nextRegular.length;else delete current.regular;
    if(nextFull.length)current.full=nextFull.length;else delete current.full;
    options.regular=nextRegular;options.full=nextFull;
  }

  function initialQuantity(p,kind){return kind==='none'?0:usageFor(p,kind);}
  function lineFor(opt,kind){
    const selected=opt?.[kind]||'none',p=productFor(selected,kind),shop=!!p&&selected!=='customer'&&selected!=='none';
    const source=selected==='customer'?'customer':selected==='none'?'none':shop?'shop':'none';
    const initial=source==='none'?0:initialQuantity(p,kind),addon=loadAddon(kind);
    const paidCount=shop&&addon?Math.max(0,Math.floor(Number(opt?.[kind+'PaidServings'])||0)):0;
    const complimentary=shop?Math.max(0,Number(opt?.[kind+'ComplimentaryMl'])||0):0;
    const calculated=window.LNDConsumablePricingCore.calculateLine({source,productId:shop?p.id:null,initialQuantity:initial,extraServingQuantity:extraFor(p),paidServingCount:paidCount,complimentaryExtraQuantity:complimentary,pricePerServing:addonPrice(kind),premiumSurchargePerLoad:shop?money(p?.pricing?.surchargePerLoad):0});
    return {...calculated,kind,productName:shop?p.name:null,unit:p?.baseUnit||p?.unit||'mL',paidServingPrice:addonPrice(kind)};
  }
  const optionsFor=(sid,index)=>appOptions()?.[sid]?.[index]||{};
  function loadEntry(serviceId,index){
    let effectiveServiceId=serviceId;const opt=optionsFor(serviceId,index);
    if(serviceId==='regular'&&['detergent','fabcon'].every(kind=>isShopSelection(opt[kind],kind))&&!serviceConfigurationError())effectiveServiceId='full';
    const svc=(appState()?.catalog||[]).find(item=>item.id===effectiveServiceId),needs=window.serviceSupplyNeeds?.(svc)||{};
    const lines=[needs.detergent?lineFor(opt,'detergent'):null,needs.fabcon?lineFor(opt,'fabcon'):null].filter(Boolean);
    const premium=lines.reduce((sum,line)=>sum+line.premiumSurchargePerLoad,0),paid=lines.reduce((sum,line)=>sum+line.paidExtraCharge,0);
    const initial=effectiveServiceId==='full'?0:lines.filter(line=>line.source==='shop').length*15;
    const serviceDelta=effectiveServiceId==='full'&&serviceId==='regular'?Number(svc.price)-Number(packageServices().regular.price):0;
    const adjustment=serviceDelta+initial+premium+paid;
    return {serviceId:effectiveServiceId,cartServiceId:serviceId,index,adjustment,serviceDelta,initial,premium,paid,lines,automaticFullService:effectiveServiceId==='full'&&(serviceId==='regular'||!!opt.__autoFullFromRegular),autoSavings:effectiveServiceId==='full'&&(serviceId==='regular'||!!opt.__autoFullFromRegular)?Number(packageServices().regular.price)+30-Number(svc.price):0};
  }
  function orderLoads(){
    reconcileAutoFullConversions();const entries=[];
    for(const [sid,q] of Object.entries(appCart()||{})){
      const svc=(appState()?.catalog||[]).find(item=>item.id===sid);if(!svc||svc.kind!=='service'||!window.serviceUsesSupplies?.(svc))continue;
      for(let i=0;i<q;i++)entries.push(loadEntry(sid,i));
    }
    return entries;
  }
  function validateCart(){
    reconcileAutoFullConversions();
    const current=appCart()||{},options=appOptions()||{};
    const regularCount=Number(current.regular)||0,fullCount=Number(current.full)||0;
    if(regularCount&&(options.regular||[]).some(row=>['detergent','fabcon'].every(kind=>isShopSelection(row[kind],kind))))return serviceConfigurationError()||'A Regular Wash/Dry/Fold load with both shop supplies must be converted to Full Service before confirmation.';
    if(fullCount){const error=serviceConfigurationError();if(error)return error;for(let i=0;i<fullCount;i++){const row=options.full?.[i]||{};if(!['detergent','fabcon'].every(kind=>isShopSelection(row[kind],kind)))return `Full Service Load ${i+1} requires shop-provided detergent and fabcon. Choose both products or change the service to Regular.`;}}
    return null;
  }
  function chargeLines(entries){
    const out=[];
    for(const entry of entries||orderLoads())for(const line of entry.lines){
      const loadNo=entry.index+1;
      if(entry.serviceId!=='full'&&line.source==='shop')out.push({id:`consumable:${entry.serviceId}:${entry.index}:${line.kind}:initial`,name:`${line.kind==='detergent'?'Detergent':'Fabcon'} initial serving · Load ${loadNo}`,amount:15,component:'initial_consumable',loadIndex:entry.index,productId:line.productId,productName:line.productName});
      if(line.premiumSurchargePerLoad>0)out.push({id:`consumable:${entry.serviceId}:${entry.index}:${line.kind}:premium`,name:`${line.productName} premium · Load ${loadNo}`,amount:line.premiumSurchargePerLoad,component:'premium_surcharge',loadIndex:entry.index,productId:line.productId,productName:line.productName});
      if(line.paidExtraCharge>0)out.push({id:`consumable:${entry.serviceId}:${entry.index}:${line.kind}:paid-extra`,name:`Extra ${line.kind==='detergent'?'Detergent':'Fabcon'} · Load ${loadNo} (${line.paidServingCount} × ${line.extraServingQuantity} mL)`,amount:line.paidExtraCharge,component:'paid_extra',loadIndex:entry.index,productId:line.productId,productName:line.productName});
    }
    return out;
  }
  function applySnapshot(load,entry){
    load.serviceId=entry.serviceId;const service=(appState()?.catalog||[]).find(item=>item.id===entry.serviceId);if(service)load.workflow=[...(service.workflow||[])];
    load.consumables=load.consumables||{};delete load.consumables.__autoFullFromRegular;delete load.consumables.__autoFullOriginalServiceId;
    const actor=window.currentUser?.()||null;
    load.consumablePricing={version:2,serviceId:entry.serviceId,serviceName:service?.name||entry.serviceId,automaticFullService:!!entry.automaticFullService,sourceSnapshotAt:Date.now(),actorId:actor?.id||null,actorName:actor?.name||null,servicePriceSnapshot:Number(service?.price)||0,autoSavings:entry.autoSavings||0,supplies:entry.lines.map(line=>({...line,priceSnapshot:{initialCharge:entry.serviceId==='full'?0:(line.source==='shop'?15:0),premiumSurcharge:line.premiumSurchargePerLoad,paidExtraCharge:line.paidExtraCharge}}))};
    load.addons=load.addons||[];
    for(const line of entry.lines){load.consumables[line.kind]=line.source==='shop'?line.productId:line.source;load.addons=load.addons.filter(addon=>addon.id!==`${load.id}:${line.kind}:paid-extra`);if(line.paidServingCount>0)load.addons.push({id:`${load.id}:${line.kind}:paid-extra`,name:line.kind==='detergent'?'Extra Detergent':'Extra Fabcon',kind:'load_addon',inventoryCategory:line.kind,qty:line.paidServingCount,price:line.paidServingPrice,amount:line.paidExtraCharge,consumableProductId:line.productId,consumableProductName:line.productName,consumptionQuantity:line.paidExtraQuantity,preordered:true});}
    return load;
  }
  window.calculateConsumableOrderPricing=orderLoads;
  window.consumableOrderChargeLines=chargeLines;
  window.consumablePricingForLoad=loadEntry;
  window.applyConsumablePricingSnapshot=applySnapshot;
  window.validateConsumableOrder=validateCart;
  window.cartSubtotal=()=>{reconcileAutoFullConversions();return (baseCartSubtotal?.()||0)+orderLoads().reduce((sum,entry)=>sum+entry.adjustment,0);};
  if(baseLoadsFromCart)window.loadsFromCart=function(id){
    reconcileAutoFullConversions();const loads=baseLoadsFromCart(id),entries=orderLoads(),byRef=new Map(entries.map(item=>[`${item.cartServiceId}:${item.index}`,item]));
    for(const load of loads){const entry=byRef.get(String(load.cartRef||''));if(entry)applySnapshot(load,entry);}return loads;
  };
  const priorRequired=window.requiredMl;
  window.requiredMl=function(load,kind){const snapshot=load?.consumablePricing?.supplies?.find(item=>item.kind===kind),manual=window.lndExplicitMlOverride(load,kind);return window.LNDConsumablePricingCore.resolveActualQuantity({manualOverride:manual,snapshotQuantity:snapshot?.actualQuantity,configuredQuantity:priorRequired?.(load,kind)||0});};

  const previousManage=window.manageServiceLoadSupplies;
  window.manageServiceLoadSupplies=async function(serviceId,countOverride){
    const svc=(appState()?.catalog||[]).find(item=>item.id===serviceId),count=countOverride||appCart()?.[serviceId]||0;if(!svc||!count)return previousManage?.(serviceId);
    originalEnsure(serviceId,count);const opts=appOptions()[serviceId],needs=window.serviceSupplyNeeds?.(svc)||{},kinds=[['detergent','Detergent',window.supplyItems?.('detergent')||[]],['fabcon','Fabcon',window.supplyItems?.('fabcon')||[]]];
    const fields=(kind,label,items,index)=>{
      const opt=opts[index],allowNonShop=serviceId!=='full'||opt.__autoFullFromRegular===true,value=opt[kind]||'none',selectedValue=value==='shop'?defaultProduct(kind):value,p=productFor(value,kind),addon=loadAddon(kind),shop=isShopSelection(value,kind),initial=value==='none'?0:usageFor(p,kind),per=extraFor(p),paid=shop&&addon?Math.max(0,Math.floor(Number(opt[kind+'PaidServings'])||0)):0,comp=shop?Math.max(0,Number(opt[kind+'ComplimentaryMl'])||0):0;
      const choices=(allowNonShop?'<option value="none" '+(value==='none'?'selected':'')+'>No consumable</option><option value="customer" '+(value==='customer'?'selected':'')+'>Customer-provided</option>':'')+items.map(item=>'<option value="'+esc(item.id)+'" '+(String(selectedValue)===String(item.id)?'selected':'')+'>'+esc(item.name)+(String(item.id)===String(defaultProduct(kind))?' · Default':'')+'</option>').join('');
      const selector='<label>'+label+(serviceId==='full'&&!allowNonShop?' · required for Full Service':'')+'<select data-cp-source="'+kind+'" data-cp-index="'+index+'">'+choices+'</select></label>';
      const paidMarkup=addon?'<div class="cp-serving"><label>Paid extra servings · '+esc(addon.name)+' · <span data-cp-serving-size="'+kind+'" data-cp-index="'+index+'">'+per+'</span> mL / serving · ₱'+addonPrice(kind)+'</label><div class="cp-stepper"><button type="button" '+(shop?'':'disabled')+' data-cp-step="-1" data-cp-kind="'+kind+'" data-cp-index="'+index+'" aria-label="Remove one paid serving">−</button><input type="number" '+(shop&&addon?'':'disabled')+' min="0" step="1" value="'+paid+'" data-cp-paid="'+kind+'" data-cp-index="'+index+'"><button type="button" '+(shop?'':'disabled')+' data-cp-step="1" data-cp-kind="'+kind+'" data-cp-index="'+index+'" aria-label="Add one paid serving">+</button></div></div>':'<small>No linked Load Add-on is configured for this category.</small>';
      return '<section class="cp-consumable"><h4>'+label+'</h4>'+selector+'<div class="cp-preview" data-cp-preview="'+kind+'" data-cp-index="'+index+'">Initial '+initial+' mL · Total '+(initial+paid*per+comp)+' mL · Additional charge ₱'+(paid*addonPrice(kind))+'</div>'+paidMarkup+'<label>Complimentary extra (mL)<input type="number" '+(shop?'':'disabled')+' min="0" step="1" value="'+comp+'" data-cp-complimentary="'+kind+'" data-cp-index="'+index+'"></label></section>';
    };
    const rows=Array.from({length:count},(_,i)=>'<article class="cp-load" data-cp-load="'+i+'"><h3>Load '+(i+1)+'</h3>'+ (needs.detergent?fields('detergent','Detergent',kinds[0][2],i):'')+(needs.fabcon?fields('fabcon','Fabcon',kinds[1][2],i):'')+'</article>').join('');
    const pending=window.openModal('<div class="instruction-kicker">PER-LOAD CONSUMABLES</div><h2>'+esc(svc.name)+' · '+count+' load'+(count===1?'':'s')+'</h2><p>Choose supplies and set paid or complimentary extras. Total use and charges are calculated for each load.</p><div class="cp-load-list">'+rows+'</div><div class="actions"><button class="primary" id="cpSave">Save</button><button class="secondary" id="cpCancel">Cancel</button></div>');
    const refresh=()=>document.querySelectorAll('[data-cp-preview]').forEach(el=>{const kind=el.dataset.cpPreview,index=Number(el.dataset.cpIndex),select=document.querySelector('[data-cp-source="'+kind+'"][data-cp-index="'+index+'"]'),p=productFor(select?.value,kind),shop=isShopSelection(select?.value,kind),initial=select?.value==='none'?0:usageFor(p,kind),per=extraFor(p),paid=document.querySelector('[data-cp-paid="'+kind+'"][data-cp-index="'+index+'"]'),comp=document.querySelector('[data-cp-complimentary="'+kind+'"][data-cp-index="'+index+'"]'),addon=loadAddon(kind),serving=document.querySelector('[data-cp-serving-size="'+kind+'"][data-cp-index="'+index+'"]'),count=shop&&addon?Number(paid?.value)||0:0,extra=shop?Number(comp?.value)||0:0;if(serving)serving.textContent=String(per);[paid,comp,...document.querySelectorAll('[data-cp-step][data-cp-kind="'+kind+'"][data-cp-index="'+index+'"]')].filter(Boolean).forEach(control=>control.disabled=!shop||control.matches('[data-cp-paid]')&&!addon);if(!shop){if(paid)paid.value='0';if(comp)comp.value='0';}el.textContent='Initial '+initial+' mL · Total '+(initial+count*per+extra)+' mL · Additional charge ₱'+(count*addonPrice(kind));});
    setTimeout(()=>{
      const box=document.getElementById('genericModalBox');box?.querySelectorAll('[data-cp-source]').forEach(element=>element.addEventListener('change',refresh));box?.querySelectorAll('[data-cp-paid],[data-cp-complimentary]').forEach(element=>element.addEventListener('input',refresh));
      box?.querySelectorAll('[data-cp-step]').forEach(button=>button.onclick=()=>{const input=box.querySelector('[data-cp-paid="'+button.dataset.cpKind+'"][data-cp-index="'+button.dataset.cpIndex+'"]');if(input)input.value=Math.max(0,(Number(input.value)||0)+Number(button.dataset.cpStep));refresh();});
      document.getElementById('cpSave').onclick=()=>{
        const values=Array.from({length:count},(_,i)=>({detergent:needs.detergent?box.querySelector('[data-cp-source="detergent"][data-cp-index="'+i+'"]').value:null,fabcon:needs.fabcon?box.querySelector('[data-cp-source="fabcon"][data-cp-index="'+i+'"]').value:null,detergentPaidServings:Number(box.querySelector('[data-cp-paid="detergent"][data-cp-index="'+i+'"]')?.value)||0,fabconPaidServings:Number(box.querySelector('[data-cp-paid="fabcon"][data-cp-index="'+i+'"]')?.value)||0,detergentComplimentaryMl:Number(box.querySelector('[data-cp-complimentary="detergent"][data-cp-index="'+i+'"]')?.value)||0,fabconComplimentaryMl:Number(box.querySelector('[data-cp-complimentary="fabcon"][data-cp-index="'+i+'"]')?.value)||0}));
        if(values.some(value=>!Number.isSafeInteger(value.detergentPaidServings)||value.detergentPaidServings<0||!Number.isSafeInteger(value.fabconPaidServings)||value.fabconPaidServings<0||!Number.isFinite(value.detergentComplimentaryMl)||value.detergentComplimentaryMl<0||!Number.isFinite(value.fabconComplimentaryMl)||value.fabconComplimentaryMl<0)){window.toast?.('Use non-negative whole paid serving counts and non-negative complimentary mL.');return;}
        if(serviceId==='full'&&opts.some((old,index)=>!old.__autoFullFromRegular&&(!isShopSelection(values[index].detergent,'detergent')||!isShopSelection(values[index].fabcon,'fabcon')))){window.toast?.('Full Service requires shop-provided detergent and fabcon.');return;}
        window.closeModal(values);
      };
      document.getElementById('cpCancel').onclick=()=>window.closeModal(null);
    },0);
    const values=await pending;if(!values)return false;values.forEach((value,index)=>Object.assign(opts[index],value));reconcileAutoFullConversions();window.renderCart?.();return true;
  };
  const editAll=document.getElementById('modifyOrderSupplies');if(editAll)editAll.onclick=async()=>{reconcileAutoFullConversions();for(const id of Object.keys(appCart()||{}).filter(id=>Number(appCart()[id])>0&&window.serviceUsesSupplies?.((appState()?.catalog||[]).find(item=>item.id===id)))){const result=await window.manageServiceLoadSupplies(id);if(result===false)break;}};
  const restoreButton=document.getElementById('restoreOrderSuppliesStandard');if(restoreButton){const replacement=restoreButton.cloneNode(true);restoreButton.replaceWith(replacement);replacement.onclick=()=>{for(const [id,rows] of Object.entries(appOptions()||{}))if(Number(appCart()?.[id])>0)for(const option of rows){option.detergent='shop';option.fabcon='shop';option.detergentPaidServings=0;option.fabconPaidServings=0;option.detergentComplimentaryMl=0;option.fabconComplimentaryMl=0;}reconcileAutoFullConversions();window.renderCart?.();};}

  const dynamicStyle=document.createElement('style');dynamicStyle.textContent='.cp-auto-full-note{display:block;margin:5px 0 0;padding:6px 8px;border-left:3px solid #1684c2;background:#edf7fc;color:#174d6a;font-size:12px;font-weight:650}.cp-pricing-error{display:block;margin:7px 0;padding:8px 10px;border:1px solid #d99100;border-radius:8px;background:#fff8df;color:#684b00;font-size:12px;font-weight:650}';document.head.append(dynamicStyle);
  if(baseRenderCart)window.renderCart=function(...args){reconcileAutoFullConversions();const result=baseRenderCart.apply(this,args),root=document.getElementById('cart'),validation=validateCart();root?.querySelector('.cp-pricing-error')?.remove();if(validation){const note=document.createElement('div');note.className='cp-pricing-error';note.setAttribute('role','alert');note.textContent=validation;root?.prepend(note);}const auto=(appOptions()?.full||[]).filter(option=>option.__autoFullFromRegular);if(root&&auto.length){const savings=auto.reduce((total,option)=>total+Number(packageServices().regular?.price||0)+30-Number(packageServices().full?.price||0),0),note=document.createElement('div');note.className='cp-auto-full-note';note.setAttribute('role','status');note.textContent=`Full Service automatically applied to ${auto.length===1?'1 load':auto.length+' loads'} because it includes both shop supplies for ₱${savings.toFixed(2)} less. Edit supplies to return an eligible load to Regular.`;root.append(note);}return result;};
  const checkout=document.getElementById('checkout');if(checkout){const original=checkout.onclick;checkout.onclick=async function(event){reconcileAutoFullConversions();const error=validateCart();if(error){window.renderCart?.();window.toast?.(error);return false;}return original?.call(this,event);};}
})();
