import type { Locator, Page } from '@playwright/test';
import type { ProjectCollectionProps, PublicProject } from '../src/components/ProjectCollection';
import { test, expect, publicReady, LOGO_SVG, SUPABASE_URL } from './fixtures/supabase';

const widths = [375, 768, 1280, 1440, 1920];
const counts = [1, 2, 3, 5, 6, 7, 8];
const columnsAt = (width: number) => width >= 1440 ? 4 : width >= 1100 ? 3 : width >= 640 ? 2 : 1;

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

async function expectCentered(collection: Locator, columns: number, count: number) {
  await expect(collection.locator('.project-card')).toHaveCount(count);
  const geometry = await collection.evaluate(element => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      left: box.left, right: box.right, width: box.width,
      gap: parseFloat(style.columnGap), rowGap: parseFloat(style.rowGap),
      fits: element.scrollWidth <= element.clientWidth + 1
        && document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
      cards: Array.from(element.querySelectorAll<HTMLElement>('.project-card')).map(card => {
        const rect = card.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
          width: rect.width, height: rect.height, fits: card.scrollWidth <= card.clientWidth + 1 };
      }),
    };
  });
  expect(geometry.fits).toBe(true);
  const expectedWidth = (geometry.width - (columns - 1) * geometry.gap) / columns;
  const rows = Math.ceil(count / columns);
  for (let row = 0; row < rows; row++) {
    const cards = geometry.cards.slice(row * columns, (row + 1) * columns);
    expect(cards).toHaveLength(Math.min(columns, count - row * columns));
    expect(Math.abs((cards[0].left + cards.at(-1)!.right) / 2
      - (geometry.left + geometry.right) / 2), `centro da linha ${row + 1}`).toBeLessThan(1);
    for (const [index, card] of cards.entries()) {
      expect(Math.abs(card.width - expectedWidth), 'largura não depende da quantidade').toBeLessThan(1);
      expect(Math.abs(card.top - cards[0].top)).toBeLessThan(1);
      expect(card.left).toBeGreaterThanOrEqual(geometry.left - 1);
      expect(card.right).toBeLessThanOrEqual(geometry.right + 1);
      expect(card.fits).toBe(true);
      if (columns > 1) expect(Math.abs(card.height - geometry.cards[0].height), 'altura global').toBeLessThan(1);
      if (index > 0) expect(Math.abs(card.left - cards[index - 1].right - geometry.gap)).toBeLessThan(1);
      if (row > 0) expect(Math.abs(card.top - geometry.cards[(row - 1) * columns].bottom - geometry.rowGap)).toBeLessThan(1);
    }
  }
  return geometry;
}

for (const width of widths) {
  for (const count of counts) {
    test(`${count} projetos em ${width}px: última linha centralizada e dimensões preservadas`, async ({ page, mock }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      mock.tables.site_content[0].projects_layout = 'grid';
      const template = mock.tables.projects[0];
      const logo = `${SUPABASE_URL}/storage/v1/object/public/profile-assets/centering.svg`;
      mock.storage.set('centering.svg', Buffer.from(LOGO_SVG));
      mock.tables.projects = Array.from({ length: count }, (_, index) => ({
        ...template, id: `center-${index}`, title: `Projeto ${index + 1}`,
        description: index === 0 ? 'Descrição longa com quebra de linha natural. '.repeat(9) : 'Descrição curta.',
        sort_order: index, tone: ['blue', 'black', 'white'][index % 3],
        logo_url: index % 2 === 0 ? logo : '',
        href: index % 2 === 0 ? `https://example.test/project-${index}` : `#project-${index}`,
      }));
      // Deliberately differ from database order to catch visual/DOM reordering.
      const ordered = [...mock.tables.projects].reverse();
      mock.tables.site_content[0].projects_order = ordered.map(project => project.id);
      await publicReady(page);
      const collection = page.getByRole('list', { name: 'Projetos', exact: true });
      const cards = collection.locator('.project-card');
      await expect(cards.locator('h3')).toHaveText(ordered.map(project => String(project.title)));
      await expect(cards.locator('.project-top > span:first-child')).toHaveText(
        ordered.map((_, index) => String(index + 1).padStart(2, '0')));
      await expect(collection.locator(':scope > li.project-collection-item')).toHaveCount(count);
      await expect(collection.locator('a button, a a, a [role="button"]')).toHaveCount(0);
      await expect(collection.getByRole('button')).toHaveCount(0);
      for (const [index, project] of ordered.entries()) {
        const card = cards.nth(index);
        await expect(card).toHaveAttribute('href', String(project.href));
        await expect(card).toHaveAttribute('rel', 'noreferrer');
        if (String(project.href).startsWith('http')) await expect(card).toHaveAttribute('target', '_blank');
        else await expect(card).not.toHaveAttribute('target');
        const mark = card.locator('.project-public-logo-frame, .project-public-mark');
        const logoSize = project.logo_url ? (width <= 780 ? '48px' : '56px') : (width <= 780 ? '36px' : '44px');
        await expect(mark).toHaveCSS('width', logoSize);
        await expect(mark).toHaveCSS('height', logoSize);
        await expect(card.locator('.project-stack .technology-icon')).toHaveCSS('width', width <= 780 ? '22px' : '24px');
        await expect(card.locator('.project-stack .technology-icon')).toHaveCSS('height', width <= 780 ? '22px' : '24px');
      }
      await expect.poll(() => cards.locator('.project-public-logo').evaluateAll(async images => {
        await Promise.all(images.map(async image => {
          const img = image as HTMLImageElement;
          if (img.complete && img.naturalWidth) await img.decode();
        }));
        return images.every(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0);
      })).toBe(true);
      const geometry = await expectCentered(collection, columnsAt(width), count);
      await testInfo.attach('geometry', { body: JSON.stringify({ viewportWidth: width, count, columns: columnsAt(width), ...geometry }, null, 2), contentType: 'application/json' });
      // Include the reported two-card remainder and all responsive sizes.
      if (count === 6) await collection.screenshot({ path: testInfo.outputPath(`centered-${count}-${width}.png`) });
      expect(mock.calls.filter(call => ['POST', 'PATCH', 'DELETE'].includes(call.method)
        && !['/rest/v1/rpc/get_experience_total_days', '/rest/v1/rpc/get_experience_milestones'].includes(call.path))).toEqual([]);
    });
  }
}

async function mountSorting(page: Page, options: { layout?: ProjectCollectionProps['layout']; disabled?: boolean; missingId?: boolean; reorder?: boolean } = {}) {
  await publicReady(page);
  return page.evaluate(async options => {
    const reactPath = '/node_modules/.vite/deps/react.js';
    const domPath = '/node_modules/.vite/deps/react-dom_client.js';
    const componentPath = '/src/components/ProjectCollection.tsx';
    const { createElement } = (await import(reactPath)).default;
    const { createRoot } = (await import(domPath)).default;
    const { ProjectCollection } = await import(componentPath);
    const section = document.createElement('section');
    section.id = 'centering-sort-harness';
    section.className = 'projects page-section';
    document.body.replaceChildren(section);
    const projects: PublicProject[] = Array.from({ length: 6 }, (_, index) => ({
      id: options.missingId && index === 0 ? undefined : `sort-${index}`,
      number: String(index + 1).padStart(2, '0'), title: `Projeto ${index + 1}`,
      eyebrow: 'Aplicação', description: index === 0 ? 'Descrição extensa. '.repeat(10) : 'Descrição curta.',
      stack: 'React', tone: 'white', href: `#project-${index}`,
    }));
    const root = createRoot(section);
    const render = (items: PublicProject[]) => root.render(createElement(ProjectCollection, {
      projects: items, layout: options.layout || 'grid', sortingDisabled: options.disabled,
      onReorder: options.reorder === false ? undefined : (next: PublicProject[]) => {
        section.dataset.order = JSON.stringify(next.map(project => project.id));
        render(next);
      },
    }));
    render(projects);
  }, options);
}

for (const layout of ['list', 'grid'] as const) {
  test(`${layout}: modo editável mantém ul/li, handle fora do link e ordem por teclado`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await mountSorting(page, { layout });
    const section = page.locator('#centering-sort-harness');
    const collection = section.locator(`ul.project-list.project-layout-${layout}`);
    await expect(collection.locator(':scope > li.project-collection-item')).toHaveCount(6);
    await expect(collection.locator('a button, a [role="button"], ul ul, li li')).toHaveCount(0);
    await expect(collection.locator('a.project-card')).toHaveCount(6);
    const handles = collection.locator('.project-sort-handle button');
    await expect(handles).toHaveCount(6);
    await handles.first().focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    await expect(section).toHaveAttribute('data-order', JSON.stringify(['sort-1', 'sort-0', 'sort-2', 'sort-3', 'sort-4', 'sort-5']));
    await expect(collection.locator('h3')).toHaveText(['Projeto 2', 'Projeto 1', 'Projeto 3', 'Projeto 4', 'Projeto 5', 'Projeto 6']);
    if (layout === 'grid') {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 1000 });
        await expectCentered(collection, columnsAt(width), 6);
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
    await section.screenshot({ path: testInfo.outputPath(`sorting-${layout}.png`) });
  });
}

test('sortingDisabled bloqueia ordenação; ID ausente ou callback ausente mantém marcação normal', async ({ page }) => {
  await mountSorting(page, { disabled: true });
  const section = page.locator('#centering-sort-harness');
  const handles = section.locator('.project-sort-handle button');
  await expect(handles).toHaveCount(6);
  for (const handle of await handles.all()) await expect(handle).toBeDisabled();
  await expect(section).not.toHaveAttribute('data-order');
  for (const options of [{ missingId: true }, { reorder: false }]) {
    await mountSorting(page, options);
    await expect(section.locator('ul.project-list')).toHaveAttribute('data-layout', 'grid');
    await expect(section.locator(':scope > ul > li.project-collection-item')).toHaveCount(6);
    await expect(section.locator('button, .project-sort-handle')).toHaveCount(0);
  }
});

test('grid editável: arraste pelo handle reordena sem acionar o link do cartão', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1800 });
  await mountSorting(page);
  const section = page.locator('#centering-sort-harness');
  const collection = section.locator('ul.project-list');
  const handle = collection.locator('.project-sort-handle button').first();
  await handle.scrollIntoViewIfNeeded();
  const start = (await handle.boundingBox())!;
  // Target the translated final row, so pointer hit-testing uses visual bounds.
  const target = (await collection.locator('.project-card').nth(4).boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height * 0.75, { steps: 10 });
  await page.mouse.up();
  await expect(section).toHaveAttribute('data-order', JSON.stringify(['sort-1', 'sort-2', 'sort-3', 'sort-4', 'sort-0', 'sort-5']));
  expect(new URL(page.url()).hash).toBe('');
  await page.mouse.move(0, 0);
  await expectCentered(collection, 4, 6);
});
