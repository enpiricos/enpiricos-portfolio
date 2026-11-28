import type { Locator, Page } from '@playwright/test';
import type { ProjectCollectionProps, PublicProject } from '../src/components/ProjectCollection';
import { test, expect, publicReady, SUPABASE_URL } from './fixtures/supabase';

// Run only after main releases the serial browser slot:
// E2E_PORT=4241; playwright test tests/project-logos-responsive.spec.ts --workers=1
// --trace=off --output=tests/.artifacts/project-logos-4241
test.use({ trace: 'off' });
test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

type Asset = { id: string; url: string; width: number; height: number; wide: boolean };
type HarnessUpdate = { projects?: PublicProject[]; layout?: ProjectCollectionProps['layout'] };

async function assets(page: Page): Promise<Asset[]> {
  // Both formats are generated locally. No production assets or API data needed.
  return page.evaluate(() => {
    const dimensions = [
      { name: 'horizontal', width: 480, height: 120 },
      { name: 'quadrado', width: 160, height: 160 },
      { name: 'vertical', width: 100, height: 240 },
    ];
    const result: Asset[] = [];
    for (const format of ['png', 'svg']) {
      for (const item of dimensions) {
        const canvas = document.createElement('canvas');
        canvas.width = item.width; canvas.height = item.height;
        const context = canvas.getContext('2d')!;
        context.fillStyle = '#2055cc'; context.fillRect(0, 0, item.width, item.height);
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${item.width}" height="${item.height}"><path fill="#2055cc" d="M0 0h${item.width}v${item.height}H0z"/></svg>`;
        result.push({ id: `${format}-${item.name}`, width: item.width, height: item.height,
          wide: item.width / item.height >= 1.6,
          url: format === 'png' ? canvas.toDataURL('image/png') : `data:image/svg+xml,${encodeURIComponent(svg)}` });
      }
    }
    // Actual dimensions observed read-only in production: Monetos 2305x403.
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="2305" height="403"><rect width="2305" height="403" fill="#075fcf"/><text x="40" y="300" font-size="300" fill="white">MONETOS</text></svg>';
    result.push({ id: 'wordmark-real-ratio', width: 2305, height: 403, wide: true,
      url: `data:image/svg+xml,${encodeURIComponent(svg)}` });
    return result;
  });
}

function projectsFor(logos: Asset[]): PublicProject[] {
  return logos.map((asset, index) => ({ id: asset.id, number: String(index + 1).padStart(2, '0'),
    title: `Projeto ${asset.id}`, eyebrow: 'Integração', description: 'Integrações e automações. '.repeat(index ? 1 : 8),
    stack: JSON.stringify(['React', 'TypeScript', 'Upload', 'Legado desconhecido']), href: `https://example.test/${asset.id}`,
    logo_url: asset.url, tone: (['blue', 'black', 'white'] as const)[index % 3] }));
}

async function mount(page: Page, projects: PublicProject[], layout: ProjectCollectionProps['layout'], sortable = false) {
  await page.evaluate(async ({ projects, layout, sortable }) => {
    const reactPath = '/node_modules/.vite/deps/react.js';
    const domPath = '/node_modules/.vite/deps/react-dom_client.js';
    const componentPath = '/src/components/ProjectCollection.tsx';
    const { createElement } = (await import(reactPath)).default;
    const { createRoot } = (await import(domPath)).default;
    const { ProjectCollection } = await import(componentPath);
    const section = document.createElement('section');
    section.id = 'project-logos-harness'; section.className = 'projects page-section';
    const kicker = document.createElement('div'); kicker.className = 'section-kicker'; kicker.textContent = 'Projetos';
    const content = document.createElement('div'); content.className = 'projects-content';
    section.append(kicker, content);
    document.body.append(section);
    const root = createRoot(content);
    let current = projects;
    let currentLayout = layout;
    const render = () => root.render(createElement(ProjectCollection, {
      projects: current, layout: currentLayout,
      knowledge: [{ id: 'upload', name: 'Upload', icon_url: projects[0].logo_url }],
      onReorder: sortable ? (next: PublicProject[]) => {
        current = next; section.dataset.order = JSON.stringify(next.map(item => item.id)); render();
      } : undefined,
    }));
    section.addEventListener('project-logos:update', event => {
      const detail = (event as CustomEvent<HarnessUpdate>).detail;
      current = detail.projects || current; currentLayout = detail.layout || currentLayout; render();
    });
    // File input exercises replacement on the same mounted project/ID, without admin/API writes.
    const input = document.createElement('input'); input.type = 'file';
    input.setAttribute('aria-label', 'Substituir logo de projeto');
    input.addEventListener('change', () => {
      const file = input.files?.[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { current = current.map((item, index) => index ? item : { ...item, logo_url: String(reader.result) }); render(); };
      reader.readAsDataURL(file);
    });
    document.body.append(input);
    render();
  }, { projects, layout, sortable });
  const section = page.locator('#project-logos-harness');
  await expect(section.locator('.project-card')).toHaveCount(projects.length);
  return section;
}

async function update(section: Locator, detail: HarnessUpdate) {
  await section.evaluate((element, detail) => element.dispatchEvent(new CustomEvent('project-logos:update', { detail })), detail);
}

async function decoded(section: Locator) {
  await expect.poll(() => section.locator('img.project-public-logo').evaluateAll(images => images.every(element => {
    const image = element as HTMLImageElement;
    return image.complete && image.naturalWidth > 0;
  }))).toBe(true);
}

async function geometry(section: Locator, columns: number) {
  const value = await section.evaluate(element => {
    const collection = element.querySelector('.project-list')!;
    const box = collection.getBoundingClientRect();
    return {
      columns: getComputedStyle(collection).gridTemplateColumns.split(' ').length,
      center: (box.left + box.right) / 2,
      width: box.width, gap: parseFloat(getComputedStyle(collection).columnGap),
      overflow: element.scrollWidth > element.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1,
      cards: Array.from(collection.querySelectorAll<HTMLElement>('.project-card')).map(card => {
        const rect = card.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, width: rect.width,
          fits: card.scrollWidth <= card.clientWidth + 1 && Array.from(card.querySelectorAll('.project-public-logo-frame, .project-public-mark, .technology-icon')).every(logo => {
            const bounds = logo.getBoundingClientRect();
            return bounds.left >= rect.left - 1 && bounds.right <= rect.right + 1 && bounds.bottom <= rect.bottom + 1;
          }) };
      }),
    };
  });
  expect(value.columns).toBe(columns); expect(value.overflow).toBe(false);
  for (let i = 0; i < value.cards.length; i += columns) {
    const row = value.cards.slice(i, i + columns);
    expect(Math.abs((row[0].left + row.at(-1)!.right) / 2 - value.center)).toBeLessThan(1);
    for (const card of row) {
      expect(card.fits).toBe(true);
      expect(Math.abs(card.width - (value.width - (columns - 1) * value.gap) / columns)).toBeLessThan(1);
      expect(Math.abs(card.top - row[0].top)).toBeLessThan(1);
    }
  }
}

for (const layout of ['list', 'grid'] as const) {
  for (const width of [320, 375, 768, 1280, 1440, 1920]) {
    test(`${layout} ${width}px: PNG/SVG, wordmark real, tecnologias e fileira centralizada`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      await publicReady(page);
      const logos = await assets(page);
      const projects = projectsFor(logos);
      const section = await mount(page, projects, layout);
      await decoded(section);
      const cards = section.locator('.project-card');
      await expect(cards.locator('h3')).toHaveText(projects.map(item => item.title));
      await expect(cards.locator('.project-stack')).toHaveText(projects.map(() => ''));
      await expect(section.locator('a a, a button, a [role="button"]')).toHaveCount(0);
      for (const [index, asset] of logos.entries()) {
        const card = cards.nth(index);
        await expect(card).toHaveAttribute('href', projects[index].href);
        await expect(card).toHaveAttribute('target', '_blank');
        const frame = card.locator('.project-public-logo-frame');
        await expect(frame).toHaveClass(new RegExp(`project-public-logo--${asset.wide ? 'wide' : 'compact'}`));
        await expect(frame).toHaveCSS('height', `${asset.wide ? width <= 780 ? 52 : 64 : width <= 780 ? 48 : 56}px`);
        if (!asset.wide) await expect(frame).toHaveCSS('width', width <= 780 ? '48px' : '56px');
        else {
          const frameBox = (await frame.boundingBox())!;
          expect(frameBox.width).toBeGreaterThan(100); expect(frameBox.width).toBeLessThanOrEqual(180);
        }
        const image = card.locator('img.project-public-logo');
        await expect(image).toHaveAttribute('alt', '');
        await expect(image).toHaveCSS('object-fit', 'contain');
        await expect(image).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        expect(await image.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([asset.width, asset.height]);
        for (const icon of await card.locator('.project-stack .technology-icon, .project-stack .technology-icon__graphic').all()) {
          await expect(icon).toHaveCSS('width', width <= 780 ? '22px' : '24px');
          await expect(icon).toHaveCSS('height', width <= 780 ? '22px' : '24px');
        }
      }
      // Existing public knowledge marquee must keep its original size.
      await expect(page.getByRole('region', { name: 'Conhecimentos', exact: true }).locator('.technology-icon').first()).toHaveCSS('width', '32px');
      await geometry(section, layout === 'list' ? 1 : width >= 1440 ? 4 : width >= 1100 ? 3 : width >= 640 ? 2 : 1);
      if ([320, 375, 1440].includes(width)) await section.screenshot({ path: testInfo.outputPath(`logos-${layout}-${width}.png`) });
    });
  }
}

for (const background of ['transparent', 'white', 'colored'] as const) {
  test(`smart bounds: wordmark em canvas quadrado ${background}, sem alterar cores/asset`, async ({ page }) => {
    await publicReady(page);
    const url = await page.evaluate(background => {
      const canvas = document.createElement('canvas'); canvas.width = 447; canvas.height = 447;
      const context = canvas.getContext('2d')!;
      if (background !== 'transparent') {
        context.fillStyle = background === 'white' ? '#fff' : '#0745a0'; context.fillRect(0, 0, 447, 447);
      }
      // White components at the ends must survive on transparency or colored backgrounds.
      context.fillStyle = background === 'white' ? '#0745a0' : '#fff'; context.fillRect(9, 131, 431, 169);
      context.fillStyle = '#e64625'; context.fillRect(60, 145, 310, 140);
      return canvas.toDataURL('image/png');
    }, background);
    const projects = projectsFor([{ id: 'padded', url, width: 447, height: 447, wide: background !== 'colored' }]);
    const section = await mount(page, projects, 'grid');
    const frame = section.locator('.project-public-logo-frame');
    await expect(frame).toHaveAttribute('data-logo-analysis', 'complete');
    await expect(frame).toHaveClass(new RegExp(`project-public-logo--${background === 'colored' ? 'compact' : 'wide'}`));
    const image = section.locator('img.project-public-logo');
    await expect(image).toHaveAttribute('src', url);
    await expect(image).toHaveCSS('filter', 'none');
    const ratio = await frame.evaluate(element => Number(getComputedStyle(element).getPropertyValue('--project-logo-ratio')));
    if (background === 'colored') expect(ratio).toBe(1);
    else expect(ratio).toBeGreaterThan(2.3);
    if (background !== 'colored') {
      // Recover the CSS viewport's source coordinates: include both white end pieces.
      const bounds = await image.evaluate(element => {
        const image = element as HTMLImageElement;
        const width = parseFloat(image.style.width) / 100, height = parseFloat(image.style.height) / 100;
        return { x: -parseFloat(image.style.left) / 100 / width * 447,
          y: -parseFloat(image.style.top) / 100 / height * 447,
          width: 447 / width, height: 447 / height };
      });
      expect(bounds.x).toBeLessThanOrEqual(9); expect(bounds.x + bounds.width).toBeGreaterThanOrEqual(440);
      expect(bounds.y).toBeLessThanOrEqual(131); expect(bounds.y + bounds.height).toBeGreaterThanOrEqual(300);
      expect(bounds.height).toBeLessThan(200);
    }
  });
}

test('CORS negado: mostra imagem original e usa dimensões naturais', async ({ page }) => {
  await publicReady(page);
  const url = `${SUPABASE_URL}/storage/v1/object/public/profile-assets/cors-denied.svg`;
  // Let Chromium enforce real CORS: a regular img can display this response,
  // while the anonymous canvas probe must reject the mismatched allowed origin.
  await page.route(url, route => route.fulfill({ contentType: 'image/svg+xml',
    headers: { 'access-control-allow-origin': 'https://cors-denied.example.test' },
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="447" height="447"><rect x="9" y="131" width="431" height="169" fill="blue"/></svg>' }));
  const section = await mount(page, projectsFor([{ id: 'cors', url, width: 447, height: 447, wide: false }]), 'grid');
  await decoded(section);
  await expect(section.locator('.project-public-logo-frame')).toHaveAttribute('data-logo-analysis', 'unavailable');
  await expect(section.locator('.project-public-logo-frame')).toHaveClass(/--compact/);
  await expect(section.locator('.project-public-mark')).toHaveCount(0);
  await expect(section.locator('img.project-public-logo')).toHaveAttribute('src', url);
});

test('cache, upload, troca de URL pendente e erro no mesmo ID reiniciam tamanho e fallback', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await publicReady(page);
  const logos = await assets(page);
  const projects = projectsFor([logos[0]]);
  await page.evaluate(async url => { const image = new Image(); image.src = url; await image.decode(); }, logos[0].url);
  const section = await mount(page, projects, 'grid');
  const frame = section.locator('.project-public-logo-frame');
  await expect(frame).toHaveClass(/--wide/);
  const square = logos.find(asset => asset.id === 'png-quadrado')!;
  await page.getByLabel('Substituir logo de projeto').setInputFiles({ name: 'nova-logo.png', mimeType: 'image/png', buffer: Buffer.from(square.url.split(',')[1], 'base64') });
  await expect(frame).toHaveClass(/--compact/);
  await expect(section.locator('img.project-public-logo')).toHaveAttribute('src', square.url);
  await update(section, { projects });
  await expect(frame).toHaveClass(/--wide/);

  const pending = `${SUPABASE_URL}/storage/v1/object/public/profile-assets/pending.svg`;
  let release!: () => void;
  const released = new Promise<void>(resolve => { release = resolve; });
  await page.route(pending, async route => { await released; await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="120"><rect width="480" height="120" fill="blue"/></svg>' }); });
  try {
    await update(section, { projects: [{ ...projects[0], logo_url: pending }] });
    await expect(frame).toHaveClass(/--compact/);
  } finally { release(); }
  await expect(frame).toHaveClass(/--wide/);
  const missing = `${SUPABASE_URL}/storage/v1/object/public/profile-assets/missing-logo.png`;
  await page.route(missing, route => route.fulfill({ status: 404, body: 'missing test logo' }));
  await update(section, { projects: [{ ...projects[0], logo_url: missing }] });
  await expect(section.locator('.project-public-mark')).toBeVisible();
  await expect(section.locator('img.project-public-logo')).toHaveCount(0);
  await expect(section.locator('.project-public-mark')).toHaveCSS('width', '44px');
  await update(section, { projects });
  await expect(frame).toHaveClass(/--wide/);
  await update(section, { projects: [{ ...projects[0], logo_url: '' }] });
  await page.setViewportSize({ width: 320, height: 1000 });
  await expect(section.locator('.project-public-mark')).toHaveCSS('width', '36px');
  await geometry(section, 1);
});

for (const layout of ['list', 'grid'] as const) {
  test(`${layout}: SortableList mantém IDs, ordem, link único e tamanho após reordenar`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await publicReady(page);
    const projects = projectsFor(await assets(page));
    const section = await mount(page, projects, layout, true);
    await decoded(section);
    await expect(section.locator('ul.project-list > li')).toHaveCount(7);
    await expect(section.locator('a.project-card')).toHaveCount(7);
    await expect(section.locator('a button, a a')).toHaveCount(0);
    await section.locator('.project-sort-handle button').first().focus();
    await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Space');
    const next = [projects[1], projects[0], ...projects.slice(2)];
    await expect(section).toHaveAttribute('data-order', JSON.stringify(next.map(item => item.id)));
    await expect(section.locator('h3')).toHaveText(next.map(item => item.title));
    await expect(section.locator('.project-card').nth(1).locator('.project-public-logo-frame')).toHaveClass(/--wide/);
    await geometry(section, layout === 'grid' ? 4 : 1);
  });
}
