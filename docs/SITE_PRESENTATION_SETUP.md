# Título da página e disposição dos projetos

## Usar pelo painel

Em **Admin → Textos do site → Editar**:

- **Título da página (aba do navegador)** muda o título da aba, no site e no painel. É separado de **Título principal**, que continua sendo o destaque da página inicial. Até 160 caracteres; vazio restaura o título padrão. O título é texto literal, não HTML.
- **Disposição dos projetos** permite **Lista** ou **Blocos**. Lista mantém a apresentação anterior. Blocos usa duas colunas a partir de 1000px e uma abaixo disso, preservando os cartões, textos, logos, tecnologias e links. A configuração global de visibilidade continua independente.

Clique em **Salvar alterações**. Rascunhos não mudam o site; uma falha mantém o formulário para nova tentativa. Após salvar, recarregue a página pública para conferir. O título da aba do painel é atualizado após confirmação do banco.

O título é aplicado pelo aplicativo React no navegador. Esta alteração não implementa renderização de metadados no servidor nem personalização de Open Graph para redes sociais.

## Atualização única do banco

Aplicar somente [20261128000100_site_presentation.sql](../supabase/migrations/20261128000100_site_presentation.sql), no projeto ativo `qezmthxdztqamguenbku`:

1. Abra o projeto Enpiricos no dashboard do Supabase.
2. Vá a **SQL Editor → New query**.
3. Copie todo o conteúdo do arquivo acima e execute com **Run**.
4. Recarregue o painel do site e configure os campos novos.

A migração só acrescenta `page_title` e `projects_layout` a `site_content`, com valores padrão, limites e notificação de atualização do schema. Não apaga projetos, não altera conteúdo editorial existente, não muda permissões e não reexecuta migrations antigas. Pode ser reaplicada sem redefinir escolhas salvas.

Antes dessa atualização, o site mantém o título/lista padrão e os outros textos continuam editáveis. Tentar salvar uma mudança nos campos novos mostra uma explicação e preserva o rascunho, em vez de simular sucesso.

Não use o recurso Marketplace Supabase antigo/pausado. Não é necessário compartilhar senha, chave de API ou token para executar esta atualização no dashboard.
