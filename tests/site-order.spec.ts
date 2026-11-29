import { test, expect, login, publicReady } from './fixtures/supabase';
import { defaultSectionOrder, moveItem, orderProjects, resolveSiteOrder } from '../src/lib/siteOrder';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

test('ordem normaliza seções/IDs sem duplicar, mutar ou perder elementos novos', () => {
  expect(resolveSiteOrder({ sections_order: ['contato', 'sobre', 'contato', '__proto__', 'inexistente'], projects_order: ['b', 'b', null, 'a'] })).toEqual({
    sections_order: ['contato', 'sobre', 'formacao', ...defaultSectionOrder.filter(id => !['contato', 'sobre', 'formacao'].includes(id))], projects_order: ['b', 'a'],
  });
  expect(resolveSiteOrder()).toEqual({ sections_order: defaultSectionOrder, projects_order: [] });
  const projects = Object.freeze([{ id: 'a' }, { id: 'b' }, { id: 'new' }]);
  expect(orderProjects(projects, ['deleted', 'b']).map(item => item.id)).toEqual(['b', 'a', 'new']);
  expect(projects.map(item => item.id)).toEqual(['a', 'b', 'new']);
  expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
});

for (const width of [375, 1440]) {
  test(`ordem de projetos salva em uma operação, inclui ocultos e sobrevive a reload em ${width}px`, async ({ page, mock }, testInfo) => {
    const original = mock.tables.projects[0];
    mock.tables.projects.push({ ...original, id: 'project-2', title: 'Segundo projeto' }, { ...original, id: 'project-hidden', title: 'Projeto oculto', is_published: false });
    const rowsBefore = structuredClone(mock.tables.projects);
    await page.setViewportSize({ width, height: 950 });
    await login(page);
    await expect(page.getByRole('button', { name: /^(Subir|Descer) projeto / })).toHaveCount(0);
    const first = page.getByRole('button', { name: 'Arrastar Projeto E2E', exact: true });
    await expect(first).toHaveAttribute('data-sortable-handle', 'project-1');
    await first.press('Space');
    await first.press('ArrowUp');
    await first.press('Enter');
    expect(mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'PATCH')).toEqual([]);
    const handle = page.getByRole('button', { name: 'Arrastar Segundo projeto', exact: true });
    await expect(handle).toHaveClass(/sortable-handle/);
    await expect(handle).toHaveAttribute('data-sortable-handle', 'project-2');
    await handle.press('Space');
    await handle.press('ArrowUp');
    await expect(handle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.project-admin-item strong')).toHaveText(['Segundo projeto', 'Projeto E2E', 'Projeto oculto']);
    expect(mock.tables.site_content[0].projects_order).toEqual([]);
    expect(mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'PATCH')).toEqual([]);
    await handle.press('Enter');
    await expect.poll(() => mock.tables.site_content[0].projects_order).toEqual(['project-2', 'project-1', 'project-hidden']);
    await expect(handle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.project-admin-item strong')).toHaveText(['Segundo projeto', 'Projeto E2E', 'Projeto oculto']);
    expect(mock.tables.site_content[0].projects_order).toEqual(['project-2', 'project-1', 'project-hidden']);
    expect(mock.tables.projects).toEqual(rowsBefore);
    expect(mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'PATCH')).toHaveLength(1);
    expect(mock.calls.filter(call => call.path === '/rest/v1/projects' && call.method !== 'GET')).toEqual([]);
    await page.reload();
    await expect(page.locator('.project-admin-item strong')).toHaveText(['Segundo projeto', 'Projeto E2E', 'Projeto oculto']);
    await page.screenshot({ path: testInfo.outputPath(`project-order-${width}.png`) });
    await publicReady(page);
    await expect(page.locator('.project-card h3')).toHaveText(['Segundo projeto', 'Projeto E2E']);
    await expect(page.locator('.project-top > span:first-child')).toHaveText(['01', '02']);
    await page.reload();
    await expect(page.locator('.project-card h3')).toHaveText(['Segundo projeto', 'Projeto E2E']);
  });
}

test('arraste com mouse salva somente ao soltar e Escape cancela movimento pelo teclado', async ({ page, mock }) => {
  mock.tables.projects.push({ ...mock.tables.projects[0], id: 'project-2', title: 'Segundo projeto' });
  await login(page);
  const handle = page.getByRole('button', { name: 'Arrastar Projeto E2E', exact: true });
  await handle.press('Space');
  await handle.press('ArrowDown');
  await expect(page.locator('.project-admin-item strong')).toHaveText(['Segundo projeto', 'Projeto E2E']);
  await handle.press('Escape');
  await expect(page.locator('.project-admin-item strong')).toHaveText(['Projeto E2E', 'Segundo projeto']);
  const before = structuredClone(mock.tables.site_content[0]);
  const rowsBefore = structuredClone(mock.tables.projects);
  const target = page.getByRole('button', { name: 'Arrastar Segundo projeto', exact: true });
  await target.scrollIntoViewIfNeeded();
  const from = await handle.boundingBox();
  const to = await target.boundingBox();
  expect(from).not.toBeNull();
  expect(to).not.toBeNull();
  await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
  await page.mouse.down();
  await page.mouse.move(to!.x + to!.width / 2, to!.y + to!.height / 2, { steps: 8 });
  await expect(page.locator('.project-admin-item strong')).toHaveText(['Segundo projeto', 'Projeto E2E']);
  expect(mock.tables.site_content[0]).toEqual(before);
  expect(mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'PATCH')).toEqual([]);
  await page.mouse.up();
  await expect.poll(() => mock.tables.site_content[0].projects_order).toEqual(['project-2', 'project-1']);
  expect(mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'PATCH')).toHaveLength(1);
  expect(mock.tables.projects).toEqual(rowsBefore);
  await page.reload();
  await expect(page.locator('.project-admin-item strong')).toHaveText(['Segundo projeto', 'Projeto E2E']);
});

test('falha da ordem de projetos mantém lista e banco anteriores, repetir salva', async ({ page, mock }) => {
  mock.tables.projects.push({ ...mock.tables.projects[0], id: 'project-2', title: 'Segundo projeto' });
  await login(page);
  mock.failNext('site_content', 'PATCH', 'Falha ao salvar ordem.');
  const handle = page.getByRole('button', { name: 'Arrastar Segundo projeto', exact: true });
  await handle.press('Space');
  await handle.press('ArrowUp');
  await handle.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Falha ao salvar ordem.');
  await expect(page.locator('.project-admin-item strong')).toHaveText(['Projeto E2E', 'Segundo projeto']);
  expect(mock.tables.site_content[0].projects_order).toEqual([]);
  await handle.press('Space');
  await handle.press('ArrowUp');
  await handle.press('Enter');
  await expect.poll(() => mock.tables.site_content[0].projects_order).toEqual(['project-2', 'project-1']);
  await expect(page.locator('.project-admin-item strong')).toHaveText(['Segundo projeto', 'Projeto E2E']);
  await page.reload();
  await expect(page.locator('.project-admin-item strong')).toHaveText(['Segundo projeto', 'Projeto E2E']);
});

test('seções: rascunho, erro/repetição, reload e ordem real do DOM/navegação', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Seções do site', exact: true }).click();
  const before = structuredClone(mock.tables.site_content[0]);
  const handle = page.getByRole('button', { name: 'Arrastar Contato', exact: true });
  await expect(handle).toHaveAttribute('data-sortable-handle', 'contato');
  await expect(page.getByRole('button', { name: /^(Subir|Descer) seção / })).toHaveCount(0);
  await handle.press('Space');
  await handle.press('ArrowUp');
  await handle.press('ArrowUp');
  await handle.press('Enter');
  expect(mock.tables.site_content[0]).toEqual(before);
  const expected = [...defaultSectionOrder];
  const movedOnce = moveItem(expected, expected.indexOf('contato'), -1);
  const draft = moveItem(movedOnce, movedOnce.indexOf('contato'), -1);
  const sectionIds = () => page.getByRole('list', { name: 'Ordem das seções', exact: true })
    .getByRole('listitem').evaluateAll(items => items.map(item => item.getAttribute('data-sortable-id')));
  expect(await sectionIds()).toEqual(draft);
  expect(mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'PATCH')).toEqual([]);
  mock.failNext('site_content', 'PATCH', 'Falha nas seções.');
  await page.getByRole('button', { name: 'Salvar ordem das seções', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Falha nas seções.');
  expect(mock.tables.site_content[0]).toEqual(before);
  expect(await sectionIds()).toEqual(draft);
  await page.getByRole('button', { name: 'Salvar ordem das seções', exact: true }).click();
  await expect.poll(() => mock.tables.site_content[0].sections_order).toEqual(draft);
  await page.reload();
  await page.getByRole('button', { name: 'Seções do site', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Ordem das seções', exact: true }).getByRole('listitem').nth(draft.indexOf('contato'))).toContainText('Contato');
  await expect(page.getByRole('button', { name: 'Arrastar Formação', exact: true })).toBeEnabled();
  await publicReady(page);
  const visible = draft.filter(id => !['formacao', 'clientes', 'experiencias'].includes(id));
  expect(await page.locator('main > [id]').evaluateAll(elements => elements.map(element => element.id))).toEqual(visible);
  expect(await page.locator('.nav-links a').evaluateAll(elements => elements.map(element => element.getAttribute('href')))).toEqual(visible.filter(id => !['apresentacao', 'conhecimentos'].includes(id)).map(id => `#${id}`));
});

test('banco anterior mantém título/layout e informa ausência da ordenação', async ({ page, mock }) => {
  delete mock.tables.site_content[0].projects_order;
  delete mock.tables.site_content[0].sections_order;
  mock.tables.site_content[0].page_title = 'Título anterior preservado';
  mock.tables.site_content[0].projects_layout = 'grid';
  await page.route('**/rest/v1/site_content?**', async route => {
    if (new URL(route.request().url()).searchParams.get('select')?.includes('sections_order')) await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: '42703', message: 'column sections_order does not exist' }) });
    else await route.fallback();
  });
  await publicReady(page);
  await expect(page).toHaveTitle('Título anterior preservado');
  await expect(page.locator('.project-list')).toHaveAttribute('data-layout', 'grid');
  await login(page);
  await expect(page.getByRole('button', { name: 'Arrastar Projeto E2E', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Seções do site', exact: true }).click();
  await expect(page.getByRole('note')).toContainText('atualização do banco');
  await expect(page.getByRole('button', { name: 'Salvar ordem das seções', exact: true })).toBeDisabled();
  await expect(page.locator('.order-list .sortable-handle:enabled')).toHaveCount(0);
});

test('editar textos não sobrescreve ordens salvas', async ({ page, mock }) => {
  mock.tables.site_content[0].sections_order = ['contato', ...defaultSectionOrder.filter(id => id !== 'contato')];
  mock.tables.site_content[0].projects_order = ['project-1'];
  await login(page);
  await page.getByRole('button', { name: 'Textos do site', exact: true }).click();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: 'Título principal', exact: true }).fill('Novo texto principal');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const write = mock.calls.find(call => call.method === 'POST' && call.path === '/rest/v1/site_content')!.body;
  expect(write).not.toHaveProperty('projects_order');
  expect(write).not.toHaveProperty('sections_order');
  expect(mock.tables.site_content[0].projects_order).toEqual(['project-1']);
  expect(mock.tables.site_content[0].sections_order).toEqual(['contato', ...defaultSectionOrder.filter(id => id !== 'contato')]);
});

for (const width of [375, 1000]) {
  test(`seções com clientes e experiências seguem DOM/menu e cabem em ${width}px`, async ({ page, mock }, testInfo) => {
    mock.tables.site_content[0].sections_order = ['experiencias', 'clientes', 'contato', 'projetos', 'sobre', 'processo', 'conhecimentos', 'apresentacao'];
    mock.tables.clients = [{ id: 'client-1', name: 'Cliente fictício integrado', description: '', website: '', logo_url: '', is_published: true, sort_order: 0, created_at: '2026-01-01T00:00:00Z' }];
    mock.tables.experiences = [{ id: 'experience-1', company: 'Empresa fictícia integrada', role: 'Engenharia', description: 'Experiência cadastrada.', start_date: '2020-01-01', end_date: '2021-01-01', is_published: true }];
    await page.setViewportSize({ width, height: 1000 });
    await publicReady(page);
    await expect(page.locator('#clientes')).toBeVisible();
    await expect(page.locator('#experiencias')).toBeVisible();
    expect(await page.locator('main > [id]').evaluateAll(elements => elements.map(element => element.id))).toEqual(mock.tables.site_content[0].sections_order);
    expect(await page.locator('.nav-links a').evaluateAll(elements => elements.map(element => element.getAttribute('href')))).toEqual(['#experiencias', '#clientes', '#contato', '#projetos', '#sobre', '#processo']);
    await expect(page.getByRole('note', { name: 'Tempo total de experiência', exact: true })).toContainText('de experiência');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('#experiencias').screenshot({ path: testInfo.outputPath(`integrated-experience-${width}.png`) });
  });
}
