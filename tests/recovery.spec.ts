import { test, expect, login } from "./fixtures/supabase";

test("falha ao carregar perfil bloqueia edição até recarregar sem apagar dados existentes", async ({
  page,
  mock,
}) => {
  await login(page);
  const before = structuredClone(mock.tables.company_profile[0]);
  mock.failNext("company_profile", "GET", "Leitura indisponível");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Não foi possível carregar os dados" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Empresa", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Editar", exact: true }),
  ).toHaveCount(0);
  expect(
    mock.calls.filter(
      (call) =>
        call.method === "POST" && call.path === "/rest/v1/company_profile",
    ),
  ).toHaveLength(0);
  await page
    .getByRole("button", { name: "Tentar novamente", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Editar", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Editar", exact: true }).click();
  await expect(page.getByLabel("Razão social", { exact: true })).toHaveValue(
    String(before.legal_name),
  );
  expect(mock.tables.company_profile[0]).toEqual(before);
});

for (const kind of [
  { tab: "Conhecimentos", table: "tools", name: "React" },
  { tab: "Projetos", table: "projects", name: "Projeto E2E" },
] as const) {
  test(`${kind.tab}: edição aguarda confirmação de visibilidade para não republicar estado antigo`, async ({
    page,
  }) => {
    await login(page);
    await page.getByRole("button", { name: kind.tab, exact: true }).click();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(`**/rest/v1/${kind.table}?**`, async (route) => {
      if (route.request().method() === "PATCH") await gate;
      await route.fallback();
    });
    await page
      .getByRole("button", { name: `Ocultar ${kind.name}`, exact: true })
      .click();
    const edit = page.getByRole("button", {
      name: `Editar ${kind.name}`,
      exact: true,
    });
    await expect(edit).toBeDisabled();
    release();
    await expect(edit).toBeEnabled();
    await edit.click();
    await expect(page.getByRole("dialog").getByRole("switch")).not.toBeChecked();
  });
}
