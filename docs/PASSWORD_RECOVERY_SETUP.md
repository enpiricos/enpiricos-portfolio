# Recuperação de senha e envio com Resend

## O que o aplicativo faz

Na tela de login, **Esqueci minha senha** solicita um link pelo Supabase Auth.
Na sessão administrativa, **Alterar senha** usa o e-mail da conta autenticada,
não o e-mail de contato do perfil. O link abre a tela de nova senha com
confirmação e mínimo de 12 caracteres. Não há cadastro público nem criação de
administradores por esse fluxo.

Parâmetros da URL e o marcador de retomada do formulário não concedem acesso.
A aplicação exige o callback `PASSWORD_RECOVERY` validado pelo SDK. No fluxo
implícito, o Supabase emite uma sessão com método `otp`; outros fluxos podem
usar `recovery`. Exigir somente `recovery` rejeita links válidos. Na retomada,
confirma a sessão com `getUser` e compara usuário e `session_id` com o registro
do callback, válido por até uma hora, antes de abrir o editor. A URL sozinha
não cria esse registro. Ele não contém access token, refresh token ou senha.
Nenhuma senha ou token de recuperação é escrito na memória do projeto.

Referência de compatibilidade: [implementação oficial de verify](https://github.com/supabase/auth/blob/master/internal/api/verify.go).

O usuário não precisa acessar o dashboard do Supabase para recuperar a conta.
A solicitação e a definição da senha acontecem no próprio site. O provedor é
usado nos bastidores para validar o link e gravar a senha com segurança.
A gravação usa uma sessão isolada em memória para manter o alvo da operação
mesmo se outra aba trocar a conta autenticada durante a requisição.

## Resend não substitui o Zoho

Apenas criar uma chave não conecta o Resend ao aplicativo/Supabase. Em
27/11/2026, a consulta DNS mostrou MX de recebimento em `mx.zoho.com`,
`mx2.zoho.com` e `mx3.zoho.com`, com prioridades 10/20/50. O SPF do domínio
principal continuava autorizando o Zoho. O TXT de verificação do Resend não
muda o destino das mensagens recebidas.

1. Revogar a chave compartilhada no chat e gerar outra. Inserir a substituta
   somente no painel privado do provedor, nunca em `VITE_*`, React, Git ou docs.
2. No Resend, adicionar/verificar um domínio de envio. Exemplo recomendado:
   `auth.enpiricos.com.br`, separado das caixas pessoais do domínio principal.
3. Copiar exatamente os registros de **envio** mostrados pelo Resend para o DNS
   da KingHost. Não substituir os MX `@` do Zoho nem ativar recebimento no Resend
   para o domínio principal. Não criar dois registros SPF no mesmo hostname.
4. Aguardar o domínio ficar verificado. O TXT de propriedade sozinho não
   substitui os registros de autenticação de envio exigidos pelo provedor.

Referências: [domínios no Resend](https://resend.com/docs/dashboard/domains/introduction)
e [SPF no Zoho](https://www.zoho.com/mail/help/adminconsole/spf-configuration.html).

## SMTP privado do Supabase

Em Authentication → Email → SMTP Settings, ativar SMTP customizado:

| Campo | Valor |
| --- | --- |
| Host | `smtp.resend.com` |
| Porta | `465` |
| Usuário | `resend` |
| Senha | Nova chave secreta do Resend, inserida diretamente no painel |
| Nome do remetente | `Enpiricos` |
| E-mail do remetente | Exemplo: `acesso@auth.enpiricos.com.br`, após verificar esse subdomínio |

Não basta adicionar a chave na Vercel. O envio de recuperação é feito pelo
Supabase Auth, que precisa ter o SMTP configurado.
[Guia oficial Resend/Supabase](https://resend.com/docs/send-with-supabase-smtp).

## URLs de retorno e teste

Em Authentication → URL Configuration:

- Site URL de produção: `https://enpiricos.com.br`.
- Adicionar o retorno exato `https://enpiricos.com.br/admin?flow=recovery`.
- Se esses hosts forem usados para login, adicionar também seus retornos:
  `https://www.enpiricos.com.br/admin?flow=recovery` e
  `https://enpiricos-portfolio.vercel.app/admin?flow=recovery`.

O app usa o mesmo origin que abriu o login. Evitar wildcards amplos em
produção. O bootstrap também reconhece callbacks de recuperação na raiz,
mas isso não corrige uma Site URL apontando para localhost/outro projeto.
[Documentação de redirecionamentos](https://supabase.com/docs/guides/auth/redirect-urls).

Solicitar um único link no login, verificar caixa/spam, abrir o link e salvar a
nova senha. Não compartilhar o link. Não afirmar entrega na caixa postal apenas
porque a API retornou sucesso. Sem SMTP customizado, o serviço padrão possui
restrições de destinatários e limites de envio; não usá-lo como garantia de
entrega geral. [SMTP do Supabase](https://supabase.com/docs/guides/auth/auth-smtp).
