import type { Page } from '@playwright/test';
import { test, expect, login, publicReady, logoFile, SUPABASE_URL, type Row } from './fixtures/supabase';

const clientRow = (overrides: Row = {}): Row => ({
  id: '00000000-0000-4000-8000-000000000101', name: 'Cliente fictício E2E',
  description: 'Descrição de teste em memória.', website: 'https://example.test/client',
  logo_url: '', is_published: true, sort_order: 0, created_at: '2026-01-01T00:00:00Z', ...overrides,
});
async function clientsTab(page: Page) {
  await page.getByRole('navigation', { name: 'Administração' }).getByRole('button', { name: 'Clientes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Novo cliente', exact: true })).toBeEnabled();
}
const dialog = (page: Page) => page.getByRole('dialog');
const save = (page: Page) => dialog(page).getByRole('button', { name: 'Salvar alterações', exact: true }).click();
const clientCalls = (calls: { method: string; path: string }[], method: string) => calls.filter(call => call.path === '/rest/v1/clients' && call.method === method);

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const width of [375, 1440]) {
  test(`clientes: cadastrar, editar, recarregar, publicar e excluir em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await login(page);
    expect(clientCalls(mock.calls, 'GET')).toHaveLength(0);
    await clientsTab(page);
    await expect(page.getByText('Nenhum cliente cadastrado. Use o botão + para adicionar.')).toBeVisible();
    const load = mock.calls.find(call => call.path === '/rest/v1/clients' && call.method === 'GET')!;
    const query = new URLSearchParams(load.query);
    expect(query.get('select')).toBe('*');
    expect(query.get('order')).toBe('created_at.asc,id.asc');
    await page.getByRole('button', { name: 'Novo cliente', exact: true }).click();
    await dialog(page).getByRole('textbox', { name: 'Nome', exact: true }).fill('  Cliente fictício criado  ');
    await dialog(page).getByRole('textbox', { name: 'Descrição', exact: true }).fill('Descrição fictícia criada.');
    await dialog(page).getByRole('textbox', { name: 'Website', exact: true }).fill('https://example.test/created');
    await expect(dialog(page).getByRole('switch', { name: 'Exibir cliente no site' })).toBeChecked();
    expect(await dialog(page).evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await dialog(page).screenshot({ path: testInfo.outputPath(`client-editor-${width}.png`) });
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    expect(mock.tables.clients).toHaveLength(1);
    expect(mock.tables.clients[0].name).toBe('Cliente fictício criado');
    await page.reload();
    await clientsTab(page);
    await page.getByRole('button', { name: 'Editar Cliente fictício criado', exact: true }).click();
    await expect(dialog(page).getByRole('textbox', { name: 'Website', exact: true })).toHaveValue('https://example.test/created');
    await dialog(page).getByRole('textbox', { name: 'Nome', exact: true }).fill('Cliente fictício editado');
    await save(page);
    await expect(dialog(page)).toHaveCount(0);
    const manager = page.getByRole('region', { name: 'Gerenciar clientes' });
    expect(await manager.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await manager.screenshot({ path: testInfo.outputPath(`client-admin-${width}.png`) });
    await publicReady(page);
    const section = page.locator('#clientes');
    await expect(section.getByRole('heading', { name: 'Clientes que confiaram em nossas soluções' })).toBeVisible();
    await expect(section.getByRole('heading', { name: 'Cliente fictício editado', exact: true })).toBeVisible();
    await expect(section).toContainText('Descrição fictícia criada.');
    const link = section.getByRole('link', { name: 'Visitar site de Cliente fictício editado' });
    await expect(link).toHaveAttribute('href', 'https://example.test/created');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await section.screenshot({ path: testInfo.outputPath(`client-public-${width}.png`) });
    const publicLoad = mock.calls.filter(call => call.path === '/rest/v1/clients' && call.method === 'GET').at(-1)!;
    const publicQuery = new URLSearchParams(publicLoad.query);
    expect(publicQuery.get('is_published')).toBe('eq.true');
    for (const column of ['id', 'name', 'description', 'website', 'logo_url', 'is_published']) expect(publicQuery.get('select')?.split(',')).toContain(column);
    await page.goto('/admin');
    await clientsTab(page);
    page.once('dialog', prompt => prompt.dismiss());
    await page.getByRole('button', { name: 'Excluir Cliente fictício editado', exact: true }).click();
    expect(mock.tables.clients).toHaveLength(1);
    page.once('dialog', prompt => prompt.accept());
    await page.getByRole('button', { name: 'Excluir Cliente fictício editado', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Editar Cliente fictício editado' })).toHaveCount(0);
    expect(mock.tables.clients).toHaveLength(0);
    await page.reload();
    await clientsTab(page);
    await expect(manager).toContainText('Nenhum cliente cadastrado.');
    await publicReady(page);
    await expect(section).toHaveCount(0);
  });
}

test('logo: upload confirmado, persistência, transparência no painel/público e remoção salva', async ({ page, mock }) => {
  mock.tables.clients.push(clientRow());
  await login(page);
  await clientsTab(page);
  await page.getByRole('button', { name: 'Editar Cliente fictício E2E' }).click();
  await dialog(page).getByLabel('Logo do cliente', { exact: true }).setInputFiles(logoFile);
  const preview = dialog(page).getByRole('img', { name: 'Prévia: Logo do cliente' });
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await expect(preview).toHaveCSS('object-fit', 'contain');
  await expect(preview).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(mock.tables.clients[0].logo_url).toBe('');
  const keys = [...mock.storage.keys()];
  expect(keys).toHaveLength(1);
  expect(keys[0]).toMatch(/^clients\/[0-9a-f-]{36}\.svg$/);
  expect(mock.storage.get(keys[0])?.toString()).toContain('<svg');
  await save(page);
  await expect(dialog(page)).toHaveCount(0);
  expect(mock.tables.clients[0].logo_url).toContain(`/profile-assets/${keys[0]}`);
  const adminLogo = page.locator('.client-admin-logo img');
  await expect(adminLogo).toHaveCSS('object-fit', 'contain');
  await expect(adminLogo).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.reload();
  await clientsTab(page);
  await expect(adminLogo).toHaveAttribute('src', String(mock.tables.clients[0].logo_url));
  await publicReady(page);
  const image = page.locator('#clientes img');
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  await expect(image).toHaveCSS('object-fit', 'contain');
  await expect(image).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.goto('/admin');
  await clientsTab(page);
  await page.getByRole('button', { name: 'Editar Cliente fictício E2E' }).click();
  await dialog(page).getByRole('button', { name: 'Remover imagem', exact: true }).click();
  await expect(dialog(page).getByRole('img')).toHaveCount(0);
  expect(mock.tables.clients[0].logo_url).not.toBe('');
  await save(page);
  await expect(dialog(page)).toHaveCount(0);
  await page.reload();
  await clientsTab(page);
  await expect(adminLogo).toHaveCount(0);
  expect(mock.tables.clients[0].logo_url).toBe('');
  await publicReady(page);
  await expect(page.locator('#clientes img')).toHaveCount(0);
  await expect(page.locator('#clientes h3')).toHaveText('Cliente fictício E2E');
});

test('Exibir/Ocultar sincroniza editor, reload e seção pública vazia', async ({ page, mock }) => {
  mock.tables.clients.push(clientRow());
  await login(page);
  await clientsTab(page);
  await page.getByRole('button', { name: 'Ocultar Cliente fictício E2E' }).click();
  await expect(page.getByRole('button', { name: 'Exibir Cliente fictício E2E' })).toBeEnabled();
  expect(mock.tables.clients[0].is_published).toBe(false);
  await page.getByRole('button', { name: 'Editar Cliente fictício E2E' }).click();
  await expect(dialog(page).getByRole('switch', { name: 'Exibir cliente no site' })).not.toBeChecked();
  await page.keyboard.press('Escape');
  await page.reload();
  await clientsTab(page);
  await expect(page.getByRole('button', { name: 'Exibir Cliente fictício E2E' })).toBeVisible();
  await publicReady(page);
  await expect(page.locator('#clientes')).toHaveCount(0);
  await page.goto('/admin');
  await clientsTab(page);
  await page.getByRole('button', { name: 'Exibir Cliente fictício E2E' }).click();
  await expect(page.getByRole('button', { name: 'Ocultar Cliente fictício E2E' })).toBeEnabled();
  await publicReady(page);
  await expect(page.locator('#clientes h3')).toHaveText('Cliente fictício E2E');
});

test('falha ao salvar conserva rascunho e toast desaparece; repetir salva uma vez', async ({ page, mock }) => {
  mock.tables.clients.push(clientRow());
  await login(page);
  await clientsTab(page);
  await page.getByRole('button', { name: 'Editar Cliente fictício E2E' }).click();
  await dialog(page).getByRole('textbox', { name: 'Nome', exact: true }).fill('Rascunho fictício preservado');
  await dialog(page).getByRole('textbox', { name: 'Descrição', exact: true }).fill('Descrição do rascunho');
  mock.failNext('clients');
  await save(page);
  await expect(page.getByRole('alert')).toHaveText('Falha simulada ao salvar.');
  await expect(dialog(page).getByRole('textbox', { name: 'Nome', exact: true })).toHaveValue('Rascunho fictício preservado');
  await expect(dialog(page).getByRole('textbox', { name: 'Descrição', exact: true })).toHaveValue('Descrição do rascunho');
  expect(mock.tables.clients[0].name).toBe('Cliente fictício E2E');
  await expect(page.getByRole('alert')).toHaveCount(0, { timeout: 6500 });
  await save(page);
  await expect(dialog(page)).toHaveCount(0);
  expect(mock.tables.clients[0].name).toBe('Rascunho fictício preservado');
  expect(clientCalls(mock.calls, 'PATCH')).toHaveLength(2);
});

test('nome obrigatório e websites inválidos bloqueiam gravação sem perder campos', async ({ page, mock }) => {
  await login(page);
  await clientsTab(page);
  await page.getByRole('button', { name: 'Novo cliente' }).click();
  await dialog(page).getByRole('textbox', { name: 'Nome', exact: true }).fill('   ');
  await save(page);
  await expect(page.getByRole('alert')).toHaveText('Informe o nome do cliente.');
  await dialog(page).getByRole('textbox', { name: 'Nome', exact: true }).fill('Cliente fictício válido');
  for (const website of ['javascript:alert(1)', 'data:text/html,test', '//example.test', 'ftp://example.test', 'example.test', 'https://']) {
    await dialog(page).getByRole('textbox', { name: 'Website', exact: true }).fill(website);
    await save(page);
    await expect(page.getByRole('alert')).toContainText('Informe um website com http:// ou https://');
    await expect(dialog(page).getByRole('textbox', { name: 'Website', exact: true })).toHaveValue(website);
  }
  expect(clientCalls(mock.calls, 'POST')).toHaveLength(0);
  await dialog(page).getByRole('textbox', { name: 'Website', exact: true }).fill('');
  await save(page);
  await expect(dialog(page)).toHaveCount(0);
  expect(mock.tables.clients[0].website).toBe('');
});

test('site não cria links perigosos de registros legados nem parágrafos vazios', async ({ page, mock }) => {
  mock.tables.clients.push(clientRow({ website: 'javascript:alert(1)', description: '' }), clientRow({ id: 'second', name: 'Cliente HTTP fictício', website: 'http://example.test/safe' }), clientRow({ id: 'hidden', name: 'Oculto fictício', is_published: false }));
  await publicReady(page);
  const section = page.locator('#clientes');
  await expect(section.locator('.client-card')).toHaveCount(2);
  const unsafe = section.locator('.client-card').filter({ hasText: 'Cliente fictício E2E' });
  await expect(unsafe.locator('a')).toHaveCount(0);
  await expect(unsafe.locator('p')).toHaveCount(0);
  await expect(section.getByRole('link')).toHaveCount(1);
  await expect(section.getByRole('link')).toHaveAttribute('href', 'http://example.test/safe');
});

for (const missing of [false, true]) {
  test(`${missing ? 'tabela ausente' : 'falha de consulta'}: bloqueia cadastro e permite tentar novamente`, async ({ page, mock, context }) => {
    mock.tables.clients.push(clientRow());
    let fail = true;
    await context.route(`${SUPABASE_URL}/rest/v1/clients*`, async route => {
      if (route.request().method() === 'GET' && fail) return route.fulfill({ status: missing ? 404 : 500, contentType: 'application/json', body: JSON.stringify({ code: missing ? 'PGRST205' : 'E2E_FAILURE', message: missing ? "Could not find the table 'public.clients' in the schema cache" : 'Consulta de teste indisponível.' }) });
      await route.fallback();
    });
    await login(page);
    await page.getByRole('navigation', { name: 'Administração' }).getByRole('button', { name: 'Clientes', exact: true }).click();
    const manager = page.getByRole('region', { name: 'Gerenciar clientes' });
    await expect(manager.getByRole('alert')).toContainText(missing ? 'A tabela de clientes ainda não está disponível.' : 'Não foi possível carregar os clientes.');
    await expect(page.getByRole('button', { name: 'Novo cliente' })).toBeDisabled();
    expect(clientCalls(mock.calls, 'POST')).toHaveLength(0);
    fail = false;
    await manager.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByRole('button', { name: 'Editar Cliente fictício E2E' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Novo cliente' })).toBeEnabled();
    await expect(manager.getByRole('alert')).toHaveCount(0);
    expect(mock.tables.clients).toHaveLength(1);
  });
}

test('uploads rejeitam MIME desconhecido/propriedade herdada e mais de 5 MB; falha mantém imagem e rascunho', async ({ page, mock, context }) => {
  mock.tables.clients.push(clientRow());
  await login(page);
  await clientsTab(page);
  await page.getByRole('button', { name: 'Editar Cliente fictício E2E' }).click();
  await dialog(page).getByRole('textbox', { name: 'Nome', exact: true }).fill('Rascunho upload fictício');
  const file = dialog(page).getByLabel('Logo do cliente', { exact: true });
  for (const mimeType of ['text/html', 'constructor']) {
    await file.setInputFiles({ name: 'invalid.svg', mimeType, buffer: Buffer.from('<svg/>') });
    await expect(page.getByRole('alert')).toHaveText('Escolha uma imagem PNG, JPG, WebP ou SVG.');
  }
  await file.setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await expect(page.getByRole('alert')).toHaveText('A imagem deve ter no máximo 5 MB.');
  expect(mock.storage.size).toBe(0);
  await context.route(`${SUPABASE_URL}/storage/v1/object/profile-assets/clients/*`, route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Upload de teste indisponível.' }) }));
  await file.setInputFiles(logoFile);
  await expect(page.getByRole('alert')).toContainText('Upload de teste indisponível.');
  await expect(dialog(page).getByRole('textbox', { name: 'Nome', exact: true })).toHaveValue('Rascunho upload fictício');
  await expect(dialog(page).getByRole('img')).toHaveCount(0);
  expect(mock.tables.clients[0].logo_url).toBe('');
});

test('falhas de visibilidade e exclusão não alteram a lista nem parecem sucesso', async ({ page, mock }) => {
  mock.tables.clients.push(clientRow());
  await login(page);
  await clientsTab(page);
  mock.failNext('clients');
  await page.getByRole('button', { name: 'Ocultar Cliente fictício E2E' }).click();
  await expect(page.getByRole('alert')).toHaveText('Falha simulada ao salvar.');
  await expect(page.getByRole('button', { name: 'Ocultar Cliente fictício E2E' })).toBeEnabled();
  expect(mock.tables.clients[0].is_published).toBe(true);
  mock.failNext('clients', 'DELETE', 'Exclusão de teste indisponível.');
  page.once('dialog', prompt => prompt.accept());
  await page.getByRole('button', { name: 'Excluir Cliente fictício E2E' }).click();
  await expect(page.getByRole('alert')).toHaveText('Exclusão de teste indisponível.');
  await expect(page.getByRole('button', { name: 'Editar Cliente fictício E2E' })).toBeVisible();
  expect(mock.tables.clients).toHaveLength(1);
});

test('gravação/exclusão sem linha retornada não confirma sucesso', async ({ page, mock }) => {
  mock.tables.clients.push(clientRow());
  await login(page);
  await clientsTab(page);
  await page.getByRole('button', { name: 'Editar Cliente fictício E2E' }).click();
  await dialog(page).getByRole('textbox', { name: 'Nome', exact: true }).fill('Rascunho sem confirmação');
  mock.tables.clients = [];
  await save(page);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(dialog(page).getByRole('textbox', { name: 'Nome', exact: true })).toHaveValue('Rascunho sem confirmação');
  await expect(dialog(page).getByRole('button', { name: 'Salvar alterações', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  page.once('dialog', prompt => prompt.accept());
  await page.getByRole('button', { name: 'Excluir Cliente fictício E2E' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar Cliente fictício E2E' })).toBeVisible();
});

test('cliques repetidos no mesmo instante fazem uma única gravação e bloqueiam fechar enquanto salva', async ({ page, mock, context }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let posts = 0;
  await context.route(`${SUPABASE_URL}/rest/v1/clients*`, async route => {
    if (route.request().method() === 'POST') { posts++; await gate; }
    await route.fallback();
  });
  await login(page);
  await clientsTab(page);
  await page.getByRole('button', { name: 'Novo cliente' }).click();
  await dialog(page).getByRole('textbox', { name: 'Nome', exact: true }).fill('Clique duplo fictício');
  await dialog(page).getByRole('button', { name: 'Salvar alterações' }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect.poll(() => posts).toBe(1);
  await expect(dialog(page).getByRole('button', { name: 'Fechar modal' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeVisible();
  release();
  await expect(dialog(page)).toHaveCount(0);
  expect(mock.tables.clients).toHaveLength(1);
  expect(clientCalls(mock.calls, 'POST')).toHaveLength(1);
});

test('modal compartilhado fecha por X, Escape e backdrop e restaura foco', async ({ page }) => {
  await login(page);
  await clientsTab(page);
  const opener = page.getByRole('button', { name: 'Novo cliente' });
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
