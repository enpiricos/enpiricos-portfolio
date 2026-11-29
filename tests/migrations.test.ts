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
const education = "migrations/20261129000100_education_certificates.sql";
const projectGroups = "migrations/20261129000200_project_groups.sql";
const educationSectionOrder = ['apresentacao','conhecimentos','sobre','formacao','clientes','projetos','experiencias','processo','contato'];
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

test("grupos preservam projetos existentes, são reexecutáveis e aceitam apenas os dois tipos", async () => {
  const db = await database();
  try {
    await db.exec(await sql("schema.sql"));
    await db.exec("insert into projects(title,eyebrow,description,stack,href,is_published) values ('Projeto preservado','Web','Descrição original','Python','',false)");
    const before = (await db.query("select * from projects")).rows;
    await db.exec(await sql(projectGroups));
    expect((await db.query("select project_group from projects")).rows).toEqual(before.map(() => ({ project_group: "professional" })));
    await db.exec("update projects set project_group='academic'");
    await db.exec(await sql(projectGroups));
    const rows = (await db.query("select * from projects")).rows;
    const content = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).filter(([key]) => key !== "updated_at"));
    expect(rows.map(content)).toEqual(before.map(row => ({ ...content(row), project_group: "academic" })));
    await expect(db.exec("update projects set project_group='other'")).rejects.toThrow();
    await expect(db.exec("update projects set project_group=null")).rejects.toThrow();
    await db.exec("insert into projects(title) values ('Novo produto')");
    expect((await db.query("select project_group from projects where title='Novo produto'")).rows).toEqual([{ project_group: "professional" }]);
  } finally { await db.close(); }
}, 30_000);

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
    "20261129000100_education_certificates.sql",
    "20261129000200_project_groups.sql",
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

test("formação: defaults, tipos, campos obrigatórios e limites são garantidos pelo banco", async () => {
  const db = await database();
  try {
    const files = (await readdir(new URL("../supabase/migrations/", import.meta.url))).filter(file => file.endsWith('.sql')).sort();
    for (const file of files) await db.exec(await sql('migrations/' + file));
    expect((await db.query('select * from public.education')).rows).toEqual([]);
    const columns = (await db.query(`select column_name, data_type, is_nullable from information_schema.columns
      where table_schema='public' and table_name='education' order by ordinal_position`)).rows;
    expect(columns).toEqual([
      { column_name: 'id', data_type: 'uuid', is_nullable: 'NO' },
      { column_name: 'kind', data_type: 'text', is_nullable: 'NO' },
      { column_name: 'title', data_type: 'text', is_nullable: 'NO' },
      { column_name: 'institution', data_type: 'text', is_nullable: 'NO' },
      { column_name: 'description', data_type: 'text', is_nullable: 'NO' },
      { column_name: 'year', data_type: 'integer', is_nullable: 'YES' },
      { column_name: 'logo_url', data_type: 'text', is_nullable: 'NO' },
      { column_name: 'certificate_url', data_type: 'text', is_nullable: 'NO' },
      { column_name: 'is_published', data_type: 'boolean', is_nullable: 'NO' },
      { column_name: 'created_at', data_type: 'timestamp with time zone', is_nullable: 'NO' },
    ]);
    const row = (await db.query<{ id: string; created_at: Date }>(
      "insert into public.education(title,institution) values ('Título de teste','Instituição de teste') returning *",
    )).rows[0];
    expect(row).toEqual({ id: expect.any(String), kind: 'education', title: 'Título de teste', institution: 'Instituição de teste',
      description: '', year: null, logo_url: '', certificate_url: '', is_published: true, created_at: expect.any(Date) });
    expect(row.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect((await db.query('select created_at <= now() as valid from public.education')).rows).toEqual([{ valid: true }]);
    await expect(db.query("insert into public.education(id,title,institution) values ($1,'Outro','Outra')", [row.id])).rejects.toMatchObject({ code: '23505' });
    await expect(db.exec("insert into public.education(institution) values ('Instituição')")).rejects.toMatchObject({ code: '23502' });
    await expect(db.exec("insert into public.education(title) values ('Título')")).rejects.toMatchObject({ code: '23502' });
    for (const field of ['id','kind','title','institution','description','logo_url','certificate_url','is_published','created_at']) {
      await expect(db.exec(`update public.education set ${field}=null`)).rejects.toMatchObject({ code: '23502' });
    }
    const invalid: [string, unknown][] = [
      ['kind', ''], ['kind', 'degree'], ['kind', 'Education'],
      ['title', ''], ['title', '   '], ['title', '\t\r\n'], ['title', 'á'.repeat(181)],
      ['institution', ''], ['institution', '   '], ['institution', '\t\r\n'], ['institution', 'á'.repeat(181)],
      ['description', '😀'.repeat(1201)], ['year', 1899], ['year', 2201],
    ];
    for (const field of ['logo_url','certificate_url']) {
      for (const value of [' ', '/relative.pdf', '//example.test/file', 'ftp://example.test/file', 'javascript:alert(1)', 'data:image/png;base64,eA==',
        ' https://example.test/file', 'prefixhttps://example.test/file', 'https://' + 'x'.repeat(2041)]) invalid.push([field, value]);
    }
    for (const [field, value] of invalid) {
      await expect(db.query(`update public.education set ${field}=$1`, [value])).rejects.toMatchObject({ code: '23514' });
    }
    await expect(db.exec("update public.education set year='2020.5'")).rejects.toMatchObject({ code: '22P02' });
    const maxUrl = 'https://' + 'x'.repeat(2040);
    const boundaries = { title: 'á'.repeat(180), institution: 'á'.repeat(180), description: '😀'.repeat(1200), logo_url: maxUrl, certificate_url: maxUrl };
    await db.query(`update public.education set kind='certification',title=$1,institution=$2,description=$3,
      logo_url=$4,certificate_url=$5,year=1900,is_published=false`, Object.values(boundaries));
    expect((await db.query('select kind,title,institution,description,logo_url,certificate_url,year,is_published from public.education')).rows)
      .toEqual([{ kind: 'certification', ...boundaries, year: 1900, is_published: false }]);
    await db.exec("update public.education set year=2200,logo_url='HTTP://example.test/logo.svg',certificate_url='HTTPS://example.test/certificate.pdf'");
    expect((await db.query('select year,logo_url,certificate_url from public.education')).rows)
      .toEqual([{ year: 2200, logo_url: 'HTTP://example.test/logo.svg', certificate_url: 'HTTPS://example.test/certificate.pdf' }]);
    await db.exec("update public.education set year=null,description='',logo_url='',certificate_url=''");
    expect((await db.query('select year,description,logo_url,certificate_url from public.education')).rows)
      .toEqual([{ year: null, description: '', logo_url: '', certificate_url: '' }]);
  } finally { await db.close(); }
}, 30_000);

test("formação: RLS e grants mínimos limitam leitura pública e CRUD aos administradores", async () => {
  const db = await database();
  try {
    const files = (await readdir(new URL("../supabase/migrations/", import.meta.url))).filter(file => file.endsWith('.sql')).sort();
    for (const file of files) await db.exec(await sql('migrations/' + file));
    await db.exec(`grant usage on schema auth to anon, authenticated;
      create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.user',true),'')::uuid $$;
      insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
      insert into public.admin_users(user_id,email) values('00000000-0000-4000-8000-000000000001','admin@example.test');
      insert into public.education(title,institution,is_published) values ('Publicado','Instituição de teste',true),('Privado','Instituição de teste',false);`);
    const before = (await db.query('select * from public.education order by id')).rows;
    expect((await db.query("select relrowsecurity from pg_class where oid='public.education'::regclass")).rows).toEqual([{ relrowsecurity: true }]);
    expect((await db.query(`select grantee, privilege_type from information_schema.role_table_grants
      where table_schema='public' and table_name='education' and grantee in ('PUBLIC','anon','authenticated')
      order by grantee, privilege_type`)).rows).toEqual([
      { grantee: 'anon', privilege_type: 'SELECT' },
      { grantee: 'authenticated', privilege_type: 'DELETE' },
      { grantee: 'authenticated', privilege_type: 'INSERT' },
      { grantee: 'authenticated', privilege_type: 'SELECT' },
      { grantee: 'authenticated', privilege_type: 'UPDATE' },
    ]);
    await db.exec('set role anon');
    expect((await db.query('select title from public.education')).rows).toEqual([{ title: 'Publicado' }]);
    expect((await db.query("select * from public.education where title='Privado'")).rows).toEqual([]);
    for (const statement of ["insert into public.education(title,institution) values ('Indevido','Teste')",
      "update public.education set title='Indevido'", 'delete from public.education', 'truncate public.education']) {
      await expect(db.exec(statement)).rejects.toMatchObject({ code: '42501' });
    }
    await db.exec(`reset role; set role authenticated;
      select set_config('test.user','00000000-0000-4000-8000-000000000002',false);`);
    expect((await db.query('select title from public.education')).rows).toEqual([{ title: 'Publicado' }]);
    expect((await db.query("select * from public.education where title='Privado'")).rows).toEqual([]);
    for (const published of [true, false]) {
      await expect(db.query("insert into public.education(title,institution,is_published) values ('Indevido','Teste',$1)", [published]))
        .rejects.toMatchObject({ code: '42501' });
    }
    expect((await db.query("update public.education set title='Indevido',is_published=false returning id")).rows).toEqual([]);
    expect((await db.query('delete from public.education returning id')).rows).toEqual([]);
    await expect(db.exec('truncate public.education')).rejects.toMatchObject({ code: '42501' });
    await db.exec('reset role');
    expect((await db.query('select * from public.education order by id')).rows).toEqual(before);
    await db.exec("set role authenticated; select set_config('test.user','00000000-0000-4000-8000-000000000001',false)");
    expect((await db.query('select title from public.education order by title')).rows).toEqual([{ title: 'Privado' }, { title: 'Publicado' }]);
    const created = (await db.query<{ id: string }>("insert into public.education(kind,title,institution,is_published) values ('certification','Admin criou','Teste',false) returning id")).rows;
    expect(created).toHaveLength(1);
    expect((await db.query("update public.education set title='Admin editou',is_published=true where id=$1 returning title,is_published", [created[0].id])).rows)
      .toEqual([{ title: 'Admin editou', is_published: true }]);
    await db.exec('reset role; set role anon');
    expect((await db.query('select title from public.education order by title')).rows).toEqual([{ title: 'Admin editou' }, { title: 'Publicado' }]);
    await db.exec('reset role; set role authenticated');
    expect((await db.query("update public.education set is_published=false where id=$1 returning is_published", [created[0].id])).rows).toEqual([{ is_published: false }]);
    expect((await db.query('delete from public.education where id=$1 returning id', [created[0].id])).rows).toEqual(created);
    await expect(db.exec('truncate public.education')).rejects.toMatchObject({ code: '42501' });
    // Removing authorization must take effect without replacing the authenticated session.
    await db.exec("reset role; delete from public.admin_users; set role authenticated");
    expect((await db.query('select title from public.education')).rows).toEqual([{ title: 'Publicado' }]);
    await expect(db.exec("insert into public.education(title,institution) values ('Revogado','Teste')")).rejects.toMatchObject({ code: '42501' });
    expect((await db.query("update public.education set is_published=true where title='Privado' returning id")).rows).toEqual([]);
  } finally { await db.close(); }
}, 30_000);

test("formação: primeira aplicação e reaplicações preservam dados antigos, educação, ordens e storage", async () => {
  const db = await database();
  try {
    const files = (await readdir(new URL("../supabase/migrations/", import.meta.url))).filter(file => file.endsWith('.sql')).sort();
    for (const file of files.filter(file => !education.endsWith('/' + file))) await db.exec(await sql('migrations/' + file));
    const oldOrder = ['apresentacao','conhecimentos','sobre','clientes','projetos','experiencias','processo','contato'];
    const customOrder = ['contato','projetos','experiencias','sobre','conhecimentos','clientes','processo','apresentacao'];
    const explicitOrder = ['formacao', ...customOrder];
    await db.exec(`update public.site_profile set full_name='Perfil antigo';
      update public.company_profile set legal_name='Empresa atual';
      update public.developer_profile set full_name='Desenvolvedor atual';
      update public.site_content set hero_title='Título atual',show_projects=false;
      insert into public.site_content(id) values ('custom-order'),('explicit-order'),('short-order');
      insert into public.projects(title,href,is_published) values ('Projeto de teste','https://example.test/project',false);
      insert into public.tools(name,is_published) values ('Conhecimento de teste',false);
      insert into public.clients(name,allow_click,is_published) values ('Cliente de teste',true,false);
      insert into public.experiences(company,role,start_date,end_date,is_published) values ('Empresa de teste','Dev','2020-01-01','2021-01-01',false);
      update public.site_content set projects_order=(select array_agg(id) from public.projects);
      update public.site_content set sections_order=array['contato','sobre'] where id='short-order';
      insert into storage.objects(bucket_id) values ('profile-assets');`);
    await db.query("update public.site_content set sections_order=$1 where id='custom-order'", [customOrder]);
    await db.query("update public.site_content set sections_order=$1 where id='explicit-order'", [explicitOrder]);
    const tables = ['site_profile','company_profile','developer_profile','site_content','projects','tools','clients','experiences'];
    const snapshot = async (names: string[]) => Promise.all(names.map(async name => (await db.query('select * from public.' + name + ' order by id')).rows));
    const before = await snapshot(tables);
    const storageSnapshot = async () => ({
      buckets: (await db.query('select * from storage.buckets order by id')).rows,
      objects: (await db.query('select * from storage.objects order by id')).rows,
      policies: (await db.query("select * from pg_policies where schemaname='storage' order by tablename,policyname")).rows,
      grants: (await db.query("select * from information_schema.role_table_grants where table_schema='storage' order by table_name,grantee,privilege_type")).rows,
    });
    const storageBefore = await storageSnapshot();
    await db.exec(await sql(education));
    expect(await snapshot(tables)).toEqual(before);
    expect((await db.query('select * from public.education')).rows).toEqual([]);
    expect((await db.query('select id,sections_order from public.site_content order by id')).rows).toEqual([
      { id: 'custom-order', sections_order: customOrder }, { id: 'explicit-order', sections_order: explicitOrder },
      { id: 'main', sections_order: oldOrder }, { id: 'short-order', sections_order: ['contato','sobre'] },
    ]);
    expect(await storageSnapshot()).toEqual(storageBefore);
    await db.exec(`insert into public.education(kind,title,institution,description,year,logo_url,certificate_url,is_published,created_at) values
      ('education','Formação de teste','Instituição de teste','Descrição salva',2020,'https://example.test/logo.svg','https://example.test/certificate.pdf',false,'2020-01-02T03:04:05Z'),
      ('certification','Certificação de teste','Instituição de teste','',null,'','',true,'2021-01-02T03:04:05Z');
      insert into public.site_content(id) values ('future-default');`);
    expect((await db.query("select sections_order from public.site_content where id='future-default'")).rows).toEqual([{ sections_order: educationSectionOrder }]);
    const withEducation = [...tables, 'education'];
    const saved = await snapshot(withEducation);
    const policiesBefore = (await db.query('select * from pg_policies order by schemaname,tablename,policyname')).rows;
    // Check both the new migration alone and the entire ordered history twice.
    for (let run = 0; run < 4; run++) {
      if (run < 2) await db.exec(await sql(education));
      else for (const file of files) await db.exec(await sql('migrations/' + file));
      expect(await snapshot(withEducation)).toEqual(saved);
      expect(await storageSnapshot()).toEqual(storageBefore);
      expect((await db.query('select * from pg_policies order by schemaname,tablename,policyname')).rows).toEqual(policiesBefore);
    }
    await db.exec("insert into public.site_content(id) values ('after-reapply')");
    expect((await db.query("select sections_order from public.site_content where id='after-reapply'")).rows).toEqual([{ sections_order: educationSectionOrder }]);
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
    expect((await db.query("select version from supabase_migrations.schema_migrations")).rows).toHaveLength(13);
    // main predates the new default; migrations must not rewrite its saved eight IDs.
    expect((await db.query("select projects_order,sections_order from site_content where id='main'")).rows).toEqual([{ projects_order: [], sections_order: ['apresentacao','conhecimentos','sobre','clientes','projetos','experiencias','processo','contato'] }]);
    expect((await db.query("select * from clients")).rows).toEqual([]);
    expect((await db.query("select * from experiences")).rows).toEqual([]);
    expect((await db.query("select * from education")).rows).toEqual([]);
    expect((await db.query("select page_title, projects_layout from site_content where id='main'")).rows).toEqual([{ page_title: 'Eliseu Guimarães — Engenheiro de Software', projects_layout: 'list' }]);
    expect((await db.query("select show_projects from site_content where id='main'")).rows).toEqual([{ show_projects: true }]);
    await db.exec("insert into site_content(id) values ('default-check')");
    expect((await db.query("select sections_order from site_content where id='default-check'")).rows).toEqual([{ sections_order: educationSectionOrder }]);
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
