import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import {
  adminAccount,
  createTemporaryUser,
  deleteTemporaryUser,
  type AdminAccount,
} from './admin';
import { collectPageErrors, login, type Credentials } from './helpers';

/**
 * Alur Tahap 7 dengan dua akun sementara:
 * liga/event, pencarian + permintaan pertemanan, notifikasi, profil publik,
 * dan tiga tingkat privasi statistik (privat, teman, publik).
 *
 * Akun dibuat lewat Admin API dan dihapus di finally, jadi data pengguna asli
 * tidak disentuh. Tests skip bila SUPABASE_ACCESS_TOKEN tidak tersedia.
 */

type Pair = { host: Credentials; guest: Credentials; ids: string[] };

async function temporaryPair(admin: AdminAccount): Promise<Pair> {
  const stamp = `${Date.now()}.${randomUUID().slice(0, 8)}`;
  const host = { email: `qa.social.host.${stamp}@lentera.test`, password: `Uji-${randomUUID()}` };
  const guest = {
    email: `qa.social.guest.${stamp}@lentera.test`,
    password: `Uji-${randomUUID()}`,
  };
  const hostUser = await createTemporaryUser(admin, host.email, host.password, true);
  try {
    const guestUser = await createTemporaryUser(admin, guest.email, guest.password, true);
    return { host, guest, ids: [hostUser.id, guestUser.id] };
  } catch (error) {
    await deleteTemporaryUser(admin, hostUser.id);
    throw error;
  }
}

async function setVisibility(page: Page, value: 'friends' | 'public' | 'private'): Promise<void> {
  await page.goto('/settings');
  await page.locator('#profile-visibility').selectOption(value);
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
  await expect(page.locator('.toast', { hasText: 'Pengaturan tersimpan.' })).toBeVisible();
}

test('league, friends, notifications, and profile privacy work across two accounts', async ({
  browser,
}) => {
  const admin = await adminAccount();
  test.skip(!admin, 'SUPABASE_ACCESS_TOKEN diperlukan untuk membuat akun uji sementara');
  if (!admin) return;

  const pair = await temporaryPair(admin);
  const hostPage = await browser.newPage();
  const guestPage = await browser.newPage();
  const hostErrors = collectPageErrors(hostPage);
  const guestErrors = collectPageErrors(guestPage);

  try {
    const hostLogin = await login(hostPage, pair.host);
    expect(hostLogin.ok, hostLogin.ok ? '' : hostLogin.reason).toBeTruthy();
    const guestLogin = await login(guestPage, pair.guest);
    expect(guestLogin.ok, guestLogin.ok ? '' : guestLogin.reason).toBeTruthy();

    await hostPage.goto('/profile');
    await expect(hostPage.locator('.pf-h')).toHaveText(/^@/);
    const hostUsername =
      (await hostPage.locator('.pf-h').textContent())?.replace('@', '').trim() ?? '';
    expect(hostUsername).toBeTruthy();
    await expect(hostPage.locator('.pf-rank')).toBeVisible({ timeout: 30_000 });
    await expect(hostPage.locator('.xp .lv')).toBeVisible();
    await expect(hostPage.locator('.xp .lv')).toContainText(/Lv \d+/);
    await expect(hostPage.locator('.pf-id')).toContainText(/^ID: \d+$/);
    const accountIdText = (await hostPage.locator('.pf-id').textContent())?.trim() ?? '';
    const identityOrder = await hostPage.evaluate(() => {
      const info = document.querySelector('.pf-info');
      if (!info) return [];
      return Array.from(info.querySelectorAll('h2, .pf-h, .pf-id')).map((node) =>
        // Chip ID memakai kelas desain `.pf2-chip` + `.pf-id`, jadi periksa isinya.
        node.classList.contains('pf-id') ? 'pf-id' : node.className || node.tagName,
      );
    });
    expect(identityOrder).toEqual(['H2', 'pf-h', 'pf-id']);
    const idBeforeLevel = await hostPage.evaluate(() => {
      const id = document.querySelector('.pf-id');
      const level = document.querySelector('.xp');
      return Boolean(
        id && level && (id.compareDocumentPosition(level) & Node.DOCUMENT_POSITION_FOLLOWING),
      );
    });
    expect(idBeforeLevel).toBe(true);
    await expect(hostPage.locator('main#main')).not.toContainText('Email');
    await expect(hostPage.locator('main#main')).not.toContainText('ID akun');
    await hostPage.reload();
    await expect(hostPage.locator('.pf-id')).toHaveText(accountIdText);

    // 0. Navigasi komunitas pindah ke hamburger menu di header mobile.
    await hostPage.setViewportSize({ width: 390, height: 844 });
    await hostPage.goto('/app');
    await expect(hostPage.locator('.social-shortcuts')).toHaveCount(0);
    await expect(hostPage.locator('.bnav .nav-item')).toHaveCount(5);
    // Desain baru: Toko ikut di navigasi bawah supaya tetap satu ketukan.
    await expect(hostPage.locator('.bnav .nav-item[href="/shop"]')).toBeVisible();
    const mobileHeader = hostPage.locator('.hdr.hdr--m');
    await expect(mobileHeader.locator('.round.sq')).toBeVisible();
    await expect(mobileHeader.locator('.stats-m .pill')).toHaveCount(4);
    await expect(mobileHeader.locator('.stats-m .s-heart b')).toHaveText(/\d+/);
    await expect(mobileHeader.locator('.stats-m .s-coin b')).not.toHaveText('—');
    await expect(mobileHeader.locator('.stats-m .s-flame b')).not.toHaveText('—');
    await expect(mobileHeader.locator('.hdr-avatar .avatar')).toBeVisible();
    const headerOrder = await mobileHeader.evaluate((node) =>
      Array.from(node.children).map((child) => {
        if (child.classList.contains('round')) return 'hamburger';
        if (child.classList.contains('brand-pill')) return 'brand';
        if (child.classList.contains('stats-m')) return 'resources';
        if (child.classList.contains('hdr-avatar')) return 'avatar';
        return 'other';
      }),
    );
    expect(headerOrder[0]).toBe('hamburger');
    expect(headerOrder).toContain('resources');
    expect(headerOrder[headerOrder.length - 1]).toBe('avatar');
    const resourceOrder = await mobileHeader.locator('.stats-m > *').evaluateAll((nodes) =>
      nodes.map((node) =>
        ['coin', 'diamond', 'heart', 'flame'].find((key) => node.classList.contains(`s-${key}`)),
      ),
    );
    expect(resourceOrder).toEqual(['coin', 'diamond', 'heart', 'flame']);
    const overflow = await hostPage.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(2);
    await hostPage.getByRole('button', { name: /Buka menu/ }).click();
    await expect(hostPage.locator('.dr-item[href="/friends"]')).toBeVisible();
    await expect(hostPage.locator('.dr-item[href="/settings"]')).toBeVisible();
    await expect(hostPage.locator('.dr-item[href="/wallet"]')).toBeVisible();
    await expect(hostPage.locator('.dr-item[href="/notifications"]')).toBeVisible();
    await expect(hostPage.locator('.dr-item[href="/leaderboard/xp"]')).toBeVisible();
    await hostPage.locator('.dr-item[href="/friends"]').click();
    await expect(hostPage).toHaveURL(/\/friends$/);
    await hostPage.setViewportSize({ width: 1280, height: 900 });

    // 1. Papan XP/liga lama tetap ada di /leaderboard/xp; /leaderboard kini
    //    menampilkan desain Leaderboard Rank (visual, tanpa sistem rank).
    await hostPage.goto('/leaderboard');
    await expect(hostPage.locator('.content.leaderboard')).toBeVisible({ timeout: 30_000 });
    await expect(hostPage.locator('.content.leaderboard .fr-head h1')).toHaveText('Leaderboard');
    await hostPage.goto('/leaderboard/xp');
    await expect(hostPage.locator('.league__hero')).toBeVisible({ timeout: 30_000 });
    await expect(hostPage.locator('.league__hero')).toContainText('Liga mingguan');
    await expect(hostPage.locator('.league__members .league-row')).not.toHaveCount(0);
    await expect(hostPage.locator('.event-card')).toContainText('Event mingguan');
    await expect(hostPage.locator('.event-card .progress')).toBeVisible();

    // 2. Tab global memuat papan peringkat dan baris pemain sendiri.
    await hostPage.getByRole('button', { name: 'Global' }).click();
    await expect(hostPage.locator('.board-row--viewer')).toBeVisible({ timeout: 30_000 });
    await expect(hostPage.locator('.board-week')).toContainText('XP dari lesson dan latihan');

    // 3. Nama akun tamu dibaca dari profilnya.
    await guestPage.goto('/profile');
    await expect(guestPage.locator('.pf-h')).toHaveText(/^@/);
    const guestUsername =
      (await guestPage.locator('.pf-h').textContent())?.replace('@', '').trim() ?? '';
    expect(guestUsername).toBeTruthy();

    // 4. Host mencari tamu lalu Follow. Teman terbentuk saat saling Follow,
    //    bukan lewat permintaan pertemanan.
    await hostPage.goto('/friends');
    await hostPage.locator('input[name="player-search"]').fill(guestUsername);
    await hostPage.getByRole('button', { name: 'Cari', exact: true }).click();
    const guestResult = hostPage.locator('.friend-results .friend-row', {
      hasText: `@${guestUsername}`,
    });
    await expect(guestResult).toBeVisible({ timeout: 30_000 });
    await guestResult.getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(
      hostPage.locator('.toast', { hasText: `Kamu mengikuti @${guestUsername}` }),
    ).toBeVisible();

    // 5. Tamu mendapat notifikasi follow baru dan bisa menandainya dibaca.
    await guestPage.goto('/notifications');
    await expect(guestPage.locator('.nt-item').first()).toBeVisible({ timeout: 30_000 });
    await expect(guestPage.locator('.nt-item.unread').first()).toBeVisible();
    await guestPage.getByRole('button', { name: 'Tandai semua notifikasi dibaca' }).click();
    await expect(
      guestPage.locator('.toast', { hasText: 'Semua notifikasi ditandai dibaca.' }),
    ).toBeVisible();
    await guestPage.reload();
    await expect(guestPage.locator('.nt-item.unread')).toHaveCount(0);

    // 6. Tamu Follow balik: keduanya sekarang berteman.
    await guestPage.goto('/friends');
    await guestPage.locator('input[name="player-search"]').fill(hostUsername);
    await guestPage.getByRole('button', { name: 'Cari', exact: true }).click();
    const hostResult = guestPage.locator('.friend-results .friend-row', {
      hasText: `@${hostUsername}`,
    });
    await expect(hostResult).toBeVisible({ timeout: 30_000 });
    await hostResult.getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(guestPage.locator('.toast', { hasText: 'sekarang berteman' })).toBeVisible();
    await expect(
      guestPage.locator('.friend-section', { hasText: 'Temanmu' }).locator('.friend-row', {
        hasText: `@${hostUsername}`,
      }),
    ).toBeVisible();

    // 7. Daftar teman host ikut memuat tamu.
    await hostPage.goto('/friends');
    await expect(
      hostPage.locator('.friend-section', { hasText: 'Temanmu' }).locator('.friend-row', {
        hasText: `@${guestUsername}`,
      }),
    ).toBeVisible({ timeout: 30_000 });

    // 8. Profil pemain: teman melihat layout profil yang sama dengan profil sendiri.
    await hostPage.goto(`/players/${guestUsername}`);
    await expect(hostPage.locator('.pf-one')).toBeVisible({ timeout: 30_000 });
    await expect(hostPage.locator('.pf-one .pf-h')).toContainText(`@${guestUsername}`);
    await expect(hostPage.locator('.pf-one .lv')).toContainText(/Lv \d+/);
    await expect(hostPage.locator('.pf-stats')).toBeVisible();
    await expect(hostPage.locator('.pf-ach')).toBeVisible();
    await expect(hostPage.locator('.pf-ach')).not.toContainText('Prestasi disembunyikan');
    await expect(hostPage.getByRole('link', { name: /Edit Profil/ })).toHaveCount(0);

    // 9. Privat menyembunyikan statistik bahkan dari teman.
    await setVisibility(guestPage, 'private');
    await hostPage.goto(`/players/${guestUsername}`);
    await expect(hostPage.locator('.pf-one')).toBeVisible({ timeout: 30_000 });
    await expect(hostPage.locator('.pf-one .lv')).toHaveText('Lv —');
    await expect(hostPage.locator('.pf-ach')).toContainText('Prestasi disembunyikan');
    await expect(hostPage.getByRole('link', { name: /Edit Profil/ })).toHaveCount(0);

    // 10. "Teman" membuka statistik lagi, lalu menghapus teman menutupnya.
    await setVisibility(guestPage, 'friends');
    await hostPage.goto(`/players/${guestUsername}`);
    await expect(hostPage.locator('.pf-one .lv')).toContainText(/Lv \d+/, { timeout: 30_000 });

    await hostPage.goto('/friends');
    const friendRow = hostPage.locator('.friend-section', { hasText: 'Temanmu' }).locator('.friend-row', {
      hasText: `@${guestUsername}`,
    });
    hostPage.once('dialog', (dialog) => {
      void dialog.accept();
    });
    await friendRow.getByRole('button', { name: 'Hapus', exact: true }).click();
    await expect(hostPage.locator('.toast', { hasText: 'dihapus dari daftar teman' })).toBeVisible();

    // Bukan teman lagi, tetapi level/XP/statistik akun tetap terbaca.
    await hostPage.goto(`/players/${guestUsername}`);
    await expect(hostPage.locator('.pf-one .lv')).toContainText(/Lv \d+/, { timeout: 30_000 });
    await expect(hostPage.locator('.pf-one .xp > span')).not.toHaveText('— / — XP');
    await expect(hostPage.locator('.pf-one .pf2-join').first()).not.toContainText('Bergabung —');
    await expect(hostPage.locator('.pf-stats')).toContainText('Rank Saat Ini');
    await expect(hostPage.locator('.pf-ach')).toContainText('Prestasi disembunyikan');

    // 11. Publik membuka prestasi untuk non-teman.
    await setVisibility(guestPage, 'public');
    await hostPage.goto(`/players/${guestUsername}`);
    await expect(hostPage.locator('.pf-one .lv')).toContainText(/Lv \d+/, { timeout: 30_000 });
    await expect(hostPage.locator('.pf-ach')).not.toContainText('Prestasi disembunyikan');

    // 12. Halaman tidak menghasilkan error runtime.
    expect(hostErrors).toEqual([]);
    expect(guestErrors).toEqual([]);
  } finally {
    await hostPage.close();
    await guestPage.close();
    for (const id of pair.ids) await deleteTemporaryUser(admin, id);
  }
});

// Regresi: pengunjung yang sama sekali belum berteman harus melihat angka milik
// pemilik profil, bukan angka akun pengunjung.
test('an unrelated visitor reads the profile owner account stats', async ({ browser }) => {
  const admin = await adminAccount();
  test.skip(!admin, 'SUPABASE_ACCESS_TOKEN diperlukan untuk membuat akun uji sementara');
  if (!admin) return;

  const stamp = `${Date.now()}.${randomUUID().slice(0, 8)}`;
  const visitor = {
    email: `qa.profile.visitor.${stamp}@lentera.test`,
    password: `Uji-${randomUUID()}`,
  };
  const visitorUser = await createTemporaryUser(admin, visitor.email, visitor.password, true);
  const hostPage = await browser.newPage();
  const visitorPage = await browser.newPage();

  try {
    const hostLogin = await login(hostPage);
    test.skip(!hostLogin.ok, hostLogin.ok ? '' : hostLogin.reason);
    if (!hostLogin.ok) return;
    const visitorLogin = await login(visitorPage, visitor);
    expect(visitorLogin.ok, visitorLogin.ok ? '' : visitorLogin.reason).toBeTruthy();

    await hostPage.goto('/profile');
    await expect(hostPage.locator('.pf-one .lv')).toContainText(/Lv \d+/, { timeout: 30_000 });
    const hostUsername =
      (await hostPage.locator('.pf-h').textContent())?.replace('@', '').trim() ?? '';
    const hostLevel = await hostPage.locator('.pf-one .lv').textContent();
    const hostXp = await hostPage.locator('.pf-one .xp > span').textContent();
    const hostJoin = await hostPage.locator('.pf-one .pf2-join').first().textContent();

    await visitorPage.goto(`/players/${hostUsername}`);
    await expect(visitorPage.locator('.pf-one')).toBeVisible({ timeout: 30_000 });
    await expect(visitorPage.locator('.pf-one .pf-h')).toContainText(`@${hostUsername}`);
    await expect(visitorPage.locator('.pf-one .lv')).toHaveText(hostLevel ?? '');
    await expect(visitorPage.locator('.pf-one .xp > span')).toHaveText(hostXp ?? '');
    await expect(visitorPage.locator('.pf-one .pf2-join').first()).toHaveText(hostJoin ?? '');
    await expect(visitorPage.getByRole('link', { name: /Edit Profil/ })).toHaveCount(0);
  } finally {
    await hostPage.close();
    await visitorPage.close();
    await deleteTemporaryUser(admin, visitorUser.id);
  }
});
