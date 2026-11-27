# Regressões E2E locais

Execute na raiz do repositório, com Bun, `@playwright/test` e Chromium instalados:

```sh
bun x --bun playwright test
```

Para limitar concorrência ou investigar uma falha:

```sh
bun x --bun playwright test --workers=2
bun x --bun playwright test tests/knowledge.spec.ts --headed
bun node_modules/typescript/bin/tsc --project tests/tsconfig.json
```

Use o runner Playwright, e não `bun test`. Não é necessário instalar scripts no
package.json. Se precisar escolher um binário Bun específico, defina
`E2E_BUN_PATH` com seu caminho absoluto.

## Servidor e isolamento

[A configuração](../playwright.config.ts) inicia o Vite local em
`http://127.0.0.1:4178`, usando `process.execPath` (ou `E2E_BUN_PATH`), com:

```text
VITE_SUPABASE_URL=https://portfolio-test.supabase.co
VITE_SUPABASE_ANON_KEY=fake-key
```

O servidor existente não é reutilizado, para evitar configurações reais. A porta
deve estar livre. O Playwright encerra o servidor ao terminar. Não há deploy,
migration ou conexão com banco real.

Todos os specs importam `test` de [fixtures/supabase.ts](./fixtures/supabase.ts).
A fixture automática instala a interceptação no **contexto inteiro**, antes de
qualquer navegação: páginas novas, reloads e popups recebem a mesma proteção.
Service workers são bloqueados. Só o servidor local pode acessar a rede; o host
Supabase de teste recebe respostas em memória. Qualquer outra URL externa é
abortada, inclusive outros hosts Supabase e WebSockets. Fontes Google são
abortadas silenciosamente para usar fontes locais. Endpoints imprevistos também
falham na verificação final da fixture.

Os testes de segurança autorizam exclusivamente suas próprias sondagens de URLs
bloqueadas. Eles verificam que o `fetch` do browser falha; não liberam rede.
Evite `page.request`/`request`, pois APIRequestContext não usa as rotas do browser.

Auth (`token`, refresh, `user`, logout e `admin_users`), perfis, textos, projetos,
conhecimentos e storage são simulados. Login usa somente uma conta fictícia
`admin@example.test`. Cada teste começa com novas tabelas e novo contexto.
As gravações persistem em memória durante reloads e transições admin/público,
incluindo filtros de publicação, ordenação e projeção de colunas PostgREST.
Asserts públicos falham se uma leitura omitir `icon_name`, `icon_url` ou
`logo_url`. O upload usa um SVG sintético, sem arquivos ou serviços externos.

## Cobertura

- [admin.spec.ts](./admin.spec.ts): login e sessão; criação/edição de projetos e
  conhecimentos, empresa, desenvolvedor e textos; fechar por botão, Escape e
  backdrop com retorno de foco; falha preserva o draft; toasts aos 4.500 ms e
  reinício do mesmo aviso; máscaras persistidas.
- [knowledge.spec.ts](./knowledge.spec.ts): SVGs reais e Oracle, nome opcional,
  upload e substituição por ícone limpando URL, consistência de visibilidade no
  editor/lista/reload/público, geometria e screenshots responsivos.
- [public.spec.ts](./public.spec.ts): coleções vazias ou ocultas sem fallback,
  logo de projeto e remoção, faixa com um só ícone ou nome maior que o viewport,
  fases de dois ciclos da animação, resize entre 375 e 2560 px e movimento
  reduzido. A verificação geométrica tolera somente o espaçamento normal de
  34 px entre itens, incluindo as emendas das sequências.
- [network.spec.ts](./network.spec.ts): bloqueio de rede, endpoints de auth e
  exclusão persistida no mock.
- [recovery.spec.ts](./recovery.spec.ts): recuperação de leitura e edição
  bloqueada enquanto uma gravação de visibilidade está pendente.
- [identity.spec.ts](./identity.spec.ts): redes e dados públicos da empresa,
  nomes completos das 27 UFs, build, ordem de criação, ícones junto aos rótulos
  e consulta CNPJ simulada.

## Evidências

Saídas ficam em [.artifacts/](./.artifacts/), incluindo o relatório estruturado
[report.json](./.artifacts/report.json). Falhas preservam trace e screenshot.
O teste responsivo de conhecimentos salva e anexa quatro exemplos mesmo quando
passa: `knowledge-list-1440.png`, `knowledge-modal-1440.png`,
`knowledge-list-375.png` e `knowledge-modal-375.png`, dentro da pasta de resultado
desse teste. As capturas mostram a versão local servida no momento da execução.
