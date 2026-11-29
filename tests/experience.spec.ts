import type { Page } from "@playwright/test";
import { test, expect, login, SUPABASE_URL } from "./fixtures/supabase";
import { dateDay, experienceDuration, experienceInterval, utcToday } from "../src/lib/experienceDuration";
import type { ExperiencePeriod } from "../src/lib/experienceDuration";

type Experience = ExperiencePeriod & { id: string; company: string; role: string; description: string; created_at: string };

const sample = (overrides: Partial<Experience> = {}): Experience => ({
  id: "11111111-1111-4111-8111-111111111111", company: "Empresa de teste", role: "Cargo de teste",
  description: "Descrição de teste.\nSegunda linha.", start_date: "2024-02-01", end_date: "2024-02-29", is_published: true,
  created_at: "2026-01-01T00:00:00Z", ...overrides,
});
const editor = (page: Page) => page.getByRole("dialog", { name: /^(Nova|Editar) experiência$/ });
const manager = (page: Page) => page.getByRole("region", { name: "Gerenciar experiências", exact: true });
async function publicReady(page: Page) {
  await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === "/rest/v1/experiences" && response.request().method() === "GET"),
    page.goto("/", { waitUntil: "domcontentloaded" }),
  ]);
  await expect(page.locator(".hero-lede")).toHaveText("Texto principal E2E.");
}
async function openTab(page: Page) {
  await login(page);
  await page.getByRole("button", { name: "Experiências", exact: true }).click();
  await expect(manager(page).getByRole("button", { name: "Nova experiência", exact: true })).toBeEnabled();
}
async function fillNew(page: Page, current = true) {
  await manager(page).getByRole("button", { name: "Nova experiência", exact: true }).click();
  const modal = editor(page);
  await modal.getByLabel("Empresa", { exact: true }).fill("Empresa fictícia E2E");
  await modal.getByLabel("Cargo", { exact: true }).fill("Cargo fictício E2E");
  await modal.getByLabel("Descrição", { exact: true }).fill("Texto seguro <b>literal</b>.\nOutra linha.");
  await modal.getByLabel("Data de início", { exact: true }).fill("2024-02-29");
  if (!current) {
    await modal.getByRole("switch", { name: "Trabalho atual", exact: true }).click();
    await modal.getByLabel("Data de término", { exact: true }).fill("2025-03-01");
  }
  return modal;
}

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

test("duração une sobreposições, contém intervalos e preserva lacunas", () => {
  const periods = [sample({ start_date: "2024-01-01", end_date: "2024-01-10" }), sample({ start_date: "2024-01-05", end_date: "2024-01-20" }), sample({ start_date: "2024-01-08", end_date: "2024-01-09" }), sample({ start_date: "2024-02-01", end_date: "2024-02-10" })];
  const snapshot = structuredClone(periods);
  expect(experienceDuration(periods, "2026-11-28").totalDays).toBe(30);
  expect(periods).toEqual(snapshot);
  expect(experienceDuration([...periods].reverse(), "2026-11-28").totalDays).toBe(30);
  expect(experienceDuration([sample({ start_date: "2024-01-01", end_date: "2024-01-01" })], "2026-11-28").label).toBe("1 dia");
});

test("duração inclui os dois dias e une adjacentes sem duplicar a fronteira", () => {
  expect(experienceDuration([sample({ start_date: "2024-01-01", end_date: "2024-01-02" }), sample({ start_date: "2024-01-02", end_date: "2024-01-03" }), sample({ start_date: "2024-01-04", end_date: "2024-01-04" })], "2026-11-28").totalDays).toBe(4);
  expect(experienceDuration([sample({ start_date: "2026-11-27", end_date: null })], "2026-11-28").label).toBe("2 dias");
});

test("duração respeita ano bissexto e apresenta anos e meses aproximados", () => {
  expect(experienceDuration([sample({ start_date: "2024-02-28", end_date: "2024-03-01" })], "2026-11-28").totalDays).toBe(3);
  const leapYear = experienceDuration([sample({ start_date: "2024-01-01", end_date: "2024-12-31" })], "2026-11-28");
  expect(leapYear.totalDays).toBe(366);
  expect(leapYear.label).toBe("1 ano e 0 meses");
  expect(experienceDuration([sample({ start_date: "2024-01-01", end_date: "2025-07-01" })], "2026-11-28").label).toBe("1 ano e 6 meses");
  expect(experienceDuration([sample({ start_date: "2024-01-01", end_date: "2024-02-29" })], "2026-11-28").label).toBe("1 mês e 29 dias");
});

test("datas inválidas, futuras, invertidas e ocultas não contam", () => {
  for (const value of ["2023-02-29", "2024-02-30", "2024-13-01", "2024-00-01", "2024-1-01", "texto", "", "0000-01-01"]) expect(dateDay(value)).toBeNull();
  expect(dateDay("2024-02-29")).not.toBeNull();
  expect(dateDay("0099-01-01")).not.toBeNull();
  const invalid = [sample({ start_date: "2024-02-30" }), sample({ end_date: "2027-01-01" }), sample({ start_date: "2027-01-01", end_date: null }), sample({ start_date: "2024-03-01", end_date: "2024-02-29" }), sample({ is_published: false }), sample({ end_date: "" })];
  expect(experienceDuration(invalid, "2026-11-28").totalDays).toBe(0);
  expect(experienceDuration([], "2026-11-28").totalDays).toBe(0);
  expect(experienceInterval(sample(), "invalid")).toBeNull();
});

test("hoje usa a data UTC diretamente, inclusive perto da meia-noite brasileira", () => {
  const now = new Date("2026-11-28T00:15:00.000Z");
  expect(utcToday(now)).toBe("2026-11-28");
  expect(experienceDuration([sample({ start_date: "2026-11-28", end_date: null })], utcToday(now)).totalDays).toBe(1);
});

for (const width of [375, 1440]) {
  test(`CRUD atual e encerrado, visibilidade, reload e público em ${width}px`, async ({ page, mock }, testInfo) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 1000 });
    await openTab(page);
    await expect(manager(page)).toContainText("Nenhuma experiência cadastrada");
    const modal = await fillNew(page);
    await expect(modal.getByLabel("Data de término", { exact: true })).toHaveCount(0);
    expect(await modal.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(false);
    await expect(modal.getByLabel("Empresa", { exact: true })).toHaveCSS("min-height", "46px");
    await modal.screenshot({ path: testInfo.outputPath(`experience-editor-${width}.png`) });
    await modal.getByRole("button", { name: "Salvar experiência", exact: true }).click();
    await expect(modal).toHaveCount(0);
    expect(mock.tables.experiences).toHaveLength(1);
    expect(mock.tables.experiences[0]).toMatchObject({ start_date: "2024-02-29", end_date: null, is_published: true });
    const row = manager(page).getByRole("listitem");
    await expect(row).toContainText("29/02/2024 — Atual");
    await row.getByRole("button", { name: /^Editar / }).click();
    await expect(modal.getByLabel("Data de início", { exact: true })).toHaveValue("2024-02-29");
    await modal.getByRole("switch", { name: "Trabalho atual", exact: true }).click();
    await modal.getByLabel("Data de término", { exact: true }).fill("2025-03-01");
    await modal.getByRole("button", { name: "Salvar experiência", exact: true }).click();
    await expect(row).toContainText("01/03/2025");
    await row.getByRole("switch").click();
    await expect(row.getByRole("switch")).toHaveAttribute("aria-checked", "false");
    expect(mock.tables.experiences[0].is_published).toBe(false);
    await row.getByRole("button", { name: /^Editar / }).click();
    await expect(modal.getByRole("switch", { name: "Exibir experiência no site", exact: true })).toHaveAttribute("aria-checked", "false");
    await modal.getByRole("button", { name: "Cancelar", exact: true }).click();
    await publicReady(page);
    await expect(page.locator("#experiencias .experience-highlight strong")).toHaveText("1 ano e 0 meses de experiência");
    await expect(page.locator("#experiencias .experience-entry")).toHaveCount(0);
    await expect(page.locator("#experiencias")).not.toContainText("Empresa fictícia E2E");
    await page.goto("/admin");
    await page.getByRole("button", { name: "Experiências", exact: true }).click();
    await expect(row.getByRole("switch")).toHaveAttribute("aria-checked", "false");
    await row.getByRole("switch").click();
    await expect(row.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    expect(await manager(page).evaluate(element => element.scrollWidth > element.clientWidth)).toBe(false);
    await manager(page).screenshot({ path: testInfo.outputPath(`experience-admin-${width}.png`) });
    await publicReady(page);
    const section = page.locator("#experiencias");
    await expect(section.getByRole("heading", { name: "Experiência profissional", exact: true })).toBeVisible();
    await expect(section.locator(".experience-highlight strong")).toHaveText("1 ano e 0 meses de experiência");
    await expect(section.locator(".experience-description")).toHaveText("Texto seguro <b>literal</b>.\nOutra linha.");
    await expect(section.locator(".experience-description b")).toHaveCount(0);
    await expect(section.locator(".experience-description")).toHaveCSS("white-space", "pre-line");
    await expect(section.locator("time")).toHaveText(["29/02/2024", "01/03/2025"]);
    const horizontal = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(horizontal).toBe(false);
    await section.screenshot({ path: testInfo.outputPath(`experience-public-${width}.png`), animations: "disabled" });
    await page.goto("/admin");
    await page.getByRole("button", { name: "Experiências", exact: true }).click();
    page.once("dialog", dialog => dialog.dismiss());
    await row.getByRole("button", { name: /^Excluir / }).click();
    expect(mock.tables.experiences).toHaveLength(1);
    page.once("dialog", dialog => dialog.accept());
    await row.getByRole("button", { name: /^Excluir / }).click();
    await expect(manager(page)).toContainText("Nenhuma experiência cadastrada");
    expect(mock.tables.experiences).toHaveLength(0);
    await page.reload();
    await page.getByRole("button", { name: "Experiências", exact: true }).click();
    await expect(manager(page)).toContainText("Nenhuma experiência cadastrada");
    await publicReady(page);
    await expect(page.locator("#experiencias")).toHaveCount(0);
  });
}

test("público une períodos ocultos sem expor detalhes e mostra trabalho atual publicado", async ({ page, mock }) => {
  await page.clock.setFixedTime(new Date("2026-11-28T00:15:00Z"));
  mock.tables.experiences = [sample({ id: "a", start_date: "2026-01-01", end_date: "2026-01-10" }), sample({ id: "b", start_date: "2026-01-05", end_date: "2026-01-20" }), sample({ id: "c", start_date: "2026-11-28", end_date: null }), sample({ id: "d", company: "Oculta E2E", start_date: "2026-01-15", end_date: "2026-01-25", is_published: false })];
  // page.clock fixa apenas o navegador; a RPC da fixture usa a data UTC real do runner.
  // Neste retrato de 28/11: 25 dias unidos em janeiro (incluindo a oculta) + 1 dia atual.
  let totalCalls = 0;
  await page.route(`${SUPABASE_URL}/rest/v1/rpc/get_experience_total_days`, async route => {
    if (route.request().method() !== "POST") return route.fallback();
    totalCalls++;
    await route.fulfill({ status: 200, contentType: "application/json", body: "26" });
  });
  await publicReady(page);
  const section = page.locator("#experiencias");
  await expect(section.locator(".experience-highlight strong")).toHaveText("26 dias de experiência");
  await expect(section.locator(".experience-entry")).toHaveCount(3);
  await expect(section.locator(".experience-current")).toHaveText("Atual");
  await expect(section).not.toContainText("Oculta E2E");
  await expect(section).toContainText("Tempo acumulado da trajetória, sem contar períodos simultâneos duas vezes.");
  const publicQuery = mock.calls.find(call => call.path === '/rest/v1/experiences');
  expect(new URLSearchParams(publicQuery!.query).get('is_published')).toBe('eq.true');
  expect(totalCalls, "A página consulta uma vez a RPC de total no retrato de 28/11").toBe(1);
});

test("vazio e só datas inválidas não inventam destaque", async ({ page, mock }) => {
  for (const rows of [[], [sample({ start_date: "2024-02-30" }), sample({ start_date: "2099-01-01", end_date: null })]]) {
    mock.tables.experiences = rows;
    await publicReady(page);
    await expect(page.locator("#experiencias")).toHaveCount(0);
    await expect(page.locator(".experience-highlight")).toHaveCount(0);
  }
});

test("todas ocultas mantêm total e navegação revelando apenas o ano de admissão", async ({ page, mock }) => {
  mock.tables.experiences = [sample({ is_published: false, company: 'Empresa confidencial', role: 'Cargo confidencial', description: 'Descrição confidencial' })];
  await publicReady(page);
  const section = page.locator('#experiencias');
  await expect(section.locator('.experience-highlight strong')).toHaveText('29 dias de experiência');
  await expect(page.locator('nav a[href="#experiencias"]')).toHaveCount(1);
  await expect(section.locator('.experience-timeline, .experience-entry')).toHaveCount(0);
  await expect(section.locator('.experience-milestone')).toHaveCount(1);
  await expect(section.locator('time')).toHaveText('2024');
  await expect(section).not.toContainText('2024-02-01');
  await expect(page.locator('body')).not.toContainText('Empresa confidencial');
  await expect(page.locator('body')).not.toContainText('Cargo confidencial');
  await expect(section.locator('.experience-milestone-summary, .experience-milestone-detail, .experience-milestone-picker')).toHaveCount(0);
  await expect(section.getByRole('combobox')).toHaveCount(0);
  await expect(section.getByRole('tabpanel')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('Descrição confidencial');
  await expect(section).not.toContainText('Selecionar período');
  await expect(section).not.toContainText('Marco 1');
  await page.reload();
  await expect(section.locator('.experience-highlight strong')).toHaveText('29 dias de experiência');
});

test("RPC ausente ou inválido preserva somente dados publicados sem liberar ocultos", async ({ page, mock }) => {
  mock.tables.experiences = [sample(), sample({ id: 'private', company: 'Empresa confidencial', is_published: false, start_date: '2000-01-01', end_date: null })];
  for (const body of ['{"code":"PGRST202","message":"RPC unavailable"}', '-1', '1.5', 'null', '"1000"']) {
    await page.route('**/rest/v1/rpc/get_experience_total_days', route => route.fulfill({ status: body.startsWith('{') ? 404 : 200, contentType: 'application/json', body }));
    await publicReady(page);
    await expect(page.locator('.experience-highlight strong')).toHaveText('29 dias de experiência');
    await expect(page.locator('body')).not.toContainText('Empresa confidencial');
    await page.unroute('**/rest/v1/rpc/get_experience_total_days');
  }
});

test("aba carrega apenas ao montar e ordena início decrescente com desempate por ID", async ({ page, mock }) => {
  mock.tables.experiences = [sample({ id: "b", role: "Cargo B" }), sample({ id: "a", role: "Cargo A" }), sample({ id: "c", role: "Cargo C", start_date: "2025-01-01", end_date: null })];
  await login(page);
  expect(mock.calls.filter(call => call.path === "/rest/v1/experiences")).toHaveLength(0);
  await page.getByRole("button", { name: "Experiências", exact: true }).click();
  await expect(manager(page).getByRole("heading", { level: 3 })).toHaveText(["Cargo C", "Cargo A", "Cargo B"]);
  const query = mock.calls.find(call => call.path === "/rest/v1/experiences")!;
  const params = new URLSearchParams(query.query);
  expect(params.get("select")).toBe("*");
  expect(params.get("order")).toBe("start_date.desc,id.asc");
  await manager(page).getByRole("button", { name: "Nova experiência", exact: true }).click();
  await editor(page).getByLabel("Empresa", { exact: true }).fill("Rascunho sem recarga");
  expect(mock.calls.filter(call => call.path === "/rest/v1/experiences")).toHaveLength(1);
});

test("validação exige empresa, cargo e datas precisas, sem datas futuras ou invertidas", async ({ page, mock }) => {
  await page.clock.setFixedTime(new Date("2026-11-28T12:00:00Z"));
  await openTab(page);
  const modal = await fillNew(page, false);
  const writes = () => mock.calls.filter(call => call.path === "/rest/v1/experiences" && call.method !== "GET");
  for (const [field, value] of [["Empresa", "   "], ["Cargo", "   "], ["Data de início", ""], ["Data de início", "2027-01-01"], ["Data de término", ""], ["Data de término", "2024-02-28"], ["Data de término", "2027-01-01"]]) {
    const input = modal.getByLabel(field, { exact: true });
    const previous = await input.inputValue();
    await input.fill(value);
    await modal.getByRole("button", { name: "Salvar experiência", exact: true }).click();
    await expect(modal).toBeVisible();
    expect(writes()).toHaveLength(0);
    await input.fill(previous);
  }
  await expect(modal.getByLabel("Data de início", { exact: true })).toHaveAttribute("type", "date");
  await expect(modal.getByLabel("Data de início", { exact: true })).toHaveAttribute("max", "2026-11-28");
  await expect(modal.getByLabel("Data de término", { exact: true })).toHaveAttribute("required", "");
  await modal.getByRole("button", { name: "Salvar experiência", exact: true }).click();
  await expect(modal).toHaveCount(0);
  expect(writes()).toHaveLength(1);
});

test("erro de criação e edição preserva rascunho, lista e toast do pai até repetir", async ({ page, mock }) => {
  await openTab(page);
  const modal = await fillNew(page, false);
  mock.failNext("experiences", "POST", "Falha controlada de criação.");
  await modal.getByRole("button", { name: "Salvar experiência", exact: true }).click();
  await expect(page.getByText(/Falha controlada de criação\./)).toBeVisible();
  await expect(modal.getByLabel("Empresa", { exact: true })).toHaveValue("Empresa fictícia E2E");
  expect(mock.tables.experiences).toHaveLength(0);
  await modal.getByRole("button", { name: "Salvar experiência", exact: true }).click();
  await expect(modal).toHaveCount(0);
  await manager(page).getByRole("button", { name: /^Editar / }).click();
  await modal.getByLabel("Cargo", { exact: true }).fill("Cargo após falha");
  mock.failNext("experiences", "PATCH", "Falha controlada de edição.");
  await modal.getByRole("button", { name: "Salvar experiência", exact: true }).click();
  await expect(page.getByText(/Falha controlada de edição\./)).toBeVisible();
  await expect(modal.getByLabel("Cargo", { exact: true })).toHaveValue("Cargo após falha");
  await expect(manager(page).getByRole("heading", { level: 3 })).toHaveText("Cargo fictício E2E");
  await modal.getByRole("button", { name: "Salvar experiência", exact: true }).click();
  await expect(modal).toHaveCount(0);
  await expect(manager(page).getByRole("heading", { level: 3 })).toHaveText("Cargo após falha");
});

test("falha de leitura bloqueia criação, explica tabela ausente e permite retry", async ({ page, mock }) => {
  await login(page);
  const pattern = "**/rest/v1/experiences?*";
  await page.route(pattern, route => route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ code: "PGRST205", message: "Table experiences not found" }) }));
  await page.getByRole("button", { name: "Experiências", exact: true }).click();
  await expect(manager(page).getByRole("alert")).toContainText("configuração de experiências precisa ser aplicada ao banco");
  await expect(manager(page).getByRole("button", { name: "Nova experiência", exact: true })).toBeDisabled();
  await page.unroute(pattern);
  await manager(page).getByRole("button", { name: "Tentar novamente", exact: true }).click();
  await expect(manager(page).getByRole("button", { name: "Nova experiência", exact: true })).toBeEnabled();
  expect(mock.tables.experiences).toHaveLength(0);
});

test("erro genérico de leitura permite retry sem gravar defaults", async ({ page, mock }) => {
  mock.tables.experiences = [sample()];
  mock.failNext("experiences", "GET", "Leitura indisponível.");
  await login(page);
  await page.getByRole("button", { name: "Experiências", exact: true }).click();
  await expect(manager(page).getByRole("alert")).toContainText("Leitura indisponível");
  await expect(manager(page).getByRole("button", { name: "Nova experiência", exact: true })).toBeDisabled();
  await manager(page).getByRole("button", { name: "Tentar novamente", exact: true }).click();
  await expect(manager(page).getByRole("heading", { level: 3 })).toHaveText("Cargo de teste");
  expect(mock.calls.filter(call => call.path === "/rest/v1/experiences" && call.method !== "GET")).toHaveLength(0);
});

test("visibilidade e exclusão com falha preservam estado até confirmação do banco", async ({ page, mock }) => {
  mock.tables.experiences = [sample()];
  await openTab(page);
  const row = manager(page).getByRole("listitem");
  mock.failNext("experiences", "PATCH", "Visibilidade não gravada.");
  await row.getByRole("switch").click();
  await expect(page.getByText("Visibilidade não gravada.", { exact: true })).toBeVisible();
  await expect(row.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  mock.failNext("experiences", "DELETE", "Exclusão não gravada.");
  page.once("dialog", dialog => dialog.accept());
  await row.getByRole("button", { name: /^Excluir / }).click();
  await expect(page.getByText("Exclusão não gravada.", { exact: true })).toBeVisible();
  await expect(row).toHaveCount(1);
  expect(mock.tables.experiences).toHaveLength(1);
  page.once("dialog", dialog => dialog.accept());
  await row.getByRole("button", { name: /^Excluir / }).click();
  await expect(row).toHaveCount(0);
  const deletion = mock.calls.find(call => call.path === "/rest/v1/experiences" && call.method === "DELETE")!;
  expect(new URLSearchParams(deletion.query).get("select")).toBe("id");
});

test("resposta sem registro confirmado não aparenta sucesso nem descarta rascunho", async ({ page }) => {
  await openTab(page);
  const modal = await fillNew(page);
  const pattern = "**/rest/v1/experiences?*";
  await page.route(pattern, route => route.request().method() === "POST" ? route.fulfill({ status: 200, contentType: "application/json", body: "null" }) : route.fallback());
  await modal.getByRole("button", { name: "Salvar experiência", exact: true }).click();
  await expect(page.getByText(/banco não confirmou o registro salvo/)).toBeVisible();
  await expect(modal.getByLabel("Empresa", { exact: true })).toHaveValue("Empresa fictícia E2E");
  await page.unroute(pattern);
  await modal.getByRole("button", { name: "Salvar experiência", exact: true }).click();
  await expect(modal).toHaveCount(0);
});

test("exclusão sem ID confirmado preserva a linha", async ({ page, mock }) => {
  mock.tables.experiences = [sample()];
  await openTab(page);
  await page.route("**/rest/v1/experiences?*", route => route.request().method() === "DELETE" ? route.fulfill({ status: 200, contentType: "application/json", body: "[]" }) : route.fallback());
  page.once("dialog", dialog => dialog.accept());
  await manager(page).getByRole("button", { name: /^Excluir / }).click();
  await expect(page.getByText(/banco não confirmou a exclusão/)).toBeVisible();
  await expect(manager(page).getByRole("listitem")).toHaveCount(1);
});

test("mutação pendente bloqueia outras ações e mantém um único envio", async ({ page, mock }) => {
  mock.tables.experiences = [sample()];
  await openTab(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/rest/v1/experiences?*", async route => {
    if (route.request().method() === "PATCH") await gate;
    await route.fallback();
  });
  const row = manager(page).getByRole("listitem");
  await row.getByRole("switch").click();
  await expect(row.getByRole("switch")).toBeDisabled();
  await expect(row.getByRole("button", { name: /^Editar / })).toBeDisabled();
  await expect(row.getByRole("button", { name: /^Excluir / })).toBeDisabled();
  await expect(manager(page).getByRole("button", { name: "Nova experiência", exact: true })).toBeDisabled();
  release();
  await expect(row.getByRole("switch")).toBeEnabled();
  await expect(row.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  expect(mock.calls.filter(call => call.path === "/rest/v1/experiences" && call.method === "PATCH")).toHaveLength(1);
});

test("modal compartilhado fecha com botão, Escape e clique fora", async ({ page }) => {
  await openTab(page);
  for (const method of ["button", "escape", "backdrop"]) {
    await manager(page).getByRole("button", { name: "Nova experiência", exact: true }).click();
    await expect(editor(page)).toBeVisible();
    if (method === "button") await editor(page).getByRole("button", { name: /Fechar/ }).click();
    else if (method === "escape") await page.keyboard.press("Escape");
    else await page.locator(".modal-backdrop").click({ position: { x: 2, y: 2 } });
    await expect(editor(page)).toHaveCount(0);
  }
});

test("falha ao salvar restaura foco e mantém Escape funcional no modal", async ({ page, mock }) => {
  await openTab(page);
  const modal = await fillNew(page);
  mock.failNext("experiences", "POST", "Falha antes do Escape.");
  const save = modal.getByRole("button", { name: "Salvar experiência", exact: true });
  await save.click();
  await expect(page.getByText(/Falha antes do Escape\./)).toBeVisible();
  await expect(save).toBeFocused();
  await expect(modal.getByLabel("Empresa", { exact: true })).toHaveValue("Empresa fictícia E2E");
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  expect(mock.tables.experiences).toHaveLength(0);
});
