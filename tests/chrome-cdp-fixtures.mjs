import { chromium, expect, test as base } from '@playwright/test';

export const test = base.extend({
  authSeed: [true, { option: true }],
  browser: [async ({}, use) => {
    const endpoint = process.env.LND_CHROME_CDP_ENDPOINT;
    if (!endpoint) throw new Error('LND Chrome CDP endpoint was not initialized');
    const browser = await chromium.connectOverCDP(endpoint, { timeout: 10000 });
    // Do not send Browser.close() over CDP. External Chrome belongs to the
    // owner; task-managed Chrome is stopped by globalSetup's verified process
    // group cleanup after the worker connection is dropped.
    await use(browser);
  }, { scope: 'worker' }]
  ,page: async ({ page, authSeed }, use) => {
    if (authSeed) {
      await page.goto('/');
      await page.waitForFunction(() => !!localStorage.getItem('lndPublicDemo'));
      await page.evaluate(async () => {
        const state=JSON.parse(localStorage.getItem('lndPublicDemo'));
        const profiles=[
          {id:'sysadmin',name:'Demo Sys Admin User',role:'sysadmin',pin:'098765'},
          {id:'owner',name:'Demo Owner User',role:'owner',pin:'567890'},
          {id:'staff',name:'Demo Attendant User',role:'attendant',pin:'123456'}
        ];
        state.users=[];
        const authEnabled=window.LND_RELEASE_CONFIG?.authenticationEnabled===true;
        for(const item of profiles){
          if(authEnabled)state.users.push({id:item.id,name:item.name,role:item.role,active:true,credential:await window.lndLocalAuthCrypto.makeVerifier(item.pin),pinSetupRequired:false,mustChangePin:false,authFailures:0,authLockLevel:0,authLockedUntil:0});
          else {const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(item.pin));const pinHash=[...new Uint8Array(hash)].map(v=>v.toString(16).padStart(2,'0')).join('');state.users.push({id:item.id,name:item.name,role:item.role,active:true,pinHash});}
        }
        state.authDefaultsVersion=authEnabled?6:5;state.authBootstrapRequired=false;state.session={userId:null,shiftStart:null,shiftUserId:null,locked:true};
        localStorage.setItem('lndPublicDemo',JSON.stringify(state));
      });
      await page.reload();
    }
    await use(page);
  }
});

export { expect };
