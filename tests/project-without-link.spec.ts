import { test, expect, login, publicReady } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const layout of ['list', 'grid'] as const) {
  for (const width of [375, 1440]) {
    test(`projetos sem link mantêm conteúdo sem navegação: ${layout} ${width}px`, async ({ page, mock }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      mock.tables.site_content[0].projects_layout = layout;
      const template = mock.tables.projects[0];
      mock.tables.projects.push(
        { ...template, id: 'internal-empty', title: 'Sistema interno', href: '', tone: 'white' },
        { ...template, id: 'internal-whitespace', title: 'Projeto histórico', href: '   ', tone: 'black' },
      );
      await publicReady(page);
      await expect(page.locator('.project-card')).toHaveCount(3);
      await expect(page.locator('a.project-card')).toHaveCount(1);
      const existing = page.locator('a.project-card');
      await expect(existing).toHaveAttribute('href', 'https://example.test/project');
      await expect(existing).toHaveAttribute('target', '_blank');
      await expect(existing.locator('.project-title > svg')).toHaveCount(1);
      for (const title of ['Sistema interno', 'Projeto histórico']) {
        const card = page.getByRole('article', { name: title, exact: true });
        await expect(card.getByRole('heading', { name: title, exact: true })).toBeVisible();
        await expect(card.locator('p')).toHaveText('Projeto de teste em memória.');
        await expect(card.getByRole('img', { name: 'React', exact: true })).toBeVisible();
        await expect(card).not.toHaveAttribute('href');
        await expect(card).not.toHaveAttribute('tabindex');
        await expect(card.locator('a, button, .project-title > svg')).toHaveCount(0);
        await card.hover();
        await expect(card).toHaveCSS('transform', 'none');
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await page.locator('.project-list').screenshot({ path: testInfo.outputPath(`no-link-${layout}-${width}.png`) });
    });
  }
}

test('admin cria sem URL, adiciona link e remove com falha/retry preservando os demais projetos', async ({ page, mock }) => {
  const original = structuredClone(mock.tables.projects[0]);
  await login(page);
  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Título', exact: true }).fill('Atuação interna');
  await dialog.getByRole('textbox', { name: 'Descrição', exact: true }).fill('Descrição do trabalho realizado.');
  await expect(dialog.getByRole('textbox', { name: 'Link do projeto', exact: true })).not.toHaveAttribute('required');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(mock.tables.projects.find(row => row.title === 'Atuação interna')?.href).toBe('');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Editar Atuação interna', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir Atuação interna', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar Atuação interna', exact: true }).click();
  await dialog.getByRole('textbox', { name: 'Link do projeto', exact: true }).fill('https://example.test/atuacao');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await publicReady(page);
  await expect(page.locator('a.project-card').filter({ hasText: 'Atuação interna' })).toHaveAttribute('href', 'https://example.test/atuacao');
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Editar Atuação interna', exact: true }).click();
  await dialog.getByRole('textbox', { name: 'Link do projeto', exact: true }).fill('');
  mock.failNext('projects');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Falha simulada ao salvar.');
  await expect(dialog.getByRole('textbox', { name: 'Link do projeto', exact: true })).toHaveValue('');
  expect(mock.tables.projects.find(row => row.title === 'Atuação interna')?.href).toBe('https://example.test/atuacao');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await publicReady(page);
  await expect(page.getByRole('article', { name: 'Atuação interna', exact: true })).toBeVisible();
  expect(mock.tables.projects[0]).toEqual(original);
});
