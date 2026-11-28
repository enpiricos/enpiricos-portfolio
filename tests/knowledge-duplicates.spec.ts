import type { Page } from '@playwright/test';
import { test, expect, login, logoFile, type SupabaseMock } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

const toolCalls = (mock: SupabaseMock) => mock.calls.filter(call => call.path === '/rest/v1/tools');
const writes = (mock: SupabaseMock) => toolCalls(mock).filter(call => ['POST', 'PATCH', 'DELETE'].includes(call.method));

async function openNew(page: Page, name = '') {
  await page.getByRole('button', { name: 'Novo conhecimento', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Nome (opcional)', { exact: true }).fill(name);
}

async function selectIcon(page: Page, name: string) {
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('Buscar tecnologia ou ícone…').fill(name);
  await dialog.getByRole('button', { name, exact: true }).click();
}

async function save(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar alterações', exact: true }).click();
}

async function blocked(page: Page, mock: SupabaseMock, name: string, beforeReads: number, beforeWrites = 0) {
  await save(page);
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('já está cadastrado');
  await expect(alert).toHaveClass(/\berror\b/);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByLabel('Nome (opcional)', { exact: true })).toHaveValue(name);
  expect(writes(mock)).toHaveLength(beforeWrites);
  expect(toolCalls(mock).filter(call => call.method === 'GET')).toHaveLength(beforeReads + 1);
  const query = new URLSearchParams(toolCalls(mock).at(-1)!.query);
  expect(query.has('is_published')).toBe(false);
  expect(query.get('select')).toBe('id,name,icon,icon_name,icon_url');
}

for (const example of [
  { existing: ' Segurança de aplicações ', draft: '  SEGURANCA DE APLICACOES  ', icon: 'Code2', existingIcon: 'Cloud' },
  { existing: 'Node.js', draft: ' nodejs ', icon: 'Code2', existingIcon: 'Node.js' },
  { existing: 'React', draft: 'REACTJS', icon: 'Cloud', existingIcon: 'React' },
  { existing: '', draft: '', icon: 'Node.js', existingIcon: 'nodejs' },
  { existing: 'React', draft: '', icon: 'React', existingIcon: 'React' },
  { existing: '', draft: 'React', icon: 'React', existingIcon: 'reactjs' },
]) {
  test(`bloqueia existente oculto ${JSON.stringify(example.existing)} → ${JSON.stringify(example.draft)} / ${example.icon}`, async ({ page, mock }) => {
    Object.assign(mock.tables.tools[0], { name: example.existing, icon_name: example.existingIcon, is_published: false });
    await login(page);
    await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
    await openNew(page, example.draft);
    await selectIcon(page, example.icon);
    const reads = toolCalls(mock).filter(call => call.method === 'GET').length;
    await blocked(page, mock, example.draft, reads);
    expect(mock.tables.tools).toHaveLength(1);
  });
}

test('legado sem nome usa tools.icon quando icon_name é vazio ou nulo', async ({ page, mock }) => {
  Object.assign(mock.tables.tools[0], { name: '', icon: 'reactjs', icon_name: '', is_published: false });
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await openNew(page);
  await selectIcon(page, 'React');
  for (const legacyValue of ['', null]) {
    mock.tables.tools[0].icon_name = legacyValue;
    const reads = toolCalls(mock).filter(call => call.method === 'GET').length;
    await blocked(page, mock, '', reads);
  }
  expect(mock.tables.tools).toHaveLength(1);
});

test('permite nomes reais distintos com Code2, Cloud e a mesma marca; C++ difere de C#', async ({ page, mock }) => {
  mock.tables.tools = [];
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  for (const [name, icon] of [
    ['C++', 'Code2'], ['C#', 'Code2'], ['Redes privadas', 'Cloud'],
    ['Infraestrutura dedicada', 'Cloud'], ['React Native', 'React'], ['React', 'React'],
  ]) {
    await openNew(page, name);
    await selectIcon(page, icon);
    await save(page);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(mock.tables.tools.at(-1)).toMatchObject({ name, icon_name: icon });
  }
  expect(writes(mock)).toHaveLength(6);
  // Every insert is preceded by a fresh, unfiltered tools read.
  const calls = toolCalls(mock);
  for (let index = 0; index < calls.length; index++) {
    if (calls[index].method === 'POST') expect(calls[index - 1].method).toBe('GET');
  }
});

test('ignora sempre ID próprio ao editar outros campos e identidade; bloqueia colisão nova', async ({ page, mock }) => {
  const original = mock.tables.tools[0];
  mock.tables.tools.push({ ...original, id: 'node', name: 'Node.js', icon_name: 'Node.js' });
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Editar React', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('Habilidade');
  await dialog.getByRole('switch', { name: 'Exibir conhecimento no site', exact: true }).click();
  await save(page);
  await expect(dialog).toHaveCount(0);
  expect(original).toMatchObject({ id: 'tool-1', category: 'Habilidade', is_published: false });
  await page.getByRole('button', { name: 'Editar React', exact: true }).click();
  await dialog.getByLabel('Nome (opcional)', { exact: true }).fill('React avançado');
  await save(page);
  await expect(dialog).toHaveCount(0);
  expect(original.name).toBe('React avançado');
  await page.getByRole('button', { name: 'Editar React avançado', exact: true }).click();
  await dialog.getByLabel('Nome (opcional)', { exact: true }).fill('nodejs');
  const reads = toolCalls(mock).filter(call => call.method === 'GET').length;
  await blocked(page, mock, 'nodejs', reads, 2);
  expect(original.name).toBe('React avançado');
  expect(writes(mock).every(call => new URLSearchParams(call.query).get('id') === 'eq.tool-1')).toBe(true);
});

test('duplicados preexistentes permitem categoria/visibilidade, inclusive pela lista, sem apagar registros', async ({ page, mock }) => {
  const original = mock.tables.tools[0];
  mock.tables.tools.push({ ...original, id: 'old-duplicate', name: 'reactjs', is_published: false });
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Editar React', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('Habilidade');
  await dialog.getByRole('switch', { name: 'Exibir conhecimento no site', exact: true }).click();
  await save(page);
  await expect(dialog).toHaveCount(0);
  expect(mock.tables.tools).toHaveLength(2);
  expect(original).toMatchObject({ category: 'Habilidade', is_published: false });
  await page.getByRole('button', { name: 'Exibir React', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ocultar React', exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Editar React', exact: true }).click();
  await selectIcon(page, 'Vite');
  const reads = toolCalls(mock).filter(call => call.method === 'GET').length;
  await blocked(page, mock, 'React', reads, 2);
  expect(original.icon_name).toBe('React');
  expect(mock.tables.tools).toHaveLength(2);
});

test('reconsulta detecta cadastro surgido depois da abertura e falha de leitura mantém draft para repetir', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await openNew(page, 'Docker');
  await selectIcon(page, 'Docker');
  mock.failNext('tools', 'GET', 'Falha ao consultar conhecimentos.');
  await save(page);
  await expect(page.getByRole('alert')).toContainText('Falha ao consultar conhecimentos.');
  await expect(page.getByRole('alert')).toHaveClass(/\berror\b/);
  await expect(page.getByRole('dialog').getByLabel('Nome (opcional)', { exact: true })).toHaveValue('Docker');
  expect(writes(mock)).toHaveLength(0);
  mock.tables.tools.push({ ...mock.tables.tools[0], id: 'new-remote', name: 'docker', icon_name: 'Docker', is_published: false });
  const reads = toolCalls(mock).filter(call => call.method === 'GET').length;
  await blocked(page, mock, 'Docker', reads);
  await page.getByRole('dialog').getByLabel('Nome (opcional)', { exact: true }).fill('Containers avançados');
  await save(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(mock.tables.tools.at(-1)).toMatchObject({ name: 'Containers avançados', icon_name: 'Docker' });
});

test('consulta indisponível também bloqueia edição sem alteração de identidade', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await page.getByRole('button', { name: 'Editar React', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('Habilidade');
  mock.failNext('tools', 'GET', 'Consulta temporariamente indisponível.');
  await save(page);
  await expect(page.getByRole('alert')).toContainText('Consulta temporariamente indisponível.');
  await expect(dialog.getByRole('combobox', { name: 'Categoria', exact: true })).toHaveValue('Habilidade');
  expect(writes(mock)).toHaveLength(0);
  await save(page);
  await expect(dialog).toHaveCount(0);
  expect(mock.tables.tools[0].category).toBe('Habilidade');
});

test('upload usa identidade por URL: mesma URL bloqueia; bytes iguais com URLs novas são aceitos', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await openNew(page);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Enviar imagem do conhecimento', { exact: true }).setInputFiles(logoFile);
  const preview = dialog.locator('.icon-preview img');
  await expect(preview).toBeVisible();
  const firstUrl = await preview.getAttribute('src');
  mock.tables.tools.push({ ...mock.tables.tools[0], id: 'same-url', name: '', icon_name: 'Vite', icon_url: firstUrl, is_published: false });
  const reads = toolCalls(mock).filter(call => call.method === 'GET').length;
  await blocked(page, mock, '', reads);
  await dialog.getByLabel('Enviar imagem do conhecimento', { exact: true }).setInputFiles(logoFile);
  await expect(preview).not.toHaveAttribute('src', firstUrl!);
  await expect.poll(() => mock.storage.size).toBe(2);
  await save(page);
  await expect(dialog).toHaveCount(0);
  const created = mock.tables.tools.at(-1)!;
  expect(created.icon_url).not.toBe(firstUrl);
  expect([...mock.storage.values()][0]).toEqual([...mock.storage.values()][1]);
  await page.reload();
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  expect(mock.tables.tools).toHaveLength(3);
  expect(writes(mock)).toHaveLength(1);
});

test('canonicalização e identidade preservam C++/C#, URLs e ignoram propriedades herdadas', async ({ page }) => {
  await page.goto('/');
  const results = await page.evaluate(async () => {
    const helperPath = '/src/lib/knowledgeDuplicates.ts';
    const catalogPath = '/src/components/TechnologyIcon.tsx';
    const { findKnowledgeDuplicate: find } = await import(helperPath);
    const { canonicalTechnologyName: canonical } = await import(catalogPath);
    Object.defineProperty(Object.prototype, 'inheritedknowledge', { value: 'React', configurable: true });
    try {
      return {
        aliases: ['Node.js', 'nodejs', 'NODE', 'reactjs', 'React'].map(name => canonical(name)),
        inherited: ['inheritedknowledge', 'constructor', '__proto__', 'toString'].map(name => canonical(name) ?? null),
        cpp: Boolean(find({ name: 'C++', icon_name: 'Code2' }, [{ name: 'C#', icon_name: 'Code2' }])),
        generic: Boolean(find({ name: 'API interna', icon_name: 'Code2' }, [{ name: 'API externa', icon_name: 'Code2' }])),
        anonymous: Boolean(find({ name: '', icon_name: 'nodejs' }, [{ name: '', icon_name: 'Node.js' }])),
        legacy: Boolean(find({ name: '', icon_name: 'React' }, [{ name: '', icon_name: null, icon: 'reactjs' }])),
        nameFallback: Boolean(find({ name: '', icon_name: 'React' }, [{ name: 'React', icon_name: '', icon: '' }])),
        legacyPrecedence: Boolean(find({ name: '', icon_name: 'React' }, [{ name: '', icon_name: 'Vite', icon: 'reactjs' }])),
        urlCase: Boolean(find({ name: '', icon_url: 'https://example.test/A.svg' }, [{ name: '', icon_url: 'https://example.test/a.svg' }])),
        urlQuery: Boolean(find({ name: '', icon_url: 'https://example.test/a.svg?v=1' }, [{ name: '', icon_url: 'https://example.test/a.svg?v=2' }])),
        urlTrim: Boolean(find({ name: '', icon_url: ' https://example.test/a.svg ' }, [{ name: '', icon_url: 'https://example.test/a.svg' }])),
        precedence: Boolean(find({ name: '', icon_name: 'React', icon_url: 'https://example.test/a.svg' }, [{ name: '', icon_name: 'React' }])),
        empty: Boolean(find({ name: '', icon_name: '', icon_url: '' }, [{ name: '', icon_name: '', icon_url: '' }])),
      };
    } finally { Reflect.deleteProperty(Object.prototype, 'inheritedknowledge'); }
  });
  expect(results).toEqual({ aliases: ['Node.js', 'Node.js', 'Node.js', 'React', 'React'], inherited: [null, null, null, null], cpp: false, generic: false, anonymous: true, legacy: true, nameFallback: true, legacyPrecedence: false, urlCase: false, urlQuery: false, urlTrim: true, precedence: false, empty: false });
});

test('upload rejeita MIME herdado sem gravar storage nem perder o draft', async ({ page, mock }) => {
  await login(page);
  await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
  await openNew(page, 'Rascunho preservado');
  await page.getByRole('dialog').getByLabel('Enviar imagem do conhecimento', { exact: true }).setInputFiles({ ...logoFile, mimeType: 'constructor' });
  await expect(page.getByRole('alert')).toContainText('Escolha uma imagem PNG, JPG, WebP ou SVG.');
  await expect(page.getByRole('dialog').getByLabel('Nome (opcional)', { exact: true })).toHaveValue('Rascunho preservado');
  expect(mock.storage.size).toBe(0);
  expect(writes(mock)).toHaveLength(0);
});
