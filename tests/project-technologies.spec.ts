import { test, expect, login, publicReady, LOGO_SVG, SUPABASE_URL } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const width of [375, 1440]) {
  test(`Integração com múltiplos conhecimentos: salvar, reabrir, reload e público em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    const template = mock.tables.tools[0];
    mock.tables.tools.push(
      { ...template, id: 'supabase-hidden', name: 'Supabase', icon_name: 'Supabase', is_published: false },
      { ...template, id: 'ia', name: '', icon_name: 'IA · Inteligência artificial' },
      { ...template, id: 'zz-react-duplicate', name: 'react' },
    );
    await login(page);
    await page.getByRole('button', { name: 'Novo projeto', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('Integração');
    await dialog.getByLabel('Título', { exact: true }).fill('Integração Intelipost E2E');
    await dialog.getByRole('textbox', { name: 'Descrição', exact: true }).fill('Integração com seleção múltipla de conhecimentos.');
    await dialog.getByLabel('Link do projeto', { exact: true }).fill('https://example.test/integration');
    const group = dialog.getByRole('group', { name: 'Tecnologias', exact: true });
    await expect(group.getByRole('checkbox')).toHaveCount(3);
    await expect(group.getByRole('checkbox', { name: 'Vite', exact: true })).toHaveCount(0);
    for (const name of ['React', 'Supabase', 'IA · Inteligência artificial']) {
      await group.getByRole('checkbox', { name, exact: true }).check();
    }
    await expect(group).toContainText('3 selecionada(s)');
    await group.getByRole('searchbox').fill('inteligencia');
    await expect(group.getByRole('checkbox', { name: 'IA · Inteligência artificial', exact: true })).toBeChecked();
    await group.getByRole('searchbox').fill('');
    const checkbox = group.getByRole('checkbox', { name: 'React', exact: true });
    await expect(checkbox).toHaveCSS('width', '20px');
    await expect(checkbox).toHaveCSS('height', '20px');
    await expect(checkbox).toHaveCSS('appearance', 'auto');
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await group.screenshot({ path: testInfo.outputPath(`project-technologies-${width}.png`) });
    await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    const project = mock.tables.projects.find(row => row.title === 'Integração Intelipost E2E')!;
    expect(project.eyebrow).toBe('Integração');
    expect(JSON.parse(String(project.stack))).toEqual(['React', 'Supabase', 'IA · Inteligência artificial']);
    await page.reload();
    await page.getByRole('button', { name: 'Editar Integração Intelipost E2E', exact: true }).click();
    await expect(dialog.getByRole('combobox', { name: 'Categoria', exact: true })).toHaveValue('Integração');
    for (const name of ['React', 'Supabase', 'IA · Inteligência artificial']) {
      await expect(group.getByRole('checkbox', { name, exact: true })).toBeChecked();
    }
    await publicReady(page);
    const card = page.locator('.project-card').filter({ hasText: 'Integração Intelipost E2E' });
    await expect(card.locator('.project-stack')).toHaveText('');
    for (const name of ['React', 'Supabase', 'IA · Inteligência artificial']) await expect(card.locator('.project-stack').getByRole('img', { name, exact: true })).toBeVisible();
    await expect(card.locator('.project-stack')).not.toContainText('[');
    await expect(card.locator('.project-top')).toContainText('Integração');
  });
}

test('tecnologias legadas são preservadas sem alteração e podem ser removidas explicitamente', async ({ page, mock }) => {
  const original = 'React, Java legado; API externa · C++';
  mock.tables.projects[0].stack = original;
  await login(page);
  await page.getByRole('button', { name: 'Editar Projeto E2E', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const group = dialog.getByRole('group', { name: 'Tecnologias', exact: true });
  for (const name of ['React', 'Java legado', 'API externa', 'C++']) await expect(group.getByRole('checkbox', { name, exact: true })).toBeChecked();
  await dialog.getByRole('textbox', { name: 'Descrição', exact: true }).fill('Outro campo editado sem alterar a stack.');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(mock.tables.projects[0].stack).toBe(original);
  await page.reload();
  await page.getByRole('button', { name: 'Editar Projeto E2E', exact: true }).click();
  await group.getByRole('button', { name: 'Remover tecnologia Java legado', exact: true }).click();
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(JSON.parse(String(mock.tables.projects[0].stack))).toEqual(['React', 'API externa', 'C++']);
  await publicReady(page);
  await expect(page.locator('.project-stack')).toHaveText('');
  for (const name of ['React', 'API externa', 'C++']) await expect(page.locator('.project-stack').getByRole('img', { name, exact: false })).toBeVisible();
});

test('sem conhecimentos cadastrados informa como cadastrar e permite manter ou limpar stack antiga', async ({ page, mock }) => {
  mock.tables.tools = [];
  await login(page);
  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const group = dialog.getByRole('group', { name: 'Tecnologias', exact: true });
  await expect(group).toContainText('Nenhum conhecimento cadastrado.');
  await expect(group.getByRole('checkbox')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Editar Projeto E2E', exact: true }).click();
  await group.getByRole('checkbox', { name: 'React', exact: true }).uncheck();
  await expect(group).toContainText('0 selecionada(s)');
  await expect(group.getByRole('checkbox', { name: 'React', exact: true })).not.toBeChecked();
  await group.getByRole('checkbox', { name: 'React', exact: true }).check();
  await expect(group).toContainText('1 selecionada(s)');
  await group.getByRole('checkbox', { name: 'React', exact: true }).uncheck();
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(mock.tables.projects[0].stack).toBe('');
  await publicReady(page);
  await expect(page.locator('.project-stack')).toBeEmpty();
});

test('falha de gravação mantém a seleção múltipla e o projeto anterior', async ({ page, mock }) => {
  mock.tables.tools.push({ ...mock.tables.tools[0], id: 'postgres', name: 'Postgres', icon_name: 'PostgreSQL' });
  await login(page);
  await page.getByRole('button', { name: 'Editar Projeto E2E', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const group = dialog.getByRole('group', { name: 'Tecnologias', exact: true });
  await group.getByRole('checkbox', { name: 'Postgres', exact: true }).check();
  mock.failNext('projects');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Falha simulada ao salvar.');
  await expect(group.getByRole('checkbox', { name: 'Postgres', exact: true })).toBeChecked();
  expect(mock.tables.projects[0].stack).toBe('React');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(JSON.parse(String(mock.tables.projects[0].stack))).toEqual(['React', 'Postgres']);
});

test('busca sem resultados e conhecimento sem nome com imagem continuam selecionáveis', async ({ page, mock, context }) => {
  const url = `${SUPABASE_URL}/storage/v1/object/public/profile-assets/custom.svg`;
  await context.route(url, route => route.fulfill({ contentType: 'image/svg+xml', body: LOGO_SVG }));
  mock.tables.tools.push({ ...mock.tables.tools[0], id: 'custom-abc123', name: '', icon_name: '', icon: '', icon_url: url });
  await login(page);
  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click();
  const group = page.getByRole('group', { name: 'Tecnologias', exact: true });
  await group.getByRole('searchbox').fill('nao existe');
  await expect(group).toContainText('Nenhum conhecimento encontrado nesta busca.');
  await group.getByRole('searchbox').fill('');
  await group.getByRole('checkbox', { name: 'Ícone personalizado (abc123)', exact: true }).check();
  const image = group.locator('.project-technology-option img');
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(group.getByRole('button', { name: 'Remover tecnologia Ícone personalizado (abc123)', exact: true })).toBeVisible();
});

test('formato preserva nomes com separadores e diferencia C++ de C#', async ({ page }) => {
  await publicReady(page);
  const result = await page.evaluate(async () => {
    const path = '/src/lib/projectTechnologies.ts';
    const { parseProjectStack, serializeProjectStack, formatProjectStack } = await import(path);
    const names = ['IA · Inteligência artificial', 'Framework, versão 2', 'C++', 'C#', 'React', 'react'];
    const encoded = serializeProjectStack(names);
    return { parsed: parseProjectStack(encoded), formatted: formatProjectStack(encoded), legacy: formatProjectStack('Java, React; API'), empty: serializeProjectStack([]) };
  });
  expect(result.parsed).toEqual(['IA · Inteligência artificial', 'Framework, versão 2', 'C++', 'C#', 'React']);
  expect(result.formatted).toBe('IA · Inteligência artificial · Framework, versão 2 · C++ · C# · React');
  expect(result.legacy).toBe('Java, React; API');
  expect(result.empty).toBe('');
});
