import { expect, test, type Page } from '@playwright/test';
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

async function firstJson<T>(
  admin: NonNullable<Awaited<ReturnType<typeof adminAccount>>>,
  path: string,
): Promise<T[]> {
  const response = await rest(admin, path);
  if (!response.ok) throw new Error(`REST ${path} failed: ${response.status}`);
  return (await response.json()) as T[];
}

async function startLesson(
  page: Page,
): Promise<{ id: string; type: string; options: { id: string }[] }> {
  await page.goto('/learn/basis-data');
  const lessonLink = page.locator('a.journey-stop--level[href$="/play"]').first();
  await expect(lessonLink).toBeVisible({ timeout: 30_000 });
  const responsePromise = page.waitForResponse(
    (response) =>
      /\/api\/v1\/lessons\/[^/]+\/attempts$/.test(new URL(response.url()).pathname) &&
      response.request().method() === 'POST',
    { timeout: 30_000 },
  );
  await lessonLink.click();
  const response = await responsePromise;
  const payload = (await response.json()) as {
    data?: {
      questions?: { id: string; type: string; options?: { id: string }[] }[];
    };
  };
  const question = payload.data?.questions?.[0];
  if (!question) throw new Error('POST /lessons/:nodeId/attempts did not return a question');
  return { id: question.id, type: question.type, options: question.options ?? [] };
}

test('Heart Shield is manual, protects one wrong answer, and allows a retry', async ({
  page,
}) => {
  const admin = await adminAccount();
  test.skip(!admin, 'Supabase admin credentials are not configured');

  const stamp = Date.now();
  const email = `heart-shield-e2e-${stamp}@example.com`;
  const password = `Shield-${stamp}-A9!`;
  const created = await createTemporaryUser(admin!, email, password, true);
  const errors = collectPageErrors(page);

  try {
    const shields = await firstJson<{ id: string }>(
      admin!,
      'shop_items?slug=eq.heart-shield&select=id',
    );
    test.skip(shields.length === 0, 'Heart Shield catalog row is missing');
    const itemId = shields[0]!.id;

    await rest(admin!, `profiles?id=eq.${created.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ onboarding_completed: true }),
    });
    await rest(admin!, `user_hearts?user_id=eq.${created.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ current_hearts: 5 }),
    });
    await rest(admin!, 'user_inventory', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ user_id: created.id, item_id: itemId, quantity: 2 }]),
    });
    await rest(admin!, 'user_quick_items', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ user_id: created.id, slot: 1, item_id: itemId }]),
    });

    const session = await login(page, { email, password });
    test.skip(!session.ok, session.ok ? '' : session.reason);

    await page.goto('/shop');
    const shopCard = page.locator('article.item', { hasText: 'Heart Shield' });
    await expect(shopCard).toBeVisible({ timeout: 30_000 });
    await expect(shopCard).toContainText(/Koin/i);

    const question = await startLesson(page);
    test.skip(
      question.type !== 'multiple_choice',
      `first question is ${question.type}, not multiple_choice`,
    );

    const optionRows = await firstJson<{ id: string; is_correct: boolean }>(
      admin!,
      `question_options?question_id=eq.${question.id}&select=id,is_correct`,
    );
    const correct = optionRows.find((option) => option.is_correct);
    const wrong = optionRows.find((option) => !option.is_correct);
    test.skip(!correct || !wrong, 'question does not expose both answer keys');

    await expect(page.locator('.play-prompt')).toBeVisible({ timeout: 30_000 });
    const promptText = (await page.locator('.play-prompt').textContent()) ?? '';
    await expect(page.locator('.play-hearts')).toContainText('5/5');

    const slot = page.locator('.quick-slot[data-slot="1"]');
    await expect(slot).toContainText('2');

    // Activation is manual and cancellation never consumes the item.
    await slot.click();
    await expect(slot).toHaveClass(/quick-slot--shield-active/);
    await expect(slot).toContainText('Aktif');
    await expect(slot).toContainText('2');
    await expect(page.locator('.toast').last()).toContainText(/aktif/i);

    await slot.click();
    await expect(slot).not.toHaveClass(/quick-slot--shield-active/);
    await expect(page.locator('.toast').last()).toContainText(/dinonaktifkan/i);
    await expect(slot).toContainText('2');

    await slot.click();
    await expect(slot).toHaveClass(/quick-slot--shield-active/);

    // Wrong answer: the shield blocks the Heart loss and keeps this question.
    await page.locator(`[data-option-id="${wrong!.id}"]`).click();
    await page.getByRole('button', { name: /Periksa jawaban/ }).click();
    const protectedFeedback = page.locator('.play-feedback--shield');
    await expect(protectedFeedback).toBeVisible({ timeout: 20_000 });
    await expect(protectedFeedback).toContainText(/melindungi nyawamu/i);
    await expect(page.locator('.play-hearts')).toContainText('5/5');
    await expect(page.locator('.quick-slot[data-slot="1"]')).not.toHaveClass(
      /quick-slot--shield-active/,
    );
    await expect(page.locator('.quick-slot[data-slot="1"]')).toContainText('1');
    await expect(page.locator('.play-prompt')).toHaveText(promptText);
    await expect(page.getByRole('button', { name: /Periksa jawaban/ })).toBeEnabled();

    // Retry the same question and continue normally.
    await page.locator(`[data-option-id="${correct!.id}"]`).click();
    await page.getByRole('button', { name: /Periksa jawaban/ }).click();
    await expect(page.locator('.play-feedback--correct')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.play-feedback--correct')).toContainText(/Benar/i);
    await expect(page.locator('.play-hearts')).toContainText('5/5');
    await expect(page.getByRole('button', { name: /Lanjut|Lihat hasil/ })).toBeVisible();

    const owned = await firstJson<{ quantity: number }>(
      admin!,
      `user_inventory?user_id=eq.${created.id}&item_id=eq.${itemId}&select=quantity`,
    );
    expect(owned[0]?.quantity).toBe(1);
    expect(errors).toEqual([]);
  } finally {
    await deleteTemporaryUser(admin!, created.id);
  }
});
