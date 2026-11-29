import { test, expect, login, publicReady } from "./fixtures/supabase";
import { states } from "../src/lib/formats";

test("público usa logos reais e redes pessoais, sem expor detalhes empresariais ou kicker antigo", async ({ page, mock }) => {
  Object.assign(mock.tables.developer_profile[0], {
    github_url: "https://github.com/example",
    linkedin_url: "https://www.linkedin.com/in/example",
    instagram_url: "https://www.instagram.com/example",
  });
  mock.tables.site_content[0].hero_kicker = "Engenheiro de software · Rio de Janeiro";
  Object.assign(mock.tables.company_profile[0], {
    legal_name: "Razão social privada E2E", trade_name: "Fantasia privada E2E",
    address: "Endereço privado E2E", city: "Cidade privada E2E",
    instagram_url: "https://www.instagram.com/company-private",
  });
  await publicReady(page);
  await expect(page.getByText("Engenheiro de software · Rio de Janeiro", { exact: true })).toHaveCount(0);
  await expect(page.locator(".hero .pulse, .hero .hero-kicker")).toHaveCount(0);
  await expect(page.locator(".contact-details")).toHaveText("CNPJ 12345678000190De Goiás para o mundo!");
  for (const value of ["Razão social privada E2E", "Fantasia privada E2E", "Endereço privado E2E", "Cidade privada E2E", "empresa@example.test"]) {
    await expect(page.locator("body")).not.toContainText(value);
  }
  const companyCall = mock.calls.find(call => call.path === "/rest/v1/company_profile");
  expect(new URLSearchParams(companyCall?.query).get("select")?.split(",").map(column => column.trim())).toEqual(["cnpj", "state"]);
  for (const [name, icon, href] of [
    ["GitHub", "github", "https://github.com/example"],
    ["LinkedIn", "linkedin", "https://www.linkedin.com/in/example"],
    ["Instagram", "instagram", "https://www.instagram.com/example"],
  ]) {
    const link = page.locator("footer").getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("href", href);
    await expect(link.locator("svg")).toHaveAttribute("data-icon", icon);
    const size = await link.locator("svg").boundingBox();
    expect(size!.height).toBeGreaterThanOrEqual(26);
  }
});

test("as 27 UFs são expandidas na identidade pública", async ({ page, mock }) => {
  // 27 full navigations with all external resources routed take longer on
  // Windows; each actual UI assertion keeps the default 5-second deadline.
  test.setTimeout(180_000);
  for (const [uf, name] of Object.entries(states)) {
    mock.tables.company_profile[0].state = uf;
    await publicReady(page);
    await expect(page.locator(".contact-details")).toContainText(`De ${name} para o mundo!`);
  }
});

test("versão identifica o mesmo build no site, login e todas as áreas do admin", async ({ page }) => {
  await publicReady(page);
  const version = (await page.locator(".build-version").innerText()).replace(/^build\s+/i, "");
  expect(version).toMatch(/^\d+ · (?:[a-f0-9]{7}|local)$/);
  await expect(page.locator(".build-version")).not.toContainText(/1\.0\.0|\d{4}-\d\d-\d\dT/);
  await page.goto("/admin/");
  await expect(page.locator(".build-version")).toContainText(version);
  await login(page);
  for (const tab of ["Projetos", "Empresa", "Desenvolvedor", "Textos do site", "Conhecimentos"]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await expect(page.locator(".logout-row .build-version")).toContainText(version);
    const badge = page.locator(".logout-row .build-version");
    await expect(badge).toHaveCSS("white-space", "nowrap");
    expect(await badge.evaluate(element => element.getBoundingClientRect().right <= element.closest("aside")!.getBoundingClientRect().right)).toBe(true);
  }
});

test("build compacto não quebra linha nem ultrapassa a tela de 375px", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await publicReady(page);
  const label = await page.locator(".build-version").innerText();
  expect(label).toMatch(/^Build \d+ · (?:[a-f0-9]{7}|local)$/);
  await page.goto("/admin");
  await expect(page.locator(".build-version")).toHaveText(label);
  await login(page);
  const badge = page.locator(".logout-row .build-version");
  await expect(badge).toHaveText(label);
  const geometry = await badge.evaluate(element => {
    const box = element.getBoundingClientRect();
    return { left: box.left, right: box.right, height: box.height, lineHeight: parseFloat(getComputedStyle(element).lineHeight), viewport: document.documentElement.clientWidth };
  });
  expect(geometry.left).toBeGreaterThanOrEqual(0);
  expect(geometry.right).toBeLessThanOrEqual(geometry.viewport);
  expect(geometry.height).toBeLessThanOrEqual(geometry.lineHeight + 1);
  await page.screenshot({ path: testInfo.outputPath("compact-build-375.png"), fullPage: true });
});

test("admin mantém ordem de criação e site preserva os itens ao embaralhar", async ({ page, mock }) => {
  const tool = mock.tables.tools[0];
  mock.tables.tools = [
    { ...tool, id: "new", name: "Criado depois", sort_order: -100, created_at: "2026-02-01T00:00:00Z" },
    { ...tool, id: "old", name: "Criado antes", sort_order: 100, created_at: "2026-01-01T00:00:00Z" },
  ];
  await login(page);
  await page.getByRole("button", { name: "Conhecimentos", exact: true }).click();
  await expect(page.locator(".project-admin-item strong")).toHaveText(["Criado antes", "Criado depois"]);
  await publicReady(page);
  await expect(page.locator(".tools-sequence").first().locator(".tool-item")).toHaveCount(2);
  expect((await page.locator(".tools-sequence").first().locator(".tool-item").evaluateAll(items => items.map(item => item.getAttribute('aria-label')))).sort()).toEqual(["Criado antes", "Criado depois"]);
});

test("todos os editores têm ícones junto aos rótulos, com LinkedIn e WhatsApp reais", async ({ page }) => {
  await login(page);
  for (const [tab, open] of [["Projetos", "Novo projeto"], ["Conhecimentos", "Novo conhecimento"], ["Empresa", "Editar"], ["Desenvolvedor", "Editar"], ["Textos do site", "Editar"]]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await page.getByRole("button", { name: open, exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const headings = dialog.locator(".form-field .field-heading");
    await expect(headings.nth(1)).toBeVisible();
    const labels = await headings.evaluateAll(headings => headings.map(heading => {
      const icon = heading.querySelector("svg")?.getBoundingClientRect();
      const box = heading.getBoundingClientRect();
      return { name: heading.textContent, width: icon?.width ?? 0, height: icon?.height ?? 0, inside: icon ? icon.top >= box.top && icon.bottom <= box.bottom + 1 : false };
    }));
    expect(labels.length).toBeGreaterThan(1);
    for (const label of labels) {
      expect(label.width, label.name ?? "").toBeGreaterThanOrEqual(22);
      expect(label.height, label.name ?? "").toBeGreaterThanOrEqual(22);
      expect(label.inside, label.name ?? "").toBe(true);
    }
    if (["Empresa", "Desenvolvedor"].includes(tab)) {
      await expect(dialog.locator('svg[data-icon="linkedin"]')).toHaveCount(1);
    }
    if (tab === "Empresa") await expect(dialog.locator('svg[data-icon="whatsapp"]')).toHaveCount(1);
    await page.keyboard.press("Escape");
  }
});

test("CNPJ vem primeiro e a consulta preenche o rascunho, sem gravar antes de salvar", async ({ page, mock }) => {
  await login(page);
  const before = structuredClone(mock.tables.company_profile[0]);
  await page.route("https://brasilapi.com.br/api/cnpj/v1/12345678000190", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ razao_social: "Empresa consultada E2E", nome_fantasia: "Consulta E2E", logradouro: "Rua teste", numero: "123", municipio: "Goiânia", uf: "GO", cep: "74000123", ddd_telefone_1: "6233334444", email: "consulta@example.test" }),
  }));
  await page.getByRole("button", { name: "Empresa", exact: true }).click();
  await page.getByRole("button", { name: "Editar", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".field-heading").first()).toHaveText("CNPJ");
  await dialog.getByRole("button", { name: "Consultar CNPJ", exact: true }).click();
  await expect(dialog.getByLabel("Razão social", { exact: true })).toHaveValue("Empresa consultada E2E");
  await expect(dialog.getByLabel("CEP", { exact: true })).toHaveValue("74000-123");
  await expect(dialog.getByLabel("Telefone", { exact: true })).toHaveValue("(62) 3333-4444");
  expect(mock.tables.company_profile[0]).toEqual(before);
  await dialog.getByRole("button", { name: "Salvar alterações", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Empresa", exact: true }).click();
  await page.getByRole("button", { name: "Editar", exact: true }).click();
  await expect(dialog.getByLabel("Razão social", { exact: true })).toHaveValue("Empresa consultada E2E");
});
