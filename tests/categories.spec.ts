import { test, expect, login } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  // Concurrent artifact writes must not reload an open editor through Vite HMR.
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

const kinds = [
  { tab: 'Projetos', table: 'projects', field: 'eyebrow', edit: 'Editar Projeto E2E', create: 'Novo projeto', default: 'Aplicação', choice: 'API' },
  { tab: 'Conhecimentos', table: 'tools', field: 'category', edit: 'Editar React', create: 'Novo conhecimento', default: 'Ferramenta', choice: 'Backend' },
] as const;

for (const kind of kinds) {
  test(`${kind.tab}: Categoria é select com default e seleção persistida após reload`, async ({ page, mock }) => {
    await login(page);
    await page.getByRole('button', { name: kind.tab, exact: true }).click();
    await page.getByRole('button', { name: kind.create, exact: true }).click();
    const dialog = page.getByRole('dialog');
    const category = dialog.getByRole('combobox', { name: 'Categoria', exact: true });
    await expect(category).toHaveValue(kind.default);
    expect(await category.evaluate(element => element.tagName)).toBe('SELECT');
    await expect(dialog.locator('input[list], datalist')).toHaveCount(0);
    await category.selectOption(kind.choice);
    const name = `Categoria nova ${kind.tab} E2E`;
    if (kind.table === 'projects') {
      await dialog.getByLabel('Título', { exact: true }).fill(name);
      await dialog.getByLabel('Descrição', { exact: true }).fill('Categoria selecionada no modal.');
      await dialog.getByLabel('Link do projeto', { exact: true }).fill('https://example.test/category');
    } else {
      await dialog.getByLabel('Nome (opcional)', { exact: true }).fill(name);
    }
    await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(mock.tables[kind.table].find(row => row[kind.table === 'projects' ? 'title' : 'name'] === name)?.[kind.field]).toBe(kind.choice);
    await page.reload();
    await page.getByRole('button', { name: kind.tab, exact: true }).click();
    await page.getByRole('button', { name: `Editar ${name}`, exact: true }).click();
    await expect(category).toHaveValue(kind.choice);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: kind.create, exact: true }).click();
    await expect(category).toHaveValue(kind.default);
  });

  for (const legacy of ['Categoria legada / específica', '']) {
    test(`${kind.tab}: preserva categoria ${legacy ? 'legada' : 'vazia'} e oferece valores existentes sem duplicar`, async ({ page, mock }) => {
      mock.tables[kind.table][0][kind.field] = legacy;
      mock.tables[kind.table].push({
        ...mock.tables[kind.table][0], id: `${kind.table}-other`,
        title: 'Outro projeto', name: 'Outro conhecimento', [kind.field]: 'Outra categoria existente',
      });
      mock.tables[kind.table].push({
        ...mock.tables[kind.table][0], id: `${kind.table}-duplicate`,
        title: 'Projeto duplicado', name: 'Conhecimento duplicado', [kind.field]: 'Outra categoria existente',
      });
      const before = structuredClone(mock.tables[kind.table][0]);
      await login(page);
      await page.getByRole('button', { name: kind.tab, exact: true }).click();
      await page.getByRole('button', { name: kind.edit, exact: true }).click();
      const dialog = page.getByRole('dialog');
      const category = dialog.getByRole('combobox', { name: 'Categoria', exact: true });
      await expect(category).toHaveValue(legacy);
      await expect(category.getByRole('option', { name: legacy || 'Sem categoria', exact: true })).toHaveCount(1);
      await expect(category.getByRole('option', { name: 'Outra categoria existente', exact: true })).toHaveCount(1);
      await expect(category.getByRole('option', { name: kind.default, exact: true })).toHaveCount(1);
      // Saving without changing the category must retain its exact value.
      await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      expect(mock.tables[kind.table][0]).toMatchObject(before);
      await page.reload();
      await page.getByRole('button', { name: kind.tab, exact: true }).click();
      await page.getByRole('button', { name: kind.edit, exact: true }).click();
      await expect(category).toHaveValue(legacy);
      await category.selectOption('Outra categoria existente');
      await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      expect(mock.tables[kind.table][0][kind.field]).toBe('Outra categoria existente');
      await page.reload();
      await page.getByRole('button', { name: kind.tab, exact: true }).click();
      await page.getByRole('button', { name: kind.edit, exact: true }).click();
      await expect(category).toHaveValue('Outra categoria existente');
    });
  }
}
