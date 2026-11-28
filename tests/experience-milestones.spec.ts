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
  test(`todas ocultas mostram trilho único e detalhe selecionado sem dados privados em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 950 });
    mock.tables.experiences = [privateExperience, { ...privateExperience, id: 'current', start_date: '2022-06-07', end_date: null }];
    await publicReady(page);
    const section = page.locator('#experiencias');
    const group = section.getByRole('group', { name: 'Períodos da trajetória profissional' });
    const tabs = group.getByRole('tab');
    const panel = group.getByRole('tabpanel');
    const picker = group.getByRole('combobox', { name: 'Selecionar período' });
    await expect(tabs).toHaveCount(2);
    await expect(tabs.nth(0)).toHaveAccessibleName('Marco 1 de 2: 2020 — 2021');
    await expect(tabs.nth(1)).toHaveAccessibleName('Marco 2 de 2: 2022 — Atual');
    await expect(group.getByRole('tablist', { name: 'Períodos de experiência' })).toHaveAttribute('aria-orientation', 'horizontal');
    await expect(panel.locator('.experience-milestone-period')).toHaveText('2020 — 2021');
    await expect(panel.locator('.experience-milestone-summary')).toHaveText(privateExperience.description);
    await tabs.nth(1).click();
    await expect(panel).toHaveAccessibleName('Marco 2 de 2: 2022 — Atual');
    await expect(panel.locator('.experience-milestone-period')).toHaveText('2022 — Atual');
    await expect(picker).toHaveValue('1');
    await picker.selectOption('0');
    await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('.experience-milestone-period')).toHaveText('2020 — 2021');
    await expect(tabs.locator('.experience-milestone-label > span')).toHaveText(['2020', '2021', '2022', 'Atual']);
    for (const label of await tabs.locator('.experience-milestone-label').all()) {
      await expect(label).toBeVisible();
      await expect(label).toHaveCSS('font-size', '14px');
    }
    await expect(section.locator('.experience-highlight')).toBeVisible();
    await expect(section.locator('.experience-entry, details, .experience-description')).toHaveCount(0);
    await expect(section).not.toContainText('confidencial');
    expect(await section.locator('time').evaluateAll(items => items.every(item => /^\d{4}$/.test(item.getAttribute('datetime') ?? '')))).toBe(true);
    expect(await section.innerHTML()).not.toMatch(/2020-02-03|2021-04-05|2022-06-07/);
    const boxes = await tabs.evaluateAll(items => items.map(item => ({ x: item.getBoundingClientRect().x, y: item.getBoundingClientRect().y })));
    expect(boxes[1].x).toBeGreaterThan(boxes[0].x);
    expect(boxes[1].y).toBe(boxes[0].y);
    expect(await group.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true);
    await section.screenshot({ path: testInfo.outputPath(`milestones-single-row-${width}.png`), animations: 'disabled' });
  });
}

for (const count of [11, 20]) {
  for (const width of [320, 375, 768, 1440, 1920]) {
    test(`${count} marcos em trilho único sem cortes, com clique, teclado e select em ${width}px`, async ({ page, mock }, testInfo) => {
      await page.setViewportSize({ width, height: 950 });
      mock.tables.experiences = [privateExperience];
      const periods = Array.from({ length: count }, (_, i) => ({
        start_year: 1980 + i, end_year: 1981 + i, is_current: false,
        summary: `Resumo de teste ${i + 1}: <b>literal</b>\n${'😀'.repeat(40)}${'PalavraSemEspacos'.repeat(20)}`,
      }));
      await page.route(periodsRpc, route => route.fulfill({ json: [...periods].reverse() }));
      await publicReady(page);
      const section = page.locator('#experiencias');
      const group = section.getByRole('group', { name: 'Períodos da trajetória profissional' });
      const rail = group.getByRole('tablist', { name: 'Períodos de experiência' });
      const tabs = rail.getByRole('tab');
      const panel = group.getByRole('tabpanel');
      const picker = group.getByRole('combobox', { name: 'Selecionar período' });
      const names = periods.map((p, i) => `Marco ${i + 1} de ${count}: ${p.start_year} — ${p.end_year}`);
      const summaries = periods.map(p => Array.from(p.summary).slice(0, 220).join(''));
      await expect(tabs).toHaveCount(count);
      await expect(tabs.locator('.experience-milestone-number')).toHaveText(periods.map((_, i) => String(i + 1)));
      await expect(picker.locator('option')).toHaveText(names);
      await expect(panel).toHaveCount(1);
      await expect(section.locator('.experience-entry, b, script, details')).toHaveCount(0);
      await expect(section.locator('.experience-highlight')).toBeVisible();
      await rail.scrollIntoViewIfNeeded();

      // Every point stays on the same rail, with legible numbers and no clipping.
      const layout = await rail.evaluate(el => {
        const bounds = el.getBoundingClientRect();
        const content = el.closest('.experience-content')!.getBoundingClientRect();
        const line = getComputedStyle(el, '::before');
        return {
          left: bounds.left, right: bounds.right, bottom: bounds.bottom, contentLeft: content.left, contentRight: content.right,
          line: { content: line.content, height: line.height, y: bounds.y + parseFloat(line.top) + 1,
            left: bounds.x + parseFloat(line.left), right: bounds.right - parseFloat(line.right) },
          points: Array.from(el.children, tab => {
            const box = tab.getBoundingClientRect();
            const dot = tab.querySelector('.experience-milestone-dot')!.getBoundingClientRect();
            const number = tab.querySelector('.experience-milestone-number')!;
            const label = tab.querySelector('.experience-milestone-label')!;
            const labelStyle = getComputedStyle(label);
            const labelShown = labelStyle.display !== 'none';
            const numberShown = getComputedStyle(number).display !== 'none';
            const range = document.createRange();
            range.selectNodeContents(labelShown ? label : number);
            const text = range.getBoundingClientRect();
            return {
              x: box.x, y: box.y, right: box.right, bottom: box.bottom, width: box.width,
              dot: { x: dot.x, right: dot.right, centerX: dot.x + dot.width / 2, centerY: dot.y + dot.height / 2 },
              textFits: (!labelShown && !numberShown) || (text.left >= box.left - 0.5 && text.right <= box.right + 0.5),
              visibleFont: parseFloat(getComputedStyle(labelShown ? label : number).fontSize),
              numberShown,
              labelShown, labelFits: label.scrollWidth <= label.clientWidth,
              fits: tab.scrollWidth <= tab.clientWidth && tab.scrollHeight <= tab.clientHeight,
            };
          }),
          unclipped: [el, el.parentElement!, ...el.children].every(node => {
            const style = getComputedStyle(node);
            return style.overflowX === 'visible' && style.overflowY === 'visible'
              && node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight;
          }),
        };
      });
      expect(layout.unclipped).toBe(true);
      expect(layout.left).toBeGreaterThanOrEqual(layout.contentLeft);
      expect(layout.right).toBeLessThanOrEqual(layout.contentRight + 1);
      expect(new Set(layout.points.map(point => point.y)).size).toBe(1);
      expect(layout.line).toMatchObject({ content: '""', height: '2px' });
      expect(layout.line.left).toBeCloseTo(layout.points[0].dot.centerX, 1);
      expect(layout.line.right).toBeCloseTo(layout.points[count - 1].dot.centerX, 1);
      for (let i = 0; i < count; i++) {
        const point = layout.points[i];
        expect(point.fits && point.textFits).toBe(true);
        expect(point.visibleFont).toBe(point.labelShown ? 14 : 12);
        expect(point.x).toBeGreaterThanOrEqual(layout.left - 1);
        expect(point.right).toBeLessThanOrEqual(layout.right + 1);
        expect(point.dot.x).toBeGreaterThanOrEqual(point.x - 1);
        expect(point.dot.right).toBeLessThanOrEqual(point.right + 1);
        expect(point.dot.centerY).toBeCloseTo(layout.line.y, 1);
        expect(point.labelShown).toBe(point.width >= 72);
        expect(point.numberShown).toBe(!point.labelShown && point.width >= 16);
        if (point.labelShown) expect(point.labelFits).toBe(true);
        if (i > 0) expect(point.x).toBeCloseTo(layout.points[i - 1].right, 1);
        await expect(tabs.nth(i)).toBeVisible();
        await expect(tabs.nth(i)).toBeInViewport();
        await expect(tabs.nth(i)).toHaveAccessibleName(names[i]);
        await tabs.nth(i).click();
        await expect(panel.locator('.experience-milestone-period')).toHaveText(`${periods[i].start_year} — ${periods[i].end_year}`);
        await expect(panel.locator('.experience-milestone-summary')).toHaveText(summaries[i]);
        await expect(picker).toHaveValue(String(i));
      }
      expect((await picker.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await picker.boundingBox())!.width).toBeGreaterThanOrEqual(44);
      await tabs.last().focus();
      await page.keyboard.press('ArrowRight');
      await expect(tabs.first()).toBeFocused();
      await page.keyboard.press('ArrowLeft');
      await expect(tabs.last()).toBeFocused();
      await page.keyboard.press('Home');
      for (let i = 0; i < count; i++) {
        if (i > 0) await page.keyboard.press('ArrowRight');
        await expect(tabs.nth(i)).toBeFocused();
        await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true');
        await expect(panel).toHaveAccessibleName(names[i]);
        await expect(panel.locator('.experience-milestone-summary')).toHaveText(summaries[i]);
        await expect(picker).toHaveValue(String(i));
        await expect(rail.locator('[tabindex="0"]')).toHaveCount(1);
        await expect(panel).toHaveAttribute('aria-labelledby', (await tabs.nth(i).getAttribute('id'))!);
      }
      await page.keyboard.press('Home');
      await expect(tabs.first()).toBeFocused();
      await page.keyboard.press('End');
      await expect(tabs.last()).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(picker).toBeFocused();
      for (let i = 0; i < count; i++) {
        await picker.selectOption(String(i));
        await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true');
        await expect(panel.locator('.experience-milestone-summary')).toHaveText(summaries[i]);
      }
      await picker.focus();
      await page.keyboard.press('ArrowUp');
      await expect(picker).toHaveValue(String(count - 2));
      await expect(panel).toHaveAccessibleName(names[count - 2]);
      await picker.selectOption(String(count - 1));
      expect(await panel.locator('p').evaluateAll(nodes => nodes.every(node => {
        const style = getComputedStyle(node);
        return node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight
          && style.overflowX === 'visible' && style.overflowY === 'visible' && style.webkitLineClamp === 'none';
      }))).toBe(true);
      expect(await panel.evaluate(el => el.getBoundingClientRect().top >= el.parentElement!.querySelector('[role="tablist"]')!.getBoundingClientRect().bottom)).toBe(true);
      expect(await group.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
      expect(await section.innerHTML()).not.toMatch(/Empresa confidencial|Cargo confidencial|2020-02-03|2021-04-05/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true);
      await section.screenshot({ path: testInfo.outputPath(`milestones-single-row-${count}-${width}.png`), animations: 'disabled' });
    });
  }
}

test('trilho denso mantém todos os 40 períodos no select sem sobrepor números', async ({ page, mock }) => {
  await page.setViewportSize({ width: 320, height: 950 });
  mock.tables.experiences = [privateExperience];
  await page.route(periodsRpc, route => route.fulfill({ json: Array.from({ length: 40 }, (_, i) => ({
    start_year: 1950 + i, end_year: 1950 + i, is_current: false, summary: `Resumo de teste ${i + 1}.`,
  })) }));
  await publicReady(page);
  const section = page.locator('#experiencias');
  const tabs = section.getByRole('tab');
  const picker = section.getByRole('combobox', { name: 'Selecionar período' });
  await expect(tabs).toHaveCount(40);
  await expect(picker.locator('option')).toHaveCount(40);
  for (const tab of await tabs.all()) {
    await expect(tab).toBeVisible();
    await expect(tab.locator('.experience-milestone-number')).toBeHidden();
  }
  await picker.selectOption('39');
  await expect(section.getByRole('tabpanel')).toHaveAccessibleName('Marco 40 de 40: 1989');
  await expect(section.locator('.experience-milestone-summary')).toHaveText('Resumo de teste 40.');
  expect(await section.locator('.experience-milestones, .experience-milestone').evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true);
});

test('marco único mantém anos, resumo e controles estáveis sem dados privados', async ({ page, mock }) => {
  mock.tables.experiences = [privateExperience];
  await publicReady(page);
  const section = page.locator('#experiencias');
  const tab = section.getByRole('tab');
  const panel = section.getByRole('tabpanel');
  await expect(tab).toHaveCount(1);
  await expect(panel.locator('.experience-milestone-summary')).toHaveText(privateExperience.description);
  await tab.focus();
  for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', 'Space']) {
    await page.keyboard.press(key);
    await expect(tab).toBeFocused();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('.experience-milestone-period')).toHaveText('2020 — 2021');
  }
  const picker = section.getByRole('combobox', { name: 'Selecionar período' });
  await expect(picker.locator('option')).toHaveCount(1);
  await expect(picker).toHaveValue('0');
  await expect(section.locator('time')).toHaveText(['2020', '2021']);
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
  await expect(page.locator('.experience-milestone')).toHaveCount(1);
  await expect(page.getByRole('tab')).toHaveAccessibleName('Marco 1 de 1: 2020 — 2021');
  await expect(page.locator('.experience-milestone-period')).toHaveText('2020 — 2021');
  await expect(page.locator('.experience-milestone-summary')).toHaveCount(0);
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
