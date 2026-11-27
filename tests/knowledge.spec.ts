import { siVite, siNodedotjs, siReact, siTypescript, siSupabase, siDocker, siGit, siFigma, siPostgresql } from 'simple-icons';
import { test, expect, login, publicReady, logoFile, SUPABASE_URL } from './fixtures/supabase';

const brands = [
  ['Vite', siVite], ['Node.js', siNodedotjs], ['React', siReact],
  ['TypeScript', siTypescript], ['Supabase', siSupabase], ['Docker', siDocker],
  ['Git', siGit], ['Figma', siFigma], ['PostgreSQL', siPostgresql],
] as const;

test('picker exibe os SVGs reais das marcas e o arquivo oficial Oracle', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Novo conhecimento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByPlaceholder('Buscar tecnologia ou ícone…');
  for (const [name, icon] of brands) {
    await search.fill(name);
    const button = dialog.getByRole('button', { name, exact: true });
    await expect(button).toBeVisible();
    await expect(button.locator('svg path')).toHaveAttribute('d', icon.path);
    await expect(button.locator('svg path')).toHaveAttribute('fill', `#${icon.hex}`);
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.locator('.icon-preview svg path')).toHaveAttribute('d', icon.path);
  }
  await search.fill('Oracle');
  const oracle = dialog.getByRole('button', { name: 'Oracle', exact: true });
  await expect(oracle.locator('img')).toHaveAttribute('src', /oracle-original\.svg/);
  await expect.poll(() => oracle.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  const svg = await oracle.locator('img').evaluate(async (img: HTMLImageElement) => {
    const source = await (await fetch(img.src)).text();
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    return { parseErrors: doc.querySelectorAll('parsererror').length, viewBox: doc.documentElement.getAttribute('viewBox'), fill: doc.querySelector('path')?.getAttribute('fill'), path: doc.querySelector('path')?.getAttribute('d') };
  });
  expect(svg.parseErrors).toBe(0);
  expect(svg.viewBox).toBe('0 0 128 128');
  expect(svg.fill?.toUpperCase()).toBe('#EA1B22');
  expect(svg.path).toContain('M55.387 66.469');
  await oracle.click();
  await expect(oracle).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.locator('.icon-preview img')).toHaveAttribute('src', /oracle-original\.svg/);
});

test('nome opcional salva somente ícone; imagem enviada é substituída e URL limpa ao escolher marca', async ({ page, mock }) => {
  test.setTimeout(60_000);
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Novo conhecimento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const name = dialog.getByLabel('Nome (opcional)', { exact: true });
  await expect(name).not.toHaveAttribute('required');
  await expect(name).toHaveValue('');
  await expect(dialog.getByLabel('Ordem', { exact: true })).toHaveCount(0);
  await dialog.getByLabel('Enviar imagem do conhecimento', { exact: true }).setInputFiles(logoFile);
  const preview = dialog.locator('.icon-preview img');
  await expect(preview).toHaveAttribute('src', new RegExp(`^${SUPABASE_URL.replaceAll('.', '\\.')}\/storage\/v1\/object\/public\/profile-assets\/tools\/`));
  await expect.poll(() => preview.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  expect(mock.storage.size).toBe(1);
  expect([...mock.storage.values()][0]).toEqual(logoFile.buffer);
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const created = mock.tables.tools.find(tool => tool.id !== 'tool-1')!;
  expect(created).toMatchObject({ name: '', icon_name: 'Code2', is_published: true });
  expect(created.icon_url).toContain('/storage/v1/object/public/profile-assets/tools/');
  const row = page.locator('.project-admin-item').filter({ has: page.getByRole('button', { name: 'Editar Code2', exact: true }) });
  await expect(row.locator('.admin-item-visual img')).toHaveAttribute('src', String(created.icon_url));
  await page.reload();
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Editar Code2', exact: true }).click();
  await expect(dialog.getByLabel('Nome (opcional)', { exact: true })).toHaveValue('');
  await expect(dialog.locator('.icon-preview img')).toHaveAttribute('src', String(created.icon_url));
  await dialog.getByPlaceholder('Buscar tecnologia ou ícone…').fill('Vite');
  await dialog.getByRole('button', { name: 'Vite', exact: true }).click();
  await expect(dialog.locator('.icon-preview img')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Remover imagem', exact: true })).toHaveCount(0);
  await expect(dialog.locator('.icon-preview svg path')).toHaveAttribute('d', siVite.path);
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(mock.tables.tools.find(tool => tool.id === created.id)).toMatchObject({ name: '', icon_name: 'Vite', icon_url: '' });
  const vite = page.locator('.project-admin-item').filter({ has: page.getByRole('button', { name: 'Editar Vite', exact: true }) });
  await expect(vite.locator('.admin-item-visual svg path')).toHaveAttribute('d', siVite.path);
  await publicReady(page);
  const item = page.getByRole('region', { name: 'Conhecimentos', exact: true }).getByRole('listitem', { name: 'Vite', exact: true });
  await expect(item).toHaveCount(1);
  await expect(item.locator('.tool-name')).toHaveCount(0);
  await expect(item.locator('svg path')).toHaveAttribute('d', siVite.path);
  await expect(item.locator('img')).toHaveCount(0);
});

test('imagem do conhecimento persiste no modal, listagem e faixa pública', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Editar React', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Enviar imagem do conhecimento', { exact: true }).setInputFiles(logoFile);
  await expect(dialog.locator('.icon-preview img')).toBeVisible();
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const url = String(mock.tables.tools[0].icon_url);
  await expect(page.locator('.admin-item-visual img')).toHaveAttribute('src', url);
  await page.reload();
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Editar React', exact: true }).click();
  await expect(dialog.locator('.icon-preview img')).toHaveAttribute('src', url);
  await publicReady(page);
  const image = page.getByRole('listitem', { name: 'React', exact: true }).locator('img');
  await expect(image).toHaveAttribute('src', url);
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
});

for (const kind of [
  { tab: 'Conhecimentos', name: 'React', switch: 'Exibir conhecimento no site', table: 'tools' },
  { tab: 'Projetos', name: 'Projeto E2E', switch: 'Exibir projeto no site', table: 'projects' },
] as const) {
  test(`${kind.tab}: visibilidade consistente salvar → listagem → modal → reload → público`, async ({ page, mock }) => {
    // This workflow deliberately visits admin/public and reloads several times.
    // Keep each UI assertion at the normal 5s deadline.
    test.setTimeout(60_000);
    await login(page);
    await page.getByRole('button', { name: kind.tab, exact: true }).click();
    await page.getByRole('button', { name: `Editar ${kind.name}`, exact: true }).click();
    const dialog = page.getByRole('dialog');
    const control = dialog.getByRole('switch', { name: kind.switch, exact: true });
    await expect(control).toBeChecked();
    await control.click();
    await expect(control).not.toBeChecked();
    await expect(dialog.getByText('Oculto do site', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(mock.tables[kind.table][0].is_published).toBe(false);
    const row = page.locator('.project-admin-item').filter({ has: page.getByRole('button', { name: `Editar ${kind.name}`, exact: true }) });
    await expect(row).toContainText('Oculto do site');
    await page.getByRole('button', { name: `Editar ${kind.name}`, exact: true }).click();
    await expect(control).not.toBeChecked();
    await page.keyboard.press('Escape');
    await page.reload();
    await page.getByRole('button', { name: kind.tab, exact: true }).click();
    await expect(row).toContainText('Oculto do site');
    await page.getByRole('button', { name: `Editar ${kind.name}`, exact: true }).click();
    await expect(control).not.toBeChecked();
    await publicReady(page);
    if (kind.table === 'tools') await expect(page.getByRole('region', { name: 'Conhecimentos', exact: true })).toHaveCount(0);
    else await expect(page.locator('.project-card')).toHaveCount(0);
    // The list toggle persists immediately and the editor must see that value.
    await page.goto('/admin');
    await page.getByRole('button', { name: kind.tab, exact: true }).click();
    await page.getByRole('button', { name: `Exibir ${kind.name}`, exact: true }).click();
    await expect(row).toContainText('Exibido no site');
    expect(mock.tables[kind.table][0].is_published).toBe(true);
    await page.getByRole('button', { name: `Editar ${kind.name}`, exact: true }).click();
    await expect(control).toBeChecked();
    await page.reload();
    await page.getByRole('button', { name: kind.tab, exact: true }).click();
    await expect(row).toContainText('Exibido no site');
    await publicReady(page);
    if (kind.table === 'tools') await expect(page.getByRole('listitem', { name: kind.name, exact: true })).toHaveCount(1);
    else await expect(page.locator('.project-card').filter({ hasText: kind.name })).toHaveCount(1);
    // Also cover list → hidden, rather than only the modal → hidden path.
    await page.goto('/admin');
    await page.getByRole('button', { name: kind.tab, exact: true }).click();
    await page.getByRole('button', { name: `Ocultar ${kind.name}`, exact: true }).click();
    await expect(row).toContainText('Oculto do site');
    await page.getByRole('button', { name: `Editar ${kind.name}`, exact: true }).click();
    await expect(control).not.toBeChecked();
    await publicReady(page);
    if (kind.table === 'tools') await expect(page.locator('.tools-marquee')).toHaveCount(0);
    else await expect(page.locator('.project-card')).toHaveCount(0);
  });
}

test('picker e logos centralizados cabem no modal em desktop, tablet e celular', async ({ page }, testInfo) => {
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    const rowIcon = page.locator('.admin-item-visual .technology-icon');
    const alignment = await rowIcon.evaluate(icon => {
      const box = icon.getBoundingClientRect();
      const parent = icon.parentElement!.getBoundingClientRect();
      return { dx: Math.abs(box.x + box.width / 2 - parent.x - parent.width / 2), dy: Math.abs(box.y + box.height / 2 - parent.y - parent.height / 2), width: box.width, height: box.height };
    });
    expect(alignment.dx).toBeLessThanOrEqual(1);
    expect(alignment.dy).toBeLessThanOrEqual(1);
    expect(alignment.width).toBeGreaterThanOrEqual(30);
    expect(alignment.height).toBeGreaterThanOrEqual(30);
    if (width === 1440 || width === 375) {
      const path = testInfo.outputPath(`knowledge-list-${width}.png`);
      await page.screenshot({ path, fullPage: true });
      await testInfo.attach(`Listagem de conhecimentos ${width}px`, { path, contentType: 'image/png' });
    }
    await page.getByRole('button', { name: 'Novo conhecimento', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    if (width === 1440 || width === 375) {
      const path = testInfo.outputPath(`knowledge-modal-${width}.png`);
      await page.screenshot({ path });
      await testInfo.attach(`Modal de conhecimentos ${width}px`, { path, contentType: 'image/png' });
    }
    for (const selector of ['.admin-modal', '.icon-catalog', '.icon-picker']) {
      const dimensions = await page.locator(selector).evaluateAll(elements => elements.map(element => ({ client: element.clientWidth, scroll: element.scrollWidth, left: element.getBoundingClientRect().left, right: element.getBoundingClientRect().right })));
      for (const box of dimensions) {
        expect(box.scroll, `${selector} at ${width}px`).toBeLessThanOrEqual(box.client + 1);
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(width);
      }
    }
    await dialog.getByPlaceholder('Buscar tecnologia ou ícone…').fill('React');
    const button = dialog.getByRole('button', { name: 'React', exact: true });
    await expect(button).toBeVisible();
    await button.click();
    const sizes = await dialog.locator('.icon-preview .technology-icon, .icon-preview svg').evaluateAll(elements => elements.map(el => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height })));
    expect(sizes).toHaveLength(2);
    for (const size of sizes) { expect(size.w).toBe(32); expect(size.h).toBe(32); }
    await page.keyboard.press('Escape');
  }
});
