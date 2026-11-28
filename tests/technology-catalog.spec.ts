import type { Locator } from '@playwright/test';
import {
  siAnthropic, siApachemaven, siAxios, siCloudflare, siCloudflarepages,
  siCloudflareworkers, siDrizzle, siEslint, siFontawesome, siGithubactions,
  siHono, siHuggingface, siLucide, siN8n, siOllama, siOpentelemetry,
  siPnpm, siPrettier, siRadixui, siReactquery, siReactrouter, siResend,
  siSentry, siShadcnui, siSwagger, siTanstack, siTestinglibrary,
  siThreedotjs, siYarn, siZod, type SimpleIcon,
  siBaseui, siDotenv, siIconify, siNodemon, siPostcss, siReacthookform,
  siSimpleicons, siSwc,
} from 'simple-icons';
import { test, expect, login, publicReady } from './fixtures/supabase';

const newBrands: Record<string, SimpleIcon> = {
  Lucide: siLucide, 'Font Awesome': siFontawesome, TanStack: siTanstack,
  'TanStack Query': siReactquery, 'React Router': siReactrouter,
  'Radix UI': siRadixui, 'shadcn/ui': siShadcnui, Zod: siZod, Hono: siHono,
  Cloudflare: siCloudflare, 'Cloudflare Workers': siCloudflareworkers,
  'Cloudflare Pages': siCloudflarepages, 'Three.js': siThreedotjs,
  'Testing Library': siTestinglibrary, ESLint: siEslint, Prettier: siPrettier,
  'Apache Maven': siApachemaven, Swagger: siSwagger, Resend: siResend,
  Axios: siAxios, 'GitHub Actions': siGithubactions, pnpm: siPnpm, Yarn: siYarn,
  Drizzle: siDrizzle, Sentry: siSentry, OpenTelemetry: siOpentelemetry,
  n8n: siN8n, Ollama: siOllama, 'Hugging Face': siHuggingface, Anthropic: siAnthropic,
  'React Hook Form': siReacthookform, 'Base UI': siBaseui, Iconify: siIconify,
  SWC: siSwc, PostCSS: siPostcss, Nodemon: siNodemon, dotenv: siDotenv,
  'Simple Icons': siSimpleicons,
};
const tools = [
  'Playwright', 'PGlite', 'Zustand', 'Java', 'Tesseract.js', 'Recharts', 'Sonner',
  'Nitro', 'Tiptap', 'dnd-kit', 'jsdom', 'JUnit', 'Gson', 'Jackson', 'Jersey',
  'OSGi', 'OkHttp', 'Okio', 'Bouncy Castle', 'Sankhya', 'JAPE', 'pdf-parse',
  'Multer', 'xml2js', 'html5-qrcode', 'Embla Carousel', 'React DayPicker',
  'React Resizable Panels', 'React Easy Crop', 'Pluggy Connect', 'Vaul', 'cmdk',
  'date-fns', 'CORS', 'Java Servlet', 'EJB', 'Joda-Time', 'Apache Commons',
  'React Simple Icons', 'GitNexus',
];
const skills = [
  'IA · Inteligência artificial', 'Agentes de IA', 'Automação de processos',
  'APIs REST e integrações', 'Webhooks e eventos', 'Testes automatizados',
  'Segurança de aplicações', 'Autenticação e autorização', 'Nuvem e infraestrutura',
  'Engenharia de dados', 'Análise de dados', 'Backup e recuperação de dados',
  'Redes e sistemas distribuídos', 'Performance e observabilidade',
  'Acessibilidade digital', 'OCR · Reconhecimento de texto', 'Assinatura digital',
  'CI/CD · Integração e entrega contínuas', 'Design de componentes', 'SEO · Otimização de busca',
];
// Explicit legacy contract: these are already persisted IDs, not display renames.
const legacy = [
  'Code2', 'Braces', 'Cloud', 'Cpu', 'Database', 'GitBranch', 'Globe', 'Layers',
  'LayoutDashboard', 'Monitor', 'Server', 'ShieldCheck', 'Smartphone', 'Terminal',
  'Wrench', 'Workflow', 'Boxes', 'Vite', 'Node.js', 'React', 'TypeScript', 'Supabase',
  'Docker', 'Git', 'Figma', 'PostgreSQL', 'Python', 'JavaScript', 'Angular', 'Vue.js',
  'Svelte', 'Next.js', 'Astro', 'HTML5', 'CSS', 'Tailwind CSS', 'Sass', 'Redux', 'Bun',
  'Deno', 'npm', 'Express', 'NestJS', 'Django', 'FastAPI', 'PHP', 'Laravel', 'Go',
  'Rust', '.NET', 'Spring Boot', 'MySQL', 'SQLite', 'MongoDB', 'Redis', 'Prisma',
  'GraphQL', 'Firebase', 'GitHub', 'GitLab', 'Kubernetes', 'Linux', 'NGINX', 'Vercel',
  'Postman', 'Jest', 'Vitest', 'Webpack', 'Oracle',
];
const aliases: Record<string, string> = {
  js: 'JavaScript', ts: 'TypeScript', node: 'Node.js', nodedotjs: 'Node.js',
  reactjs: 'React', vue: 'Vue.js', vuedotjs: 'Vue.js', nextjs: 'Next.js',
  nextdotjs: 'Next.js', postgres: 'PostgreSQL', html: 'HTML5', css3: 'CSS',
  tailwind: 'Tailwind CSS', dotnet: '.NET', golang: 'Go', code: 'Code2',
  '  REACT.JS  ': 'React', 'lucide-react': 'Lucide', 'font_awesome': 'Font Awesome',
  'react-query': 'TanStack Query', shadcn: 'shadcn/ui', maven: 'Apache Maven',
  'electric-sql-pglite': 'PGlite', 'playwright-test': 'Playwright',
  ia: skills[0], ai: skills[0], automacao: skills[2], api: skills[3],
  testes: skills[5], seguranca: skills[6], nuvem: skills[8], dados: skills[9],
  ocr: skills[15], cicd: skills[17],
  rhf: 'React Hook Form', 'hook-form': 'React Hook Form', qrcode: 'html5-qrcode',
  'junit4': 'JUnit', 'jackson-databind': 'Jackson', 'jersey-client': 'Jersey',
  'okhttp3': 'OkHttp', 'bcprov': 'Bouncy Castle', 'sankhya-jape': 'JAPE',
  'commons-lang3': 'Apache Commons', servlet: 'Java Servlet',
};

async function inspectIcons(scope: Locator, expectedNames: string[], labelOverride?: string, unordered = false) {
  const actual = await scope.locator('.technology-icon').evaluateAll(icons => icons.map(icon => {
    const svg = icon.querySelector('svg');
    const path = icon.querySelector('path');
    return {
      name: icon.getAttribute('aria-label'), artwork: Boolean(svg || icon.querySelector('img')),
      path: path?.getAttribute('d'), fill: path?.getAttribute('fill'),
      surfaces: [icon, ...icon.children].map(node => {
        const css = getComputedStyle(node);
        const rect = node.getBoundingClientRect();
        return { background: css.backgroundColor, image: css.backgroundImage,
          shadow: css.boxShadow, cssWidth: css.width, cssHeight: css.height,
          width: rect.width, height: rect.height };
      }),
    };
  }));
  const labels = actual.map(icon => icon.name);
  const expectedLabels = expectedNames.map(name => labelOverride ?? name);
  expect(unordered ? [...labels].sort() : labels).toEqual(unordered ? [...expectedLabels].sort() : expectedLabels);
  for (const [index, icon] of actual.entries()) {
    expect(icon.artwork, String(icon.name)).toBe(true);
    for (const surface of icon.surfaces) {
      expect({ background: surface.background, image: surface.image, shadow: surface.shadow })
        .toEqual({ background: 'rgba(0, 0, 0, 0)', image: 'none', shadow: 'none' });
      // Long, transformed marquee tracks introduce subpixel rounding (Linux CI
      // observed 32.0009765625). Keep CSS dimensions exact; allow <0.05px here.
      expect([surface.cssWidth, surface.cssHeight]).toEqual(['32px', '32px']);
      expect(surface.width).toBeCloseTo(32, 1);
      expect(surface.height).toBeCloseTo(32, 1);
    }
    const brand = newBrands[unordered ? icon.name ?? '' : expectedNames[index]];
    if (brand) {
      expect(icon.path, String(icon.name)).toBe(brand.path);
      expect(icon.fill, String(icon.name)).toBe(`#${brand.hex}`);
    }
  }
  return actual;
}

for (const width of [375, 1440]) {
  test(`catálogo ampliado: marcas, habilidades, aliases e superfícies em ${width}px`, async ({ page, context, mock }, testInfo) => {
    test.setTimeout(120_000);
    // Override only the local Vite HMR socket; never connect artifact changes
    // to the page. The fixture continues denying every external connection.
    await context.routeWebSocket(/^ws:\/\/127\.0\.0\.1:\d+\//, () => {});
    await page.setViewportSize({ width, height: 1000 });
    await publicReady(page);
    const catalog = await page.evaluate(async () => {
      const modulePath = '/src/components/TechnologyIcon.tsx';
      return (await import(modulePath)).technologyIcons as { name: string; category: string }[];
    });
    const names = [...legacy.slice(0, 17), ...legacy.slice(17, -1), ...Object.keys(newBrands), 'Oracle', ...tools, ...skills];
    expect(catalog.map(icon => icon.name)).toEqual(names);
    expect(new Set(names).size).toBe(names.length);
    expect(catalog.every(icon => Object.keys(icon).sort().join(',') === 'category,name')).toBe(true);
    expect([...new Set(catalog.map(icon => icon.category))]).toEqual([
      'Interface', 'Marcas de tecnologia', 'Ferramentas · Símbolos Lucide', 'Habilidades',
    ]);
    const template = mock.tables.tools[0];
    const inputs = [...names, ...Object.keys(aliases)];
    mock.tables.tools = inputs.map((name, index) => ({
      ...template, id: `catalog-${String(index).padStart(3, '0')}`, name: aliases[name] ?? name, icon_name: name, sort_order: index,
    }));
    const renderedNames = [...names, ...Object.values(aliases)];
    await login(page);
    await page.getByRole('button', { name: 'Conhecimentos', exact: true }).click();
    const listIcons = await inspectIcons(page.locator('.project-admin-list'), renderedNames);
    for (const [index, canonical] of Object.values(aliases).entries()) {
      const original = listIcons[names.indexOf(canonical)];
      const alias = listIcons[names.length + index];
      expect({ path: alias.path, fill: alias.fill }).toEqual({ path: original.path, fill: original.fill });
    }
    await page.screenshot({ path: testInfo.outputPath(`catalog-list-${width}.png`) });
    await page.getByRole('button', { name: 'Novo conhecimento', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await inspectIcons(dialog.locator('.icon-catalog'), names);
    await expect(dialog.locator('.icon-picker-group h3')).toHaveText([
      'Interface', 'Marcas de tecnologia', 'Ferramentas · Símbolos Lucide', 'Habilidades',
    ]);
    const search = dialog.getByPlaceholder('Buscar tecnologia ou ícone…');
    // All entries are verified above; exercise selection across sources/groups
    // without repeating the same interaction for every descriptive symbol.
    for (const name of [
      'Lucide', 'Font Awesome', 'TanStack Query', 'Cloudflare', 'React Hook Form',
      'Base UI', 'Iconify', 'SWC', 'PostCSS', 'Simple Icons', 'Playwright', 'PGlite',
      'Recharts', 'Tiptap', 'JUnit', 'Jackson', 'Jersey', 'Sankhya', 'html5-qrcode',
      skills[0], skills[2], skills[6], skills[9], skills[17],
    ]) {
      await search.fill(name.toLocaleUpperCase());
      const button = dialog.getByRole('button', { name, exact: true });
      await expect(button).toBeVisible();
      await button.click();
      await inspectIcons(dialog.locator('.icon-preview'), [name], 'Prévia do ícone selecionado');
    }
    for (const [query, name] of [
      ['seguranca', skills[6]], ['nodejs', 'Node.js'], ['react query', 'TanStack Query'],
      ['automacao', skills[2]], ['autenticacao', skills[7]], ['IA', skills[0]],
      ['  CI/CD  ', skills[17]], ['fontawesome', 'Font Awesome'],
      ['hook form', 'React Hook Form'], ['qrcode', 'html5-qrcode'],
      ['junit4', 'JUnit'], ['jackson databind', 'Jackson'],
    ]) {
      await search.fill(query);
      await expect(dialog.getByRole('button', { name, exact: true })).toBeVisible();
    }
    await search.fill('não-existe-no-catálogo');
    await expect(dialog.getByText('Nenhum ícone encontrado.', { exact: false })).toBeVisible();
    await search.fill('IA');
    await expect(dialog.getByRole('button', { name: skills[0], exact: true })).toBeVisible();
    await search.fill('');
    for (const selector of ['.admin-modal', '.icon-catalog', '.icon-picker']) {
      const boxes = await page.locator(selector).evaluateAll(elements => elements.map(element => ({ client: element.clientWidth, scroll: element.scrollWidth })));
      for (const box of boxes) expect(box.scroll).toBeLessThanOrEqual(box.client + 1);
    }
    await dialog.locator('.icon-catalog').evaluate(element => { element.scrollTop = element.scrollHeight; });
    await dialog.screenshot({ path: testInfo.outputPath(`catalog-picker-${width}.png`) });
    await page.keyboard.press('Escape');
    await publicReady(page);
    await inspectIcons(page.locator('.tools-sequence').first(), renderedNames, undefined, true);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('.tools-marquee').screenshot({ path: testInfo.outputPath(`catalog-marquee-${width}.png`) });
    expect(mock.calls.filter(call => !['GET', 'OPTIONS', 'POST'].includes(call.method))).toEqual([]);
  });
}

test('busca por nomes e aliases ignora acentos, espaços e pontuação', async ({ page, context }) => {
  await context.routeWebSocket(/^ws:\/\/127\.0\.0\.1:\d+\//, () => {});
  await publicReady(page);
  const results = await page.evaluate(async () => {
    const modulePath = '/src/components/TechnologyIcon.tsx';
    const { technologyMatchesQuery: matches } = await import(modulePath);
    return [
      matches('Segurança de aplicações', 'seguranca'),
      matches('Node.js', 'nodejs'), matches('TanStack Query', 'react query'),
      matches('JavaScript', 'JS'), matches('PostgreSQL', 'postgres'),
      matches('Font Awesome', 'font_awesome'), matches('shadcn/ui', 'shadcn ui'),
      matches('IA · Inteligência artificial', 'inteligencia'),
      matches('IA · Inteligência artificial', 'ai'), matches('Agentes de IA', 'bot'),
      matches('PGlite', 'electric-sql-pglite'), matches('Code2', 'code'),
      matches('react-query', 'tanstack'), matches('React', ''), matches('React', '  '),
      matches('React', 'não existe'), matches('React', '__proto__'),
    ];
  });
  expect(results).toEqual([...Array(15).fill(true), false, false]);
});
