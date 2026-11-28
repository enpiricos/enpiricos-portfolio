# Catálogo de tecnologias e habilidades

Inventário local em 28/11/2026. Foram encontrados **10 projetos e 13 manifests**: nove `package.json` (incluindo raiz e aplicações de monorepos) e quatro `pom.xml`. A descoberta usou `rg --files`, excluindo `node_modules`, `dist`, `.git`, `vendor`, `cache`, `.cache`, `.venv` e `venv`. Foram lidos somente os manifests para extrair nomes de dependências; nenhum `.env`, credencial ou configuração de segredo foi aberto. Dependência declarada indica presença no manifest, não certifica utilização em produção.

## Stacks verificadas

| Projeto | Manifest(s) | Dependências relevantes declaradas |
| --- | --- | --- |
| enpiricos-portfolio | [package.json](../package.json) | React, React DOM, TypeScript, Vite, Supabase JS, Simple Icons, React Simple Icons, Lucide/Lucide React, Font Awesome; desenvolvimento: Playwright, PGlite, tipos Node/React. Bun é o runtime dos scripts de teste. PostgreSQL é a tecnologia usada pelo Supabase/PGlite; Vercel é a plataforma do projeto, registrada em sua memória e com manifest de implantação presente. |
| wealth-hub-unified | [package.json](../../wealth-hub-unified/package.json) | React, TypeScript, Vite, TanStack Query/Router/Start, Radix UI, Tailwind CSS, React Hook Form, Zod, Recharts, Lucide, Sonner; ESLint, Prettier, Nitro. |
| itazoo | [package.json](../../itazoo/package.json) | React, TypeScript, Vite, TanStack Query/Router/Start, Radix UI, Tailwind CSS, Three.js, React Hook Form, Zod, Recharts, Lucide; Vitest, Testing Library, jsdom, ESLint, Prettier, Nitro. |
| site-novo-rizzo | [package.json](../../site-novo-rizzo/package.json) | Next.js, React, TypeScript, Tailwind CSS/PostCSS, Base UI, shadcn, Embla Carousel, Lucide, Iconify. |
| rizzoimobiliaria | [front/package.json](../../rizzoimobiliaria/monorepo/front/package.json), [backend/package.json](../../rizzoimobiliaria/monorepo/backend/package.json) | Front: Next.js, React, TypeScript, Tailwind CSS, Base UI, shadcn, Embla, Iconify. Backend, conforme seu próprio manifest: Hono, adaptador Node do Hono, React, React Router, Tiptap, dnd-kit, Lucide, Sonner; Vite, TypeScript, Tailwind, tsx, Wrangler (ferramenta Cloudflare). |
| wealth-weaver-70 | [raiz/package.json](../../wealth-weaver-70/package.json), [frontend/package.json](../../wealth-weaver-70/apps/frontend/package.json), [backend/package.json](../../wealth-weaver-70/apps/backend/package.json) | Raiz: concurrently, GitNexus. Front: React, TypeScript, Vite/SWC, Supabase, TanStack Query, Radix UI, React Router, React Hook Form, Zod, Zustand, Recharts, QR code e Lucide; Playwright, Vitest, Testing Library, Tailwind, ESLint, PostCSS. Backend: Express, Supabase JS, Axios, CORS, Multer, PDF Parse, Resend, Tesseract.js, xml2js, dotenv; Nodemon. |
| RZZ_WHDOCUSIGN | [pom.xml](../../RZZ_WHDOCUSIGN/pom.xml) | Java/Maven, Servlet API, Apache Commons Lang, JUnit; plugins Maven Compiler/Assembly. Não há SDK DocuSign declarado neste manifest. |
| RZZ_WHSCOD | [pom.xml](../../RZZ_WHSCOD/pom.xml) | Java/Maven, Gson, Servlet API, Apache Commons Lang/Codec, JUnit; plugins Maven Compiler/Assembly. |
| RZZ_DOCUSIN | [pom.xml](../../RZZ_DOCUSIN/pom.xml) | Java/Maven, OSGi, Jersey cliente/servidor/multipart, Jackson JSON/CSV/JAX-RS, Joda-Time, Bouncy Castle, Swagger annotations, JUnit, Commons Logging. O nome do projeto não prova presença de SDK DocuSign. |
| RZZ_RDSTATION | [pom.xml](../../RZZ_RDSTATION/pom.xml) | Java 8/Maven, Gson, bibliotecas Sankhya/JAPE, EJB, OkHttp/Okio; plugins Maven Compiler/Assembly. O nome do projeto não prova presença de SDK RD Station. |

## Contagem e origem das opções

O catálogo passou de **69 para 167 opções**, preservando todos os IDs anteriores e aliases existentes. A interface externa de `technologyIcons` continua sendo uma lista de `{ name, category }`. O recorte cobre bibliotecas principais de UI, formulários, gráficos, editores, dados, testes e integrações dos manifests; não pretende representar cada dependência auxiliar, pacote `@types`, plugin de build ou microhelper.

| Grupo | Total final | Adições |
| --- | ---: | ---: |
| Interface | 17 | 0 |
| Marcas de tecnologia | 90 | 38 |
| Ferramentas · Símbolos Lucide | 40 | 40 |
| Habilidades | 20 | 20 |
| **Total** | **167** | **98** |

Das **38 marcas adicionadas**, **26** correspondem a dependências ou ferramentas declaradas nos manifests: Lucide, Font Awesome, TanStack, TanStack Query, React Router, Radix UI, shadcn/ui, Zod, Hono, Cloudflare (via Wrangler), Three.js, Testing Library, ESLint, Prettier, Apache Maven, Swagger, Resend, Axios, React Hook Form, Base UI, Iconify, SWC, PostCSS, Nodemon, dotenv e Simple Icons.

Há ainda **12 marcas complementares**: Cloudflare Workers, Cloudflare Pages, GitHub Actions, pnpm, Yarn, Drizzle, Sentry, OpenTelemetry, n8n, Ollama, Hugging Face e Anthropic. Essas opções modernas ampliam a biblioteca; o inventário de manifests acima não afirma seu uso. TanStack Query usa a arte `siReactquery` que existe na versão instalada, e TanStack usa `siTanstack`.

As **40 ferramentas adicionadas** estão presentes na stack verificada, mas **usam símbolos descritivos Lucide, não logos oficiais**. Não foi desenhada nem obtida uma marca externa para substituí-las. O Simple Icons instalado não tem marca correspondente para estas bibliotecas; o export `siJunit5` existe, mas não representa o `junit:junit` declarado nos projetos e não foi utilizado.

| Ferramentas | Símbolo descritivo Lucide |
| --- | --- |
| Playwright, JUnit | TestTubeDiagonal |
| PGlite, JAPE | Database |
| Zustand, Tiptap, Gson, Jackson | Braces |
| Java | Coffee |
| Tesseract.js, pdf-parse, html5-qrcode | ScanText |
| Recharts | ChartNoAxesCombined |
| Sonner, dnd-kit, Embla Carousel, React Easy Crop, Vaul, React Simple Icons | Component |
| Nitro, Multer, Java Servlet | Server |
| jsdom, xml2js, date-fns, Joda-Time | Code2 |
| Jersey, Pluggy Connect | Cable |
| OSGi, EJB | Boxes |
| OkHttp | Network |
| Okio | Layers |
| Bouncy Castle, CORS | ShieldCheck |
| Sankhya, React DayPicker, React Resizable Panels | LayoutDashboard |
| cmdk | Terminal |
| Apache Commons | Wrench |
| GitNexus | GitBranch |

As 20 habilidades usam Lucide: IA/inteligência artificial, agentes de IA, automação, APIs REST/integrações, webhooks/eventos, testes, segurança, autenticação/autorização, nuvem, engenharia de dados, análise de dados, backup/recuperação, redes/sistemas distribuídos, performance/observabilidade, acessibilidade, OCR, assinatura digital, CI/CD, design de componentes e SEO. São opções de cadastro, sem inferir certificação ou domínio do usuário a partir de uma dependência.

As 69 opções anteriores permanecem disponíveis, incluindo tecnologias que não apareceram nesses manifests. Novas marcas usam apenas exports reais de `simple-icons` instalado. Oracle mantém o asset já existente no projeto. CSS, transparência e dimensões de 32 × 32 px foram preservados.

## Busca e compatibilidade

O helper `technologyMatchesQuery(name, query)` em [TechnologyIcon.tsx](../src/components/TechnologyIcon.tsx) pesquisa o nome e aliases sem distinguir caixa, acentos, espaços ou pontuação. Exemplos: `seguranca`, `nodejs`, `react query`, `fontawesome`, `automacao`, `IA`, `CI/CD`, `hook form`, `qrcode`, `junit4` e `jackson databind`. O renderizador aceita aliases antigos e novos, sem regravar IDs persistidos. O catálogo continua agrupado e usa o layout responsivo existente.

## Validação local

O teste focado [technology-catalog.spec.ts](../tests/technology-catalog.spec.ts) usa Supabase simulado, rede externa bloqueada, porta 4190, um worker e saída isolada em `tests/.artifacts/catalog-4190`. Cobre as 167 opções no seletor, lista e faixa, cores/paths reais das 38 novas marcas, os aliases, transparência, tamanho de 32 px, busca, grupos e layout em 375/1440 px. O WebSocket local de HMR é interceptado para que a escrita de artefatos não recarregue a página. Não acessa nem altera dados reais.

Resultado final em uma única execução: **3/3 aprovados (1,6 min)**, com cenários de 375 px (42,1 s), 1440 px (46,8 s) e helper de busca (1,7 s). Comando: `E2E_PORT=4190 bun x --bun playwright test tests/technology-catalog.spec.ts --workers=1 --output=tests/.artifacts/catalog-4190/results --reporter=list` (no PowerShell, definir antes `$env:E2E_PORT = '4190'`). As capturas de seletor em ambas as larguras foram revisadas visualmente. Rodadas preparatórias corrigiram expectativas da fixture: ordenação lexicográfica dos IDs, label específico da prévia e tolerância a frações de pixel do marquee animado. Não foram alterações em dados reais.

TypeScript dos testes e build local (`bun run build`) aprovados após a expansão final. O Vite avisou sobre o chunk JS de 525,90 kB (179,05 kB gzip), acima do limiar de aviso de 500 kB; o build concluiu com sucesso. Não foi executada a suíte integral, não houve instalação de dependências, commit, push ou publicação.
