import { siVite } from 'simple-icons';
import { test, expect, login, publicReady, logoFile } from './fixtures/supabase';

for (const dataset of ['empty', 'hidden'] as const) {
  test(`público com projetos/conhecimentos ${dataset} não ressuscita fallback`, async ({ page, mock }) => {
    if (dataset === 'empty') { mock.tables.projects = []; mock.tables.tools = []; }
    else { mock.tables.projects[0].is_published = false; mock.tables.tools[0].is_published = false; }
    await publicReady(page);
    await expect(page.locator('#projetos')).toBeVisible();
    await expect(page.locator('.project-card')).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Conhecimentos', exact: true })).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
    await expect(page.locator('.project-card')).toHaveCount(0);
    await expect(page.locator('.tools-marquee')).toHaveCount(0);
  });
}

test('logo de projeto: upload, salvar, listagem, editor, reload e público', async ({ page, mock }) => {
  test.setTimeout(60_000);
  await login(page);
  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Título', { exact: true }).fill('Projeto com logo E2E');
  await dialog.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('Web');
  await dialog.getByLabel('Descrição', { exact: true }).fill('Projeto criado com um SVG em storage simulado.');
  await dialog.getByRole('group', { name: 'Tecnologias', exact: true }).getByRole('checkbox', { name: 'React', exact: true }).check();
  await dialog.getByLabel('Link do projeto', { exact: true }).fill('https://example.test/logo');
  await dialog.getByLabel('Enviar logo do projeto', { exact: true }).setInputFiles(logoFile);
  await expect(dialog.getByAltText('Prévia: Enviar logo do projeto')).toBeVisible();
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const project = mock.tables.projects.find(row => row.title === 'Projeto com logo E2E')!;
  expect(project.logo_url).toContain('/storage/v1/object/public/profile-assets/projects/');
  expect(mock.storage.size).toBe(1);
  await expect(page.getByAltText('Logo de Projeto com logo E2E', { exact: true })).toHaveAttribute('src', String(project.logo_url));
  await page.reload();
  await page.getByRole('button', { name: 'Editar Projeto com logo E2E', exact: true }).click();
  await expect(dialog.getByAltText('Prévia: Enviar logo do projeto')).toHaveAttribute('src', String(project.logo_url));
  await publicReady(page);
  const card = page.locator('.project-card').filter({ has: page.getByRole('heading', { name: 'Projeto com logo E2E', exact: true }) });
  const image = card.locator('img.project-public-logo');
  await expect(image).toHaveAttribute('src', String(project.logo_url));
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(card.locator('.project-public-mark')).toHaveCount(0);
  // Edit the same persisted project, remove its logo and verify the round trip.
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Editar Projeto com logo E2E', exact: true }).click();
  await dialog.getByRole('button', { name: 'Remover imagem', exact: true }).click();
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(mock.tables.projects.find(row => row.id === project.id)?.logo_url).toBe('');
  await publicReady(page);
  await expect(card.locator('img')).toHaveCount(0);
  await expect(card.locator('.project-public-mark')).toBeVisible();
});

for (const variant of ['single-icon', 'long-name'] as const) {
  test(`faixa ${variant}: cobre viewport durante todo ciclo e após redimensionar`, async ({ page, mock }) => {
    const name = variant === 'long-name' ? 'Conhecimento com nome muito longo para verificar largura e continuidade '.repeat(8) : '';
    mock.tables.tools = [{ ...mock.tables.tools[0], name, icon_name: 'Vite' }];
    await publicReady(page);
    const region = page.getByRole('region', { name: 'Conhecimentos', exact: true });
    await expect(region).toBeVisible();
    // Reuse the page so ResizeObserver must recalculate in both directions.
    for (const width of [375, 768, 1440, 2560, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(async () => region.evaluate(viewport => {
        const groups = [...viewport.querySelectorAll<HTMLElement>('.tools-group')];
        return groups.length === 2 && groups.every(group => group.getBoundingClientRect().width >= viewport.clientWidth);
      })).toBe(true);
      const item = region.getByRole('listitem');
      await expect(item).toHaveCount(1);
      await expect(item.locator('svg path')).toHaveAttribute('d', siVite.path);
      if (variant === 'long-name') {
        await expect(item.locator('.tool-name')).toHaveText(name.trim());
        expect(await item.evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(width);
      } else await expect(item.locator('.tool-name')).toHaveCount(0);
      const samples = await region.evaluate(viewport => {
        const track = viewport.querySelector<HTMLElement>('.tools-track')!;
        const animation = track.getAnimations()[0];
        if (!animation) throw new Error('A faixa não está animada.');
        const timing = animation.effect!.getTiming();
        const duration = Number(timing.duration);
        animation.pause();
        const edge = viewport.getBoundingClientRect();
        const samples = [0, 0.125, 0.25, 0.5, 0.75, 0.9999, 1, 1.0001, 1.5, 1.9999].map(phase => {
          animation.currentTime = phase * duration;
          const boxes = [...track.querySelectorAll<HTMLElement>('.tool-item')].map(el => el.getBoundingClientRect()).filter(box => box.right >= edge.left && box.left <= edge.right).sort((a, b) => a.left - b.left);
          const groups = [...track.querySelectorAll<HTMLElement>('.tools-group')].map(group => group.getBoundingClientRect().width);
          return {
            phase, first: boxes[0]?.left ?? Infinity, last: boxes.at(-1)?.right ?? -Infinity,
            gaps: boxes.slice(1).map((box, i) => box.left - boxes[i].right),
            groups, left: edge.left, right: edge.right, width: edge.width,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        animation.play();
        return { duration, iterations: timing.iterations, easing: timing.easing, samples };
      });
      expect(samples.duration).toBeGreaterThan(0);
      expect(samples.iterations).toBe(Infinity);
      expect(samples.easing).toBe('linear');
      for (const sample of samples.samples) {
        const context = `${variant}, viewport ${width}, phase ${sample.phase}`;
        expect(sample.width, context).toBeLessThanOrEqual(width);
        expect(sample.overflow, context).toBeLessThanOrEqual(1);
        expect(sample.groups[0], context).toBeGreaterThanOrEqual(sample.width);
        expect(Math.abs(sample.groups[0] - sample.groups[1]), context).toBeLessThanOrEqual(1);
        // Normal 34px spacing is allowed; a whole empty viewport or missing
        // sequence at the animation seam is not.
        expect(sample.first, context).toBeLessThanOrEqual(sample.left + 35);
        expect(sample.last, context).toBeGreaterThanOrEqual(sample.right - 35);
        for (const gap of sample.gaps) { expect(gap, context).toBeGreaterThanOrEqual(-1); expect(gap, context).toBeLessThanOrEqual(35); }
      }
    }
  });
}

test('prefere movimento reduzido mantém uma faixa preenchida e estática', async ({ page, mock }) => {
  mock.tables.tools = [{ ...mock.tables.tools[0], name: '', icon_name: 'Vite' }];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await publicReady(page);
  const region = page.getByRole('region', { name: 'Conhecimentos', exact: true });
  await expect(region.getByRole('listitem', { name: 'Vite', exact: true })).toHaveCount(1);
  await expect.poll(() => region.evaluate(el => [...el.querySelectorAll('.tools-group')].every(group => group.getBoundingClientRect().width >= el.clientWidth))).toBe(true);
  expect(await region.locator('.tools-track').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
});
