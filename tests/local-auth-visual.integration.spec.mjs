import { mkdir } from 'node:fs/promises';
import { test, expect } from './chrome-cdp-fixtures.mjs';

test.use({ authSeed: false, deviceScaleFactor: 1.75 });
const evidence = 'artifacts/auth-integration-visual';

test('integrated authentication and scoped approval dialogs render at tablet landscape', async ({ page }) => {
  await mkdir(evidence, { recursive: true });
  await page.setViewportSize({ width: 1097, height: 634 });
  await page.goto('/');
  await page.waitForFunction(() => !!localStorage.getItem('lndPublicDemo'));
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('lndPublicDemo'));
    state.users = [{ id:'owner', name:'Synthetic Owner', role:'owner', active:true, pinSetupRequired:true, mustChangePin:true }];
    state.authDefaultsVersion = 6; state.authBootstrapRequired = true;
    state.session = { userId:null, shiftUserId:null, shiftStart:null, locked:true };
    localStorage.setItem('lndPublicDemo', JSON.stringify(state));
  });
  await page.reload();
  await expect(page.locator('#authOverlay')).toBeVisible();
  await expect(page.locator('#authNewPin')).toBeVisible();
  await page.screenshot({ path: evidence + '/owner-bootstrap.png' });
  await page.locator('#authNewPin').fill('7654321');
  await page.locator('#authNewPinConfirm').fill('7654321');
  await page.locator('#authSetupSave').click();
  await expect(page.locator('#authRecoverySave')).toBeVisible();
  await page.locator('#authRecoveryAck').check();
  await page.locator('#authSetupSave').click();
  await expect(page.locator('#authOverlay')).toBeHidden();

  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('lndPublicDemo'));
    state.session.locked = true;
    localStorage.setItem('lndPublicDemo', JSON.stringify(state));
  });
  await page.reload();
  await expect(page.locator('#authPin')).toBeVisible();
  await page.screenshot({ path: evidence + '/sign-in.png' });
  await page.locator('#authPin').fill('7654321');
  await page.locator('#authSignIn').click();
  await expect(page.locator('#authOverlay')).toBeHidden();
  await page.evaluate(() => { window.__approval = window.lndFreshApproval('backups.export', 'Verify backup export'); });
  await expect(page.locator('#laApprover')).toBeVisible();
  await expect(page.locator('#laPin')).toBeVisible();
  await page.screenshot({ path: evidence + '/scoped-approval.png' });
  await page.locator('#laCancel').click();
});
