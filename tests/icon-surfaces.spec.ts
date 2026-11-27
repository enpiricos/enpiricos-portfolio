import type { Locator, Page, TestInfo } from '@playwright/test';
import { siBun, siGithub, siJavascript, siReact, siTypescript, siVite } from 'simple-icons';
import { test, expect, login, publicReady } from './fixtures/supabase';

const brands = [
  ['Bun', siBun], ['React', siReact], ['Vite', siVite],
  ['TypeScript', siTypescript], ['GitHub', siGithub], ['JavaScript', siJavascript],
] as const;
const names = [...brands.map(([name]) => name), 'Oracle', 'Code2', 'Unknown'];
const iconLabel = (name: string) => name === 'Unknown' ? `${name}: ícone não encontrado` : name;

async function transparentSurface(icon: Locator) {
  await expect(icon).toHaveCount(1);
  const surfaces = await icon.evaluate(element => [element, ...element.children].map(node => {
    const style = getComputedStyle(node);
    return { background: style.backgroundColor, image: style.backgroundImage, shadow: style.boxShadow };
  }));
  for (const surface of surfaces) {
    expect(surface).toEqual({ background: 'rgba(0, 0, 0, 0)', image: 'none', shadow: 'none' });
  }
  await expect(icon).toHaveCSS('width', '32px');
  await expect(icon).toHaveCSS('height', '32px');
}

async function brandArtwork(icon: Locator, name: string) {
  await transparentSurface(icon);
  const brand = brands.find(([brandName]) => brandName === name)?.[1];
  if (brand) {
    await expect(icon.locator('path')).toHaveAttribute('fill', `#${brand.hex}`);
    await expect(icon.locator('path')).toHaveAttribute('d', brand.path);
  }
  if (name === 'JavaScript') {
    await expect(icon.locator('path')).toHaveCSS('stroke', 'rgb(100, 116, 139)');
    await expect(icon.locator('path')).toHaveCSS('stroke-width', '0.45px');
    await expect(icon.locator('path')).toHaveCSS('paint-order', /^stroke/);
  }
  if (name === 'Oracle') await decodedImage(icon.locator('img'));
}

async function decodedImage(image: Locator) {
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  await image.evaluate((element: HTMLImageElement) => element.decode());
  await expect(image).toHaveCSS('object-fit', 'contain');
}

async function snapshot(page: Page, testInfo: TestInfo, name: string, target?: Locator) {
  const path = testInfo.outputPath(`${name}.png`);
  if (target) await target.screenshot({ path, animations: 'disabled' });
  else await page.screenshot({ path, animations: 'disabled', fullPage: true });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

for (const width of [375, 1440]) {
  test(`ícones sem placas: seletor, prévia, lista e faixa em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    const template = mock.tables.tools[0];
    mock.tables.tools = names.map((name, index) => ({
      ...template, id: `surface-${index}`, name, icon_name: name, sort_order: index,
    }));
    await login(page);
    await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
    for (const name of names) {
      await brandArtwork(page.locator('.admin-item-visual').getByRole('img', { name: iconLabel(name), exact: true }), name);
    }
    await snapshot(page, testInfo, `icon-list-${width}`);

    await page.getByRole('button', { name: 'Novo conhecimento', exact: true }).click();
    const dialog = page.getByRole('dialog');
    const catalogSurfaces = await dialog.locator('.icon-picker .technology-icon').evaluateAll(icons => icons.map(icon => getComputedStyle(icon).backgroundColor));
    expect(catalogSurfaces.length).toBeGreaterThan(60);
    expect(catalogSurfaces.every(color => color === 'rgba(0, 0, 0, 0)')).toBe(true);
    for (const name of names.filter(name => name !== 'Unknown')) {
      await dialog.getByPlaceholder('Buscar tecnologia ou ícone…').fill(name);
      const button = dialog.getByRole('button', { name, exact: true });
      await brandArtwork(button.locator('.technology-icon'), name);
      await button.click();
      await brandArtwork(dialog.locator('.icon-preview .technology-icon'), name);
    }
    await dialog.getByPlaceholder('Buscar tecnologia ou ícone…').fill('Bun');
    await dialog.getByRole('button', { name: 'Bun', exact: true }).click();
    await snapshot(page, testInfo, `icon-picker-${width}`, dialog);
    for (const selector of ['.admin-modal', '.icon-catalog', '.icon-picker']) {
      const dimensions = await page.locator(selector).evaluateAll(elements => elements.map(element => ({
        client: element.clientWidth, scroll: element.scrollWidth,
      })));
      for (const box of dimensions) expect(box.scroll).toBeLessThanOrEqual(box.client + 1);
    }
    await page.keyboard.press('Escape');

    await publicReady(page);
    const sequence = page.locator('.tools-sequence').first();
    for (const name of names) {
      // Marquee artwork is intentionally aria-hidden; the item supplies its name.
      await brandArtwork(sequence.locator(`.technology-icon[aria-label="${iconLabel(name)}"]`), name);
    }
    await snapshot(page, testInfo, `icon-marquee-${width}`, page.locator('.tools-marquee'));
  });

  test(`upload transparente mantém cores e contain no modal, lista e faixa em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    // Wide transparent artwork contains both white and dark shapes, without a tile.
    const artwork = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 32"><path fill="#fff" d="M4 4h24v24H4z"/><path fill="#171717" d="M36 4h24v24H36z"/><path fill="#0055f0" d="M68 4h24v24H68z"/></svg>');
    await login(page);
    await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
    await page.getByRole('button', { name: 'Editar React', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Enviar imagem do conhecimento', { exact: true }).setInputFiles({
      name: 'transparent-artwork.svg', mimeType: 'image/svg+xml', buffer: artwork,
    });
    const preview = dialog.locator('.icon-preview .technology-icon');
    await expect(preview.locator('img')).toHaveCount(1);
    await transparentSurface(preview);
    await decodedImage(preview.locator('img'));
    await expect(preview.locator('img')).toHaveCSS('filter', /drop-shadow/);
    expect([...mock.storage.values()][0]).toEqual(artwork);
    await snapshot(page, testInfo, `icon-upload-preview-${width}`, dialog.locator('.selected-icon'));
    await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    const url = String(mock.tables.tools[0].icon_url);
    const row = page.locator('.admin-item-visual .technology-icon');
    await transparentSurface(row);
    await decodedImage(row.locator('img'));
    await expect(row.locator('img')).toHaveAttribute('src', url);
    await publicReady(page);
    const publicIcon = page.locator('.tools-sequence').first().locator('.technology-icon');
    await transparentSurface(publicIcon);
    await decodedImage(publicIcon.locator('img'));
    await expect(publicIcon.locator('img')).toHaveAttribute('src', url);
    const originalColors = await publicIcon.locator('img').evaluate(async (image: HTMLImageElement) => {
      const svg = new DOMParser().parseFromString(await (await fetch(image.src)).text(), 'image/svg+xml');
      return [...svg.querySelectorAll('path')].map(path => path.getAttribute('fill'));
    });
    expect(originalColors).toEqual(['#fff', '#171717', '#0055f0']);
    await snapshot(page, testInfo, `icon-upload-marquee-${width}`, page.locator('.tools-marquee'));
  });
}
