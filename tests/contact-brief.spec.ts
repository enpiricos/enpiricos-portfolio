import type { Locator } from '@playwright/test';
import { test, expect, publicReady, SUPABASE_URL } from './fixtures/supabase';
import {
  buildContactBriefUrl, contactBriefAction, contactBriefLength, formatContactBrief,
  normalizeContactPhone, validateContactBrief, type ContactBriefDraft,
} from '../src/lib/contactBrief';

const validDraft: ContactBriefDraft = {
  challengeType: 'integration', name: 'João',
  challenge: 'Hoje copiamos pedidos à mão. Precisamos sincronizar o estoque entre sistemas.',
  urgency: 'Sem data definida',
};
const reviewCopy = 'Você revisa a mensagem no WhatsApp antes de enviar. Nada é enviado automaticamente.';

test.describe('helpers do briefing', () => {
  test('normaliza DDD brasileiro e preserva país explícito, sem acrescentar 55 duas vezes', () => {
    const cases = [
      ['6232101234', '556232101234'], ['(62) 3210-1234', '556232101234'],
      ['62988887777', '5562988887777'], [' (62) 98888-7777 ', '5562988887777'],
      ['55 (62) 3210-1234', '556232101234'], ['5562988887777', '5562988887777'],
      ['+55 (62) 98888-7777', '5562988887777'], ['+44 20 7946 0958', '442079460958'],
      ['+1 (415) 555-2671', '14155552671'], ['+49\u00a030\u202f1234.5678', '493012345678'],
      ['+12345678', '12345678'], ['+123456789012345', '123456789012345'],
    ];
    for (const [phone, digits] of cases) {
      expect(normalizeContactPhone(phone), phone).toBe(digits);
      expect(contactBriefAction(phone)).toBe(`https://wa.me/${digits}`);
    }
  });

  test('número ausente, URL, letras e formatos malformados falham sem inventar destino', () => {
    for (const phone of [null, undefined, false, 62988887777, {}, '', '   ', '---', '0000000000',
      '1234567', '+1234567', '+1234567890123456', '+012345678', '5500999999999',
      '442079460958', '005562988887777', '62--98888-7777', '(62 98888-7777',
      '62) 98888-7777', '((62))988887777', '62\n988887777', '++5562988887777',
      '62988887777 ramal 1', 'https://wa.me/5562988887777', 'tel:+5562988887777',
      '62988887777?text=outro', '62988887777#fragmento', '62988887777/123', '６２９８８８８７７７７']) {
      expect(normalizeContactPhone(phone), String(phone)).toBeNull();
      expect(contactBriefAction(phone)).toBeNull();
      expect(buildContactBriefUrl(phone, validDraft)).toBeNull();
    }
  });

  test('valida conteúdo aparado e limites Unicode, preservando o rascunho literal', () => {
    const draft: ContactBriefDraft = { ...validDraft, name: '\u00a0李 雷  ', challenge: `  ${'á'.repeat(998)}🚀🚀\n ` };
    const original = structuredClone(draft);
    expect(contactBriefLength(draft.challenge)).toBe(1000);
    expect(validateContactBrief(draft)).toEqual({});
    expect(draft).toEqual(original);
    expect(validateContactBrief({ ...validDraft, challenge: ` ${'á'.repeat(20)} ` })).toEqual({});
    expect(validateContactBrief({ ...validDraft, name: 'é'.repeat(60) })).toEqual({});
    expect(validateContactBrief({ ...validDraft, name: 'é'.repeat(61) }).name).toBeTruthy();
    expect(validateContactBrief({ ...validDraft, challenge: ` ${'á'.repeat(19)} ` }).challenge).toBeTruthy();
    expect(validateContactBrief({ ...validDraft, challenge: 'á'.repeat(1001) }).challenge).toBeTruthy();
    expect(validateContactBrief({ ...validDraft, challenge: ' '.repeat(40) }).challenge).toBeTruthy();
    expect(validateContactBrief({ ...validDraft, challenge: '—'.repeat(20) }).challenge).toBeTruthy();
    expect(validateContactBrief({ ...validDraft, name: ' \u00a0 ' }).name).toBeTruthy();
    expect(validateContactBrief({ ...validDraft, challengeType: '' }).challengeType).toBeTruthy();
    expect(validateContactBrief({ ...validDraft, urgency: 'forjado' as ContactBriefDraft['urgency'] }).urgency).toBeTruthy();
    expect(buildContactBriefUrl('(62) 98888-7777', { ...validDraft, challenge: '' })).toBeNull();
  });

  test('compõe um único parâmetro text com Unicode, #, &, +, quebras e HTML literal', () => {
    const draft: ContactBriefDraft = {
      challengeType: 'product', name: '  Zoë 李  ', urgency: 'Próximas semanas',
      challenge: '  Integrar C# & C++ 🚀\nResultado: <b>pedidos íntegros</b> + estoque atualizado.  ',
    };
    const expected = 'Olá! Gostaria de conversar sobre um desafio.\n\nNome: Zoë 李\n\nDesafio: Criar ou evoluir produto\n\nO que precisa funcionar melhor:\nIntegrar C# & C++ 🚀\nResultado: <b>pedidos íntegros</b> + estoque atualizado.\n\nPrazo: Próximas semanas';
    expect(formatContactBrief(draft)).toBe(expected);
    const href = buildContactBriefUrl('+44 20 7946 0958', draft)!;
    const url = new URL(href);
    expect(url.origin).toBe('https://wa.me');
    expect(url.pathname).toBe('/442079460958');
    expect(url.hash).toBe('');
    expect([...url.searchParams.keys()]).toEqual(['text']);
    expect(url.searchParams.get('text')).toBe(expected);
    for (const encoded of ['%23', '%26', '%2B', '%0A', '%F0%9F%9A%80', '%3Cb%3E']) expect(href).toContain(encoded);
  });
});

type WhatsAppRequest = { url: string; method: string; referer?: string };
const ui = test.extend<{ whatsAppRequests: WhatsAppRequest[] }>({
  whatsAppRequests: [async ({ context, mock, baseURL }, use) => {
    const requests: WhatsAppRequest[] = [];
    // Installed after the deny-all mock and before any navigation, including popups.
    // No WhatsApp request reaches the network and no real message can be sent.
    await context.route('https://wa.me/**', async route => {
      const request = route.request();
      requests.push({ url: request.url(), method: request.method(), referer: request.headers().referer });
      await route.fulfill({
        contentType: 'text/html; charset=utf-8',
        headers: { 'content-security-policy': "default-src 'none'" },
        body: '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>WhatsApp simulado</title><h1>Prévia simulada</h1></html>',
      });
    });
    const local = new URL(baseURL!);
    await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
    await use(requests);
    for (const request of requests) {
      expect(new URL(request.url).origin).toBe('https://wa.me');
      expect(request.method).toBe('GET');
    }
    const readRpcs = ['/rest/v1/rpc/get_experience_total_days', '/rest/v1/rpc/get_experience_milestones'];
    expect(mock.calls.filter(call => !['GET', 'OPTIONS'].includes(call.method) && !readRpcs.includes(call.path))).toEqual([]);
  }, { auto: true }],
});

function formOf(page: Parameters<typeof publicReady>[0]) {
  return page.getByRole('form', { name: 'Qual desafio vamos destravar?' });
}

async function fillBrief(form: Locator, challenge = validDraft.challenge) {
  await form.getByRole('radio', { name: 'Integrar sistemas', exact: true }).check();
  await form.getByRole('textbox', { name: 'Seu nome', exact: true }).fill('João');
  await form.getByRole('textbox', { name: 'O que precisa funcionar melhor?', exact: true }).fill(challenge);
}

ui('briefing contextual sem e-mail ou telefone exposto e sem apagar o rascunho ao trocar tipo', async ({ page, mock, whatsAppRequests }) => {
  await publicReady(page);
  const form = formOf(page);
  await expect(form).toBeVisible();
  await expect(form.getByRole('radiogroup', { name: 'Que tipo de desafio?', exact: true })).toBeVisible();
  await expect(form.getByRole('radio')).toHaveCount(4);
  await expect(form.getByRole('textbox')).toHaveCount(2);
  await expect(page.locator('a[href^="mailto:"], input[type="email"]')).toHaveCount(0);
  for (const row of [mock.tables.developer_profile[0], mock.tables.company_profile[0]]) {
    await expect(page.locator('body')).not.toContainText(String(row.contact_email));
    await expect(form).not.toContainText(String(row.phone));
  }
  const developerQueries = mock.calls.filter(call => call.path === '/rest/v1/developer_profile');
  expect(developerQueries.length).toBeGreaterThan(0);
  for (const call of developerQueries) expect(new URLSearchParams(call.query).get('select')?.split(',')).not.toContain('contact_email');
  await expect(form).toContainText(reviewCopy);
  await fillBrief(form);
  await form.getByRole('combobox', { name: 'Prazo (opcional)' }).selectOption('Próximas semanas');
  for (const [type, hint] of [
    ['Integrar sistemas', 'Quais sistemas precisam conversar?'],
    ['Automatizar uma rotina', 'Qual tarefa se repete?'],
    ['Criar ou evoluir produto', 'Quem vai usar o produto?'],
    ['Outro desafio', 'Conte o que está travando hoje'],
  ]) {
    await form.getByRole('radio', { name: type, exact: true }).check();
    await expect(form.locator('.contact-brief-hint')).toContainText(hint);
    await expect(form.getByRole('radio', { checked: true })).toHaveCount(1);
    await expect(form.getByRole('textbox', { name: 'Seu nome', exact: true })).toHaveValue('João');
    await expect(form.getByRole('textbox', { name: 'O que precisa funcionar melhor?', exact: true })).toHaveValue(validDraft.challenge);
    await expect(form.getByRole('combobox')).toHaveValue('Próximas semanas');
  }
  expect(whatsAppRequests).toEqual([]);
});

ui('validação útil de conteúdo vazio ou só espaços foca o primeiro erro sem abrir conversa', async ({ page, whatsAppRequests }) => {
  await publicReady(page);
  const form = formOf(page);
  const button = form.getByRole('button', { name: 'Revisar no WhatsApp' });
  await button.click();
  await expect(form.getByRole('radio').first()).toBeFocused();
  await expect(form).toContainText('Escolha o tipo de desafio');
  await form.getByRole('radio', { name: 'Outro desafio', exact: true }).check();
  await form.getByRole('textbox', { name: 'Seu nome', exact: true }).fill('  \u00a0 ');
  await form.getByRole('textbox', { name: 'O que precisa funcionar melhor?', exact: true }).fill(' '.repeat(30));
  await button.click();
  await expect(form.getByRole('textbox', { name: 'Seu nome', exact: true })).toBeFocused();
  await expect(form).toContainText('Como posso chamar você? Use de 2 a 60 caracteres.');
  await form.getByRole('textbox', { name: 'Seu nome', exact: true }).fill('  Zoë  ');
  await button.click();
  await expect(form.getByRole('textbox', { name: 'O que precisa funcionar melhor?', exact: true })).toBeFocused();
  await expect(form).toContainText('contexto e do resultado esperado, com pelo menos 20 caracteres');
  await expect(form.getByRole('textbox', { name: 'Seu nome', exact: true })).toHaveValue('  Zoë  ');
  expect(whatsAppRequests).toEqual([]);
});

ui('limites do formulário consideram trim e caracteres Unicode e mantêm o texto ao recusar', async ({ page, whatsAppRequests }) => {
  await publicReady(page);
  const form = formOf(page);
  const name = form.getByRole('textbox', { name: 'Seu nome', exact: true });
  const challenge = form.getByRole('textbox', { name: 'O que precisa funcionar melhor?', exact: true });
  const button = form.getByRole('button', { name: 'Revisar no WhatsApp' });
  await fillBrief(form, `   ${'é'.repeat(19)}   `);
  await button.click();
  await expect(challenge).toBeFocused();
  await expect(challenge).toHaveAttribute('aria-invalid', 'true');
  await expect(form.locator('.contact-brief-count')).toHaveText('19 / 1.000 caracteres');
  await challenge.fill('á'.repeat(1001));
  await button.click();
  await expect(challenge).toBeFocused();
  await expect(challenge).toHaveValue('á'.repeat(1001));
  await expect(form).toContainText('Resuma o desafio em até 1.000 caracteres.');
  await challenge.fill(`${'á'.repeat(998)}🚀🚀`);
  await expect(form.locator('.contact-brief-count')).toHaveText('1000 / 1.000 caracteres');
  await name.fill('é'.repeat(61));
  await button.click();
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(challenge).toHaveAttribute('aria-invalid', 'false');
  expect(whatsAppRequests).toEqual([]);
});

ui('GET nativo abre apenas WhatsApp configurado com briefing literal, sem opener ou alegação de entrega', async ({ page, context, mock, whatsAppRequests }) => {
  mock.tables.developer_profile[0].phone = '+55 (62) 98888-7777';
  await publicReady(page);
  const form = formOf(page);
  const challenge = 'Hoje usamos C# & C++ 🚀\nQueremos <b>pedidos íntegros</b> + estoque atualizado.';
  await fillBrief(form, challenge);
  await form.getByRole('textbox', { name: 'Seu nome', exact: true }).fill('  Zoë 李  ');
  await form.getByRole('combobox').selectOption('Assim que possível');
  await expect(form).toHaveAttribute('method', 'get');
  await expect(form).toHaveAttribute('action', 'https://wa.me/5562988887777');
  await expect(form).toHaveAttribute('target', '_blank');
  await expect(form).toHaveAttribute('rel', 'noopener noreferrer');
  expect(await form.evaluate(element => [...new FormData(element as HTMLFormElement).keys()])).toEqual(['text']);
  expect(await form.locator('input:not([type="hidden"]), textarea, select').evaluateAll(elements => elements.every(element => !element.hasAttribute('name')))).toBe(true);
  const [preview] = await Promise.all([
    context.waitForEvent('page'), form.getByRole('button', { name: 'Revisar no WhatsApp' }).click(),
  ]);
  await expect(preview.getByRole('heading', { name: 'Prévia simulada' })).toBeVisible();
  expect(whatsAppRequests).toHaveLength(1);
  const request = whatsAppRequests[0];
  const url = new URL(request.url);
  expect(url.origin).toBe('https://wa.me');
  expect(url.pathname).toBe('/5562988887777');
  expect([...url.searchParams.keys()]).toEqual(['text']);
  expect(url.hash).toBe('');
  expect(url.searchParams.get('text')?.replace(/\r\n/gu, '\n')).toBe(
    `Olá! Gostaria de conversar sobre um desafio.\n\nNome: Zoë 李\n\nDesafio: Integrar sistemas\n\nO que precisa funcionar melhor:\n${challenge}\n\nPrazo: Assim que possível`,
  );
  expect(request.referer).toBeUndefined();
  expect(await preview.evaluate(() => window.opener === null)).toBe(true);
  await expect(form.getByRole('textbox', { name: 'Seu nome', exact: true })).toHaveValue('  Zoë 李  ');
  await expect(form.getByRole('textbox', { name: 'O que precisa funcionar melhor?', exact: true })).toHaveValue(challenge);
  await expect(form).toContainText(reviewCopy);
  await expect(form.getByRole('status')).toHaveCount(0);
  await expect(form).not.toContainText(/mensagem enviada|enviado com sucesso|recebemos sua mensagem|mensagem entregue/iu);
  await expect(form.locator('b, script')).toHaveCount(0);
  await preview.close();
});

for (const phone of ['', 'telefone inválido', 'https://wa.me/5562988887777']) {
  ui(`telefone inválido ${JSON.stringify(phone)} bloqueia abertura e orienta às redes`, async ({ page, mock, whatsAppRequests }) => {
    mock.tables.developer_profile[0].phone = phone;
    await publicReady(page);
    const form = formOf(page);
    await expect(form.getByRole('button', { name: 'Revisar no WhatsApp' })).toBeDisabled();
    await expect(form).not.toHaveAttribute('action');
    await expect(form).toContainText('Para conversar, use as redes no rodapé.');
    await expect(form).toContainText(reviewCopy);
    await fillBrief(form);
    const previousUrl = page.url();
    await form.evaluate(element => (element as HTMLFormElement).requestSubmit());
    expect(page.url()).toBe(previousUrl);
    expect(whatsAppRequests).toEqual([]);
  });
}

for (const [phone, expected] of [['(62) 3210-1234', '556232101234'], ['55 (62) 98888-7777', '5562988887777'], ['+44 20 7946 0958', '442079460958']]) {
  ui(`destino do formulário usa somente telefone configurado ${phone}`, async ({ page, mock }) => {
    mock.tables.developer_profile[0].phone = phone;
    // The company's different phone must never become a contact fallback.
    mock.tables.company_profile[0].phone = '11911112222';
    await publicReady(page);
    await expect(formOf(page)).toHaveAttribute('action', `https://wa.me/${expected}`);
    await expect(formOf(page).getByRole('button', { name: 'Revisar no WhatsApp' })).toBeEnabled();
  });
}

ui('teclado percorre chips, seleciona com setas e volta ao campo inválido com foco legível', async ({ page, whatsAppRequests }) => {
  await publicReady(page);
  const form = formOf(page);
  const radios = form.getByRole('radio');
  await radios.first().focus();
  await page.keyboard.press('Space');
  await expect(radios.nth(0)).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(radios.nth(1)).toBeChecked();
  await expect(radios.nth(1)).toBeFocused();
  await page.keyboard.press('End');
  await expect(radios.nth(3)).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(radios.nth(0)).toBeChecked();
  await page.keyboard.press('ArrowLeft');
  await expect(radios.nth(3)).toBeChecked();
  await page.keyboard.press('Home');
  await expect(radios.nth(0)).toBeChecked();
  expect(await form.locator('.contact-brief-chip').first().evaluate(element => getComputedStyle(element).outlineWidth)).toBe('3px');
  await page.keyboard.press('Tab');
  await expect(form.getByRole('textbox', { name: 'Seu nome', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(form.getByRole('textbox', { name: 'O que precisa funcionar melhor?', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(form.getByRole('combobox')).toBeFocused();
  await page.keyboard.press('Tab');
  const button = form.getByRole('button', { name: 'Revisar no WhatsApp' });
  await expect(button).toBeFocused();
  expect(await button.evaluate(element => getComputedStyle(element).outlineWidth)).toBe('3px');
  await page.keyboard.press('Enter');
  await expect(form.getByRole('textbox', { name: 'Seu nome', exact: true })).toBeFocused();
  expect(whatsAppRequests).toEqual([]);
});

ui('rascunho não vai para armazenamento persistente nem banco e recarregar reinicia os campos', async ({ page, whatsAppRequests }) => {
  await publicReady(page);
  const form = formOf(page);
  const challenge = 'Rascunho confidencial local de uma integração que precisa funcionar melhor.';
  await fillBrief(form, challenge);
  const stored = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
  expect(stored).not.toContain(challenge);
  await page.reload();
  await expect(page.locator('.hero-lede')).toHaveText('Texto principal E2E.');
  await expect(formOf(page).getByRole('textbox', { name: 'Seu nome', exact: true })).toHaveValue('');
  await expect(formOf(page).getByRole('textbox', { name: 'O que precisa funcionar melhor?', exact: true })).toHaveValue('');
  await expect(formOf(page).getByRole('radio', { checked: true })).toHaveCount(0);
  expect(whatsAppRequests).toEqual([]);
});

for (const width of [320, 375, 768, 1000, 1440, 1920]) {
  ui(`cartão e controles cabem em ${width}px com tipografia e alvos legíveis`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await publicReady(page);
    const form = formOf(page);
    await form.scrollIntoViewIfNeeded();
    await fillBrief(form, 'Uma rotina com contexto e resultado esperado. ' + 'W'.repeat(180));
    const geometry = await form.evaluate(element => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const children = [...element.querySelectorAll<HTMLElement>('.contact-brief-chip, .contact-brief-field input, textarea, select, button, h3, p')];
      const controls = [...element.querySelectorAll<HTMLElement>('.contact-brief-field input, textarea, select')];
      const intro = document.querySelector<HTMLElement>('.contact-intro')!.getBoundingClientRect();
      return {
        left: box.left, right: box.right, top: box.top, width: box.width,
        intro: { right: intro.right, bottom: intro.bottom },
        padding: parseFloat(style.paddingLeft), background: style.backgroundColor,
        overflow: element.scrollWidth - element.clientWidth,
        bodyOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        clipped: children.filter(child => {
          const rect = child.getBoundingClientRect();
          return rect.left < box.left + parseFloat(style.paddingLeft) - 1 || rect.right > box.right - parseFloat(style.paddingRight) + 1;
        }).map(child => child.className || child.tagName),
        fonts: controls.map(control => parseFloat(getComputedStyle(control).fontSize)),
        targets: [...element.querySelectorAll<HTMLElement>('.contact-brief-chip, .contact-brief-submit, .contact-brief-field input, select')].map(control => control.getBoundingClientRect().height),
        radios: [...element.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map(radio => ({ appearance: getComputedStyle(radio).appearance, width: radio.getBoundingClientRect().width })),
      };
    });
    expect(geometry.background).toBe('rgb(255, 255, 255)');
    expect(geometry.padding).toBe(width >= 781 ? 28 : 20);
    expect(geometry.left).toBeGreaterThanOrEqual(0);
    expect(geometry.right).toBeLessThanOrEqual(width);
    expect(geometry.overflow).toBeLessThanOrEqual(1);
    expect(geometry.bodyOverflow).toBeLessThanOrEqual(1);
    expect(geometry.clipped).toEqual([]);
    expect(geometry.fonts.every(font => font >= 16)).toBe(true);
    expect(geometry.targets.every(height => height >= 44)).toBe(true);
    expect(geometry.radios.every(radio => radio.appearance === 'auto' && radio.width === 18)).toBe(true);
    if (width >= 1000) expect(geometry.left).toBeGreaterThan(geometry.intro.right);
    else expect(geometry.top).toBeGreaterThan(geometry.intro.bottom);
    if (width === 375 || width === 1440) await form.screenshot({ path: testInfo.outputPath(`contact-brief-${width}.png`), animations: 'disabled' });
  });
}

ui('ausência de perfil não usa telefone da empresa e não escreve em Supabase', async ({ page, context, mock }) => {
  mock.tables.developer_profile = [];
  mock.tables.company_profile[0].phone = '11911112222';
  await context.route(`${SUPABASE_URL}/rest/v1/developer_profile?*`, route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify({ code: 'PGRST116', message: 'No rows found' }), status: 406,
  }));
  await publicReady(page);
  await expect(formOf(page).getByRole('button', { name: 'Revisar no WhatsApp' })).toBeDisabled();
  await expect(formOf(page)).not.toHaveAttribute('action');
});
