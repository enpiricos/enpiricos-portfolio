import type { Page } from '@playwright/test';
import { test, expect, login, publicReady } from './fixtures/supabase';

// Presentation and process steps are loaded independently from site_content.
const selectedColumns = (query: string) => new URLSearchParams(query).get('select')?.split(',').map(column => column.trim()) ?? [];
const isPresentationQuery = (query: string) => selectedColumns(query).includes('hero_title');

async function expectProjectsHidden(page: Page) {
  await expect(page.locator('#projetos')).toHaveCount(0);
  await expect(page.locator('a[href="#projetos"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Projetos', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Conheça meus projetos' })).toHaveCount(0);
  await expect(page.locator('#sobre')).toBeAttached();
  await expect(page.locator('#processo')).toBeAttached();
  await expect(page.locator('#contato')).toBeAttached();
}

async function expectProjectsVisible(page: Page) {
  await expect(page.locator('#projetos')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Projetos', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Conheça meus projetos' })).toBeVisible();
  await expect(page.locator('.project-card')).toHaveCount(1);
  await expect(page.locator('.project-card')).toContainText('Projeto E2E');
  await expect(page.locator('.project-card').filter({ hasText: 'Projeto privado E2E' })).toHaveCount(0);
}

test('seção: ocultar → persistir → recarregar → público → reexibir somente publicados', async ({ page, mock }) => {
  test.setTimeout(60_000);
  mock.tables.projects.push({
    ...mock.tables.projects[0], id: 'project-private', title: 'Projeto privado E2E',
    href: 'https://example.test/private', is_published: false,
  });
  const projectsBefore = structuredClone(mock.tables.projects);
  const contentBefore = structuredClone(mock.tables.site_content[0]);
  await publicReady(page);
  await expectProjectsVisible(page);

  await login(page);
  await page.getByRole('button', { name: 'Projetos', exact: true }).click();
  const control = page.getByRole('switch', { name: 'Exibir seção de projetos', exact: true });
  await expect(control).toBeChecked();
  await control.click();
  await expect.poll(() => mock.tables.site_content[0].show_projects).toBe(false);
  await expect(control).not.toBeChecked();
  expect(mock.tables.projects).toEqual(projectsBefore);
  expect(mock.tables.site_content[0]).toMatchObject({ ...contentBefore, show_projects: false });

  await page.reload();
  await page.getByRole('button', { name: 'Projetos', exact: true }).click();
  await expect(control).not.toBeChecked();
  // Global visibility must preserve the existing per-project switch as well.
  await page.getByRole('button', { name: 'Editar Projeto E2E', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('switch', { name: 'Exibir projeto no site', exact: true })).toBeChecked();
  await page.keyboard.press('Escape');
  await publicReady(page);
  await expectProjectsHidden(page);
  await page.reload();
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
  await expectProjectsHidden(page);

  await page.goto('/admin');
  await page.getByRole('button', { name: 'Projetos', exact: true }).click();
  await expect(control).not.toBeChecked();
  await control.click();
  await expect.poll(() => mock.tables.site_content[0].show_projects).toBe(true);
  await expect(control).toBeChecked();
  await page.reload();
  await page.getByRole('button', { name: 'Projetos', exact: true }).click();
  await expect(control).toBeChecked();
  await publicReady(page);
  await expectProjectsVisible(page);
  await page.reload();
  await expectProjectsVisible(page);
  expect(mock.tables.projects).toEqual(projectsBefore);
  expect(mock.calls.filter(call => call.path === '/rest/v1/projects' && ['POST', 'PATCH', 'DELETE'].includes(call.method))).toEqual([]);
  const publicQueries = mock.calls.filter(call => call.method === 'GET' && call.path === '/rest/v1/site_content' && isPresentationQuery(call.query));
  expect(publicQueries.length).toBeGreaterThan(0);
  for (const call of publicQueries) expect(selectedColumns(call.query)).toContain('show_projects');
});

for (const visible of [true, false]) {
  test(`configuração pendente não mostra seção nem links antes de show_projects=${visible}`, async ({ page, mock }) => {
    mock.tables.site_content[0].show_projects = visible;
    let release!: () => void;
    let requested!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const seen = new Promise<void>(resolve => { requested = resolve; });
    await page.route('**/rest/v1/site_content?**', async route => {
      if (!isPresentationQuery(new URL(route.request().url()).search)) return route.fallback();
      requested();
      await gate;
      await route.fallback();
    });
    try {
      await page.goto('/');
      await seen;
      await expectProjectsHidden(page);
    } finally {
      release();
    }
    await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
    if (visible) await expectProjectsVisible(page);
    else await expectProjectsHidden(page);
  });
}

for (const scenario of ['sem configuração', 'erro de leitura', 'coluna ausente', 'valor nulo'] as const) {
  test(`${scenario}: seção e links permanecem ocultos`, async ({ page, mock }) => {
    let failedPresentationReads = 0;
    if (scenario === 'sem configuração') mock.tables.site_content = [];
    else if (scenario === 'erro de leitura') {
      await page.route('**/rest/v1/site_content?**', route => {
        if (!isPresentationQuery(new URL(route.request().url()).search)) return route.fallback();
        failedPresentationReads++;
        return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'E2E_FAILURE', message: 'Configuração indisponível' }) });
      });
    }
    else if (scenario === 'coluna ausente') delete mock.tables.site_content[0].show_projects;
    else mock.tables.site_content[0].show_projects = null;
    await page.goto('/');
    // The developer value only appears after the public loading promise settles.
    await expect(page.locator('.about-profile-card strong')).toHaveText('Pessoa E2E');
    await expectProjectsHidden(page);
    if (scenario === 'erro de leitura') expect(failedPresentationReads).toBeGreaterThan(0);
    expect(mock.tables.projects[0].is_published).toBe(true);
  });
}
