# Clientes, experiências e ordem do site

## Usar pelo painel

- **Clientes**: nome, descrição opcional, website HTTP(S), logo enviada e visibilidade. A seção “Clientes que confiaram em nossas soluções” aparece somente com clientes publicados. Não há clientes ou depoimentos de demonstração.
- **Experiências**: empresa, cargo, descrição, datas e opção de trabalho atual. O site mostra a trajetória publicada e o tempo acumulado em destaque. Datas inválidas/futuras não entram no cálculo, períodos simultâneos são unidos e lacunas não contam. Datas inicial e final contam; dias são exatos e a apresentação em anos/meses usa a média gregoriana (365,2425 dias/ano). Ocultar uma experiência também a remove do total público.
- **Projetos**: botões **Subir projeto** e **Descer projeto** salvam a ordem imediatamente. Todos os registros, inclusive ocultos, mantêm posição; o site mostra só os publicados. Projetos novos entram no final; IDs excluídos são ignorados. A mudança não regrava textos, logos ou tecnologias.
- **Seções do site**: subir/descer e **Salvar ordem das seções**. Apresentação, conhecimentos, Sobre, clientes, projetos, experiências, processo e contato podem mudar de posição. A ordem real do HTML, de leitura e dos links de navegação acompanha a configuração, não apenas o CSS. Cabeçalho e rodapé ficam fixos em suas posições.

Rascunhos de seções e registros não são publicados antes da confirmação de gravação. Erros mantêm os dados anteriores e permitem repetir. Alterar textos do site não sobrescreve as ordens salvas. Coleções vazias/ocultas não exibem conteúdo fictício nem um tempo inventado.

## Banco e ativação

[20261128000200_clients_experiences_order.sql](../supabase/migrations/20261128000200_clients_experiences_order.sql) cria `clients`, `experiences` e os arrays de ordem em `site_content`. Não reescreve projetos ou perfis existentes. Também acrescenta os campos anteriores de título/layout caso ainda não existam, sem redefinir valores já salvos.

A integração GitHub/Supabase pode aplicar essa migração após o push. Confirme os checks **e a presença real das tabelas/colunas** antes de afirmar ativação. Se a aplicação automática não ocorrer, execute **somente este novo arquivo** no SQL Editor do projeto ativo `qezmthxdztqamguenbku` e recarregue o admin. Não reaplique todo o histórico, não faça reset/repair e não use o recurso Marketplace antigo pausado.

As tabelas novas têm RLS: visitantes veem apenas registros publicados e só administradores cadastrados em `admin_users` podem escrever e consultar ocultos. O teste local PostgreSQL/PGlite cobre anon, usuário autenticado comum e administrador; não comprova a aplicação no banco real. As políticas anteriores de empresa e demais tabelas não foram alteradas.

Sem a estrutura nova, as abas explicam a falta da atualização e bloqueiam o cadastro; as seções públicas falham fechadas sem quebrar o restante do site. Não compartilhe senhas ou chaves para fazer essa atualização.
