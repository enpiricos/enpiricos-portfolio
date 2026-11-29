import { test as base, expect, type BrowserContext, type Page, type Route } from '@playwright/test';
import { experienceDuration, experienceInterval, utcToday, type ExperiencePeriod } from '../../src/lib/experienceDuration';
import { defaultProcessSteps } from '../../src/lib/processSteps';

export const SUPABASE_URL = 'https://portfolio-test.supabase.co';
export const MOCK_EMAIL = 'admin@example.test';
export const MOCK_PASSWORD = 'e2e-password-only';
export const LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#0055f0" d="M0 0h64v64H0z"/><path fill="white" d="M12 12h40v10H22v8h24v10H22v12H12z"/></svg>';
export const logoFile = { name: 'e2e-logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(LOGO_SVG) };

export type Row = Record<string, unknown> & { id?: string; is_published?: boolean };
// PostgREST eq on uuid[]/text[] accepts PostgreSQL array literals, not JSON.
function parsePgArray(value: string): (string | null)[] | null {
  if (!value.startsWith('{') || !value.endsWith('}')) return null;
  if (value === '{}') return [];
  const result: (string | null)[] = [];
  let index = 1;
  while (index < value.length - 1) {
    let item = '';
    const quoted = value[index] === '"';
    if (quoted) index++;
    let closed = !quoted;
    while (index < value.length - 1) {
      const char = value[index++];
      if (char === '\\') {
        if (index >= value.length - 1) return null;
        item += value[index++];
      } else if (quoted && char === '"') { closed = true; break; }
      else if (!quoted && (char === ',' || char === '}')) { index--; break; }
      else item += char;
    }
    if (!closed || (!quoted && !item)) return null;
    result.push(!quoted && item === 'NULL' ? null : item);
    if (index === value.length - 1) return result;
    if (value[index++] !== ',' || index === value.length - 1) return null;
  }
  return null;
}
export type Table = 'admin_users' | 'company_profile' | 'developer_profile' | 'site_content' | 'projects' | 'tools' | 'clients' | 'experiences' | 'education';
type Call = { method: string; path: string; query: string; body: unknown; authorization: string | null };
type Failure = { table: Table; method: string; message: string };
type AuthEndpoint = 'recover' | 'user';
type AuthFailure = { endpoint: AuthEndpoint; method: string; message: string; status: number; code: string };
const user = {
  id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated',
  email: MOCK_EMAIL, email_confirmed_at: '2026-01-01T00:00:00Z',
  app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {},
  identities: [], created_at: '2026-01-01T00:00:00Z',
};
export type MockAuthMethod = 'recovery' | 'password' | 'otp';
function session(email = MOCK_EMAIL, tokenId = 'e2e-normal', expiresIn = 86_400, authenticationMethod: MockAuthMethod = 'password', userId = user.id, sessionId = tokenId) {
  // Synthetic JWT accepted by the SDK parser; never signed or sent to a server.
  const jwt = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const expires = now + expiresIn;
  const amr = [{ method: authenticationMethod, timestamp: now }];
  return {
    access_token: `${jwt({ alg: 'HS256', typ: 'JWT' })}.${jwt({ sub: userId, aud: 'authenticated', role: 'authenticated', iat: now, exp: expires, jti: tokenId, session_id: sessionId, amr })}.${Buffer.from('e2e-signature').toString('base64url')}`,
    refresh_token: tokenId === 'e2e-normal' ? 'e2e-refresh-token' : `${tokenId}-refresh-token`,
    token_type: 'bearer', expires_in: expiresIn,
    expires_at: expires, user: { ...user, id: userId, email },
  };
}

type MockSession = ReturnType<typeof session>;
export type RecoveryLink = { url: string; accessToken: string; refreshToken: string; sessionId: string; user: MockSession['user'] };

function seed(): Record<Table, Row[]> {
  return {
    education: [],
    clients: [],
    experiences: [],
    admin_users: [{ user_id: user.id }],
    projects: [{ id: 'project-1', title: 'Projeto E2E', eyebrow: 'Aplicação', description: 'Projeto de teste em memória.', stack: 'React', href: 'https://example.test/project', logo_url: '', tone: 'blue', sort_order: 1, is_published: true, created_at: '2026-01-01T00:00:00Z' }],
    tools: [{ id: 'tool-1', name: 'React', category: 'Frontend', icon: '', icon_name: 'React', icon_url: '', sort_order: 1, is_published: true, created_at: '2026-01-01T00:00:00Z' }],
    company_profile: [{ id: 'main', legal_name: 'Empresa E2E', trade_name: 'Portfólio E2E', cnpj: '12345678000190', contact_email: 'empresa@example.test', phone: '62999998888', address: 'Rua de teste', city: 'Goiânia', state: 'GO', zip_code: '74000000', website: '', instagram_url: '', linkedin_url: '', youtube_url: '', whatsapp_url: '' }],
    developer_profile: [{ id: 'main', full_name: 'Pessoa E2E', role: 'Desenvolvedor', bio: 'Bio de teste', contact_email: MOCK_EMAIL, phone: '62988887777', avatar_url: '', github_url: '', linkedin_url: '', instagram_url: '' }],
    site_content: [{ id: 'main', process_steps: structuredClone(defaultProcessSteps), show_projects: true, page_title: 'Eliseu Guimarães — Engenheiro de Software', projects_layout: 'list', sections_order: ['apresentacao', 'conhecimentos', 'sobre', 'clientes', 'projetos', 'experiencias', 'processo', 'contato'], projects_order: [], hero_kicker: '', hero_title: 'Conteúdo carregado do mock E2E', hero_lede: 'Texto principal E2E.', about_title: 'Sobre a pessoa E2E', about_text_one: 'Primeiro texto E2E.', about_text_two: 'Segundo texto E2E.', process_title: 'Processo E2E', process_text: 'Como fazemos E2E.', contact_title: 'Contato E2E', contact_text: 'Converse pelo teste.' }],
  };
}

export class SupabaseMock {
  readonly tables = seed();
  readonly calls: Call[] = [];
  readonly unexpected: string[] = [];
  readonly storage = new Map<string, Buffer>();
  private storageContentTypes = new Map<string, string>();
  private failures: Failure[] = [];
  private authFailures: AuthFailure[] = [];
  private sessions = new Map<string, MockSession>();
  private lastLoginSession: MockSession | null = null;
  private sequence = 0;
  private expectedBlocks = new Set<string>();
  rejectLogin = false;
  authEmail = MOCK_EMAIL;
  readonly passwordUpdates: { userId: string; password: string; accessToken: string }[] = [];

  failNext(table: Table, method = 'PATCH', message = 'Falha simulada ao salvar.') {
    this.failures.push({ table, method, message });
  }

  failNextAuth(endpoint: AuthEndpoint, method = endpoint === 'recover' ? 'POST' : 'PUT', message = 'Falha simulada na autenticação.', status = 400, code = 'E2E_AUTH_FAILURE') {
    this.authFailures.push({ endpoint, method, message, status, code });
  }

  /** Fake callback consumed by the real browser SDK; never injects localStorage or auth events. */
  createRecoveryLink({ expired = false, email = this.authEmail, userId = user.id, type = 'recovery', amr = 'otp' }: { expired?: boolean; email?: string; userId?: string; type?: 'recovery' | 'signup'; amr?: MockAuthMethod } = {}): RecoveryLink {
    const tokenId = `e2e-recovery-${++this.sequence}`;
    const next = session(email, tokenId, expired ? -3600 : 3600, amr, userId);
    this.sessions.set(next.access_token, next);
    const hash = new URLSearchParams({
      access_token: next.access_token, refresh_token: next.refresh_token,
      token_type: 'bearer', expires_in: '3600', expires_at: String(next.expires_at), type,
    });
    return { url: `/admin?flow=recovery#${hash}`, accessToken: next.access_token, refreshToken: next.refresh_token, sessionId: tokenId, user: next.user };
  }

  private issueLoginSession() {
    const next = session(this.authEmail);
    this.sessions.set(next.access_token, next);
    this.lastLoginSession = next;
    return next;
  }

  /** Only security tests may deliberately probe the deny-all network guard. */
  expectBlocked(url: string) { this.expectedBlocks.add(url); }

  async install(context: BrowserContext, baseURL: string) {
    const localOrigin = new URL(baseURL).origin;
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === new URL(SUPABASE_URL).origin) return this.handle(route, url);
      if (url.origin === localOrigin) return route.continue();
      // Local fallback fonts keep screenshots and layout independent of Google.
      if (['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)) return route.abort('blockedbyclient');
      if (!this.expectedBlocks.has(url.href)) this.unexpected.push(`${route.request().method()} ${url.href}`);
      await route.abort('blockedbyclient');
    });
    await context.routeWebSocket('**/*', ws => {
      const url = new URL(ws.url());
      // E2E runs use a frozen application; never attach a live Vite HMR socket.
      if (url.hostname === '127.0.0.1' && url.port === new URL(baseURL).port) ws.close();
      else { this.unexpected.push(`WebSocket ${url.href}`); ws.close(); }
    });
    // Every page, including reloads and popups, starts without real stored tokens.
    await context.addInitScript(() => {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('sb-') && !key.startsWith('sb-portfolio-test-')) localStorage.removeItem(key);
      }
    });
  }

  private async handle(route: Route, url: URL) {
    const req = route.request();
    const method = req.method();
    let body: unknown = null;
    if (req.postData() && req.headers()['content-type']?.includes('application/json')) body = req.postDataJSON();
    const authorization = req.headers().authorization ?? null;
    this.calls.push({ method, path: url.pathname, query: url.search, body, authorization });
    const json = (data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data), headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS' } });
    if (method === 'OPTIONS') return json({});

    const endpoint = url.pathname.match(/^\/auth\/v1\/(recover|user)$/)?.[1] as AuthEndpoint | undefined;
    if (endpoint) {
      const failure = this.authFailures.findIndex(entry => entry.endpoint === endpoint && entry.method === method);
      if (failure >= 0) {
        const [entry] = this.authFailures.splice(failure, 1);
        return json({ code: entry.code, error_code: entry.code, msg: entry.message, message: entry.message }, entry.status);
      }
    }

    if (url.pathname === '/auth/v1/token' && method === 'POST') {
      const grant = url.searchParams.get('grant_type');
      if (grant === 'refresh_token') {
        const previous = [...this.sessions.values()].find(entry => entry.refresh_token === (body as Row)?.refresh_token);
        if (!previous || previous.expires_at <= Date.now() / 1000) return json({ code: 'refresh_token_not_found', message: 'Invalid refresh token' }, 400);
        const claims = JSON.parse(Buffer.from(previous.access_token.split('.')[1], 'base64url').toString()) as { session_id: string; amr: { method: MockAuthMethod }[] };
        const tokenId = previous.refresh_token === 'e2e-refresh-token' ? 'e2e-normal' : `e2e-refreshed-${++this.sequence}`;
        const next = session(previous.user.email, tokenId, 86_400, claims.amr[0].method, previous.user.id, claims.session_id);
        this.sessions.set(next.access_token, next);
        return json(next);
      }
      const credentials = body as Row;
      if (grant !== 'password' || this.rejectLogin || credentials?.email !== MOCK_EMAIL || credentials?.password !== MOCK_PASSWORD) {
        return json({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials', message: 'Invalid login credentials' }, 400);
      }
      return json(this.issueLoginSession());
    }
    // Identical response for registered and unknown addresses: no email is sent.
    if (url.pathname === '/auth/v1/recover' && method === 'POST') return json({});
    if (url.pathname === '/auth/v1/user' && ['GET', 'PUT'].includes(method)) {
      const token = authorization?.replace(/^Bearer\s+/i, '');
      // Preserve the existing network spec's headerless GET after mock login.
      // Explicit bearer tokens always need a matching, unexpired fake session.
      const current = token ? this.sessions.get(token) : method === 'GET' ? this.lastLoginSession : null;
      if (!current || current.expires_at <= Date.now() / 1000) {
        return json({ code: 'bad_jwt', error_code: 'bad_jwt', message: 'Link inválido ou expirado.' }, 401);
      }
      if (method === 'PUT') {
        const password = (body as Row)?.password;
        if (typeof password !== 'string' || password.length < 12) return json({ code: 'weak_password', message: 'A senha deve ter pelo menos 12 caracteres.' }, 422);
        this.passwordUpdates.push({ userId: current.user.id, password, accessToken: current.access_token });
      }
      return json(current.user);
    }
    if (url.pathname === '/auth/v1/logout' && method === 'POST') {
      const token = authorization?.replace(/^Bearer\s+/i, '');
      if (token) this.sessions.delete(token);
      this.lastLoginSession = null;
      return json({});
    }

    const storageMatch = url.pathname.match(/^\/storage\/v1\/object\/(public\/)?profile-assets\/(.+)$/);
    if (storageMatch) {
      const key = decodeURIComponent(storageMatch[2]);
      if (method === 'POST' && !storageMatch[1]) {
        const bytes = req.postDataBuffer();
        if (!bytes) return json({ message: 'Upload sem arquivo.' }, 400);
        const contentType = req.headers()['content-type'] ?? 'application/octet-stream';
        if (contentType.includes('multipart/form-data')) {
          // Supabase wraps browser File uploads in FormData. Serving the raw
          // multipart envelope as an SVG would hide a working image behind the
          // application's ImageOff fallback.
          // Supabase uses name="" for the file. Bun's multipart parser drops
          // that legal empty-name field. Rename only this header before parsing;
          // latin1 round-trips every binary byte, including PNG/JPEG uploads.
          const normalized = Buffer.from(bytes.toString('latin1').replace(
            /(Content-Disposition:\s*form-data;\s*name=)""(?=;[^\r\n]*filename=)/gi,
            '$1"e2e-file"',
          ), 'latin1');
          const multipart = await new Response(new Uint8Array(normalized), { headers: { 'content-type': contentType } }).formData();
          const file = [...multipart.values()].find(value => typeof value !== 'string');
          if (!file || typeof file === 'string') return json({ message: 'Upload multipart sem arquivo.' }, 400);
          this.storage.set(key, Buffer.from(await file.arrayBuffer()));
          this.storageContentTypes.set(key, file.type || 'application/octet-stream');
        } else {
          this.storage.set(key, bytes);
          this.storageContentTypes.set(key, contentType);
        }
        return json({ Id: `asset-${++this.sequence}`, Key: `profile-assets/${key}` });
      }
      if (method === 'GET' && storageMatch[1] && this.storage.has(key)) {
        return route.fulfill({ contentType: this.storageContentTypes.get(key) || 'image/svg+xml', body: this.storage.get(key)! });
      }
      if (method === 'DELETE') { this.storage.delete(key); this.storageContentTypes.delete(key); return json({}); }
    }

    if (url.pathname === '/rest/v1/rpc/get_experience_milestones' && method === 'POST') {
      const today = utcToday();
      const valid = this.tables.experiences.filter(row => experienceInterval(row as ExperiencePeriod, today) !== null);
      if (valid.some(row => row.is_published === true)) return json([]);
      const distinct = new Map<string, { start_year: number; end_year: number; is_current: boolean; summary: string }>();
      for (const row of valid.filter(row => row.is_published === false)) {
        const milestone = {
          start_year: Number((row.start_date as string).slice(0, 4)),
          end_year: Number(((row.end_date ?? today) as string).slice(0, 4)),
          is_current: row.end_date === null,
          summary: Array.from(typeof row.description === 'string' ? row.description.trim() : '').slice(0, 220).join(''),
        };
        distinct.set(JSON.stringify(milestone), milestone);
      }
      return json([...distinct.values()].sort((a, b) => a.start_year - b.start_year || a.end_year - b.end_year || Number(a.is_current) - Number(b.is_current) || a.summary.localeCompare(b.summary)));
    }
    if (url.pathname === '/rest/v1/rpc/get_experience_total_days' && method === 'POST') {
      // Mimics the scalar aggregate, never a public query of hidden rows.
      return json(experienceDuration(this.tables.experiences.map(row => ({ ...row, is_published: true })) as ExperiencePeriod[]).totalDays);
    }
    const table = url.pathname.match(/^\/rest\/v1\/([^/]+)$/)?.[1] as Table | undefined;
    if (table && Object.hasOwn(this.tables, table)) {
      const failure = this.failures.findIndex(f => f.table === table && f.method === method);
      if (failure >= 0) {
        const [entry] = this.failures.splice(failure, 1);
        return json({ code: 'E2E_FAILURE', message: entry.message, details: null, hint: null }, 500);
      }
      // Match PostgREST filters, ordering and projection so missing public
      // icon_name/icon_url/logo_url columns really cause a regression failure.
      const matches = (row: Row) => [...url.searchParams].every(([key, value]) => {
        if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(key)) return true;
        if (value.startsWith('eq.')) {
          const stored = row[key];
          if (Array.isArray(stored)) {
            const expected = parsePgArray(value.slice(3));
            return expected !== null && JSON.stringify(stored) === JSON.stringify(expected);
          }
          return (stored !== null && typeof stored === 'object' ? JSON.stringify(stored) : String(stored)) === value.slice(3);
        }
        if (value.startsWith('neq.')) return String(row[key]) !== value.slice(4);
        throw new Error(`Filtro não implementado no mock: ${key}=${value}`);
      });
      let rows: Row[];
      if (method === 'GET') rows = this.tables[table].filter(matches);
      else if (method === 'POST') {
        const payloads = (Array.isArray(body) ? body : [body]) as Row[];
        rows = payloads.map(payload => {
          const existing = req.headers().prefer?.includes('resolution=merge-duplicates')
            ? this.tables[table].find(row => row.id === payload.id) : undefined;
          if (existing) { Object.assign(existing, payload); return existing; }
          const row = { ...(table === 'clients' ? { allow_click: false } : {}),
            ...(table === 'education' ? { kind: 'education', description: '', year: null, logo_url: '', certificate_url: '', is_published: true } : {}),
            id: `e2e-${++this.sequence}`, created_at: new Date().toISOString(), ...payload };
          this.tables[table].push(row);
          return row;
        });
      } else if (method === 'PATCH') {
        rows = this.tables[table].filter(matches);
        rows.forEach(row => Object.assign(row, body));
      } else if (method === 'DELETE') {
        rows = this.tables[table].filter(matches);
        this.tables[table] = this.tables[table].filter(row => !rows.includes(row));
      } else return this.deny(route);
      const order = url.searchParams.get('order');
      if (order) rows = [...rows].sort((a, b) => {
        for (const entry of order.split(',')) {
          const [key, direction] = entry.split('.');
          const left = a[key]; const right = b[key];
          const comparison = typeof left === 'number' && typeof right === 'number'
            ? left - right : String(left ?? '').localeCompare(String(right ?? ''));
          if (comparison) return direction === 'desc' ? -comparison : comparison;
        }
        return 0;
      });
      const selected = url.searchParams.get('select');
      if (selected && selected !== '*') rows = rows.map(row => Object.fromEntries(selected.split(',').map(key => key.trim()).filter(key => key in row).map(key => [key, row[key]])));
      if (req.headers().accept?.includes('application/vnd.pgrst.object+json')) {
        if (rows.length !== 1) return json({ code: 'PGRST116', message: 'Expected exactly one row', details: `The result contains ${rows.length} rows` }, 406);
        return json(rows[0]);
      }
      return json(rows);
    }
    return this.deny(route);
  }

  private async deny(route: Route) {
    this.unexpected.push(`${route.request().method()} ${route.request().url()}`);
    await route.abort('blockedbyclient');
  }
}

export async function login(page: Page) {
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Bem-vindo de volta.' })).toBeVisible();
  await page.getByLabel('E-mail', { exact: true }).fill(MOCK_EMAIL);
  await page.getByLabel('Senha', { exact: true }).fill(MOCK_PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Administração' })).toBeVisible();
  // Waiting for the actual rows also exposes auth/loadData lock races.
  await expect(page.getByRole('button', { name: 'Editar Projeto E2E', exact: true })).toBeVisible();
}

export async function publicReady(page: Page) {
  await page.goto('/');
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
}

export const test = base.extend<{ mock: SupabaseMock }>({
  mock: [async ({ context, baseURL }, use) => {
    const mock = new SupabaseMock();
    await mock.install(context, baseURL!);
    await use(mock);
    expect(mock.unexpected, 'Toda rede externa e endpoint Supabase desconhecido deve ser bloqueado e investigado').toEqual([]);
  }, { auto: true }],
});
export { expect };
