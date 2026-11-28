import { expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFile, readdir } from "node:fs/promises";
import { defaultProcessSteps } from "../src/lib/processSteps";

const sql = async (path: string) =>
  readFile(new URL("../supabase/" + path, import.meta.url), "utf8");
const upgrade = "migrations/20261120_portfolio_admin_upgrade.sql";
const separate = "migrations/20261121000100_separate_company_developer.sql";
const sectionVisibility = "migrations/20261127000100_project_section_visibility.sql";
const presentation = "migrations/20261128000100_site_presentation.sql";
const engagements = "migrations/20261128000200_clients_experiences_order.sql";
const experienceTotal = "migrations/20261128000300_public_experience_total.sql";
const siteEditor = "migrations/20261128000400_site_editor.sql";
const clientClick = "migrations/20261128000500_client_click_permission.sql";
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
    "20261128000200_clients_experiences_order.sql",
    "20261128000300_public_experience_total.sql",
    "20261128000400_site_editor.sql",
    "20261128000500_client_click_permission.sql",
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
    await db.exec(await sql(engagements));
    await db.exec(await sql(experienceTotal));
    expect((await db.query("select show_projects from site_content")).rows).toEqual([{ show_projects: true }]);
    await db.exec(`
      update developer_profile set full_name='Perfil salvo no admin', phone='(62) 98888-7777';
      update company_profile set legal_name='Empresa atual', cnpj='54.170.052/0001-35', state='GO';
      update site_content set show_projects=false, page_title='Meu portfólio', projects_layout='grid', hero_title='Título salvo no admin', contact_text='Texto atual', hero_kicker='Engenheiro de software com foco em produtos';
      update projects set is_published=false where id=(select id from projects order by id limit 1);
    `);
    const tables = [
      "clients",
      "experiences",
      "projects",
      "company_profile",
      "developer_profile",
      "site_content",
    ];
    await db.exec(`insert into clients(name,is_published) values('Cliente salvo',false);
      insert into experiences(company,role,start_date,end_date) values('Empresa salva','Engenharia','2020-01-01','2021-01-01');
      update site_content set sections_order=array['contato','sobre'], projects_order=array[]::uuid[];`);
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
      await db.exec(await sql(engagements));
      await db.exec(await sql(experienceTotal));
    }
    const after = await Promise.all(
      tables.map((table) =>
        db.query("select * from " + table + " order by id"),
      ),
    );
    // Project migration adds a blank logo column without changing existing data.
    after[tables.indexOf("projects")].rows.forEach(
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

test("clientes e experiências: RLS oculta rascunhos e restringe escrita aos administradores", async () => {
  const db = await database();
  try {
    const files = (await readdir(new URL("../supabase/migrations/", import.meta.url))).filter(file => file.endsWith('.sql')).sort();
    for (const file of files) await db.exec(await sql('migrations/' + file));
    await db.exec(`grant usage on schema auth to anon, authenticated;
      create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.user',true),'')::uuid $$;
      insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001');
      insert into admin_users(user_id,email) values('00000000-0000-4000-8000-000000000001','admin@example.test');
      insert into clients(name,is_published) values('Publicado',true),('Privado',false);
      insert into experiences(company,role,start_date,is_published) values('Publicado','Dev','2020-01-01',true),('Privado','Dev','2020-01-01',false);
      set role anon;`);
    expect((await db.query('select name from clients')).rows).toEqual([{ name: 'Publicado' }]);
    expect((await db.query('select company from experiences')).rows).toEqual([{ company: 'Publicado' }]);
    await expect(db.exec("insert into clients(name) values('Indevido')")).rejects.toThrow();
    await db.exec('reset role; set role authenticated;');
    expect((await db.query('select name from clients')).rows).toEqual([{ name: 'Publicado' }]);
    await expect(db.exec("insert into experiences(company,role,start_date) values('Indevido','Dev','2020-01-01')")).rejects.toThrow();
    expect((await db.query("update clients set name='Indevido' returning id")).rows).toEqual([]);
    await db.exec("select set_config('test.user','00000000-0000-4000-8000-000000000001',false)");
    expect((await db.query('select name from clients order by name')).rows).toEqual([{ name: 'Privado' }, { name: 'Publicado' }]);
    expect((await db.query('select company from experiences')).rows).toHaveLength(2);
    await db.exec("insert into clients(name) values('Admin criou'); update site_content set sections_order=array['contato','sobre'] where id='main';");
    expect((await db.query("select sections_order from site_content where id='main'")).rows).toEqual([{ sections_order: ['contato','sobre'] }]);
    await expect(db.exec("insert into experiences(company,role,start_date,end_date) values('Data inválida','Dev','2021-01-01','2020-01-01')")).rejects.toThrow();
    await expect(db.exec("insert into clients(name,website) values('URL inválida','javascript:alert(1)')")).rejects.toThrow();
  } finally { await db.close(); }
}, 30_000);

test("total público inclui ocultas sem expor detalhes nem duplicar períodos", async () => {
  const db = await database();
  try {
    const files = (await readdir(new URL("../supabase/migrations/", import.meta.url))).filter(file => file.endsWith('.sql')).sort();
    for (const file of files) await db.exec(await sql('migrations/' + file));
    expect((await db.query('select get_experience_total_days() as days')).rows).toEqual([{ days: 0 }]);
    await db.exec(`insert into experiences(company,role,start_date,end_date,is_published) values
      ('Pública','Dev','2024-01-01','2024-01-10',true),
      ('Empresa secreta','Cargo privado','2024-01-05','2024-01-20',false),
      ('Duplicada','Dev','2024-01-05','2024-01-20',false),
      ('Contida','Dev','2024-01-07','2024-01-09',false),
      ('Adjacente','Dev','2024-01-21','2024-01-21',false),
      ('Lacuna','Dev','2024-02-01','2024-02-10',false),
      ('Futura','Dev','2099-01-01',null,false);
      set role anon;`);
    expect((await db.query('select get_experience_total_days() as days')).rows).toEqual([{ days: 31 }]);
    expect((await db.query('select company from experiences')).rows).toEqual([{ company: 'Pública' }]);
    await expect(db.exec("update experiences set is_published=true")).rejects.toThrow();
    await expect(db.query("select get_experience_total_days('2024-01-01')")).rejects.toThrow();
    await db.exec(`reset role; update experiences set is_published=false;
      insert into experiences(company,role,start_date,end_date,is_published) values
      ('Bissexto','Dev','2024-02-28','2024-03-01',false);
      set role authenticated;`);
    expect((await db.query('select get_experience_total_days() as days')).rows).toEqual([{ days: 34 }]);
    expect((await db.query('select * from experiences')).rows).toEqual([]);
    await db.exec(`reset role; insert into experiences(company,role,start_date,is_published)
      values('Atual','Dev',(now() at time zone 'UTC')::date,false); set role anon;`);
    expect((await db.query('select get_experience_total_days() as days')).rows).toEqual([{ days: 35 }]);
    await db.exec('reset role;');
    await db.exec(await sql(experienceTotal));
    expect((await db.query('select get_experience_total_days() as days')).rows).toEqual([{ days: 35 }]);
    await db.exec("delete from experiences where company='Lacuna'; set role anon;");
    expect((await db.query('select get_experience_total_days() as days')).rows).toEqual([{ days: 25 }]);
  } finally { await db.close(); }
}, 30_000);

test("editor de processos: defaults exatos, checks e reexecução preservam JSON e textos", async () => {
  const db = await database();
  try {
    const files = (await readdir(new URL("../supabase/migrations/", import.meta.url))).filter(file => file.endsWith('.sql')).sort();
    // Verify the first application also preserves texts that predate this column.
    for (const file of files.filter(file => !file.endsWith('_site_editor.sql'))) await db.exec(await sql('migrations/' + file));
    await db.exec("update site_content set process_title='Título personalizado', process_text='Texto antigo preservado'");
    await db.exec(await sql(siteEditor));
    expect((await db.query('select process_steps from site_content')).rows).toEqual([{ process_steps: defaultProcessSteps }]);
    await db.exec("insert into site_content(id) values('editor-default')");
    expect((await db.query("select process_steps from site_content where id='editor-default'")).rows).toEqual([{ process_steps: defaultProcessSteps }]);
    for (const invalid of [null, {}, 'texto', Array(13).fill({})]) {
      await expect(db.query("update site_content set process_steps=$1::jsonb where id='main'", [JSON.stringify(invalid)])).rejects.toThrow();
    }
    await expect(db.exec("update site_content set process_steps=null where id='main'")).rejects.toThrow();
    await db.query("update site_content set process_steps=$1::jsonb where id='main'", [JSON.stringify(Array(12).fill({}))]);
    const custom = [{ ...defaultProcessSteps[0], title: 'Meu diagnóstico', text: '<texto literal>', is_published: false }];
    await db.query("update site_content set process_steps=$1::jsonb where id='main'", [JSON.stringify(custom)]);
    const before = (await db.query('select * from site_content order by id')).rows;
    for (let run = 0; run < 2; run++) await db.exec(await sql(siteEditor));
    expect((await db.query('select * from site_content order by id')).rows).toEqual(before);
    expect((await db.query("select process_title,process_text,process_steps from site_content where id='main'")).rows).toEqual([
      { process_title: 'Título personalizado', process_text: 'Texto antigo preservado', process_steps: custom },
    ]);
    await db.exec("update site_content set process_steps='[]'::jsonb where id='main'");
    await db.exec(await sql(siteEditor));
    expect((await db.query("select process_steps from site_content where id='main'")).rows).toEqual([{ process_steps: [] }]);
  } finally { await db.close(); }
}, 30_000);

test("milestones públicos revelam anos e resumo limitado de ocultas válidas sem publicadas válidas", async () => {
  const db = await database();
  try {
    const files = (await readdir(new URL("../supabase/migrations/", import.meta.url))).filter(file => file.endsWith('.sql')).sort();
    for (const file of files) await db.exec(await sql('migrations/' + file));
    const totalBefore = (await db.query("select pg_get_functiondef('public.get_experience_total_days()'::regprocedure) as definition")).rows;
    const policiesBefore = (await db.query("select * from pg_policies where tablename='experiences' order by policyname")).rows;
    await db.exec('set role anon');
    expect((await db.query('select * from public.get_experience_milestones()')).rows).toEqual([]);
    await db.exec(`reset role;
      insert into experiences(company,role,description,start_date,end_date,is_published) values
        ('Segredo','Cargo secreto','Descrição privada','2020-02-03','2021-08-09',false),
        ('Duplicada','Dev','Descrição privada','2020-05-04','2021-11-12',false),
        ('Resumo diferente','Dev','Outro resumo','2020-05-04','2021-11-12',false),
        ('Futura oculta','Dev','','2099-01-01',null,false),
        ('Fim futuro','Dev','','2020-01-01','2099-01-01',false),
        ('Publicada inválida','Dev','','2099-01-01',null,true);
      set role anon;`);
    expect((await db.query('select * from public.get_experience_milestones()')).rows).toEqual([
      { start_year: 2020, end_year: 2021, is_current: false, summary: 'Descrição privada' },
      { start_year: 2020, end_year: 2021, is_current: false, summary: 'Outro resumo' },
    ]);
    await expect(db.query("select public.get_experience_milestones('2020')")).rejects.toThrow();
    await db.exec(`reset role; update experiences set is_published=false;
      insert into experiences(company,role,start_date,end_date,is_published) values
        ('Atual privada','Privado','2022-12-31',null,false),
        ('Finalizada hoje','Dev',(now() at time zone 'UTC')::date,(now() at time zone 'UTC')::date,false);
      set role authenticated;`);
    const currentYear = Number((await db.query<{ year: number }>("select extract(year from now() at time zone 'UTC')::integer as year")).rows[0].year);
    const expected = [
      { start_year: 2020, end_year: 2021, is_current: false, summary: 'Descrição privada' },
      { start_year: 2020, end_year: 2021, is_current: false, summary: 'Outro resumo' },
      { start_year: 2022, end_year: currentYear, is_current: true, summary: '' },
      { start_year: currentYear, end_year: currentYear, is_current: false, summary: '' },
    ];
    expect((await db.query('select * from public.get_experience_milestones()')).rows).toEqual(expected);
    expect((await db.query('select * from experiences')).rows).toEqual([]);
    await db.exec('reset role');
    await db.exec(await sql(siteEditor));
    expect((await db.query('select * from public.get_experience_milestones()')).rows).toEqual(expected);
    expect((await db.query("select pg_get_functiondef('public.get_experience_total_days()'::regprocedure) as definition")).rows).toEqual(totalBefore);
    expect((await db.query("select * from pg_policies where tablename='experiences' order by policyname")).rows).toEqual(policiesBefore);
    const fn = (await db.query<{ provolatile: string; prosecdef: boolean; proconfig: string[]; args: number; result: string }>(`
      select provolatile,prosecdef,proconfig,pronargs as args,pg_get_function_result(oid) as result
      from pg_proc where oid='public.get_experience_milestones()'::regprocedure`)).rows[0];
    expect(fn).toEqual({ provolatile: 's', prosecdef: true, proconfig: ['search_path=""'], args: 0,
      result: 'TABLE(start_year integer, end_year integer, is_current boolean, summary text)' });
    expect((await db.query(`select has_function_privilege('anon','public.get_experience_milestones()','EXECUTE') as anon,
      has_function_privilege('authenticated','public.get_experience_milestones()','EXECUTE') as authenticated,
      exists(select 1 from pg_proc p, aclexplode(p.proacl) a where p.oid='public.get_experience_milestones()'::regprocedure and a.grantee=0 and a.privilege_type='EXECUTE') as public`)).rows).toEqual([{ anon: true, authenticated: true, public: false }]);
    const literal = '<b>literal</b>';
    const longSummary = literal + '😀'.repeat(230);
    await db.query(`insert into experiences(company,role,description,start_date,end_date,is_published)
      values('Privada Unicode','Dev',$1,'2019-01-01','2019-12-31',false)`, ['  ' + longSummary + '  ']);
    await db.exec('set role anon');
    const unicodeRows = (await db.query<{ start_year: number; end_year: number; is_current: boolean; summary: string }>('select * from public.get_experience_milestones()')).rows;
    expect(unicodeRows).toEqual([
      { start_year: 2019, end_year: 2019, is_current: false, summary: literal + '😀'.repeat(220 - Array.from(literal).length) },
      ...expected,
    ]);
    expect(Array.from(unicodeRows[0].summary)).toHaveLength(220);
    expect(unicodeRows[0].summary.startsWith(literal)).toBe(true);
    await db.exec(`reset role; update experiences set is_published=true where company='Segredo'; set role anon;`);
    expect((await db.query('select * from public.get_experience_milestones()')).rows).toEqual([]);
  } finally { await db.close(); }
}, 30_000);

test("clientes só permitem navegação por escolha explícita sem reescrever dados existentes", async () => {
  const db = await database();
  try {
    const files = (await readdir(new URL("../supabase/migrations/", import.meta.url))).filter(file => file.endsWith('.sql')).sort();
    for (const file of files.filter(file => !clientClick.endsWith('/' + file))) await db.exec(await sql('migrations/' + file));
    await db.exec("insert into clients(name,website,is_published) values ('Cliente original','https://example.test',true)");
    await db.exec(await sql(clientClick));
    expect((await db.query("select name,website,is_published from clients")).rows).toEqual([{ name: 'Cliente original', website: 'https://example.test', is_published: true }]);
    expect((await db.query("select allow_click from clients")).rows).toEqual([{ allow_click: false }]);
    await expect(db.exec("update clients set allow_click=null")).rejects.toThrow();
    await db.exec("update clients set allow_click=true");
    const before = (await db.query("select * from clients order by id")).rows;
    await db.exec(await sql(clientClick));
    await db.exec(await sql(clientClick));
    expect((await db.query("select * from clients order by id")).rows).toEqual(before);
    await db.exec("set role anon");
    expect((await db.query("select name,allow_click from clients")).rows).toEqual([{ name: 'Cliente original', allow_click: true }]);
    await expect(db.exec("insert into clients(name) values ('Não permitido')")).rejects.toThrow();
  } finally { await db.close(); }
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
    expect((await db.query("select version from supabase_migrations.schema_migrations")).rows).toHaveLength(11);
    expect((await db.query("select projects_order,sections_order from site_content where id='main'")).rows).toEqual([{ projects_order: [], sections_order: ['apresentacao','conhecimentos','sobre','clientes','projetos','experiencias','processo','contato'] }]);
    expect((await db.query("select * from clients")).rows).toEqual([]);
    expect((await db.query("select * from experiences")).rows).toEqual([]);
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
