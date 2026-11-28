import type { Page } from '@playwright/test';
import { test, expect, login, LOGO_SVG, type SupabaseMock } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

const reads = (mock: SupabaseMock) => mock.calls.filter(call => call.path === '/rest/v1/tools' && call.method === 'GET');
const writes = (mock: SupabaseMock) => mock.calls.filter(call => ['/rest/v1/tools', '/rest/v1/projects'].includes(call.path) && ['POST', 'PATCH', 'DELETE'].includes(call.method));
const registered = (page: Page) => page.getByRole('region', { name: 'Conhecimentos já cadastrados', exact: true });
const picker = (page: Page) => page.getByRole('region', { name: 'Escolha um ícone', exact: true });

function addRemote(mock: SupabaseMock, id = 'remote-docker', name = 'Docker') {
  mock.tables.tools.push({ ...mock.tables.tools[0], id, name, category: 'Infraestrutura', icon_name: 'Docker',
    icon_url: '', is_published: false, created_at: '2026-11-28T22:00:00Z', sort_order: 9 });
}

function expectEditorQuery(mock: SupabaseMock, previous: number) {
  expect(reads(mock)).toHaveLength(previous + 1);
  const query = new URLSearchParams(reads(mock).at(-1)!.query);
  expect(query.get('select')).toBe('id,name,category,icon,icon_name,icon_url,is_published,sort_order');
  expect(query.get('order')).toBe('created_at.asc,id.asc');
  expect(query.has('is_published')).toBe(false);
}

async function openNewKnowledge(page: Page) {
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Novo conhecimento', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Novo conhecimento', exact: true })).toBeVisible();
}

for (const width of [375, 1440]) {
  test(`lista nomes, logos, ocultos e registros recentes sem reload em ${width}px`, async ({ page, mock }) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page);
    addRemote(mock);
    const imageUrl = `data:image/svg+xml;base64,${Buffer.from(LOGO_SVG).toString('base64')}`;
    mock.tables.tools.push({ ...mock.tables.tools[0], id: 'custom-logo', name: '', icon_name: '', icon: '', icon_url: imageUrl });
    const previous = reads(mock).length;
    await openNewKnowledge(page);
    expectEditorQuery(mock, previous);
    const list = registered(page);
    await expect(list.getByRole('listitem')).toHaveCount(3);
    await expect(list.getByText('React', { exact: true })).toBeVisible();
    await expect(list.getByText('Docker', { exact: true })).toBeVisible();
    await expect(list.getByText('Infraestrutura · Oculto na faixa', { exact: true })).toBeVisible();
    const image = list.locator('img');
    await expect(image).toHaveAttribute('src', imageUrl);
    await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).complete && (element as HTMLImageElement).naturalWidth > 0)).toBe(true);
    const search = list.getByRole('searchbox');
    await search.fill('docker');
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await search.fill('Infraestrutura');
    await expect(list.getByText('Docker', { exact: true })).toBeVisible();
    await search.fill('inexistente');
    await expect(list.getByText('Nenhum conhecimento encontrado nesta busca.', { exact: true })).toBeVisible();
    await expect(picker(page).locator('.icon-picker button')).toHaveCount(167);
    expect(await page.getByRole('dialog').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(writes(mock)).toHaveLength(0);
  });
}

test('busca também reconhece aliases e ícones de cadastros com nome personalizado', async ({ page, mock }) => {
  Object.assign(mock.tables.tools[0], { name: 'Interfaces modernas', icon_name: 'reactjs', category: 'Frontend' });
  await login(page);
  await openNewKnowledge(page);
  const list = registered(page);
  await list.getByRole('searchbox').fill('react');
  await expect(list.getByText('Interfaces modernas', { exact: true })).toBeVisible();
  await expect(picker(page).getByRole('button', { name: 'React', exact: true })).toHaveAttribute('aria-description', 'Já usado em 1 conhecimento(s)');
  await expect(picker(page).getByRole('button', { name: 'React', exact: true })).toBeEnabled();
});

test('selo usa ícone legado e respeita a prioridade da imagem enviada', async ({ page, mock }) => {
  const imageUrl = `data:image/svg+xml;base64,${Buffer.from(LOGO_SVG).toString('base64')}`;
  Object.assign(mock.tables.tools[0], { name: 'Marca personalizada', icon_name: 'React', icon_url: imageUrl });
  mock.tables.tools.push({ ...mock.tables.tools[0], id: 'legacy', name: '  ', icon_name: ' \t ', icon: ' nodejs ', icon_url: '', is_published: false });
  await login(page);
  await openNewKnowledge(page);
  await expect(picker(page).getByRole('button', { name: 'React', exact: true })).not.toHaveAttribute('aria-description');
  await expect(picker(page).getByRole('button', { name: 'Node.js', exact: true })).toHaveAttribute('aria-description', 'Já usado em 1 conhecimento(s)');
  await expect(registered(page).getByRole('img', { name: 'nodejs', exact: true })).toBeVisible();
  await expect(picker(page).locator('.icon-picker button')).toHaveCount(167);
  expect(writes(mock)).toHaveLength(0);
});

for (const edit of [false, true]) {
  test(`projeto ${edit ? 'editado' : 'novo'} recebe conhecimentos recentes e ocultos antes de abrir`, async ({ page, mock }) => {
    await login(page);
    addRemote(mock);
    const previous = reads(mock).length;
    await page.getByRole('button', { name: edit ? 'Editar Projeto E2E' : 'Novo projeto', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('checkbox', { name: 'Docker', exact: true })).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: 'React', exact: true })).toBeVisible();
    await expect(dialog.getByText('Infraestrutura · Oculto na faixa', { exact: true })).toBeVisible();
    expectEditorQuery(mock, previous);
    await dialog.getByRole('checkbox', { name: 'Docker', exact: true }).check();
    if (!edit) {
      await dialog.getByLabel('Título', { exact: true }).fill('Projeto com conhecimento recente');
      await dialog.getByLabel('Descrição', { exact: true }).fill('Descrição para teste.');
      await dialog.getByLabel('Link do projeto', { exact: true }).fill('https://example.test/recent');
    }
    await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(String(mock.tables.projects.at(-1)!.stack)).toContain('Docker');
    expect(mock.calls.filter(call => call.path === '/rest/v1/tools' && call.method !== 'GET')).toHaveLength(0);
  });
}

for (const kind of ['tools', 'projects'] as const) {
  for (const edit of [false, true]) {
    test(`falha de atualização bloqueia ${edit ? 'editar' : 'novo'} ${kind} e oferece repetição`, async ({ page, mock }) => {
      await login(page);
      if (kind === 'tools') await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
      const name = kind === 'tools' ? (edit ? 'Editar React' : 'Novo conhecimento') : (edit ? 'Editar Projeto E2E' : 'Novo projeto');
      mock.failNext('tools', 'GET', 'Consulta de conhecimentos indisponível.');
      await page.getByRole('button', { name, exact: true }).click();
      await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível atualizar os conhecimentos.' })).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByRole('button', { name: kind === 'tools' ? 'Editar React' : 'Editar Projeto E2E', exact: true })).toBeVisible();
      expect(writes(mock)).toHaveLength(0);
      addRemote(mock);
      if (edit && kind === 'tools') Object.assign(mock.tables.tools[0], { name: 'React atualizado remotamente', category: 'Habilidade' });
      await page.getByRole('button', { name: 'Tentar abrir novamente', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      if (kind === 'projects') {
        await expect(dialog.getByRole('checkbox', { name: 'Docker', exact: true })).toBeVisible();
        if (edit) await expect(dialog.getByLabel('Título', { exact: true })).toHaveValue('Projeto E2E');
      } else if (edit) {
        await expect(dialog.getByLabel('Nome (opcional)', { exact: true })).toHaveValue('React atualizado remotamente');
        await expect(dialog.getByRole('combobox', { name: 'Categoria', exact: true })).toHaveValue('Habilidade');
      } else await expect(registered(page).getByText('Docker', { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Tentar abrir novamente', exact: true })).toHaveCount(0);
      expect(writes(mock)).toHaveLength(0);
      await dialog.getByRole('button', { name: 'Fechar modal', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      const returnName = kind === 'tools' && edit ? 'Editar React atualizado remotamente' : name;
      await expect(page.getByRole('button', { name: returnName, exact: true })).toBeFocused();
    });
  }
}

test('HTTP 200 malformado preserva a lista e bloqueia o editor até uma repetição válida', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.route('**/rest/v1/tools?*', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ records: [] }),
  }), { times: 1 });
  await page.getByRole('button', { name: 'Novo conhecimento', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Consulta sem confirmação dos dados.' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Editar React', exact: true })).toBeVisible();
  expect(writes(mock)).toHaveLength(0);
  addRemote(mock);
  await page.getByRole('button', { name: 'Tentar abrir novamente', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Novo conhecimento', exact: true })).toBeVisible();
  await expect(registered(page).getByRole('listitem')).toHaveCount(2);
  await expect(registered(page).getByText('React', { exact: true })).toBeVisible();
  await expect(registered(page).getByText('Docker', { exact: true })).toBeVisible();
  expect(writes(mock)).toHaveLength(0);
});

test('atualização pendente mantém editor fechado e impede aberturas concorrentes', async ({ page, mock }) => {
  await login(page);
  let release!: () => void;
  let pending = 0;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/rest/v1/tools?*', async route => {
    pending++;
    await gate;
    await route.fallback();
  });
  try {
    await page.getByRole('button', { name: 'Novo projeto', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Atualizando conhecimentos cadastrados' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Novo projeto', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Editar Projeto E2E', exact: true })).toBeDisabled();
    expect(pending).toBe(1);
  } finally { release(); }
  await expect(page.getByRole('dialog', { name: 'Novo projeto', exact: true })).toBeVisible();
  expect(writes(mock)).toHaveLength(0);
});

test('lista vazia confirmada não inventa conhecimentos nem opções do projeto', async ({ page, mock }) => {
  await login(page);
  mock.tables.tools = [];
  await openNewKnowledge(page);
  await expect(registered(page).getByText('Nenhum conhecimento cadastrado ainda.', { exact: true })).toBeVisible();
  await expect(picker(page).locator('.icon-picker button')).toHaveCount(167);
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar modal', exact: true }).click();
  await page.getByRole('button', { name: 'Projetos', exact: true }).click();
  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Nenhum conhecimento cadastrado. Adicione opções em Conhecimentos para selecioná-las aqui.', { exact: true })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('checkbox')).toHaveCount(0);
  expect(writes(mock)).toHaveLength(0);
});

test('selo não impede nomes distintos e buscas são reiniciadas ao reabrir', async ({ page, mock }) => {
  await login(page);
  await openNewKnowledge(page);
  const dialog = page.getByRole('dialog');
  await registered(page).getByRole('searchbox').fill('react');
  await dialog.getByLabel('Nome (opcional)', { exact: true }).fill('Interfaces com componentes');
  await picker(page).getByRole('searchbox').fill('reactjs');
  await picker(page).getByRole('button', { name: 'React', exact: true }).click();
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(mock.tables.tools.at(-1)).toMatchObject({ name: 'Interfaces com componentes', icon_name: 'React' });
  await page.getByRole('button', { name: 'Novo conhecimento', exact: true }).click();
  await expect(registered(page).getByRole('searchbox')).toHaveValue('');
  await expect(picker(page).getByRole('searchbox')).toHaveValue('');
  await expect(picker(page).locator('.icon-picker button')).toHaveCount(167);
  await expect(picker(page).getByRole('button', { name: 'React', exact: true })).toHaveAttribute('aria-description', 'Já usado em 2 conhecimento(s)');
  expect(writes(mock)).toHaveLength(1);
});

test('falha no preflight preserva rascunho, busca e ícone; duplicata segue bloqueada', async ({ page, mock }) => {
  await login(page);
  await openNewKnowledge(page);
  const dialog = page.getByRole('dialog');
  await registered(page).getByRole('searchbox').fill('react');
  await dialog.getByLabel('Nome (opcional)', { exact: true }).fill('reactjs');
  await picker(page).getByRole('searchbox').fill('React');
  await picker(page).getByRole('button', { name: 'React', exact: true }).click();
  mock.failNext('tools', 'GET', 'Falha no preflight.');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Falha no preflight.');
  await expect(dialog.getByLabel('Nome (opcional)', { exact: true })).toHaveValue('reactjs');
  await expect(registered(page).getByRole('searchbox')).toHaveValue('react');
  await expect(picker(page).getByRole('button', { name: 'React', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('já está cadastrado');
  await expect(dialog).toBeVisible();
  expect(writes(mock)).toHaveLength(0);
});

test('edição reconhece ícone salvo por alias e não exibe lista de novos cadastros', async ({ page, mock }) => {
  Object.assign(mock.tables.tools[0], { icon_name: 'reactjs' });
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Editar React', exact: true }).click();
  await expect(picker(page).getByRole('button', { name: 'React', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(registered(page)).toHaveCount(0);
  await expect(picker(page).locator('.icon-picker button')).toHaveCount(167);
});

test('conhecimento excluído remotamente não abre um formulário obsoleto', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  mock.tables.tools = [];
  await page.getByRole('button', { name: 'Editar React', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Este conhecimento não está mais cadastrado.' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(writes(mock)).toHaveLength(0);
});
