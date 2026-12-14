import { expect, test } from '@playwright/test';

test('API is healthy and ready', async ({ request }) => {
  expect((await request.get('/healthz')).ok()).toBe(true);
  expect((await request.get('/readyz')).ok()).toBe(true);
});

test('a hot rack shows up as critical on the dashboard', async ({ page, request }) => {
  await request.post('/api/readings', { data: { rackId: 'A01', tempC: 22, humidity: 40 } });
  await request.post('/api/readings', { data: { rackId: 'B04', tempC: 34, humidity: 30 } });

  await page.goto('/?every=500');
  await expect(page.locator('#mode')).toHaveText('live API');
  await expect(page.locator('[data-rack="B04"]')).toHaveClass(/critical/);
  await expect(page.locator('#alarms')).toContainText('B04');
  await page.screenshot({ path: 'test-results/dashboard.png', fullPage: true });
});

test('demo mode works without an API (GitHub Pages)', async ({ page }) => {
  await page.goto('/?demo&every=200');
  await expect(page.locator('#mode')).toHaveText('demo mode');
  await expect(page.locator('.rack')).toHaveCount(12);
});
