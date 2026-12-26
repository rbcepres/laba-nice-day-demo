(function(){
  'use strict';
  const VERSION=window.LND_RELEASE_CONFIG?.candidateId||'v16.5.13';
  window.__lndCandidateVersion=VERSION;
  const esc=value=>String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  const normalized=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase();
  const phoneKey=value=>{const raw=String(value||'').trim().toLocaleLowerCase();return raw.replace(/\D/g,'')||raw};

  // Live duplicate discovery for Customers. Save-time validation remains in v24.
  function renderCustomerNameMatches(){
    const field=document.getElementById('acName'),box=document.getElementById('acDuplicateMatches');
    if(!field||!box)return;
    const q=normalized(field.value);
    if(!q){box.hidden=true;box.innerHTML='';return;}
    const rows=(state.customers||[]).map((customer,index)=>({customer,index,exact:normalized(customer.name)===q})).filter(x=>normalized(x.customer.name).includes(q)).slice(0,8);
    if(!rows.length){box.hidden=true;box.innerHTML='';return;}
    box.hidden=false;
    const exact=rows.some(x=>x.exact);
    box.innerHTML='<b>'+(exact?'Matching customer name':'Possible customer matches')+'</b><div class="v25-customer-matches">'+rows.map(x=>'<div class="v25-customer-match"><div><b>'+esc(x.customer.name)+'</b>'+(x.exact?'<span class="v25-match-tag">Same name</span>':'')+'<small>'+esc(x.customer.phone||'No contact')+'</small><small>'+esc(x.customer.address||'No saved address')+'</small></div><button type="button" class="secondary" data-v25-open-customer="'+x.index+'">Open existing</button></div>').join('')+'</div>'+(exact?'<p>Choose an existing record here, or use Save Customer and explicitly confirm if this is a different person.</p>':'');
    box.querySelectorAll('[data-v25-open-customer]').forEach(button=>button.addEventListener('click',()=>{
      const index=Number(button.dataset.v25OpenCustomer);
      window.closeModal(null);
      setTimeout(()=>window.editCustomer?.(index),0);
    }));
  }
  document.addEventListener('input',event=>{if(event.target?.id==='acName')renderCustomerNameMatches()},true);

  // Keep picker behavior, but make same-name candidates explicit and directly selectable while typing.
  const priorSuggestions=window.renderCustomerSuggestions;
  if(typeof priorSuggestions==='function')window.renderCustomerSuggestions=function(query,context){
    const result=priorSuggestions.apply(this,arguments);
    const root=document.getElementById(context==='payment'?'payCustomerSuggestions':'customerSuggestions');
    if(!root||!root.children.length)return result;
    const q=normalized(query);
    const candidates=(state.customers||[]).filter(c=>q&&normalized(c.name)===q);
    if(candidates.length){
      const heading=document.createElement('div');heading.className='v25-picker-heading';heading.textContent='Existing customer name match · select a record';
      root.prepend(heading);
      [...root.querySelectorAll('[data-customer-suggestion]')].forEach(button=>{
        const customerName=button.querySelector('b')?.textContent||'';
        if(normalized(customerName)===q){button.classList.add('v25-exact-name-match');const tag=document.createElement('span');tag.className='v25-match-tag';tag.textContent='Same name';button.append(tag)}
      });
    }
    return result;
  };

  // Make transaction detail affordance readable without changing the existing card/list structure.
  function detailsAffordance(root=document){
    root.querySelectorAll?.('#orders .txn-card [data-open-details],#orders .txn-list-row [data-open-details]').forEach(button=>{
      let cue=button.querySelector('.v24-details-cue,.v25-details-cue');
      if(!cue){cue=document.createElement('span');button.append(cue)}
      if(cue.className!=='v24-details-cue v25-details-cue')cue.className='v24-details-cue v25-details-cue';if(cue.textContent!=='Details ›')cue.textContent='Details ›';
      button.setAttribute('aria-label','Details and more actions for '+(button.querySelector('b')?.textContent||'transaction'));
    });
  }
  window.__lndDecorateTransactionDetails=detailsAffordance;
  detailsAffordance();
  const baseRenderTransactions=window.renderTransactions;
  if(typeof baseRenderTransactions==='function')window.renderTransactions=function(){const result=baseRenderTransactions.apply(this,arguments);detailsAffordance();return result};

  window.__lndV25Ready=true;
})();
