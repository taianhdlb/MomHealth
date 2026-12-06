import { expect, test } from '@playwright/test';
import fs from 'node:fs/promises';

test('backup export/import, cancellation, malformed file and duplicate restore', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('momhealth.meals.v1', JSON.stringify([{ id: 'fixture', createdAt: new Date().toISOString(), name: 'Bữa đã lưu', calories: 200, notes: '' }]));
    localStorage.setItem('momhealth.health.connection.v1', 'secret-not-for-export');
  });
  await page.goto('/backup');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất bản sao lưu', exact: true }).click();
  const download = await downloadPromise;
  const contents = await fs.readFile((await download.path())!, 'utf8');
  expect(contents).not.toContain('secret-not-for-export');
  expect(JSON.parse(contents).meals).toHaveLength(1);
  await page.evaluate(() => localStorage.removeItem('momhealth.meals.v1'));
  const choose = async (buffer: Buffer) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Chọn tệp sao lưu' }).click();
    await (await chooser).setFiles({ name: 'MomHealth.json', mimeType: 'application/json', buffer });
  };
  await choose(Buffer.from('broken'));
  await expect(page.getByText(/Tệp không hợp lệ/)).toBeVisible();
  await choose(Buffer.from(contents));
  await expect(page.getByText('1 bữa ăn · 0 chỉ số')).toBeVisible();
  await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  expect(await page.evaluate(() => localStorage.getItem('momhealth.meals.v1'))).toBeNull();
  await choose(Buffer.from(contents));
  await page.getByRole('button', { name: 'Xác nhận nhập' }).click();
  await expect(page.getByText(/Đã thêm 1 bữa ăn và 0 chỉ số/)).toBeVisible();
  await choose(Buffer.from(contents));
  await page.getByRole('button', { name: 'Xác nhận nhập' }).click();
  await expect(page.getByText(/Đã thêm 0 bữa ăn và 0 chỉ số/)).toBeVisible();
  await page.screenshot({ path: 'test-results/backup-mobile.png', fullPage: true });
  await page.goto('/meal-history');
  await page.getByRole('button', { name: 'Ghi lại Bữa đã lưu', exact: true }).click();
  await expect(page.getByText('Đã ghi Bữa đã lưu cho hôm nay.')).toBeVisible();
  await expect(page.getByText('400 kcal đã ghi · 2 món')).toBeVisible();
});

test('backup narrow layout and desktop home render', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/backup');
  await expect(page.getByRole('button', { name: 'Xuất bản sao lưu', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Ghi bữa ăn', exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/home-desktop.png', fullPage: true });
});
