import { test, expect } from './chrome-cdp-fixtures.mjs';

async function ownerSession(page) {
  await page.evaluate(async () => {
    const owner = state.users.find(user => user.role === 'owner');
    owner.credential = await window.lndLocalAuthCrypto.makeVerifier('7654321');
    owner.pinSetupRequired = false;
    owner.mustChangePin = false;
    state.authDefaultsVersion = 6;
    state.authBootstrapRequired = false;
    state.session = { userId: owner.id, shiftUserId: owner.id, shiftStart: Date.now(), locked: false };
    save();
  });
  await page.reload();
  await expect(page.locator('#authOverlay')).toBeHidden();
}

test('capture current .21 consumables dialog at Infinix portrait viewport', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 1026 });
  await ownerSession(page);
  await page.locator('#nav [data-screen="pos"]').click();
  await page.locator('#services .svc-regular').click();
  await page.getByRole('button', { name: /Consumables/ }).click();
  await expect(page.locator('#genericModal')).toHaveClass(/show/);
  await expect(page.locator('#genericModal .cp-load')).toHaveCount(1);
  await page.screenshot({ path: 'artifacts/ux-modal-review/consumables-current-portrait-480x1026.png', fullPage: false });
});
