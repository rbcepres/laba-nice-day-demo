import { test, expect } from './chrome-cdp-fixtures.mjs';

const key = 'lndPublicDemo';
async function owner(page) {
  await page.goto('/');
  await page.waitForFunction(k => !!localStorage.getItem(k), key);
  if (await page.locator('#authOverlay').isVisible()) {
    await page.locator('#authUserList [data-auth-user="owner"]').click();
    await page.locator('#authPin').fill('567890');
    await page.locator('#authSignIn').click();
    await expect(page.locator('#authOverlay')).toBeHidden();
  }
}
async function enablePackaged(page) {
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await page.locator('[data-settings-tab="inventory"]').click();
  await page.locator('#inventoryModeSelect').selectOption('packaged');
  await expect(page.locator('#inventoryModeSelect')).toHaveValue('packaged');
}

// The seven legacy Advanced/package integration cases were replaced by the independent-engine
// and redesigned-UI coverage in inventory-engine.test.mjs, inventory-m4.spec.mjs, and
// inventory-redesign.spec.mjs. Those tests exercise the same accounting and UI behavior
// against the supported Disabled/Basic/Packaged architecture.
test('archived customers are excluded from selection and owner can restore without merging', async ({ page }) => {
  await owner(page);
  await page.evaluate(() => {
    state.customers.push({name:'Synthetic Archive Customer',phone:'09000000000',address:'Test address',visits:0,spend:0,archivedAt:1});
    save();window.renderCustomers?.();
  });
  await page.locator('#nav [data-screen="customers"]').click();
  await expect(page.locator('#customerTable')).not.toContainText('Synthetic Archive Customer');
  await page.locator('#lndCustomerArchiveFilter').selectOption('archived');
  await expect(page.locator('#customerTable')).toContainText('Synthetic Archive Customer');
  page.once('dialog', dialog=>dialog.accept('Restore synthetic customer'));
  await page.locator('[data-customer-restore]').click();
  await expect(page.locator('#lndCustomerArchiveFilter')).toHaveValue('archived');
  const item=await page.evaluate(()=>state.customers.find(c=>c.phone==='09000000000'));
  expect(item.archivedAt).toBeUndefined();
  await expect(page.locator('#customerTable')).not.toContainText('Synthetic Archive Customer');
});

test('audit-only customer history survives permanent deletion; business dependencies require archival', async ({ page }) => {
  await owner(page);
  await page.evaluate(() => {
    state.customers.push(
      {name:'Synthetic Unused Customer',phone:'09999999101',address:'12 Sample Road',visits:0,spend:0},
      {name:'Synthetic Historical Customer',phone:'09000000002',address:'',visits:1,spend:100}
    );
    state.audit.push(
      {ts:Date.now()-2000,actor:'Synthetic Owner',action:'CUSTOMER_CREATED',entityType:'customer',entityId:'09999999101',description:'Created Synthetic Unused Customer',reason:''},
      {ts:Date.now()-1000,actor:'Synthetic Owner',action:'CUSTOMER_UPDATED',entityType:'customer',entityId:'09999999101',description:'Updated Synthetic Unused Customer',reason:'Corrected contact'}
    );
    state.history.push({id:992702,customer:'Synthetic Historical Customer',phone:'09000000002',status:'Canceled',total:100,payments:[{amount:20,method:'Cash'}]});
    save();window.renderCustomers?.();
  });
  await page.locator('#nav [data-screen="customers"]').click();
  page.once('dialog', dialog=>dialog.accept('Synthetic unused test record'));
  await page.locator('#customerSearch').fill('Synthetic Unused Customer');
  await page.locator('[data-customer-delete]').click({timeout:3000});
  await expect(page.locator('#customerTable')).not.toContainText('Synthetic Unused Customer');
  expect(await page.evaluate(()=>state.customers.some(c=>c.phone==='09999999101'))).toBe(false);
  const deletedAudit=await page.evaluate(()=>{
    window.renderAudit();
    return state.audit.filter(a=>a.entityId==='09999999101').map(a=>({action:a.action,actor:a.actor,ts:a.ts,reason:a.reason,description:a.description,visible:document.getElementById('auditLog').innerText.includes(a.description)}));
  });
  expect(deletedAudit.map(e=>e.action)).toEqual(['CUSTOMER_CREATED','CUSTOMER_UPDATED','CUSTOMER_PERMANENTLY_DELETED']);
  expect(deletedAudit.every(e=>e.actor&&e.ts>0&&e.visible)).toBe(true);
  expect(deletedAudit[2].reason).toBe('Synthetic unused test record');
  expect(deletedAudit[2].description).toContain('Name: Synthetic Unused Customer');
  expect(deletedAudit[2].description).toContain('Contact: 09999999101');
  expect(deletedAudit[2].description).toContain('Address: 12 Sample Road');
  await page.locator('#customerSearch').fill('Synthetic Historical Customer');
  await expect(page.locator('[data-customer-archive]')).toBeVisible();
  page.once('dialog', dialog=>dialog.accept('Keep canceled payment history'));
  await page.locator('[data-customer-archive]').click();
  await page.locator('#lndCustomerArchiveFilter').selectOption('archived');
  await expect(page.locator('#customerTable')).toContainText('Synthetic Historical Customer');
  const result=await page.evaluate(()=>({customer:state.customers.find(c=>c.phone==='09000000002'),transaction:state.history.find(t=>t.id===992702),events:state.audit.filter(a=>a.entityId==='09999999101'||a.entityId==='09000000002').map(a=>a.action)}));
  expect(result.customer.archivedAt).toBeTruthy();
  expect(result.transaction.payments).toHaveLength(1);
  expect(result.events).toContain('CUSTOMER_PERMANENTLY_DELETED');
  expect(result.events).toContain('CUSTOMER_ARCHIVED');
});

test('attendants can edit customers but cannot archive, delete, restore or reconcile packaging', async ({ page }) => {
  await owner(page);
  await page.evaluate(k => {const value=JSON.parse(localStorage.getItem(k));value.session.userId='staff';value.session.locked=false;value.inventory.mode='packaged';const product=value.inventory.products.find(p=>p.id==='det-default');product.packagedModeManaged=true;product.packages=[{id:'v27-attendant-pack',label:'500 mL',sizeMl:500,sizeBase:500,unopenedCount:1,openedQty:0,openedRemainingMl:0}];value.inventory.containers=value.inventory.containers.filter(c=>c.productId!==product.id);localStorage.setItem(k,JSON.stringify(value))},key);
  await page.reload();
  await page.locator('#nav [data-screen="customers"]').click();
  await expect(page.locator('#addCustomerBtn')).toBeVisible();
  const permissions=await page.evaluate(()=>({edit:window.hasPermission('customers.edit'),configure:window.hasPermission('inventory.configure'),adjust:window.hasPermission('inventory.adjust')}));
  expect(permissions).toEqual({edit:true,configure:false,adjust:false});
  expect(await page.locator('[data-customer-delete],[data-customer-archive],[data-customer-restore]').count()).toBe(0);
  await page.locator('#nav [data-screen="inventory"]').click();
  await expect(page.locator('[data-lnd-reconcile-packaging],[data-lnd-receive-packages],[data-lnd-configure-packages]')).toHaveCount(0);
  await expect(page.locator('#lndPackagePolicyField')).toBeHidden();
});
