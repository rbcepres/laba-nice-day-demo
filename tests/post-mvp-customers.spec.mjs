import { test, expect } from './chrome-cdp-fixtures.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const key = 'lndPublicDemo';
const evidence = path.resolve(process.env.LND_UX_RELEASE_EVIDENCE_DIR || 'artifacts/tablet-ux/v16.5.10-dev.2.2.23/customers');

async function ready(page, width = 1097, height = 634, user = 'owner') {
  await page.setViewportSize({ width, height });
  await page.goto('/');
  await page.waitForFunction(k => !!localStorage.getItem(k), key);
  const overlay = page.locator('#authOverlay');
  if (await overlay.isVisible()) {
    await page.locator(`#authUserList [data-auth-user="${user}"]`).click();
    await page.locator('#authPin').fill(user === 'owner' ? '567890' : '123456');
    await page.locator('#authSignIn').click();
    await expect(overlay).toBeHidden();
  }
}

async function openCustomers(page) {
  await page.locator('#nav [data-screen="customers"]').click();
  await expect(page.locator('#addCustomerBtn')).toBeVisible();
}

async function addCustomer(page, { name, phone, address = '', type = 'individual' }) {
  await page.locator('#addCustomerBtn').click();
  await expect(page.locator('#acName')).toBeVisible();
  await page.locator('#acName').fill(name);
  await page.locator('#acPhone').fill(phone);
  await page.locator('#acAddress').fill(address);
  if (await page.locator('#acType').count()) await page.locator('#acType').selectOption(type);
  await page.locator('#acSave').click();
}

test('Customers tab adds a validated customer once and makes it available to New Order', async ({ page }) => {
  await ready(page);
  await openCustomers(page);
  await page.locator('#addCustomerBtn').click();
  await page.locator('#acSave').click();
  await expect(page.locator('#acError')).toContainText('Customer name is required');
  await page.locator('#acName').fill('Synthetic Customers Tab Entry');
  await page.locator('#acSave').click();
  await expect(page.locator('#acError')).toContainText('Contact number is required');
  await page.locator('#acPhone').fill('09175550123');
  await page.locator('#acAddress').fill('Synthetic Test Address');
  await page.locator('#acSave').click();
  await expect(page.locator('#genericModal')).toBeHidden();

  const created = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).customers.find(c => c.phone === '09175550123'), key);
  expect(created).toMatchObject({ name: 'Synthetic Customers Tab Entry', address: 'Synthetic Test Address', type: 'individual', visits: 0, spend: 0 });
  await expect(page.locator('#customerTable')).toContainText('Synthetic Customers Tab Entry');
  const customerRow = page.locator('#customerTable tr').filter({ hasText: 'Synthetic Customers Tab Entry' });
  await customerRow.locator('[data-editcustomer]').click();
  await expect(page.locator('#ecName')).toHaveValue('Synthetic Customers Tab Entry');
  await page.locator('#ecCancel').click();

  await page.locator('#nav [data-screen="pos"]').click();
  const details = page.locator('#customerIdentityDetails');
  if (!(await details.evaluate(e => e.open))) await details.locator('summary').click();
  await page.locator('#custName').fill('Synthetic Customers Tab Entry');
  const suggestion = page.locator('#customerSuggestions button').filter({ hasText: 'Synthetic Customers Tab Entry' });
  await expect(suggestion).toBeVisible();
  await suggestion.click();
  await expect(page.locator('#custPhone')).toHaveValue('09175550123');
});

test('Customers duplicate detection normalizes contact formatting and preserves the existing record', async ({ page }) => {
  await ready(page);
  const initialCount = await page.evaluate(k => {
    const s = JSON.parse(localStorage.getItem(k));
    s.customers.push({ name: 'Synthetic Existing Duplicate Target', phone: '0917-555-8800', address: 'Original address', type: 'individual', visits: 3, spend: 450 });
    localStorage.setItem(k, JSON.stringify(s));
    return s.customers.length;
  }, key);
  await page.reload();
  await ready(page);
  await openCustomers(page);
  await page.locator('#addCustomerBtn').click();
  await page.locator('#acName').fill('Synthetic Duplicate Attempt');
  await page.locator('#acPhone').fill('09175558800');
  await page.locator('#acSave').click();
  await expect(page.locator('#acError')).toContainText('already exists');
  const result = await page.evaluate(k => {
    const s = JSON.parse(localStorage.getItem(k));
    return { count: s.customers.length, existing: s.customers.find(c => c.name === 'Synthetic Existing Duplicate Target') };
  }, key);
  expect(result.count).toBe(initialCount);
  expect(result.existing).toMatchObject({ phone: '0917-555-8800', address: 'Original address', visits: 3, spend: 450 });
  await page.locator('#acCancel').click();
});

test('Customers Add respects establishment support and preserves existing associations when disabled', async ({ page }) => {
  await ready(page);
  await page.evaluate(k => {
    const s = JSON.parse(localStorage.getItem(k));
    s.uiSettings.establishmentSupport = true;
    s.customers.push({ name: 'Synthetic Existing Establishment', phone: '09175550777', address: 'Existing business address', type: 'business', visits: 5, spend: 900 });
    localStorage.setItem(k, JSON.stringify(s));
  }, key);
  await page.reload();
  await ready(page);
  await openCustomers(page);
  await addCustomer(page, { name: 'Synthetic New Establishment', phone: '09175550778', address: 'New business address', type: 'business' });
  let s = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(s.customers.find(c => c.name === 'Synthetic New Establishment').type).toBe('business');
  expect(s.customers.find(c => c.name === 'Synthetic Existing Establishment').type).toBe('business');

  await page.evaluate(k => {
    const x = JSON.parse(localStorage.getItem(k));
    x.uiSettings.establishmentSupport = false;
    localStorage.setItem(k, JSON.stringify(x));
  }, key);
  await page.reload();
  await ready(page);
  await openCustomers(page);
  await page.locator('#addCustomerBtn').click();
  await expect(page.locator('#acType')).toHaveCount(0);
  await page.locator('#acName').fill('Synthetic Regular While Disabled');
  await page.locator('#acPhone').fill('09175550779');
  await page.locator('#acSave').click();
  s = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  expect(s.customers.find(c => c.name === 'Synthetic Regular While Disabled').type).toBe('individual');
  expect(s.customers.find(c => c.name === 'Synthetic Existing Establishment').type).toBe('business');
});

test('Attendants retain customer creation permission while lifecycle controls remain owner-only', async ({ page }) => {
  await ready(page, 1097, 634, 'staff');
  await page.locator('#nav [data-screen="customers"]').click();
  await expect(page.locator('#customerSearch')).toBeVisible();
  await expect(page.locator('#addCustomerBtn')).toBeVisible();
  const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).customers.length, key);
  await page.locator('#addCustomerBtn').click();
  await page.locator('#acName').fill('Synthetic Attendant Customer');
  await page.locator('#acPhone').fill('09175550019');
  await page.locator('#acSave').click();
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).customers.length, key)).toBe(before + 1);
  await expect(page.locator('[data-v27-archive-customer],[data-v27-delete-customer],[data-v27-restore-customer]')).toHaveCount(0);
});

test('Customers tab uses tablet width efficiently and retains a contained phone layout', async ({ page }) => {
  await ready(page, 1097, 634);
  await openCustomers(page);
  await expect(page.locator('#customerSearch')).toBeVisible();
  await expect(page.locator('#addCustomerBtn')).toBeVisible();
  await page.locator('#customerSearch').fill('demo');
  await expect(page.locator('#customerTable tr').first()).toBeVisible();
  const tablet = await page.evaluate(() => {
    const section = document.querySelector('#customers');
    const card = document.querySelector('#customers .customers-table-card');
    const table = card.querySelector('table');
    const styles = getComputedStyle(card);
    const content = card.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
    return { section: section.getBoundingClientRect().width, content, table: table.getBoundingClientRect().width, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, button: document.querySelector('#addCustomerBtn').getBoundingClientRect().height };
  });
  expect(tablet.table).toBeGreaterThanOrEqual(tablet.content - 2);
  expect(tablet.overflow).toBeLessThanOrEqual(1);
  expect(tablet.button).toBeGreaterThanOrEqual(44);
  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: path.join(evidence, 'customers-tablet-1097x634.png'), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#customerSearch')).toBeVisible();
  await expect(page.locator('#addCustomerBtn')).toBeVisible();
  const phone = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
    tools: document.querySelector('#customers .customers-tools').getBoundingClientRect().width,
    button: document.querySelector('#addCustomerBtn').getBoundingClientRect().toJSON(),
    card: document.querySelector('#customers .customers-table-card').getBoundingClientRect().toJSON()
  }));
  expect(phone.page).toBeLessThanOrEqual(phone.viewport + 1);
  expect(phone.button.width).toBeGreaterThan(0);
  expect(phone.button.right).toBeLessThanOrEqual(phone.viewport + 1);
  await page.screenshot({ path: path.join(evidence, 'customers-phone-390x844.png'), fullPage: true });
});
