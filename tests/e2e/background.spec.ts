import { expect, test, type Page } from '@playwright/test';
import { adminAccount, createTemporaryUser, deleteTemporaryUser } from './admin';
import { login } from './helpers';

const DESKTOP = 'https://example.test/global-desktop.webp';
const MOBILE = 'https://example.test/global-mobile.webp';

/**
 * The public CMS response is the only source for the global background. This
 * override keeps the test independent of whatever image is currently stored
 * on the live project while exercising the real repository and CSS.
 */
async function withGlobalBackground(page: Page): Promise<void> {
  await page.route('**/api/v1/content/site', async (route) => {
    const response = await route.fetch();
    const payload = (await response.json()) as {
      data?: { settings?: Record<string, unknown> };
    };
    payload.data = {
      ...(payload.data ?? {}),
      settings: {
        ...(payload.data?.settings ?? {}),
        backgroundDesktopUrl: DESKTOP,
        backgroundMobileUrl: MOBILE,
      },
    };
    await route.fulfill({ response, json: payload });
  });
}

async function computedBackground(page: Page, selector: string): Promise<string> {
  return page
    .locator(selector)
    .evaluate((node) => getComputedStyle(node).backgroundImage);
}

async function computedPseudoBackground(
  page: Page,
  selector: string,
): Promise<string> {
  return page
    .locator(selector)
    .evaluate((node) => getComputedStyle(node, '::before').backgroundImage);
}

async function startPractice(page: Page): Promise<void> {
  await page.goto('/practice?subject=bahasa-inggris');
  const start = page.getByRole('button', { name: /Mulai latihan/ }).first();
  await expect(start).toBeEnabled({ timeout: 30_000 });
  await start.click();
  await page.waitForURL(/\/practice\/play/);
  await expect(page.locator('.play-shell')).toBeVisible({ timeout: 30_000 });
}

test('players have no background controls and both areas use the admin image', async ({
  page,
}) => {
  const admin = await adminAccount();
  test.skip(!admin, 'Supabase admin credentials are not configured');

  const stamp = Date.now();
  const email = `background-player-e2e-${stamp}@example.com`;
  const password = `Background-${stamp}-A9!`;
  const created = await createTemporaryUser(admin!, email, password, true);

  try {
    await fetch(`${admin!.url}/rest/v1/profiles?id=eq.${created.id}`, {
      method: 'PATCH',
      headers: { ...admin!.adminHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({ onboarding_completed: true }),
    });

    await withGlobalBackground(page);
    const session = await login(page, { email, password });
    test.skip(!session.ok, session.ok ? '' : session.reason);

    // 1) The player drawer and header expose no personal background controls.
    await page.locator('[data-open-drawer]').first().click();
    await expect(page.locator('.drawer')).toContainText('Keluar');
    await expect(page.locator('.drawer')).not.toContainText('Ganti Latar Foto');
    await expect(page.locator('.drawer')).not.toContainText('Latar Bawaan');
    await expect(page.locator('button[aria-label="Ganti latar foto"]')).toHaveCount(0);
    await expect(page.locator('.dk-ref input[type="file"]')).toHaveCount(0);

    // A leftover personal preference must never override the admin background.
    await page.evaluate(() =>
      localStorage.setItem('lentera-bg', 'data:image/jpeg;base64,AAAA'),
    );
    await page.goto('/app');
    await expect(page.locator('.stage.has-photo')).toHaveCount(0);
    await expect(page.locator('.stage')).toHaveAttribute(
      'data-global-background',
      'true',
    );
    await expect(page.locator('.stage .scene')).toBeHidden();
    await expect
      .poll(() => computedPseudoBackground(page, '.stage'))
      .toContain('global-desktop.webp');

    // 2) Desktop: map and gameplay read the same admin desktop image.
    await page.goto('/learn/bahasa-inggris');
    await expect(page.locator('.journey-map')).toHaveAttribute(
      'data-global-background',
      'true',
    );
    await expect
      .poll(() => computedBackground(page, '.journey-map__backdrop'))
      .toContain('global-desktop.webp');

    await startPractice(page);
    await expect(page.locator('.play-shell')).toHaveAttribute(
      'data-global-background',
      'true',
    );
    await expect
      .poll(() => computedBackground(page, '.play-shell'))
      .toContain('global-desktop.webp');

    // 3) Mobile: all surfaces switch to the same admin mobile image.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/app');
    await expect
      .poll(() => computedPseudoBackground(page, '.stage'))
      .toContain('global-mobile.webp');

    await page.goto('/learn/bahasa-inggris');
    await expect(page.locator('.journey-map')).toHaveAttribute(
      'data-global-background',
      'true',
    );
    await expect
      .poll(() => computedBackground(page, '.journey-map__backdrop'))
      .toContain('global-mobile.webp');

    await startPractice(page);
    await expect(page.locator('.play-shell')).toHaveAttribute(
      'data-global-background',
      'true',
    );
    await expect
      .poll(() => computedBackground(page, '.play-shell'))
      .toContain('global-mobile.webp');
  } finally {
    await deleteTemporaryUser(admin!, created.id);
  }
});

test('Admin CMS uses the existing background page for map and game', async ({ page }) => {
  const admin = await adminAccount();
  test.skip(!admin, 'Supabase admin credentials are not configured');

  const stamp = Date.now();
  const email = `background-admin-e2e-${stamp}@example.com`;
  const password = `Background-${stamp}-A9!`;
  const created = await createTemporaryUser(admin!, email, password, true);

  try {
    const headers = { ...admin!.adminHeaders, Prefer: 'return=minimal' };
    await fetch(`${admin!.url}/rest/v1/profiles?id=eq.${created.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ onboarding_completed: true }),
    });
    await fetch(`${admin!.url}/rest/v1/user_roles`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ user_id: created.id, role: 'admin' }]),
    });

    const session = await login(page, { email, password });
    test.skip(!session.ok, session.ok ? '' : session.reason);

    await page.goto('/admin/background');
    await expect(page.getByRole('heading', { name: 'Pengaturan Background' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      page.getByText(
        'Kelola background global game Lentera dan peta belajar untuk seluruh mata pelajaran.',
        { exact: false },
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        'Digunakan sebagai background global peta level dan halaman game Lentera pada komputer dan laptop.',
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        'Digunakan sebagai background global peta level dan halaman game Lentera pada smartphone.',
      ),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pilih gambar' })).toHaveCount(2);
    await expect(
      page.getByRole('button', { name: 'Simpan background desktop' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Simpan background mobile' }),
    ).toBeVisible();
  } finally {
    await deleteTemporaryUser(admin!, created.id);
  }
});
