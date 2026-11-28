import { test, expect, login, publicReady } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  // Source/artifact writes from parallel validation must not reload an open editor.
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const width of [375, 1440]) {
  test(`Bio salva no desenvolvedor aparece no Sobre após recarregar em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    const bio = 'Construo soluções que conectam pessoas e tecnologia.\nPreservar esta quebra de linha.\n\nMinha bio personalizada <strong>é texto, não HTML</strong>.';
    const contentBefore = structuredClone(mock.tables.site_content[0]);
    await login(page);
    await page.getByRole('button', { name: 'Desenvolvedor', exact: true }).click();
    await page.getByRole('button', { name: 'Editar', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Editar desenvolvedor', exact: true });
    await dialog.getByRole('textbox', { name: 'Bio', exact: true }).fill(bio);
    await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(mock.tables.developer_profile[0].bio).toBe(bio);
    expect(mock.tables.site_content[0]).toEqual(contentBefore);
    await page.reload();
    await page.getByRole('button', { name: 'Desenvolvedor', exact: true }).click();
    await page.getByRole('button', { name: 'Editar', exact: true }).click();
    await expect(dialog.getByRole('textbox', { name: 'Bio', exact: true })).toHaveValue(bio);
    await publicReady(page);
    const about = page.locator('#sobre');
    const publicBio = about.locator('.developer-bio');
    await expect(publicBio).toHaveText(bio);
    await expect(publicBio.locator('strong')).toHaveCount(0);
    await expect(publicBio).toHaveCSS('white-space', 'pre-line');
    await expect(about).toContainText('Primeiro texto E2E.');
    await expect(about).toContainText('Segundo texto E2E.');
    await expect(about.locator('.skill-list')).toHaveCount(0);
    const geometry = await publicBio.boundingBox();
    expect(geometry!.x).toBeGreaterThanOrEqual(0);
    expect(geometry!.x + geometry!.width).toBeLessThanOrEqual(width);
    await page.reload();
    await expect(publicBio).toHaveText(bio);
    await about.screenshot({ path: testInfo.outputPath(`about-bio-${width}.png`), animations: 'disabled' });
  });
}

for (const bio of ['', '  \n  ', null]) {
  test(`Bio ${bio === null ? 'nula' : bio ? 'com espaços' : 'vazia'} não cria parágrafo vazio nem destaques fixos`, async ({ page, mock }) => {
    mock.tables.developer_profile[0].bio = bio;
    await publicReady(page);
    await expect(page.locator('#sobre .developer-bio')).toHaveCount(0);
    await expect(page.locator('#sobre .about-body > p')).toHaveText(['Primeiro texto E2E.', 'Segundo texto E2E.']);
    await expect(page.locator('#sobre .skill-list')).toHaveCount(0);
  });
}

test('Sobre sem bio nem textos adicionais não cria bloco vazio', async ({ page, mock }) => {
  mock.tables.developer_profile[0].bio = '';
  mock.tables.site_content[0].about_text_one = ' \n ';
  mock.tables.site_content[0].about_text_two = '';
  await publicReady(page);
  await expect(page.locator('#sobre .about-body, #sobre .skill-list')).toHaveCount(0);
});

test('limpar a Bio salva remove o texto do site após reload sem apagar os textos Sobre', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Desenvolvedor', exact: true }).click();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Bio', exact: true }).fill('');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(mock.tables.developer_profile[0].bio).toBe('');
  await publicReady(page);
  await page.reload();
  await expect(page.locator('#sobre .developer-bio')).toHaveCount(0);
  await expect(page.locator('#sobre')).not.toContainText('Bio de teste');
  await expect(page.locator('#sobre')).toContainText('Primeiro texto E2E.');
});

test('falha ao salvar Bio preserva rascunho e site anterior; nova tentativa publica no mock', async ({ page, mock, context }) => {
  const previous = mock.tables.developer_profile[0].bio;
  await login(page);
  await page.getByRole('button', { name: 'Desenvolvedor', exact: true }).click();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Bio', exact: true }).fill('Bio nova após falha controlada.');
  mock.failNext('developer_profile', 'POST');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Falha simulada ao salvar.');
  await expect(dialog.getByRole('textbox', { name: 'Bio', exact: true })).toHaveValue('Bio nova após falha controlada.');
  expect(mock.tables.developer_profile[0].bio).toBe(previous);
  const visitor = await context.newPage();
  await publicReady(visitor);
  await expect(visitor.locator('#sobre .developer-bio')).toHaveText(String(previous));
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await visitor.reload();
  await expect(visitor.locator('#sobre .developer-bio')).toHaveText('Bio nova após falha controlada.');
  await visitor.close();
});
