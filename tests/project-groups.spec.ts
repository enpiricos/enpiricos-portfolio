import { test, expect, login, publicReady } from './fixtures/supabase';
import { reorderProjectGroup, resolveProjectGroup } from '../src/lib/projectGroups';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

test('grupo normaliza legado e reordena um conjunto sem mover ou perder o outro', () => {
  const a = { id: 'a', project_group: 'academic' };
  const p = { id: 'p' };
  const b = { id: 'b', project_group: 'academic' };
  const q = { id: 'q', project_group: 'professional' };
  expect(resolveProjectGroup(undefined)).toBe('professional');
  expect(resolveProjectGroup('future')).toBe('professional');
  expect(reorderProjectGroup([a,p,b,q], 'academic', [b,a])).toEqual([b,p,a,q]);
  expect(() => reorderProjectGroup([a,p,b,q], 'academic', [b,p])).toThrow();
  expect(() => reorderProjectGroup([a,p,b,q], 'academic', [b,b])).toThrow();
  expect(() => reorderProjectGroup([a,p,b,q], 'academic', [b])).toThrow();
});

for (const width of [375,1440]) for (const layout of ['list','grid']) {
  test(`dois grupos em ${layout} a ${width}px preservam tipos, links, ordem e tecnologias`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    const template = mock.tables.projects[0];
    const ids = ['00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000102','00000000-0000-4000-8000-000000000103'];
    mock.tables.projects = [
      { ...template, title: 'Produto próprio', project_group: undefined },
      { ...template, id: ids[0], title: 'TCC renal', project_group: 'academic', eyebrow: 'Dados e IA', href: '', stack: '["Python","NumPy"]' },
      { ...template, id: ids[1], title: 'Integração comercial', project_group: 'professional', eyebrow: 'Integração' },
      { ...template, id: ids[2], title: 'Pesquisa oculta', project_group: 'academic', is_published: false },
    ];
    mock.tables.site_content[0].projects_layout = layout;
    mock.tables.site_content[0].projects_order = [ids[0],ids[1],template.id];
    const original = structuredClone(mock.tables.projects);
    await publicReady(page);
    const professional = page.getByRole('region', { name: 'Produtos e soluções', exact: true });
    const academic = page.getByRole('region', { name: 'Pesquisa e projetos acadêmicos', exact: true });
    await expect(professional.locator('.project-card h3')).toHaveText(['Integração comercial','Produto próprio']);
    await expect(academic.locator('.project-card h3')).toHaveText(['TCC renal']);
    await expect(professional.locator('.project-group-heading > span')).toHaveText('2 projetos');
    await expect(academic.locator('.project-group-heading > span')).toHaveText('1 projeto');
    await expect(page.locator('.project-top > span:first-child')).toHaveText(['01','02','03']);
    await expect(academic.locator('.project-top > span:last-child')).toHaveText('Dados e IA');
    await expect(academic.locator('article.project-card')).toHaveCount(1);
    await expect(professional.locator('a.project-card')).toHaveCount(2);
    await expect(academic.getByRole('img', { name: 'Python', exact: true })).toBeVisible();
    await expect(academic.getByRole('img', { name: 'NumPy', exact: true })).toBeVisible();
    await expect(page.getByText('Pesquisa oculta', { exact: true })).toHaveCount(0);
    await expect(page.locator('.project-list')).toHaveCount(2);
    for (const list of await page.locator('.project-list').all()) await expect(list).toHaveAttribute('data-layout', layout);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
    await academic.screenshot({ path: testInfo.outputPath(`academic-${layout}-${width}.png`) });
    expect(mock.tables.projects).toEqual(original);
    expect(mock.calls.filter(call => call.path === '/rest/v1/projects' && call.method !== 'GET')).toEqual([]);
  });
}

test('editar grupo persiste após reload e no público sem alterar categoria ou visibilidade', async ({ page, mock }) => {
  const original = { ...mock.tables.projects[0] };
  await login(page);
  await page.getByRole('button', { name: 'Editar Projeto E2E', exact: true }).click();
  const d = page.getByRole('dialog');
  await expect(d.getByRole('combobox', { name: 'Grupo do projeto', exact: true })).toHaveValue('professional');
  await d.getByRole('combobox', { name: 'Grupo do projeto', exact: true }).selectOption('academic');
  await d.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(d).toHaveCount(0);
  expect(mock.tables.projects[0]).toMatchObject({ ...original, project_group: 'academic' });
  await page.reload();
  await page.getByRole('button', { name: 'Editar Projeto E2E', exact: true }).click();
  await expect(d.getByRole('combobox', { name: 'Grupo do projeto', exact: true })).toHaveValue('academic');
  await d.getByRole('button', { name: 'Fechar modal', exact: true }).click();
  await publicReady(page);
  await expect(page.getByRole('region', { name: 'Pesquisa e projetos acadêmicos', exact: true }).getByRole('heading', { name: original.title as string, exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Produtos e soluções', exact: true })).toHaveCount(0);
});

test('cadastro novo começa em produtos e permite escolher acadêmico', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click();
  const d = page.getByRole('dialog');
  await expect(d.getByRole('combobox', { name: 'Grupo do projeto', exact: true })).toHaveValue('professional');
  await d.getByRole('combobox', { name: 'Grupo do projeto', exact: true }).selectOption('academic');
  await d.getByRole('textbox', { name: 'Título', exact: true }).fill('Pesquisa nova');
  await d.getByRole('textbox', { name: 'Descrição', exact: true }).fill('Trabalho acadêmico.');
  await d.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(d).toHaveCount(0);
  expect(mock.tables.projects.find(p => p.title === 'Pesquisa nova')).toMatchObject({ project_group: 'academic', is_published: true });
});

test('coluna ainda ausente durante publicação mantém coleção anterior disponível', async ({ page }) => {
  await page.route('**/rest/v1/projects*', async route => {
    const request = route.request();
    if (request.method() === 'GET' && new URL(request.url()).searchParams.get('select')?.includes('project_group')) {
      await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: '42703', message: 'column projects.project_group does not exist' }) });
    } else await route.fallback();
  });
  await publicReady(page);
  await expect(page.getByRole('region', { name: 'Produtos e soluções', exact: true }).getByRole('heading', { name: 'Projeto E2E', exact: true })).toBeVisible();
});
