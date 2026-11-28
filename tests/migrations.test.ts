import { expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFile, readdir } from "node:fs/promises";

const sql = async (path: string) =>
  readFile(new URL("../supabase/" + path, import.meta.url), "utf8");
const upgrade = "migrations/20261120_portfolio_admin_upgrade.sql";
const separate = "migrations/20261121000100_separate_company_developer.sql";
const sectionVisibility = "migrations/20261127000100_project_section_visibility.sql";
const presentation = "migrations/20261128000100_site_presentation.sql";
async function database() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean);
    create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text);
    alter table storage.objects enable row level security;
  `);
  return db;
}

test("migrations têm versões únicas e sequência de dependências válida", async () => {
  const files = (await readdir(new URL("../supabase/migrations/", import.meta.url)))
    .filter(file => file.endsWith(".sql")).sort();
  const versions = files.map(file => file.split("_")[0]);
  expect(new Set(versions).size).toBe(versions.length);
  expect(files).toEqual([
    "20261120_portfolio_admin_upgrade.sql",
    "20261121000100_separate_company_developer.sql",
    "20261121000200_tool_icons.sql",
    "20261121000300_project_logos.sql",
    "20261121000400_remove_fixed_hero_kicker.sql",
    "20261127000100_project_section_visibility.sql",
    "20261128000100_site_presentation.sql",
  ]);
});

test("inicialização e reexecução das migrations não apagam perfis nem duplicam projetos", async () => {
  const db = await database();
  try {
    await db.exec(await sql("schema.sql"));
    await db.exec(await sql(upgrade));
    await db.exec(
      `update site_profile set full_name='Perfil original', phone='62999998888', hero_title='Título original';`,
    );
    await db.exec(await sql(separate));
    expect(
      (await db.query("select full_name from developer_profile")).rows,
    ).toEqual([{ full_name: "Perfil original" }]);
    expect(
      (await db.query("select hero_title from site_content")).rows,
    ).toEqual([{ hero_title: "Título original" }]);
    await db.exec(await sql(sectionVisibility));
    await db.exec(await sql(presentation));
    expect((await db.query("select show_projects from site_content")).rows).toEqual([{ show_projects: true }]);
    await db.exec(`
      update developer_profile set full_name='Perfil salvo no admin', phone='(62) 98888-7777';
      update company_profile set legal_name='Empresa atual', cnpj='54.170.052/0001-35', state='GO';
      update site_content set show_projects=false, page_title='Meu portfólio', projects_layout='grid', hero_title='Título salvo no admin', contact_text='Texto atual', hero_kicker='Engenheiro de software com foco em produtos';
      update projects set is_published=false where id=(select id from projects order by id limit 1);
    `);
    const tables = [
      "projects",
      "company_profile",
      "developer_profile",
      "site_content",
    ];
    const before = await Promise.all(
      tables.map((table) =>
        db.query("select * from " + table + " order by id"),
      ),
    );
    for (let run = 0; run < 2; run++) {
      await db.exec(await sql("schema.sql"));
      await db.exec(await sql(upgrade));
      await db.exec(await sql(separate));
      await db.exec(await sql("migrations/20261121000200_tool_icons.sql"));
      await db.exec(await sql("migrations/20261121000300_project_logos.sql"));
      await db.exec(await sql("migrations/20261121000400_remove_fixed_hero_kicker.sql"));
      await db.exec(await sql(sectionVisibility));
      await db.exec(await sql(presentation));
    }
    const after = await Promise.all(
      tables.map((table) =>
        db.query("select * from " + table + " order by id"),
      ),
    );
    // Project migration adds a blank logo column without changing existing data.
    after[0].rows.forEach(
      (row) => delete (row as Record<string, unknown>).logo_url,
    );
    expect(after.map((result) => result.rows)).toEqual(
      before.map((result) => result.rows),
    );
    expect((await db.query("select show_projects from site_content")).rows).toEqual([{ show_projects: false }]);
    await db.exec("update site_content set hero_kicker='Engenheiro de software · Rio de Janeiro'");
    await db.exec(await sql("migrations/20261121000400_remove_fixed_hero_kicker.sql"));
    expect((await db.query("select hero_kicker from site_content")).rows).toEqual([{ hero_kicker: "" }]);
  } finally {
    await db.close();
  }
}, 30_000);

test("Preview vazio inicializa só pelas migrations, na ordem real, sem depender de schema.sql manual", async () => {
  const db = await database();
  try {
    await db.exec("create schema supabase_migrations; create table supabase_migrations.schema_migrations(version text primary key)");
    const files = (await readdir(new URL("../supabase/migrations/", import.meta.url)))
      .filter(file => file.endsWith(".sql")).sort();
    for (const file of files) {
      await db.exec(await sql("migrations/" + file));
      await db.query("insert into supabase_migrations.schema_migrations(version) values ($1)", [file.split("_")[0]]);
    }
    expect((await db.query("select version from supabase_migrations.schema_migrations")).rows).toHaveLength(7);
    expect((await db.query("select page_title, projects_layout from site_content where id='main'")).rows).toEqual([{ page_title: 'Eliseu Guimarães — Engenheiro de Software', projects_layout: 'list' }]);
    expect((await db.query("select show_projects from site_content where id='main'")).rows).toEqual([{ show_projects: true }]);
    await db.exec("insert into site_content(id) values ('default-check')");
    expect((await db.query("select show_projects from site_content where id='default-check'")).rows).toEqual([{ show_projects: true }]);
    expect((await db.query("select projects_layout from site_content where id='default-check'")).rows).toEqual([{ projects_layout: 'list' }]);
    await expect(db.exec("update site_content set projects_layout='invalid' where id='default-check'")).rejects.toThrow();
    await expect(db.query("update site_content set page_title=$1 where id='default-check'", ['x'.repeat(161)])).rejects.toThrow();
    expect((await db.query("select full_name from developer_profile where id='main'")).rows).toHaveLength(1);
    expect((await db.query("select icon_name, icon_url from tools")).rows).toEqual([]);
    expect((await db.query("select logo_url from projects")).rows).toEqual([]);
  } finally {
    await db.close();
  }
}, 30_000);
