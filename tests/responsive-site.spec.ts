import { test, expect, publicReady } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const width of [320, 375, 768, 1024, 1440, 1920]) {
  test(`página completa sem cortes e navegação acessível em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    mock.tables.site_content[0].projects_layout = 'grid';
    mock.tables.site_content[0].hero_title = 'Engenharia e integrações que transformam negócios';
    mock.tables.developer_profile[0].full_name = 'Nome profissional extenso com sobrenomes';
    mock.tables.developer_profile[0].contact_email = 'um.endereco.extremamente.longo.para.contato@example.test';
    mock.tables.clients = Array.from({ length: 5 }, (_, index) => ({ id: `client-${index}`, name: `Cliente ${index + 1} com nome extenso`, description: 'Soluções e integrações.', website: 'https://example.test', logo_url: '', is_published: true }));
    mock.tables.experiences = [{ id: 'private', company: 'Empresa privada', role: 'Cargo privado', description: 'Descrição privada', start_date: '2020-01-01', end_date: '2024-01-01', is_published: false }];
    const project = mock.tables.projects[0];
    mock.tables.projects = Array.from({ length: 7 }, (_, index) => ({ ...project, id: `p-${index}`, title: `Integração ${index + 1} de sistemas`, description: 'Integração entre sistemas corporativos, CRM e logística.', stack: '["React","TypeScript","Supabase"]' }));
    await publicReady(page);
    await expect(page.locator('.project-card')).toHaveCount(7);
    const clients = page.locator('#clientes');
    const original = clients.getByRole('list', { name: 'Clientes', exact: true });
    await expect(original).toHaveClass(/clients-original/);
    await expect(original.locator('.client-card')).toHaveCount(5);
    await expect(clients.getByRole('listitem')).toHaveCount(5);
    await expect(original.getByRole('heading')).toHaveText(mock.tables.clients.map(client => String(client.name)));
    await expect(original.getByRole('paragraph')).toHaveText(Array(5).fill('Soluções e integrações.'));
    await expect(clients.getByRole('button')).toHaveCount(0);
    await expect(page.locator('main .section-kicker, main .process-kicker, .hero-kicker')).toHaveCount(0);
    await expect(page.locator('.experience-highlight')).toBeVisible();
    const experience = page.locator('#experiencias');
    await expect(experience.locator('.experience-milestone time')).toHaveText('2020');
    await expect(experience.locator('.experience-milestone[aria-current]')).toHaveCount(1);
    await expect(experience.locator('.experience-milestone').last()).toHaveAttribute('aria-current', 'step');
    await expect(experience.locator('.experience-milestones button, .experience-milestones input, .experience-milestones a, .experience-milestones [tabindex]')).toHaveCount(0);
    await expect(experience.locator('.experience-milestone-summary, .experience-milestone-detail, .experience-milestone-picker, select')).toHaveCount(0);
    await expect(experience).not.toContainText('Descrição privada');
    await expect(page.locator('.site-shell a[href^="mailto:"]')).toHaveCount(0);
    await expect(page.locator('.site-shell')).not.toContainText(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const developerQuery = mock.calls.filter(call => call.path === '/rest/v1/developer_profile' && call.method === 'GET').at(-1);
    expect(developerQuery, 'A página consulta o perfil público do desenvolvedor').toBeDefined();
    const columns = (new URLSearchParams(developerQuery!.query).get('select') ?? '').split(',').map(column => column.trim());
    expect(columns).toContain('phone');
    expect(columns).not.toContain('contact_email');
    expect(columns).not.toContain('*');
    const overflow = await page.locator('main').evaluate(element => {
      const width = innerWidth;
      const animatedClients = element.querySelector('#clientes .clients-carousel-viewport .clients-track');
      return Array.from(element.querySelectorAll<HTMLElement>('h1,h2,h3,p,.hero-actions,.project-card,.client-card,.experience-highlight,#contato form,#contato label,#contato input,#contato textarea,#contato select,#contato button')).filter(el => {
        // Only the clipped carousel track intentionally moves outside the page.
        // Its content and coverage are measured independently below.
        if (animatedClients?.contains(el)) return false;
        const box = el.getBoundingClientRect();
        return box.width > 0 && (box.left < -1 || box.right > width + 1 || el.scrollWidth > el.clientWidth + 1);
      }).map(el => ({ tag: el.tagName, className: el.className, text: el.textContent?.slice(0, 60) }));
    });
    expect(overflow).toEqual([]);
    expect(await page.evaluate(() => ({
      documentFits: document.documentElement.scrollWidth <= innerWidth,
      bodyFits: document.body.scrollWidth <= innerWidth,
    }))).toEqual({ documentFits: true, bodyFits: true });

    const viewport = clients.locator('.clients-carousel-viewport');
    const track = viewport.locator('.clients-track');
    await expect(track).toHaveAttribute('data-ready', 'true');
    await expect(track).not.toHaveCSS('animation-name', 'none');
    const carousel = await viewport.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      const section = element.closest<HTMLElement>('.clients-section')!;
      const sectionStyle = getComputedStyle(section);
      const availableWidth = section.clientWidth - parseFloat(sectionStyle.paddingLeft) - parseFloat(sectionStyle.paddingRight);
      const track = element.querySelector<HTMLElement>('.clients-track')!;
      const trackBounds = track.getBoundingClientRect();
      const cycles = Array.from(track.querySelectorAll<HTMLElement>(':scope > .clients-cycle')).map(cycle => {
        const box = cycle.getBoundingClientRect();
        return { left: box.left, right: box.right, width: box.width };
      });
      const contentsFitCards = Array.from(element.querySelectorAll<HTMLElement>('.client-card')).every(card => {
        const cardBounds = card.getBoundingClientRect();
        const surface = card.querySelector<HTMLElement>('.client-logo-surface')!;
        const surfaceBounds = surface.getBoundingClientRect();
        const visibleContent = surface.querySelector<HTMLElement>('.client-public-logo, .client-name-fallback')!;
        const contentBounds = visibleContent.getBoundingClientRect();
        return card.scrollWidth <= card.clientWidth + 1
          && surfaceBounds.left >= cardBounds.left - 1 && surfaceBounds.right <= cardBounds.right + 1
          && surfaceBounds.top >= cardBounds.top - 1 && surfaceBounds.bottom <= cardBounds.bottom + 1
          && contentBounds.left >= surfaceBounds.left - 1 && contentBounds.right <= surfaceBounds.right + 1
          && contentBounds.top >= surfaceBounds.top - 1 && contentBounds.bottom <= surfaceBounds.bottom + 1
          && visibleContent.scrollWidth <= visibleContent.clientWidth + 1
          && visibleContent.scrollHeight <= visibleContent.clientHeight + 1;
      });
      return {
        left: bounds.left, right: bounds.right, width: bounds.width, pageWidth: document.documentElement.clientWidth,
        availableWidth, overflowX: getComputedStyle(element).overflowX, scrollLeft: element.scrollLeft,
        trackWidth: trackBounds.width,
        cycleDistance: parseFloat(getComputedStyle(track).getPropertyValue('--clients-cycle-width')),
        cycles, contentsFitCards,
      };
    });
    await testInfo.attach('clients-carousel-geometry', { body: JSON.stringify(carousel, null, 2), contentType: 'application/json' });
    expect(carousel.width).toBeGreaterThan(0);
    expect(carousel.left).toBeGreaterThanOrEqual(-1);
    expect(carousel.right).toBeLessThanOrEqual(carousel.pageWidth + 1);
    expect(Math.abs(carousel.width - carousel.availableWidth), 'faixa ocupa a largura disponível da seção').toBeLessThanOrEqual(1);
    expect(['clip', 'hidden']).toContain(carousel.overflowX);
    expect(carousel.scrollLeft).toBe(0);
    expect(carousel.cycles).toHaveLength(2);
    const [firstCycle, secondCycle] = carousel.cycles;
    expect(firstCycle.width, 'cada ciclo cobre o viewport').toBeGreaterThanOrEqual(carousel.width - 1);
    expect(Math.abs(secondCycle.width - firstCycle.width), 'ciclos têm a mesma largura').toBeLessThanOrEqual(1);
    expect(Math.abs(secondCycle.left - firstCycle.right), 'sem lacuna entre os ciclos').toBeLessThanOrEqual(1);
    expect(Math.abs(carousel.trackWidth - firstCycle.width * 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(carousel.cycleDistance - firstCycle.width), 'animação percorre exatamente um ciclo').toBeLessThanOrEqual(1);
    expect(firstCycle.left, 'faixa cobre a borda inicial durante a animação').toBeLessThanOrEqual(carousel.left + 1);
    expect(secondCycle.right, 'faixa cobre a borda final durante a animação').toBeGreaterThanOrEqual(carousel.right - 1);
    expect(carousel.contentsFitCards, 'logos e nomes visíveis cabem nos próprios cartões').toBe(true);
    if (width <= 780) {
      const menu = page.getByRole('button', { name: /menu/i });
      const size = await menu.boundingBox();
      expect(size!.width).toBeGreaterThanOrEqual(44);
      expect(size!.height).toBeGreaterThanOrEqual(44);
      await menu.click();
      const link = page.locator('nav a[href="#experiencias"]');
      await expect(link).toBeVisible();
      await link.click();
      await expect(page.locator('nav')).not.toHaveClass(/open/);
    }
    if ([375, 1440, 1920].includes(width)) await page.screenshot({ path: testInfo.outputPath(`site-${width}.png`), fullPage: true, animations: 'disabled' });
  });
}
