import { test, expect, publicReady, SUPABASE_URL } from './fixtures/supabase';
import { resolveExperienceMilestones } from '../src/lib/experienceMilestones';
import { formatExperienceDuration } from '../src/lib/experienceDuration';

const currentYear = new Date().getUTCFullYear();
const privateExperience = {
  id: 'private', company: 'Empresa confidencial', role: 'Cargo confidencial',
  description: 'Resumo autorizado da trajetória.', start_date: '2020-02-03', end_date: '2021-04-05', is_published: false,
};
const period = { start_year: 2020, end_year: 2021, is_current: false, summary: '' };
const periodsRpc = `${SUPABASE_URL}/rest/v1/rpc/get_experience_milestones`;
const totalRpc = `${SUPABASE_URL}/rest/v1/rpc/get_experience_total_days`;

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

test('normalização mantém somente anos válidos, deduplica e não retém campos privados', () => {
  const input = [
    { start_year: currentYear, end_year: currentYear, is_current: true },
    { ...period, company: 'segredo', start_date: '2020-02-03' }, period,
    { start_year: 1, end_year: 99, is_current: false },
  ];
  const before = structuredClone(input);
  expect(resolveExperienceMilestones(input)).toEqual([
    { start_year: 1, end_year: 99, is_current: false, summary: '' }, period,
    { start_year: currentYear, end_year: currentYear, is_current: true, summary: '' },
  ]);
  expect(input).toEqual(before);
  const invalid = [null, undefined, false, '2020', 2020, [], {}, [period],
    { ...period, start_year: '2020' }, { ...period, end_year: '2021' },
    { ...period, is_current: 'false' }, { ...period, is_current: 0 },
    { ...period, start_year: 0 }, { ...period, start_year: -1 },
    { ...period, start_year: 2020.5 }, { ...period, end_year: 2020.5 },
    { ...period, end_year: NaN }, { ...period, end_year: Infinity },
    { ...period, end_year: Number.MAX_SAFE_INTEGER + 1 },
    { ...period, start_year: 2022 }, { ...period, end_year: currentYear + 1 },
    { ...period, start_year: currentYear + 1, end_year: currentYear + 1 },
  ];
  expect(resolveExperienceMilestones(invalid)).toEqual([]);
  expect(resolveExperienceMilestones([null, period, []])).toEqual([period]);
  expect(resolveExperienceMilestones([{ ...period, summary: 123 }])).toEqual([period]);
  const summary = '<b>literal</b>\n' + '😀'.repeat(240);
  const shortened = Array.from(summary).slice(0, 220).join('');
  expect(resolveExperienceMilestones([{ ...period, summary }, { ...period, summary: shortened }, period])).toEqual([
    period, { ...period, summary: shortened },
  ]);
  for (const value of [null, undefined, {}, '[]', 0]) expect(resolveExperienceMilestones(value)).toEqual([]);
});

for (const width of [375, 1440]) {
  test(`todas ocultas mostram anos horizontalmente sem detalhes privados em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 950 });
    mock.tables.experiences = [privateExperience, { ...privateExperience, id: 'current', start_date: '2022-06-07', end_date: null }];
    await publicReady(page);
    const section = page.locator('#experiencias');
    const region = section.getByRole('region', { name: 'Períodos da trajetória profissional' });
    await expect(region).toBeVisible();
    await expect(region.locator('.experience-milestone-period')).toHaveText(['2020 — 2021', '2022 — Atual']);
    await expect(region.locator('.experience-milestone-summary')).toHaveText([privateExperience.description, privateExperience.description]);
    await expect(section.locator('.experience-highlight')).toBeVisible();
    await expect(section.locator('.experience-entry, details, .experience-description')).toHaveCount(0);
    await expect(section).not.toContainText('confidencial');
    expect(await section.locator('time').evaluateAll(items => items.every(item => /^\d{4}$/.test(item.getAttribute('datetime') ?? '')))).toBe(true);
    expect(await section.innerHTML()).not.toMatch(/2020-02-03|2021-04-05|2022-06-07/);
    await expect(region.getByRole('button')).toHaveCount(0);
    await region.focus();
    await expect(region).toBeFocused();
    await expect(region).toHaveCSS('outline-style', 'solid');
    const boxes = await region.getByRole('listitem').evaluateAll(items => items.map(item => ({ x: item.getBoundingClientRect().x, y: item.getBoundingClientRect().y })));
    expect(boxes[1].x).toBeGreaterThan(boxes[0].x);
    expect(boxes[1].y).toBe(boxes[0].y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await section.screenshot({ path: testInfo.outputPath(`milestones-${width}.png`), animations: 'disabled' });
  });
}

test('muitos períodos rolam localmente por teclado com scroll snap no celular', async ({ page, mock }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  mock.tables.experiences = [privateExperience];
  await page.route(periodsRpc, route => route.fulfill({ json: Array.from({ length: 10 }, (_, i) => ({ start_year: 2000 + i, end_year: 2000 + i, is_current: false })) }));
  await publicReady(page);
  const region = page.getByRole('region', { name: 'Períodos da trajetória profissional' });
  await expect(region.getByRole('listitem')).toHaveCount(10);
  await expect(region).toHaveCSS('scroll-snap-type', 'x mandatory');
  expect(await region.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
  await region.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => region.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('publicadas preservam timeline vertical, resumo, teclado e total incluindo ocultas', async ({ page, mock }) => {
  const description = 'Descrição publicada segura <b>literal</b>. '.repeat(12);
  mock.tables.experiences = [privateExperience,
    { ...privateExperience, id: 'public-a', company: 'Empresa pública', role: 'Engenharia', description, start_date: '2023-01-01', end_date: '2023-01-10', is_published: true },
    { ...privateExperience, id: 'public-b', company: 'Empresa recente', role: 'Desenvolvimento', description: 'Descrição breve.', start_date: '2024-01-01', end_date: '2024-01-10', is_published: true },
  ];
  // Even an unexpected milestone response must not mix private periods into published details.
  await page.route(periodsRpc, route => route.fulfill({ json: [period] }));
  await publicReady(page);
  const section = page.locator('#experiencias');
  await expect(section.locator('.experience-entry h3')).toHaveText(['Desenvolvimento', 'Engenharia']);
  await expect(section.locator('.experience-milestones-scroll')).toHaveCount(0);
  await expect(section).not.toContainText('confidencial');
  const entries = section.locator('.experience-entry');
  const first = await entries.nth(0).boundingBox();
  const second = await entries.nth(1).boundingBox();
  expect(second!.y).toBeGreaterThan(first!.y);
  expect(second!.x).toBe(first!.x);
  await expect(section.locator('.experience-timeline')).toBeVisible();
  const details = section.locator('details');
  await details.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(details).toHaveAttribute('open', '');
  await expect(details.locator('p')).toHaveText(description);
  await expect(details.locator('b')).toHaveCount(0);
  const expectedDays = Math.round((Date.parse('2021-04-05') - Date.parse('2020-02-03')) / 86400000) + 1 + 20;
  await expect(section.locator('.experience-highlight strong')).toHaveText(`${formatExperienceDuration(expectedDays).label} de experiência`);
});

test('ocultar detalhes mantém o mesmo total após recarregar', async ({ page, mock }) => {
  mock.tables.experiences = [{ ...privateExperience, is_published: true }];
  await publicReady(page);
  const highlight = page.locator('#experiencias .experience-highlight strong');
  await expect(highlight).toBeVisible();
  const total = await highlight.textContent();
  mock.tables.experiences[0].is_published = false;
  await page.reload();
  await expect(highlight).toHaveText(total!);
  await expect(page.locator('.experience-milestone')).toHaveCount(1);
  await expect(page.locator('.experience-entry')).toHaveCount(0);
});

for (const fallback of ['missing', 'malformed', 'empty'] as const) {
  test(`RPC de períodos ${fallback} preserva total escalar sem timeline falsa`, async ({ page, mock }) => {
    mock.tables.experiences = [{ ...privateExperience, start_date: '2024-01-01', end_date: '2024-01-10' }];
    await page.route(periodsRpc, route => fallback === 'missing'
      ? route.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Function unavailable' } })
      : route.fulfill({ json: fallback === 'empty' ? [] : [null, { ...period, end_year: '2021' }, [period]] }));
    await publicReady(page);
    await expect(page.locator('#experiencias .experience-highlight strong')).toHaveText('10 dias de experiência');
    await expect(page.locator('.experience-milestone, .experience-entry')).toHaveCount(0);
  });
}

test('marcos positivos com total indisponível não mostram zero dias e mantêm menu', async ({ page, mock }) => {
  mock.tables.experiences = [privateExperience];
  await page.route(totalRpc, route => route.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Function unavailable' } }));
  await publicReady(page);
  const section = page.locator('#experiencias');
  await expect(section.locator('.experience-milestone-period')).toHaveText('2020 — 2021');
  await expect(section.locator('.experience-highlight')).toHaveCount(0);
  await expect(section).not.toContainText('0 dias');
  await expect(page.locator('a[href="#experiencias"]').first()).toBeAttached();
});

test('sem total escalar, publicadas usam duração pública e mantêm descrições', async ({ page, mock }) => {
  mock.tables.experiences = [privateExperience, { ...privateExperience, id: 'public', is_published: true, company: 'Empresa pública', role: 'Engenharia', description: 'Descrição pública.', start_date: '2024-01-01', end_date: '2024-01-10' }];
  await page.route(totalRpc, route => route.fulfill({ status: 404, json: { code: 'PGRST202' } }));
  await publicReady(page);
  await expect(page.locator('#experiencias .experience-highlight strong')).toHaveText('10 dias de experiência');
  await expect(page.locator('.experience-description')).toHaveText('Descrição pública.');
  await expect(page.locator('.experience-milestone')).toHaveCount(0);
});

test('resposta mista de marcos é sanitizada e duplicatas não aparecem no DOM', async ({ page, mock }) => {
  mock.tables.experiences = [privateExperience];
  await page.route(periodsRpc, route => route.fulfill({ json: [
    { ...period, company: 'Empresa confidencial', description: 'Campo adicional descartado', start_date: '2020-02-03' }, period,
    { ...period, start_year: currentYear + 1 }, null, [period],
  ] }));
  await publicReady(page);
  await expect(page.locator('.experience-milestone')).toHaveText('2020 — 2021');
  expect(await page.locator('#experiencias').innerHTML()).not.toMatch(/confidencial|2020-02-03/);
});

for (const width of [375, 1440]) {
  test(`resumo de ocultas limita 220 caracteres Unicode e preserva markup literal em ${width}px`, async ({ page, mock }) => {
    await page.setViewportSize({ width, height: 950 });
    const summary = '<b>literal</b>\n' + '😀'.repeat(230);
    const shortened = Array.from(summary).slice(0, 220).join('');
    mock.tables.experiences = [{ ...privateExperience, description: summary }];
    await publicReady(page);
    const section = page.locator('#experiencias');
    const text = section.locator('.experience-milestone-summary');
    await expect(text).toHaveText(shortened);
    expect(Array.from((await text.textContent())!).length).toBe(220);
    await expect(text.locator('b')).toHaveCount(0);
    await expect(text).toHaveCSS('white-space', 'pre-line');
    await expect(text).toHaveCSS('font-size', '14px');
    expect(await text.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    const milestone = section.locator('.experience-milestone');
    await expect(milestone).toHaveCSS('flex-grow', '1');
    await expect(milestone).toHaveCSS('flex-shrink', '0');
    await expect(milestone).toHaveCSS('flex-basis', '240px');
    expect((await milestone.boundingBox())!.width).toBeGreaterThanOrEqual(240);
    expect(await section.innerHTML()).not.toMatch(/Empresa confidencial|Cargo confidencial|2020-02-03|2021-04-05/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('total zero e nenhum marco não criam seção ou link vazio', async ({ page, mock }) => {
  mock.tables.experiences = [];
  await publicReady(page);
  await expect(page.locator('#experiencias')).toHaveCount(0);
  await expect(page.locator('a[href="#experiencias"]')).toHaveCount(0);
});

test('zero registros e RPCs ausentes deixam a página funcional sem seção vazia', async ({ page, mock }) => {
  mock.tables.experiences = [];
  await page.route(`${SUPABASE_URL}/rest/v1/rpc/get_experience_*`, route => route.fulfill({ status: 404, json: { code: 'PGRST202' } }));
  await publicReady(page);
  await expect(page.locator('#experiencias')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Conteúdo carregado do mock E2E' })).toBeVisible();
});
