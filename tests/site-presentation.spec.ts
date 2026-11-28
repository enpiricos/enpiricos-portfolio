import type { Page } from '@playwright/test';
import { DEFAULT_PAGE_TITLE, resolvePresentation } from '../src/lib/sitePresentation';
import { test, expect, login, publicReady } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

async function editSettings(page: Page) {
  await page.getByRole('button', { name: 'Textos do site', exact: true }).click();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  return page.getByRole('dialog');
}

for (const width of [375, 1440]) {
  test(`admin salva título e blocos, preserva conteúdo e exibe no público em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 950 });
    const before = structuredClone(mock.tables.site_content[0]);
    const projectsBefore = structuredClone(mock.tables.projects);
    await login(page);
    const dialog = await editSettings(page);
    const title = dialog.getByRole('textbox', { name: 'Título da página (aba do navegador)', exact: true });
    await expect(title).toHaveAttribute('maxlength', '160');
    await expect(title).toHaveValue(DEFAULT_PAGE_TITLE);
    await title.fill('  Enpiricos — Software e Integrações  ');
    await dialog.getByRole('combobox', { name: 'Disposição dos projetos', exact: true }).selectOption('grid');
    await expect(page).toHaveTitle(DEFAULT_PAGE_TITLE); // Draft is not published.
    await dialog.screenshot({ path: testInfo.outputPath(`settings-${width}.png`) });
    await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveTitle('Enpiricos — Software e Integrações');
    expect(mock.tables.site_content[0]).toEqual({ ...before, page_title: 'Enpiricos — Software e Integrações', projects_layout: 'grid' });
    expect(mock.tables.projects).toEqual(projectsBefore);
    await page.reload();
    const reopened = await editSettings(page);
    await expect(reopened.getByRole('textbox', { name: 'Título da página (aba do navegador)', exact: true })).toHaveValue('Enpiricos — Software e Integrações');
    await expect(reopened.getByRole('combobox', { name: 'Disposição dos projetos', exact: true })).toHaveValue('grid');
    await publicReady(page);
    await expect(page).toHaveTitle('Enpiricos — Software e Integrações');
    await expect(page.locator('.project-list')).toHaveAttribute('data-layout', 'grid');
    await expect(page.locator('h1')).toHaveText(/Conteúdo carregado\s*do mock\s*E2E/);
    await expect(page.locator('.hero-lede')).toHaveText(String(before.hero_lede));
    await expect(page.locator('#projetos .project-card')).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.goto('/admin');
    const reset = await editSettings(page);
    await reset.getByRole('textbox', { name: 'Título da página (aba do navegador)', exact: true }).fill('  ');
    await reset.getByRole('combobox', { name: 'Disposição dos projetos', exact: true }).selectOption('list');
    await reset.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(reset).toHaveCount(0);
    await expect(page).toHaveTitle(DEFAULT_PAGE_TITLE);
    await publicReady(page);
    await expect(page.locator('.project-list')).toHaveAttribute('data-layout', 'list');
  });
}

test('falha ao salvar preserva título/disposição antigos e draft, repetir confirma', async ({ page, mock }) => {
  await login(page);
  const dialog = await editSettings(page);
  const title = dialog.getByRole('textbox', { name: 'Título da página (aba do navegador)', exact: true });
  await title.fill('Novo título');
  await dialog.getByRole('combobox', { name: 'Disposição dos projetos', exact: true }).selectOption('grid');
  mock.failNext('site_content', 'POST', 'Falha simulada de gravação.');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Falha simulada de gravação.');
  await expect(title).toHaveValue('Novo título');
  await expect(page).toHaveTitle(DEFAULT_PAGE_TITLE);
  expect(mock.tables.site_content[0].projects_layout).toBe('list');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveTitle('Novo título');
});

test('título literal não executa HTML nem altera o título principal', async ({ page, mock }) => {
  const literal = '<img src=x onerror=alert(1)> & Integrações';
  mock.tables.site_content[0].page_title = literal;
  await publicReady(page);
  await expect(page).toHaveTitle(literal);
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  await expect(page.locator('h1')).toHaveText(/Conteúdo carregado\s*do mock\s*E2E/);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Bem-vindo de volta.' })).toBeVisible();
  await expect(page).toHaveTitle(literal);
});

test('banco sem colunas novas mantém site e textos antigos, bloqueando novos ajustes com explicação', async ({ page, mock }) => {
  delete mock.tables.site_content[0].page_title;
  delete mock.tables.site_content[0].projects_layout;
  // Simulate PostgREST's response to requesting not-yet-migrated columns.
  await page.route('**/rest/v1/site_content?**', async route => {
    const select = new URL(route.request().url()).searchParams.get('select') ?? '';
    if (select.includes('projects_layout')) await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: '42703', message: 'column site_content.projects_layout does not exist' }) });
    else await route.fallback();
  });
  await publicReady(page);
  await expect(page).toHaveTitle(DEFAULT_PAGE_TITLE);
  await expect(page.locator('.project-list')).toHaveAttribute('data-layout', 'list');
  await expect(page.locator('.project-card')).toHaveCount(1);
  await login(page);
  const dialog = await editSettings(page);
  await expect(dialog.getByRole('note')).toContainText('precisam de uma atualização do banco');
  const title = dialog.getByRole('textbox', { name: 'Título da página (aba do navegador)', exact: true });
  await title.fill('Minha empresa');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('20261128000100_site_presentation.sql');
  await expect(title).toHaveValue('Minha empresa');
  expect(mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'POST')).toHaveLength(0);
  await title.fill(DEFAULT_PAGE_TITLE);
  await dialog.getByRole('textbox', { name: 'Título principal', exact: true }).fill('Título principal atualizado');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const payload = mock.calls.find(call => call.path === '/rest/v1/site_content' && call.method === 'POST')!.body as Record<string, unknown>;
  expect(payload).not.toHaveProperty('page_title');
  expect(payload).not.toHaveProperty('projects_layout');
  expect(payload.hero_title).toBe('Título principal atualizado');
});

test('valores vazios/nulos/desconhecidos usam os padrões seguros', () => {
  for (const value of [null, undefined, {}, { page_title: null, projects_layout: null }, { page_title: '  ', projects_layout: 'invalid' }]) {
    expect(resolvePresentation(value)).toEqual({ page_title: DEFAULT_PAGE_TITLE, projects_layout: 'list' });
  }
});
