import type { Locator, Page } from '@playwright/test';
import { test, expect, login, publicReady, type SupabaseMock } from './fixtures/supabase';
import { defaultSectionOrder } from '../src/lib/siteOrder';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

function seedSections(mock: SupabaseMock) {
  const first = mock.tables.projects[0];
  mock.tables.projects = [
    first,
    { ...first, id: 'hidden', title: 'Projeto privado', is_published: false, created_at: '2026-01-02T00:00:00Z' },
    { ...first, id: 'project-2', title: 'Projeto de integrações', created_at: '2026-01-03T00:00:00Z' },
    { ...first, id: 'project-3', title: 'Projeto de automação', created_at: '2026-01-04T00:00:00Z' },
  ];
  mock.tables.site_content[0].projects_order = ['project-1', 'hidden', 'project-2', 'project-3'];
  mock.tables.clients = Array.from({ length: 3 }, (_, index) => ({
    id: `client-${index}`, name: `Cliente ${index + 1}`, description: 'Parceria em integrações.',
    website: 'https://example.test', logo_url: '', allow_click: false, is_published: true,
  }));
  mock.tables.experiences = [2020, 2016, 2020].map((year, index) => ({
    id: `experience-${index}`, company: 'Empresa privada', role: 'Cargo privado',
    description: 'Resumo privado que não deve aparecer.', start_date: `${year}-01-01`,
    end_date: `${2024 - index}-12-31`, is_published: false,
  }));
}

async function expectMinimalPublic(page: Page, mock: SupabaseMock) {
  await expect(page.locator('.site-shell .section-kicker, .site-shell .hero-kicker, .site-shell .process-kicker')).toHaveCount(0);
  await expect(page.locator('main').getByText(/^\/\s*(?:\d+\s*[—–-]\s*)?(?:clientes|projetos|processo|sobre|contato|seguridade)\s*$/i)).toHaveCount(0);
  await expect(page.locator('main').getByText('Trajetória', { exact: true })).toHaveCount(0);
  await expect(page.locator('#clientes').getByRole('button')).toHaveCount(0);
  const experience = page.locator('#experiencias');
  const years = experience.getByRole('list', { name: 'Anos de admissão', exact: true });
  await expect(years).toHaveJSProperty('tagName', 'OL');
  await expect(years.locator(':scope > li')).toHaveCount(2);
  await expect(years.locator(':scope > li > time')).toHaveText(['2016', '2020']);
  await expect(years.locator(':scope > li[aria-current]')).toHaveCount(1);
  await expect(years.locator(':scope > li').last()).toHaveAttribute('aria-current', 'step');
  const emphasis = await years.evaluate(element => {
    const labels = element.querySelectorAll('li > time');
    const past = getComputedStyle(labels[0]);
    const latest = getComputedStyle(labels[labels.length - 1]);
    const channels = past.color.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [];
    return {
      pastSize: parseFloat(past.fontSize), latestSize: parseFloat(latest.fontSize),
      pastWeight: Number(past.fontWeight), latestWeight: Number(latest.fontWeight),
      pastIsMonochrome: channels.length === 3 && new Set(channels).size === 1,
      differentColor: past.color !== latest.color,
    };
  });
  expect(emphasis.pastSize).toBeLessThan(emphasis.latestSize);
  expect(emphasis.pastWeight).toBeLessThan(emphasis.latestWeight);
  expect(emphasis.pastIsMonochrome).toBe(true);
  expect(emphasis.differentColor).toBe(true);
  await expect(years.locator('button, select, input, a, [tabindex]')).toHaveCount(0);
  await expect(experience.locator('.experience-milestone-summary, .experience-milestone-detail, .experience-milestone-picker, select')).toHaveCount(0);
  await expect(experience.getByRole('tab')).toHaveCount(0);
  await expect(experience.getByRole('tabpanel')).toHaveCount(0);
  await expect(experience).not.toContainText('2024');
  await expect(experience).not.toContainText('Selecionar período');
  await expect(experience).not.toContainText('Marco 1');
  await expect(experience).not.toContainText('Empresa privada');
  await expect(experience).not.toContainText('Cargo privado');
  await expect(experience).not.toContainText('Resumo privado');
  await expect(page.locator('.site-shell a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.locator('.site-shell')).not.toContainText(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const developerQuery = mock.calls.filter(call => call.path === '/rest/v1/developer_profile' && call.method === 'GET').at(-1);
  expect(developerQuery, 'A página consulta o perfil público do desenvolvedor').toBeDefined();
  const columns = (new URLSearchParams(developerQuery!.query).get('select') ?? '').split(',').map(column => column.trim());
  expect(columns).toContain('phone');
  expect(columns).not.toContain('contact_email');
  expect(columns).not.toContain('*');
}

async function expectProjectIntro(page: Page) {
  const intro = page.locator('#projetos .section-intro');
  await expect(intro.locator(':scope > h2')).toHaveText(/^Feito para\s*funcionar\.$/);
  await expect(intro.locator(':scope > p')).toHaveText('Alguns projetos que mostram como penso, construo e entrego.');
  await expect(intro.locator(':scope > h2')).toHaveCSS('text-align', 'center');
  await expect(intro.locator(':scope > p')).toHaveCSS('text-align', 'center');
  const geometry = await intro.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    const content = element.closest('.projects-content')!.getBoundingClientRect();
    const heading = element.querySelector('h2')!.getBoundingClientRect();
    const subtitle = element.querySelector('p')!.getBoundingClientRect();
    const center = (box: DOMRect) => (box.left + box.right) / 2;
    return {
      introOffset: Math.abs(center(bounds) - center(content)),
      headingOffset: Math.abs(center(heading) - center(content)),
      subtitleOffset: Math.abs(center(subtitle) - center(content)),
      subtitleBelowHeading: subtitle.top >= heading.bottom,
      fits: [element, element.querySelector('h2')!, element.querySelector('p')!].every(node => {
        const box = node.getBoundingClientRect();
        return node.scrollWidth <= node.clientWidth + 1 && box.left >= -1 && box.right <= innerWidth + 1;
      }),
      documentFits: document.documentElement.scrollWidth <= innerWidth + 1,
      bodyFits: document.body.scrollWidth <= innerWidth + 1,
    };
  });
  expect(geometry.introOffset).toBeLessThanOrEqual(1);
  expect(geometry.headingOffset).toBeLessThanOrEqual(1);
  expect(geometry.subtitleOffset).toBeLessThanOrEqual(1);
  expect(geometry.subtitleBelowHeading).toBe(true);
  expect(geometry.fits).toBe(true);
  expect(geometry.documentFits).toBe(true);
  expect(geometry.bodyFits).toBe(true);
}

for (const layout of ['list', 'grid'] as const) {
  for (const width of [320, 375, 768, 1024, 1440, 1920]) {
    test(`público mínimo ${layout} em ${width}px: sem kickers e introdução centralizada empilhada`, async ({ page, mock }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      seedSections(mock);
      mock.tables.site_content[0].projects_layout = layout;
      const before = structuredClone(mock.tables);
      await publicReady(page);
      const collection = page.getByRole('list', { name: 'Projetos', exact: true });
      await expect(collection).toHaveAttribute('data-layout', layout);
      await expect(collection.locator('.project-card h3')).toHaveText(['Projeto E2E', 'Projeto de integrações', 'Projeto de automação']);
      await expect(collection.getByRole('link')).toHaveCount(3);
      await expect(page.locator('#processo h2')).toHaveText('Processo E2E');
      await expectMinimalPublic(page, mock);
      await expectProjectIntro(page);
      expect(mock.tables).toEqual(before);
      expect(mock.calls.filter(call => call.path.startsWith('/rest/v1/') && !['GET', 'OPTIONS'].includes(call.method) && !call.path.includes('/rpc/'))).toEqual([]);
      if ([320, 1440].includes(width)) await page.locator('#projetos').screenshot({ path: testInfo.outputPath(`minimal-projects-${layout}-${width}.png`), animations: 'disabled' });
    });
  }
}

async function moveUp(handle: Locator) {
  await handle.scrollIntoViewIfNeeded();
  await handle.focus();
  await handle.press('Space');
  await handle.press('ArrowUp');
  await handle.press('Space');
}

for (const [width, layout] of [[375, 'list'], [1440, 'grid']] as const) {
  test(`edição existente e ordenação continuam funcionais sem kickers em ${width}px`, async ({ page, mock }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 1000 });
    seedSections(mock);
    const before = structuredClone(mock.tables.site_content[0]);
    const projectsBefore = structuredClone(mock.tables.projects);
    await login(page);
    await page.getByRole('button', { name: 'Textos do site', exact: true }).click();
    await page.getByRole('button', { name: 'Editar', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const heroTitle = 'Minha apresentação profissional salva no painel';
    const pageTitle = 'Portfólio com configuração preservada';
    await dialog.getByRole('textbox', { name: 'Título principal', exact: true }).fill(heroTitle);
    await dialog.getByRole('textbox', { name: 'Título da página (aba do navegador)', exact: true }).fill(pageTitle);
    await dialog.getByRole('combobox', { name: 'Disposição dos projetos', exact: true }).selectOption(layout);
    await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(mock.tables.site_content[0]).toEqual({ ...before, hero_title: heroTitle, page_title: pageTitle, projects_layout: layout });
    await page.reload();
    await page.getByRole('button', { name: 'Textos do site', exact: true }).click();
    await page.getByRole('button', { name: 'Editar', exact: true }).click();
    await expect(dialog.getByRole('textbox', { name: 'Título principal', exact: true })).toHaveValue(heroTitle);
    await expect(dialog.getByRole('textbox', { name: 'Título da página (aba do navegador)', exact: true })).toHaveValue(pageTitle);
    await expect(dialog.getByRole('combobox', { name: 'Disposição dos projetos', exact: true })).toHaveValue(layout);
    await page.goto('/?edit=layout');
    const toolbar = page.getByRole('complementary', { name: 'Organizar o site', exact: true });
    const save = toolbar.getByRole('button', { name: 'Salvar ordem', exact: true });
    await expect(page.locator('[data-sortable-handle="contato"]')).toBeEnabled();
    await expect(save).toBeDisabled();
    await expect(page).toHaveTitle(pageTitle);
    await expect(page.locator('h1')).toHaveText(/Minha apresentação\s*profissional salva\s*no painel/);
    await expectMinimalPublic(page, mock);
    await expectProjectIntro(page);
    const beforeSort = structuredClone(mock.tables.site_content[0]);
    await moveUp(page.locator('[data-sortable-handle="project-2"]'));
    await moveUp(page.locator('[data-sortable-handle="contato"]'));
    await expect(page.locator('.project-card h3')).toHaveText(['Projeto de integrações', 'Projeto E2E', 'Projeto de automação']);
    expect(mock.tables.site_content[0]).toEqual(beforeSort);
    const sections = [...defaultSectionOrder];
    const contactIndex = sections.indexOf('contato');
    [sections[contactIndex - 1], sections[contactIndex]] = [sections[contactIndex], sections[contactIndex - 1]];
    const projects = ['project-2', 'hidden', 'project-1', 'project-3'];
    await expect(save).toBeEnabled();
    await save.click();
    await expect(save).toBeDisabled();
    await expect(toolbar).toContainText('Ordem salva');
    expect(mock.tables.site_content[0]).toEqual({ ...beforeSort, sections_order: sections, projects_order: projects });
    const writes = mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'PATCH');
    expect(writes).toHaveLength(1);
    expect(writes[0].body).toEqual({ sections_order: sections, projects_order: projects });
    expect(mock.tables.projects).toEqual(projectsBefore);
    expect(mock.calls.filter(call => call.path === '/rest/v1/projects' && call.method !== 'GET')).toEqual([]);
    await page.reload();
    await expect(page.locator('[data-sortable-handle="contato"]')).toBeEnabled();
    await expect(page.locator('.project-card h3')).toHaveText(['Projeto de integrações', 'Projeto E2E', 'Projeto de automação']);
    expect(await page.locator('main > [data-sortable-list] > [role="list"] > [data-sortable-id]').evaluateAll(elements => elements.map(element => element.getAttribute('data-sortable-id')))).toEqual(sections);
    await toolbar.getByRole('button', { name: 'Voltar ao site', exact: true }).click();
    await expect(page).toHaveURL('/');
    await expect(page).toHaveTitle(pageTitle);
    await expect(page.locator('[data-sortable-handle]')).toHaveCount(0);
    await expect(page.locator('.project-list')).toHaveAttribute('data-layout', layout);
    await expectMinimalPublic(page, mock);
    await expectProjectIntro(page);
  });
}
