import type { Page } from '@playwright/test';
import { test, expect, login, publicReady, type SupabaseMock } from './fixtures/supabase';
import { defaultProcessSteps, type ProcessStep } from '../src/lib/processSteps';

test.use({ trace: 'off' });
test.setTimeout(90_000);
test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

const manager = (page: Page) => page.getByRole('region', { name: 'Gerenciar processos' });
const editors = (page: Page) => manager(page).locator('.process-step-editor');
const save = (page: Page) => manager(page).getByRole('button', { name: 'Salvar processos', exact: true });
const writes = (mock: SupabaseMock) => mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'PATCH');
async function open(page: Page) {
  await page.getByRole('navigation', { name: 'Administração' }).getByRole('button', { name: 'Processos', exact: true }).click();
  await expect(manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true })).toBeEnabled();
}

for (const width of [375, 1440]) {
  test(`processos ${width}px: editar todos os campos, adicionar, salvar, reload e público`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    const before = structuredClone(mock.tables.site_content[0]);
    await login(page);
    await open(page);
    await expect(editors(page)).toHaveCount(4);
    await expect(save(page)).toBeDisabled();
    await manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true }).fill('Da ideia à entrega');
    await manager(page).getByRole('textbox', { name: 'Introdução dos processos', exact: true }).fill('Um plano personalizado.\nUma entrega por vez.');
    const first = editors(page).first();
    await first.getByRole('textbox', { name: 'Título da etapa', exact: true }).fill('Descoberta <b>literal</b>');
    await first.getByRole('textbox', { name: 'Texto da etapa', exact: true }).fill('Conversar e mapear.\n<script>window.phaseInjected = true</script>');
    await first.getByRole('textbox', { name: 'Entrega da etapa', exact: true }).fill('Mapa de necessidades & decisões.');
    await first.locator('summary').click();
    await first.getByRole('button', { name: 'Objetivo', exact: true }).click();
    await expect(first.getByRole('button', { name: 'Objetivo', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(first.getByRole('button', { name: 'Objetivo', exact: true }).locator('svg')).toHaveCount(1);
    await manager(page).getByRole('button', { name: 'Adicionar etapa', exact: true }).click();
    const last = editors(page).last();
    await last.getByRole('textbox', { name: 'Título da etapa', exact: true }).fill('Acompanhamento');
    await last.getByRole('textbox', { name: 'Texto da etapa', exact: true }).fill('Rever os próximos passos.');
    await last.getByRole('textbox', { name: 'Entrega da etapa', exact: true }).fill('Melhorias priorizadas.');
    expect(mock.tables.site_content[0]).toEqual(before);
    expect(writes(mock)).toHaveLength(0);
    await save(page).click();
    await expect(page.getByText('Processos salvos.', { exact: true })).toBeVisible();
    expect(writes(mock)).toHaveLength(1);
    const call = writes(mock)[0];
    expect(Object.keys(call.body as object).sort()).toEqual(['process_steps', 'process_text', 'process_title']);
    expect(new URLSearchParams(call.query).get('id')).toBe('eq.main');
    expect(new URLSearchParams(call.query).get('select')).toBe('process_title,process_text,process_steps');
    const stored = structuredClone(mock.tables.site_content[0]);
    const steps = stored.process_steps as ProcessStep[];
    expect(steps).toHaveLength(5);
    expect(steps[0]).toMatchObject({ ...defaultProcessSteps[0], title: 'Descoberta <b>literal</b>', text: 'Conversar e mapear.\n<script>window.phaseInjected = true</script>', delivery: 'Mapa de necessidades & decisões.', icon: 'target' });
    expect(steps[4].id).not.toBe(steps[0].id);
    expect(mock.tables.site_content[0]).toEqual({ ...before, process_title: stored.process_title, process_text: stored.process_text, process_steps: steps });
    await page.reload();
    await open(page);
    await expect(editors(page)).toHaveCount(5);
    await expect(editors(page).first().getByRole('textbox', { name: 'Título da etapa', exact: true })).toHaveValue(steps[0].title);
    await expect(editors(page).last().getByRole('textbox', { name: 'Entrega da etapa', exact: true })).toHaveValue('Melhorias priorizadas.');
    await expect(save(page)).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await manager(page).screenshot({ path: testInfo.outputPath(`process-manager-${width}.png`), animations: 'disabled' });
    await publicReady(page);
    const section = page.locator('#processo');
    await expect(section.locator('h2')).toHaveText(String(stored.process_title));
    await expect(section.locator('.process-stage h3')).toHaveText(steps.map(step => step.title));
    await expect(section.locator('.process-stage').first().locator('.lucide-target')).toHaveCount(1);
    await expect(section.locator('script, h3 b')).toHaveCount(0);
    expect(await page.evaluate(() => Reflect.get(window, 'phaseInjected'))).toBeUndefined();
    expect(await section.locator('.process-stage-description').first().textContent()).toBe(steps[0].text);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}

test('visibilidade e remoção são rascunhos; falha preserva tudo até nova tentativa', async ({ page, mock }) => {
  await login(page);
  await open(page);
  const before = structuredClone(mock.tables.site_content[0]);
  await editors(page).first().getByRole('switch', { name: 'Exibir etapa no site' }).click();
  await editors(page).nth(1).getByRole('button', { name: 'Remover etapa Planejamento', exact: true }).click();
  await expect(editors(page)).toHaveCount(3);
  await expect(editors(page).first().getByRole('switch')).not.toBeChecked();
  expect(mock.tables.site_content[0]).toEqual(before);
  expect(writes(mock)).toHaveLength(0);
  mock.failNext('site_content', 'PATCH', 'Falha de processos simulada.');
  await save(page).click();
  await expect(page.getByText(/Não foi possível salvar os processos.*Falha de processos simulada/)).toBeVisible();
  await expect(editors(page)).toHaveCount(3);
  await expect(save(page)).toBeEnabled();
  expect(mock.tables.site_content[0]).toEqual(before);
  await save(page).click();
  await expect(page.getByText('Processos salvos.', { exact: true })).toBeVisible();
  expect((mock.tables.site_content[0].process_steps as ProcessStep[]).map(step => step.id)).toEqual(['diagnostico', 'construcao', 'validacao']);
  await page.reload();
  await open(page);
  await expect(editors(page)).toHaveCount(3);
  await expect(editors(page).first().getByRole('switch')).not.toBeChecked();
  await publicReady(page);
  await expect(page.locator('#processo .process-stage h3')).toHaveText(['Construção', 'Validação e evolução']);
  await expect(page.locator('#processo .process-stage-number')).toHaveText(['01', '02']);
});

test('remover todas as etapas salva [] e reload público não restaura exemplos', async ({ page, mock }) => {
  await login(page);
  await open(page);
  for (let index = 0; index < 4; index++) await editors(page).first().getByRole('button', { name: /^Remover etapa/ }).click();
  await expect(editors(page)).toHaveCount(0);
  expect(writes(mock)).toHaveLength(0);
  await save(page).click();
  await expect(page.getByText('Processos salvos.', { exact: true })).toBeVisible();
  expect(mock.tables.site_content[0].process_steps).toEqual([]);
  await page.reload();
  await open(page);
  await expect(editors(page)).toHaveCount(0);
  await publicReady(page);
  await expect(page.locator('#processo h2')).toHaveText('Processo E2E');
  await expect(page.locator('#processo .process-stage')).toHaveCount(0);
});

test('limita a 12 etapas, rejeita títulos em branco e informa limites nos campos', async ({ page, mock }) => {
  mock.tables.site_content[0].process_steps = Array.from({ length: 12 }, (_, index) => ({ ...defaultProcessSteps[0], id: `step-${index}`, title: `Fase ${index}` }));
  await login(page);
  await open(page);
  await expect(manager(page).getByRole('button', { name: 'Adicionar etapa' })).toBeDisabled();
  await expect(editors(page)).toHaveCount(12);
  const first = editors(page).first();
  await expect(first.getByRole('textbox', { name: 'Título da etapa', exact: true })).toHaveAttribute('maxlength', '120');
  await expect(first.getByRole('textbox', { name: 'Texto da etapa', exact: true })).toHaveAttribute('maxlength', '1600');
  await expect(first.getByRole('textbox', { name: 'Entrega da etapa', exact: true })).toHaveAttribute('maxlength', '500');
  await first.getByRole('textbox', { name: 'Título da etapa', exact: true }).fill('   ');
  await save(page).click();
  await expect(page.getByText(/Revise as etapas:/)).toBeVisible();
  expect(writes(mock)).toHaveLength(0);
  await first.getByRole('textbox', { name: 'Título da etapa', exact: true }).fill('Título válido');
  await manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true }).fill('   ');
  await save(page).click();
  await expect(page.getByText('Informe o título dos processos.', { exact: true })).toBeVisible();
  expect(writes(mock)).toHaveLength(0);
});

test('falha de carregamento bloqueia edição e permite tentar novamente sem defaults destrutivos', async ({ page, mock }) => {
  await login(page);
  mock.failNext('site_content', 'GET', 'Consulta de processos indisponível.');
  await page.getByRole('button', { name: 'Processos', exact: true }).click();
  await expect(manager(page).getByRole('alert')).toContainText('Consulta de processos indisponível.');
  await expect(manager(page).getByRole('textbox')).toHaveCount(0);
  expect(writes(mock)).toHaveLength(0);
  await manager(page).getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(editors(page)).toHaveCount(4);
  await expect(save(page)).toBeDisabled();
});

test('resposta sem confirmação não mostra sucesso nem perde o rascunho', async ({ page, context, mock }) => {
  await login(page);
  await open(page);
  const before = structuredClone(mock.tables.site_content[0]);
  await manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true }).fill('Rascunho preservado');
  await context.route('**/rest/v1/site_content?**', async route => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ process_title: 'Resposta antiga', process_text: 'Diferente', process_steps: [] }) });
  });
  await save(page).click();
  await expect(page.getByText(/O banco não confirmou os processos salvos/)).toBeVisible();
  await expect(page.getByText('Processos salvos.', { exact: true })).toHaveCount(0);
  await expect(manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true })).toHaveValue('Rascunho preservado');
  await expect(save(page)).toBeEnabled();
  expect(mock.tables.site_content[0]).toEqual(before);
});

test('arrastar pelo teclado cancela com Escape e só grava a nova ordem ao salvar', async ({ page, mock }) => {
  await login(page);
  await open(page);
  const handle = manager(page).getByRole('button', { name: 'Arrastar Diagnóstico', exact: true });
  const titles = () => editors(page).getByRole('textbox', { name: 'Título da etapa', exact: true }).evaluateAll(elements => elements.map(element => (element as HTMLInputElement).value));
  await handle.focus();
  await handle.press('Space');
  await handle.press('ArrowDown');
  await expect.poll(titles).toEqual(['Planejamento', 'Diagnóstico', 'Construção', 'Validação e evolução']);
  await handle.press('Escape');
  await expect.poll(titles).toEqual(defaultProcessSteps.map(step => step.title));
  await expect(save(page)).toBeDisabled();
  await handle.press('Space');
  await handle.press('ArrowDown');
  await handle.press('ArrowDown');
  await handle.press('Enter');
  await expect.poll(titles).toEqual(['Planejamento', 'Construção', 'Diagnóstico', 'Validação e evolução']);
  expect(writes(mock)).toHaveLength(0);
  expect(mock.tables.site_content[0].process_steps).toEqual(defaultProcessSteps);
  await save(page).click();
  await expect(page.getByText('Processos salvos.', { exact: true })).toBeVisible();
  const order = ['planejamento', 'construcao', 'diagnostico', 'validacao'];
  expect((mock.tables.site_content[0].process_steps as ProcessStep[]).map(step => step.id)).toEqual(order);
  await page.reload();
  await open(page);
  await expect.poll(titles).toEqual(['Planejamento', 'Construção', 'Diagnóstico', 'Validação e evolução']);
  await publicReady(page);
  await expect(page.locator('#processo .process-stage h3')).toHaveText(['Planejamento', 'Construção', 'Diagnóstico', 'Validação e evolução']);
});

test('gravação pendente bloqueia duplicação, campos, visibilidade e reordenação', async ({ page, context, mock }) => {
  await login(page);
  await open(page);
  await manager(page).getByRole('textbox', { name: 'Introdução dos processos', exact: true }).fill('Nova introdução');
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let requests = 0;
  await context.route('**/rest/v1/site_content?**', async route => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    requests++;
    await pending;
    await route.fallback();
  });
  await save(page).click();
  await expect(manager(page)).toHaveAttribute('aria-busy', 'true');
  await expect(save(page)).toBeDisabled();
  await expect(manager(page).getByRole('button', { name: 'Adicionar etapa', exact: true })).toBeDisabled();
  await expect(editors(page).first().getByRole('textbox', { name: 'Título da etapa', exact: true })).toBeDisabled();
  await expect(editors(page).first().getByRole('switch')).toBeDisabled();
  await expect(editors(page).first().getByRole('button', { name: 'Arrastar Diagnóstico', exact: true })).toBeDisabled();
  release();
  await expect(page.getByText('Processos salvos.', { exact: true })).toBeVisible();
  expect(requests).toBe(1);
  expect(writes(mock)).toHaveLength(1);
});

test('salvar outro texto do site preserva os processos recém-editados e omite suas colunas', async ({ page, mock }) => {
  await login(page);
  await open(page);
  await manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true }).fill('Processo atualizado sem recarregar o painel');
  await manager(page).getByRole('textbox', { name: 'Introdução dos processos', exact: true }).fill('Introdução atualizada no editor independente.');
  await editors(page).first().getByRole('textbox', { name: 'Título da etapa', exact: true }).fill('Descoberta personalizada');
  await save(page).click();
  await expect(page.getByText('Processos salvos.', { exact: true })).toBeVisible();
  const stored = structuredClone(mock.tables.site_content[0]);
  await page.getByRole('button', { name: 'Textos do site', exact: true }).click();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('textbox', { name: 'Título — Processo', exact: true })).toHaveCount(0);
  await dialog.getByRole('textbox', { name: 'Título — Sobre', exact: true }).fill('Sobre atualizado separadamente');
  await dialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const textSave = mock.calls.filter(call => call.path === '/rest/v1/site_content' && call.method === 'POST').at(-1)!;
  expect(textSave).toBeTruthy();
  for (const key of ['process_title', 'process_text', 'process_steps']) expect(Object.hasOwn(textSave.body as object, key), key).toBe(false);
  expect(mock.tables.site_content[0]).toEqual({ ...stored, about_title: 'Sobre atualizado separadamente' });
  await open(page);
  await expect(manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true })).toHaveValue(String(stored.process_title));
  await expect(editors(page).first().getByRole('textbox', { name: 'Título da etapa', exact: true })).toHaveValue('Descoberta personalizada');
  await publicReady(page);
  await expect(page.locator('#processo h2')).toHaveText(String(stored.process_title));
  await expect(page.locator('#processo .process-stage h3').first()).toHaveText('Descoberta personalizada');
});

test('trocar de aba preserva o rascunho, inclusive após falha de gravação, sem salvar automaticamente', async ({ page, mock }) => {
  await login(page);
  await open(page);
  const before = structuredClone(mock.tables.site_content[0]);
  await manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true }).fill('Rascunho entre abas');
  await editors(page).first().getByRole('textbox', { name: 'Texto da etapa', exact: true }).fill('Texto ainda não publicado.');
  await editors(page).first().getByRole('switch').click();
  await editors(page).nth(1).getByRole('button', { name: /^Remover etapa/ }).click();
  await page.getByRole('button', { name: 'Textos do site', exact: true }).click();
  await expect(manager(page)).toHaveCount(0);
  await open(page);
  await expect(manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true })).toHaveValue('Rascunho entre abas');
  await expect(editors(page)).toHaveCount(3);
  await expect(editors(page).first().getByRole('switch')).not.toBeChecked();
  expect(writes(mock)).toHaveLength(0);
  mock.failNext('site_content', 'PATCH', 'Falha antes de trocar de aba.');
  await save(page).click();
  await expect(page.getByText(/Falha antes de trocar de aba/)).toBeVisible();
  await page.getByRole('button', { name: 'Textos do site', exact: true }).click();
  await open(page);
  await expect(editors(page).first().getByRole('textbox', { name: 'Texto da etapa', exact: true })).toHaveValue('Texto ainda não publicado.');
  await expect(save(page)).toBeEnabled();
  expect(mock.tables.site_content[0]).toEqual(before);
  expect(writes(mock)).toHaveLength(1);
  await save(page).click();
  await expect(page.getByText('Processos salvos.', { exact: true })).toBeVisible();
});

test('sair da página com rascunho pede confirmação e cancelar conserva a edição', async ({ page, mock }) => {
  await login(page);
  await open(page);
  await manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true }).fill('Não perder ao sair');
  const leaving = page.waitForEvent('dialog');
  await page.close({ runBeforeUnload: true });
  const confirmation = await leaving;
  expect(confirmation.type()).toBe('beforeunload');
  await confirmation.dismiss();
  expect(page.isClosed()).toBe(false);
  await expect(manager(page).getByRole('textbox', { name: 'Título dos processos', exact: true })).toHaveValue('Não perder ao sair');
  expect(writes(mock)).toHaveLength(0);
  await save(page).click();
  await expect(page.getByText('Processos salvos.', { exact: true })).toBeVisible();
  // Once confirmed by the database, a navigation needs no discard warning.
  let warnedAgain = false;
  page.on('dialog', async dialog => { warnedAgain = true; await dialog.dismiss(); });
  await publicReady(page);
  expect(warnedAgain).toBe(false);
});
