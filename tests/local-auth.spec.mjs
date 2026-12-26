import { test, expect } from './chrome-cdp-fixtures.mjs';
test.use({ authSeed: false });

async function establishSyntheticOwner(page) {
  await page.goto('/');
  await page.waitForFunction(() => !!localStorage.getItem('lndPublicDemo'));
  await page.evaluate(async () => {
    const state = JSON.parse(localStorage.getItem('lndPublicDemo'));
    const owner = state.users.find(user => user.role === 'owner');
    owner.credential = await window.lndLocalAuthCrypto.makeVerifier('7654321');
    delete owner.pinHash; delete owner.legacyPinHash;
    owner.pinSetupRequired = false; owner.mustChangePin = false;
    owner.authFailures = 0; owner.authLockedUntil = 0;
    state.authDefaultsVersion = 6; state.authBootstrapRequired=false;
    state.session = { userId: owner.id, shiftUserId: owner.id, shiftStart: Date.now(), locked: false };
    localStorage.setItem('lndPublicDemo', JSON.stringify(state));
  });
  await page.reload();
  await expect(page.locator('#authOverlay')).toBeHidden();
}

test('authenticated session survives refresh and locked action handlers deny access', async ({ page }) => {
  await establishSyntheticOwner(page);
  expect(await page.evaluate(() => window.currentUser()?.role)).toBe('owner');
  await page.locator('#sessionMenuBtn').click();
  await page.locator('#laLock').click();
  await expect(page.locator('#authOverlay')).toBeVisible();
  expect(await page.evaluate(() => window.currentUser())).toBeNull();
  expect(await page.evaluate(() => window.hasPermission('app.reset'))).toBe(false);
  const before = await page.evaluate(() => localStorage.getItem('lndPublicDemo'));
  await page.evaluate(() => document.getElementById('resetDemo').onclick());
  expect(await page.evaluate(() => localStorage.getItem('lndPublicDemo'))).toBe(before);
});

test('backup export requires fresh authorization and contains no credential/session secrets', async ({ page }) => {
  await establishSyntheticOwner(page);
  await page.locator('#nav [data-screen="dashboard"]').click();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#exportBackup').click();
  await expect(page.locator('#laApprover')).toBeVisible();
  await page.locator('#laPin').fill('7654321');
  await page.locator('#laOK').click();
  const download = await downloadPromise;
  const path = await download.path();
  const { readFile } = await import('node:fs/promises');
  const payload = JSON.parse(await readFile(path, 'utf8'));
  expect(payload.data.session.locked).toBe(true);
  expect(payload.data.session.userId).toBeNull();
  for (const user of payload.data.users) {
    expect(user).not.toHaveProperty('credential');
    expect(user).not.toHaveProperty('pinHash');
    expect(user).not.toHaveProperty('legacyPinHash');
    expect(user).not.toHaveProperty('recoveryVerifier');
  }
});

test('legacy credential migration preserves profile identity and requires a replacement PIN', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!localStorage.getItem('lndPublicDemo'));
  await page.evaluate(async () => {
    const state=JSON.parse(localStorage.getItem('lndPublicDemo'));
    const owner=state.users.find(user=>user.role==='owner');
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('123456'));
    owner.id='legacy-owner-42';owner.name='Shop Owner';owner.role='owner';owner.active=true;
    owner.pinHash=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
    delete owner.credential;state.authDefaultsVersion=5;state.authBootstrapRequired=false;state.session={userId:null,locked:true};
    localStorage.setItem('lndPublicDemo',JSON.stringify(state));
  });
  await page.reload();
  await page.locator('#authUserList [data-auth-user="legacy-owner-42"]').click();
  await page.locator('#authPin').fill('123456');await page.locator('#authSignIn').click();
  await expect(page.locator('#authSetupPanel')).toBeVisible();
  await page.locator('#authNewPin').fill('7654321');await page.locator('#authNewPinConfirm').fill('7654321');await page.locator('#authSetupSave').click();
  await expect(page.locator('#authRecoverySave')).toBeVisible();
  const recovery=await page.locator('#authRecoveryCode').innerText();expect(recovery.length).toBeGreaterThan(12);
  await page.locator('#authRecoveryAck').check();await page.locator('#authSetupSave').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  const result=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo')),u=s.users.find(x=>x.id==='legacy-owner-42');return {u,session:s.session}});
  expect(result.u.name).toBe('Shop Owner');expect(result.u.role).toBe('owner');expect(result.u.active).toBe(true);
  expect(result.u).not.toHaveProperty('pinHash');expect(result.u.credential.algorithm).toBe('PBKDF2-HMAC-SHA-256');expect(result.u.credential.iterations).toBeGreaterThanOrEqual(600000);
  expect(result.u.recoveryVerifier.verifier).not.toBe(recovery);
  await page.reload();await expect(page.locator('#authOverlay')).toBeHidden();
});

test('incorrect PIN attempts impose a temporary lockout', async ({ page }) => {
  await establishSyntheticOwner(page);
  await page.evaluate(async () => {
    const state=JSON.parse(localStorage.getItem('lndPublicDemo'));
    const owner=state.users.find(user=>user.role==='owner'),salt=crypto.getRandomValues(new Uint8Array(16));
    const bytes=btoa(String.fromCharCode(...salt)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    const key=await crypto.subtle.importKey('raw',new TextEncoder().encode('7654321'),'PBKDF2',false,['deriveBits']);
    const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:100000},key,256);
    const verifier=btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    owner.credential={version:1,algorithm:'PBKDF2-HMAC-SHA-256',iterations:100000,salt:bytes,verifier};
    localStorage.setItem('lndPublicDemo',JSON.stringify(state));
  });
  await page.reload();
  await page.locator('#sessionMenuBtn').click();await expect(page.locator('#laLock')).toBeVisible();await page.locator('#laLock').click();
  await expect(page.locator('#authOverlay')).toBeVisible();
  for(let i=1;i<=5;i++){
    await page.locator('#authPin').fill('000000');await page.locator('#authSignIn').click();
    if(i===1){await expect(page.locator('#authPinError')).toContainText('Incorrect PIN');await expect(page.locator('#authPin')).toHaveAttribute('aria-invalid','true');expect(await page.locator('#authPin').evaluate(el=>getComputedStyle(el).borderTopColor)).toBe('rgb(198, 40, 40)');await page.locator('#authPin').fill('7654321');await expect(page.locator('#authPinError')).toBeHidden();await page.locator('#authPin').fill('000000');}
    await expect.poll(async()=>page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo'));return s.users.find(x=>x.role==='owner').authFailures+s.users.find(x=>x.role==='owner').authLockLevel*5;})).toBe(i);
    await expect(page.locator('#authOverlay')).toBeVisible();
  }
  const status=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo'));const u=s.users.find(x=>x.id==='owner');return {until:u.authLockedUntil,failures:u.authFailures,locked:s.session.locked}});
  expect(status.until).toBeGreaterThan(Date.now());expect(status.failures).toBe(0);expect(status.locked).toBe(true);
});

test('owner recovery rotates the code, replaces the PIN, and preserves records', async ({ page }) => {
  await establishSyntheticOwner(page);
  const recovery='LND-OWNER-RECOVERY-TEST-CODE';
  await page.evaluate(async recovery=>{
    const state=JSON.parse(localStorage.getItem('lndPublicDemo'));
    state.users.find(u=>u.role==='owner').recoveryVerifier=await window.lndLocalAuthCrypto.makeVerifier(recovery);
    localStorage.setItem('lndPublicDemo',JSON.stringify(state));
  },recovery);
  await page.reload();
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('lndPublicDemo')).customers.length);
  await page.locator('#sessionMenuBtn').click();await page.locator('#laLock').click();
  await page.locator('#authRecoveryStart').click();
  await page.locator('#authRecoveryInput').fill('wrong recovery code');await page.locator('#authRecoveryVerify').click();await expect(page.locator('#authRecoveryInputError')).toContainText('not valid');await expect(page.locator('#authRecoveryInput')).toHaveAttribute('aria-invalid','true');
  await page.locator('#authRecoveryInput').fill(recovery);await page.locator('#authRecoveryVerify').click();
  await page.locator('#authNewPin').fill('246810');await page.locator('#authNewPinConfirm').fill('246810');await page.locator('#authSetupSave').click();
  await expect(page.locator('#authRecoverySave')).toBeVisible();
  const replacement=await page.locator('#authRecoveryCode').innerText();
  await page.locator('#authRecoveryAck').check();await page.locator('#authSetupSave').click();
  const result=await page.evaluate(async ({recovery,replacement})=>{
    const s=JSON.parse(localStorage.getItem('lndPublicDemo')),u=s.users.find(x=>x.role==='owner');
    return {oldCodeValid:await window.lndLocalAuthCrypto.verify(recovery,u.recoveryVerifier),newCodeValid:await window.lndLocalAuthCrypto.verify(replacement,u.recoveryVerifier),pinValid:await window.lndLocalAuthCrypto.verify('246810',u.credential),customers:s.customers.length,audit:s.audit.filter(x=>x.action==='OWNER_PIN_RECOVERED').at(-1)};
  },{recovery,replacement});
  expect(result.oldCodeValid).toBe(false);expect(result.newCodeValid).toBe(true);expect(result.pinValid).toBe(true);expect(result.customers).toBe(before);
  expect(result.audit.actorId).toBe('owner');expect(result.audit.description).not.toContain(recovery);
});

test('manager can administer attendant credentials but cannot reset owner credentials', async ({ page }) => {
  await establishSyntheticOwner(page);
  await page.evaluate(async()=>{
    const s=JSON.parse(localStorage.getItem('lndPublicDemo'));
    for(const u of [{id:'manager-1',name:'Synthetic Manager',role:'manager'},{id:'attendant-1',name:'Synthetic Attendant',role:'attendant'}])
      s.users.push({...u,active:true,credential:await window.lndLocalAuthCrypto.makeVerifier('135790'),pinSetupRequired:false,mustChangePin:false,authFailures:0,authLockLevel:0,authLockedUntil:0});
    s.session={userId:'manager-1',shiftUserId:'manager-1',shiftStart:Date.now(),locked:false};
    localStorage.setItem('lndPublicDemo',JSON.stringify(s));
  });
  await page.reload();
  expect(await page.evaluate(()=>window.currentUser()?.id)).toBe('manager-1');
  const before=await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('lndPublicDemo')).users.find(u=>u.id==='owner')));
  await page.evaluate(()=>window.resetLndUserPin('owner'));
  expect(await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('lndPublicDemo')).users.find(u=>u.id==='owner')))).toBe(before);
  await page.locator('#nav [data-screen="servicesAdmin"]').click();
  await expect(page.locator('[data-settings-tab="access"]')).toBeVisible();
  await page.locator('[data-settings-tab="access"]').click();
  const row=page.locator('[data-user-row="attendant-1"]');
  await row.locator('[data-user-reset]').click();
  await page.locator('#laResetPin').fill('123');await page.locator('#laResetSave').click();await expect(page.locator('#genericModal')).toBeVisible();await expect(page.locator('#laResetPinError')).toContainText('6 to 12 digits');await expect(page.locator('#laResetPin')).toHaveAttribute('aria-invalid','true');
  await page.locator('#laResetPin').fill('864209');await page.locator('#laResetSave').click();await expect(page.locator('#laResetReasonError')).toContainText('reason');await expect(page.locator('#laResetPin')).toHaveValue('864209');
  await page.locator('#laResetPin').fill('864209');await page.locator('#laResetReason').fill('Synthetic reset test');await page.locator('#laResetSave').click();
  await expect(page.locator('#laApprover')).toBeVisible();await page.locator('#laApprover').selectOption('manager-1');await page.locator('#laPin').fill('000000');await page.locator('#laOK').click();await expect(page.locator('#laPinError')).toContainText('Incorrect PIN');await expect(page.locator('#laPin')).toHaveAttribute('aria-invalid','true');await page.locator('#laPin').fill('135790');await expect(page.locator('#laPinError')).toBeHidden();await page.locator('#laOK').click();
  await expect.poll(async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('lndPublicDemo')).audit.some(x=>x.action==='USER_PIN_RESET'))).toBe(true);
  const result=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo')),u=s.users.find(x=>x.id==='attendant-1'),a=s.audit.filter(x=>x.action==='USER_PIN_RESET').at(-1);return {u,a,hasManagerAccess:document.querySelector('#usersAccessSection').style.display==='grid'};});
  expect(result).toMatchObject({u:{mustChangePin:true,credential:{iterations:expect.any(Number)}},a:{actorId:'manager-1',approverId:'manager-1',reason:'Synthetic reset test'},hasManagerAccess:true});expect(result.u.credential.iterations).toBeGreaterThanOrEqual(600000);
});

test('restricted approval is scoped to one audit event and records actor and approver IDs', async ({ page }) => {
  await establishSyntheticOwner(page);
  await page.evaluate(async()=>{
    const s=JSON.parse(localStorage.getItem('lndPublicDemo'));
    s.users.push({id:'manager-1',name:'Synthetic Manager',role:'manager',active:true,credential:await window.lndLocalAuthCrypto.makeVerifier('135790'),pinSetupRequired:false,mustChangePin:false,authFailures:0,authLockLevel:0,authLockedUntil:0},{id:'staff',name:'Synthetic Attendant',role:'attendant',active:true,credential:await window.lndLocalAuthCrypto.makeVerifier('123456'),pinSetupRequired:false,mustChangePin:false,authFailures:0,authLockLevel:0,authLockedUntil:0});
    s.session={userId:'staff',shiftUserId:'staff',shiftStart:Date.now(),locked:false};
    localStorage.setItem('lndPublicDemo',JSON.stringify(s));
  });
  await page.reload();
  await page.evaluate(()=>{window.__testGrantPromise=window.lndFreshApproval('transactions.cancel','Synthetic cancellation approval')});
  await expect(page.locator('#laApprover')).toBeVisible();await page.locator('#laApprover').selectOption('manager-1');await page.locator('#laPin').fill('135790');await page.locator('#laOK').click();
  const grant=await page.evaluate(()=>window.__testGrantPromise);
  expect(await page.evaluate(grant=>window.lndRecordApproval(grant,'TRANSACTION_CANCELLED'),grant)).toBe(true);
  expect(await page.evaluate(grant=>window.lndRecordApproval(grant,'TRANSACTION_CANCELLED'),grant)).toBe(false);
  const result=await page.evaluate(grant=>{
    window.audit('TRANSACTION_CANCELLED','transaction','synthetic-1','Synthetic approved action');
    window.audit('UNRELATED_EVENT','system','synthetic-2','Unrelated action');
    localStorage.setItem('lndPublicDemo',JSON.stringify(state));
    const rows=JSON.parse(localStorage.getItem('lndPublicDemo')).audit;
    return {first:rows.at(-2),second:rows.at(-1)};
  },grant);
  expect(result.first.actorId).toBe('staff');expect(result.first.approverId).toBe('manager-1');
  expect(result.second.actorId).toBe('staff');expect(result.second).not.toHaveProperty('approverId');
});

test('first-owner setup requires a six-digit PIN and a saved offline recovery code', async ({page})=>{
  await page.goto('/');await page.waitForFunction(()=>!!localStorage.getItem('lndPublicDemo'));
  await expect(page.locator('#authSetupPanel')).toBeVisible();
  expect(await page.locator('#authPin').isVisible()).toBe(false);
  await page.locator('#authNewPin').fill('123');await page.locator('#authNewPinConfirm').fill('123');await page.locator('#authSetupSave').click();await expect(page.locator('#authNewPinError')).toContainText('6 to 12 digits');await expect(page.locator('#authNewPin')).toHaveAttribute('aria-invalid','true');
  await page.locator('#authNewPin').fill('246810');await page.locator('#authNewPinConfirm').fill('135790');await page.locator('#authSetupSave').click();await expect(page.locator('#authNewPinConfirmError')).toContainText('do not match');
  await page.locator('#authNewPin').fill('246810');await page.locator('#authNewPinConfirm').fill('246810');await page.locator('#authSetupSave').click();
  await expect(page.locator('#authRecoverySave')).toBeVisible();
  const code=await page.locator('#authRecoveryCode').innerText();expect(code.length).toBeGreaterThan(12);
  await page.locator('#authRecoveryAck').check();await page.locator('#authSetupSave').click();await expect(page.locator('#authOverlay')).toBeHidden();
  const result=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo')),u=s.users[0];return{role:u.role,iterations:u.credential.iterations,hasRecovery:!!u.recoveryVerifier,bootstrap:s.authBootstrapRequired}});
  expect(result).toMatchObject({role:'owner',hasRecovery:true,bootstrap:false});expect(result.iterations).toBeGreaterThanOrEqual(600000);
});

test('restore preserves matching local identities and credentials and requires setup for imported accounts', async ({page})=>{
  await establishSyntheticOwner(page);
  const backup=await page.evaluate(async()=>{
    const state=JSON.parse(localStorage.getItem('lndPublicDemo')),owner=state.users.find(u=>u.role==='owner');
    const importedVerifier=await window.lndLocalAuthCrypto.makeVerifier('998877');
    const localManager={id:'manager-local',name:'Local Manager',role:'manager',active:true,credential:await window.lndLocalAuthCrypto.makeVerifier('135790'),pinSetupRequired:false,mustChangePin:false};
    state.users.push(localManager);localStorage.setItem('lndPublicDemo',JSON.stringify(state));
    const payload=structuredClone(state);const remoteOwner=payload.users.find(u=>u.id===owner.id);remoteOwner.name='Imported Role Change';remoteOwner.role='sysadmin';remoteOwner.credential=importedVerifier;
    payload.users=payload.users.filter(u=>u.id!=='manager-local');payload.users.push({id:'imported-admin',name:'Imported Admin',role:'sysadmin',active:true,credential:importedVerifier,recoveryVerifier:importedVerifier,pinHash:'forged',pinSetupRequired:false,mustChangePin:false});
    return{payload,localOwnerId:owner.id,localOwnerName:owner.name,localOwnerRole:owner.role};
  });
  await page.reload();await page.locator('#nav [data-screen="dashboard"]').click();
  const chooserPromise=page.waitForEvent('filechooser');
  await page.locator('#restoreBackup').click();await expect(page.locator('#laApprover')).toBeVisible();await page.locator('#laApprover').selectOption('owner');await page.locator('#laPin').fill('7654321');await page.locator('#laOK').click();
  const chooser=await chooserPromise;await chooser.setFiles({name:'synthetic-auth-restore.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schemaVersion:21,data:backup.payload}))});
  await expect(page.locator('#toast')).toContainText('Backup restored');
  const result=await page.evaluate(({id})=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo'));return{owner:s.users.find(u=>u.id===id),manager:s.users.find(u=>u.id==='manager-local'),imported:s.users.find(u=>u.id==='imported-admin'),session:s.session};},{id:backup.localOwnerId});
  expect(result.owner.name).toBe(backup.localOwnerName);expect(result.owner.role).toBe(backup.localOwnerRole);expect(await page.evaluate(()=>window.lndLocalAuthCrypto.verify('7654321',JSON.parse(localStorage.getItem('lndPublicDemo')).users.find(u=>u.id===JSON.parse(localStorage.getItem('lndPublicDemo')).session.userId).credential))).toBe(true);
  expect(result.manager.role).toBe('manager');expect(result.imported.role).toBe('sysadmin');expect(result.imported.pinSetupRequired).toBe(true);expect(result.imported).not.toHaveProperty('credential');expect(result.imported).not.toHaveProperty('recoveryVerifier');expect(result.imported).not.toHaveProperty('pinHash');
  await page.evaluate(()=>{window.__importedPinSetup=window.resetLndUserPin('imported-admin')});
  await page.locator('#laResetPin').fill('112233');await page.locator('#laResetReason').fill('Authorize restored account PIN setup');await page.locator('#laResetSave').click();
  await page.locator('#laApprover').selectOption('owner');await page.locator('#laPin').fill('7654321');await page.locator('#laOK').click();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('lndPublicDemo')).users.find(x=>x.id==='imported-admin').credential?.iterations)).toBeGreaterThanOrEqual(600000);
  const enrolled=await page.evaluate(()=>{const u=JSON.parse(localStorage.getItem('lndPublicDemo')).users.find(x=>x.id==='imported-admin');return{role:u.role,setup:u.pinSetupRequired,restored:u.restorePinSetupRequired,verifier:u.credential?.iterations}});
  expect(enrolled).toMatchObject({role:'sysadmin',setup:false,restored:undefined});expect(enrolled.verifier).toBeGreaterThanOrEqual(600000);
});

test('deactivated persisted session is locked on reload and has no effective permissions',async({page})=>{
  await establishSyntheticOwner(page);
  await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo'));s.users.find(u=>u.role==='owner').active=false;localStorage.setItem('lndPublicDemo',JSON.stringify(s));});
  await page.reload();
  await expect(page.locator('#authOverlay')).toBeVisible();
  expect(await page.evaluate(()=>({user:window.currentUser(),canExport:window.hasPermission('backups.export'),session:state.session}))).toMatchObject({user:null,canExport:false,session:{userId:'owner',locked:true}});
});

test('switching accounts requires the selected account PIN and changes the active identity',async({page})=>{
  await establishSyntheticOwner(page);
  await page.evaluate(async()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo'));s.users.push({id:'staff-test',name:'Synthetic Attendant',role:'attendant',active:true,credential:await window.lndLocalAuthCrypto.makeVerifier('123456'),pinSetupRequired:false,mustChangePin:false,authFailures:0,authLockLevel:0,authLockedUntil:0});localStorage.setItem('lndPublicDemo',JSON.stringify(s));});
  await page.reload();await page.locator('#sessionMenuBtn').click();await page.locator('#laSwitch').click();await expect(page.locator('#authOverlay')).toBeVisible();
  await page.locator('[data-auth-user="staff-test"]').click();await page.locator('#authPin').fill('000000');await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeVisible();expect(await page.evaluate(()=>window.currentUser())).toBeNull();
  await expect(page.locator('#authPinError')).toContainText('Incorrect PIN');
  await page.locator('#authPin').fill('123456');await page.locator('#authSignIn').click();await expect(page.locator('#authOverlay')).toBeHidden();
  expect(await page.evaluate(()=>window.currentUser()?.id)).toBe('staff-test');expect(await page.evaluate(()=>window.hasPermission('backups.export'))).toBe(false);
});

test('authentication feedback remains visible and accessible at tablet and phone sizes',async({page})=>{
  await establishSyntheticOwner(page);
  await page.setViewportSize({width:1097,height:634});
  await page.locator('#sessionMenuBtn').click();await page.locator('#laLock').click();
  await page.locator('#authPin').fill('000000');await page.locator('#authSignIn').click();
  await expect(page.locator('#authPinError')).toContainText('Incorrect PIN');
  await expect(page.locator('#authPin')).toHaveAttribute('aria-describedby','authPinError');
  expect(await page.locator('#authPinError').isVisible()).toBe(true);
  await page.screenshot({path:'artifacts/auth-ux-01/tablet-inline-pin-error.png'});
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('#authPinError')).toBeVisible();
  expect(await page.locator('#authOverlay').evaluate(el=>{const r=el.getBoundingClientRect();return r.width<=390&&r.left>=0&&r.right<=390})).toBe(true);
  await page.screenshot({path:'artifacts/auth-ux-01/phone-inline-pin-error.png'});
  await page.emulateMedia({reducedMotion:'reduce'});
  expect(await page.locator('#authPin').evaluate(el=>getComputedStyle(el).animationDuration)).toBe('0s');
});

test('invalid PIN shake plays measurably and restarts on each submission',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await establishSyntheticOwner(page);
  await page.locator('#sessionMenuBtn').click();await page.locator('#laLock').click();
  await page.evaluate(()=>{const input=document.querySelector('#authPin');window.__authShakeProbe={starts:0,ends:0,x:[]};input.addEventListener('animationstart',e=>{if(e.animationName!=='lnd-auth-shake')return;window.__authShakeProbe.starts++;const began=performance.now();const sample=()=>{const transform=getComputedStyle(input).transform;if(transform!=='none')window.__authShakeProbe.x.push(new DOMMatrixReadOnly(transform).m41);if(performance.now()-began<410)requestAnimationFrame(sample)};requestAnimationFrame(sample)});input.addEventListener('animationend',e=>{if(e.animationName==='lnd-auth-shake')window.__authShakeProbe.ends++});});
  await page.locator('#authPin').fill('000000');await page.locator('#authSignIn').click();await expect(page.locator('#authPinError')).toBeVisible();
  await page.waitForFunction(()=>window.__authShakeProbe.ends===1);await page.locator('#authSignIn').click();await expect(page.locator('#authPinError')).toBeVisible();await page.waitForFunction(()=>window.__authShakeProbe.ends===2);
  const playback=await page.evaluate(()=>({duration:getComputedStyle(document.querySelector('#authPin')).animationDuration,...window.__authShakeProbe}));
  expect(playback.duration).toBe('0.36s');expect(playback.starts).toBe(2);expect(playback.x.some(value=>value<=-5)).toBe(true);expect(playback.x.some(value=>value>=5)).toBe(true);
});

test('reduced-motion preference suppresses the shake while retaining inline error text',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await establishSyntheticOwner(page);
  await page.locator('#sessionMenuBtn').click();await page.locator('#laLock').click();
  const starts=await page.evaluate(()=>{const input=document.querySelector('#authPin');window.__reducedShakeStarts=0;input.addEventListener('animationstart',()=>window.__reducedShakeStarts++);return window.matchMedia('(prefers-reduced-motion: reduce)').matches});
  expect(starts).toBe(true);await page.locator('#authPin').fill('000000');await page.locator('#authSignIn').click();await expect(page.locator('#authPinError')).toContainText('Incorrect PIN');
  const style=await page.locator('#authPin').evaluate(el=>({name:getComputedStyle(el).animationName,duration:getComputedStyle(el).animationDuration}));expect(style).toEqual({name:'none',duration:'0s'});
  await page.waitForTimeout(420);expect(await page.evaluate(()=>window.__reducedShakeStarts)).toBe(0);
});

test('duplicate sign-in submissions are ignored while PIN verification is pending',async({page})=>{
  await establishSyntheticOwner(page);
  await page.locator('#sessionMenuBtn').click();await page.locator('#laLock').click();
  await page.locator('#authPin').fill('000000');
  await page.evaluate(()=>Promise.all([window.signIn(),window.signIn()]));
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lndPublicDemo')).users.find(u=>u.id==='owner').authFailures)).toBe(1);
  await expect(page.locator('#authPinError')).toContainText('Incorrect PIN');
});

test('user-management forms show inline feedback for invalid names',async({page})=>{
  await establishSyntheticOwner(page);
  await page.evaluate(()=>{window.__addUserPromise=window.addUser()});
  await expect(page.locator('#laName')).toBeVisible();await page.locator('#laAdd').click();
  await expect(page.locator('#laNameError')).toContainText('Enter a name');await expect(page.locator('#genericModal')).toBeVisible();await page.locator('#laCancel').click();
  await page.evaluate(async()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo'));s.users.push({id:'attendant-edit-test',name:'Synthetic attendant',role:'attendant',active:true,credential:await window.lndLocalAuthCrypto.makeVerifier('123456'),pinSetupRequired:false,mustChangePin:false,authFailures:0,authLockLevel:0,authLockedUntil:0});localStorage.setItem('lndPublicDemo',JSON.stringify(s));});
  await page.reload();
  await page.evaluate(()=>{window.__editUserPromise=window.editUser('attendant-edit-test')});
  await expect(page.locator('#laApprover')).toBeVisible();await page.locator('#laPin').fill('7654321');await page.locator('#laOK').click();
  await expect(page.locator('#laName')).toBeVisible();await page.locator('#laName').fill('');await page.locator('#laSave').click();
  await expect(page.locator('#laNameError')).toContainText('Enter a name');await expect(page.locator('#genericModal')).toBeVisible();await page.locator('#laCancel').click();
});

test('attendant cannot bypass backup, restore, repair, CSV export or application reset handlers',async({page})=>{
  await establishSyntheticOwner(page);
  await page.evaluate(async()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo')),staff={id:'staff-test',name:'Synthetic Attendant',role:'attendant',active:true,credential:await window.lndLocalAuthCrypto.makeVerifier('123456'),pinSetupRequired:false,mustChangePin:false,authFailures:0,authLockLevel:0,authLockedUntil:0};s.users.push(staff);s.session={userId:staff.id,shiftUserId:staff.id,shiftStart:Date.now(),locked:false};localStorage.setItem('lndPublicDemo',JSON.stringify(s));});
  await page.reload();
  const before=await page.evaluate(()=>localStorage.getItem('lndPublicDemo'));
  await page.evaluate(async()=>{await window.exportSalesCsv();await document.getElementById('exportBackup').onclick();await document.getElementById('resetDemo').onclick();await document.getElementById('repairData').onclick();await document.getElementById('repairInstallation').onclick();await window.restoreBackupFile({target:{files:[new File(['{}'],'unauthorized.json')],value:''}})});
  expect(await page.evaluate(()=>localStorage.getItem('lndPublicDemo'))).toBe(before);
  await expect(page.locator('#toast')).toContainText('Restore authorization is required');
  expect(await page.evaluate(()=>window.currentUser()?.role)).toBe('attendant');
});

test('persisted signed-in .36 state migrates credentials without changing business or inventory data', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!localStorage.getItem('lndPublicDemo'));
  const before = await page.evaluate(async () => {
    const state=JSON.parse(localStorage.getItem('lndPublicDemo'));
    const owner=state.users.find(user=>user.role==='owner');
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('5678'));
    owner.id='owner';owner.name='Shop Owner';owner.role='owner';owner.active=true;
    owner.pinHash=[...new Uint8Array(digest)].map(value=>value.toString(16).padStart(2,'0')).join('');
    delete owner.credential;delete owner.legacyPinHash;delete owner.recoveryVerifier;
    delete owner.pinSetupRequired;delete owner.mustChangePin;
    state.authDefaultsVersion=5;state.authBootstrapRequired=false;
    state.session={userId:'owner',shiftUserId:'owner',shiftStart:Date.now()-60000,locked:false};
    state.customers.push({id:'customer-36-migration',name:'Persisted .36 Customer',phone:'09170003600',address:'Synthetic address'});
    state.transactions.push({id:136,customer:'Persisted .36 Customer',total:150,payments:[{id:'payment-136',method:'Cash',amount:150,createdAt:Date.now()}],loads:[],status:'Paid Cash',createdAt:Date.now()});
    state.audit.push({ts:Date.now(),actor:'Shop Owner',action:'LEGACY_EVENT',entityType:'transaction',entityId:136,description:'Synthetic .36 historical attribution'});
    localStorage.setItem('lndPublicDemo',JSON.stringify(state));
    return {customers:state.customers,transactions:state.transactions,audit:state.audit,settings:state.uiSettings,inventoryCore:state.inventoryCore,owner:{id:owner.id,name:owner.name,role:owner.role,active:owner.active}};
  });
  await page.reload();
  await expect(page.locator('#authOverlay')).toBeVisible();
  expect(await page.evaluate(()=>window.currentUser())).toBeNull();
  const migrated=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo')),u=s.users.find(item=>item.id==='owner');return{customers:s.customers,transactions:s.transactions,audit:s.audit,settings:s.uiSettings,inventoryCore:s.inventoryCore,owner:{id:u.id,name:u.name,role:u.role,active:u.active,pinSetupRequired:u.pinSetupRequired,hasLegacyVerifier:!!u.legacyPinHash,hasPlaintext:Object.hasOwn(u,'pin')} ,hasPermission:window.hasPermission('backups.export')};});
  expect(migrated.customers).toEqual(before.customers);expect(migrated.transactions).toHaveLength(before.transactions.length);expect(migrated.transactions[0]).toMatchObject({id:136,customer:'Persisted .36 Customer',total:150,payments:[{id:'payment-136',method:'Cash',amount:150}],customerSnapshot:{name:'Persisted .36 Customer'}});expect(migrated.audit).toEqual(before.audit);expect(migrated.settings).toEqual(before.settings);expect(migrated.inventoryCore).toEqual(before.inventoryCore);
  expect(migrated.owner).toMatchObject({...before.owner,pinSetupRequired:true,hasLegacyVerifier:true,hasPlaintext:false});expect(migrated.hasPermission).toBe(false);
  await page.locator('#authUserList [data-auth-user="owner"]').click();await page.locator('#authPin').fill('5678');await page.locator('#authSignIn').click();
  await expect(page.locator('#authSetupPanel')).toBeVisible();
  await page.locator('#authNewPin').fill('7654321');await page.locator('#authNewPinConfirm').fill('7654321');await page.locator('#authSetupSave').click();await expect(page.locator('#authRecoverySave')).toBeVisible();
  const recovery=await page.locator('#authRecoveryCode').innerText();expect(recovery.length).toBeGreaterThan(12);
  await page.locator('#authRecoveryAck').check();await page.locator('#authSetupSave').click();await expect(page.locator('#authOverlay')).toBeHidden();
  const after=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('lndPublicDemo')),u=s.users.find(item=>item.id==='owner');return{customers:s.customers,transactions:s.transactions,audit:s.audit,settings:s.uiSettings,inventoryCore:s.inventoryCore,owner:{id:u.id,name:u.name,role:u.role,active:u.active,credential:u.credential,pinHash:u.pinHash,legacyPinHash:u.legacyPinHash}}});
  expect(after.customers).toEqual(before.customers);expect(after.transactions).toHaveLength(before.transactions.length);expect(after.transactions[0]).toMatchObject({id:136,customer:'Persisted .36 Customer',total:150,payments:[{id:'payment-136',method:'Cash',amount:150}],customerSnapshot:{name:'Persisted .36 Customer'}});expect(after.audit.slice(0,before.audit.length)).toEqual(before.audit);expect(after.settings).toEqual(before.settings);expect(after.inventoryCore).toEqual(before.inventoryCore);
  expect(after.owner).toMatchObject({...before.owner,credential:{algorithm:'PBKDF2-HMAC-SHA-256'}});expect(after.owner.pinHash).toBeUndefined();expect(after.owner.legacyPinHash).toBeUndefined();
});
