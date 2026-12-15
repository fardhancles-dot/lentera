import { expect, test } from '@playwright/test';
import { adminAccount, createTemporaryUser, deleteTemporaryUser } from './admin';
import { collectPageErrors, login } from './helpers';

async function rest(
  admin: NonNullable<Awaited<ReturnType<typeof adminAccount>>>,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${admin.url}/rest/v1/${path}`, {
    ...init,
    headers: { ...admin.adminHeaders, ...(init.headers ?? {}) },
  });
}

test('Lampu Petunjuk: shop purchase, quick slot, bag, and one-time use', async ({ page }) => {
  const admin = await adminAccount();
  test.skip(!admin, 'Supabase admin credentials are not configured');

  const stamp = Date.now();
  const email = `item-e2e-${stamp}@example.com`;
  const password = `Item-${stamp}-A9!`;
  const created = await createTemporaryUser(admin!, email, password, true);
  const errors = collectPageErrors(page);

  try {
    // Finish onboarding and seed shop currency through the service role.
    await rest(admin!, `profiles?id=eq.${created.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ onboarding_completed: true }),
    });
    await rest(admin!, 'user_wallets', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ user_id: created.id, coins: 1000, diamonds: 0 }]),
    });
    await rest(admin!, `user_inventory?user_id=eq.${created.id}`, { method: 'DELETE' });
    await rest(admin!, `user_quick_items?user_id=eq.${created.id}`, { method: 'DELETE' });

    const session = await login(page, { email, password });
    test.skip(!session.ok, session.ok ? '' : session.reason);

    // 1) Buy two Lamps from the real shop UI.
    await page.goto('/shop');
    const card = page.locator('article.item', { hasText: 'Lampu Petunjuk' });
    await expect(card).toBeVisible({ timeout: 30_000 });
    await card.getByRole('button', { name: /^Beli$/ }).click();
    await expect(page.locator('.toast').last()).toContainText(/masuk ke Tas/i, {
      timeout: 20_000,
    });
    await card.getByRole('button', { name: /^Beli$/ }).click();
    await expect(page.locator('.toast').last()).toContainText(/Sisa 500 Koin/i, {
      timeout: 20_000,
    });

    // 2) Start a practice session and open the bag over gameplay.
    await page.goto('/practice?subject=bahasa-inggris');
    const start = page.getByRole('button', { name: /Mulai latihan/ }).first();
    await expect(start).toBeEnabled({ timeout: 30_000 });
    await start.click();
    await page.waitForURL(/\/practice\/play/);
    await expect(page.locator('.play-prompt').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.quick-items')).toBeVisible();

    // 2a) Four slots sit on the right, the check button stays visible, and the
    // page has no horizontal overflow at the desktop viewport.
    await expect(page.locator('.quick-slot')).toHaveCount(4);
    const layout = await page.evaluate(() => {
      const card = document.querySelector('.play-card')?.getBoundingClientRect();
      const items = document.querySelector('.quick-items')?.getBoundingClientRect();
      const slots = [...document.querySelectorAll('.quick-slot')].map((node) =>
        node.getBoundingClientRect(),
      );
      const bag = document.querySelector('.quick-bag')?.getBoundingClientRect();
      return {
        cardRight: card?.right ?? 0,
        itemsLeft: items?.left ?? 0,
        slotsOnRight: slots.every((slot) => slot.left >= (card?.right ?? 0) - 2),
        bagBelow: bag ? bag.top > Math.max(...slots.map((slot) => slot.bottom)) : false,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        overflowY:
          document.documentElement.scrollHeight - document.documentElement.clientHeight,
      };
    });
    expect(layout.slotsOnRight, JSON.stringify(layout)).toBe(true);
    expect(layout.bagBelow, JSON.stringify(layout)).toBe(true);
    expect(layout.overflowX).toBeLessThanOrEqual(1);
    expect(layout.overflowY, JSON.stringify(layout)).toBeLessThanOrEqual(1);
    await expect(page.getByRole('button', { name: /Periksa jawaban/ })).toBeInViewport();

    // 2b) At phone width the slots move above the card without horizontal scroll.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.quick-slot')).toHaveCount(4);
    const mobile = await page.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      slotsTop: document.querySelector('.quick-items')?.getBoundingClientRect().top ?? 0,
      cardTop: document.querySelector('.play-card')?.getBoundingClientRect().top ?? 0,
    }));
    expect(mobile.overflowX).toBeLessThanOrEqual(1);
    expect(mobile.slotsTop).toBeLessThan(mobile.cardTop);
    await page.setViewportSize({ width: 1280, height: 900 });

    await page.locator('.quick-bag').click();
    const bag = page.locator('.item-bag');
    await expect(bag).toBeVisible();
    const row = bag.locator('.item-bag__row', { hasText: 'Lampu Petunjuk' });
    await expect(row).toBeVisible();
    await expect(row.locator('.item-bag__qty')).toHaveText('×2');
    await expect(row).toContainText('Belum dipasang');
    await row.getByRole('button', { name: /Pasang Lampu Petunjuk ke slot 1/ }).click();
    await expect(row).toContainText('Terpasang di slot 1');
    await bag.getByRole('button', { name: 'Tutup tas' }).click();

    // 3) Slot 1 shows the real count and reveals the official answer once.
    const slot1 = page.locator('.quick-slot[data-slot="1"]');
    await expect(slot1.locator('.quick-slot__badge')).toHaveText('2');
    await slot1.click();
    const reveal = page.locator('.hint-reveal');
    await expect(reveal).toBeVisible({ timeout: 20_000 });
    await expect(reveal).toContainText('Lampu Petunjuk');
    await expect(slot1.locator('.quick-slot__badge')).toHaveText('1');

    // The same question must not consume a second Lamp.
    await slot1.click();
    await expect(page.locator('.hint-reveal')).toBeVisible();
    await expect(slot1.locator('.quick-slot__badge')).toHaveText('1');

    // 4) Slot configuration survives leaving and re-entering gameplay.
    await page.goto('/practice?subject=bahasa-inggris');
    const restart = page.getByRole('button', { name: /Mulai latihan/ }).first();
    await expect(restart).toBeEnabled({ timeout: 30_000 });
    await restart.click();
    await page.waitForURL(/\/practice\/play/);
    await expect(page.locator('.quick-slot[data-slot="1"] .quick-slot__badge')).toHaveText('1', {
      timeout: 30_000,
    });

    // 5) Spend the second Lamp; the slot becomes empty at zero.
    await page.locator('.quick-slot[data-slot="1"]').click();
    await expect(page.locator('.hint-reveal')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.quick-slot[data-slot="1"]')).toHaveClass(/quick-slot--empty/);
    await page.locator('.quick-bag').click();
    await expect(page.locator('.item-bag__row', { hasText: 'Lampu Petunjuk' })).toHaveCount(0);
    await page.locator('.item-bag').getByRole('button', { name: 'Tutup tas' }).click();

    expect(errors).toEqual([]);
  } finally {
    await deleteTemporaryUser(admin!, created.id);
  }
});

test('Admin Item & Bantuan shows the shared catalog and distribution panel', async ({ page }) => {
  const admin = await adminAccount();
  test.skip(!admin, 'Supabase admin credentials are not configured');

  const stamp = Date.now();
  const email = `item-admin-e2e-${stamp}@example.com`;
  const password = `Item-${stamp}-A9!`;
  const created = await createTemporaryUser(admin!, email, password, true);
  const errors = collectPageErrors(page);

  try {
    await rest(admin!, `profiles?id=eq.${created.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ onboarding_completed: true }),
    });
    await rest(admin!, 'user_roles', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ user_id: created.id, role: 'admin' }]),
    });

    const session = await login(page, { email, password });
    test.skip(!session.ok, session.ok ? '' : session.reason);

    await page.goto('/admin/gamification');
    const tab = page.getByRole('button', { name: 'Item & Bantuan' });
    await expect(tab).toBeVisible({ timeout: 30_000 });
    await tab.click();
    await expect(page.locator('.admin-panel', { hasText: 'Item & Bantuan' })).toBeVisible();
    await expect(page.locator('table', { hasText: 'Lampu Petunjuk' })).toBeVisible();
    await expect(page.locator('table', { hasText: 'Heart Shield' })).toBeVisible();
    await expect(page.locator('.admin-panel', { hasText: 'Distribusi Item' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tambah' })).toBeVisible();

    expect(errors).toEqual([]);
  } finally {
    await deleteTemporaryUser(admin!, created.id);
  }
});
