import { test, expect, publicReady } from './fixtures/supabase';

for (const width of [320, 375, 768, 1024, 1440, 1920]) {
  test(`página completa sem cortes e navegação acessível em ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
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
    await expect(page.locator('.client-card')).toHaveCount(5);
    await expect(page.locator('.experience-highlight')).toBeVisible();
    const overflow = await page.locator('main').evaluate(element => {
      const width = innerWidth;
      return Array.from(element.querySelectorAll<HTMLElement>('h1,h2,h3,p,.hero-actions,.project-card,.client-card,.experience-highlight,.contact-email')).filter(el => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && (box.left < -1 || box.right > width + 1 || el.scrollWidth > el.clientWidth + 1);
      }).map(el => ({ tag: el.tagName, className: el.className, text: el.textContent?.slice(0, 60) }));
    });
    expect(overflow).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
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
