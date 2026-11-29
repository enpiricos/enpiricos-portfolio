import { test, expect, login, type SupabaseMock } from './fixtures/supabase';
import type { Locator, Page, Route } from '@playwright/test';
import { defaultSectionOrder } from '../src/lib/siteOrder';

test.use({ trace: 'off' });

const toolbar = (page: Page) => page.getByRole('complementary', { name: 'Organizar o site', exact: true });
const saveButton = (page: Page) => toolbar(page).getByRole('button', { name: 'Salvar ordem', exact: true });
const handle = (page: Page, id: string) => page.locator(`[data-sortable-handle="${id}"]`);
const projectTitles = (page: Page) => page.locator('.project-card h3');
const writes = (mock: SupabaseMock) => mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'PATCH');
const ownOrderQuery = (route: Route) => new URL(route.request().url()).searchParams.get('select') === 'id,sections_order,projects_order';
const json = (route: Route, value: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(value) });

function seedProjects(mock: SupabaseMock) {
  const first = mock.tables.projects[0];
  mock.tables.projects = [
    { ...first, created_at: '2026-01-01T00:00:00Z' },
    { ...first, id: 'hidden-a', title: 'Oculto fictício A', is_published: false, created_at: '2026-01-02T00:00:00Z' },
    { ...first, id: 'project-2', title: 'Segundo projeto fictício', created_at: '2026-01-03T00:00:00Z' },
    { ...first, id: 'hidden-b', title: 'Oculto fictício B', is_published: false, created_at: '2026-01-04T00:00:00Z' },
    { ...first, id: 'project-3', title: 'Terceiro projeto fictício', created_at: '2026-01-05T00:00:00Z' },
  ];
  mock.tables.site_content[0].projects_order = ['project-1', 'hidden-a', 'project-2', 'hidden-b', 'project-3'];
}

async function openEditor(page: Page) {
  await page.goto('/?edit=layout');
  await expect(toolbar(page)).toBeVisible();
  await expect(handle(page, 'contato')).toBeEnabled();
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
}

async function moveUp(item: Locator, count = 1) {
  await item.scrollIntoViewIfNeeded();
  await item.focus();
  await item.press('Space');
  for (let index = 0; index < count; index++) await item.press('ArrowUp');
  await item.press('Space');
}

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

test('query forjada por visitante não expõe toolbar, alças ou escrita', async ({ page, mock }) => {
  await page.goto('/?edit=layout');
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
  await expect(toolbar(page)).toHaveCount(0);
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  expect(mock.calls.filter(call => call.path === '/rest/v1/admin_users')).toEqual([]);
  expect(mock.calls.filter(call => call.path === '/rest/v1/projects' && new URLSearchParams(call.query).get('select') === 'id')).toEqual([]);
  expect(writes(mock)).toEqual([]);
});

test('sessão de usuário comum não autoriza modo visual', async ({ page, mock }) => {
  await login(page);
  mock.tables.admin_users = [];
  const start = mock.calls.length;
  await page.goto('/?edit=layout');
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
  await expect.poll(() => mock.calls.slice(start).some(call => call.path === '/rest/v1/admin_users')).toBe(true);
  await expect(toolbar(page)).toHaveCount(0);
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  expect(writes(mock)).toEqual([]);
  expect(mock.calls.slice(start).some(call => call.path === '/auth/v1/user' && call.method === 'GET')).toBe(true);
});

test('sessão persistida só libera alças depois de getUser e papel admin confirmados', async ({ page, mock }) => {
  await login(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let checked = false;
  await page.route('**/auth/v1/user', async route => {
    if (route.request().method() === 'GET') { checked = true; await gate; }
    await route.fallback();
  });
  await page.goto('/?edit=layout');
  await expect.poll(() => checked).toBe(true);
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  await expect(toolbar(page)).toHaveCount(0);
  release();
  await expect(handle(page, 'contato')).toBeEnabled();
  const adminCall = mock.calls.filter(call => call.path === '/rest/v1/admin_users').at(-1)!;
  expect(new URLSearchParams(adminCall.query).get('user_id')).toBe('eq.00000000-0000-4000-8000-000000000001');
});

test('getUser rejeitado e falha de autorização não habilitam edição', async ({ page, mock }) => {
  await login(page);
  mock.failNextAuth('user', 'GET', 'Auth indisponível', 500);
  await page.goto('/?edit=layout');
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
  await expect(toolbar(page)).toHaveCount(0);
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  mock.failNext('admin_users', 'GET', 'Papel não confirmado');
  await page.reload();
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
  await expect(toolbar(page)).toHaveCount(0);
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  expect(writes(mock)).toEqual([]);
});

test('admin sem query não recebe editor nem alças', async ({ page, mock }) => {
  await login(page);
  await page.goto('/');
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
  await expect(toolbar(page)).toHaveCount(0);
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  expect(writes(mock)).toEqual([]);
});

test('leitura autenticada é authoritative sobre os defaults públicos e consulta só IDs de todos projetos', async ({ page, mock }) => {
  seedProjects(mock);
  await login(page);
  mock.tables.site_content[0].sections_order = ['contato', ...defaultSectionOrder.filter(id => id !== 'contato')];
  mock.tables.site_content[0].projects_order = ['project-3', 'hidden-a', 'project-2', 'hidden-b', 'project-1'];
  await page.route('**/rest/v1/site_content?**', async route => {
    const select = new URL(route.request().url()).searchParams.get('select');
    if (select?.startsWith('show_projects,page_title,projects_layout')) {
      return json(route, { ...mock.tables.site_content[0], sections_order: defaultSectionOrder, projects_order: [] });
    }
    await route.fallback();
  });
  const start = mock.calls.length;
  await openEditor(page);
  await expect(projectTitles(page)).toHaveText(['Terceiro projeto fictício', 'Segundo projeto fictício', 'Projeto E2E']);
  const sectionIds = await page.locator('main [data-sortable-id]').evaluateAll(elements => elements.map(element => element.getAttribute('data-sortable-id')));
  expect(sectionIds[0]).toBe('contato');
  const allProjects = mock.calls.slice(start).find(call => call.path === '/rest/v1/projects' && new URLSearchParams(call.query).get('select') === 'id')!;
  expect(allProjects).toBeTruthy();
  const query = new URLSearchParams(allProjects.query);
  expect(query.has('is_published')).toBe(false);
  expect(query.get('order')).toBe('created_at.asc,id.asc');
  expect(allProjects.authorization).toMatch(/^Bearer /);
  await expect(saveButton(page)).toBeDisabled();
});

for (const source of ['ordens', 'projetos', 'colunas ausentes'] as const) {
  test(`falha de load (${source}) bloqueia alças/escrita e permite tentar novamente`, async ({ page, mock }) => {
    await login(page);
    const pattern = source === 'projetos' ? '**/rest/v1/projects?**' : '**/rest/v1/site_content?**';
    const fail = async (route: Route) => {
      const own = source === 'projetos' ? new URL(route.request().url()).searchParams.get('select') === 'id' : ownOrderQuery(route);
      if (!own) return route.fallback();
      if (source === 'colunas ausentes') return json(route, { id: 'main' });
      return json(route, { code: 'E2E_LOAD', message: 'Falha fictícia ao carregar editor' }, 500);
    };
    await page.route(pattern, fail);
    await page.goto('/?edit=layout');
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(toolbar(page)).toContainText('Edição bloqueada');
    await expect(saveButton(page)).toBeDisabled();
    await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
    expect(writes(mock)).toEqual([]);
    await page.unroute(pattern, fail);
    await toolbar(page).getByRole('button', { name: 'Recarregar edição' }).click();
    await expect(handle(page, 'contato')).toBeEnabled();
  });
}

for (const width of [375, 1440]) {
  test(`rascunho de seções e projetos salva somente arrays, preserva ocultos e continua editando em ${width}px`, async ({ page, mock }, testInfo) => {
    seedProjects(mock);
    await page.setViewportSize({ width, height: 950 });
    await login(page);
    const beforeContent = structuredClone(mock.tables.site_content[0]);
    const beforeProjects = structuredClone(mock.tables.projects);
    await openEditor(page);
    await expect(page.getByRole('list', { name: 'Ordem visual das seções', exact: true }).locator(':scope > li')).toHaveCount(9);
    await expect(handle(page, 'formacao')).toBeEnabled();
    const navigations: string[] = [];
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations.push(frame.url()); });
    await moveUp(handle(page, 'project-2'));
    await moveUp(handle(page, 'contato'));
    await expect(projectTitles(page)).toHaveText(['Segundo projeto fictício', 'Projeto E2E', 'Terceiro projeto fictício']);
    expect(mock.tables.site_content[0]).toEqual(beforeContent);
    await expect(saveButton(page)).toBeEnabled();
    const sections = [...defaultSectionOrder];
    const contactIndex = sections.indexOf('contato');
    [sections[contactIndex - 1], sections[contactIndex]] = [sections[contactIndex], sections[contactIndex - 1]];
    await saveButton(page).click();
    await expect(saveButton(page)).toBeDisabled();
    await expect(toolbar(page)).toContainText('Ordem salva');
    expect(writes(mock)).toHaveLength(1);
    expect(writes(mock)[0].body).toEqual({ sections_order: sections, projects_order: ['project-2', 'hidden-a', 'project-1', 'hidden-b', 'project-3'] });
    const filters = new URLSearchParams(writes(mock)[0].query);
    expect(beforeContent.sections_order).toHaveLength(8); // Raw rollout seed; the editor normalizes nine IDs without an automatic write.
    expect(filters.get('sections_order')).toBe(`eq.{${(beforeContent.sections_order as string[]).map(id => JSON.stringify(id)).join(',')}}`);
    expect(filters.get('projects_order')).toBe('eq.{"project-1","hidden-a","project-2","hidden-b","project-3"}');
    expect(mock.tables.projects).toEqual(beforeProjects);
    const contentWithoutOrders = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).filter(([key]) => !['sections_order', 'projects_order'].includes(key)));
    expect(contentWithoutOrders(mock.tables.site_content[0])).toEqual(contentWithoutOrders(beforeContent));
    expect(mock.calls.filter(call => call.path === '/rest/v1/projects' && call.method !== 'GET')).toEqual([]);
    expect(navigations).toEqual([]);
    await expect(handle(page, 'project-2')).toBeEnabled();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const bar = await toolbar(page).boundingBox();
    expect(bar!.x).toBeGreaterThanOrEqual(0);
    expect(bar!.y + bar!.height).toBeLessThanOrEqual(950);
    await page.screenshot({ path: testInfo.outputPath(`layout-editor-${width}.png`) });
    await moveUp(handle(page, 'project-1'));
    await toolbar(page).getByRole('button', { name: 'Descartar', exact: true }).click();
    await expect(projectTitles(page)).toHaveText(['Segundo projeto fictício', 'Projeto E2E', 'Terceiro projeto fictício']);
    await expect(saveButton(page)).toBeDisabled();
    await page.reload();
    await expect(projectTitles(page)).toHaveText(['Segundo projeto fictício', 'Projeto E2E', 'Terceiro projeto fictício']);
    await expect(handle(page, 'contato')).toBeEnabled();
    await toolbar(page).getByRole('button', { name: 'Voltar ao site', exact: true }).click();
    await expect(page).toHaveURL('/');
    await expect(projectTitles(page)).toHaveText(['Segundo projeto fictício', 'Projeto E2E', 'Terceiro projeto fictício']);
    await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  });
}

test('falha no save mantém rascunho, toast some em 4,5s e repetir confirma', async ({ page, mock }) => {
  seedProjects(mock);
  await login(page);
  await openEditor(page);
  await moveUp(handle(page, 'project-2'));
  mock.failNext('site_content', 'PATCH', 'Falha fictícia na ordem');
  await page.clock.install();
  await saveButton(page).click();
  await expect(page.getByRole('alert')).toHaveText(/Falha fictícia na ordem/);
  await expect(projectTitles(page)).toHaveText(['Segundo projeto fictício', 'Projeto E2E', 'Terceiro projeto fictício']);
  await expect(saveButton(page)).toBeEnabled();
  expect(mock.tables.site_content[0].projects_order).toEqual(['project-1', 'hidden-a', 'project-2', 'hidden-b', 'project-3']);
  await page.clock.fastForward(4400);
  await expect(page.getByRole('alert')).toBeVisible();
  await page.clock.fastForward(101);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await saveButton(page).click();
  await expect(page.locator('.visual-layout-toast')).toHaveText(/Ordem salva\./);
  await expect(saveButton(page)).toBeDisabled();
  expect(writes(mock)).toHaveLength(2);
});

test('arrastar com ponteiro move o próprio cartão no site, sem painel de setas ou escrita antecipada', async ({ page, mock }) => {
  seedProjects(mock);
  await page.setViewportSize({ width: 1440, height: 1200 });
  await login(page);
  await openEditor(page);
  await page.locator('#projetos').scrollIntoViewIfNeeded();
  const source = handle(page, 'project-2');
  const target = handle(page, 'project-1');
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  expect(from).toBeTruthy();
  expect(to).toBeTruthy();
  await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
  await page.mouse.down();
  await page.mouse.move(to!.x + to!.width / 2, to!.y + to!.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(projectTitles(page)).toHaveText(['Segundo projeto fictício', 'Projeto E2E', 'Terceiro projeto fictício']);
  await expect(saveButton(page)).toBeEnabled();
  await expect(page.getByRole('button', { name: /^Subir projeto|^Descer projeto/ })).toHaveCount(0);
  expect(writes(mock)).toEqual([]);
  await toolbar(page).getByRole('button', { name: 'Descartar', exact: true }).click();
  await expect(projectTitles(page)).toHaveText(['Projeto E2E', 'Segundo projeto fictício', 'Terceiro projeto fictício']);
});

test('Escape cancela movimento antes do drop sem criar rascunho', async ({ page, mock }) => {
  seedProjects(mock);
  await login(page);
  await openEditor(page);
  const item = handle(page, 'project-2');
  await item.scrollIntoViewIfNeeded();
  await item.focus();
  await item.press('Space');
  await item.press('ArrowUp');
  await item.press('Escape');
  await expect(projectTitles(page)).toHaveText(['Projeto E2E', 'Segundo projeto fictício', 'Terceiro projeto fictício']);
  await expect(saveButton(page)).toBeDisabled();
  expect(writes(mock)).toEqual([]);
});

test('pending bloqueia alças, save duplicado, descarte e saída até confirmar uma linha', async ({ page, mock }) => {
  seedProjects(mock);
  await login(page);
  await openEditor(page);
  await moveUp(handle(page, 'project-2'));
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let writeCount = 0;
  await page.route('**/rest/v1/site_content?**', async route => {
    if (route.request().method() === 'PATCH') { writeCount++; await gate; }
    await route.fallback();
  });
  await saveButton(page).click();
  await expect.poll(() => writeCount).toBe(1);
  await expect(saveButton(page)).toBeDisabled();
  await expect(handle(page, 'contato')).toBeDisabled();
  await expect(handle(page, 'project-2')).toBeDisabled();
  await expect(toolbar(page).getByRole('button', { name: 'Descartar', exact: true })).toBeDisabled();
  await expect(toolbar(page).getByRole('button', { name: 'Voltar ao site', exact: true })).toBeDisabled();
  release();
  await expect(handle(page, 'project-2')).toBeEnabled();
  expect(writeCount).toBe(1);
  expect(writes(mock)).toHaveLength(1);
});

test('resposta sem linha confirmada não anuncia sucesso nem apaga rascunho', async ({ page }) => {
  await login(page);
  await openEditor(page);
  await moveUp(handle(page, 'contato'));
  await page.route('**/rest/v1/site_content?**', async route => {
    if (route.request().method() === 'PATCH') return json(route, null);
    await route.fallback();
  });
  await saveButton(page).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(saveButton(page)).toBeEnabled();
  await expect(toolbar(page)).toContainText('Alterações ainda não salvas');
});

test('preflight detecta outra aba sem sobrescrever arrays ou conteúdo e preserva rascunho', async ({ page, mock }) => {
  seedProjects(mock);
  await login(page);
  await openEditor(page);
  await moveUp(handle(page, 'project-2'));
  mock.tables.site_content[0].sections_order = ['contato', ...defaultSectionOrder.filter(id => id !== 'contato')];
  await saveButton(page).click();
  await expect(page.getByRole('alert')).toContainText('outra aba');
  await expect(projectTitles(page)).toHaveText(['Segundo projeto fictício', 'Projeto E2E', 'Terceiro projeto fictício']);
  await expect(saveButton(page)).toBeEnabled();
  expect(writes(mock)).toEqual([]);
});

test('duas abas: mudança após preflight faz PATCH condicional retornar zero linhas sem sobrescrever ordem', async ({ page, context, mock }) => {
  seedProjects(mock);
  await login(page);
  await openEditor(page);
  const other = await context.newPage();
  await openEditor(other);
  await moveUp(handle(page, 'project-2'));
  await moveUp(handle(other, 'contato'));
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let attempted = false;
  await page.route('**/rest/v1/site_content?**', async route => {
    if (route.request().method() === 'PATCH') { attempted = true; await gate; }
    await route.fallback();
  });
  await saveButton(page).click();
  await expect.poll(() => attempted).toBe(true);
  await saveButton(other).click();
  await expect(other.locator('.visual-layout-toast')).toHaveText(/Ordem salva\./);
  const savedByOther = structuredClone(mock.tables.site_content[0]);
  release();
  await expect(page.getByRole('alert')).toContainText('outra aba');
  await expect(saveButton(page)).toBeEnabled();
  await expect(toolbar(page)).toContainText('Alterações ainda não salvas');
  await expect(projectTitles(page)).toHaveText(['Segundo projeto fictício', 'Projeto E2E', 'Terceiro projeto fictício']);
  expect(mock.tables.site_content[0]).toEqual(savedByOther);
  expect(mock.tables.site_content[0].projects_order).toEqual(['project-1', 'hidden-a', 'project-2', 'hidden-b', 'project-3']);
  expect(writes(mock)).toHaveLength(2);
  await other.close();
});

test('alteração apenas de conteúdo em outra aba é preservada ao salvar ordem', async ({ page, mock }) => {
  await login(page);
  await openEditor(page);
  await moveUp(handle(page, 'contato'));
  mock.tables.site_content[0].hero_title = 'Texto fictício salvo por outra aba';
  mock.tables.site_content[0].show_projects = false;
  await saveButton(page).click();
  await expect(page.locator('.visual-layout-toast')).toHaveText(/Ordem salva\./);
  await expect(saveButton(page)).toBeDisabled();
  expect(mock.tables.site_content[0].hero_title).toBe('Texto fictício salvo por outra aba');
  expect(mock.tables.site_content[0].show_projects).toBe(false);
  expect(Object.keys(writes(mock)[0].body as object).sort()).toEqual(['projects_order', 'sections_order']);
});

for (const source of ['Auth', 'papel admin'] as const) {
  test(`erro transitório500 de ${source} no save mantém rascunho visível e permite repetir`, async ({ page, mock }) => {
    seedProjects(mock);
    await login(page);
    await openEditor(page);
    await moveUp(handle(page, 'project-2'));
    const original = structuredClone(mock.tables.site_content[0]);
    if (source === 'Auth') mock.failNextAuth('user', 'GET', 'Auth temporariamente indisponível', 500);
    else mock.failNext('admin_users', 'GET', 'Papel temporariamente indisponível');
    await saveButton(page).click();
    await expect(page.getByRole('alert')).toContainText('temporariamente indisponível');
    await expect(toolbar(page)).toBeVisible();
    await expect(toolbar(page)).toContainText('Alterações ainda não salvas');
    await expect(handle(page, 'project-2')).toBeEnabled();
    await expect(projectTitles(page)).toHaveText(['Segundo projeto fictício', 'Projeto E2E', 'Terceiro projeto fictício']);
    await expect(saveButton(page)).toBeEnabled();
    expect(mock.tables.site_content[0]).toEqual(original);
    expect(writes(mock)).toEqual([]);
    await saveButton(page).click();
    await expect(page.locator('.visual-layout-toast')).toHaveText(/Ordem salva\./);
    await expect(saveButton(page)).toBeDisabled();
    expect(writes(mock)).toHaveLength(1);
  });
}

test('perda real do papel admin ou Auth401 antes do save remove alças e não escreve', async ({ page, mock }) => {
  await login(page);
  await openEditor(page);
  await moveUp(handle(page, 'contato'));
  mock.tables.admin_users = [];
  await saveButton(page).click();
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  await expect(toolbar(page)).toHaveCount(0);
  expect(writes(mock)).toEqual([]);
  mock.tables.admin_users = [{ user_id: '00000000-0000-4000-8000-000000000001' }];
  await openEditor(page);
  await moveUp(handle(page, 'contato'));
  mock.failNextAuth('user', 'GET', 'Sessão não confirmada', 401, 'bad_jwt');
  await saveButton(page).click();
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  await expect(toolbar(page)).toHaveCount(0);
  expect(writes(mock)).toEqual([]);
});

test('sair com dirty confirma; cancelar preserva e aceitar volta ao público sem escrita', async ({ page, mock }) => {
  await login(page);
  await openEditor(page);
  await moveUp(handle(page, 'contato'));
  page.once('dialog', dialog => dialog.dismiss());
  await toolbar(page).getByRole('button', { name: 'Voltar ao site', exact: true }).click();
  await expect(page).toHaveURL(/edit=layout/);
  await expect(saveButton(page)).toBeEnabled();
  page.once('dialog', dialog => dialog.accept());
  await toolbar(page).getByRole('button', { name: 'Voltar ao site', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
  await expect(toolbar(page)).toHaveCount(0);
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  expect(writes(mock)).toEqual([]);
});

test('logout em outra aba durante preflight invalida operação pendente antes do PATCH', async ({ page, context, mock }) => {
  await login(page);
  const admin = await context.newPage();
  await admin.goto('/admin');
  await expect(admin.getByRole('button', { name: 'Sair', exact: true })).toBeVisible();
  await openEditor(page);
  await moveUp(handle(page, 'contato'));
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let checking = false;
  await page.route('**/rest/v1/site_content?**', async route => {
    if (ownOrderQuery(route) && route.request().method() === 'GET') { checking = true; await gate; }
    await route.fallback();
  });
  await saveButton(page).click();
  await expect.poll(() => checking).toBe(true);
  await admin.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(toolbar(page)).toHaveCount(0);
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  const returned = page.waitForResponse(response => new URL(response.url()).searchParams.get('select') === 'id,sections_order,projects_order');
  release();
  await returned;
  await expect(admin.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible();
  expect(writes(mock)).toEqual([]);
  await admin.close();
});

test('desmontar durante load não inicia escrita ou restaura controles antigos', async ({ page, mock }) => {
  await login(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let loading = false;
  await page.route('**/rest/v1/projects?**', async route => {
    if (new URL(route.request().url()).searchParams.get('select') === 'id') { loading = true; await gate; }
    await route.fallback();
  });
  await page.goto('/?edit=layout');
  await expect.poll(() => loading).toBe(true);
  await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
  await page.goto('/');
  release();
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
  await expect(toolbar(page)).toHaveCount(0);
  expect(writes(mock)).toEqual([]);
});
