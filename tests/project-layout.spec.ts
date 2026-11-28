import type { Page } from '@playwright/test';
import { siReact } from 'simple-icons';
import { test, expect, publicReady, LOGO_SVG, SUPABASE_URL } from './fixtures/supabase';

const layouts = ['list', 'grid'] as const;
const widths = [375, 768, 1280, 1440, 1920];
const gridColumns = (width: number) => width >= 1440 ? 4 : width >= 1100 ? 3 : width >= 640 ? 2 : 1;
const longTitle = 'Integração Open Finance com conciliação e acompanhamento de transações';
const longWord = 'TecnologiaSemSeparadores'.repeat(6);
const jsonStack = ['React', 'Framework, versão 2', 'IA · Inteligência artificial', longWord];

// Files may be edited by the integration task while these tests are running.
// Keep Vite's HMR socket from reloading pages midway through an assertion.
test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

async function expectNoProjectOverflow(page: Page) {
  const measurements = await page.locator('.project-list').evaluate(collection => {
    const collectionBox = collection.getBoundingClientRect();
    return {
      documentFits: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
      collectionFits: collection.scrollWidth <= collection.clientWidth + 1,
      cards: Array.from(collection.querySelectorAll<HTMLElement>('.project-card')).map(card => {
        const box = card.getBoundingClientRect();
        const stack = card.querySelector('.project-stack')!.getBoundingClientRect();
        const description = card.querySelector('p')!.getBoundingClientRect();
        const contents = Array.from(card.querySelectorAll<HTMLElement>('.project-top, .project-top span, .project-title, h3, p, .project-stack, .technology-icon, .technology-icon__graphic, .project-public-logo, .project-public-mark'));
        return {
          insideCollection: box.left >= collectionBox.left - 1 && box.right <= collectionBox.right + 1,
          fits: card.scrollWidth <= card.clientWidth + 1,
          contentsFit: contents.every(content => {
            const contentBox = content.getBoundingClientRect();
            return content.scrollWidth <= content.clientWidth + 1
              && contentBox.left >= box.left - 1 && contentBox.right <= box.right + 1;
          }),
          stackBelowDescription: stack.top >= description.bottom - 1,
          stackInsideCard: stack.bottom <= box.bottom + 1,
        };
      }),
    };
  });
  expect(measurements.documentFits).toBe(true);
  expect(measurements.collectionFits).toBe(true);
  for (const card of measurements.cards) expect(card).toEqual({
    insideCollection: true, fits: true, contentsFit: true,
    stackBelowDescription: true, stackInsideCard: true,
  });
}

for (const layout of layouts) {
  for (const width of widths) {
    test(`${layout} em ${width}px: conteúdo, links, logos, categorias, stacks e geometria`, async ({ page, mock }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      mock.tables.site_content[0].projects_layout = layout;
      const template = mock.tables.projects[0];
      const logo = `${SUPABASE_URL}/storage/v1/object/public/profile-assets/project-layout.svg`;
      mock.storage.set('project-layout.svg', Buffer.from(LOGO_SVG));
      mock.tables.projects = [
        { ...template, id: 'project-1', title: longTitle, eyebrow: 'Integração', logo_url: logo,
          description: `Conecta bancos e serviços financeiros. ${'Descrição longa para verificar a leitura completa em telas pequenas. '.repeat(4)}${longWord}`,
          stack: JSON.stringify(jsonStack), href: 'https://example.test/open-finance', tone: 'blue' },
        { ...template, id: 'project-2', title: 'Aplicação de pagamentos', eyebrow: 'Aplicação',
          description: 'Uma descrição curta.', stack: 'Java, React; API legada', href: '#contato', tone: 'black' },
        { ...template, id: 'project-3', title: longWord, eyebrow: `Categoria ${longWord}`,
          description: 'Texto literal seguro: <script>não executar</script>.', stack: '', href: '/produto', tone: 'white' },
        ...Array.from({ length: 4 }, (_, index) => ({ ...template, id: `project-${index + 4}`,
          title: `Projeto ${index + 4}`, tone: 'white',
          stack: JSON.stringify(['React', 'TypeScript', 'Supabase', 'Vite', 'Docker', 'Git', 'Figma', 'PostgreSQL', 'Python', 'Node.js', 'Bun', 'Legado desconhecido']) })),
        { ...template, id: 'project-private', title: 'Projeto privado de layout', is_published: false },
      ];
      await publicReady(page);
      const collection = page.getByRole('list', { name: 'Projetos', exact: true });
      await expect(collection).toHaveClass(`project-list project-layout-${layout}`);
      await expect(collection).toHaveAttribute('data-layout', layout);
      await expect(collection.getByRole('listitem')).toHaveCount(7);
      const cards = collection.locator('.project-card');
      await expect(cards).toHaveCount(7);
      await expect(collection.getByRole('link')).toHaveCount(7);
      await expect(collection.locator('a[role="listitem"], a a, a [role="link"]')).toHaveCount(0);
      await expect(collection).not.toContainText('Projeto privado de layout');
      await expect(cards.locator('h3')).toHaveText([longTitle, 'Aplicação de pagamentos', longWord, 'Projeto 4', 'Projeto 5', 'Projeto 6', 'Projeto 7']);
      await expect(cards.locator('.project-top > span:first-child')).toHaveText(['01', '02', '03', '04', '05', '06', '07']);
      await expect(cards.nth(0).locator('.project-top')).toContainText('Integração');
      await expect(cards.nth(1).locator('.project-top')).toContainText('Aplicação');
      await expect(cards.nth(2).locator('.project-top')).toContainText(`Categoria ${longWord}`);
      await expect(cards.nth(0)).toHaveClass('project-card blue');
      await expect(cards.nth(1)).toHaveClass('project-card black');
      await expect(cards.nth(2)).toHaveClass('project-card white');
      await expect(cards.nth(0)).toHaveCSS('background-color', 'rgb(0, 85, 240)');
      await expect(cards.nth(1)).toHaveCSS('background-color', 'rgb(23, 23, 23)');
      await expect(cards.nth(2)).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      await expect(cards.locator('.project-stack')).toHaveText(Array(7).fill(''));
      await expect(cards.nth(0).locator('.project-stack [role="img"]')).toHaveCount(4);
      await expect(cards.nth(1).locator('.project-stack [role="img"]')).toHaveCount(3);
      for (const label of jsonStack) {
        const icon = cards.nth(0).locator('.project-stack').getByRole('img', { name: label, exact: false });
        await expect(icon).toHaveCount(1);
        await expect(icon).toHaveAttribute('title', new RegExp(label));
      }
      await expect(cards.nth(0).locator('.project-stack').getByRole('img', { name: 'React', exact: true }).locator('path')).toHaveAttribute('d', siReact.path);
      await expect(cards.nth(1).getByRole('img', { name: 'API legada: ícone não encontrado', exact: true }).locator('svg')).toHaveClass(/lucide-circle-help/);
      await expect(cards.nth(2).locator('.project-stack')).toBeEmpty();
      await expect(cards.nth(2).locator('p')).toHaveText('Texto literal seguro: <script>não executar</script>.');
      await expect(cards.nth(2).locator('script')).toHaveCount(0);
      await expect(cards.nth(0)).toHaveAttribute('href', 'https://example.test/open-finance');
      await expect(cards.nth(0)).toHaveAttribute('target', '_blank');
      await expect(cards.nth(0)).toHaveAttribute('rel', 'noreferrer');
      await expect(cards.nth(1)).toHaveAttribute('href', '#contato');
      await expect(cards.nth(1)).not.toHaveAttribute('target');
      await expect(cards.nth(2)).toHaveAttribute('href', '/produto');
      await expect(cards.nth(2)).not.toHaveAttribute('target');
      const image = cards.nth(0).locator('.project-public-logo');
      await expect(image).toHaveAttribute('src', logo);
      await expect(image).toHaveAttribute('alt', '');
      const logoSize = width <= 780 ? '48px' : '56px';
      const logoFrame = cards.nth(0).locator('.project-public-logo-frame');
      await expect(logoFrame).toHaveClass(/project-public-logo--compact/);
      await expect(logoFrame).toHaveCSS('width', logoSize);
      await expect(logoFrame).toHaveCSS('height', logoSize);
      const fallbackSize = width <= 780 ? '36px' : '44px';
      await expect(cards.nth(1).locator('.project-public-mark')).toHaveCSS('width', fallbackSize);
      await expect(cards.nth(1).locator('.project-public-mark')).toHaveCSS('height', fallbackSize);
      for (const icon of await cards.locator('.project-stack .technology-icon').all()) {
        await expect(icon).toHaveCSS('width', width <= 780 ? '22px' : '24px');
        await expect(icon).toHaveCSS('height', width <= 780 ? '22px' : '24px');
      }
      await expect.poll(() => image.evaluate(async (img: HTMLImageElement) => {
        if (!img.complete || !img.naturalWidth) return false;
        await img.decode();
        return true;
      })).toBe(true);
      await expect(image).toHaveCSS('object-fit', 'contain');
      await expect(image).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(cards.nth(0).locator('.project-public-mark')).toHaveCount(0);
      await expect(cards.nth(1).locator('.project-public-mark svg')).toHaveCount(1);
      await expect(cards.nth(1).locator('.project-public-mark')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

      const columns = await collection.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length);
      expect(columns).toBe(layout === 'grid' ? gridColumns(width) : 1);
      if (layout === 'grid') {
        const collectionWidth = await collection.evaluate(element => element.getBoundingClientRect().width);
        expect(collectionWidth).toBeGreaterThan(width * 0.87);
      }
      const boxes = await cards.evaluateAll(elements => elements.map(element => {
        const box = element.getBoundingClientRect();
        const stack = element.querySelector('.project-stack')!.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height, stackBottom: stack.bottom };
      }));
      if (layout === 'grid' && gridColumns(width) > 1) {
        expect(Math.abs(boxes[0].y - boxes[1].y)).toBeLessThan(1);
        expect(boxes[1].x).toBeGreaterThan(boxes[0].x + boxes[0].width);
        for (const box of boxes) expect(Math.abs(boxes[0].height - box.height)).toBeLessThan(1);
        expect(Math.abs(boxes[0].stackBottom - boxes[1].stackBottom)).toBeLessThan(1);
        for (let index = 0; index < boxes.length; index++) {
          const rowStart = Math.floor(index / columns) * columns;
          const rowLength = Math.min(columns, boxes.length - rowStart);
          const gap = boxes[1].x - boxes[0].x - boxes[0].width;
          const offset = (columns - rowLength) * (boxes[0].width + gap) / 2;
          expect(Math.abs(boxes[index].x - boxes[index % columns].x - offset)).toBeLessThan(1);
          if (index >= columns) expect(boxes[index].y).toBeGreaterThanOrEqual(boxes[index - columns].y + boxes[index - columns].height);
        }
        await expect(cards.nth(0)).toHaveCSS('display', 'flex');
        await expect(cards.nth(0)).toHaveCSS('flex-direction', 'column');
      } else {
        expect(Math.abs(boxes[0].x - boxes[1].x)).toBeLessThan(1);
        expect(boxes[1].y).toBeGreaterThanOrEqual(boxes[0].y + boxes[0].height);
      }
      const fontSize = await cards.nth(0).locator('h3').evaluate(element => parseFloat(getComputedStyle(element).fontSize));
      expect(fontSize).toBeGreaterThanOrEqual(layout === 'grid' ? 28 : 38);
      if (layout === 'grid' || width <= 600) {
        const headingLayout = await cards.nth(0).evaluate(card => {
          const title = card.querySelector('h3')!.getBoundingClientRect();
          const row = card.querySelector('.project-title')!.getBoundingClientRect();
          const logo = card.querySelector('.project-public-logo')!.getBoundingClientRect();
          return { titleWidth: title.width, rowWidth: row.width, titleTop: title.top, logoBottom: logo.bottom };
        });
        expect(Math.abs(headingLayout.titleWidth - headingLayout.rowWidth)).toBeLessThan(1);
        expect(headingLayout.titleTop).toBeGreaterThanOrEqual(headingLayout.logoBottom);
      }
      await expectNoProjectOverflow(page);
      await cards.nth(0).focus();
      await expect(cards.nth(0)).toBeFocused();
      await expect(cards.nth(0)).toHaveCSS('outline-style', 'solid');
      await page.locator('#projetos').screenshot({ path: testInfo.outputPath(`${layout}-${width}.png`) });
      const queries = mock.calls.filter(call => call.method === 'GET' && call.path === '/rest/v1/site_content');
      expect(queries.some(call => new URLSearchParams(call.query).get('select')?.split(',').map(column => column.trim()).includes('projects_layout'))).toBe(true);
      expect(mock.calls.filter(call => ['POST', 'PATCH', 'DELETE'].includes(call.method)
        && !['/rest/v1/rpc/get_experience_total_days', '/rest/v1/rpc/get_experience_milestones'].includes(call.path))).toEqual([]);
    });
  }

  for (const empty of ['nenhum cadastrado', 'todos ocultos'] as const) {
    test(`${layout}: ${empty} mantém coleção vazia sem projetos de demonstração`, async ({ page, mock }) => {
      mock.tables.site_content[0].projects_layout = layout;
      if (empty === 'nenhum cadastrado') mock.tables.projects = [];
      else mock.tables.projects.forEach(project => { project.is_published = false; });
      await publicReady(page);
      await expect(page.locator('#projetos')).toBeVisible();
      await expect(page.locator('.project-list')).toHaveAttribute('data-layout', layout);
      await expect(page.locator('.project-card')).toHaveCount(0);
      await expect(page.locator('.project-list').getByRole('listitem')).toHaveCount(0);
      await expectNoProjectOverflow(page);
    });
  }

  test(`${layout}: controle global oculta seção, navegação e CTA preservando projetos`, async ({ page, mock }) => {
    mock.tables.site_content[0].projects_layout = layout;
    mock.tables.site_content[0].show_projects = false;
    const projects = structuredClone(mock.tables.projects);
    await publicReady(page);
    await expect(page.locator('#projetos, .project-list, .project-card, a[href="#projetos"]')).toHaveCount(0);
    await expect(page.locator('#sobre')).toBeAttached();
    await expect(page.locator('#processo')).toBeAttached();
    expect(mock.tables.projects).toEqual(projects);
    await page.reload();
    await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
    await expect(page.locator('#projetos, a[href="#projetos"]')).toHaveCount(0);
  });
}

for (const value of [undefined, null, 'mosaic']) {
  test(`layout ${String(value)} usa lista por padrão`, async ({ page, mock }) => {
    if (value === undefined) delete mock.tables.site_content[0].projects_layout;
    else mock.tables.site_content[0].projects_layout = value;
    await publicReady(page);
    await expect(page.locator('.project-list')).toHaveClass('project-list project-layout-list');
    await expect(page.locator('.project-list')).toHaveAttribute('data-layout', 'list');
    await expect(page.locator('.project-card')).toHaveCount(1);
  });
}

test('blocos respeita os três breakpoints e cresce com a largura disponível', async ({ page, mock }) => {
  mock.tables.site_content[0].projects_layout = 'grid';
  mock.tables.projects.push({ ...mock.tables.projects[0], id: 'project-2', title: 'Segundo projeto' });
  await page.setViewportSize({ width: 639, height: 1000 });
  await publicReady(page);
  const collection = page.locator('.project-list');
  const columns = () => collection.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length);
  await expect.poll(columns).toBe(1);
  await expectNoProjectOverflow(page);
  for (const width of [640, 1099, 1100, 1439, 1440, 1920, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect.poll(columns).toBe(gridColumns(width));
    await expectNoProjectOverflow(page);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  const initialWidth = await collection.evaluate(element => element.getBoundingClientRect().width);
  await page.setViewportSize({ width: 1920, height: 1000 });
  expect(await collection.evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(initialWidth + 400);
});
