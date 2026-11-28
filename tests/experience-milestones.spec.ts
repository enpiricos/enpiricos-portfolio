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
  test(`todas ocultas mostram anos em linhas responsivas sem detalhes privados em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 950 });
    mock.tables.experiences = [privateExperience, { ...privateExperience, id: 'current', start_date: '2022-06-07', end_date: null }];
    await publicReady(page);
    const section = page.locator('#experiencias');
    const region = section.getByRole('group', { name: 'Períodos da trajetória profissional' });
    await expect(region).toBeVisible();
    await expect(region.locator('.experience-milestone-period')).toHaveText(['2020 — 2021', '2022 — Atual']);
    await expect(region.locator('.experience-milestone-summary')).toHaveText([privateExperience.description, privateExperience.description]);
    await expect(section.locator('.experience-highlight')).toBeVisible();
    await expect(section.locator('.experience-entry, details, .experience-description')).toHaveCount(0);
    await expect(section).not.toContainText('confidencial');
    expect(await section.locator('time').evaluateAll(items => items.every(item => /^\d{4}$/.test(item.getAttribute('datetime') ?? '')))).toBe(true);
    expect(await section.innerHTML()).not.toMatch(/2020-02-03|2021-04-05|2022-06-07/);
    await expect(region.getByRole('button')).toHaveCount(0);
    await expect(region).not.toHaveAttribute('tabindex');
    await expect(region.getByRole('list', { name: 'Períodos de experiência' })).toBeVisible();
    const boxes = await region.getByRole('listitem').evaluateAll(items => items.map(item => ({ x: item.getBoundingClientRect().x, y: item.getBoundingClientRect().y })));
    if (width === 375) {
      expect(boxes[1].x).toBe(boxes[0].x);
      expect(boxes[1].y).toBeGreaterThan(boxes[0].y);
    } else {
      expect(boxes[1].x).toBeGreaterThan(boxes[0].x);
      expect(boxes[1].y).toBe(boxes[0].y);
    }
    expect(await region.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await section.screenshot({ path: testInfo.outputPath(`milestones-${width}.png`), animations: 'disabled' });
  });
}

for (const count of [11, 20]) {
  for (const width of [320, 375, 768, 1440, 1920]) {
    test(`${count} marcos completos quebram em linhas sem rolagem horizontal em ${width}px`, async ({ page, mock }, testInfo) => {
      await page.setViewportSize({ width, height: 950 });
      mock.tables.experiences = [privateExperience];
      const periods = Array.from({ length: count }, (_, i) => ({
        start_year: 1980 + i, end_year: 1981 + i, is_current: false,
        summary: `Resumo de teste ${i + 1}: <b>literal</b>\n${'PalavraSemEspacos'.repeat(20)} ${'😀'.repeat(230)}`,
      }));
      await page.route(periodsRpc, route => route.fulfill({ json: [...periods].reverse() }));
      await publicReady(page);
      const section = page.locator('#experiencias');
      const group = section.getByRole('group', { name: 'Períodos da trajetória profissional' });
      const list = group.getByRole('list', { name: 'Períodos de experiência' });
      const items = list.getByRole('listitem');
      await expect(items).toHaveCount(count);
      await expect(group).not.toHaveAttribute('tabindex');
      await expect(list).toHaveCSS('display', 'grid');
      await expect(items.locator('.experience-milestone-period')).toHaveText(periods.map(p => `${p.start_year} — ${p.end_year}`));
      await expect(items.locator('.experience-milestone-summary')).toHaveText(periods.map(p => Array.from(p.summary).slice(0, 220).join('')));
      await expect(list.locator('b, script, details, button')).toHaveCount(0);
      await expect(section.locator('.experience-entry')).toHaveCount(0);
      await expect(section.locator('.experience-highlight')).toBeVisible();
      expect(await section.innerHTML()).not.toMatch(/Empresa confidencial|Cargo confidencial|2020-02-03|2021-04-05/);
      for (const item of await items.all()) await expect(item).toBeVisible();

      const layout = await list.evaluate(el => {
        const bounds = el.getBoundingClientRect();
        const content = el.closest('.experience-content')!.getBoundingClientRect();
        const steps = Array.from(el.children, step => {
          const box = step.getBoundingClientRect();
          const line = getComputedStyle(step, '::before');
          const marker = getComputedStyle(step, '::after');
          return {
            x: box.x, y: box.y, right: box.right, bottom: box.bottom, width: box.width,
            fits: step.scrollWidth <= step.clientWidth && step.scrollHeight <= step.clientHeight,
            textFits: Array.from(step.children).every(text => {
              const rect = text.getBoundingClientRect();
              const range = document.createRange();
              range.selectNodeContents(text);
              const style = getComputedStyle(text);
              return text.scrollWidth <= text.clientWidth && text.scrollHeight <= text.clientHeight
                && style.overflowX === 'visible' && style.overflowY === 'visible'
                && style.textOverflow !== 'ellipsis' && style.webkitLineClamp === 'none'
                && Array.from(range.getClientRects()).every(r => r.left >= rect.left - 1 && r.right <= rect.right + 1 && r.top >= rect.top - 1 && r.bottom <= rect.bottom + 1);
            }),
            line: { content: line.content, left: line.left, right: line.right, height: line.height, y: box.y + parseFloat(line.top) },
            marker: { content: marker.content, width: marker.width, height: marker.height, y: box.y + parseFloat(marker.top) + parseFloat(marker.height) / 2 },
          };
        });
        return {
          bounds: { left: bounds.left, right: bounds.right, bottom: bounds.bottom },
          content: { left: content.left, right: content.right },
          steps,
          unclipped: [el, el.parentElement!, ...el.children].every(node => {
            const style = getComputedStyle(node);
            return style.overflowX === 'visible' && style.overflowY === 'visible'
              && node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight;
          }),
        };
      });
      expect(layout.unclipped).toBe(true);
      expect(layout.bounds.left).toBeGreaterThanOrEqual(layout.content.left);
      expect(layout.bounds.right).toBeLessThanOrEqual(layout.content.right + 1);
      const rows = [...new Set(layout.steps.map(step => step.y))];
      expect(rows.length).toBeGreaterThan(1);
      const columns = layout.steps.filter(step => step.y === rows[0]).length;
      if (width <= 375) expect(columns).toBe(1);
      else if (width === 768) expect(columns).toBe(2);
      else {
        expect(columns).toBeGreaterThanOrEqual(4);
        expect(columns).toBeLessThanOrEqual(5);
      }
      for (const step of layout.steps) {
        expect(step.fits && step.textFits).toBe(true);
        expect(step.width).toBeGreaterThanOrEqual(200);
        expect(step.x).toBeGreaterThanOrEqual(layout.bounds.left - 1);
        expect(step.right).toBeLessThanOrEqual(layout.bounds.right + 1);
        expect(step.bottom).toBeLessThanOrEqual(layout.bounds.bottom + 1);
        expect(step.line).toMatchObject({ content: '""', left: '0px', right: '0px', height: '2px' });
        expect(step.marker).toMatchObject({ content: '""', width: '20px', height: '20px' });
        expect(step.marker.y).toBeCloseTo(step.line.y + 1, 1);
      }
      for (const y of rows) {
        const row = layout.steps.filter(step => step.y === y);
        for (let i = 1; i < row.length; i++) expect(row[i].x).toBeCloseTo(row[i - 1].right, 1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true);
      await section.screenshot({ path: testInfo.outputPath(`milestones-wrap-${count}-${width}.png`), animations: 'disabled' });
    });
  }
}

for (const width of [320, 375, 768, 1440, 1920]) {
  test(`publicadas preservam timeline vertical com títulos longos, resumo, teclado e total em ${width}px`, async ({ page, mock }) => {
    await page.setViewportSize({ width, height: 950 });
    const description = 'Descrição publicada segura <b>literal</b>. '.repeat(12);
    const role = 'TítuloDeTesteSemEspaços'.repeat(12);
    const company = 'Empresa de teste com nome extenso. '.repeat(10);
    mock.tables.experiences = [privateExperience,
      { ...privateExperience, id: 'public-a', company, role, description, start_date: '2023-01-01', end_date: '2023-01-10', is_published: true },
      { ...privateExperience, id: 'public-b', company: 'Empresa recente', role: 'Desenvolvimento', description: 'Descrição breve.', start_date: '2024-01-01', end_date: '2024-01-10', is_published: true },
    ];
    // Even an unexpected milestone response must not mix private periods into published details.
    await page.route(periodsRpc, route => route.fulfill({ json: [period] }));
    await publicReady(page);
    const section = page.locator('#experiencias');
    await expect(section.locator('.experience-entry h3')).toHaveText(['Desenvolvimento', role]);
    await expect(section.locator('.experience-company').nth(1)).toHaveText(company);
    await expect(section.locator('.experience-milestones-wrap')).toHaveCount(0);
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
    const preview = section.locator('.experience-description-preview');
    expect(Array.from((await preview.textContent())!).length).toBeLessThanOrEqual(221);
    await expect(preview).toContainText('<b>literal</b>');
    expect(await section.locator('.experience-entry, .experience-entry > div, .experience-entry h3, .experience-entry p').evaluateAll(nodes => nodes.every(node => {
      const style = getComputedStyle(node);
      return node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight
        && style.overflowX === 'visible' && style.overflowY === 'visible';
    }))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true);
    const expectedDays = Math.round((Date.parse('2021-04-05') - Date.parse('2020-02-03')) / 86400000) + 1 + 20;
    await expect(section.locator('.experience-highlight strong')).toHaveText(`${formatExperienceDuration(expectedDays).label} de experiência`);
  });
}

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
    await expect(section.locator('.experience-milestones')).toHaveCSS('display', 'grid');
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
