/// <reference types="vite/client" />
import { siReact, siDocker, siGit } from 'simple-icons';
import type { ProjectKnowledge, PublicProject } from '../src/components/ProjectCollection';
import { test, expect, publicReady, SUPABASE_URL } from './fixtures/supabase';

test.beforeEach(async ({ context, baseURL }) => {
  const local = new URL(baseURL!);
  await context.routeWebSocket(url => url.hostname === local.hostname && url.port === local.port, ws => ws.close());
});

for (const width of [375, 768, 1280, 1440, 1920]) {
  test(`knowledge: marcas, uploads e legados em sete cartões a ${width}px`, async ({ page, mock }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    const upload = `${SUPABASE_URL}/storage/v1/object/public/profile-assets/stack-wide.svg`;
    const missing = `${SUPABASE_URL}/storage/v1/object/public/profile-assets/stack-missing.svg`;
    await page.route(missing, route => route.fulfill({ status: 404, body: 'Missing test image' }));
    mock.storage.set('stack-wide.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="40" viewBox="0 0 320 40"><path fill="#0055f0" d="M0 0h320v40H0z"/></svg>'));
    const knowledge: ProjectKnowledge[] = [
      { id: 'brand', name: ' Marca cadastrada ', icon_name: 'React' },
      { id: 'duplicate', name: 'marca cadastrada', icon_name: 'TypeScript' },
      { id: 'upload', name: 'Logo enviada', icon_name: 'TypeScript', icon_url: upload },
      { id: 'legacy', name: 'CSS antigo', icon_name: null, icon: 'CSS' },
      { id: 'upload-123456', name: null, icon_name: null, icon: null, icon_url: upload },
      { id: 'unnamed-brand', icon_name: 'Docker' },
      { id: 'unnamed-legacy', name: '', icon: 'Git' },
      { id: 'removed', name: 'Ícone removido', icon_name: 'MarcaInexistente' },
      { id: 'broken', name: 'Falha upload', icon_url: missing },
    ];
    const labels = ['marca cadastrada', 'Logo enviada', 'CSS antigo', 'Ícone personalizado (123456)', 'Docker', 'Git', 'Oracle', 'React', 'Tecnologia legada desconhecida', 'Ícone removido', 'Falha upload', 'C++', 'C#'];
    const projects: PublicProject[] = Array.from({ length: 7 }, (_, index) => ({
      id: `stack-${index}`, number: `0${index + 1}`, title: `Solução ${index + 1}`,
      eyebrow: 'Integração', description: 'Integrações e automações para o dia a dia.',
      stack: JSON.stringify(labels), href: '#contato',
      tone: (['blue', 'black', 'white'] as const)[index % 3],
      logo_url: upload,
    }));
    await publicReady(page);
    // Exercise the optional prop directly without coupling this component test
    // to changes in main's public knowledge query or shared fixtures.
    await page.evaluate(async ({ projects, knowledge }) => {
      const reactPath = '/node_modules/.vite/deps/react.js';
      const domPath = '/node_modules/.vite/deps/react-dom_client.js';
      const componentPath = '/src/components/ProjectCollection.tsx';
      const { createElement } = (await import(reactPath)).default;
      const { createRoot } = (await import(domPath)).default;
      const { ProjectCollection } = await import(componentPath);
      const section = document.createElement('section');
      section.id = 'stack-logo-harness';
      section.className = 'projects page-section';
      document.body.append(section);
      createRoot(section).render(createElement(ProjectCollection, { projects, knowledge, layout: 'grid' }));
    }, { projects, knowledge });
    const section = page.locator('#stack-logo-harness');
    const cards = section.locator('.project-card');
    await expect(cards).toHaveCount(7);
    await expect(cards.locator('.project-stack')).toHaveText(Array(7).fill(''));
    await expect(cards.locator('.project-stack [role="img"]')).toHaveCount(7 * labels.length);
    for (const icon of await cards.first().locator('.project-stack .technology-icon, .project-stack .technology-icon__graphic').all()) {
      await expect(icon).toHaveCSS('width', width <= 780 ? '22px' : '24px');
      await expect(icon).toHaveCSS('height', width <= 780 ? '22px' : '24px');
    }
    const logoFrame = cards.first().locator('.project-public-logo-frame');
    await expect(logoFrame).toHaveClass(/project-public-logo--wide/);
    await expect(logoFrame).toHaveCSS('height', width <= 780 ? '52px' : '64px');
    const frameBox = (await logoFrame.boundingBox())!;
    expect(frameBox.width).toBeGreaterThan(width <= 780 ? 48 : 56);
    expect(frameBox.width).toBeLessThanOrEqual(180);
    {
      const card = cards.first();
      const stack = card.locator('.project-stack');
      await expect(stack.getByRole('img')).toHaveCount(labels.length);
      await expect(stack.getByRole('img', { name: 'marca cadastrada', exact: true }).locator('path')).toHaveAttribute('d', siReact.path);
      await expect(stack.getByRole('img', { name: 'Docker', exact: true }).locator('path')).toHaveAttribute('d', siDocker.path);
      await expect(stack.getByRole('img', { name: 'Git', exact: true }).locator('path')).toHaveAttribute('d', siGit.path);
      for (const name of ['Tecnologia legada desconhecida', 'Ícone removido', 'C++', 'C#']) {
        const icon = stack.getByRole('img', { name: `${name}: ícone não encontrado`, exact: true });
        await expect(icon).toHaveAttribute('title', `${name}: ícone não encontrado`);
        await expect(icon.locator('svg')).toHaveClass(/lucide-circle-help/);
      }
      await expect(stack.getByRole('img', { name: 'Falha upload: imagem indisponível', exact: true }).locator('svg')).toHaveClass(/lucide-image-off/);
      for (const name of ['Logo enviada', 'Ícone personalizado (123456)', 'Oracle']) {
        const image = stack.getByRole('img', { name, exact: true }).locator('img');
        await expect.poll(() => image.evaluate(async (img: HTMLImageElement) => {
          if (!img.complete || !img.naturalWidth) return false;
          await img.decode();
          return true;
        })).toBe(true);
        await expect(image).toHaveCSS('object-fit', 'contain');
        await expect(image).toHaveCSS('object-position', '50% 50%');
      }
    }
    const measurements = await section.evaluate(section => {
      const collection = section.querySelector('.project-list')!;
      return {
        columns: getComputedStyle(collection).gridTemplateColumns.split(' ').length,
        fits: section.scrollWidth <= section.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1,
        logosFit: Array.from(section.querySelectorAll('.project-card')).every(card => {
          const box = card.getBoundingClientRect();
          return card.scrollWidth <= card.clientWidth + 1 && Array.from(card.querySelectorAll('.technology-icon, .technology-icon__graphic, .project-public-logo')).every(icon => {
            const logo = icon.getBoundingClientRect();
            return logo.left >= box.left && logo.right <= box.right && logo.bottom <= box.bottom;
          });
        }),
      };
    });
    expect(measurements).toEqual({ columns: width >= 1440 ? 4 : width >= 1100 ? 3 : width >= 640 ? 2 : 1, fits: true, logosFit: true });
    await section.screenshot({ path: testInfo.outputPath(`knowledge-logos-${width}.png`) });
    expect(mock.calls.filter(call => ['POST', 'PATCH', 'DELETE'].includes(call.method)
      && !(call.method === 'POST' && ['/rest/v1/rpc/get_experience_total_days', '/rest/v1/rpc/get_experience_milestones'].includes(call.path)))).toEqual([]);
  });
}
