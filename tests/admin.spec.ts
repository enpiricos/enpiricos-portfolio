import { test, expect, login, MOCK_EMAIL, MOCK_PASSWORD, type Table } from './fixtures/supabase';

test('login mock autentica, carrega todas as tabelas, restaura sessão e sai', async ({ page, mock }) => {
  await login(page);
  expect(mock.calls.find(call => call.path === '/auth/v1/token')?.body).toEqual({ email: MOCK_EMAIL, password: MOCK_PASSWORD, gotrue_meta_security: {} });
  for (const table of ['admin_users', 'projects', 'tools', 'company_profile', 'developer_profile', 'site_content']) {
    expect(mock.calls.some(call => call.path === `/rest/v1/${table}` && call.method === 'GET'), table).toBe(true);
  }
  await page.reload();
  await expect(page.getByRole('button', { name: 'Editar Projeto E2E', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible();
  expect(mock.calls.some(call => call.path === '/auth/v1/logout')).toBe(true);
});

test('login inválido exibe erro e não autoriza o admin', async ({ page, mock }) => {
  mock.rejectLogin = true;
  await page.goto('/admin');
  await page.getByLabel('E-mail', { exact: true }).fill(MOCK_EMAIL);
  await page.getByLabel('Senha', { exact: true }).fill(MOCK_PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('E-mail ou senha incorretos.');
  await expect(page.getByRole('navigation', { name: 'Administração' })).toHaveCount(0);
});

const modals = [
  { tab: 'Projetos', open: 'Novo projeto', title: 'Novo projeto' },
  { tab: 'Projetos', open: 'Editar Projeto E2E', title: 'Editar projeto' },
  { tab: 'Conhecimentos', open: 'Novo conhecimento', title: 'Novo conhecimento' },
  { tab: 'Conhecimentos', open: 'Editar React', title: 'Editar conhecimento' },
  { tab: 'Empresa', open: 'Editar', title: 'Editar empresa' },
  { tab: 'Desenvolvedor', open: 'Editar', title: 'Editar desenvolvedor' },
  { tab: 'Textos do site', open: 'Editar', title: 'Editar textos do site' },
];

for (const modal of modals) {
  test(`${modal.title}: fecha por botão, Escape e backdrop`, async ({ page }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Administração' }).getByRole('button', { name: modal.tab, exact: true }).click();
    for (const close of ['button', 'Escape', 'backdrop']) {
      await page.getByRole('button', { name: modal.open, exact: true }).click();
      const dialog = page.getByRole('dialog', { name: modal.title, exact: true });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Fechar modal', exact: true })).toBeVisible();
      // Clicking a child of the backdrop must not close the dialog.
      await dialog.getByRole('heading', { name: modal.title, exact: true }).click();
      await expect(dialog).toBeVisible();
      if (close === 'button') await dialog.getByRole('button', { name: 'Fechar modal', exact: true }).click();
      else if (close === 'Escape') await page.keyboard.press('Escape');
      else await page.locator('.modal-backdrop').click({ position: { x: 2, y: 2 } });
      await expect(dialog).toHaveCount(0);
      await expect(page.getByRole('button', { name: modal.open, exact: true })).toBeFocused();
      expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
    }
  });
}

const drafts: { tab: string; open: string; title: string; field: string; table: Table; key: string; method: string }[] = [
  { tab: 'Projetos', open: 'Editar Projeto E2E', title: 'Editar projeto', field: 'Título', table: 'projects', key: 'title', method: 'PATCH' },
  { tab: 'Conhecimentos', open: 'Editar React', title: 'Editar conhecimento', field: 'Nome (opcional)', table: 'tools', key: 'name', method: 'PATCH' },
  { tab: 'Empresa', open: 'Editar', title: 'Editar empresa', field: 'Razão social', table: 'company_profile', key: 'legal_name', method: 'POST' },
  { tab: 'Desenvolvedor', open: 'Editar', title: 'Editar desenvolvedor', field: 'Nome completo', table: 'developer_profile', key: 'full_name', method: 'POST' },
  { tab: 'Textos do site', open: 'Editar', title: 'Editar textos do site', field: 'Título principal', table: 'site_content', key: 'hero_title', method: 'POST' },
];

for (const draft of drafts) {
  test(`${draft.tab}: falha preserva draft e modal, repetir salva`, async ({ page, mock }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Administração' }).getByRole('button', { name: draft.tab, exact: true }).click();
    await page.getByRole('button', { name: draft.open, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: draft.title, exact: true });
    const before = mock.tables[draft.table][0][draft.key];
    await dialog.getByLabel(draft.field, { exact: true }).fill('Draft preservado E2E');
    mock.failNext(draft.table, draft.method);
    await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Falha simulada ao salvar.');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel(draft.field, { exact: true })).toHaveValue('Draft preservado E2E');
    expect(mock.tables[draft.table][0][draft.key]).toBe(before);
    await expect(page.locator('.admin-toast[role="status"]')).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Salvar alterações', exact: true })).toBeEnabled();
    await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.admin-toast[role="status"]')).toHaveText('Alterações salvas.');
    expect(mock.tables[draft.table][0][draft.key]).toBe('Draft preservado E2E');
  });
}

test('toast desaparece exatamente após 4500 ms', async ({ page, mock }) => {
  await login(page);
  const now = new Date('2026-11-27T12:00:00Z');
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now);
  await page.getByRole('button', { name: 'Editar Projeto E2E', exact: true }).click();
  mock.failNext('projects');
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  const toast = page.getByRole('alert');
  await expect(toast).toHaveText('Falha simulada ao salvar.');
  await page.clock.runFor(4499);
  await expect(toast).toBeVisible();
  await page.clock.runFor(1);
  await expect(toast).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('repetir o mesmo toast reinicia o prazo de 4500 ms', async ({ page, mock }) => {
  await login(page);
  const now = new Date('2026-11-27T12:00:00Z');
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now);
  await page.getByRole('button', { name: 'Editar Projeto E2E', exact: true }).click();
  const save = page.getByRole('button', { name: 'Salvar alterações', exact: true });
  mock.failNext('projects');
  await save.click();
  await expect(page.getByRole('alert')).toHaveText('Falha simulada ao salvar.');
  await page.clock.runFor(3000);
  mock.failNext('projects');
  await save.click();
  await expect(save).toBeEnabled();
  expect(mock.calls.filter(c => c.method === 'PATCH' && c.path === '/rest/v1/projects')).toHaveLength(2);
  await page.clock.runFor(1500);
  await expect(page.getByRole('alert')).toBeVisible();
  await page.clock.runFor(2999);
  await expect(page.getByRole('alert')).toHaveText('Falha simulada ao salvar.');
  await page.clock.runFor(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('máscaras de CNPJ, CEP e telefones persistem após salvar e reabrir', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Empresa', exact: true }).click();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  // The company lookup button shares its wrapping label with this input.
  const cnpj = dialog.locator('input[inputmode="numeric"]').first();
  await expect(cnpj).toHaveValue('12.345.678/0001-90');
  await cnpj.fill('98765432000112');
  await dialog.getByLabel('CEP', { exact: true }).fill('74000123');
  await dialog.getByLabel('Telefone', { exact: true }).fill('5562999991234');
  await expect(cnpj).toHaveValue('98.765.432/0001-12');
  await expect(dialog.getByLabel('CEP', { exact: true })).toHaveValue('74000-123');
  await expect(dialog.getByLabel('Telefone', { exact: true })).toHaveValue('+55 (62) 99999-1234');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(mock.tables.company_profile[0]).toMatchObject({ cnpj: '98.765.432/0001-12', zip_code: '74000-123', phone: '+55 (62) 99999-1234' });
  await page.reload();
  await page.getByRole('button', { name: 'Empresa', exact: true }).click();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await expect(dialog.locator('input[inputmode="numeric"]').first()).toHaveValue('98.765.432/0001-12');
  await expect(dialog.getByLabel('CEP', { exact: true })).toHaveValue('74000-123');
  await expect(dialog.getByLabel('Telefone', { exact: true })).toHaveValue('+55 (62) 99999-1234');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Desenvolvedor', exact: true }).click();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await dialog.getByLabel('Telefone', { exact: true }).fill('6233334444');
  await expect(dialog.getByLabel('Telefone', { exact: true })).toHaveValue('(62) 3333-4444');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await expect(dialog.getByLabel('Telefone', { exact: true })).toHaveValue('(62) 3333-4444');
});
