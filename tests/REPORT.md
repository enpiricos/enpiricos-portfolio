# Validação E2E — atualizada em 28/11/2026

## Faixa ampliada e timeline em linha única — 28/11/2026

- Novo pedido substitui a grade de períodos: todos os marcos em uma única linha, sem scroll nem corte. Período e resumo selecionados aparecem abaixo; controle nativo oferece acesso confortável no celular, sem depender de alvos pequenos. Sem alteração de RPC/RLS/dados reais.
- Clientes: largura útil inteira da seção, título centralizado, degradês laterais que não interceptam ponteiro e botão de pausa por ícone com nome acessível. Preservados hover/foco, cor, movimento reduzido e permissão explícita de links. **24/24 em39,2s**, serial4240/um worker/trace off, zero skipped/flaky/unexpected ([relatório](./.artifacts/clients-wide-4240/report.json)). Capturas375/1920 revisadas pelo main, inclusive degradês. Nenhum outro Vite simultâneo.
- Timeline: **31/31 em47,7s**, serial4242/um worker/trace off, zero skipped/flaky/unexpected ([relatório](./.artifacts/single-line-4242/report.json)). Trilho único com11/20 períodos em320/375/768/1440/1920 e caso denso40, datas14px em duas linhas por marco quando há72px disponíveis, clique/teclado/seleção nativa44px, painel/resumo220 literal e privacidade/total preservados. Capturas11marcos375/1440 revisadas pelo main. Evidências foram movidas após encerramento da pasta inicial timeline-single-row-4242 para single-line-4242; outputDir histórico do JSON conserva o caminho original, os arquivos finais estão sob results/. Nenhuma edição de fonte durante a suíte. Build/TypeScript aprovados,558,70kB/189,48gzip com aviso>500kB mantido. Regressão4250 com38 cenários em andamento, sem publicação desta alteração ainda.
- CI integral de0978181 posteriormente concluído:392/399 passaram,7 falhas; instalação/build/banco passaram (run46196423185/job141138524552). Seis testes legados contavam as cópias do carrossel como novos clientes; o teste de ícones usava evaluateAll antes de aguardar o editor assíncrono (zero rótulos). Agora aguarda dialog/segundo heading e mede originais acessíveis, ciclo/cobertura/clip separadamente, preservando dimensões22px, foco e ausência de overflow. Validação destes ajustes e da timeline em andamento. Não equivale a CI aprovado nem publicação desta alteração.
- Regressão final: **38/38 em65,7s**, serial4250/um worker/trace off/HMRfalse, zero skipped/flaky/unexpected ([relatório](./.artifacts/final-refinements-4250/report.json)). Suítes completas:22 experiências,7 identidade,3 polish e6 responsividade320–1920. Rótulos22px/inside/todas as abas preservados; largura útil inteira, originais acessíveis, clip/ciclos/cobertura e ausência de overflowbody conferidos. Duas preparatórias encerraram antes de iniciar casos: cwd implícito da configuração ignorada e concatenação de webServers por defineConfig(base,override). Corrigidos só os artefatos temporários para raiz absoluta e um único servidor; timeouts/asserções/fontes mantidos. [Primeiro erro](./.artifacts/final-refinements-4250/startup-error-report.json) e [segundo erro](./.artifacts/final-refinements-4250/startup-error-merged-config-report.json) preservados.
- Total desta alteração: **93 E2E distintos em três execuções seriais24+31+38**, não uma execução integral de CI. Main conferiu diretamente os três JSONs e as capturas de clientes/timeline. Build/TypeScript fonte/testes aprovados, sem dependências/migrations novas e sem gravações reais. Envio/publicação desta alteração ainda por confirmar.

## Logos proporcionais, clientes em carrossel e timeline sem rolagem — 28/11/2026

- Timeline: **29/29 em35,8s**, execução serial4242/um worker/trace off ([relatório](./.artifacts/timeline-wrap-4242/report.json)). Onze e20 períodos em320/375/768/1440/1920px, todos na área central em linhas responsivas, sem scroll horizontal nem corte. Anos/resumo220, texto literal, total independente e privacidade preservados. Capturas375/1440 revisadas também pelo main.
- Clientes: **19/19 em33,9s**, execução serial4240/um worker/trace off ([relatório](./.artifacts/clients-carousel-4240/report.json)). Faixa contínua com poucas/muitas logos e resize; preto e branco/cor no hover; pausa na seção, foco, toque, redução de movimento e botão manual. Links só com allow_click estritamente true e URL HTTP(S) válida, inclusive na cópia visível do loop; cópias sem navegação duplicada por Tab/leitor de tela. Save confirma o booleano retornado e mantém draft em erro. Corrigido na revisão: foco no botão não pode bloquear a retomada por Space/Enter. Capturas375/1920 com marcas sintéticas revisadas; apresentação das marcas reais depende da conferência publicada.
- Projetos: **19/19 em26,9s** na repetição integral final4241/um worker/trace off ([relatório](./.artifacts/project-logos-4241/final/report.json)). Ícones das tecnologias24/22px, faixa de Conhecimentos32px inalterada. Principal quadrada56/48px, horizontal proporcional até180px/altura64 ou52px e símbolo fallback44/36px. PNG/SVG, margem transparente/branca, fundo colorido, CORS negado, cache, troca/upload/erro, ordenação e centralização/lista/grid320–1920px. Primeira rodada18/19: a simulação CORS não identificava requisição pelo header esperado; substituída por origem explicitamente incompatível, sem mudança no componente. Capturas375/1440 e lista320 revisadas pelo main. As imagens originais não são regravadas ou recoloridas pela análise de margens.
- **8/8 PostgreSQL/PGlite,72 asserções**, incluindo cliente criado antes da nova migração, booleano default false/not null, reaplicação sem reativar ou perder dados e RLS. Não comprova ativação remota. Build da aplicação e TypeScript fonte/testes aprovados; aviso não bloqueante556,73kB/188,92kB gzip mantido. Diagnósticos e diff check sem erros. Auth/REST/storage simulados, rede externa bloqueada nos E2E; toque emulado não equivale a dispositivo físico.
- CI anterior9af4859: build/banco passaram,328 E2E passaram e3 falharam. Log conferido: role=status global confundia live region com toast; teste de apresentação incluía consulta isolada process_steps; intercept genérico de falha podia atingir a consulta errada. Testes ajustados para o toast e a consulta de apresentação, mantendo prova de falha simulada e regra fail-closed. Validação das regressões atuais ainda pendente; não declarar o CI anterior aprovado.
- HTTPS investigado sem contornar TLS nem alterar infraestrutura: Schannel/OpenSSL validaram os três hosts e Edge novo terminou secure, sem conteúdo misto. Emissão pública atual, não Fortinet nesta amostra. O aviso do perfil habitual do usuário não foi reproduzido e sua causa continua não confirmada; [diagnóstico e fontes](../docs/HTTPS_DIAGNOSTIC.md).
- Conhecimentos: **32/32 em52,4s**, execução serial4243/um worker/trace off,17 novos e15 legados de deduplicação no mesmo runner. Dados atualizados antes de abrir Novo/Editar projeto/conhecimento, cadastrados pesquisáveis incluindo ocultos e selos de ícones usados; aliases/legado/trim, dados adicionados em outra aba, erro HTTP/resposta200 malformada e retry, autorização, ausência de gravação antecipada, nomes distintos com ícones compartilhados e preservação do bloqueio de duplicados. Consulta pública/RLS e catálogo167 preservados. Nenhum cadastro real alterado.
- Regressões integradas finais: **87/87 em3,0min**, serial4244/um worker/trace off ([relatório FINAL](./.artifacts/regressions-4244/FINAL-report.json)). Seleção conferida com --list:17 admin,16 clientes,7 seção global,6 centralização,4 layouts,2 stacks,3 polish,17 conhecimentos novos e15 deduplicação. A primeira rodada51 teve47pass/4fail;4 layouts separados passaram. As quatro falhas eram reais de restauração de foco: o carregamento desabilitava o acionador antes de o Modal capturá-lo. Corrigido capturando antes de run, mantendo no retry e passando prop opcional ao Modal; efeito de foco e comportamento dos demais managers preservados. X/Escape/backdrop e foco original agora passaram sem relaxar assertivas. Testes de retry próprios também verificam o acionador original.
- Total local final: **154 E2E distintos em quatro execuções seriais**, não uma execução integral de todo o repositório. Os32 conhecimentos da preparatória estão incluídos nos87, não somados novamente. Build final após o fix de foco, TypeScript fonte/testes e diff check aprovados;556,75kB/188,93kB gzip, aviso>500kB mantido. Oito testes PostgreSQL/PGlite/72 asserções. Envio ao Git e publicação ainda por conferir; não atribuir os resultados locais à produção.

Publicação/ativação posteriormente confirmadas em `0978181`: Vercel sucesso, domínio no build `1795904619 · 0978181` de `2026-11-28T22:23:39.246Z`; Supabase Preview sucesso e allow_click real HTTP200. Os dois clientes existentes mantêm false e nenhum link, sem edição de registros. Chromium estrito no site real confirmou grid1/2/3/4/4, logos proporcionais e tecnologias22/24, centralização e zero overflow em375/768/1280/1440/1920. Os11 marcos estão contidos, sem barra horizontal, com scrollWidth=clientWidth e overflow visible; total independente preservado. Carrossel real em dois ciclos pausa no hover; logo em hover foi observada com grayscale(0) após a transição. Capturas reais mobile/desktop revisadas. Visitante não recebe controles ao forjar edit=layout. Sem login/gravação de dados reais; [relatório público final](./.artifacts/published-portfolio-refinement/report.json). Verify integral do GitHub ainda em execução nessa leitura; instalação limpa/build/banco já passaram, sem confundir com as rodadas locais.

## Logos menores, timeline e processos — 28/11/2026

- **11/11 cenários integrados** em40,8s, porta4221/um worker/trace off ([relatório final](./.artifacts/project-experience-polish-4221/final-report.json)). Logos principais48px desktop/40px mobile e símbolo20px; tecnologias32px preservadas. Timeline cronológica, resumo até220 caracteres sem cortar pares Unicode, expansão nativa por teclado e HTML literal seguro. Todas ocultas mantêm somente total, sem detalhes privados. Página320/375/768/1024/1440/1920px sem cortes; ordem das seções preservada. Rodada inicial9/9 passou antes da integração de processos, não somada ao total distinto.
- **5/5 processos** em33,7s na execução final ([relatório](./.artifacts/process-4220/report.json)), porta4220/um worker:375/768/1440px em1/2/4 colunas, quatro fases/entregas, textos do admin salvos/reabertos/recarregados, HTML literal e ordem DOM/menu/kicker. O componente recebe id explícito para a ordenação do React, não apenas no elemento DOM. Rodada anterior5/5 em31,6s; não somada ao total distinto. Capturas das três larguras revisadas.
- Total16 cenários distintos em duas execuções, não suíte integral. Build e TypeScript fonte/testes aprovados; diagnósticos sem erros. Aviso não bloqueante536,98kB/182,69kB gzip mantido. Sem migration, chamada de gravação remota ou dados fictícios em produção. Publicação por conferir.
- Foi pedida confirmação não bloqueante para o trecho ambíguo sobre experiências ocultas. Sem resposta, preservada a privacidade e a regra anterior: só detalhes publicados entram na timeline, mas ocultos continuam no total.

Publicação posteriormente confirmada no commit `e210af4`: Vercel sucesso, domínio/alias no build `1795887213 · e210af4`, builtAt `2026-11-28T17:33:33.253Z`. Chromium real em375/768/1440px confirmou logos40/40/48px, processos1/2/4 colunas e nenhum overflow; captura real desktop revisada. Nenhum login/escrita remota. No site consultado, total visível e nenhuma entrada publicada na timeline; dados ocultos continuam privados. Verify e Supabase Preview atuais ainda em execução nesta conferência. Checks do commit anterior14336bf já concluíram com sucesso.

## Grid ampliado, mobile, logos e total de experiência independente — 28/11/2026

- **28/28 cenários em execução final**, porta4212/um worker,8,1min ([relatório](./.artifacts/experience-total-4212/report.json)):22 de experiências (incluindo helpers) e6 da página completa em320/375/768/1024/1440/1920px. Ocultar preserva total/reload/menu sem exibir detalhes; excluir remove período; soma sem duplicar sobreposições; RPC ausente/inválido não libera dados privados. Campos, falhas/retry/foco, datas e CRUD375/1440px preservados. Layout completo testado com sete projetos, clientes e conteúdo longo, sem cortes; menu mobile44px funcional. Capturas375/1440/1920 revisadas.
- Clientes: **2/2 novos responsivos** em198,8s ([relatório](./.artifacts/clients-compact-4211/focused-report.json)) e **14/14 regressões** em217,3s ([relatório](./.artifacts/clients-compact-4211/regression-report.json)). Cards/heading/logo menores, proporções/transparência, texto integral e ações44px. Verificados320/375/480/768/1440/1920px. Rodada preparatória não executou testes por parêntese incorreto no spec, corrigido; uma checagem de imagem tratava seu recorte natural como overflow de texto e foi corrigida sem flexibilizar texto/geometria.
- Regressão projetos/ordem:16 cenários validados em duas rodadas. Primeira15/16 em6,2min ([relatório](./.artifacts/responsive-regression-4213/report.json)); fluxo375px excedeu60s durante reload. Reteste específico com prazo120s/tracing desativado passou em25,6s total ([relatório](./.artifacts/responsive-regression-4213/mobile-retest.json)). Não afirmar uma execução integral16/16. Seleção múltipla/reload, logos públicas, stacks legadas e ordem DOM/menu preservados.
- Projetos:20 cenários de layout aprovados e5/5 de logos em rodada separada ([relatório de logos](./.artifacts/project-collection-own/knowledge-report.json),51s), porta4210/um worker. Sete cartões em375/768/1280/1440/1920px,1/2/3/4 colunas, largura da seção, alturas iguais, títulos/categorias/stacks extensos, foco/links, logos transparentes32px, uploads decodificados/contain, precedência do cadastro, legados/desconhecidos e falha de imagem sem texto visual. Capturas mobile/desktop revisadas. Um cenário preparatório1280px excedeu60s durante captura; validação final sem tracing e prazo maior manteve as asserções geométricas e tolerâncias.
- Total local:85 cenários distintos em rodadas separadas; não uma execução integral da suíte completa.
- **5/5 testes PostgreSQL/PGlite,42 asserções**, incluindo RPC só escalar, anon/autenticado, detalhes ocultos ainda protegidos por RLS, duplicados/contidos/adjacentes/lacunas/bissexto/atual/futuro/exclusão e reaplicação preservando dados. Build e TypeScript fonte/testes aprovados; diagnósticos sem erros. Aviso não bloqueante de chunk534,86kB/181,93kB gzip mantido.
- Auth/REST/storage simulados, rede externa bloqueada nos testes. Nenhum dado fictício, SQL manual ou escrita em produção. Publicação e disponibilidade remota da função nova ainda por confirmar; resultado do PGlite não comprova migração remota.

Publicação/ativação posteriormente confirmadas: commit `14336bf`, Vercel e Supabase Preview sucesso; domínio/alias no build `1795886463 · 14336bf`, builtAt `2026-11-28T17:21:03.996Z`. Após concluir o check, RPC pública real retornou200 e um inteiro (antes da conclusão ainda indisponível). Chromium com layout grid já salvo confirmou1/2/3/4/4 colunas em375/768/1280/1440/1920px,11 logos, ausência de texto visual nas stacks e de overflow horizontal. Sem login/escrita remota ou mudanças de preferência; nenhuma migração manual necessária. Verify integral do GitHub ainda em execução na conferência, separado dos85 cenários locais.

## Clientes, experiências e ordenação — 28/11/2026

- Clientes: **14/14 aprovados na execução integral final**, 232s, porta4202/um worker ([relatório](./.artifacts/clients-4202/report-final.json)). CRUD em375/1440px, visibilidade/reload/público, logo/upload, links seguros, campos obrigatórios, tabela ausente, falhas/repetição e confirmação de exclusão. Primeira rodada13/14 encontrou perda real de foco ao desabilitar controles; corrigido e coberto por foco no Salvar e Escape após erro. Capturas finais revisadas.
- Experiências: **20 cenários distintos aprovados em rodadas separadas**, porta4203/um worker. Primeira rodada17/19; os dois CRUDs375/1440px excederam60s e passaram com esperas explícitas e prazo ampliado ([reteste2/2](./.artifacts/experience-4203/crud-final-report.json),65,9s). Novo cenário de foco após erro mais dois relacionados passaram3/3 em102,7s ([relatório](./.artifacts/experience-4203/focus-final-report.json)). Não afirmar uma execução integral20/20. Cobertura inclui datas/leap day, trabalhos atuais, sobreposições/lacunas, ocultos, inválidos/futuros, CRUD, rascunho/retry e Escape. Capturas375/1440 revisadas.
- Ordem: **7/7** em42,7s ([relatório](./.artifacts/site-order-report.json)) e **2/2** integrados em51,2s ([relatório](./.artifacts/site-order-integrated-report.json)), porta4201. Ordem real do DOM/menu com clientes/experiências em375/1000px, projetos/ocultos/novos, metadados independentes de textos, falha/retry e compatibilidade com banco sem colunas.
- Regressões: oito cenários validados em duas rodadas, porta4204:7/8 na primeira e reteste1/1 aprovado em45,6s ([relatório](./.artifacts/engagement-regression-retest-report.json)). O fluxo longo1440px ultrapassou60s na primeira execução. Login/sessão, textos/erro, conhecimentos aleatórios, controle global de projetos e título/layout preservados.
- Total: **51 cenários distintos em rodadas separadas**, Auth/REST/storage simulados, rede externa bloqueada. Nenhum cadastro fictício em produção. **4/4 testes PostgreSQL/PGlite**,32 asserções, incluindo RLS anon/autenticado/admin, checks, inicialização e reexecução preservando dados/ordens. Build final e TypeScript fonte/testes aprovados; aviso não bloqueante de chunk534,31kB/181,70kB gzip mantido. Diagnósticos sem erros.
- Antes do push, schema anterior de título/layout respondeu200; verify e Supabase Preview de d0cf7b0 concluíram com sucesso. Estrutura nova ainda retornava400/42703 e404/PGRST205. Publicação/ativação desta entrega serão verificadas separadamente, após o check Supabase; o teste PGlite não comprova banco remoto.

Publicação/ativação posteriormente confirmadas no commit `4b74010`: Vercel e Supabase Preview concluíram com sucesso. Domínio e alias servem `Build 1795884256 · 4b74010`, builtAt `2026-11-28T16:44:16.275Z`. Consultas reais somente leitura confirmaram HTTP200 nas duas tabelas e arrays de ordem; nenhuma aplicação manual de SQL necessária. Chromium sem ignorar TLS confirmou login, sete projetos existentes e quatro recursos novos no JS servido. Nenhum login/escrita real; coleções públicas novas vazias, sem dados fictícios. Verify integral do GitHub ainda em execução nessa consulta; instalação limpa/build/testes de banco do CI já aprovados.

## Disposição de projetos e título da aba — 28/11/2026

- **6/6** cenários de configurações em 75,6s, porta4197: [relatório](./.artifacts/site-presentation-verified-report.json). Salvar/reabrir/reload/público/login em375/1440px, título independente do H1, limpeza/default, conteúdo/visibilidade preservados, falha/repetição, texto HTML literal e compatibilidade com banco sem colunas novas. Capturas mobile/desktop revisadas. Rodada preparatória interrompida após nome acessível do select incorporar ajuda; corrigido com aria-label/aria-describedby.
- **16/16** cenários de projetos na rodada final, porta4198: [relatório](./.artifacts/project-layout-4198/report.json). Lista/blocos em375/768/1440px, breakpoint999/1000px, todas as fileiras com mesma altura em grid, nomes/categorias/stacks longos, logos decodificadas, links únicos/foco, JSON/legado, ocultos/vazio/visibilidade global e defaults. Capturas revisadas; títulos usam largura disponível no celular.
- **13/13** regressões, porta4199: [relatório](./.artifacts/presentation-regression-report.json). Controle global, estados de configuração pendente/ausente/erro/nulo, tecnologias múltiplas, falha/rascunho, upload/remoção de logo e campos com ícones.
- **3/3** testes de banco/PGlite aprovados: versões únicas, inicialização vazia, defaults, checks do layout e tamanho do título, reexecução sem sobrescrever conteúdo ou configuração. Não equivalem à aplicação no Supabase real.
- Build e TypeScript dos testes aprovados; aviso de chunk527,23kB não ocultado. Consulta pública real retornou42703 para as colunas novas: é necessário aplicar somente [a nova migração](../supabase/migrations/20261128000100_site_presentation.sql). Nenhuma gravação/migration remota executada nesta validação.

CI anterior `21d99ed`: **125/126** E2E aprovados; única falha de precisão geométrica na faixa Linux (32.0009765625px). O teste do catálogo agora exige CSS32px exato e tolera menos de0,05px na bounding box transformada. Reteste focado **3/3 aprovado em1,9min**, porta4200 ([relatório](./.artifacts/catalog-subpixel-report.json)). Total atual38 E2E focados em quatro execuções e3 testes PGlite, não uma execução integral. Não declarar o CI anterior inteiramente aprovado.

Publicação do código confirmada em `d0cf7b0`: Vercel sucesso; domínio/alias no build `1795881908 · d0cf7b0` de `2026-11-28T16:05:08.833Z`. Chromium real confirmou título padrão,7 cartões em lista, login e novos controles no JS servido, sem autenticação/escrita remota. Consulta ao schema continua400/42703: **migração de produção pendente**, logo o novo salvamento ainda depende dessa etapa. Verify/Supabase Preview em andamento nessa consulta.

## Conhecimentos: ordem aleatória e prevenção de duplicados — 28/11/2026

- Deduplicação: **15/15 aprovados em 97,9s**, porta 4195, um worker; [relatório final](./.artifacts/knowledge-duplicates-4195/final-report.json). Inclui aliases, trim/caixa/acentos, ocultos, ícones sem nome, fallback legado, ID próprio, C++/C#, nomes distintos com símbolo compartilhado, duplicados antigos, consulta atualizada/erro/repetição, URL da imagem, propriedades herdadas e MIME inválido. Rodada anterior 14/14 aprovada antes de acrescentar o fallback legado.
- Aleatoriedade/regressões: **9/9 aprovados em 135,6s**, porta 4194; [relatório](./.artifacts/random-order-verified-report.json). Fisher–Yates com sorteios controlados sem alterar a origem; componente efetivamente embaralhado; cópias idênticas, resize/menu estáveis, reload sem perdas, ocultos ausentes, admin na ordem de criação, faixa contínua até 2560px/movimento reduzido e catálogo em 375/1440px. Rodada preparatória 2/3: seletor de teste procurava “Fechar menu”, corrigido para o toggle existente.
- Regressões de Conhecimentos: **7/7 aprovados**, porta 4196, [relatório](./.artifacts/knowledge-regression-report.json): edição com erro/repetição, categorias novas/legadas/vazias, upload/remoção por marca e visibilidade após salvar/reabrir/reload/público.
- Total: **31 testes focados em três execuções finais**, não uma suíte integral. Auth/REST/storage simulados e rede externa bloqueada; HMR local isolado nos testes novos. Build final e compilação TypeScript dos testes aprovados; aviso de chunk >500kB preservado. Diagnósticos do editor sem erros.
- Limites: bloqueio é preflight no painel, não transação/constraint contra escritas concorrentes ou API direta. Imagens identificadas pela URL, não por conteúdo binário. Sem migration nem exclusão de duplicados antigos. Push/publicação ainda por conferir.

O CI do commit anterior `bd3ab0b` concluiu verify e Supabase Preview com sucesso; isso não comprova a alteração atual.

Publicação posteriormente confirmada no commit `21d99ed`: Vercel sucesso e manifesto de domínio/alias no build `1795880280 · 21d99ed`, builtAt `2026-11-28T15:38:00.412Z`. Chromium real contou 73 itens e quatro cópias idênticas da sequência, observou outra ordem após reload com o mesmo conjunto e confirmou o bloqueio no JS servido. Sem login nem escrita remota. Verify e Supabase Preview ainda em andamento nesta consulta; não afirmar execução integral aprovada para esse commit.

## Integração e tecnologias múltiplas — 28/11/2026

Adicionada Categoria Integração no projeto e substituído o campo livre por seleção múltipla entre Conhecimentos cadastrados. Sem migration: nomes novos são serializados em JSON na coluna text existente, e o site formata essa representação; strings legadas são preservadas sem regravação se a seleção não mudar. Registros ocultos e somente com ícone também são opções. Tecnologias legadas continuam disponíveis até fechar o modal para permitir desfazer a desmarcação.

Build e TypeScript dos testes aprovados, mantendo o aviso não bloqueante de tamanho do chunk. Quatro regressões de categorias/legado/logo de projeto aprovadas em uma execução de 36,9s (porta 4193). Sete cenários específicos de seleção múltipla em validação (porta 4192). A primeira fixture precisou colocar o ID duplicado após o original para tornar a ordem determinística; a rodada seguinte detectou o desaparecimento da opção legada ao desmarcar, corrigido mantendo a opção durante a edição. Capturas em 375/1440 px revisadas visualmente, com checkboxes nativos de 20px, sem campos altos vazios ou overflow horizontal. Não houve alteração no banco real.

Rodada final concluída: **7/7 aprovados em 32,5s**, [project-technologies-verified-report.json](./.artifacts/project-technologies-verified-report.json). Inclui seleção/salvar/reabrir/reload/público em 375/1440px, valores legados preservados/removidos, possibilidade de desfazer a desmarcação, conhecimentos ocultos, duplicados e somente imagem, busca sem resultado, vazio, nomes com delimitadores e falha de gravação seguida de repetição. Total de 11 testes focados aprovados em duas execuções; publicação ainda em andamento.

Publicado posteriormente no commit `bd3ab0b`: Vercel sucesso; manifesto do domínio e alias confirma build `1795879254 · bd3ab0b`, builtAt `2026-11-28T15:20:54.974Z`. Chromium real abriu `/admin`, confirmou o build e conferiu o asset JS servido contendo categoria Integração, seletor múltiplo e busca de conhecimentos. Sem login/gravação real; edição validada com mock. Supabase Preview aprovado; verify ainda em andamento nesta consulta.

## Bio pública e catálogo — 28/11/2026

Oito cenários de Bio aprovados em uma rodada focada de 44,2s, porta 4189, um worker. Evidência: [about-bio-verified-final-report.json](./.artifacts/about-bio-verified-final-report.json). Cobrem salvar/reabrir/recarregar/exibir em 375/1440px, manutenção dos textos Sobre, quebras de linha, HTML exibido como texto, valores vazios/nulos, limpeza e falha de gravação com rascunho preservado. Capturas revisadas visualmente. O primeiro teste reproduziu os destaques fixos; rodadas intermediárias foram interrompidas para isolar HMR e corrigir o seletor da textarea para seu papel acessível textbox. Não representam execuções integrais da suíte.

Build e TypeScript dos testes aprovados após a correção da Bio. Nenhuma migration ou gravação em banco real. Catálogo ampliado e publicação ainda em validação.

O catálogo agora tem 167 opções, com busca por aliases/acentos e seis categorias adicionais de habilidades. Dois testes antigos de SVGs/Oracle e upload substituído por marca passaram em 23s totais; três cenários de categorias de Conhecimentos passaram em 46,3s. Build conjunto e TypeScript dos testes aprovados. O Vite avisa sobre chunk JS acima de 500kB (525,90kB, 179,05kB gzip); é um aviso de tamanho, não erro de build. A rodada específica das opções novas ainda precisa concluir.

Rodada final das opções novas concluída: **3/3 aprovados em 1,6min**, porta 4190, um worker. Cenários de 375px (42,1s), 1440px (46,8s) e helper (1,7s). Cobertura e inventário em [TECHNOLOGY_CATALOG.md](../docs/TECHNOLOGY_CATALOG.md). Capturas de seletor em ambas as larguras revisadas. Rodadas preparatórias corrigiram a ordenação lexicográfica da fixture, o label da prévia e frações de pixel do marquee animado. Total: 16 testes focados aprovados em rodadas separadas, não uma suíte integral local. Publicação ainda depende de conferência remota.

Publicação posteriormente confirmada no commit `e3baaa9`: Vercel sucesso; domínio e alias confirmam build `1795877414 · e3baaa9` e builtAt `2026-11-28T14:50:14.842Z`. Em Chromium real, somente leitura, a Bio do Sobre foi comparada à resposta pública do perfil: igualdade confirmada (198 caracteres) e zero destaques fixos. [Captura publicada](./.artifacts/published-about-bio.png) revisada. Verify e Supabase Preview ainda estavam em andamento nesta consulta; não houve login nem gravação de dados reais.

Confirmação posterior do commit anterior `ec74d70`: o job `140714328625` concluiu build, banco e **90/90 E2E** em uma execução de 3,6min. Esse resultado foi lido dos logs do GitHub Actions; não comprova as alterações atuais.

## Adendo: recuperação de senha no site e seção de projetos

### Correção posterior: compatibilidade com OTP implícito

O fluxo implícito oficial de Supabase Auth `GET /verify` emite AMR `otp` também para `type=recovery`. Os testes anteriores assumiam exclusivamente `recovery`, portanto os 74 aprovados não cobriam esse retorno real. A fixture agora inclui `session_id`, preserva-o no refresh e usa OTP por padrão para os links; há um caso explícito para a alternativa `recovery`.

O frontend aceita ambos os métodos apenas no contexto de recuperação iniciado por callback validado. Para retomada, exige mesmo usuário/SID, prazo de uma hora não renovado pelo reload e `getUser` bem-sucedido. Continuam as checagens de sessão e o cliente efêmero para gravar a senha da conta correta. Seis cenários focados passaram localmente (`otp-current-proof-report.json`), incluindo a aceitação e gravação com OTP. O teste inicial que registrou a rejeição teve HMR durante a alteração; não é uma reprodução anterior isolada.

O foco ampliado passou **14/14** (`auth-otp-focused-final-report.json`, aproximadamente 40s): inclui signup/SIGNED_IN com OTP sem conceder recovery, SID divergente no mesmo usuário, refresh com JWT diferente e SID preservado, prazo de uma hora e alternativa AMR `recovery`. Build, compilação dos testes e revisão estática sem novos erros.

Correção publicada no commit `bf7aee74f1d970170db42e018a1aa617d5fefda4`: Vercel sucesso; manifesto do domínio principal e do alias confirma SHA e builtAt `2026-11-27T19:42:14.318Z`. Verify/Supabase Preview desse novo commit ainda estavam em andamento. A confirmação do fluxo real com link novo depende do usuário; os testes não enviaram e-mail real nem alteraram a conta dele.

Fonte primária verificada: [Supabase Auth verify.go](https://github.com/supabase/auth/blob/master/internal/api/verify.go).

**Confirmação integral posterior em CI:** [GitHub Actions, run 46054918283](https://github.com/enpiricos/enpiricos-portfolio/actions/runs/46054918283/job/140694947273), commit `eca380efdb949ca139d55afff30b9b54c018b287`: instalação congelada, build, banco e **74/74 cenários E2E aprovados** em uma única execução (2,3min). Log verificado em 27/11/2026 às 19:14 UTC. Supabase Preview passou; Vercel falhou e os logs privados ainda são necessários. Aprovação do CI não equivale a publicação.

- Build TypeScript/Vite e compilação dos testes aprovados; três testes PGlite aprovados (14 asserções), incluindo preservação do novo controle global de projetos em reexecuções.
- Recuperação: 26/27 cenários aprovados na execução ampliada; o cenário restante detectou uma corrida real ao recarregar enquanto `getUser` estava pendente. A consulta de papel administrativo concluía antes e liberava o timeout de URL inválida. Corrigido para aguardar a validação Auth; reteste específico aprovado. Não equivale a uma única execução integral com 27 aprovados.
- O SDK real processa callbacks fictícios e todas as chamadas Auth são interceptadas. Inclui envio sem login, resposta genérica para endereço desconhecido, intervalo de reenvio, link inválido/expirado, confirmação/mínimo de senha, falhas com preservação do formulário, retomada validada e trocas de conta. Cliente efêmero impede que o PUT use a identidade de outra aba.
- Telas de solicitação e nova senha verificadas em 375 e 1440px, sem rolagem horizontal; capturas ficam em arquivos ignorados.
- Regressões: 41/47 aprovadas, incluindo os sete cenários da seção de projetos. Os seis cenários restantes excederam o orçamento global durante execução concorrente no Windows e passaram no reteste serial (6/6, aproximadamente 2,4min). O prazo global padrão foi ampliado de 30 para 60s, sem alterar os 5s das asserções. Os 74 cenários foram validados em rodadas separadas; não houve uma única execução integral local com 74 aprovados.
- Evidências locais: `tests/.artifacts/auth-recovery-4181-report.json`, `auth-recovery-4181-refresh-retest-report.json`, `auth-recovery-4181-visual-final-report.json`, `recovery-release-regressions-report.json` e `recovery-release-timeouts-retest-report.json`. A memória registra separadamente o estado do CI/deploy.
- Não houve envio de e-mail real nem mudança da senha de qualquer conta real nos testes. A configuração SMTP salva pelo usuário ainda precisa de teste de entrega pelo próprio site.

## Validação anterior de ícones e conteúdo

**40 cenários distintos validados com sucesso**, considerando o run completo e
os dois retestes focados após correções nos próprios testes. Não foi realizada
outra execução completa após esses dois ajustes.

| Execução | Resultado | Evidência |
| --- | --- | --- |
| Suíte completa, Chromium, 2 workers, sem retries | 38 passaram; 2 falharam; 0 ignorados; 4 min 32 s | [report.json](./.artifacts/report.json) |
| Reteste dos dois cenários corrigidos de identidade | 2 passaram; 0 falharam; 1 min 22 s | [identity-retest-report.json](./.artifacts/identity-retest-report.json) |
| TypeScript da configuração, fixtures e specs | Passou, sem diagnóstico | `bun node_modules/typescript/bin/tsc --project tests/tsconfig.json` |

As duas falhas do run completo eram de infraestrutura/asserção: o SDK remove
espaços da seleção `cnpj,state`, e as 27 navegações excederam o prazo total de
60 s no Windows. A comparação agora exige exatamente as duas colunas após
normalização. O cenário das 27 UFs tem orçamento total de 180 s; cada asserção
continua limitada a 5 s. Seu reteste passou em aproximadamente 80 s.

Os 34 cenários de admin, conhecimentos, público, rede e recuperação passaram
integralmente no run completo. Dos seis cenários de identidade, quatro passaram
no run completo e os dois restantes passaram no reteste. Foco após fechar modal,
imagens com `naturalWidth > 0`, bytes reais do upload e os limites geométricos da
faixa foram preservados.

O mock de storage extrai o arquivo multipart antes de servir a imagem. Para o
parser Bun, normaliza apenas o cabeçalho do campo de arquivo vazio enviado pelo
SDK; os bytes da imagem são preservados. O SVG Oracle é verificado como XML,
sem depender do estilo de aspas usado pelo Vite.

## Capturas atuais

Capturas locais, não versionadas, do mesmo teste responsivo aprovado,
inspecionadas visualmente. A suíte
bloqueia fontes externas e usa as fontes locais de fallback.

| Largura | Listagem | Modal |
| --- | --- | --- |
| Desktop, 1440 px | [knowledge-list-1440.png](./.artifacts/results/knowledge-picker-e-logos-c-2b518-em-desktop-tablet-e-celular-chromium/knowledge-list-1440.png) | [knowledge-modal-1440.png](./.artifacts/results/knowledge-picker-e-logos-c-2b518-em-desktop-tablet-e-celular-chromium/knowledge-modal-1440.png) |
| Celular, 375 px | [knowledge-list-375.png](./.artifacts/results/knowledge-picker-e-logos-c-2b518-em-desktop-tablet-e-celular-chromium/knowledge-list-375.png) | [knowledge-modal-375.png](./.artifacts/results/knowledge-picker-e-logos-c-2b518-em-desktop-tablet-e-celular-chromium/knowledge-modal-375.png) |

## Reprodução

```sh
bun x --bun playwright test
```

Comando usado no reteste, preservando as evidências do run completo:

```powershell
$env:PLAYWRIGHT_JSON_OUTPUT_FILE = 'tests/.artifacts/identity-retest-report.json'
bun x --bun playwright test tests/identity.spec.ts --grep 'público usa logos|as 27 UFs' --output tests/.artifacts/identity-retest-results --reporter=list,json
```

O servidor foi iniciado somente em `127.0.0.1:4178`, com URL Supabase fictícia e
`fake-key`. Auth, REST e storage foram interceptados no contexto do navegador;
requisições Supabase reais e rede externa foram bloqueadas. Nenhuma credencial
real ou banco real foi usado durante a execução dos testes. Este relatório não
é uma confirmação de publicação.

A infraestrutura de testes fica em [tests/](./) e na
[configuração Playwright](../playwright.config.ts). Os cenários de identidade e
recuperação adicionados durante a correção foram incluídos na validação.

## Ícones transparentes, categorias e build compacto — 27/11/2026

- Build TypeScript/Vite e checagem TypeScript dos testes aprovados. Diagnósticos do editor sem erros nos componentes alterados.
- Categorias: seis cenários aprovados em 1,1 min, porta 4185. Cobrem os dois selects, criação/defaults, gravação/reload, valores antigos personalizados/vazios e opções já cadastradas sem duplicatas. O teste isola o websocket local de HMR para impedir recarga do formulário por gravações concorrentes de artefatos.
- Ícones: quatro cenários aprovados na rodada final em 63,3s, porta 4186, um worker. Seletor, prévia, listagem e faixa em 375/1440 px; fundos transparentes, paths/cores originais, contraste das marcas claras, upload realmente decodificado e contain. Evidência local: [verified-report.json](./.artifacts/icon-surfaces-4186/verified-report.json).
- Build: dois cenários focados aprovados, verificando identidade comum no site/login/todas as abas do admin e layout sem quebra/overflow em 375 px. Formato estrito: número de build e SHA de sete caracteres, sem versão semântica nem data.
- Capturas de ícones no seletor/listagem mobile e build mobile revisadas visualmente. Rodadas iniciais dos testes novos exigiram corrigir uma asserção de cor do Bun e isolar recargas HMR; resultados finais acima não representam uma única execução integral de toda a suíte.
- Regressão de logo de projeto com o novo select: upload, salvar, listagem, editor, reload, público e remoção aprovados em 13,5s (16,7s total), porta 4187. Capturas desktop do seletor e da faixa também revisadas visualmente.
- Auth, REST e storage continuam simulados; nenhum dado ou credencial real utilizado nesses testes. Publicação desta alteração ainda depende da confirmação do novo SHA no manifesto remoto.

Publicação posteriormente confirmada: commit `ec74d70`, Vercel e Supabase Preview aprovados; domínio e alias retornam `Build 1795809733 · ec74d70`, builtAt `2026-11-27T20:02:13.075Z`. O DOM público também confirmou o identificador compacto e fundos transparentes das dez marcas. A suíte integral verify deste commit ainda estava em andamento nesta consulta; não confundir o resultado dos testes focados com o run integral.

Conferência adicional somente leitura em Chromium real na produção: os dez ícones medem 32×32 px e têm fundo transparente; nenhuma requisição falhou. [Captura da faixa publicada](./.artifacts/published-icons-ec74d70.png) revisada visualmente, sem placas pretas. Não houve login nem alteração de dados reais.

## Organização visual, processos e timeline horizontal — 28/11/2026

- Requisito reiterado: ícone principal menor (44px desktop/36px mobile, tecnologias32px), última fileira dos projetos centralizada, processos totalmente editáveis e arraste no site/painel em vez de botões subir/descer. Timeline horizontal quando todas as experiências estiverem ocultas, com anos e resumo de até220 caracteres da descrição conforme pedido explícito posterior. Cartões completos/empresa/cargo/datas exatas continuam protegidos pela RLS; RPC retorna somente períodos e resumo limitado. Texto sempre renderizado literalmente pelo React.
- Centralização: [59/59](./.artifacts/project-centering-4230/report.json) em395,6s antes da redução adicional; [9/9 finais](./.artifacts/project-centering-4230/final-44-36-report.json) em18,4s após44/36. Matriz1/2/3/4 colunas,1–8 cards,375/768/1280/1440/1920, títulos/logos/tecnologias/altura/DOM, grid editável e pointer na última fileira deslocada. Preparatória pósredução8/9: gesto de teste não cruzava o midpoint do alvo, ajustado para75% da altura; nenhuma correção de produto nessa repetição.
- Processos: [24/24 integrais finais](./.artifacts/process-4232-final/report.json) em41s. CRUD/ordem/visibilidade/ícones/limites/vazio/normalização, salvar/reload/público, erro e resposta divergente, troca de aba conservando rascunho, beforeunload, isolamento dos campos em relação a Textos do site. Preparatória22/24 contou trilhas0px colapsadas do auto-fit; asserção corrigida para trilhas efetivas, mantendo geometria de largura. Capturas375/768/1440 revisadas.
- Editor visual: [25/25 integrais finais](./.artifacts/visual-layout-4233-final/report.json) em53,8s. Visitante/query forjada/usuário comum não recebem alças nem toolbar; usuário/papel validados; preservar slots ocultos, salvar/descartar, falha/rascunho/repetição, pointer/teclado, Auth500 transitório, logout e CAS em duas abas após preflight. PATCH compara atomicamente os arrays PostgreSQL originais, impedindo sobrescrever uma ordem concorrente. Capturas375/1440 revisadas.
- Timeline horizontal: primeira16/16 em16,6s; após distribuir poucos marcos pela faixa desktop com flex-grow1, [16/16 integrais finais](./.artifacts/experience-milestones-4234/report-final.json) em52,3s,375/1440px. Resumo de220 caracteres Unicode, texto/markup literal, fallback sem total falso, ocultos resumidos e publicados com timeline vertical, privacidade e scroll por teclado. Capturas finais mobile/desktop revisadas, sem overflow da página.
- Componente de arraste:13/13 em14s em execução integral serial4231, incluindo nested sem escapar da coleção, midpoint/sem oscilação, mouse/touch CDP, autoscroll nas duas bordas, teclado/foco/cancelamento/coleção controlada e swipe nativo fora da alça. Evidência é o terminal da sessão6308/exit0, reporter=list, sem JSON gerado nessa execução. Não equivale a dispositivo físico nem escrita real no banco.
- Regressão integrada: [ordem/logos15/15](./.artifacts/order-drag-4235/report.json) em89s e [experiências5/5](./.artifacts/order-drag-4235/experience-report.json) em36,5s. Sem falhas, skips ou retries nas duas execuções, worker1/traceoff/4235; payloads de ordenação/ocultos, reload/menu/DOM, logo, tempo total e allhidden resumido preservados.
- Suites em portas próprias com um worker e trace desligado; primeiras tentativas simultâneas foram interrompidas após travamento dos servidores Vite compartilhando cache. Resultados finais são execuções serializadas independentes, não uma única suíte integral de todo o repositório. Auth/REST/storage simulados e rede externa bloqueada.
- Build e TypeScript fonte/testes aprovados; bundle551,92kB/187,42gzip, aviso não bloqueante>500kB. Diagnósticos do editor sem erros. Banco local PGlite:7/7 testes e66 asserções, incluindo defaults, reexecução, RLS, total e novo RPC/resumo. Publicação e demais regressões ainda em conferência.

Publicação posteriormente confirmada no commit `9af485975fd52612709706a33ed1ac2b1462b355`, main remoto igual após push enpiricos. Vercel e Supabase Preview aprovados; build real `1795896415 · 9af4859` em enpiricos.com.br, builtAt `2026-11-28T20:06:55.143Z`. Conferência anônima real: schema process_steps200/4etapas, RPC milestones200/11períodos e somente anos/current/summary; resumos atuais0 porque as descrições estão vazias. Grid375/768/1280/1440/1920 em1/2/3/4/4, logos36/36/44/44/44, centralização e ausência de overflow confirmadas; query edit=layout sem alças para visitante. [Relatório público](./.artifacts/published-site-editor/report.json) e capturas desktop/mobile revisados. Sem login nem escrita de cadastros reais. Verify integral do GitHub ainda em execução na última consulta; não afirmar aprovação dessa suíte a partir das rodadas focadas.
