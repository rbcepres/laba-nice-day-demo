import { readFile } from 'node:fs/promises';
import { test, expect } from './chrome-cdp-fixtures.mjs';
const manifest = JSON.parse(await readFile(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
const serviceWorker = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
test('Stable candidate keeps production PWA identity and excludes DEV assets and diagnostics', async ({ page }) => {
  await page.goto('/');
  expect(manifest.name).toBe('Laba Nice Day Demo');
  expect(manifest.start_url).toBe('./');
  expect(manifest.scope).toBe('./');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.map(item => item.src)).toEqual(['icon-192.png','icon-512.png','icon-maskable-512.png']);
  expect(serviceWorker).toContain('lnd-demo-v16.5.13-auth-deferred-1');
  expect(serviceWorker).not.toContain('dev-icon');
  expect(serviceWorker).not.toContain('inventory-scroll-diagnostics');
  expect(await page.title()).toBe('Laba Nice Day');
  await expect(page.locator('#lndDevIndicator')).toBeHidden();
  const assets = await page.evaluate(() => caches.keys());
  expect(assets).not.toContain('lnd-demo-dev-v16.5.13-dev.2.2.21');
});
