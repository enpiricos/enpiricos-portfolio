import { test, expect, login, publicReady } from './fixtures/supabase';
import { defaultSectionOrder } from '../src/lib/siteOrder';
import { defaultProcessSteps, processStepLimits, resolveProcessSteps } from '../src/lib/processSteps';

test.use({ trace: 'off' });
test.setTimeout(90_000);

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

const stepTitles = ['Diagnóstico', 'Planejamento', 'Construção', 'Validação e evolução'];

for (const [width, columns] of [[375, 1], [768, 2], [1440, 4]]) {
  test(`processo em ${width}px: quatro etapas, ${columns} colunas e conteúdo salvo`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    mock.tables.site_content[0].process_title = 'Clareza antes do código.';
    mock.tables.site_content[0].process_text = 'Um processo simples para transformar problemas complexos em produtos que funcionam.';
    const before = structuredClone(mock.tables);
    await publicReady(page);
    const section = page.locator('section#processo');
    await expect(section).toHaveCount(1);
    await expect(section).toHaveClass('process page-section');
    await expect(section).toHaveAttribute('aria-labelledby', 'processo-heading');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText(String(before.site_content[0].process_title));
    await expect(section.locator('.process-description')).toHaveText(String(before.site_content[0].process_text));
    const list = section.getByRole('list', { name: 'Etapas do processo' });
    await expect(list).toHaveJSProperty('tagName', 'OL');
    const stages = list.getByRole('listitem');
    await expect(stages).toHaveCount(4);
    await expect(stages.locator('h3')).toHaveText(stepTitles);
    await expect(stages.locator('.process-stage-number')).toHaveText(['01', '02', '03', '04']);
    await expect(stages.locator('svg[aria-hidden="true"]')).toHaveCount(4);
    await expect(stages.locator('.process-stage-delivery')).toHaveText([
      'EntregaProblema definido e requisitos mapeados.',
      'EntregaPlano de entregas e critérios de aceite.',
      'EntregaVersões funcionais para revisão.',
      'EntregaEntrega validada e melhorias priorizadas.',
    ]);
    const geometry = await list.evaluate(element => {
      const boxes = Array.from(element.children, child => child.getBoundingClientRect());
      const section = element.closest('section')!;
      const styles = getComputedStyle(section);
      return {
        boxes: boxes.map(box => ({ x: box.x, y: box.y, right: box.right, bottom: box.bottom })),
        width: element.getBoundingClientRect().width,
        available: section.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight),
        overflow: [element, ...element.querySelectorAll('li, h3, p')].some(node => node.scrollWidth > node.clientWidth + 1),
      };
    });
    expect(Math.abs(geometry.width - geometry.available)).toBeLessThan(1);
    expect(geometry.overflow).toBe(false);
    for (const [index, box] of geometry.boxes.entries()) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
      if (index < columns) expect(Math.abs(box.y - geometry.boxes[0].y)).toBeLessThan(1);
      if (index >= columns) expect(box.y).toBeGreaterThanOrEqual(geometry.boxes[index - columns].bottom);
      if (index % columns > 0) expect(box.x).toBeGreaterThan(geometry.boxes[index - 1].right);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await section.screenshot({ path: testInfo.outputPath(`process-${width}.png`), animations: 'disabled' });
    expect(mock.tables).toEqual(before);
    expect(mock.calls.filter(call => call.path.startsWith('/rest/v1/') && !['GET', 'OPTIONS'].includes(call.method) && !call.path.includes('/rpc/'))).toEqual([]);
  });
}

test('processo preserva título/texto literais do admin após salvar e recarregar', async ({ page, mock }) => {
  const title = 'Processo <b>definido por mim</b>';
  const text = 'Dados, regras e integrações.\n\n<script>window.processInjected = true</script>\nTexto salvo & preservado.';
  const before = structuredClone(mock.tables.site_content[0]);
  await login(page);
  await page.getByRole('button', { name: 'Processos', exact: true }).click();
  const manager = page.getByRole('region', { name: 'Gerenciar processos' });
  await manager.getByRole('textbox', { name: 'Título dos processos', exact: true }).fill(title);
  await manager.getByRole('textbox', { name: 'Introdução dos processos', exact: true }).fill(text);
  await manager.getByRole('button', { name: 'Salvar processos', exact: true }).click();
  await expect(page.getByText('Processos salvos.', { exact: true })).toBeVisible();
  expect(mock.tables.site_content[0]).toEqual({ ...before, process_title: title, process_text: text });
  await page.reload();
  await page.getByRole('button', { name: 'Processos', exact: true }).click();
  await expect(manager.getByRole('textbox', { name: 'Título dos processos', exact: true })).toHaveValue(title);
  await expect(manager.getByRole('textbox', { name: 'Introdução dos processos', exact: true })).toHaveValue(text);
  await publicReady(page);
  await page.reload();
  const section = page.locator('#processo');
  await expect(section.locator('h2')).toHaveText(title);
  expect(await section.locator('.process-description').textContent()).toBe(text);
  await expect(section.locator('.process-description')).toHaveCSS('white-space', 'pre-wrap');
  await expect(section.locator('h2 b, script')).toHaveCount(0);
  expect(await page.evaluate(() => Reflect.get(window, 'processInjected'))).toBeUndefined();
});

test('normalização aceita somente dados próprios válidos, limita etapas e preserva vazio', () => {
  expect(resolveProcessSteps(null)).toEqual(defaultProcessSteps);
  expect(resolveProcessSteps(undefined)).toEqual(defaultProcessSteps);
  expect(resolveProcessSteps([])).toEqual([]);
  expect(resolveProcessSteps({ steps: defaultProcessSteps })).toEqual([]);
  const copy = resolveProcessSteps(null);
  copy[0].title = 'Alterado somente na cópia';
  expect(defaultProcessSteps[0].title).toBe('Diagnóstico');
  const valid = { ...defaultProcessSteps[0], title: '<img src=x onerror=alert(1)>', text: 'Texto\ncom quebras', extra: '<script>não copiar</script>' };
  const inherited = Object.create(defaultProcessSteps[0]);
  const accessor = { ...defaultProcessSteps[0], id: 'accessor' };
  Object.defineProperty(accessor, 'title', { get() { throw new Error('Não deve avaliar getters'); } });
  const invalid = [inherited, accessor, null, [], { ...valid, id: 'bad icon', icon: 'search' },
    { ...valid, id: 'proto', icon: '__proto__' }, { ...valid, id: 'constructor', icon: 'constructor' },
    { ...valid, id: 'html', icon: '<svg onload=alert(1)>' }, { ...valid, id: 'blank', title: '  ' },
    { ...valid, id: 'too-long', text: 'x'.repeat(processStepLimits.text + 1) },
    { ...valid, id: 'wrong-flag', is_published: 'true' }];
  expect(resolveProcessSteps([...invalid, valid, valid])).toEqual([{ ...defaultProcessSteps[0], title: valid.title, text: valid.text }]);
  const inheritedArray = Array(1);
  Object.setPrototypeOf(inheritedArray, { 0: valid });
  expect(resolveProcessSteps(inheritedArray)).toEqual([]);
  expect(resolveProcessSteps(Array.from({ length: 20 }, (_, index) => ({ ...valid, id: `phase-${index}` })))).toHaveLength(12);
});

for (const count of [1, 2]) {
  test(`processo com ${count} etapa(s) ocupa o grid disponível e respeita ícones/texto`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    const steps = defaultProcessSteps.slice(0, count).map((step, index) => ({ ...step, title: `Fase ${index} <b>literal</b>`, text: 'Linha um\nLinha dois' })).reverse();
    mock.tables.site_content[0].process_steps = [...steps, { ...defaultProcessSteps[3], is_published: false }];
    await publicReady(page);
    const list = page.locator('#processo .process-stages');
    await expect(list.locator('li h3')).toHaveText(steps.map(step => step.title));
    await expect(list.locator('li')).toHaveCount(count);
    await expect(list.locator('h3 b, script')).toHaveCount(0);
    // auto-fit retains collapsed 0px tracks in the computed CSS serialization.
    const layout = await list.evaluate(element => ({ columns: getComputedStyle(element).gridTemplateColumns.split(' ').filter(track => parseFloat(track) > 1).length, width: element.clientWidth, cards: Array.from(element.children, child => child.getBoundingClientRect().width) }));
    expect(layout.columns).toBe(count);
    expect(layout.cards[0]).toBeGreaterThan(layout.width / count - 20);
    await page.locator('#processo').screenshot({ path: testInfo.outputPath(`process-${count}-cards.png`), animations: 'disabled' });
  });
}

for (const mode of ['empty', 'hidden', 'null', 'invalid'] as const) {
  test(`processo normaliza etapas ${mode} sem ressuscitar defaults indevidos`, async ({ page, mock }) => {
    mock.tables.site_content[0].process_steps = mode === 'empty' ? [] : mode === 'hidden' ? defaultProcessSteps.map(step => ({ ...step, is_published: false })) : mode === 'null' ? null : [{ ...defaultProcessSteps[0], icon: 'constructor' }];
    await publicReady(page);
    await expect(page.locator('#processo h2')).toHaveText('Processo E2E');
    await expect(page.locator('#processo .process-stage')).toHaveCount(mode === 'null' ? 4 : 0);
    if (mode !== 'null') await expect(page.locator('#processo ol')).toHaveCount(0);
  });
}

test('ProcessSection recebe id no main e respeita ordem salva no DOM e menu sem kicker', async ({ page, mock }) => {
  mock.tables.site_content[0].sections_order = ['processo', ...defaultSectionOrder.filter(id => id !== 'processo')];
  await publicReady(page);
  const visibleOrder = (mock.tables.site_content[0].sections_order as string[]).filter(id => !['formacao', 'clientes', 'experiencias'].includes(id));
  expect(await page.locator('main > [id]').evaluateAll(elements => elements.map(element => element.id))).toEqual(visibleOrder);
  await expect(page.locator('#processo .process-kicker, #processo .section-kicker')).toHaveCount(0);
  expect(await page.locator('.nav-links a').evaluateAll(elements => elements.map(element => element.getAttribute('href')))).toEqual(visibleOrder.filter(id => !['apresentacao', 'conhecimentos'].includes(id)).map(id => `#${id}`));
  mock.tables.site_content[0].sections_order = ['contato', ...defaultSectionOrder.filter(id => id !== 'contato')];
  await page.reload();
  const after = (mock.tables.site_content[0].sections_order as string[]).filter(id => !['formacao', 'clientes', 'experiencias'].includes(id));
  await expect.poll(() => page.locator('main > [id]').evaluateAll(elements => elements.map(element => element.id))).toEqual(after);
  await expect(page.locator('#processo')).toHaveCount(1);
  await expect(page.locator('#processo .process-kicker, #processo .section-kicker')).toHaveCount(0);
});
