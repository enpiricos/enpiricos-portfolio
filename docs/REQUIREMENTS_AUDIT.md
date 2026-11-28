# Auditoria dos pedidos e regressões

Data: 2026-11-27. Consulte também [a memória do projeto](../PROJECT_MEMORY.md).

## O que provocou a insatisfação

O usuário precisou repetir os mesmos pedidos sem ver o resultado: seletores e checkboxes quebrados, logos genéricas no lugar das marcas, falta de ícones nos campos, dados que pareciam salvos mas desapareciam e builds publicados com falhas de compilação. As respostas anteriores confundiram alteração local com entrega em produção e não verificaram o fluxo completo. A entrega precisa demonstrar o resultado, não apenas afirmar que houve uma mudança.

## Cobertura da correção

| Pedido | Causa encontrada | Correção no código |
| --- | --- | --- |
| Visibilidade compreensível e funcional | Checkbox recebia estilo de campo de texto; cópia local da lista divergia do editor | Switch acessível, estado escrito e explicação; listagem salva imediatamente e atualiza o mesmo estado usado pelo editor |
| Dados persistirem | Perfil era fechado sem aguardar upsert; rascunho alterava a visualização antes de salvar | Rascunhos separados; resposta do banco confirma a gravação e atualiza o estado; erro mantém modal e campos |
| Logo nos conhecimentos e no site | Consulta pública não incluía colunas dos ícones; CSS global conflitava com `.brand` e spans da listagem | Consulta explícita das colunas; um componente compartilhado para seletor, listagem e faixa |
| Catálogo visual completo | Select de nomes e pequenas opções sobrepostas | Catálogo pesquisável com 69 opções, SVGs de marcas, Oracle local, grade responsiva e imagem personalizada |
| Nome opcional e imagem substituível | URL enviada tinha prioridade mesmo após escolher outro ícone | Nome não obrigatório; seleção da biblioteca limpa a URL; botão para remover imagem |
| Faixa infinita | Uma duplicação não cobria telas largas; distância/gaps inconsistentes | Grupos idênticos, medição por ResizeObserver e repetições suficientes para cobrir o viewport |
| Ordem dos conhecimentos | Campo de ordem no modal e ordenação inconsistente; pedido posterior de aleatoriedade no site | Admin mantém criação e ID; site embaralha uma vez por carregamento, compartilhando a mesma sequência entre as cópias da faixa |
| Não adicionar conhecimentos repetidos | Cadastro aceitava nomes equivalentes e ícones sem nome já existentes | Reconsulta no salvar, normalização/aliases e identidade de ícone/URL, incluindo ocultos; bloqueio com erro sem fechar o rascunho. Sem exclusão dos duplicados anteriores |
| Todos os modais fecharem | Editores de perfil simulavam modal por sombra CSS | Componente Modal único com X, fundo, Escape, identificação e contenção de foco |
| Ícones junto dos campos | Inserção manual no DOM; correspondência de “link” interceptava LinkedIn | Labels React explícitos; Lucide para interface, SVGs Font Awesome para marcas sociais |
| Ícones maiores e centralizados | Estilos conflitantes e dimensões pequenas | Campos com 22px, catálogo/logos com 32px, área de logo da listagem com 60px e redes públicas com 26px |
| Máscaras e consulta CNPJ | Máscara alterava diretamente o DOM e não necessariamente o estado React | Máscaras controladas de CNPJ, CEP e telefone; CNPJ primeiro e preenchimento por consulta |
| Toasts desaparecerem | Avisos persistentes e efeitos dependentes de mensagens iguais | Um toast com identidade por evento, prazo de 4,5s e botão de fechar |
| Remover texto de Rio e ponto azul | Fallback e marcação estática | Chamada antiga removida da renderização e fallback; ponto removido |
| Privacidade visual da empresa | Mistura entre perfis empresarial e pessoal | Site consulta apenas CNPJ/estado da empresa e usa redes/e-mail pessoais do desenvolvedor |
| Estado por extenso | Tratamento especial apenas de GO | Mapeamento das 27 UFs e frase “De Goiás para o mundo!” |
| Logo de projeto | Campo perdido ao abrir editor e consulta pública incompleta | Upload/remoção, preservação no rascunho e renderização na lista e cartão público |
| Ocultar todos os projetos | Resultado vazio mantinha exemplos | Coleção vazia permanece vazia |
| Build real e compacto | Versão semântica/data ocupavam várias linhas | Somente número de build e SHA de sete caracteres no admin/login/site; detalhes completos restritos ao manifesto build-info.json |
| Projetos em lista ou blocos | Grade limitada a duas colunas e seção usando só parte da largura | Select em Textos do site; blocos em1/2/3/4 colunas conforme a tela, seção usa largura disponível; tecnologias por logos com nomes acessíveis, sem regravar stack |
| Título da página editável | Título da aba fixo no HTML | Campo separado do Título principal, compartilhado por site/login/admin; texto literal, limite160 e fallback; depende da nova migração |
| Clientes que confiaram nas soluções | Não existia cadastro ou seção; cartões iniciais grandes | Aba Clientes com CRUD, logo, website e visibilidade; cartões compactos e grade adaptável, logos proporcionais; apenas publicados, sem registros fictícios |
| Ordem dos projetos e das seções | Sequência fixa por criação/JSX | Botões subir/descer no painel; ordens independentes em site_content, gravação única e DOM/menu público sincronizados; não regrava projetos nem textos |
| Experiências e tempo em destaque | Visibilidade da lista também removia período do total | Aba com datas/trabalho atual; ocultar esconde detalhes mas mantém soma; RPC retorna só total de dias de todas as experiências válidas sem sobreposições/lacunas; RLS dos detalhes preservada |
| Responsividade geral/mobile | Títulos, hero/tablet e espaçamentos rígidos | Tipografia e espaçamentos fluidos, botões44px, menu rolável, CTAs com quebra, nomes/e-mail extensos sem corte e tablet em coluna quando necessário |
| Ícones sem fundos pretos | Fundo escuro calculado pela luminância da marca e fundo cinza das imagens | Invólucros transparentes no componente compartilhado; contraste na silhueta sem placas, preservando cores, paths e contain |
| Categoria por select | Campos livres nos dois modais | Selects de Conhecimentos e Projetos com opções sugeridas e cadastradas; preservação de valores legados personalizados/vazios |
| Integração e várias tecnologias por projeto | Categoria ausente e stack em campo livre | Integração no select; seleção múltipla com busca entre Conhecimentos cadastrados, incluindo ocultos/sem nome e preservando stacks legadas; sem migration |
| Bio no site e fim dos destaques fixos | Bio consultada mas não renderizada; três spans escritos diretamente no JSX | Bio de Desenvolvedor renderizada no Sobre, com quebras de linha; textos adicionais preservados e destaques fixos removidos, sem migration |
| Marcas e skills das stacks dos projetos | Catálogo restrito e busca literal | 167 opções, baseadas no inventário de dez projetos e complementos identificados; marcas reais ou símbolos descritivos explícitos, habilidades, busca sem acentos e aliases, preservando IDs anteriores |
| Não quebrar deploy | Dependências e declarações ausentes no Git | Dependências/lockfile incluídos; build e suíte de regressão no CI |
| Erro vermelho Supabase Preview no GitHub | Cinco arquivos compartilhavam a versão 20261120; check remoto registra conflito schema_migrations_pkey | Preservada a primeira versão histórica; quatro versões únicas em ordem de dependência; bootstrap de tabelas para Preview vazio e teste de histórico |
| Memória local | Pedido havia sido ignorado | AGENTS.md exige leitura e atualização de PROJECT_MEMORY.md |

## Pedidos adicionais de acesso e projetos

- Recuperação solicitada e concluída pela interface do próprio site: login → **Esqueci minha senha** → link de e-mail → formulário de nova senha. O dashboard do Supabase serve apenas para configuração técnica, não como interface de recuperação do administrador.
- A opção **Alterar senha** dentro do painel também exige o link enviado ao e-mail da conta autenticada. Campos com ícones, validação de confirmação, tratamento de expiração/erros e bloqueio de reenvio imediato.
- Controle global de exibição dos projetos, preservando os registros e a configuração individual de cada projeto. Seção, menu e CTA obedecem à mesma configuração.
- Implementação local com testes específicos. Consultar [a memória](../PROJECT_MEMORY.md) e [o relatório](../tests/REPORT.md) para distinguir validação local, push e publicação efetivamente confirmada.

## Limites da verificação

As correções de interface não alteram automaticamente as políticas de acesso do Supabase. Limitar os campos consultados/exibidos no site não equivale a restringir acesso direto à API. Nenhuma migration foi reaplicada e nenhum dado real foi usado nos testes simulados.

## Validação realizada

- Build TypeScript/Vite aprovado na pasta de trabalho e em instalação separada com lockfile congelado, sem copiar `.env` ou dependências locais.
- 40 cenários de navegador validados: 38 aprovados na execução completa e dois aprovados no reteste focado após ajustes de asserção/prazo. [Relatório detalhado](../tests/REPORT.md).
- Três testes PostgreSQL/PGlite aprovados: unicidade/ordem das versões, preservação dos dados e inicialização vazia somente pelas migrations.
- Capturas e verificações geométricas confirmam seletor sem rolagem horizontal e ícones centralizados em 375, 768 e 1440 px. Faixa exercitada até 2560 px, com um único ícone e nome extenso.
- Adicionados testes de regressão ao CI. Não foi executado reset ou repair em banco real; o histórico remoto completo não está disponível nesta sessão.

O estado da publicação deve ser registrado na memória quando confirmado. Não interpretar os testes locais como confirmação de deploy. A necessidade de timestamps únicos também consta na [documentação oficial do Supabase](https://supabase.com/docs/guides/deployment/branching/troubleshooting).

## Publicação confirmada pelo alias Vercel

O código `e8e9fd7` e a documentação `1a363fd` foram enviados para `enpiricos/enpiricos-portfolio`, branch main. A seleção automática de credenciais falhava, mas o push funcionou com `credential.username=enpiricos`, sem force e sem alterar configurações globais.

Vercel e Supabase Preview do commit `1a363fd` passaram. O manifesto no alias `https://enpiricos-portfolio.vercel.app/build-info.json` retornou o SHA completo desse commit e a compilação `2026-11-27T13:56:24.454Z`. A suíte verify ainda estava em execução nesse momento. O domínio customizado não foi validado diretamente por falha de certificado neste ambiente; não houve desativação de TLS. Não reaplicar todas as migrations nem executar repair/reset indiscriminadamente.
