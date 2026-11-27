import type { Page } from '@playwright/test';
import {
  test, expect, login, MOCK_EMAIL,
  type RecoveryLink, type SupabaseMock, type MockAuthMethod,
} from './fixtures/supabase';

const CONFIRMATION = 'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.';
const NEW_PASSWORD = 'Abcdef12345!'; // Exactly 12 characters; entirely fictitious.
const navigation = (page: Page) => page.getByRole('navigation', { name: 'Administração' });
const newPassword = (page: Page) => page.getByLabel('Nova senha', { exact: true });
const confirmation = (page: Page) => page.getByLabel('Confirmar nova senha', { exact: true });
const save = (page: Page) => page.getByRole('button', { name: 'Salvar nova senha', exact: true });
const requests = (mock: SupabaseMock) => mock.calls.filter(call => call.path === '/auth/v1/recover' && call.method === 'POST');
const updates = (mock: SupabaseMock) => mock.calls.filter(call => call.path === '/auth/v1/user' && call.method === 'PUT');

type RecoveryWindow = typeof window & {
  __authRecoveryProbe: { dashboardSeen: boolean; events: { event: string; userId: string | null }[] };
};

async function openRequest(page: Page) {
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Esqueci minha senha', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Recuperar acesso', exact: true })).toBeVisible();
}

async function freezeClock(page: Page) {
  const now = new Date();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
}

async function openVerified(page: Page, mock: SupabaseMock, amr: MockAuthMethod = 'otp') {
  const link = mock.createRecoveryLink({ amr });
  await page.goto(link.url);
  await expect(page.getByRole('heading', { name: 'Definir nova senha', exact: true })).toBeVisible();
  await expect(navigation(page)).toHaveCount(0);
  return link;
}

async function fillPasswords(page: Page, password = NEW_PASSWORD, repeated = password) {
  await newPassword(page).fill(password);
  await confirmation(page).fill(repeated);
}

function anotherAccount(mock: SupabaseMock) {
  const account = mock.createRecoveryLink({
    userId: '00000000-0000-4000-8000-000000000002',
    email: 'outra-conta@example.test', amr: 'password',
  });
  mock.tables.admin_users.push({ user_id: account.user.id });
  return account;
}

async function switchSdkSession(page: Page, account: RecoveryLink) {
  const result = await page.evaluate(async tokens => {
    const modulePath = '/src/lib/supabase.ts';
    const { supabase } = await import(modulePath);
    // Exercise a real SDK SIGNED_IN for a validated fake session.
    const { data, error } = await supabase.auth.setSession(tokens);
    return { userId: data.session?.user.id, error: error?.message ?? null };
  }, { access_token: account.accessToken, refresh_token: account.refreshToken });
  expect(result).toEqual({ userId: account.user.id, error: null });
}

async function expectSdkAccount(page: Page, account: RecoveryLink) {
  const userId = await page.evaluate(async () => {
    const modulePath = '/src/lib/supabase.ts';
    const { supabase } = await import(modulePath);
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id;
  });
  expect(userId).toBe(account.user.id);
}

async function refreshSdkSession(page: Page) {
  return page.evaluate(async () => {
    const modulePath = '/src/lib/supabase.ts';
    const { supabase } = await import(modulePath);
    const { data, error } = await supabase.auth.refreshSession();
    const token = data.session?.access_token;
    const claims = token ? JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) : null;
    return { error: error?.message ?? null, token, expiresAt: data.session?.expires_at, sessionId: claims?.session_id, methods: claims?.amr.map((entry: { method: string }) => entry.method) };
  });
}

async function expectNoUpdateForm(page: Page, mock: SupabaseMock) {
  await expect(page.getByRole('heading', { name: 'Definir nova senha', exact: true })).toHaveCount(0);
  await expect(newPassword(page)).toHaveCount(0);
  await expect(confirmation(page)).toHaveCount(0);
  expect(updates(mock)).toEqual([]);
  expect(mock.passwordUpdates).toEqual([]);
}

function expectRequest(mock: SupabaseMock, email: string, baseURL: string, count = 1) {
  expect(requests(mock)).toHaveLength(count);
  const request = requests(mock).at(-1)!;
  expect(request.body).toMatchObject({ email });
  expect(new URLSearchParams(request.query).get('redirect_to')).toBe(`${new URL(baseURL).origin}/admin?flow=recovery`);
}

// Observe transient dashboard renders as well as the final DOM. This does not
// change app state, SDK events, stored sessions, or any network response.
async function installRecoveryProbe(page: Page) {
  await page.addInitScript(() => {
    const probe = { dashboardSeen: false, events: [] as { event: string; userId: string | null }[] };
    (window as RecoveryWindow).__authRecoveryProbe = probe;
    new MutationObserver(() => {
      if (document.querySelector('nav[aria-label="Administração"]')) probe.dashboardSeen = true;
    }).observe(document, { childList: true, subtree: true });
  });
}

async function listenToRealSdk(page: Page) {
  await page.evaluate(async () => {
    // Reuse the application's Vite module and its existing Supabase instance.
    // Only subscribe: never manufacture PASSWORD_RECOVERY or call setSession.
    const modulePath = '/src/lib/supabase.ts';
    const { supabase } = await import(modulePath);
    supabase.auth.onAuthStateChange((event: string, session: { user: { id: string } } | null) => {
      (window as RecoveryWindow).__authRecoveryProbe.events.push({ event, userId: session?.user.id ?? null });
    });
  });
}

async function holdUserValidation(page: Page, link: RecoveryLink) {
  let release!: () => void;
  let reached!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const pending = new Promise<void>(resolve => { reached = resolve; });
  await page.route(/\/auth\/v1\/user(?:\?.*)?$/, async route => {
    if (route.request().method() === 'GET' && route.request().headers().authorization === `Bearer ${link.accessToken}`) {
      reached();
      await gate;
    }
    await route.fallback();
  });
  return { release, pending };
}

for (const email of [MOCK_EMAIL, 'nao-cadastrado@example.test']) {
  test(`solicitação sem login: resposta genérica persistente e cooldown de 60s para ${email}`, async ({ page, mock, baseURL }) => {
    await openRequest(page);
    await freezeClock(page);
    await page.getByLabel('E-mail', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Enviar link por e-mail', exact: true }).click();

    const message = page.locator('p.auth-email-confirmation');
    await expect(message).toHaveText(CONFIRMATION);
    await expect(page.getByRole('status')).toHaveCount(0);
    const resend = page.getByRole('button', { name: /^Reenviar/ });
    await expect(resend).toHaveText('Reenviar em 60s');
    await expect(resend).toBeDisabled();
    expectRequest(mock, email, baseURL!);
    expect(mock.calls.filter(call => call.path === '/auth/v1/token')).toEqual([]);
    await expectNoUpdateForm(page, mock);
    await expect(navigation(page)).toHaveCount(0);

    // Success survives the toast lifetime. The cooldown also guards Enter,
    // which can otherwise submit the form despite a disabled submit button.
    // Flush React after each timer: advancing a whole minute in one clock call
    // batches effects and does not model 60 separate countdown renders.
    for (let remaining = 59; remaining >= 1; remaining--) {
      await page.clock.runFor(1000);
      await expect(resend).toHaveText(`Reenviar em ${remaining}s`);
      if (remaining === 55) await expect(message).toHaveText(CONFIRMATION);
    }
    await page.getByLabel('E-mail', { exact: true }).press('Enter');
    expect(requests(mock)).toHaveLength(1);
    await page.clock.runFor(999);
    await expect(resend).toBeDisabled();
    expect(requests(mock)).toHaveLength(1);
    await page.clock.runFor(1);
    await expect(resend).toBeEnabled();
    await resend.click();
    await expect(resend).toHaveText('Reenviar em 60s');
    expectRequest(mock, email, baseURL!, 2);
    await expect(message).toHaveText(CONFIRMATION);
  });
}

test('solicitação exige e-mail válido sem tentar autenticar', async ({ page, mock }) => {
  await openRequest(page);
  const email = page.getByLabel('E-mail', { exact: true });
  const submit = page.getByRole('button', { name: 'Enviar link por e-mail', exact: true });
  await expect(email).toHaveAttribute('type', 'email');
  await expect(email).toHaveAttribute('required', '');
  await submit.click();
  expect(await email.evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true);
  await email.fill('email-invalido');
  await submit.click();
  expect(await email.evaluate((input: HTMLInputElement) => input.validity.typeMismatch)).toBe(true);
  expect(requests(mock)).toEqual([]);
  await expectNoUpdateForm(page, mock);
});

test('falha de envio exibe toast temporário, preserva e-mail e permite repetir', async ({ page, mock, baseURL }) => {
  await openRequest(page);
  await freezeClock(page);
  const email = page.getByLabel('E-mail', { exact: true });
  await email.fill(MOCK_EMAIL);
  mock.failNextAuth('recover', 'POST', 'Envio indisponível no teste.');
  const submit = page.getByRole('button', { name: 'Enviar link por e-mail', exact: true });
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível enviar o link agora.');
  await expect(page.getByRole('alert')).not.toContainText('Envio indisponível no teste.');
  await expect(email).toHaveValue(MOCK_EMAIL);
  await expect(page.locator('p.auth-email-confirmation')).toHaveCount(0);
  await expect(submit).toBeEnabled();
  expectRequest(mock, MOCK_EMAIL, baseURL!);
  await page.clock.runFor(4500);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Recuperar acesso', exact: true })).toBeVisible();
  await submit.click();
  await expect(page.locator('p.auth-email-confirmation')).toHaveText(CONFIRMATION);
  expectRequest(mock, MOCK_EMAIL, baseURL!, 2);
  await expectNoUpdateForm(page, mock);
});

test('AMR recovery compatível: SDK valida sessão, emite PASSWORD_RECOVERY e só então permite salvar', async ({ page, mock }) => {
  await installRecoveryProbe(page);
  const link = mock.createRecoveryLink({ amr: 'recovery' });
  const validation = await holdUserValidation(page, link);
  try {
    await page.goto(link.url);
    await validation.pending;
    await listenToRealSdk(page);
    await expect(page.getByRole('heading', { name: 'Validando link…', exact: true })).toBeVisible();
    await expectNoUpdateForm(page, mock);
    await expect(navigation(page)).toHaveCount(0);
    expect(await page.evaluate(() => (window as RecoveryWindow).__authRecoveryProbe.dashboardSeen)).toBe(false);
  } finally {
    validation.release();
  }

  await expect(page.getByRole('heading', { name: 'Definir nova senha', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as RecoveryWindow).__authRecoveryProbe.events)).toContainEqual({ event: 'PASSWORD_RECOVERY', userId: link.user.id });
  const sdkSession = await page.evaluate(async () => {
    const modulePath = '/src/lib/supabase.ts';
    const { supabase } = await import(modulePath);
    const { data, error } = await supabase.auth.getSession();
    return { error, accessToken: data.session?.access_token, user: data.session?.user };
  });
  expect(sdkSession).toMatchObject({ error: null, accessToken: link.accessToken, user: { id: link.user.id, email: link.user.email } });
  expect(mock.calls.find(call => call.path === '/auth/v1/user' && call.method === 'GET')?.authorization).toBe(`Bearer ${link.accessToken}`);
  expect(mock.calls.filter(call => call.path === '/auth/v1/token')).toEqual([]);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(navigation(page)).toHaveCount(0);
  expect(updates(mock)).toEqual([]);

  await fillPasswords(page);
  await save(page).click();
  await expect(page.getByRole('heading', { name: 'Senha alterada', exact: true })).toBeVisible();
  expect(updates(mock)).toHaveLength(1);
  expect(updates(mock)[0]).toMatchObject({ authorization: `Bearer ${link.accessToken}`, body: { password: NEW_PASSWORD } });
  expect(updates(mock)[0].body).not.toHaveProperty('email');
  expect(mock.passwordUpdates).toEqual([{ userId: link.user.id, password: NEW_PASSWORD, accessToken: link.accessToken }]);
  expect(mock.calls.findIndex(call => call.method === 'GET' && call.path === '/auth/v1/user')).toBeLessThan(mock.calls.findIndex(call => call.method === 'PUT' && call.path === '/auth/v1/user'));
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await expect(navigation(page)).toHaveCount(0);
  expect(await page.evaluate(() => (window as RecoveryWindow).__authRecoveryProbe.dashboardSeen)).toBe(false);
  await page.getByRole('button', { name: 'Ir para o painel', exact: true }).click();
  await expect(navigation(page)).toBeVisible();
  await page.reload();
  await expect(navigation(page)).toBeVisible();
  await expect(newPassword(page)).toHaveCount(0);
  expect(updates(mock)).toHaveLength(1);
});

test('nova senha: required, autocomplete, mínimo nativo de 12 e igualdade antes do PUT', async ({ page, mock }) => {
  await openVerified(page, mock);
  for (const input of [newPassword(page), confirmation(page)]) {
    await expect(input).toHaveAttribute('type', 'password');
    await expect(input).toHaveAttribute('required', '');
    await expect(input).toHaveAttribute('minlength', '12');
    await expect(input).toHaveAttribute('autocomplete', 'new-password');
  }
  await save(page).click();
  expect(await newPassword(page).evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true);
  expect(updates(mock)).toEqual([]);
  // User keystrokes trigger native minlength validation in Chromium.
  await newPassword(page).pressSequentially('Abcdef1234!');
  await confirmation(page).pressSequentially('Abcdef1234!');
  await save(page).click();
  expect(await newPassword(page).evaluate((input: HTMLInputElement) => input.validity.tooShort)).toBe(true);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(updates(mock)).toEqual([]);

  await fillPasswords(page, NEW_PASSWORD, 'Abcdef12346!');
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText(/senhas.*(coincidem|iguais)/i);
  await expect(newPassword(page)).toHaveValue(NEW_PASSWORD);
  await expect(confirmation(page)).toHaveValue('Abcdef12346!');
  expect(updates(mock)).toEqual([]);
  await confirmation(page).fill(NEW_PASSWORD);
  await save(page).click();
  await expect(page.getByRole('heading', { name: 'Senha alterada', exact: true })).toBeVisible();
  expect(updates(mock)).toHaveLength(1);
});

for (const invalid of ['erro otp_expired no hash', 'sessão expirada rejeitada pelo GET user', 'token desconhecido rejeitado pelo GET user']) {
  test(`link inválido: ${invalid}, sem update e com opção de reenviar`, async ({ page, mock, baseURL }) => {
    let url: string;
    if (invalid === 'erro otp_expired no hash') {
      const error = new URLSearchParams({ error: 'access_denied', error_code: 'otp_expired', error_description: 'Email link is invalid or has expired' });
      url = `/admin?flow=recovery#${error}`;
    } else {
      const link = mock.createRecoveryLink({ expired: invalid.includes('expirada') });
      url = invalid.includes('desconhecido') ? link.url.replace(link.accessToken, 'e2e-unknown-token') : link.url;
    }
    await page.goto(url);
    await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
    await expectNoUpdateForm(page, mock);
    await expect(navigation(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/admin$/);
    if (invalid.includes('GET user')) expect(mock.calls.filter(call => call.path === '/auth/v1/user' && call.method === 'GET')).toHaveLength(1);
    await page.getByRole('button', { name: 'Solicitar novo link', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Recuperar acesso', exact: true })).toBeVisible();
    await page.getByLabel('E-mail', { exact: true }).fill(MOCK_EMAIL);
    await page.getByRole('button', { name: 'Enviar link por e-mail', exact: true }).click();
    await expect(page.locator('p.auth-email-confirmation')).toHaveText(CONFIRMATION);
    expectRequest(mock, MOCK_EMAIL, baseURL!);
    await expectNoUpdateForm(page, mock);
  });
}

for (const url of ['/admin?flow=recovery', '/admin?flow=recovery#type=recovery']) {
  test(`URL direta sem tokens não concede recovery: ${url}`, async ({ page, mock }) => {
    await page.goto(url);
    await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
    await expectNoUpdateForm(page, mock);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Bem-vindo de volta.', exact: true })).toBeVisible();
    await expectNoUpdateForm(page, mock);
  });
}

test('query forjada com sessão normal anterior não abre formulário de senha', async ({ page, mock }) => {
  await login(page);
  await expectNoUpdateForm(page, mock);
  await page.goto('/admin?flow=recovery');
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expectNoUpdateForm(page, mock);
  await page.reload();
  await expect(navigation(page)).toBeVisible();
  await expectNoUpdateForm(page, mock);
});

test('callback SIGNED_IN com tokens válidos e query recovery não equivale a PASSWORD_RECOVERY', async ({ page, mock }) => {
  const link = mock.createRecoveryLink({ type: 'signup' });
  await page.goto(link.url);
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  expect(mock.calls.some(call => call.path === '/auth/v1/user' && call.method === 'GET' && call.authorization === `Bearer ${link.accessToken}`)).toBe(true);
  await expectNoUpdateForm(page, mock);
});

test('recarregar recovery mantém intenção, revalida via GET user e retorna ao formulário antes do painel', async ({ page, mock }) => {
  await installRecoveryProbe(page);
  const link = await openVerified(page, mock);
  await fillPasswords(page);
  const intentStorage = await page.evaluate(() => JSON.stringify(Object.entries(sessionStorage)));
  expect(intentStorage).not.toContain(link.accessToken);
  expect(intentStorage).not.toContain(link.refreshToken);
  const validationsBeforeReload = mock.calls.filter(call => call.path === '/auth/v1/user' && call.method === 'GET').length;
  const validation = await holdUserValidation(page, link);
  try {
    await page.reload();
    await validation.pending;
    await expect(page.getByRole('heading', { name: 'Validando link…', exact: true })).toBeVisible();
    await expectNoUpdateForm(page, mock);
    await expect(navigation(page)).toHaveCount(0);
  } finally {
    validation.release();
  }
  await expect(page.getByRole('heading', { name: 'Definir nova senha', exact: true })).toBeVisible();
  await expect(newPassword(page)).toHaveValue('');
  await expect(confirmation(page)).toHaveValue('');
  await expect(navigation(page)).toHaveCount(0);
  expect(await page.evaluate(() => (window as RecoveryWindow).__authRecoveryProbe.dashboardSeen)).toBe(false);
  expect(mock.calls.filter(call => call.path === '/auth/v1/user' && call.method === 'GET').length).toBeGreaterThan(validationsBeforeReload);
  expect(updates(mock)).toEqual([]);
  await fillPasswords(page);
  await save(page).click();
  await expect(page.getByRole('heading', { name: 'Senha alterada', exact: true })).toBeVisible();
  expect(updates(mock)).toHaveLength(1);
});

test('falha no PUT preserva formulário e senhas, repetir confirma sucesso', async ({ page, mock }) => {
  const link = await openVerified(page, mock);
  await fillPasswords(page);
  mock.failNextAuth('user', 'PUT', 'Não foi possível salvar a senha no teste.');
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar a senha.');
  await expect(page.getByRole('alert')).not.toContainText('Não foi possível salvar a senha no teste.');
  await expect(page.getByRole('heading', { name: 'Definir nova senha', exact: true })).toBeVisible();
  await expect(newPassword(page)).toHaveValue(NEW_PASSWORD);
  await expect(confirmation(page)).toHaveValue(NEW_PASSWORD);
  await expect(save(page)).toBeEnabled();
  await expect(page.getByRole('heading', { name: 'Senha alterada', exact: true })).toHaveCount(0);
  await expect(navigation(page)).toHaveCount(0);
  expect(updates(mock)).toHaveLength(1);
  expect(mock.passwordUpdates).toEqual([]);
  await save(page).click();
  await expect(page.getByRole('heading', { name: 'Senha alterada', exact: true })).toBeVisible();
  expect(updates(mock)).toHaveLength(2);
  expect(updates(mock).every(call => call.authorization === `Bearer ${link.accessToken}`)).toBe(true);
  expect(mock.passwordUpdates).toHaveLength(1);
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});

test('Alterar senha na sidebar solicita e-mail da sessão auth, sem update direto', async ({ page, mock, baseURL }) => {
  mock.authEmail = 'conta-autenticada@example.test';
  mock.tables.developer_profile[0].contact_email = 'contato-desenvolvedor@example.test';
  mock.tables.company_profile[0].contact_email = 'contato-empresa@example.test';
  await login(page);
  await page.locator('aside').getByRole('button', { name: 'Alterar senha', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Recuperar acesso', exact: true })).toBeVisible();
  const email = page.getByLabel('E-mail', { exact: true });
  await expect(email).toHaveValue(mock.authEmail);
  // The user can see the destination but cannot substitute a contact address.
  expect(await email.evaluate((input: HTMLInputElement) => input.readOnly || input.disabled)).toBe(true);
  await expectNoUpdateForm(page, mock);
  expect(requests(mock)).toEqual([]);
  await page.getByRole('button', { name: 'Enviar link por e-mail', exact: true }).click();
  await expect(page.locator('p.auth-email-confirmation')).toHaveText(CONFIRMATION);
  expectRequest(mock, mock.authEmail, baseURL!);
  await expectNoUpdateForm(page, mock);
  expect(requests(mock)[0].body).not.toMatchObject({ email: mock.tables.developer_profile[0].contact_email });
  expect(requests(mock)[0].body).not.toMatchObject({ email: mock.tables.company_profile[0].contact_email });
});

test('hash type=recovery com AMR password não promove uma sessão normal', async ({ page, mock }) => {
  const link = mock.createRecoveryLink({ amr: 'password' });
  await page.goto(link.url);
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  expect(mock.calls.some(call => call.path === '/auth/v1/user' && call.method === 'GET' && call.authorization === `Bearer ${link.accessToken}`)).toBe(true);
  await expectNoUpdateForm(page, mock);
});

test('erro explícito na URL invalida o fluxo mesmo com sessão recovery anterior', async ({ page, mock }) => {
  await openVerified(page, mock);
  const error = new URLSearchParams({ error: 'access_denied', error_code: 'otp_expired', error_description: 'Email link is invalid or has expired' });
  await page.goto(`/admin?flow=recovery#${error}`);
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expectNoUpdateForm(page, mock);
  await expect(navigation(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Solicitar novo link', exact: true })).toBeVisible();
});

test('grant forjado com SID diferente não autoriza sessão com AMR password', async ({ page, mock }) => {
  await login(page);
  // Deliberately forge only the non-secret UX marker, never a session/token.
  await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem('sb-portfolio-test-auth-token')!);
    sessionStorage.setItem('portfolio:password-recovery-pending', JSON.stringify({
      userId: stored.user.id, sessionId: 'forged-different-session-id', createdAt: Date.now(),
    }));
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expectNoUpdateForm(page, mock);
});

test('refresh com intenção recovery exige sucesso na revalidação GET user', async ({ page, mock }) => {
  await openVerified(page, mock);
  mock.failNextAuth('user', 'GET', 'Sessão revogada no teste.', 401, 'bad_jwt');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expectNoUpdateForm(page, mock);
  await expect(navigation(page)).toHaveCount(0);
});

test('sessão expirada no PUT encerra o formulário e oferece novo link', async ({ page, mock }) => {
  await openVerified(page, mock);
  await fillPasswords(page);
  mock.failNextAuth('user', 'PUT', 'Token expired', 401, 'bad_jwt');
  await save(page).click();
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText(/expirou/i);
  await expect(newPassword(page)).toHaveCount(0);
  await expect(confirmation(page)).toHaveCount(0);
  expect(updates(mock)).toHaveLength(1);
  expect(mock.passwordUpdates).toEqual([]);
  await expect(page.getByRole('button', { name: 'Solicitar novo link', exact: true })).toBeVisible();
});

test('rate limit de envio informa espera sem revelar se o e-mail existe', async ({ page, mock }) => {
  await openRequest(page);
  await page.getByLabel('E-mail', { exact: true }).fill('nao-cadastrado@example.test');
  mock.failNextAuth('recover', 'POST', 'Internal account lookup: not found', 429, 'over_email_send_rate_limit');
  await page.getByRole('button', { name: 'Enviar link por e-mail', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Muitas solicitações. Aguarde antes de pedir outro e-mail.');
  await expect(page.getByRole('alert')).not.toContainText('not found');
  await expect(page.locator('p.auth-email-confirmation')).toHaveCount(0);
  await expectNoUpdateForm(page, mock);
});

test('após sucesso a query recovery não reabre formulário; é necessário novo callback', async ({ page, mock }) => {
  const original = await openVerified(page, mock);
  await fillPasswords(page);
  await save(page).click();
  await expect(page.getByRole('heading', { name: 'Senha alterada', exact: true })).toBeVisible();
  expect(updates(mock)).toHaveLength(1);
  await page.goto('/admin?flow=recovery');
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expect(newPassword(page)).toHaveCount(0);
  await expect(confirmation(page)).toHaveCount(0);
  expect(updates(mock)).toHaveLength(1);
  const fresh = mock.createRecoveryLink();
  expect(fresh.accessToken).not.toBe(original.accessToken);
  await page.goto(fresh.url);
  await expect(page.getByRole('heading', { name: 'Definir nova senha', exact: true })).toBeVisible();
  await expect(newPassword(page)).toHaveValue('');
  await expect(confirmation(page)).toHaveValue('');
  expect(updates(mock)).toHaveLength(1);
});

test('troca de conta durante GET user pendente descarta a validação antiga', async ({ page, mock }) => {
  const original = await openVerified(page, mock);
  const other = anotherAccount(mock);
  const validation = await holdUserValidation(page, original);
  try {
    await page.reload();
    await validation.pending;
    await switchSdkSession(page, other);
  } finally {
    validation.release();
  }
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expectNoUpdateForm(page, mock);
  await expectSdkAccount(page, other);
});

test('troca de conta entre grant e salvar nunca altera a senha da outra conta', async ({ page, mock }) => {
  await openVerified(page, mock);
  await fillPasswords(page);
  const other = anotherAccount(mock);
  await switchSdkSession(page, other);
  // A stale form may still be mounted for a render; even submitting it must
  // check the current SDK identity instead of relying only on React's state.
  if (await save(page).count()) await save(page).click();
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expectNoUpdateForm(page, mock);
  await expectSdkAccount(page, other);
});

test('OTP implicit: callback recovery real do SDK aceita AMR otp e permite salvar', async ({ page, mock }) => {
  // Supabase verifyGet issues models.OTP for implicit email recovery, while
  // retaining type=recovery in the callback. AMR recovery is not guaranteed.
  await installRecoveryProbe(page);
  const link = mock.createRecoveryLink({ amr: 'otp' });
  const validation = await holdUserValidation(page, link);
  try {
    await page.goto(link.url);
    await validation.pending;
    await listenToRealSdk(page);
  } finally {
    validation.release();
  }
  await expect.poll(() => page.evaluate(() => (window as RecoveryWindow).__authRecoveryProbe.events)).toContainEqual({ event: 'PASSWORD_RECOVERY', userId: link.user.id });
  await expect(page.getByRole('heading', { name: 'Definir nova senha', exact: true })).toBeVisible();
  await expect(navigation(page)).toHaveCount(0);
  await fillPasswords(page);
  await save(page).click();
  await expect(page.getByRole('heading', { name: 'Senha alterada', exact: true })).toBeVisible();
  expect(mock.passwordUpdates).toEqual([{ userId: link.user.id, password: NEW_PASSWORD, accessToken: link.accessToken }]);
  expect(await page.evaluate(() => (window as RecoveryWindow).__authRecoveryProbe.dashboardSeen)).toBe(false);
});

test('OTP sem callback recovery: sessão existente e SIGNED_IN signup com query não autorizam', async ({ page, mock }) => {
  const link = mock.createRecoveryLink({ type: 'signup' });
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Bem-vindo de volta.', exact: true })).toBeVisible();
  await switchSdkSession(page, link);
  await page.goto('/admin?flow=recovery');
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expectNoUpdateForm(page, mock);

  // verifyGet uses OTP for signup too; valid tokens and a forged query must
  // still produce SIGNED_IN, never PASSWORD_RECOVERY or a bound grant.
  await installRecoveryProbe(page);
  const signup = mock.createRecoveryLink({ type: 'signup' });
  const validation = await holdUserValidation(page, signup);
  try {
    await page.goto(signup.url);
    await validation.pending;
    await listenToRealSdk(page);
  } finally {
    validation.release();
  }
  await expect.poll(() => page.evaluate(() => (window as RecoveryWindow).__authRecoveryProbe.events)).toContainEqual({ event: 'SIGNED_IN', userId: signup.user.id });
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as RecoveryWindow).__authRecoveryProbe.events.some(entry => entry.event === 'PASSWORD_RECOVERY'))).toBe(false);
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio:password-recovery-pending'))).toBeNull();
  await expectNoUpdateForm(page, mock);
});

test('OTP refresh: troca JWT e preserva session_id, AMR e grant vinculado ao recarregar', async ({ page, mock }) => {
  const link = await openVerified(page, mock);
  const before = await page.evaluate(() => JSON.parse(sessionStorage.getItem('portfolio:password-recovery-pending')!));
  expect(before).toMatchObject({ userId: link.user.id, sessionId: link.sessionId });
  expect(typeof before.createdAt).toBe('number');
  const refreshed = await refreshSdkSession(page);
  expect(refreshed).toMatchObject({ error: null, sessionId: link.sessionId, methods: ['otp'] });
  expect(refreshed.token).not.toBe(link.accessToken);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Definir nova senha', exact: true })).toBeVisible();
  await expect(navigation(page)).toHaveCount(0);
  await fillPasswords(page);
  await save(page).click();
  await expect(page.getByRole('heading', { name: 'Senha alterada', exact: true })).toBeVisible();
  expect(mock.passwordUpdates).toEqual([{ userId: link.user.id, password: NEW_PASSWORD, accessToken: refreshed.token }]);
});

test('OTP grant forjado: mesmo usuário com session_id diferente é rejeitado', async ({ page, mock }) => {
  const link = await openVerified(page, mock);
  await page.evaluate(({ userId, sessionId }) => {
    sessionStorage.setItem('portfolio:password-recovery-pending', JSON.stringify({ userId, sessionId, createdAt: Date.now() }));
  }, { userId: link.user.id, sessionId: `different-${link.sessionId}` });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expectNoUpdateForm(page, mock);
  await expectSdkAccount(page, link);
});

test('OTP grant TTL: a passagem de uma hora invalida prova com usuário e SID corretos', async ({ page, mock }) => {
  const link = await openVerified(page, mock);
  const proof = await page.evaluate(() => JSON.parse(sessionStorage.getItem('portfolio:password-recovery-pending')!));
  expect(proof).toMatchObject({ userId: link.user.id, sessionId: link.sessionId });
  // Keep the actual Auth session valid for 24h, then advance only browser time.
  // An invalid screen must result from grant TTL, not an expired access token.
  const refreshed = await refreshSdkSession(page);
  expect(refreshed).toMatchObject({ error: null, sessionId: link.sessionId, methods: ['otp'] });
  const afterOneHour = proof.createdAt + 3_600_000;
  expect(refreshed.expiresAt).toBeGreaterThan(afterOneHour / 1000);
  await page.clock.setFixedTime(new Date(afterOneHour));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Link inválido ou expirado', exact: true })).toBeVisible();
  await expectNoUpdateForm(page, mock);
  await expectSdkAccount(page, link);
});

for (const width of [375, 1440]) {
  test(`recovery responsivo ${width}px: solicitação e nova senha sem rolagem horizontal`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await openRequest(page);
    await page.getByLabel('E-mail', { exact: true }).fill(MOCK_EMAIL);
    for (const screen of ['request', 'new-password']) {
      if (screen === 'new-password') await openVerified(page, mock);
      await page.evaluate(() => document.fonts.ready);
      const logo = page.locator('.login-card img');
      await expect(logo).toBeVisible();
      await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
      await logo.evaluate((image: HTMLImageElement) => image.decode());
      const geometry = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
        controls: [...document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('form input, form button')].map(control => {
          const box = control.getBoundingClientRect();
          return { left: box.left, right: box.right, width: box.width };
        }),
      }));
      expect(geometry.document).toBeLessThanOrEqual(geometry.viewport + 1);
      expect(geometry.body).toBeLessThanOrEqual(geometry.viewport + 1);
      for (const control of geometry.controls) {
        expect(control.width).toBeGreaterThan(0);
        expect(control.left).toBeGreaterThanOrEqual(0);
        expect(control.right).toBeLessThanOrEqual(geometry.viewport + 1);
      }
      const screenshot = testInfo.outputPath(`auth-recovery-${screen}-${width}.png`);
      await page.screenshot({ path: screenshot, fullPage: true, animations: 'disabled' });
      await testInfo.attach(`auth-recovery-${screen}-${width}`, { path: screenshot, contentType: 'image/png' });
    }
    expect(updates(mock)).toEqual([]);
  });
}
