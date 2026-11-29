import type { Page } from '@playwright/test';
import { test, expect, login, publicReady, logoFile, SUPABASE_URL, type Row } from './fixtures/supabase';

const educationRow = (overrides: Row = {}): Row => ({
  id: '00000000-0000-4000-8000-000000000801', kind: 'education', title: 'Curso fictício E2E',
  institution: 'Instituição fictícia E2E', description: '', year: null, logo_url: '', certificate_url: '',
  is_published: true, created_at: '2026-01-01T00:00:00Z', ...overrides,
});
const dialog = (page: Page) => page.getByRole('dialog');
const manager = (page: Page) => page.getByRole('region', { name: 'Gerenciar formação', exact: true });
const tabButton = (page: Page) => page.getByRole('navigation', { name: 'Administração' }).getByRole('button', { name: 'Formação', exact: true });
async function educationTab(page: Page) {
  await tabButton(page).click();
  await expect(manager(page).getByRole('button', { name: 'Nova formação', exact: true })).toBeEnabled();
}
const save = (page: Page) => dialog(page).getByRole('button', { name: 'Salvar alterações', exact: true }).click();
const calls = (entries: { method: string; path: string }[], method: string) => entries.filter(call => call.path === '/rest/v1/education' && call.method === method);
const pdfFile = { name: 'certificado-ficticio.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% Certificado fictício somente E2E\n%%EOF') };
const pngFile = { name: 'certificado-ficticio.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0ioAAAAASUVORK5CYII=', 'base64') };
const certificateInput = (page: Page) => dialog(page).getByLabel('Enviar certificado', { exact: true });
const certificateUrl = (page: Page) => dialog(page).getByRole('textbox', { name: 'URL do certificado (opcional)', exact: true });
async function fillRequired(page: Page, title = 'Curso fictício criado') {
  await dialog(page).getByRole('textbox', { name: 'Curso ou certificado', exact: true }).fill(title);
  await dialog(page).getByRole('textbox', { name: 'Instituição', exact: true }).fill('Instituição fictícia criada');
}

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const width of [375, 1440]) {
  test(`formação: cadastrar, editar, reload, público, visibilidade e exclusão em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await login(page);
    expect(calls(mock.calls, 'GET')).toHaveLength(0);
    await educationTab(page);
    await expect(manager(page)).toContainText('Nenhuma formação cadastrada.');
    const query = new URLSearchParams(mock.calls.find(call => call.path === '/rest/v1/education' && call.method === 'GET')!.query);
    expect(query.get('select')).toBe('*');
    expect(query.get('order')).toBe('created_at.asc,id.asc');
    await manager(page).getByRole('button', { name: 'Nova formação', exact: true }).click();
    await expect(dialog(page).getByRole('combobox', { name: 'Tipo', exact: true })).toHaveValue('education');
    await expect(dialog(page).getByRole('switch', { name: 'Exibir formação no site' })).toBeChecked();
    await fillRequired(page, '  Certificado fictício criado  ');
    await dialog(page).getByRole('combobox', { name: 'Tipo', exact: true }).selectOption('certification');
    await dialog(page).getByRole('textbox', { name: 'Ano (opcional)', exact: true }).fill('2026');
    await dialog(page).getByRole('textbox', { name: 'Descrição (opcional)', exact: true }).fill('Descrição fictícia.\nSegunda linha.');
    await certificateUrl(page).fill('https://example.test/certificado');
    await expect(dialog(page)).toContainText('Os arquivos enviados são públicos por link. Não envie documentos com dados pessoais sensíveis.');
    await expect(dialog(page)).toContainText('Ocultar ou excluir o registro não torna os arquivos privados');
    expect(await dialog(page).evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await dialog(page).screenshot({ path: testInfo.outputPath(`education-editor-${width}.png`) });
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    expect(mock.tables.education).toHaveLength(1);
    expect(mock.tables.education[0]).toMatchObject({ kind: 'certification', title: 'Certificado fictício criado', institution: 'Instituição fictícia criada', year: 2026, is_published: true });
    await page.reload();
    await educationTab(page);
    await page.getByRole('button', { name: 'Editar Certificado fictício criado', exact: true }).click();
    await expect(certificateUrl(page)).toHaveValue('https://example.test/certificado');
    await expect(dialog(page).getByRole('textbox', { name: 'Ano (opcional)', exact: true })).toHaveValue('2026');
    await dialog(page).getByRole('textbox', { name: 'Curso ou certificado', exact: true }).fill('Certificado fictício editado');
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    await publicReady(page);
    const section = page.locator('#formacao');
    await expect(section.getByRole('heading', { name: 'Formação e certificações', exact: true })).toBeVisible();
    await expect(section.getByRole('list', { name: 'Formação e certificados', exact: true }).getByRole('listitem')).toHaveCount(1);
    await expect(section.getByRole('heading', { name: 'Certificado fictício editado', exact: true })).toBeVisible();
    await expect(section.locator('.education-description')).toHaveText('Descrição fictícia.\nSegunda linha.');
    const link = section.getByRole('link', { name: 'Ver certificado de Certificado fictício editado', exact: true });
    await expect(link).toHaveAttribute('href', 'https://example.test/certificado');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(await page.locator('#sobre').evaluate(element => element.nextElementSibling?.id)).toBe('formacao');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await section.screenshot({ path: testInfo.outputPath(`education-public-${width}.png`) });
    const publicQuery = mock.calls.filter(call => call.path === '/rest/v1/education' && call.method === 'GET').at(-1)!;
    expect(new URLSearchParams(publicQuery.query).get('is_published')).toBe('eq.true');
    await page.goto('/admin');
    await educationTab(page);
    await page.getByRole('button', { name: 'Ocultar Certificado fictício editado', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Exibir Certificado fictício editado', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Editar Certificado fictício editado', exact: true }).click();
    await expect(dialog(page).getByRole('switch', { name: 'Exibir formação no site' })).not.toBeChecked();
    await dialog(page).getByRole('button', { name: 'Cancelar', exact: true }).click();
    await publicReady(page);
    await expect(section).toHaveCount(0);
    await page.goto('/admin');
    await educationTab(page);
    await page.getByRole('button', { name: 'Exibir Certificado fictício editado', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Ocultar Certificado fictício editado', exact: true })).toBeEnabled();
    page.once('dialog', prompt => prompt.dismiss());
    await page.getByRole('button', { name: 'Excluir Certificado fictício editado', exact: true }).click();
    expect(calls(mock.calls, 'DELETE')).toHaveLength(0);
    page.once('dialog', async prompt => { expect(prompt.message()).toContain('Os arquivos enviados continuarão públicos por link.'); await prompt.accept(); });
    await page.getByRole('button', { name: 'Excluir Certificado fictício editado', exact: true }).click();
    await expect(manager(page)).toContainText('Nenhuma formação cadastrada.');
    expect(mock.tables.education).toHaveLength(0);
    await publicReady(page);
    await expect(section).toHaveCount(0);
  });
}

for (const missing of [false, true]) {
  test(`formação: ${missing ? 'tabela ausente' : 'erro de carga'} bloqueia escrita e permite retry`, async ({ page, mock, context }) => {
    mock.tables.education.push(educationRow());
    let fail = true;
    await context.route(`${SUPABASE_URL}/rest/v1/education*`, async route => {
      if (route.request().method() === 'GET' && fail) return route.fulfill({ status: missing ? 404 : 500, contentType: 'application/json', body: JSON.stringify({ code: missing ? 'PGRST205' : 'E2E_FAILURE', message: 'Consulta de teste indisponível.' }) });
      await route.fallback();
    });
    await login(page);
    await tabButton(page).click();
    await expect(manager(page).getByRole('alert')).toContainText(missing ? 'A tabela de formação ainda não está disponível.' : 'Não foi possível carregar a formação.');
    await expect(manager(page).getByRole('button', { name: 'Nova formação' })).toBeDisabled();
    expect(calls(mock.calls, 'POST')).toHaveLength(0);
    fail = false;
    await manager(page).getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true })).toBeVisible();
    await expect(manager(page).getByRole('button', { name: 'Nova formação' })).toBeEnabled();
    expect(mock.tables.education).toHaveLength(1);
  });
}

test('formação: falha ao salvar conserva rascunho, restaura foco, Escape e repetição', async ({ page, mock }) => {
  mock.tables.education.push(educationRow());
  await login(page);
  await educationTab(page);
  const opener = page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true });
  await opener.click();
  await fillRequired(page, 'Rascunho fictício preservado');
  await certificateUrl(page).fill('https://example.test/draft.pdf');
  mock.failNext('education');
  await save(page);
  await expect(page.getByRole('alert')).toHaveText('Falha simulada ao salvar.');
  await expect(dialog(page).getByRole('textbox', { name: 'Curso ou certificado', exact: true })).toHaveValue('Rascunho fictício preservado');
  await expect(certificateUrl(page)).toHaveValue('https://example.test/draft.pdf');
  await expect(dialog(page).getByRole('button', { name: 'Salvar alterações', exact: true })).toBeFocused();
  expect(mock.tables.education[0].title).toBe('Curso fictício E2E');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await fillRequired(page, 'Rascunho fictício salvo');
  await save(page);
  await expect(dialog(page)).toHaveCount(0);
  expect(mock.tables.education[0].title).toBe('Rascunho fictício salvo');
});

test('formação: modal fecha por X, Escape e backdrop e restaura acionador', async ({ page }) => {
  await login(page);
  await educationTab(page);
  const opener = manager(page).getByRole('button', { name: 'Nova formação', exact: true });
  for (const method of ['x', 'escape', 'backdrop']) {
    await opener.click();
    await expect(dialog(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog(page).getByRole('button', { name: 'Fechar modal' })).toBeFocused();
    if (method === 'x') await dialog(page).getByRole('button', { name: 'Fechar modal' }).click();
    else if (method === 'escape') await page.keyboard.press('Escape');
    else await page.locator('.modal-backdrop').click({ position: { x: 2, y: 2 } });
    await expect(dialog(page)).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
});

test('formação: uma gravação por vez e modal bloqueado durante resposta pendente', async ({ page, mock, context }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let posts = 0;
  await context.route(`${SUPABASE_URL}/rest/v1/education*`, async route => {
    if (route.request().method() === 'POST') { posts++; await gate; }
    await route.fallback();
  });
  await login(page);
  await educationTab(page);
  await manager(page).getByRole('button', { name: 'Nova formação', exact: true }).click();
  await fillRequired(page);
  await dialog(page).getByRole('button', { name: 'Salvar alterações', exact: true }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  try {
    await expect.poll(() => posts).toBe(1);
    await expect(dialog(page).getByRole('button', { name: 'Fechar modal' })).toBeDisabled();
    await expect(dialog(page).getByRole('textbox', { name: 'Instituição', exact: true })).toBeDisabled();
    await page.keyboard.press('Escape');
    await page.locator('.modal-backdrop').click({ position: { x: 2, y: 2 } });
    await expect(dialog(page)).toBeVisible();
  } finally { release(); }
  await expect(dialog(page)).toHaveCount(0);
  expect(calls(mock.calls, 'POST')).toHaveLength(1);
  expect(mock.tables.education).toHaveLength(1);
});

test('formação: visibilidade e exclusão com falha ou resposta divergente não confirmam sucesso', async ({ page, mock, context }) => {
  mock.tables.education.push(educationRow());
  await login(page);
  await educationTab(page);
  mock.failNext('education');
  await page.getByRole('button', { name: 'Ocultar Curso fictício E2E', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Falha simulada ao salvar.');
  expect(mock.tables.education[0].is_published).toBe(true);
  await context.route(`${SUPABASE_URL}/rest/v1/education*`, async route => {
    if (route.request().method() === 'PATCH') return route.fulfill({ contentType: 'application/json', body: JSON.stringify(educationRow()) });
    if (route.request().method() === 'DELETE') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'outro-id' }) });
    await route.fallback();
  });
  await page.getByRole('button', { name: 'Ocultar Curso fictício E2E', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('O banco não confirmou a visibilidade da formação.');
  page.once('dialog', prompt => prompt.accept());
  await page.getByRole('button', { name: 'Excluir Curso fictício E2E', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('O banco não confirmou a exclusão da formação.');
  await expect(page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true })).toBeEnabled();
  expect(mock.tables.education).toHaveLength(1);
});

for (const response of [null, {}, educationRow({ id: 'outro-id' })]) {
  test(`formação: save sem confirmação preserva editor (${JSON.stringify(response?.id ?? response)})`, async ({ page, mock, context }) => {
    mock.tables.education.push(educationRow());
    await login(page);
    await educationTab(page);
    await page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true }).click();
    await fillRequired(page, 'Rascunho sem confirmação');
    await context.route(`${SUPABASE_URL}/rest/v1/education*`, async route => {
      if (route.request().method() === 'PATCH') return route.fulfill({ contentType: 'application/json', body: JSON.stringify(response) });
      await route.fallback();
    });
    await save(page);
    await expect(page.getByRole('alert')).toHaveText('O banco não confirmou a formação salva. Tente novamente.');
    await expect(dialog(page).getByRole('textbox', { name: 'Curso ou certificado', exact: true })).toHaveValue('Rascunho sem confirmação');
    expect(mock.tables.education[0].title).toBe('Curso fictício E2E');
  });
}

for (const file of [pdfFile, pngFile]) {
  test(`certificado ${file.mimeType}: upload confirmado, rascunho, persistência e remoção sem apagar objeto`, async ({ page, mock }) => {
    mock.tables.education.push(educationRow());
    await login(page);
    await educationTab(page);
    await page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true }).click();
    await expect(certificateInput(page)).toHaveAttribute('accept', 'application/pdf,image/png,image/jpeg,image/webp');
    await certificateInput(page).setInputFiles(file);
    await expect(dialog(page).getByRole('link', { name: 'Ver arquivo', exact: true })).toBeVisible();
    const key = [...mock.storage.keys()][0];
    expect(key).toMatch(new RegExp(`^education/certificates/[0-9a-f-]{36}\\.${file.mimeType === 'application/pdf' ? 'pdf' : 'png'}$`));
    expect(mock.storage.get(key)).toEqual(file.buffer);
    expect(mock.tables.education[0].certificate_url).toBe('');
    expect(calls(mock.calls, 'PATCH')).toHaveLength(0);
    const url = `${SUPABASE_URL}/storage/v1/object/public/profile-assets/${key}`;
    await expect(certificateUrl(page)).toHaveValue(url);
    await expect(dialog(page).getByRole('link', { name: 'Ver arquivo', exact: true })).toHaveAttribute('target', '_blank');
    await expect(dialog(page).getByRole('link', { name: 'Ver arquivo', exact: true })).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(dialog(page).locator('iframe, embed, object')).toHaveCount(0);
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    await page.reload();
    await educationTab(page);
    await page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true }).click();
    await expect(certificateUrl(page)).toHaveValue(url);
    await dialog(page).getByRole('button', { name: 'Remover certificado', exact: true }).click();
    await expect(certificateUrl(page)).toHaveValue('');
    expect(mock.tables.education[0].certificate_url).toBe(url);
    await dialog(page).getByRole('button', { name: 'Cancelar', exact: true }).click();
    await publicReady(page);
    await expect(page.locator('#formacao').getByRole('link', { name: 'Ver certificado de Curso fictício E2E', exact: true })).toHaveAttribute('href', url);
    await page.goto('/admin');
    await educationTab(page);
    await page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true }).click();
    await dialog(page).getByRole('button', { name: 'Remover certificado', exact: true }).click();
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    expect(mock.tables.education[0].certificate_url).toBe('');
    expect(mock.storage.has(key)).toBe(true);
    expect(mock.calls.filter(call => call.method === 'DELETE' && call.path.includes('/storage/'))).toHaveLength(0);
  });
}

test('brasão: upload proporcional, salvar, reload, público e remoção somente do vínculo', async ({ page, mock }) => {
  mock.tables.education.push(educationRow());
  await login(page);
  await educationTab(page);
  await page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true }).click();
  await dialog(page).getByLabel('Brasão da instituição', { exact: true }).setInputFiles(logoFile);
  const preview = dialog(page).getByRole('img', { name: 'Prévia: Brasão da instituição', exact: true });
  await expect(preview).toBeVisible();
  await preview.evaluate((element: HTMLImageElement) => element.decode());
  await expect(preview).toHaveCSS('object-fit', 'contain');
  const key = [...mock.storage.keys()][0];
  expect(key).toMatch(/^education\/logos\/[0-9a-f-]{36}\.svg$/);
  expect(mock.tables.education[0].logo_url).toBe('');
  await save(page);
  await expect(dialog(page)).toHaveCount(0);
  await page.reload();
  await educationTab(page);
  const adminImage = manager(page).getByRole('img', { name: 'Brasão de Instituição fictícia E2E', exact: true });
  await adminImage.evaluate((element: HTMLImageElement) => element.decode());
  await expect(adminImage).toHaveCSS('object-fit', 'contain');
  await publicReady(page);
  const publicImage = page.locator('#formacao').getByRole('img', { name: 'Brasão de Instituição fictícia E2E', exact: true });
  await publicImage.scrollIntoViewIfNeeded();
  await publicImage.evaluate((element: HTMLImageElement) => element.decode());
  await expect(publicImage).toHaveCSS('object-fit', 'contain');
  await page.goto('/admin');
  await educationTab(page);
  await page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Remover imagem', exact: true }).click();
  expect(mock.tables.education[0].logo_url).not.toBe('');
  await save(page);
  await expect(dialog(page)).toHaveCount(0);
  expect(mock.tables.education[0].logo_url).toBe('');
  expect(mock.storage.has(key)).toBe(true);
});

for (const target of ['logo', 'certificate'] as const) {
  test(`${target}: MIME herdado/desconhecido, tamanho e erro do servidor preservam rascunho`, async ({ page, mock, context }) => {
    mock.tables.education.push(educationRow({ certificate_url: 'https://example.test/original.pdf' }));
    await login(page);
    await educationTab(page);
    await page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true }).click();
    await fillRequired(page, 'Rascunho de upload');
    const input = target === 'logo' ? dialog(page).getByLabel('Brasão da instituição', { exact: true }) : certificateInput(page);
    for (const mimeType of ['text/html', 'constructor', ...(target === 'certificate' ? ['image/svg+xml'] : ['application/pdf'])]) {
      await input.setInputFiles({ name: 'invalid.bin', mimeType, buffer: Buffer.from('teste') });
      await expect(page.getByRole('alert')).toHaveText(target === 'logo' ? 'Escolha uma imagem PNG, JPG, WebP ou SVG.' : 'Escolha um certificado PDF, PNG, JPG ou WebP.');
    }
    await input.setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
    await expect(page.getByRole('alert')).toHaveText('O arquivo deve ter no máximo 5 MB.');
    expect(mock.storage.size).toBe(0);
    await context.route(`${SUPABASE_URL}/storage/v1/object/profile-assets/education/**`, route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Upload de teste indisponível.' }) }));
    await input.setInputFiles(target === 'logo' ? logoFile : pdfFile);
    await expect(page.getByRole('alert')).toContainText('Upload de teste indisponível.');
    await expect(dialog(page).getByRole('textbox', { name: 'Curso ou certificado', exact: true })).toHaveValue('Rascunho de upload');
    await expect(certificateUrl(page)).toHaveValue('https://example.test/original.pdf');
    expect(calls(mock.calls, 'PATCH')).toHaveLength(0);
    expect(mock.storage.size).toBe(0);
  });
}

test('certificado: resposta de storage sem caminho confirmado mantém URL anterior', async ({ page, mock, context }) => {
  mock.tables.education.push(educationRow({ certificate_url: 'https://example.test/original.pdf' }));
  await context.route(`${SUPABASE_URL}/storage/v1/object/profile-assets/education/certificates/*`, route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({}) }));
  await login(page);
  await educationTab(page);
  await page.getByRole('button', { name: 'Editar Curso fictício E2E', exact: true }).click();
  await certificateInput(page).setInputFiles(pdfFile);
  await expect(page.getByRole('alert')).toHaveText('O envio do arquivo não foi confirmado. Tente novamente.');
  await expect(certificateUrl(page)).toHaveValue('https://example.test/original.pdf');
  expect(calls(mock.calls, 'PATCH')).toHaveLength(0);
});

test('formação: campos obrigatórios, anos inteiros, limites e URLs seguras', async ({ page, mock }) => {
  await login(page);
  await educationTab(page);
  await manager(page).getByRole('button', { name: 'Nova formação', exact: true }).click();
  await save(page);
  await expect(page.getByRole('alert')).toHaveText('Informe o curso ou certificado.');
  await dialog(page).getByRole('textbox', { name: 'Curso ou certificado', exact: true }).fill('   Curso fictício   ');
  await dialog(page).getByRole('textbox', { name: 'Instituição', exact: true }).fill('   ');
  await save(page);
  await expect(page.getByRole('alert')).toHaveText('Informe a instituição.');
  await dialog(page).getByRole('textbox', { name: 'Instituição', exact: true }).fill('  Instituição fictícia  ');
  const year = dialog(page).getByRole('textbox', { name: 'Ano (opcional)', exact: true });
  for (const value of ['1e3', '20.5', '2026.5', '-200', '1899', '2201', 'abcd']) {
    await year.fill(value);
    await save(page);
    await expect(page.getByRole('alert')).toHaveText('Informe um ano inteiro entre 1900 e 2200, ou deixe o campo vazio.');
  }
  await year.fill('');
  for (const url of ['javascript:alert(1)', 'data:text/html,hello', '//example.test/file', 'https://user:pass@example.test/file', 'https://example.test/a b']) {
    await certificateUrl(page).fill(url);
    await expect(dialog(page).getByRole('link', { name: 'Ver arquivo', exact: true })).toHaveCount(0);
    await save(page);
    await expect(page.getByRole('alert')).toHaveText('Informe uma URL com http:// ou https://, sem credenciais, ou deixe o campo vazio.');
  }
  expect(calls(mock.calls, 'POST')).toHaveLength(0);
  await expect(dialog(page).getByRole('textbox', { name: 'Curso ou certificado', exact: true })).toHaveAttribute('maxlength', '180');
  await expect(dialog(page).getByRole('textbox', { name: 'Instituição', exact: true })).toHaveAttribute('maxlength', '180');
  await expect(dialog(page).getByRole('textbox', { name: 'Descrição (opcional)', exact: true })).toHaveAttribute('maxlength', '1200');
  await expect(certificateUrl(page)).toHaveAttribute('maxlength', '2048');
  await certificateUrl(page).fill('');
  await save(page);
  await expect(dialog(page)).toHaveCount(0);
  expect(mock.tables.education[0]).toMatchObject({ title: 'Curso fictício', institution: 'Instituição fictícia', year: null, description: '', certificate_url: '', logo_url: '', kind: 'education', is_published: true });
});

test('público: conteúdo literal, URLs perigosas sem links nem imagens e limites de ano', async ({ page, mock }) => {
  const literal = '<img src=x onerror=alert(1)> & formação';
  mock.tables.education.push(educationRow({ title: literal, institution: '<b>Instituição fictícia</b>', description: '<script>alert(1)</script>\nTexto literal.', year: 1900, logo_url: 'javascript:alert(1)', certificate_url: 'javascript:alert(1)' }),
    educationRow({ id: 'second', title: 'Limite superior fictício', year: 2200, certificate_url: 'https://example.test/certificado?x=1&y=2' }));
  await publicReady(page);
  const section = page.locator('#formacao');
  await expect(section.getByRole('heading', { name: literal, exact: true })).toHaveText(literal);
  await expect(section.locator('.education-institution').first()).toHaveText('<b>Instituição fictícia</b>');
  await expect(section.locator('.education-description')).toHaveText('<script>alert(1)</script>\nTexto literal.');
  await expect(section.locator('script, iframe, embed, object, img')).toHaveCount(0);
  await expect(section.getByRole('link')).toHaveCount(1);
  await expect(section.getByRole('link')).toHaveAttribute('href', 'https://example.test/certificado?x=1&y=2');
  await expect(section.locator('time')).toHaveText(['1900', '2200']);
});

for (const state of ['empty', 'hidden', 'failure', 'malformed'] as const) {
  test(`público: ${state} não mostra seção, menu ou exemplos`, async ({ page, mock, context }) => {
    if (state === 'hidden') mock.tables.education.push(educationRow({ is_published: false }));
    if (state === 'failure') mock.failNext('education', 'GET', 'Consulta pública indisponível.');
    if (state === 'malformed') {
      await context.route(`${SUPABASE_URL}/rest/v1/education*`, route => route.fulfill({ contentType: 'application/json', body: JSON.stringify([educationRow({ year: 2026.5 })]) }));
    }
    const educationLoaded = page.waitForResponse(response => new URL(response.url()).pathname === '/rest/v1/education');
    await publicReady(page);
    await educationLoaded;
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(page.locator('#formacao')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Formação', exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Formação e certificações', exact: true })).toHaveCount(0);
    await expect(page.locator('#sobre')).toBeVisible();
  });
}
