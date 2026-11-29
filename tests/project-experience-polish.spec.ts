import { test, expect, publicReady, SUPABASE_URL, LOGO_SVG } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const width of [375, 1440]) {
  test(`logos proporcionais, tecnologias compactas e timeline com resumo seguro em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 950 });
    mock.tables.site_content[0].projects_layout = 'grid';
    mock.storage.set('project.svg', Buffer.from(LOGO_SVG));
    mock.tables.projects[0].logo_url = `${SUPABASE_URL}/storage/v1/object/public/profile-assets/project.svg`;
    mock.tables.projects.push({ ...mock.tables.projects[0], id: 'second', title: 'Projeto sem logo', logo_url: '' });
    const long = `${'Integração entre sistemas com documentação, análise e implementação. '.repeat(8)}\nTexto literal <b>seguro</b>.`;
    mock.tables.experiences = [
      { id: 'a', company: 'Empresa inicial', role: 'Engenharia de integrações', description: long, start_date: '2024-01-01', end_date: '2024-01-10', is_published: true },
      { id: 'b', company: 'Empresa intermediária', role: 'Desenvolvimento', description: 'Resumo breve e objetivo.', start_date: '2024-02-01', end_date: '2024-02-03', is_published: true },
      { id: 'c', company: 'Empresa recente', role: 'Arquitetura', description: '', start_date: '2024-03-01', end_date: '2024-03-01', is_published: true },
      { id: 'private', company: 'Empresa confidencial', role: 'Cargo confidencial', description: 'Descrição confidencial', start_date: '2023-12-01', end_date: '2023-12-31', is_published: false },
    ];
    await publicReady(page);
    const frame = page.locator('.project-public-logo-frame');
    await expect(frame).toHaveClass(/project-public-logo--compact/);
    await expect(frame).toHaveCSS('width', width <= 780 ? '48px' : '56px');
    await expect(frame).toHaveCSS('height', width <= 780 ? '48px' : '56px');
    await expect(page.locator('.project-public-mark')).toHaveCSS('width', width <= 780 ? '36px' : '44px');
    await expect(page.locator('.project-public-mark')).toHaveCSS('height', width <= 780 ? '36px' : '44px');
    await expect(page.locator('.project-public-logo')).toHaveCSS('object-fit', 'contain');
    await expect(page.locator('.project-public-mark > svg')).toHaveCSS('width', '20px');
    for (const icon of await page.locator('.project-stack .technology-icon').all()) {
      await expect(icon).toHaveCSS('width', width <= 780 ? '22px' : '24px');
      await expect(icon).toHaveCSS('height', width <= 780 ? '22px' : '24px');
    }
    const section = page.locator('#experiencias');
    await expect(section.locator('.experience-entry h3')).toHaveText(['Arquitetura', 'Desenvolvimento', 'Engenharia de integrações']);
    await expect(section.locator('.experience-highlight strong')).toHaveText('1 mês e 14 dias de experiência');
    await expect(section).not.toContainText('confidencial');
    const entry = section.locator('.experience-entry').filter({ hasText: 'Empresa inicial' });
    const preview = entry.locator('.experience-description-preview');
    await expect(preview).toContainText('…');
    expect(Array.from((await preview.textContent())!).length).toBeLessThanOrEqual(221);
    const details = entry.locator('details');
    await expect(details).not.toHaveAttribute('open');
    const summary = details.locator('summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(details).toHaveAttribute('open', '');
    await expect(details.locator('p')).toHaveText(long);
    await expect(details.locator('b')).toHaveCount(0);
    await summary.click();
    await expect(details).not.toHaveAttribute('open');
    await expect(section.locator('.experience-entry').nth(1).locator('.experience-description')).toHaveText('Resumo breve e objetivo.');
    expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const line = await section.locator('.experience-timeline').evaluate(el => getComputedStyle(el, '::before').width);
    expect(line).toBe('2px');
    await section.screenshot({ path: testInfo.outputPath(`timeline-${width}.png`), animations: 'disabled' });
  });
}

test('todas ocultas mantêm total e apenas o ano de admissão, sem detalhes privados', async ({ page, mock }) => {
  mock.tables.experiences = [{ id: 'private', company: 'Empresa confidencial', role: 'Cargo confidencial', description: 'Descrição confidencial', start_date: '2024-01-01', end_date: '2024-01-10', is_published: false }];
  await publicReady(page);
  const section = page.locator('#experiencias');
  await expect(section.locator('.experience-highlight strong')).toHaveText('10 dias de experiência');
  await expect(section.locator('.experience-timeline, details')).toHaveCount(0);
  await expect(section).not.toContainText('Empresa confidencial');
  await expect(section).not.toContainText('Cargo confidencial');
  await expect(section.locator('.experience-milestone')).toHaveCount(1);
  await expect(section.locator('time')).toHaveText('2024');
  await expect(section.locator('.experience-milestone-summary, .experience-milestone-detail, .experience-milestone-picker')).toHaveCount(0);
  await expect(section.getByRole('combobox')).toHaveCount(0);
  await expect(section.getByRole('tabpanel')).toHaveCount(0);
  await expect(section).not.toContainText('Descrição confidencial');
});
