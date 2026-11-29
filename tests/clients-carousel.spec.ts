import type { Page } from '@playwright/test';
import { test, expect, login, publicReady, SUPABASE_URL, type Row } from './fixtures/supabase';

// Run only after shared integration is ready: E2E_PORT=4240, --workers=1
// --trace=off --output=tests/.artifacts/clients-carousel-4240.
test.use({ trace: 'off' });
test.describe.configure({ mode: 'default' });

const logo = (tall = false) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tall ? '40 120' : '240 60'}"><path fill="#e23445" d="M0 0h240v120H0z"/><path fill="#0072cc" d="M8 8h24v40H8z"/></svg>`,
)}`;
const client = (overrides: Row = {}): Row => ({
  id: 'carousel-client', name: 'Cliente da faixa', description: 'Descrição preservada e acessível.',
  website: 'https://example.test/client', allow_click: false, logo_url: logo(),
  is_published: true, sort_order: 0, created_at: '2026-01-01T00:00:00Z', ...overrides,
});
const track = (page: Page) => page.locator('#clientes .clients-track');
const carousel = (page: Page) => page.locator('#clientes .clients-carousel');
const original = (page: Page) => page.locator('#clientes .clients-original');
const editor = (page: Page) => page.getByRole('dialog');
const permission = (page: Page) => editor(page).getByRole('switch', { name: 'Permitir abrir o site do cliente', exact: true });
const save = (page: Page) => editor(page).getByRole('button', { name: 'Salvar alterações', exact: true }).click();
async function clientsTab(page: Page) {
  await page.getByRole('navigation', { name: 'Administração' }).getByRole('button', { name: 'Clientes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Novo cliente', exact: true })).toBeEnabled();
}
async function ready(page: Page) {
  await publicReady(page);
  await expect(track(page)).toHaveAttribute('data-ready', 'true');
  await page.mouse.move(0, 0);
}
async function seek(page: Page, fraction: number) {
  await track(page).evaluate((element, position) => {
    const animation = element.getAnimations()[0];
    if (!animation) throw new Error('A faixa não criou a animação contínua.');
    animation.pause();
    animation.currentTime = Number(animation.effect!.getTiming().duration) * position;
  }, fraction);
}
async function settleAnimationFrames(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const width of [375, 768, 1440, 1920]) {
  test(`faixa ocupa toda a seção, título central e degradês sem bloquear interação em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    mock.tables.clients.push(client({ allow_click: true }));
    await ready(page);
    const layout = await page.locator('#clientes').evaluate(section => {
      const box = section.getBoundingClientRect();
      const style = getComputedStyle(section);
      const viewport = section.querySelector('.clients-carousel-viewport')!;
      const band = viewport.getBoundingClientRect();
      const heading = section.querySelector('h2')!.getBoundingClientRect();
      const contentLeft = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
      const contentRight = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
      return { left: band.left, right: band.right, contentLeft, contentRight,
        headingCenter: heading.left + heading.width / 2,
        gradients: ['::before', '::after'].map(pseudo => {
          const gradient = getComputedStyle(viewport, pseudo);
          return { content: gradient.content, display: gradient.display, width: parseFloat(gradient.width),
            pointerEvents: gradient.pointerEvents, background: gradient.backgroundImage };
        }) };
    });
    expect(Math.abs(layout.left - layout.contentLeft)).toBeLessThan(1);
    expect(Math.abs(layout.right - layout.contentRight)).toBeLessThan(1);
    expect(Math.abs(layout.headingCenter - (layout.contentLeft + layout.contentRight) / 2)).toBeLessThan(1);
    for (const gradient of layout.gradients) {
      expect(gradient.content).not.toBe('none');
      expect(gradient.display).not.toBe('none');
      expect(gradient.width).toBeGreaterThanOrEqual(48);
      expect(gradient.pointerEvents).toBe('none');
      expect(gradient.background).toContain('linear-gradient');
    }
    await expect(page.locator('#clientes button, #clientes [role="button"]')).toHaveCount(0);
    await expect(page.locator('#clientes .section-kicker')).toHaveCount(0);
    await expect(page.locator('#clientes').getByText('/ clientes', { exact: true })).toHaveCount(0);
    await expect(page.locator('#clientes h2')).toHaveCSS('text-align', 'center');
    await expect(page.locator('#clientes .clients-cycle')).toHaveCount(2);
    await expect(original(page)).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    if (width === 375 || width === 1920) {
      await page.locator('#clientes img').evaluateAll(images => Promise.all(images.map(image => (image as HTMLImageElement).decode())));
      await page.locator('#clientes').screenshot({ path: testInfo.outputPath(`clients-full-width-${width}.png`) });
    }
  });
}

test('logo de cópia sob o degradê lateral continua clicável e fora do Tab', async ({ page, mock, context }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  mock.tables.clients.push(client({ allow_click: true }));
  await context.route('https://example.test/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Destino simulado</p>' }));
  await ready(page);
  await seek(page, 0);
  await track(page).evaluate(element => {
    const viewport = element.parentElement!.getBoundingClientRect();
    const copy = element.querySelector('.clients-cycle .clients-duplicate a')!.getBoundingClientRect();
    const animation = element.getAnimations()[0];
    const distance = parseFloat((element as HTMLElement).style.getPropertyValue('--clients-cycle-width'));
    animation.currentTime = Number(animation.effect!.getTiming().duration) * (copy.left - viewport.left - 8) / distance;
  });
  const copy = page.locator('#clientes .clients-cycle').first().locator('.clients-duplicate a').first();
  await expect(copy).toHaveAttribute('tabindex', '-1');
  const frame = (await page.locator('#clientes .clients-carousel-viewport').boundingBox())!;
  const box = (await copy.boundingBox())!;
  expect(box.x - frame.x).toBeGreaterThanOrEqual(7);
  expect(box.x - frame.x).toBeLessThanOrEqual(9);
  const popupPromise = page.waitForEvent('popup');
  await copy.click({ position: { x: 12, y: box.height / 2 } });
  const popup = await popupPromise;
  await expect.poll(() => popup.url()).toBe('https://example.test/client');
  await popup.close();
});

for (const width of [375, 1920]) {
  test(`logos proporcionais, preto e branco, descrição acessível e permissão explícita em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    mock.tables.clients.push(
      client({ id: 'allowed', name: 'Permitido', allow_click: true }),
      client({ id: 'denied', name: 'Sem permissão', logo_url: logo(true) }),
      client({ id: 'legacy', name: 'Legado', allow_click: undefined }),
      client({ id: 'empty', name: 'Sem endereço', allow_click: true, website: '' }),
      client({ id: 'unsafe', name: 'Inválido', allow_click: true, website: 'javascript:alert(1)' }),
      client({ id: 'fallback', name: 'Nome sem logo', logo_url: '' }),
      client({ id: 'hidden', name: 'Cliente oculto', is_published: false }),
    );
    await ready(page);
    await expect(original(page).locator('.client-card')).toHaveCount(6);
    await expect(page.locator('#clientes').getByRole('list', { name: 'Clientes', exact: true })).toHaveCount(1);
    await expect(page.locator('#clientes').getByRole('link')).toHaveCount(1);
    await expect(original(page).getByRole('link')).toHaveAttribute('href', 'https://example.test/client');
    await expect(original(page).getByRole('link')).toHaveAttribute('target', '_blank');
    await expect(original(page).getByRole('link')).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(original(page).locator('.client-caption')).toHaveCount(6);
    await expect(original(page).locator('.client-caption').first()).toContainText('Descrição preservada e acessível.');
    await expect(page.locator('#clientes')).not.toContainText('Cliente oculto');
    await expect(original(page).locator('.client-name-fallback')).toHaveText('Nome sem logo');
    for (const image of await original(page).locator('img').all()) {
      expect(await image.evaluate(async (element: HTMLImageElement) => { await element.decode(); return element.naturalWidth > 0; })).toBe(true);
      await expect(image).toHaveCSS('object-fit', 'contain');
      await expect(image).toHaveCSS('filter', 'grayscale(1)');
      await expect(image).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      expect((await image.boundingBox())!.height).toBeLessThanOrEqual(44.1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await carousel(page).screenshot({ path: testInfo.outputPath(`carousel-${width}.png`) });
    const query = new URLSearchParams(mock.calls.filter(call => call.path === '/rest/v1/clients' && call.method === 'GET').at(-1)!.query);
    expect(query.get('select')?.split(',')).toContain('allow_click');
    expect(mock.calls.filter(call => call.path === '/rest/v1/clients' && call.method !== 'GET')).toHaveLength(0);
  });
}

for (const count of [1, 2]) {
  test(`ciclo cobre 1920px sem lacuna com ${count} logo(s), inclusive perto da emenda`, async ({ page, mock }) => {
    await page.setViewportSize({ width: 1920, height: 1000 });
    mock.tables.clients.push(...Array.from({ length: count }, (_, index) => client({ id: `few-${index}` })));
    await ready(page);
    for (const phase of [0, 0.25, 0.9, 0.99999, 1.00001]) {
      await seek(page, phase);
      const geometry = await carousel(page).evaluate(element => {
        const viewport = element.querySelector('.clients-carousel-viewport')!.getBoundingClientRect();
        const cycles = [...element.querySelectorAll('.clients-cycle')].map(item => item.getBoundingClientRect());
        const lists = [...element.querySelectorAll('.clients-cycle > ul')].map(item => item.getBoundingClientRect().width);
        return { viewport: { left: viewport.left, right: viewport.right, width: viewport.width },
          cycles: cycles.map(item => ({ left: item.left, right: item.right, width: item.width })), lists };
      });
      expect(geometry.cycles[0].width).toBeGreaterThanOrEqual(geometry.viewport.width);
      expect(Math.abs(geometry.cycles[0].width - geometry.cycles[1].width)).toBeLessThan(0.1);
      expect(Math.abs(geometry.cycles[0].right - geometry.cycles[1].left)).toBeLessThan(0.1);
      expect(geometry.cycles[0].left).toBeLessThanOrEqual(geometry.viewport.left + 1);
      expect(geometry.cycles[1].right).toBeGreaterThanOrEqual(geometry.viewport.right - 1);
      expect(Math.max(...geometry.lists) - Math.min(...geometry.lists)).toBeLessThan(0.1);
    }
    await expect(page.locator('#clientes .clients-duplicate a:not([tabindex="-1"])')).toHaveCount(0);
  });
}

test('ResizeObserver recalcula as repetições ao crescer e diminuir a janela', async ({ page, mock }) => {
  mock.tables.clients.push(client());
  await page.setViewportSize({ width: 375, height: 900 });
  await ready(page);
  const initial = await page.locator('#clientes .clients-cycle').first().locator('ul').count();
  for (const width of [1920, 768, 320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => carousel(page).evaluate(element => {
      const viewport = element.querySelector('.clients-carousel-viewport')!.getBoundingClientRect().width;
      const cycle = element.querySelector('.clients-cycle')!.getBoundingClientRect().width;
      return cycle >= viewport && cycle - viewport < element.querySelector('.clients-original')!.getBoundingClientRect().width + 1;
    })).toBe(true);
    if (width === 1920) expect(await page.locator('#clientes .clients-cycle').first().locator('ul').count()).toBeGreaterThan(initial);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
});

test('aproximar o mouse de toda a área pausa a faixa; somente a logo apontada fica colorida', async ({ page, mock }) => {
  mock.tables.clients.push(client({ id: 'hover-one' }), client({ id: 'hover-two', logo_url: logo(true) }));
  await ready(page);
  await expect(track(page)).toHaveCSS('animation-play-state', 'running');
  await carousel(page).hover({ position: { x: 2, y: 2 } });
  await expect(track(page)).toHaveCSS('animation-play-state', 'paused');
  await settleAnimationFrames(page);
  const before = await track(page).evaluate(element => getComputedStyle(element).transform);
  await page.waitForTimeout(150);
  expect(await track(page).evaluate(element => getComputedStyle(element).transform)).toBe(before);
  const images = original(page).locator('img');
  await images.first().hover();
  await expect(images.first()).toHaveCSS('filter', 'grayscale(0)');
  await expect(images.nth(1)).toHaveCSS('filter', 'grayscale(1)');
  await page.mouse.move(0, 0);
  await expect(track(page)).toHaveCSS('animation-play-state', 'running');
  await expect(images.first()).toHaveCSS('filter', 'grayscale(1)');
});

test('Tab visita somente os links originais visíveis e foco pausa a faixa sem botão', async ({ page, mock }) => {
  mock.tables.clients.push(...Array.from({ length: 12 }, (_, index) => client({ id: `keyboard-${index}`, name: `Cliente ${index}`, allow_click: true })));
  await page.setViewportSize({ width: 375, height: 1000 });
  await ready(page);
  await expect(page.locator('#clientes').getByRole('button')).toHaveCount(0);
  const anchors = await original(page).locator('a').all();
  await page.getByRole('group', { name: 'Faixa de clientes', exact: true }).focus();
  await expect(track(page)).toHaveCSS('animation-play-state', 'paused');
  await seek(page, 0.9);
  for (const anchor of anchors) {
    await page.keyboard.press('Tab');
    await expect(anchor).toBeFocused();
    await expect(track(page)).toHaveCSS('animation-name', 'none');
    await expect(anchor.locator('img')).toHaveCSS('filter', 'grayscale(0)');
    const box = (await anchor.boundingBox())!;
    const viewport = (await page.locator('#clientes .clients-carousel-viewport').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(viewport.x - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.x + viewport.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.y + viewport.height + 1);
    await expect(track(page)).toHaveCSS('animation-name', 'none');
  }
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('.clients-track')))).toBe(false);
});

test('cópia visível abre o endereço permitido após avançar o loop, sem adicionar foco duplicado', async ({ page, mock, context }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  mock.tables.clients.push(client({ allow_click: true }));
  await context.route('https://example.test/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Destino simulado</p>' }));
  await ready(page);
  await seek(page, 0.9);
  const viewport = (await page.locator('#clientes .clients-carousel-viewport').boundingBox())!;
  const copies = await page.locator('#clientes .clients-duplicate a').all();
  let visibleCopy: (typeof copies)[number] | undefined;
  for (const copy of copies) {
    const box = await copy.boundingBox();
    if (box && box.x >= viewport.x && box.x + box.width <= viewport.x + viewport.width) { visibleCopy = copy; break; }
  }
  expect(visibleCopy).toBeDefined();
  await expect(visibleCopy!).toHaveAttribute('tabindex', '-1');
  expect(await visibleCopy!.evaluate(element => Boolean(element.closest('[inert]')))).toBe(false);
  await visibleCopy!.hover();
  await expect(visibleCopy!.locator('img')).toHaveCSS('filter', 'grayscale(0)');
  const popupPromise = page.waitForEvent('popup');
  await visibleCopy!.click();
  const popup = await popupPromise;
  await expect.poll(() => popup.url()).toBe('https://example.test/client');
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('.clients-duplicate')))).toBe(false);
  await popup.close();
  await expect(page.locator('#clientes').getByRole('link')).toHaveCount(1);
});

test('sem botão e sem links: Tab na região pausa a faixa e sair retoma a animação', async ({ page, mock }) => {
  async function moveOutsideSection() {
    const topbar = page.locator('.topbar');
    await topbar.scrollIntoViewIfNeeded();
    const point = await topbar.evaluate(header => {
      const headerBox = header.getBoundingClientRect();
      const section = document.getElementById('clientes')!;
      const sectionBox = section.getBoundingClientRect();
      const x = (Math.max(0, headerBox.left) + Math.min(innerWidth, headerBox.right)) / 2;
      const y = (Math.max(0, headerBox.top) + Math.min(innerHeight, headerBox.bottom)) / 2;
      const hit = document.elementFromPoint(x, y);
      if (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight || !hit || !header.contains(hit)
        || section.contains(hit) || (x >= sectionBox.left && x <= sectionBox.right && y >= sectionBox.top && y <= sectionBox.bottom)) {
        throw new Error('O alvo do ponteiro precisa atingir a topbar visível e ficar fora da seção de clientes.');
      }
      return { x, y };
    });
    await page.mouse.move(point.x, point.y);
    await expect.poll(() => page.locator('#clientes').evaluate(element => element.matches(':hover'))).toBe(false);
  }
  mock.tables.clients.push(client());
  await ready(page);
  await expect(page.locator('#clientes button, #clientes input, #clientes [role="button"], #clientes [role="switch"]')).toHaveCount(0);
  await expect(page.locator('#clientes a')).toHaveCount(0);
  await expect(carousel(page)).not.toHaveAttribute('data-paused', /.*/);
  await moveOutsideSection();
  await expect(track(page)).toHaveCSS('animation-play-state', 'running');
  const region = page.getByRole('group', { name: 'Faixa de clientes', exact: true });
  await expect(region).toHaveAttribute('tabindex', '0');
  await region.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(region).not.toBeFocused();
  await page.keyboard.press('Tab');
  await expect(region).toBeFocused();
  await expect(region).toHaveCSS('outline-style', 'solid');
  await expect(track(page)).toHaveCSS('animation-play-state', 'paused');
  await settleAnimationFrames(page);
  const stopped = await track(page).evaluate(element => getComputedStyle(element).transform);
  await page.waitForTimeout(150);
  expect(await track(page).evaluate(element => getComputedStyle(element).transform)).toBe(stopped);
  await page.keyboard.press('Tab');
  await expect(region).not.toBeFocused();
  await moveOutsideSection();
  await expect(track(page)).toHaveCSS('animation-name', 'clients-continuous');
  await expect(track(page)).toHaveCSS('animation-play-state', 'running');
  await settleAnimationFrames(page);
  const resumed = await track(page).evaluate(element => getComputedStyle(element).transform);
  await expect.poll(() => track(page).evaluate(element => getComputedStyle(element).transform)).not.toBe(resumed);
});

test('movimento reduzido exibe todos os clientes estáticos sem cortes e sem cópias acessíveis', async ({ page, mock }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 1000 });
  mock.tables.clients.push(...Array.from({ length: 17 }, (_, index) => client({ id: `reduced-${index}`, name: `Cliente ${index}`, allow_click: index % 2 === 0 })));
  await publicReady(page);
  await expect(track(page)).toHaveCSS('animation-name', 'none');
  for (const pseudo of ['::before', '::after']) {
    expect(await page.locator('#clientes .clients-carousel-viewport').evaluate((element, selector) => getComputedStyle(element, selector).display, pseudo)).toBe('none');
  }
  await expect(page.locator('#clientes').getByRole('button')).toHaveCount(0);
  await expect(page.locator('#clientes').getByRole('link')).toHaveCount(9);
  const viewport = (await page.locator('#clientes .clients-carousel-viewport').boundingBox())!;
  for (const card of await original(page).locator('.client-card').all()) {
    const box = (await card.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(viewport.x - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.x + viewport.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.y + viewport.height + 1);
  }
  await carousel(page).screenshot({ path: testInfo.outputPath('carousel-reduced-motion.png') });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(track(page)).toHaveAttribute('data-ready', 'true');
  await expect(track(page)).toHaveCSS('animation-name', 'clients-continuous');
});

test.describe('toque', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 900 } });
  test('sem botão de pausa, a faixa permanece contínua e a logo permitida abre por toque', async ({ page, mock, context }) => {
    mock.tables.clients.push(client({ allow_click: true }));
    await context.route('https://example.test/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Destino simulado</p>' }));
    await ready(page);
    await expect(page.locator('#clientes').getByRole('button')).toHaveCount(0);
    await expect(track(page)).toHaveCSS('animation-play-state', 'running');
    await seek(page, 0);
    const popupPromise = page.waitForEvent('popup');
    await original(page).getByRole('link').tap();
    const popup = await popupPromise;
    await expect.poll(() => popup.url()).toBe('https://example.test/client');
    await popup.close();
  });
});

for (const width of [375, 1440]) {
  test(`permissão inicia desligada, salva, recarrega e pode ser revogada em ${width}px`, async ({ page, mock }) => {
    await page.setViewportSize({ width, height: 1000 });
    const untouched = client({ id: 'existing', name: 'Existente preservado', allow_click: true });
    mock.tables.clients.push({ ...untouched });
    await login(page);
    await clientsTab(page);
    await page.getByRole('button', { name: 'Novo cliente', exact: true }).click();
    await expect(permission(page)).not.toBeChecked();
    await editor(page).getByRole('textbox', { name: 'Nome', exact: true }).fill('Novo cliente da faixa');
    await editor(page).getByRole('textbox', { name: 'Website', exact: true }).fill('https://example.test/new');
    await save(page);
    await expect(editor(page)).toHaveCount(0);
    expect(mock.tables.clients.find(row => row.name === 'Novo cliente da faixa')!.allow_click).toBe(false);
    await page.getByRole('button', { name: 'Editar Novo cliente da faixa', exact: true }).click();
    await permission(page).click();
    await save(page);
    await expect(editor(page)).toHaveCount(0);
    await page.reload();
    await clientsTab(page);
    await page.getByRole('button', { name: 'Editar Novo cliente da faixa', exact: true }).click();
    await expect(permission(page)).toBeChecked();
    await page.keyboard.press('Escape');
    await publicReady(page);
    await expect(original(page).getByRole('link', { name: 'Visitar site de Novo cliente da faixa' })).toHaveAttribute('href', 'https://example.test/new');
    await page.goto('/admin');
    await clientsTab(page);
    await page.getByRole('button', { name: 'Editar Novo cliente da faixa', exact: true }).click();
    await permission(page).click();
    await save(page);
    await expect(editor(page)).toHaveCount(0);
    await page.reload();
    await clientsTab(page);
    await page.getByRole('button', { name: 'Editar Novo cliente da faixa', exact: true }).click();
    await expect(permission(page)).not.toBeChecked();
    await expect(editor(page).getByRole('textbox', { name: 'Website', exact: true })).toHaveValue('https://example.test/new');
    await page.keyboard.press('Escape');
    await publicReady(page);
    await expect(page.locator('#clientes a[aria-label="Visitar site de Novo cliente da faixa"]')).toHaveCount(0);
    expect(mock.tables.clients.find(row => row.id === 'existing')).toEqual(untouched);
  });
}

for (const confirmation of ['omitted', 'different', 'error', 'not-boolean'] as const) {
  test(`resposta ${confirmation} não confirma permissão nem descarta rascunho; repetir salva`, async ({ page, mock, context }) => {
    mock.tables.clients.push(client());
    await login(page);
    await clientsTab(page);
    await page.getByRole('button', { name: 'Editar Cliente da faixa', exact: true }).click();
    await permission(page).click();
    await editor(page).getByRole('textbox', { name: 'Descrição', exact: true }).fill('Rascunho preservado');
    let intercept = true;
    await context.route(`${SUPABASE_URL}/rest/v1/clients*`, async route => {
      if (!intercept || route.request().method() !== 'PATCH') return route.fallback();
      if (confirmation === 'error') return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Falha simulada da permissão.' }) });
      const row = { ...mock.tables.clients[0], ...route.request().postDataJSON() };
      if (confirmation === 'omitted') delete row.allow_click;
      else row.allow_click = confirmation === 'not-boolean' ? 'true' : false;
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify(row) });
    });
    await save(page);
    await expect(page.getByRole('alert')).toContainText(confirmation === 'error' ? 'Falha simulada da permissão.' : 'O banco não confirmou a permissão');
    await expect(permission(page)).toBeChecked();
    await expect(editor(page).getByRole('textbox', { name: 'Descrição', exact: true })).toHaveValue('Rascunho preservado');
    await expect(editor(page).getByRole('button', { name: 'Salvar alterações', exact: true })).toBeEnabled();
    expect(mock.tables.clients[0].allow_click).toBe(false);
    intercept = false;
    await save(page);
    await expect(editor(page)).toHaveCount(0);
    expect(mock.tables.clients[0].allow_click).toBe(true);
  });
}

test('registro legado abre desligado e ligar sem website não cria link', async ({ page, mock }) => {
  mock.tables.clients.push(client({ allow_click: undefined, website: '' }));
  await login(page);
  await clientsTab(page);
  await page.getByRole('button', { name: 'Editar Cliente da faixa', exact: true }).click();
  await expect(permission(page)).not.toBeChecked();
  await permission(page).click();
  await save(page);
  await expect(editor(page)).toHaveCount(0);
  expect(mock.tables.clients[0].allow_click).toBe(true);
  await publicReady(page);
  await expect(page.locator('#clientes a')).toHaveCount(0);
});

test('criação sem confirmação da flag mantém o editor e o rascunho', async ({ page, context }) => {
  await login(page);
  await clientsTab(page);
  await page.getByRole('button', { name: 'Novo cliente', exact: true }).click();
  await editor(page).getByRole('textbox', { name: 'Nome', exact: true }).fill('Novo sem confirmação');
  await permission(page).click();
  await context.route(`${SUPABASE_URL}/rest/v1/clients*`, async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const row = { ...route.request().postDataJSON(), id: 'unconfirmed' };
    delete row.allow_click;
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(row) });
  });
  await save(page);
  await expect(page.getByRole('alert')).toContainText('O banco não confirmou a permissão');
  await expect(permission(page)).toBeChecked();
  await expect(editor(page).getByRole('textbox', { name: 'Nome', exact: true })).toHaveValue('Novo sem confirmação');
});
