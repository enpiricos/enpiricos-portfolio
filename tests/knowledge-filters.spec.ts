import { test, expect, login, publicReady } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const width of [375, 1440]) {
  test(`busca e tipos combinados preservam registros e incluem ocultos em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    const template = mock.tables.tools[0];
    mock.tables.tools.push(
      { ...template, id: 'node', name: 'Node.js', icon_name: 'Node.js', category: 'Backend', is_published: false },
      { ...template, id: 'vite', name: '', icon_name: 'Vite', category: 'Ferramenta' },
      { ...template, id: 'data', name: 'Análise de dados', icon_name: 'Engenharia de dados', category: 'Habilidade' },
      { ...template, id: 'postgres', name: 'PostgreSQL', icon_name: 'PostgreSQL', category: 'Banco de Dados' },
      { ...template, id: 'mysql', name: 'MySQL', icon_name: 'MySQL', category: 'Banco de dados' },
      { ...template, id: 'untyped', name: 'Sem tipo', icon_name: 'Code2', category: '' },
    );
    const original = structuredClone(mock.tables.tools);
    await login(page);
    await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
    const filters = page.locator('.knowledge-list-filters');
    const search = filters.getByRole('searchbox', { name: 'Buscar conhecimentos', exact: true });
    const type = filters.getByRole('combobox', { name: 'Tipo de conhecimento', exact: true });
    const rows = page.locator('.project-admin-item');
    await expect(rows).toHaveCount(7);
    await expect(page.locator('.knowledge-list-count')).toHaveText('7 de 7 conhecimento(s)');
    await search.fill('nodejs');
    await expect(rows).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Editar Node.js', exact: true })).toBeVisible();
    await expect(rows).toContainText('Oculto do site');
    await search.fill('analise');
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText('Análise de dados');
    await search.fill('VITE');
    await expect(page.getByRole('button', { name: 'Editar Vite', exact: true })).toBeVisible();
    await search.fill('');
    await expect(type.getByRole('option', { name: /banco de dados/i })).toHaveCount(1);
    await type.selectOption('type:banco de dados');
    await expect(rows).toHaveCount(2);
    await search.fill('mysql');
    await expect(rows).toHaveCount(1);
    await type.selectOption({ label: 'Frontend' });
    await expect(rows).toHaveCount(0);
    await expect(page.getByText('Nenhum conhecimento encontrado. Ajuste a busca ou o tipo selecionado.')).toBeVisible();
    await expect(page.locator('.knowledge-list-count')).toHaveText('0 de 7 conhecimento(s)');
    await filters.getByRole('button', { name: 'Limpar filtros', exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(type).toHaveValue('');
    await expect(rows).toHaveCount(7);
    await type.selectOption({ label: 'Sem categoria' });
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText('Sem tipo');
    await filters.screenshot({ path: testInfo.outputPath(`knowledge-filters-${width}.png`) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(mock.tables.tools).toEqual(original);
    expect(mock.calls.filter(call => call.path === '/rest/v1/tools' && call.method !== 'GET')).toEqual([]);
  });

  test(`carrossel só tem ícones com nomes no hover e no leitor de tela em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const template = mock.tables.tools[0];
    const longName = 'Conhecimento com nome muito longo '.repeat(20).trim();
    mock.tables.tools = [
      { ...template, name: longName },
      { ...template, id: 'vite', name: '', icon_name: 'Vite' },
      { ...template, id: 'hidden', name: 'Privado', is_published: false },
    ];
    await publicReady(page);
    const region = page.getByRole('region', { name: 'Conhecimentos', exact: true });
    await expect(region.locator('.tool-name')).toHaveCount(0);
    await expect(region).toHaveText('');
    await expect(region.getByRole('listitem')).toHaveCount(2);
    const named = region.getByRole('listitem', { name: longName, exact: true });
    await expect(named).toHaveAttribute('title', longName);
    await named.hover();
    await expect(named.locator('svg path')).toBeVisible();
    await expect(region.getByRole('listitem', { name: 'Vite', exact: true })).toHaveAttribute('title', 'Vite');
    await expect(region.locator('[aria-label="Privado"]')).toHaveCount(0);
    expect(await named.evaluate(e => e.getBoundingClientRect().width)).toBeLessThanOrEqual(40);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await region.screenshot({ path: testInfo.outputPath(`knowledge-icons-only-${width}.png`) });
  });
}

test('filtro permite editar e alternar visibilidade e se ajusta ao desaparecer um tipo', async ({ page, mock }) => {
  mock.tables.tools[0].category = 'Backend';
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  const filters = page.locator('.knowledge-list-filters');
  await filters.getByRole('searchbox').fill('react');
  await filters.getByRole('combobox').selectOption({ label: 'Backend' });
  await page.getByRole('button', { name: 'Ocultar React', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Exibir React', exact: true })).toBeVisible();
  expect(mock.tables.tools[0].is_published).toBe(false);
  await page.getByRole('button', { name: 'Editar React', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('Frontend');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(filters.getByRole('combobox')).toHaveValue('');
  await expect(filters.getByRole('searchbox')).toHaveValue('react');
  await expect(page.getByRole('button', { name: 'Editar React', exact: true })).toBeVisible();
  expect(mock.tables.tools[0]).toMatchObject({ name: 'React', category: 'Frontend', is_published: false });
});

test('lista vazia mantém cadastro acessível sem confundir ausência de dados com filtro', async ({ page, mock }) => {
  mock.tables.tools = [];
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await expect(page.locator('.knowledge-list-count')).toHaveText('0 de 0 conhecimento(s)');
  await expect(page.getByRole('button', { name: 'Novo conhecimento', exact: true })).toBeVisible();
  await expect(page.getByText('Nenhum item cadastrado. Use o botão + para adicionar.')).toBeVisible();
  await expect(page.getByText('Nenhum conhecimento encontrado. Ajuste a busca ou o tipo selecionado.')).toHaveCount(0);
});

test('faixa pausa no hover para permitir ler o nome e retoma ao sair', async ({ page }) => {
  await publicReady(page);
  const region = page.getByRole('region', { name: 'Conhecimentos', exact: true });
  const track = region.locator('.tools-track');
  await region.hover();
  await expect(track).toHaveCSS('animation-play-state', 'paused');
  await page.mouse.move(0, 0);
  await expect(track).toHaveCSS('animation-play-state', 'running');
});
