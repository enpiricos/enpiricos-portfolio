import type { Locator, Page } from '@playwright/test';
import { test, expect, login, publicReady, LOGO_SVG, SUPABASE_URL, type Row, type SupabaseMock } from './fixtures/supabase';
import { defaultSectionOrder, resolveSiteOrder } from '../src/lib/siteOrder';

const legacyOrder = ['apresentacao', 'conhecimentos', 'sobre', 'clientes', 'projetos', 'experiencias', 'processo', 'contato'];
const completeOrder = ['apresentacao', 'conhecimentos', 'sobre', 'formacao', 'clientes', 'projetos', 'experiencias', 'processo', 'contato'];
const customLegacyOrder = ['contato', 'experiencias', 'clientes', 'sobre', 'processo', 'projetos', 'conhecimentos', 'apresentacao'];
const customCompleteOrder = ['contato', 'experiencias', 'clientes', 'sobre', 'formacao', 'processo', 'projetos', 'conhecimentos', 'apresentacao'];
const explicitOrder = ['contato', 'formacao', 'experiencias', 'clientes', 'sobre', 'processo', 'projetos', 'conhecimentos', 'apresentacao'];
const sectionWrites = (mock: SupabaseMock) => mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'PATCH');
const arrayFilter = (ids: string[]) => `eq.{${ids.map(id => JSON.stringify(id)).join(',')}}`;

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const [name, saved, expected] of [
  ['ordem antiga padrão', legacyOrder, completeOrder],
  ['ordem antiga personalizada', customLegacyOrder, customCompleteOrder],
  ['posição explícita de Formação', explicitOrder, explicitOrder],
] as const) {
  test(`rollout de Formação preserva ${name} sem mutar os arrays recebidos`, () => {
    const input = Object.freeze({ sections_order: Object.freeze([...saved]), projects_order: Object.freeze(['hidden', 'published']) });
    const before = structuredClone(input);
    const normalized = resolveSiteOrder(input);
    expect(normalized).toEqual({ sections_order: expected, projects_order: ['hidden', 'published'] });
    expect(normalized.sections_order).toHaveLength(9);
    expect(new Set(normalized.sections_order).size).toBe(9);
    expect([...normalized.sections_order].sort()).toEqual([...completeOrder].sort());
    expect(resolveSiteOrder(normalized)).toEqual(normalized);
    expect(input).toEqual(before);
    expect(defaultSectionOrder).toEqual(completeOrder);
    if (!saved.includes('formacao')) {
      expect(normalized.sections_order.filter(id => id !== 'formacao')).toEqual(saved);
      expect(normalized.sections_order.indexOf('formacao')).toBe(normalized.sections_order.indexOf('sobre') + 1);
    }
  });
}

const educationRow = (overrides: Row = {}): Row => ({
  id: 'education-order-degree', kind: 'education', title: 'Ciência da Computação', institution: 'Universidade de teste',
  description: 'Formação cadastrada e preservada.', year: 2021, logo_url: '',
  certificate_url: 'https://example.test/diploma', is_published: true, created_at: '2026-01-01T00:00:00Z', ...overrides,
});

function seedAllSections(mock: SupabaseMock) {
  mock.storage.set('education-order.svg', Buffer.from(LOGO_SVG));
  mock.tables.education = [
    educationRow({ logo_url: `${SUPABASE_URL}/storage/v1/object/public/profile-assets/education-order.svg` }),
    educationRow({ id: 'education-order-certificate', kind: 'certification', title: 'Arquitetura de integrações',
      institution: 'Instituição de certificação', certificate_url: 'https://example.test/certificado', year: 2024, created_at: '2026-01-02T00:00:00Z' }),
    educationRow({ id: 'education-hidden', title: 'Formação privada', is_published: false, created_at: '2026-01-03T00:00:00Z' }),
  ];
  mock.tables.clients = [{ id: 'order-client', name: 'Cliente da integração', description: '', website: '', logo_url: '', allow_click: false, is_published: true }];
  mock.tables.experiences = [{ id: 'order-experience', company: 'Empresa de teste', role: 'Engenharia', description: 'Experiência publicada.',
    start_date: '2020-01-01', end_date: '2021-01-01', is_published: true }];
}

async function expectPublicOrder(page: Page, expected: string[]) {
  await expect(page.getByRole('heading', { name: 'Formação e certificações', exact: true })).toBeVisible();
  await expect(page.locator('#clientes')).toBeVisible();
  await expect(page.locator('#experiencias')).toBeVisible();
  expect(await page.locator('main > [id]').evaluateAll(elements => elements.map(element => element.id))).toEqual(expected);
  expect(await page.locator('.nav-links a').evaluateAll(elements => elements.map(element => element.getAttribute('href'))))
    .toEqual(expected.filter(id => !['apresentacao', 'conhecimentos'].includes(id)).map(id => `#${id}`));
}

for (const width of [375, 1440]) {
  test(`Formação publicada entra após Sobre com brasão, certificado e menu em ${width}px sem gravar o rollout`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    seedAllSections(mock);
    expect(mock.tables.site_content[0].sections_order).toEqual(legacyOrder);
    const before = structuredClone(mock.tables);
    await publicReady(page);
    await expectPublicOrder(page, completeOrder);
    const section = page.locator('section#formacao');
    const list = section.getByRole('list', { name: 'Formação e certificados', exact: true });
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await expect(list.getByRole('heading', { level: 3 })).toHaveText(['Ciência da Computação', 'Arquitetura de integrações']);
    await expect(section).not.toContainText('Formação privada');
    const emblem = section.getByRole('img', { name: 'Brasão de Universidade de teste', exact: true });
    await emblem.scrollIntoViewIfNeeded();
    expect(await emblem.evaluate(async (image: HTMLImageElement) => { await image.decode(); return image.naturalWidth > 0; })).toBe(true);
    for (const [title, href] of [['Ciência da Computação', 'https://example.test/diploma'], ['Arquitetura de integrações', 'https://example.test/certificado']]) {
      const link = section.getByRole('link', { name: `Ver certificado de ${title}`, exact: true });
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
    const query = new URLSearchParams(mock.calls.find(call => call.path === '/rest/v1/education' && call.method === 'GET')!.query);
    expect(query.get('is_published')).toBe('eq.true');
    expect(query.get('order')).toBe('created_at.asc,id.asc');
    expect(query.get('select')?.split(',')).toEqual(['id', 'kind', 'title', 'institution', 'description', 'year', 'logo_url', 'certificate_url', 'is_published', 'created_at']);
    if (width <= 780) await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
    const menuLink = page.locator('nav').getByRole('link', { name: 'Formação', exact: true });
    await expect(menuLink).toBeVisible();
    await menuLink.click();
    await expect(page).toHaveURL(/#formacao$/);
    if (width <= 780) await expect(page.locator('nav')).not.toHaveClass(/open/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await section.screenshot({ path: testInfo.outputPath(`education-order-${width}.png`), animations: 'disabled' });
    expect(mock.tables).toEqual(before);
    expect(mock.calls.filter(call => call.path.startsWith('/rest/v1/') && !['GET', 'OPTIONS'].includes(call.method) && !call.path.includes('/rpc/'))).toEqual([]);
  });
}

for (const [name, saved, expected] of [
  ['personalizada sem Formação', customLegacyOrder, customCompleteOrder],
  ['personalizada com Formação explícita', explicitOrder, explicitOrder],
] as const) {
  test(`DOM e menu preservam ordem ${name} sem atualizar configuração`, async ({ page, mock }) => {
    seedAllSections(mock);
    mock.tables.site_content[0].sections_order = [...saved];
    const before = structuredClone(mock.tables);
    await publicReady(page);
    await expectPublicOrder(page, [...expected]);
    await page.reload();
    await expectPublicOrder(page, [...expected]);
    expect(mock.tables).toEqual(before);
    expect(sectionWrites(mock)).toEqual([]);
  });
}

for (const mode of ['empty', 'hidden', 'unavailable'] as const) {
  test(`Formação ${mode} não cria seção ou item de menu e preserva a página`, async ({ page, mock }) => {
    mock.tables.education = mode === 'hidden' ? [educationRow({ is_published: false })] : [];
    if (mode === 'unavailable') await page.route(`${SUPABASE_URL}/rest/v1/education?*`, route => route.fulfill({
      status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST205', message: 'Table education not found' }),
    }));
    const before = structuredClone(mock.tables);
    const response = page.waitForResponse(response => new URL(response.url()).pathname === '/rest/v1/education' && response.request().method() === 'GET');
    await publicReady(page);
    await response;
    await expect(page.locator('#formacao')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Formação e certificações', exact: true })).toHaveCount(0);
    await expect(page.locator('nav a[href="#formacao"]')).toHaveCount(0);
    expect(await page.locator('main > [id]').evaluateAll(elements => elements.map(element => element.id)))
      .toEqual(['apresentacao', 'conhecimentos', 'sobre', 'projetos', 'processo', 'contato']);
    expect(mock.tables).toEqual(before);
    expect(sectionWrites(mock)).toEqual([]);
  });
}

async function moveUp(handle: Locator) {
  await handle.scrollIntoViewIfNeeded();
  await handle.focus();
  await handle.press('Space');
  await handle.press('ArrowUp');
  await handle.press('Space');
}

async function expectNineIds(list: Locator, expected: string[]) {
  const ids = await list.locator(':scope > li').evaluateAll(elements => elements.map(element => element.getAttribute('data-sortable-id')));
  expect(ids).toEqual(expected);
  expect(ids).toHaveLength(9);
  expect(new Set(ids).size).toBe(9);
  expect([...ids].sort()).toEqual([...completeOrder].sort());
}

for (const [mode, width] of [['admin', 375], ['visual', 1440]] as const) {
  test(`ordem de Formação no ${mode}: nove IDs, erro mantém rascunho e salvar persiste após reload`, async ({ page, mock }) => {
    await page.setViewportSize({ width, height: 1000 });
    const firstProject = mock.tables.projects[0];
    mock.tables.projects.push(
      { ...firstProject, id: 'project-hidden', title: 'Projeto oculto preservado', is_published: false, created_at: '2026-01-02T00:00:00Z' },
      { ...firstProject, id: 'project-2', title: 'Segundo projeto preservado', created_at: '2026-01-03T00:00:00Z' },
    );
    mock.tables.site_content[0].projects_order = ['project-1', 'project-hidden', 'project-2'];
    const before = structuredClone(mock.tables);
    expect(before.site_content[0].sections_order).toEqual(legacyOrder);
    await login(page);
    if (mode === 'admin') await page.getByRole('button', { name: 'Seções do site', exact: true }).click();
    else await page.goto('/?edit=layout');
    const list = page.getByRole('list', { name: mode === 'admin' ? 'Ordem das seções' : 'Ordem visual das seções', exact: true });
    const save = page.getByRole('button', { name: mode === 'admin' ? 'Salvar ordem das seções' : 'Salvar ordem', exact: true });
    const handle = list.getByRole('button', { name: 'Arrastar Formação', exact: true });
    await expect(handle).toBeEnabled();
    await expectNineIds(list, completeOrder);
    expect(mock.tables).toEqual(before);
    expect(sectionWrites(mock)).toEqual([]);
    await moveUp(handle);
    const draft = ['apresentacao', 'conhecimentos', 'formacao', 'sobre', 'clientes', 'projetos', 'experiencias', 'processo', 'contato'];
    await expectNineIds(list, draft);
    expect(mock.tables).toEqual(before);
    mock.failNext('site_content', 'PATCH', 'Falha na ordem de Formação.');
    await save.click();
    await expect(page.getByRole('alert')).toContainText('Falha na ordem de Formação.');
    await expectNineIds(list, draft);
    await expect(save).toBeEnabled();
    expect(mock.tables).toEqual(before);
    await save.click();
    await expect(page.locator(mode === 'admin' ? '.admin-toast[role="status"]' : '.visual-layout-toast')).toContainText('Ordem salva.');
    await expect.poll(() => mock.tables.site_content[0].sections_order).toEqual(draft);
    expect(mock.tables.site_content[0]).toEqual({ ...before.site_content[0], sections_order: draft });
    expect(mock.tables.projects).toEqual(before.projects);
    expect(mock.tables.education).toEqual(before.education);
    const writes = sectionWrites(mock);
    expect(writes).toHaveLength(2);
    const expectedBody = mode === 'admin' ? { sections_order: draft } : { sections_order: draft, projects_order: before.site_content[0].projects_order };
    for (const write of writes) {
      expect(write.body).toEqual(expectedBody);
      if (mode === 'visual') {
        const filters = new URLSearchParams(write.query);
        expect(filters.get('sections_order')).toBe(arrayFilter(legacyOrder));
        expect(filters.get('projects_order')).toBe(arrayFilter(['project-1', 'project-hidden', 'project-2']));
      }
    }
    await page.reload();
    if (mode === 'admin') await page.getByRole('button', { name: 'Seções do site', exact: true }).click();
    await expect(handle).toBeEnabled();
    await expectNineIds(list, draft);
    expect(mock.tables.site_content[0].sections_order).toEqual(draft);
    expect(sectionWrites(mock)).toHaveLength(2);
    expect(mock.calls.filter(call => ['/rest/v1/projects', '/rest/v1/education'].includes(call.path) && call.method !== 'GET')).toEqual([]);
  });
}
