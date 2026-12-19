import { expect, test, type Page } from '@playwright/test';
import { answerFirstQuestion, collectPageErrors, login } from './helpers';

const ROUTES: { path: string; heading: RegExp }[] = [
  { path: '/app', heading: /Halo|Selamat|Beranda|Hari ini/i },
  { path: '/learn', heading: /Belajar/i },
  { path: '/practice', heading: /Latihan/i },
  { path: '/wallet', heading: /Wallet/i },
  { path: '/quests', heading: /Misi/i },
  { path: '/shop', heading: /Toko/i },
  { path: '/inventory', heading: /Tas/i },
  { path: '/notifications', heading: /Notifikasi/i },
  { path: '/mastery', heading: /Mastery|Penguasaan/i },
  { path: '/profile', heading: /Profil/i },
  { path: '/settings', heading: /Pengaturan/i },
  { path: '/leaderboard', heading: /Leaderboard/i },
  { path: '/with-friends', heading: /With Friends/i },
  { path: '/ranked', heading: /Ranked/i },
  { path: '/classroom', heading: /Ruang Kelas/i },
  { path: '/rank-rewards', heading: /Hadiah Rank/i },
  { path: '/rank-history', heading: /Riwayat Rank/i },
  { path: '/guild', heading: /Guild/i },
];

async function assertNoOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(2);
}

test('every app route renders without page errors', async ({ page }) => {
  const errors = collectPageErrors(page);
  const session = await login(page);
  test.skip(!session.ok, session.ok ? '' : session.reason);

  for (const route of ROUTES) {
    await test.step(route.path, async () => {
    await page.goto(route.path);
    await expect(page.locator('main#main')).toBeVisible();
    await expect(page.locator('h1, h2').first()).toBeVisible();
    // Desain baru tidak memakai topbar berjudul; judul ada di hero halaman.
    // Beranda memakai nama pemain sebagai h1, jadi sapaan yang diperiksa.
    if (route.path === '/app') {
      await expect(page.locator('.content.home .hello')).toContainText(/Selamat|Halo/i);
    } else {
      await expect(page.locator('.content h1').first()).toContainText(route.heading);
    }

    // The catalog must actually render: a 403 from subject_overview used to
    // leave /learn and /practice empty even though the shell still mounted.
    if (route.path === '/learn') {
      await expect(page.locator('.subjects .subj').first()).toBeVisible({
        timeout: 30_000,
      });
    }
    });
  }

  expect(errors).toEqual([]);
});

test('Toko and Tas render separate content and link to each other', async ({ page }) => {
  const errors = collectPageErrors(page);
  const session = await login(page);
  test.skip(!session.ok, session.ok ? '' : session.reason);

  await page.goto('/shop');
  await expect(page.locator('.content h1')).toContainText(/Toko/);
  await expect(page.locator('.store-items .item').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.bag-grid')).toHaveCount(0);

  await page.locator('[data-open-drawer]').first().click();
  await page.locator('.drawer .dr-item[href="/inventory"]').click();
  await page.waitForURL(/\/inventory$/);
  await expect(page.locator('.content h1')).toContainText(/Tas/);
  await expect(page.locator('.bag-grid .bg-card, .bag-grid .empty').first()).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator('.store-items .item')).toHaveCount(0);

  await page.locator('[data-open-drawer]').first().click();
  await page.locator('.drawer .dr-item[href="/shop"]').click();
  await page.waitForURL(/\/shop$/);
  await expect(page.locator('.content h1')).toContainText(/Toko/);

  expect(errors).toEqual([]);
});

test('lesson starts, answers, shows feedback, and advances', async ({ page }) => {
  const errors = collectPageErrors(page);
  const session = await login(page);
  test.skip(!session.ok, session.ok ? '' : session.reason);

  await page.goto('/learn/bahasa-inggris');
  await expect(page.locator('.journey-map')).toBeVisible({ timeout: 30_000 });
  const lessonLink = page.locator('a.journey-stop--level[href$="/play"]').first();
  test.skip((await lessonLink.count()) === 0, 'no playable lesson in the QA account');

  // A level click must open the game directly, with no detail-lesson step.
  await lessonLink.click();
  await page.waitForURL(/\/lesson\/.+\/play$/);

  await expect(page.locator('.play-shell')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Riwayat percobaan' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Mulai lesson|Main lagi/ })).toHaveCount(0);
  await expect(page.locator('.play-prompt').first()).toBeVisible();

  const answered = await answerFirstQuestion(page);
  test.skip(!answered, 'first question uses a mechanic that needs manual input');

  const check = page.getByRole('button', { name: /Periksa jawaban/ });
  await expect(check).toBeEnabled();
  await check.click();

  const feedback = page.locator('.play-feedback');
  await expect(feedback).toBeVisible();
  await expect(feedback).toContainText(/Benar|Belum tepat|Jawaban benar|Coba/i);

  // One question per level: the first feedback already offers the result.
  const next = page.getByRole('button', { name: 'Lihat hasil' });
  await expect(next).toBeVisible();

  expect(errors).toEqual([]);
});

test('mobile layout has no horizontal overflow', async ({ page }) => {
  const session = await login(page);
  test.skip(!session.ok, session.ok ? '' : session.reason);

  await page.setViewportSize({ width: 390, height: 844 });

  for (const path of [
    '/app',
    '/learn',
    '/learn/bahasa-inggris',
    '/practice',
    '/wallet',
    '/shop',
    '/quests',
    '/inventory',
    '/notifications',
    '/profile',
  ]) {
    await page.goto(path);
    await expect(page.locator('main#main')).toBeVisible();
    await assertNoOverflow(page);
  }

  const map = page.locator('.journey-map');
  await page.goto('/learn/bahasa-inggris');
  await expect(map).toBeVisible({ timeout: 30_000 });
  await expect(map.locator('.journey-stop').first()).toBeVisible();
  await assertNoOverflow(page);
});

test('reduced motion keeps the map usable', async ({ page }) => {
  const session = await login(page);
  test.skip(!session.ok, session.ok ? '' : session.reason);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/learn/bahasa-inggris');

  const map = page.locator('.journey-map');
  await expect(map).toBeVisible({ timeout: 30_000 });
  await expect(map).toHaveAttribute('data-reduced-motion', 'true');
  await expect(map.locator('.journey-stop').first()).toBeVisible();
  await expect(map.locator('.journey-map__title')).not.toBeEmpty();
});
