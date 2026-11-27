import { test, expect, login, SUPABASE_URL } from './fixtures/supabase';

test('guard bloqueia qualquer Supabase real e rede externa antes de sair do browser', async ({ page, mock }) => {
  await page.goto('/admin');
  const urls = [
    'https://real-project.supabase.co/auth/v1/token?grant_type=password',
    'https://real-project.supabase.co/rest/v1/projects',
    'https://real-project.supabase.in/storage/v1/object/public/assets/logo.svg',
    'https://example.test/unexpected-api',
  ];
  for (const url of urls) {
    mock.expectBlocked(url);
    const result = await page.evaluate(async url => {
      try { await fetch(url); return 'escaped'; } catch { return 'blocked'; }
    }, url);
    expect(result, url).toBe('blocked');
  }
  expect(mock.calls.every(call => !call.path.includes('real-project'))).toBe(true);
});

test('auth user/refresh e operações REST ficam inteiramente em memória', async ({ page, mock }) => {
  await login(page);
  const result = await page.evaluate(async ({ url }) => {
    const userResponse = await fetch(`${url}/auth/v1/user`);
    const user = await userResponse.json();
    const refreshResponse = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: 'e2e-refresh-token' }) });
    const session = await refreshResponse.json();
    return { user, session };
  }, { url: SUPABASE_URL });
  expect(result.session.user.id).toBe(result.user.id);
  expect(result.session.refresh_token).toBe('e2e-refresh-token');
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Excluir React', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Editar React', exact: true })).toHaveCount(0);
  expect(mock.tables.tools).toEqual([]);
  await page.reload();
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await expect(page.getByText('Nenhum item cadastrado. Use o botão + para adicionar.', { exact: true })).toBeVisible();
});
