import { shuffleItems } from '../src/lib/shuffle';
import { test, expect, publicReady } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

test('embaralhamento determinístico preserva os registros e não altera a origem', () => {
  const source = Object.freeze([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]);
  const order = shuffleItems(source, () => 0);
  expect(order.map(item => item.id)).toEqual(['b', 'c', 'd', 'a']);
  expect(shuffleItems(source, () => 0.999).map(item => item.id)).toEqual(['a', 'b', 'c', 'd']);
  expect(source.map(item => item.id)).toEqual(['a', 'b', 'c', 'd']);
  expect(order).not.toBe(source);
  expect(order[3]).toBe(source[0]);
  expect(shuffleItems([], () => { throw new Error('Empty input must not draw randomness'); })).toEqual([]);
  expect(shuffleItems(['only'], () => { throw new Error('One item must not draw randomness'); })).toEqual(['only']);
});

test('site usa a ordem aleatória sem alterar metades, resize, menu ou publicações', async ({ page, mock }) => {
  const template = mock.tables.tools[0];
  const names = ['React', 'Vite', 'Node.js', 'TypeScript', 'Git', 'Figma'];
  mock.tables.tools = names.map((name, index) => ({ ...template, id: `tool-${index}`, name, icon_name: name }));
  mock.tables.tools.push({ ...template, id: 'hidden', name: 'Oculto', is_published: false });

  // Control only the Fisher–Yates draws in this tiny page fixture. This proves
  // the live component actually shuffles, without probabilistic assertions.
  await page.addInitScript(() => { Math.random = () => 0; });
  await publicReady(page);
  const sequence = page.locator('.tools-sequence').first().locator('.tool-item');
  const labels = () => sequence.evaluateAll(items => items.map(item => item.getAttribute('aria-label')));
  const expected = [...names.slice(1), names[0]];
  await expect.poll(labels).toEqual(expected);
  for (const width of [375, 768, 1440, 2560, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(labels).toEqual(expected);
    const copies = await page.locator('.tools-sequence').evaluateAll(elements => elements.map(element =>
      [...element.querySelectorAll('.tool-item')].map(item => item.getAttribute('aria-label'))));
    expect(copies.length).toBeGreaterThanOrEqual(2);
    for (const copy of copies) expect(copy).toEqual(expected);
    await expect.poll(() => page.locator('.tools-group').evaluateAll(elements => elements.every(element =>
      element.getBoundingClientRect().width >= element.closest('.tools-marquee')!.clientWidth))).toBe(true);
  }
  const menu = page.getByRole('button', { name: 'Abrir menu', exact: true });
  await menu.click();
  await expect.poll(labels).toEqual(expected);
  await menu.click();
  await expect.poll(labels).toEqual(expected);
  await expect(page.locator('.tools-marquee [aria-label="Oculto"]')).toHaveCount(0);
  expect(mock.calls.filter(call => call.path === '/rest/v1/tools' && call.method !== 'GET')).toEqual([]);
});

test('novo carregamento consulta os conhecimentos novamente, sem perder nenhum', async ({ page, mock }) => {
  const template = mock.tables.tools[0];
  const names = ['React', 'Vite', 'Git'];
  mock.tables.tools = names.map((name, index) => ({ ...template, id: `tool-${index}`, name, icon_name: name }));
  await publicReady(page);
  await expect(page.locator('.tools-sequence').first().locator('.tool-item')).toHaveCount(names.length);
  const before = mock.calls.filter(call => call.path === '/rest/v1/tools').length;
  await page.reload();
  await expect(page.locator('.tools-sequence').first().locator('.tool-item')).toHaveCount(names.length);
  expect((await page.locator('.tools-sequence').first().locator('.tool-item').evaluateAll(items => items.map(item => item.getAttribute('aria-label')))).sort()).toEqual([...names].sort());
  expect(mock.calls.filter(call => call.path === '/rest/v1/tools')).toHaveLength(before + 1);
});
