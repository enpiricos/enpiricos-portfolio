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

test('validador do contrato mantém anos válidos, deduplica registros completos e descarta campos privados', () => {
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
  test(`ocultas mostram somente os anos de admissão num trilho sem controles em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 950 });
    mock.tables.experiences = [privateExperience, { ...privateExperience, id: 'current', start_date: '2022-06-07', end_date: null }];
    await publicReady(page);
    const section = page.locator('#experiencias');
    const rail = section.getByRole('list', { name: 'Anos de admissão' });
    await expect(rail).toHaveJSProperty('tagName', 'OL');
    await expect(rail.getByRole('listitem')).toHaveCount(2);
    await expect(rail.locator('time')).toHaveText(['2020', '2022']);
    expect(await rail.locator('time').evaluateAll(items => items.map(item => item.getAttribute('datetime')))).toEqual(['2020', '2022']);
    await expect(section.locator('.section-kicker, .experience-entry, details, .experience-description')).toHaveCount(0);
    await expect(section.locator('.experience-highlight')).toBeVisible();
    await expect(rail.locator('button, select, input, [tabindex], [role="tab"], [role="tabpanel"]')).toHaveCount(0);
    await expect(section).not.toContainText(privateExperience.description);
    await expect(section).not.toContainText('confidencial');
    await expect(rail).not.toContainText(/2021|Atual|Marco|Selecionar/);
    expect(await section.innerHTML()).not.toMatch(/2020-02-03|2021-04-05|2022-06-07/);
    expect(await rail.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true);
    await section.screenshot({ path: testInfo.outputPath(`admission-years-${width}.png`), animations: 'disabled' });
  });
}

for (const count of [11, 20, 40]) {
  for (const width of [320, 375, 768, 1440, 1920]) {
    test(`${count} admissões preservam todos os anos legíveis no mesmo trilho em ${width}px`, async ({ page, mock }, testInfo) => {
      await page.setViewportSize({ width, height: 950 });
      mock.tables.experiences = [privateExperience];
      const periods = Array.from({ length: count }, (_, i) => ({
        start_year: 1980 + Math.floor(i / 2), end_year: currentYear, is_current: false,
        summary: `Texto privado de teste ${i + 1}: <b>literal</b> ${'😀'.repeat(230)}`,
      }));
      await page.route(periodsRpc, route => route.fulfill({ json: [...periods].reverse() }));
      await publicReady(page);
      const section = page.locator('#experiencias');
      const rail = section.getByRole('list', { name: 'Anos de admissão' });
      const items = rail.getByRole('listitem');
      const years = items.locator('time');
      await expect(items).toHaveCount(count);
      await expect(years).toHaveText(periods.map(p => String(p.start_year)));
      await expect(rail).toHaveJSProperty('tagName', 'OL');
      await expect(rail.locator(':scope > li > time')).toHaveCount(count);
      await expect(section.locator('button, select, input, [tabindex], [role="tablist"], [role="tabpanel"], .experience-milestone-summary, .experience-entry, .section-kicker')).toHaveCount(0);
      await expect(section.locator('.experience-highlight')).toBeVisible();
      await expect(rail).not.toContainText(/Texto privado|literal|Atual|Marco|Selecionar/);
      await rail.scrollIntoViewIfNeeded();

      const layout = await rail.evaluate(el => {
        const bounds = el.getBoundingClientRect();
        const content = el.closest('.experience-content')!.getBoundingClientRect();
        const line = getComputedStyle(el, '::before');
        return {
          left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom,
          contentLeft: content.left, contentRight: content.right,
          line: { content: line.content, height: line.height, y: bounds.y + parseFloat(line.top) + 1,
            left: bounds.x + parseFloat(line.left), right: bounds.right - parseFloat(line.right) },
          points: Array.from(el.children, item => {
            const box = item.getBoundingClientRect();
            const marker = getComputedStyle(item, '::after');
            const label = item.querySelector('time')!;
            const labelBox = label.getBoundingClientRect();
            const style = getComputedStyle(label);
            const range = document.createRange();
            range.selectNodeContents(label);
            const text = range.getBoundingClientRect();
            return {
              x: box.x, right: box.right, centerX: box.x + box.width / 2,
              markerY: box.y + parseFloat(marker.top) + parseFloat(marker.height) / 2,
              markerWidth: parseFloat(marker.width), slotWidth: box.width,
              label: { left: labelBox.left, right: labelBox.right, top: labelBox.top, bottom: labelBox.bottom },
              textFits: text.left >= labelBox.left - 0.5 && text.right <= labelBox.right + 0.5
                && text.top >= labelBox.top - 0.5 && text.bottom <= labelBox.bottom + 0.5,
              font: parseFloat(style.fontSize), whiteSpace: style.whiteSpace,
              unclipped: style.display !== 'none' && style.visibility === 'visible'
                && style.overflowX === 'visible' && style.overflowY === 'visible'
                && style.textOverflow !== 'ellipsis' && style.webkitLineClamp === 'none'
                && label.scrollWidth <= label.clientWidth && label.scrollHeight <= label.clientHeight,
            };
          }),
          fits: [el, el.parentElement!].every(node => {
            const style = getComputedStyle(node);
            return style.overflowX === 'visible' && style.overflowY === 'visible'
              && node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight;
          }),
        };
      });
      expect(layout.fits).toBe(true);
      expect(layout.left).toBeGreaterThanOrEqual(layout.contentLeft - 1);
      expect(layout.right).toBeLessThanOrEqual(layout.contentRight + 1);
      expect(layout.line).toMatchObject({ content: '""', height: '2px' });
      expect(layout.line.left).toBeCloseTo(layout.points[0].centerX, 1);
      expect(layout.line.right).toBeCloseTo(layout.points[count - 1].centerX, 1);
      for (let i = 0; i < count; i++) {
        const point = layout.points[i];
        expect(point.unclipped && point.textFits).toBe(true);
        expect(point.font).toBe(width <= 780 ? 12 : 14);
        expect(point.whiteSpace).toBe('nowrap');
        expect(point.markerY).toBeCloseTo(layout.line.y, 1);
        expect(point.markerWidth).toBeGreaterThan(0);
        expect(point.markerWidth).toBeLessThanOrEqual(point.slotWidth + 0.1);
        expect(point.label.left).toBeGreaterThanOrEqual(layout.left - 1);
        expect(point.label.right).toBeLessThanOrEqual(layout.right + 1);
        expect(point.label.top).toBeGreaterThanOrEqual(layout.top - 1);
        expect(point.label.bottom).toBeLessThanOrEqual(layout.bottom + 1);
        if (i > 0) expect(point.x).toBeCloseTo(layout.points[i - 1].right, 1);
        for (let j = 0; j < i; j++) {
          const other = layout.points[j].label;
          expect(point.label.right <= other.left || point.label.left >= other.right
            || point.label.bottom <= other.top || point.label.top >= other.bottom).toBe(true);
        }
        await expect(years.nth(i)).toBeVisible();
        await expect(years.nth(i)).toBeInViewport();
      }
      expect(await years.evaluateAll(nodes => nodes.every(node => /^\d{4}$/.test(node.getAttribute('datetime') ?? '')))).toBe(true);
      expect(await section.innerHTML()).not.toMatch(/Empresa confidencial|Cargo confidencial|2020-02-03|2021-04-05/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true);
      await section.screenshot({ path: testInfo.outputPath(`admission-years-${count}-${width}.png`), animations: 'disabled' });
    });
  }
}

for (const width of [375, 1440]) {
  test(`11 admissões no mesmo ano continuam sendo 11 entradas em ${width}px`, async ({ page, mock }) => {
    await page.setViewportSize({ width, height: 950 });
    mock.tables.experiences = [privateExperience];
    await page.route(periodsRpc, route => route.fulfill({ json: Array.from({ length: 11 }, (_, i) => ({
      start_year: 2020, end_year: 2021, is_current: false, summary: `Descrição de teste ${i}.`,
    })) }));
    await publicReady(page);
    const rail = page.getByRole('list', { name: 'Anos de admissão' });
    await expect(rail.getByRole('listitem')).toHaveCount(11);
    await expect(rail.locator('time')).toHaveText(Array(11).fill('2020'));
    await expect(rail).not.toContainText(/2021|Descrição/);
  });
}

test('rótulos de 40 admissões se reorganizam ao redimensionar mantendo o trilho único', async ({ page, mock }) => {
  mock.tables.experiences = [privateExperience];
  await page.route(periodsRpc, route => route.fulfill({ json: Array.from({ length: 40 }, (_, i) => ({
    start_year: 1950 + i, end_year: 1950 + i, is_current: false, summary: '',
  })) }));
  await publicReady(page);
  const rail = page.getByRole('list', { name: 'Anos de admissão' });
  for (const width of [375, 1440, 320, 1920]) {
    await page.setViewportSize({ width, height: 950 });
    await expect(rail.getByRole('listitem')).toHaveCount(40);
    await expect.poll(() => rail.evaluate(el => {
      const bounds = el.getBoundingClientRect();
      const labels = Array.from(el.querySelectorAll('time'), node => node.getBoundingClientRect());
      return el.scrollWidth <= el.clientWidth && labels.every((label, i) =>
        label.left >= bounds.left && label.right <= bounds.right && label.top >= bounds.top && label.bottom <= bounds.bottom
        && labels.slice(0, i).every(other => label.right <= other.left || label.left >= other.right || label.bottom <= other.top || label.top >= other.bottom));
    })).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('admissão única exibe só o ano inicial sem resumo, término ou controles', async ({ page, mock }) => {
  mock.tables.experiences = [privateExperience];
  await publicReady(page);
  const section = page.locator('#experiencias');
  const rail = section.getByRole('list', { name: 'Anos de admissão' });
  await expect(rail.getByRole('listitem')).toHaveCount(1);
  await expect(rail.locator('time')).toHaveText('2020');
  await expect(rail).not.toContainText(/2021|Resumo|Atual|Marco/);
  await expect(rail.locator('button, select, [tabindex]')).toHaveCount(0);
});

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
  await expect(section.locator('.experience-milestone time')).toHaveText('2020');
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

test('resposta mista descarta campos privados e registros inválidos antes de exibir admissões', async ({ page, mock }) => {
  mock.tables.experiences = [privateExperience];
  await page.route(periodsRpc, route => route.fulfill({ json: [
    { ...period, company: 'Empresa confidencial', description: 'Campo adicional descartado', start_date: '2020-02-03' }, period,
    { ...period, start_year: currentYear + 1 }, null, [period],
  ] }));
  await publicReady(page);
  await expect(page.locator('.experience-milestone')).toHaveCount(1);
  await expect(page.getByRole('list', { name: 'Anos de admissão' })).toBeVisible();
  await expect(page.locator('.experience-milestone time')).toHaveText('2020');
  await expect(page.locator('.experience-milestone-summary')).toHaveCount(0);
  expect(await page.locator('#experiencias').innerHTML()).not.toMatch(/confidencial|2020-02-03/);
});

for (const width of [375, 1440]) {
  test(`descrição do RPC não é renderizada e só o ano de admissão aparece em ${width}px`, async ({ page, mock }) => {
    await page.setViewportSize({ width, height: 950 });
    const summary = '<b>literal</b>\n' + '😀'.repeat(230);
    mock.tables.experiences = [{ ...privateExperience, description: summary }];
    await publicReady(page);
    const section = page.locator('#experiencias');
    await expect(section.locator('.experience-milestone-summary, b, select, button, [tabindex]')).toHaveCount(0);
    await expect(section.locator('.experience-milestone time')).toHaveText('2020');
    await expect(section).not.toContainText('literal');
    await expect(section).not.toContainText('😀');
    expect(await section.innerHTML()).not.toMatch(/Empresa confidencial|Cargo confidencial|2020-02-03|2021-04-05|2021/);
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
