# Memória do projeto — enpiricos-portfolio

Atualizada em: 2026-11-28.

## Como usar

Esta memória registra os pedidos do usuário e evita que precisem ser repetidos. Não é uma lista de funcionalidades concluídas. Verifique o código, os testes e a versão publicada antes de afirmar que algo foi corrigido. Atualize o estado com evidências após cada trabalho relevante.

## Contexto

- Portfólio público: https://www.enpiricos.com.br/; administração em `/admin`.
- Projeto React, TypeScript, Vite, Bun, Supabase e Vercel.
- Comunicação em português, objetiva. O usuário está frustrado com pedidos repetidos, ícones incorretos e builds quebrados.
- Prioridade: corrigir os problemas reais e validar, sem promessas de conclusão não comprovadas.

## Requisitos já pedidos — preservar

### Conhecimentos e ícones

- Seletor visual de ícones: mostrar os desenhos, não apenas nomes em um select.
- Incluir marcas de tecnologia reconhecíveis, como Vite, Node.js, Oracle, React, TypeScript, Supabase, Docker, Git, Figma e PostgreSQL.
- Permitir upload de imagem/logo e cadastro somente com ícone, sem nome obrigatório.
- Não pedir ordem no modal: usar ordem de criação.
- Seletor deve caber no modal, sem sobreposição nem rolagem horizontal; ícones com bom contraste e tamanho consistente.
- Mostrar o ícone/logo correto e centralizado na listagem administrativa, no seletor e na faixa pública.
- Selecionar um ícone da biblioteca deve permitir substituir uma imagem enviada anteriormente.
- Faixa pública deve passar continuamente, sem acabar ou deixar lacunas.
- Controle de visibilidade deve ser legível e funcional. O usuário relatou repetidamente que “Mostrar na faixa do site”, “Visível no site” e “Publicar no site” aparecem como campos quebrados e não deixam claro seu efeito.
- Permitir alternar visibilidade na listagem e manter estado consistente com o editor e o site após salvar/recarregar.

### Modais, campos e avisos

- Todos os modais devem ter botão de fechar e fechar ao clicar fora.
- Ícones junto dos campos, inclusive categoria, e-mail, telefone e redes sociais; não flutuando em outra linha.
- Usar logos reais das redes sociais, especialmente LinkedIn e WhatsApp, e não símbolos genéricos que tentem representá-las.
- Aumentar a legibilidade e o tamanho dos ícones no admin, modais e rodapé público.
- Aplicar máscaras aos campos apropriados, como CNPJ, telefone e CEP.
- Empresa: CNPJ primeiro; consulta deve preencher os dados da empresa.
- Alertas em toast, com desaparecimento automático; não como mensagens permanentes na página.
- Falha ao salvar não pode parecer sucesso nem descartar silenciosamente as alterações.

### Site público, perfis e projetos

- Remover o texto fixo “Engenheiro de software · Rio de Janeiro” e o ponto azul acima do título/abaixo da logo.
- Dados da empresa no site: apenas CNPJ e estado por extenso, com frase como “De Goiás para o mundo!” ao lado do CNPJ. Demais informações empresariais apenas no admin.
- Manter empresa, desenvolvedor e textos do site separados.
- A Bio de Desenvolvedor deve aparecer na seção Sobre da página principal, preservando quebras de linha. Textos adicionais de Sobre continuam separados em Textos do site. Não recolocar os destaques fixos “Produto digital”, “Arquitetura” e “Experiências web”.
- Rodapé com logos reais de Instagram, LinkedIn, GitHub e demais redes configuradas.
- Projetos devem permitir upload, edição e exibição de logo.
- Categoria de projetos deve oferecer Integração. Tecnologias deve permitir selecionar várias opções dos conhecimentos cadastrados, não um campo livre nem a biblioteca inteira de ícones; preservar tecnologias antigas ao editar.
- Visibilidade dos projetos precisa funcionar; uma lista publicada vazia não deve ressuscitar projetos de demonstração.
- Versão deve identificar o build realmente publicado, ficar acessível em todas as páginas e também junto de Sair no admin. Não usar versão estática que não identifica o build.

## Regressões mais recentes — corrigidas e cobertas por testes

- O checkbox alto/vazio foi substituído por switch com estado e explicação; validado no editor, lista e público.
- Logos dos conhecimentos centralizadas na listagem; verificação geométrica e capturas em desktop/celular.
- Consulta pública passa a carregar e renderizar a marca/imagem gravada; testes verificam o SVG e a imagem efetivamente decodificada.
- Não assumir que esses problemas são cache ou deploy antigo: investigar o código e o build servido.

## Histórico técnico relevante — conferir antes de reutilizar conclusões

- Houve erro PGRST205 para `company_profile`, `developer_profile` e `site_content`. O usuário informou que executou todas as migrations e o erro parou. Não pedir indiscriminadamente para executá-las de novo.
- Houve build quebrado por imports Font Awesome sem dependências e depois por `__APP_VERSION__` sem declaração reconhecida pelo TypeScript. Validar dependências, lockfile, declaração e configuração de build juntos.
- Investigar seleções de colunas do Supabase: leitura pública precisa incluir `icon_name`, `icon_url` e `logo_url` para renderizar os valores gravados.
- Investigar CSS genérico de inputs com `appearance: none` aplicado a checkboxes; classes globais como `.brand`; e regras de spans da listagem sobrescrevendo centralização dos ícones.
- Verificar se seleções da biblioteca limpam `icon_url`, para que a imagem anterior não sobreponha o novo ícone.
- Não usar manipulação manual do DOM para inserir ícones em labels React; preferir componentes explícitos.
- Antes de reexecutar migrations, ler o SQL: scripts de migração de perfis podem copiar dados antigos e sobrescrever dados atuais.

## Estado verificado nesta atualização

- Auditoria completa em [docs/REQUIREMENTS_AUDIT.md](./docs/REQUIREMENTS_AUDIT.md), incluindo os motivos da insatisfação: pedidos repetidos sem resultado, ausência de validação do fluxo e confusão entre alteração local e produção.
- O admin foi corrigido para usar componentes React explícitos de campo/ícone, Modal compartilhado e switch acessível. Não há mais inserção manual de ícones no DOM nem checkbox com aparência de input de texto.
- Rascunhos de empresa, desenvolvedor e textos são separados dos dados salvos. Gravações aguardam resposta com uma linha retornada; erro mantém o editor aberto. Falha ao carregar dados bloqueia edição e oferece recarregamento, para impedir sobrescrever um perfil existente com defaults vazios.
- Exibir/Ocultar na lista grava imediatamente e sincroniza o estado usado pelo editor. Editar/criar ficam bloqueados durante a operação para não copiar visibilidade antiga.
- Catálogo compartilhado com 69 ícones, busca, SVGs de marcas e logo Oracle de fonte Devicon; usado no modal, listagem e site. Upload usa contain e seleção de biblioteca limpa imagem anterior. Nome é opcional; ordem é de criação.
- Consulta pública inclui as colunas de logos. Faixa usa grupos iguais, repetição calculada e ResizeObserver. Projetos vazios não voltam a exibir exemplos.
- Site não renderiza o kicker antigo/ponto azul. Consulta empresarial limitada a CNPJ/estado; redes/e-mail pessoais vêm do desenvolvedor. As 27 UFs são expandidas.
- Logos de projetos são preservadas ao editar e renderizadas no admin e no site. Toasts têm identidade por evento, duração de 4,5s e botão de fechar.
- Identificação visual do build: somente número de build e SHA curto de sete caracteres, sem versão semântica nem data. Manifesto público `build-info.json` sem cache conserva os detalhes técnicos; identificador compacto também no rodapé público e junto de Sair/login.
- Os scripts de inicialização passaram a preservar perfis já existentes, não duplicar projetos por href e permitir recriação das policies. Não houve execução manual de SQL/reset/repair no banco real nesta sessão; o check da integração Supabase após o push foi verificado separadamente.
- Build local passou; instalação independente com `bun install --frozen-lockfile` e build também passou, sem copiar `.env` ou `node_modules`.
- Três testes PostgreSQL em memória (PGlite) passaram: versões únicas/ordem, preservação dos perfis/projetos em reexecuções e inicialização de Preview vazio apenas pelas migrations. Não equivalem a teste no banco remoto.
- O check Supabase Preview do commit anterior falhava por `schema_migrations_pkey`, versão duplicada `20261120` (check GitHub 136528050954). Mantida a versão histórica de `20261120_portfolio_admin_upgrade.sql`; os outros quatro scripts agora têm versões únicas `20261121000100` até `20261121000400`, na ordem separação → ícones → logos → remoção do texto fixo. A primeira migration também inicializa as tabelas-base para ambientes vazios. Não foi executado migration repair remoto.
- A limpeza SQL do kicker só remove o placeholder exato antigo, não textos personalizados contendo “Engenheiro de software”. Reexecuções preservam alterações já salvas.
- Playwright: 40 cenários distintos validados com Supabase simulado e rede externa bloqueada. Resultado completo: 38 aprovados e duas falhas de teste (normalização de espaços no select e prazo insuficiente para 27 navegações). As duas verificações foram ajustadas e passaram no reteste focado. Não afirmar que houve uma única execução integral com 40 aprovados. Detalhes em [tests/REPORT.md](./tests/REPORT.md).
- Cobertura inclui login/restauração/logout, sete editores × três maneiras de fechar, foco, falha de gravação/rascunho/repetição, masks, toasts de 4,5s, upload real no mock multipart, troca de imagem por marca, visibilidade lista/editor/site, ordem de criação, ícones junto dos campos, redes oficiais, 27 UFs, versão em todas as áreas e faixa contínua/redimensionamento/movimento reduzido. Capturas responsivas revisadas; arquivos gerados ficam ignorados no Git.
- Código corrigido no commit `e8e9fd74da76632c6131b03c16c90f640768b455`, seguido de documentação em `1a363fda6a5bf2082c154cab9e36b6da017a20c3`. Ambos foram enviados para `enpiricos/enpiricos-portfolio`, branch main, em 27/11/2026. Git remoto e local confirmaram o mesmo SHA `1a363fd` após o envio.
- A falha inicial de push foi resolvida selecionando explicitamente a conta: `git -c credential.username=enpiricos -c credential.interactive=never -c credential.modalPrompt=false push origin main`. Não concluir que não existe credencial só porque a seleção automática falha. Windows tem contas salvas `enpiricos` e `eliseurodriguesguimaraes`; a conexão GitHub integrada desta conversa é `gtinrizzo`, distinta da conta usada no push. Não houve mudança global de configuração.
- Vercel e Supabase Preview do commit `1a363fd` concluíram com sucesso. O manifesto em `https://enpiricos-portfolio.vercel.app/build-info.json` retornou HTTP 200, SHA completo `1a363fda6a5bf2082c154cab9e36b6da017a20c3` e builtAt `2026-11-27T13:56:24.454Z`. A suíte verify no GitHub Actions ainda estava em execução nessa verificação. O domínio customizado apresentou falha de certificado neste ambiente; publicação foi confirmada pelo alias Vercel, sem desativar TLS.

### Observação de escopo

Limitar dados exibidos/consultados no frontend não restringe por si só o acesso direto à API. As políticas existentes de leitura de `company_profile` foram preservadas, sem alteração remota de permissões. Não afirmar que houve endurecimento de RLS nesta entrega.

### HTTPS — diagnóstico posterior em 27/11/2026

- Detalhes em [docs/HTTPS_DIAGNOSTIC.md](./docs/HTTPS_DIAGNOSTIC.md). A falha de certificado previamente vista foi localizada no hostname `www` nesta rede: o certificado recebido tem emissor Fortinet, com erro de cadeia não confiável. Há evidência de inspeção/substituição de certificado na rede; não atribuir automaticamente o problema à Vercel.
- Sem `www`, curl/Schannel e OpenSSL validaram o certificado Let's Encrypt YR1 (válido até 18/02/2027 UTC), com HTTP 200. O navegador integrado abriu a página sem ignorar erros TLS; DOM/performance não indicou recursos HTTP. O alias Vercel também validou. O build `3880d16` foi confirmado no próprio domínio sem `www`.
- A captura do usuário mostra alerta no Edge para o domínio sem `www`, apesar de dizer certificado válido; esse comportamento específico não foi reproduzido no navegador integrado. Confirmar rede/VPN e detalhes da aba Segurança do Edge antes de fechar essa parte do diagnóstico.
- Não houve alteração de DNS, certificados, trust store ou firewall. Correção da inspeção Fortinet depende do responsável pela rede. Nunca sugerir ignorar erros de certificado ou importar CA desconhecida; comparar em outra rede autorizada e envolver a TI.

## Checklist de entrega

### Recuperação de senha no próprio site e controle global de projetos — 27/11/2026

- Pedido explícito: quem esqueceu a senha deve solicitar o link e definir a nova senha no próprio site, sem entrar no dashboard do Supabase. Não orientar o usuário a usar o painel do provedor como fluxo normal de recuperação.
- Implementado localmente: botão **Esqueci minha senha** no login `/admin`; formulário de e-mail sem exigir senha atual; confirmação genérica e intervalo de reenvio; retorno do link para `/admin?flow=recovery`; formulário de senha e confirmação com mínimo de 12 caracteres. A sidebar oferece **Alterar senha**, usando o e-mail da conta Auth e não os contatos da empresa/desenvolvedor.
- O SDK valida o callback. A retomada exige intenção pendente e sessão com AMR `recovery`, revalidada por `getUser`; query/fragmento isolado não autoriza. Link inválido/expirado oferece novo envio. Sucesso limpa o formulário e a intenção. Mudança de conta invalida o grant; a gravação usa cliente Auth efêmero, sem persistência, para não atingir outra conta por troca de sessão em outra aba. Não existe cadastro público nem concessão de papel administrativo neste fluxo.
- Implementado controle **Seção de projetos no site** em Projetos: oculta seção, menu e CTA sem apagar projetos nem alterar flags individuais. Nova migration incremental adiciona `site_content.show_projects`, padrão true; leitura pública aguarda configuração explícita e falha sem exibir a seção.
- Configuração externa: captura do usuário mostrou domínio Resend `auth.enpiricos.com.br` Verified/Ready, SMTP customizado ativado/salvo no Supabase e as quatro URLs de retorno cadastradas. Usuário/senha SMTP e entrega real não foram confirmados. A chave compartilhada no chat precisa ser revogada/substituída; nunca registrá-la. Preservar MX/SPF do Zoho. Instruções em [docs/PASSWORD_RECOVERY_SETUP.md](./docs/PASSWORD_RECOVERY_SETUP.md).
- Validação local: build e TypeScript dos testes aprovados; três testes de migrations/PGlite aprovados. Primeira suíte de 69 cenários teve 67 aprovados e duas falhas de teste (relógio congelado no passado e seletor de switch ambíguo), corrigidas. Suíte de recuperação ampliada: 26/27 aprovados; o cenário de refresh encontrou corrida entre autorização do admin e validação Auth, corrigida e aprovada no reteste específico. Portanto, os 27 cenários foram validados em rodadas separadas, não uma única rodada integral. Cobertura inclui SDK real com rede simulada, expiração, query forjada, retomada e isolamento entre contas. Telas de 375/1440px sem rolagem horizontal.
- Regressão adicional: 41/47 aprovados, incluindo os sete casos do controle global de projetos; os seis cenários que excederam o prazo sob execuções concorrentes passaram no reteste serial (6/6, 2,4min). Portanto, todos os 74 cenários foram exercitados com sucesso em rodadas separadas (47 regressões e 27 Auth), não uma única execução integral local. Prazo padrão agora 60s por fluxo, mantendo 5s por asserção. As quatro capturas finais aguardam `complete`, `naturalWidth > 0` e `decode()` da logo; revisadas visualmente.
- Código enviado ao GitHub na conta enpiricos, commit `eca380efdb949ca139d55afff30b9b54c018b287`; remoto main conferido no mesmo SHA. Supabase Preview passou. GitHub Actions verify concluiu com sucesso: instalação com lockfile, build, três testes de banco e uma execução integral de **74/74 E2E aprovados** (2,3min). Run `46054918283`, job `140694947273`; log conferido com `Running 74 tests` e `74 passed` em 27/11/2026, 19:14 UTC. Essa é a confirmação integral em CI que faltava nas rodadas locais.
- BLOQUEIO DE PUBLICAÇÃO: Vercel registrou falha no deployment `dpl_36qD3vMghAZra9aEQYEceJQ1gjpM`. Não há credencial CLI/token disponível e o painel no navegador integrado exige login; a mensagem pública não contém o erro do build. Solicitado ao usuário compartilhar página autenticada ou as linhas vermelhas de Build Logs. Não inventar causa nem declarar deploy corrigido. Alias Vercel ainda serve `3880d16`, sem recuperação pelo site. Os logs são necessários para concluir a publicação.
- Evidência posterior enviada pelo usuário: o deployment falha em **Provisioning Integrations**, antes de compilar, com “One or more integration resources failed to provision”. O recurso Marketplace **supabase-erin-feather**, conectado ao projeto em Preview/Production com ação `branch-project`, aparece **Suspended** e “Project has been paused”. Não é o erro de TypeScript dos incidentes antigos. O JS atualmente servido pelo alias Vercel foi consultado e aponta para `https://qezmthxdztqamguenbku.supabase.co`, enquanto o recurso pausado na captura tem outro ID. Não reativar/trocar o banco do site ou suas credenciais automaticamente: primeiro conferir as variáveis atuais da Vercel. Se o recurso pausado for legado sem uso, desconectar somente o vínculo dele com este projeto, preservando variáveis do projeto Supabase ativo; não usar Delete Database/Rotate Secrets. Se o recurso for necessário, restaurá-lo pelo dashboard do Supabase antes de redeploy. Nenhuma dessas alterações externas foi executada nesta conversa.
- HTTPS: em nova tentativa durante a configuração de SMTP, também o domínio sem `www` retornou erro de autoridade no navegador integrado e no PowerShell. O diagnóstico anterior continua sendo evidência daquele momento, não garantia permanente de conectividade nesta rede. Não contornar validação TLS; alias Vercel respondeu com TLS válido.

### Publicação desbloqueada e falso link expirado — 27/11/2026

- O usuário removeu o vínculo do recurso Marketplace pausado (captura mostra “No connections yet”), sem apagar o banco. Novo deployment do commit `eca380e` ficou Ready/Production. Manifesto consultado no alias Vercel confirmou SHA completo `eca380efdb949ca139d55afff30b9b54c018b287`, builtAt `2026-11-27T19:31:04.491Z`. O bloqueio de provisionamento anterior foi resolvido pelo usuário.
- O usuário confirmou `https://qezmthxdztqamguenbku.supabase.co` como URL ativa e mostrou o e-mail de recuperação recebido pelo Resend, seguido da tela “Link inválido ou expirado” ao abrir imediatamente. Portanto, o envio real chegou; não voltar a diagnosticar SMTP não configurado como causa presumida.
- Encontrada incompatibilidade no código: o fluxo implícito de Supabase Auth `GET /verify` emite JWT AMR `otp` mesmo para `type=recovery`; nosso frontend exigia exclusivamente `recovery`. Fonte oficial lida: [verify.go](https://github.com/supabase/auth/blob/master/internal/api/verify.go), emissão `issueRefreshToken(... models.OTP ...)` no fluxo implícito. Os 74 testes antigos assumiam AMR `recovery` e não representavam esse retorno real; aprovação anterior não comprovava esse caso.
- Novo teste registrou o sintoma: o SDK real emitiu `PASSWORD_RECOVERY`, mas o formulário não abriu com AMR `otp` (`auth-otp-before-fix-report.json`: uma falha). Houve HMR durante a alteração, portanto não tratar essa rodada como reprodução anterior isolada. A incompatibilidade também foi confirmada por inspeção do código antigo e da implementação oficial. Correção local aceita `otp` e `recovery` somente no contexto de callback validado. A retomada fica vinculada ao mesmo usuário e `session_id`, por até uma hora, sem guardar tokens/senhas; `getUser`, checagem da sessão e cliente isolado continuam obrigatórios. Recarregar não renova a validade do registro.
- Build local, TypeScript dos testes e diagnósticos do editor sem erros; seis testes focados aprovados (`otp-current-proof-report.json`), incluindo OTP aceito/salvo, retomada, bloqueio de query após sucesso e isolamento entre contas. Fixture agora usa `otp` por padrão, com SID preservado no refresh, e cobre também a alternativa `recovery`. Foco ampliado de compatibilidade aprovado: **14/14**, incluindo SID divergente, signup OTP sem callback de recuperação, refresh com SID estável e passagem real de uma hora (`auth-otp-focused-final-report.json`, cerca de 40s). Publicação da correção ainda em andamento. Não afirmar resolvido no site até confirmar o novo SHA publicado. Após publicar, pedir um link novo: o anterior pode já ter sido consumido pela verificação do Supabase. Não pedir que o usuário compartilhe links/tokens reais nem alterar a senha dele automaticamente.
- Publicação posteriormente confirmada: commit `bf7aee74f1d970170db42e018a1aa617d5fefda4`, push pela conta enpiricos e remoto main no mesmo SHA. Vercel sucesso, deployment `5J6GxPPtDCBC8KiMpNbsT5Eu2ZnG`; tanto `https://enpiricos.com.br/build-info.json` quanto o alias Vercel retornaram esse SHA e builtAt `2026-11-27T19:42:14.318Z`, sem contornar TLS. A correção está publicada. GitHub verify e Supabase Preview desse commit ainda em andamento nessa verificação; não afirmar a nova suíte integral aprovada até consultar os resultados.
- Orientado atualizar `/admin`, solicitar link novo e usar somente o último e-mail. Perguntado se abriu “Definir nova senha”, sem pedir link/token/senha. Abertura real do novo link e alteração da senha pelo usuário ainda não foram confirmadas; não confundir deploy/testes simulados com essa confirmação.

### Ícones sem fundo preto, categorias e build compacto — 27/11/2026

- Pedido explícito: retirar fundos pretos das imagens/marcas no seletor, listagem e faixa pública; Categoria deve ser select; rodapé deve mostrar apenas número de build e commit curto, sem tag de versão/data.
- Causa dos quadrados escuros: `brandBackground` aplicava fundo escuro conforme a luminância da marca e o CSS de imagens aplicava fundo cinza. O componente compartilhado agora mantém invólucros transparentes; cores e paths originais preservados, contorno discreto nas marcas claras e sombra de silhueta nas imagens para não desaparecerem sobre branco. Não altera os arquivos enviados nem tenta apagar pixels de imagens personalizadas.
- Categoria é select nativo nos modais de Conhecimentos e Projetos. Opções sugeridas somadas às já cadastradas e ao valor atual, sem duplicação; valores antigos personalizados ou vazios são preservados ao editar. Defaults: Ferramenta e Aplicação, respectivamente.
- Componente único de build no site, login e todas as áreas do admin: `Build <número> · <SHA de 7 caracteres>`, sem data, tag semântica ou quebra de linha. Número padrão é o instante da compilação em segundos Unix; `APP_BUILD_NUMBER` aceita contador numérico fornecido pelo CI. Não apresentar esse padrão como contador sequencial. O manifesto mantém versão técnica, SHA completo e data, além de buildNumber/shortCommit.
- Build local e TypeScript dos testes aprovados; os dois testes focados de build (identidade em todas as áreas e layout em 375 px) passaram. Seis testes de categorias passaram em 1,1 min; quatro testes de ícones em 375/1440 px passaram em 63,3s na rodada final. Capturas do seletor/listagem em 375 px e do build mobile inspecionadas visualmente. Rodadas anteriores tiveram asserção incorreta sobre a cor do Bun e interferência de recarga HMR entre testes simultâneos; não foram falhas dos dados reais. Publicação desta alteração ainda em validação; atualizar com resultados reais antes de afirmar entrega em produção.
- Os checks verify e Supabase Preview do commit anterior `bf7aee7` foram posteriormente consultados e ambos concluíram com sucesso. Isso não substitui consultar os checks do próximo commit.
- Publicação confirmada: commit `ec74d700ee3161ad1c524520d59d9d8c8cb7a464`, autor enpiricos@gmail.com, push pela conta enpiricos, remoto main no mesmo SHA. Vercel sucesso, deployment `8H4fNCVC9Ly6jBgjCsRbcaTXPwVy`; domínio e alias retornam o novo manifesto, número `1795809733`, builtAt `2026-11-27T20:02:13.075Z`. O DOM público mostra `Build 1795809733 · ec74d70` e dez ícones com fundo transparente. Supabase Preview concluído com sucesso; verify ainda em andamento nesta consulta. Regressão de logo de projeto com select também passou (13,5s).
- Navegador Chromium real, somente leitura em produção: dez ícones com fundo transparente e dimensões 32×32, build compacto correto e nenhuma requisição com falha. Captura publicada `tests/.artifacts/published-icons-ec74d70.png` revisada: marcas sem placas pretas, incluindo React, Git, Postgres, Figma, Node, Supabase e Docker. Nenhuma autenticação ou gravação remota realizada nesta conferência.

### Bio pública e ampliação do catálogo — 28/11/2026

- Pedido: a Bio salva no perfil não aparecia no site e três destaques eram fixos; depois solicitado ampliar marcas e habilidades, abrangendo a stack deste e dos demais projetos da pasta PROJETOS.
- Causa da Bio: a consulta pública já selecionava `developer_profile.bio`, mas o JSX não renderizava o campo. Os três destaques estavam escritos diretamente no JSX. A Bio agora aparece no início do corpo de Sobre, com quebras de linha e texto escapado por React, sem interpretar HTML. Os textos adicionais continuam vindos de `site_content`; valores vazios/nulos não produzem parágrafos vazios. Removidos os três destaques fixos, sem inventar novas especialidades do usuário nem alterar o banco.
- O campo Bio no admin informa por placeholder que será exibido na página principal. Reutilizada a gravação existente, sem novas colunas/migrations e sem sobrescrever textos adicionais.
- Validação local da Bio: oito testes focados aprovados em 44,2s, incluindo edição/salvar/reload/público em 375/1440 px, limpeza, texto literal seguro, bio vazia/nula e falha de gravação seguida de nova tentativa. Capturas mobile/desktop revisadas. A primeira asserção reproduziu os destaques fixos; os testes de edição precisaram usar o papel textbox para localizar a textarea e isolar HMR durante trabalho concorrente. Não atribuir esses ajustes de teste a erro no banco real.
- Confirmação posterior do commit anterior `ec74d70`: verify aprovado com **90/90 E2E** em uma execução de 3,6min; log do job `140714328625` consultado. Aprovação desse commit não comprova a próxima alteração.
- Catálogo ampliado de 69 para 167 opções: 90 marcas no total (38 novas), 40 ferramentas com símbolos Lucide identificados como descritivos, 20 habilidades e 17 ícones de interface preservados. Levantamento de 10 projetos/13 manifests documentado em [docs/TECHNOLOGY_CATALOG.md](./docs/TECHNOLOGY_CATALOG.md); não confundir dependência declarada com domínio pessoal ou utilização em produção. Opções complementares modernas são identificadas separadamente no inventário. Não foram criados conhecimentos no banco automaticamente.
- Busca do seletor agora considera nomes/aliases sem distinguir acentos, espaços, pontuação ou caixa; IDs anteriores preservados. Exemplos: seguranca, nodejs, react query, fontawesome. Select de categoria ganhou Habilidade, Inteligência artificial, Automação, Testes, Segurança e Dados, preservando Ferramenta como default e categorias legadas.
- Regressões locais adicionais aprovadas: dois cenários de catálogo antigo/upload (23s totais) e três de categoria de Conhecimentos (46,3s). Build conjunto e TypeScript dos testes aprovados; o build informa aviso não bloqueante de chunk JS maior que 500kB (525,90kB, 179,05kB gzip), sem ocultar o aviso nem introduzir dependências.
- Testes do catálogo ampliado: 3/3 aprovados em uma execução de 1,6min (375 px, 1440 px e helper de busca), cobrindo as 167 opções no seletor/lista/faixa, aliases, SVGs/cores das novas marcas, dimensões, transparência e pesquisa. Capturas mobile/desktop revisadas. Contando Bio e regressões, 16 testes focados aprovados em rodadas separadas, não uma suíte integral local. Publicação desta entrega ainda em andamento; não considerar publicada até conferir o novo SHA no manifesto remoto.
- Publicação posteriormente confirmada: commit `e3baaa9382ed653d611904f9d19da7b03850aeb4`, push pela conta enpiricos e main remoto no mesmo SHA. Vercel sucesso, deployment `GW3R19RKWV17wjJK23GdhW4a1nhc`; domínio e alias retornam build `1795877414 · e3baaa9`, builtAt `2026-11-28T14:50:14.842Z`. Conferência somente leitura em Chromium comparou o texto público da Bio com a resposta real do perfil: igualdade confirmada, 198 caracteres, zero destaques fixos. Nenhum login ou dado real alterado. Verify e Supabase Preview deste commit ainda em andamento nesta consulta.

### Categoria Integração e tecnologias múltiplas — 28/11/2026

- Pedido explícito: incluir Integração em Categoria e permitir escolher várias tecnologias entre os registros de Conhecimentos.
- Implementado localmente: Categoria de projetos inclui Integração. Tecnologias usa um grupo de checkboxes nativos de 20px com busca, ícones, chips removíveis e contador. Opções vêm somente dos conhecimentos cadastrados (inclusive ocultos da faixa), deduplicadas pelo nome; registros sem nome usam ícone ou identificação da imagem. Não se confunde com as 167 opções da biblioteca de ícones.
- Tecnologias salvas fora do cadastro continuam marcadas como legadas e podem ser removidas explicitamente. Editar outro campo não reescreve a stack antiga. Opções vazias e buscas sem resultado têm explicação; o bloqueio de gravação desativa também os controles internos.
- Sem alteração de banco: `projects.stack` continua text. Ao mudar a seleção, grava array JSON serializado nessa coluna para preservar nomes com vírgulas/ponto médio. Leitura pública reconhece o formato e mostra nomes separados por ponto médio; strings legadas continuam exibidas como antes. A seleção armazena nomes como fotografia do projeto, não uma relação por ID que renomeia automaticamente quando Conhecimentos muda.
- Build e TypeScript dos testes aprovados; aviso de chunk acima de 500kB continua não bloqueante. Testes e publicação ainda em validação. O CI do commit anterior `e3baaa9` foi posteriormente consultado: verify e Supabase Preview aprovados (sem consultar a contagem dos logs nesta atualização).
- Validação concluída localmente: sete cenários específicos aprovados em uma execução de 32,5s, incluindo 375/1440px, salvar/reabrir/reload/público, ocultos, ícone sem nome/imagem decodificada, deduplicação, nomes com separadores, C++/C#, vazio, legado e falha/repetição. Quatro regressões de categorias/logo passaram em 36,9s. A rodada intermediária detectou opção legada sumindo ao desmarcar; corrigido mantendo as escolhas iniciais até fechar o editor, com teste de desmarcar/marcar/desmarcar. Onze testes focados aprovados em duas rodadas, não uma suíte integral. Capturas revisadas visualmente. Publicação ainda em andamento.
- Publicação posteriormente confirmada: commit `bd3ab0be97f4b35169077bf1887476b021d3103b`, push pela conta enpiricos e remoto main no mesmo SHA. Vercel sucesso, deployment `8ssNgeKJ6qLQZeVY2jE4PBXFkk1Y`; domínio e alias retornam build `1795879254 · bd3ab0b`, builtAt `2026-11-28T15:20:54.974Z`. Chromium real abriu o login admin e confirmou o build e o JS servido com categoria Integração/seletor múltiplo/busca de conhecimentos. Não houve login nem gravação remota; o fluxo de edição foi validado com mock. Supabase Preview aprovado e verify ainda em andamento nesta consulta.

### Conhecimentos aleatórios e bloqueio de novos duplicados — 28/11/2026

- Pedido: embaralhar ícones de Conhecimentos no site e impedir novos cadastros repetidos. Descrições de Open Finance, Pluggy, Asaas e Bio solicitadas como texto para copiar, sem autorização para gravar esses textos no banco.
- Implementação: Fisher–Yates em cópia do array quando a consulta pública conclui. A ordem aleatória permanece estável em menu/resize/animação e todas as cópias da faixa usam a mesma sequência. Novo carregamento sorteia novamente (pode coincidir por acaso). Admin preserva criação/ID; esse pedido substitui a exigência anterior de ordem de criação apenas no site.
- Antes de criar/editar um conhecimento, o painel reconsulta todos os registros, inclusive ocultos. Compara nomes ignorando espaços/caixa/acentos e aliases do catálogo (Node.js/nodejs, React/reactjs). C++/C# continuam distintos. Sem nome, compara a imagem por URL ou o ícone efetivo (icon_name, icon legado, nome). Nomes genuinamente diferentes podem compartilhar um símbolo/marca. ID próprio é ignorado; duplicados preexistentes com identidade inalterada continuam editáveis sem apagá-los.
- Duplicata ou falha de consulta bloqueia POST/PATCH, mostra toast de erro e preserva o formulário. Nenhum schema/RLS/migration alterado: é validação do painel, não garantia atômica entre clientes concorrentes nem proteção contra gravações diretas na API. Uploads não são comparados por hash: arquivos iguais com URLs novas não são reconhecidos como iguais. Correção defensiva de MIME usa apenas propriedades próprias da lista de extensões.
- Validação final: 15/15 cenários de deduplicação em 97,9s (4195), 9/9 de aleatoriedade/faixa/ordem/catálogo em 135,6s (4194) e 7/7 regressões de edição/erro/upload/categoria/visibilidade em 101,3s (4196). São 31 testes focados em três execuções, não uma suíte integral. Uma rodada preparatória de aleatoriedade passou 2/3 e falhou porque o teste procurava o botão inexistente “Fechar menu”; teste corrigido para usar o toggle existente. Todas as requisições de testes simuladas/bloqueadas; sem dados reais.
- Build conjunto final e TypeScript dos testes aprovados; diagnósticos sem erros. Aviso não bloqueante do Vite sobre chunk >500kB continua (526,34kB, 179,20kB gzip), sem ocultá-lo. O CI do commit anterior bd3ab0b foi consultado: verify e Supabase Preview concluídos com sucesso. Envio/publicação desta alteração ainda dependem de conferência remota.

1. Ler esta memória e inspecionar alterações locais antes de editar.
2. Corrigir a causa e verificar o fluxo completo: editar, salvar, recarregar e exibir publicamente quando aplicável.
3. Validar build com dependências declaradas e lockfile coerente; quando pertinente, usar instalação limpa para detectar dependências locais não versionadas.
4. Conferir visualmente ícones, estado do controle e layout responsivo, não apenas compilação.
5. Separar claramente: alterado localmente, build validado, enviado ao Git e confirmado em produção.
6. Atualizar esta memória com resultados reais e pendências. Nunca incluir credenciais.
