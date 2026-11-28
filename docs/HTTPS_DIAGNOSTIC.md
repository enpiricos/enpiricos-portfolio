# Diagnóstico HTTPS — 27/11/2026

## Resultado observado nesta rede

| Endereço | Resultado |
| --- | --- |
| `https://enpiricos.com.br/` | HTTP 200, validação TLS aprovada por curl/Schannel e OpenSSL |
| `https://www.enpiricos.com.br/` | Certificado apresentado com emissor Fortinet; curl retorna SEC_E_UNTRUSTED_ROOT e OpenSSL retorna unable to get local issuer certificate |
| `https://enpiricos-portfolio.vercel.app/` | HTTP 200 e validação TLS aprovada |

O certificado do domínio sem `www` tem emissor Let's Encrypt YR1, SAN
`enpiricos.com.br` e validade de 20/11/2026 a 18/02/2027, em UTC. A cadeia
validou até ISRG Root X1. O certificado observado para `www` é reemitido por
Fortinet, não pela mesma autoridade pública. Não concluir que esse seja o
certificado recebido por visitantes de outras redes.

Os registros DNS consultados apontam para a Vercel. As respostas HTTP dos dois
hosts redirecionam para HTTPS com status 308. Não foi necessário alterar DNS.

No navegador integrado, o domínio sem `www` abriu normalmente. A inspeção de
DOM/performance retornou `isSecureContext: true`, nenhuma requisição HTTP e
nenhum recurso embutido com URL HTTP. O manifesto do domínio confirmou o build
`3880d16`. Isso não reproduz nem explica sozinho o alerta específico mostrado
no Edge do usuário para o domínio sem `www`.

## Interpretação e próxima ação

Há evidência de inspeção/substituição de certificado por Fortinet no caminho
da conexão para `www`. A correção depende de revisar a política de inspeção
SSL/filtro da rede com o responsável pelo firewall. Não é motivo, por si só,
para comprar, remover ou reemitir o certificado da Vercel.

1. Confirmar se o computador está em rede corporativa ou com FortiClient/VPN.
2. Comparar os dois endereços em outra rede autorizada, por exemplo no celular
   usando dados móveis, sem aceitar exceções de certificado.
3. Pedir à TI para verificar a cadeia e a política aplicada aos dois hostnames.
   Se a empresa exige inspeção HTTPS, a confiança na CA corporativa deve ser
   administrada pela TI, não importada de uma página desconhecida.
4. Se o Edge ainda alertar no domínio sem `www`, obter o emissor e o resultado
   da aba Segurança do DevTools para separar certificado, conteúdo e estado
   local do navegador.

Não foram desativadas validações TLS, instaladas autoridades certificadoras,
alteradas políticas de firewall, configurações da Vercel ou registros DNS.
Nenhum certificado privado/chave foi solicitado ou armazenado.

Referências: [inspeção SSL da Fortinet](https://docs.fortinet.com/document/fortigate/7.4.5/administration-guide/122078/deep-inspection),
[painel Segurança do Edge](https://learn.microsoft.com/en-us/microsoft-edge/devtools/security/),
[diagnóstico de domínios da Vercel](https://vercel.com/docs/domains/troubleshooting).

## Nova verificação — 28/11/2026 (UTC)

### Pedido e limites

Repetir o diagnóstico do alerta **“Não seguro” no Edge apesar de certificado
válido**, preservando o resultado de 27/11 como histórico. Leitura integral em
UTF-8 de [AGENTS.md](../AGENTS.md), [PROJECT_MEMORY.md](../PROJECT_MEMORY.md) e deste documento realizada antes dos
testes. Esta seção é a única edição versionada desta investigação; as alterações
concorrentes do aplicativo e da memória foram preservadas.

Não houve alteração de Vercel, DNS, Windows/CA, firewall ou VPN; nenhum login,
envio de formulário, alteração de dados reais, build, E2E do aplicativo local,
commit ou push. Houve somente consultas públicas e navegação no site publicado.
Scripts, respostas DNS, logs TLS/HTTP, certificados públicos PEM e relatório CDP
ficam em [tests/.artifacts/https-current](../tests/.artifacts/https-current/),
diretório confirmado como ignorado pelo Git. Nenhuma chave privada foi obtida.

### Relógio, ferramentas e TLS/HTTP

- Primeira rodada CLI: **20:58:10–20:58:13 UTC**. Rodada detalhada:
  **21:00:34–21:00:36 UTC**, pelo relógio Windows convertido com
  `[DateTime]::UtcNow`. Os cabeçalhos HTTP da primeira rodada informaram
  `Date: Sat, 28 Nov 2026 20:58:11/12/13 GMT`, coerentes com o relógio usado.
  Isso não é uma auditoria de sincronização NTP nem mede o relógio de outro PC.
- `curl.exe 8.22.0`, backend **Schannel**, com validação normal. HEAD na primeira
  rodada e GET descartando o corpo na segunda; sem `-k`, `--insecure`,
  `--ssl-no-revoke` ou troca de CA. Os GETs com `-L` terminaram com exit code 0
  e `ssl_verify_result=0` nos seis caminhos HTTP/HTTPS.
- **OpenSSL 3.5.9**, instalado em `C:/Program Files/Git/usr/bin/openssl.exe`:
  `s_client -connect HOST:443 -servername HOST -verify_hostname HOST
  -verify_return_error -showcerts`. Foi usada a confiança padrão da instalação,
  sem importar CA ou aceitar erro. Os três handshakes terminaram com exit 0,
  `Verification: OK`, `Verify return code: 0 (ok)` e TLS 1.3,
  `TLS_AES_128_GCM_SHA256`. SAN/validade/emissor foram extraídos com `x509`.

| Host | HTTPS direto | HTTP → HTTPS, GET seguido | IP remoto do GET HTTPS |
| --- | --- | --- | --- |
| `enpiricos.com.br` | 200, TLS validado | 308 para `https://enpiricos.com.br/`, depois 200; 1 redirect | `216.198.79.1` |
| `www.enpiricos.com.br` | 200, TLS validado | 308 para `https://www.enpiricos.com.br/`, depois 200; 1 redirect | `216.198.79.65` |
| `enpiricos-portfolio.vercel.app` | 200, TLS validado | 308 para `https://enpiricos-portfolio.vercel.app/`, depois 200; 1 redirect | `216.198.79.130` |

Os HTTPS diretos tiveram zero redirects. Os dois nomes personalizados respondem
separadamente; não foi observado redirecionamento de `www` para o nome sem `www`
ou vice-versa. Ambos enviaram HSTS `max-age=63072000`; o alias enviou também
`includeSubDomains; preload`. Isso não comprova inclusão numa lista de preload.

| Host | Emissor e SAN do certificado recebido | Início da validade UTC | Fim da validade UTC |
| --- | --- | --- | --- |
| `enpiricos.com.br` | Let's Encrypt **YR1**; SAN `enpiricos.com.br` | 20/11/2026 12:03:28 | 18/02/2027 12:03:27 |
| `www.enpiricos.com.br` | Let's Encrypt **YR1**; SAN `www.enpiricos.com.br` | 07/10/2026 21:36:26 | 05/01/2027 21:36:25 |
| `enpiricos-portfolio.vercel.app` | Google Trust Services **WR1**; SAN `*.vercel.app` | 31/10/2026 11:46:10 | 29/01/2027 11:46:09 |

Todos estavam dentro da validade em 28/11/2026. O wildcard cobre o alias testado.
Para os dois nomes personalizados, OpenSSL construiu a cadeia
folha → YR1 → Root YR → **ISRG Root X1**; para o alias,
folha → WR1 → **GTS Root R1**. Não foi recebido emissor Fortinet nesta rodada.
Isso não identifica a política de rede ativa nem garante o mesmo caminho em
outro horário, endereço IP, computador ou rede.

Impressões SHA-256 das folhas públicas, para comparação posterior pela TI:

| Host | SHA-256 |
| --- | --- |
| `enpiricos.com.br` | `8D:72:E8:AF:7F:FA:C0:77:BE:F3:41:8E:B1:B0:96:7F:85:C7:8E:20:12:6C:4C:32:B8:6B:03:B1:91:50:31:18` |
| `www.enpiricos.com.br` | `F7:8D:09:EF:AA:C2:C7:49:AD:C1:21:6B:22:54:4C:B3:46:D0:D9:EC:41:DA:44:47:A4:5A:1C:CD:96:65:AC:54` |
| `enpiricos-portfolio.vercel.app` | `B7:80:BC:CE:A3:10:43:38:B0:F1:DF:B6:18:D1:61:31:04:D8:0C:3B:A1:27:E1:9D:C9:30:7F:2C:9C:56:DF:C4` |

### DNS observado

Consultas `Resolve-DnsName -DnsOnly`, tipos A, AAAA e CNAME, pelo resolvedor
configurado nesta máquina, repetidas na rodada detalhada:

| Nome consultado | A (incluindo resolução do destino CNAME) | CNAME | AAAA |
| --- | --- | --- | --- |
| `enpiricos.com.br` | `216.198.79.1` | Nenhum retornado | Nenhum retornado |
| `www.enpiricos.com.br` | `64.29.17.65`, `216.198.79.65` | `d8d3fbc1d2e6f422a.vercel-dns-017.com` | Nenhum retornado; apareceu apenas o CNAME |
| `enpiricos-portfolio.vercel.app` | `64.29.17.130`, `216.198.79.130` | Nenhum retornado | Nenhum retornado |

Respostas SOA de autoridade não foram tratadas como CNAME/AAAA. A amostra é
compatível com atendimento Vercel, também identificado nos cabeçalhos HTTP.
Não equivale a auditoria de propagação global ou teste de todos os IPs; não
houve teste IPv6 com endereço AAAA, pois nenhum foi retornado.

### Navegação pública real e conteúdo misto via CDP

Verificação final em **Microsoft Edge 157.0.4341.60**, canal `msedge`, headless,
**21:33:16.706–21:33:35.032 UTC**, sem servidor local ou configuração da suíte
E2E. Foram criados contextos novos, sem sessão do usuário, com
`ignoreHTTPSErrors: false`, sem argumentos para ignorar certificados e sem
aceitar intersticiais. CDP `Security`, `Network` e `Audits` foram habilitados
antes de cada navegação. Houve rolagem da página para ativar imagens tardias.

| HTTPS navegado | HTTP final | Estado CDP final | Requisições observadas | HTTP / mixed content / falhas |
| --- | --- | --- | --- | --- |
| `enpiricos.com.br/` | 200 | `secure` | 57 | 0 / 0 / 0 |
| `www.enpiricos.com.br/` | 200 | `secure` | 57 | 0 / 0 / 0 |
| `enpiricos-portfolio.vercel.app/` | 200 | `secure` | 57 | 0 / 0 / 0 |

Nos três casos, `Security.visibleSecurityStateChanged` terminou com
`securityStateIssueIds: []`; `Network.responseReceived` do documento informou
`securityState: secure`, TLS 1.3 e SAN/emissor/datas iguais aos do CLI.
`modernSSL: true`, indicadores de assinatura fraca/SHA-1 e de TLS/cifra/troca
de chaves obsoletos foram false; transparência do certificado `compliant`.
O estado `neutral` observado antes de `secure` é transitório, anterior à
conclusão da navegação.

Não houve requisição `http:`, `mixedContentType` diferente de `none`, falha
de rede, issue de conteúdo misto/certificado/conteúdo inseguro ou aviso
correspondente no console. DOM/performance confirmaram `isSecureContext: true`,
zero recursos HTTP e zero URLs HTTP nos atributos embutidos/formulários
inspecionados. Links externos comuns não foram abertos. Uma rodada preliminar
em Chromium também abriu os três hosts com 200 e zero conteúdo misto, mas o
headless shell não emitiu eventos visíveis de Security; a classificação acima
vem da rodada posterior no Edge completo.

O DOM dos três hosts mostrou `Build 1795896415 · 9af4859`. GET público posterior
dos três manifestos confirmou commit
`9af485975fd52612709706a33ed1ac2b1462b355` e
`builtAt: 2026-11-28T20:06:55.143Z` (rodada concluída às **21:36:34 UTC**).
Isso identifica o conteúdo publicado observado, sem atribuir publicação às
alterações locais concorrentes. Evidência detalhada:
[browser-report-msedge.json](../tests/.artifacts/https-current/browser-report-msedge.json)
e [script de navegação](../tests/.artifacts/https-current/browser-probe.mjs).

### Por que o Edge pode mostrar “Não seguro” com certificado válido

O certificado válido da origem principal não comprova a segurança de todos os
recursos da página. A Microsoft documenta conteúdo misto como uma origem HTTPS
que solicita recursos inseguros, e recomenda verificar as origens no painel
Segurança. A configuração padrão tenta atualizar/bloquear esses recursos.
Fonte oficial: [Security tool do Edge](https://learn.microsoft.com/en-us/microsoft-edge/devtools/security/).

Exceções por site e a política `InsecureContentAllowedForUrls` podem permitir
conteúdo misto; `DefaultInsecureContentSetting` controla a possibilidade de
criar exceções. Se o Edge afetado reportar **`AllowedInsecureContent`**, deve-se
correlacionar o motivo completo no painel com **Conteúdo inseguro** nas permissões
do site e as políticas aplicadas ao perfil. A flag não deve ser tratada como
prova de certificado expirado nem como identificação de uma URL HTTP específica.
Não foi encontrada nessa execução, nem foram consultadas/alteradas permissões
do perfil habitual. Fontes oficiais:
[InsecureContentAllowedForUrls](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-policies/InsecureContentAllowedForUrls)
e [DefaultInsecureContentSetting](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-policies/defaultinsecurecontentsetting).

Também é possível que o resumo de segurança registre conteúdo autorizado
anteriormente com erro de certificado, enquanto o certificado da origem
principal atual seja válido. O código público do DevTools distingue
`ran-mixed-content`, `ran-content-with-cert-error` e
`displayed-content-with-cert-errors` e exibe explicações sobre conteúdo
recentemente permitido. Isso sustenta investigar estado/exceção anterior;
**não demonstra que uma simples falha TLS é sempre memorizada ou que essa seja
a causa no perfil do usuário**. Nenhuma exceção foi criada para reproduzir o
problema. Fonte primária complementar:
[implementação do painel Security do Chromium](https://github.com/ChromeDevTools/devtools-frontend/blob/main/front_end/panels/security/SecurityPanel.ts).

Schannel e Edge também não são verificadores idênticos: o Edge moderno distribui
seu próprio verificador/lista de confiança e considera raízes locais. Portanto,
sucesso no curl isoladamente não comprovaria o estado do Edge afetado. A rodada
Edge nova também passou, mas não compartilha o perfil habitual. Fonte oficial:
[verificação de certificados no Microsoft Edge](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-security-cert-verification).

A Fortinet explica que a inspeção profunda pode reemitir o certificado; CA de
inspeção não confiada pelo cliente e certificado reemitido como não confiável
são situações diferentes. O emissor e os logs permitem diferenciá-las.
Essa documentação explica a evidência de 27/11; **não prova inspeção Fortinet
na conexão de hoje**, que apresentou autoridades públicas e validou. Fonte
oficial, artigo de equipe Fortinet consultado na web:
[Untrusted certificate warning during SSL deep inspection](https://community.fortinet.com/fortigate-3/troubleshooting-tip-untrusted-certificate-warning-for-https-websites-during-ssl-deep-inspection-92584).

### Conclusão limitada e verificações opcionais no ambiente afetado

**O alerta específico do usuário não foi reproduzido nesta rodada.** Não foi
encontrado certificado vencido, hostname incorreto, cadeia rejeitada, falta de
redirect HTTP→HTTPS ou conteúdo misto nas páginas públicas exercitadas. Isso
não confirma correção do Edge habitual, nem elimina ocorrência intermitente,
políticas/extensões locais ou outro caminho de rede. Não há evidência atual
para recomendar reemissão do certificado, mudança de DNS ou configuração de
infraestrutura. Não foi identificada a razão de os resultados diferirem do
histórico.

As evidências são suficientes para encerrar este diagnóstico com os limites
acima, sem exigir nova captura do usuário. O emissor do certificado apresentado
no Edge habitual não foi informado; portanto, a causa nesse perfil permanece
**não confirmada**. Caso se deseje investigar esse ambiente posteriormente,
as verificações abaixo são opcionais, não condições para concluir esta entrega:

1. Abrir explicitamente o HTTPS de cada hostname, com DevTools → Segurança e
   Network ativos antes de recarregar. Registrar o texto completo do motivo,
   URL final, horário UTC, emissor/SAN/validade e eventuais recursos com erro.
   Não compartilhar cookies, tokens, senhas ou links de recuperação.
2. Consultar, sem alterar, a permissão **Conteúdo inseguro** dessa origem e
   `edge://policy`, procurando as duas políticas citadas. Comparar com janela
   InPrivate ou outro perfil permitido. Se a diferença seguir o perfil,
   investigar permissões, extensões e estado anterior; isso não autoriza
   desativar as proteções nem comprova automaticamente “cache”.
3. Após salvar o trabalho, reiniciar completamente o Edge e repetir é uma
   comparação de sessão possível, sem limpar dados/configurações à força.
   Não se promete que isso resolva o alerta.
4. Se houver diferença de emissor, falha TLS ou associação à rede/VPN,
   comparar em outra rede autorizada e encaminhar os horários, hostnames,
   fingerprints e motivo completo à TI. Cabe à TI verificar o certificado
   upstream, a confiança e a política efetivamente aplicada pelo Fortinet.
   Não importar CA desconhecida/Fortinet_CA_Untrusted ou ignorar o erro.

O diagnóstico público solicitado está concluído. Isso não significa que o
alerta no Edge habitual tenha sido resolvido. Uma eventual correção dependente
da TI precisará ser validada no ambiente afetado antes de ser declarada resolvida.

### Confirmação CLI adicional já concluída — 28/11/2026, 21:53 UTC

A rodada adicional terminou entre **21:53:33.101 e 21:53:34.989 UTC**, antes
do pedido de encerrar sem novos testes. Os três hosts novamente apresentaram
os mesmos emissores, SANs, datas e fingerprints registrados acima. OpenSSL com
SNI e verificação de hostname retornou `Verification: OK`,
`Verify return code: 0 (ok)` e exit 0; curl/Schannel, sem exceção TLS, retornou
HTTP 200, `ssl_verify_result=0` e exit 0. HTTP continuou redirecionando com 308
para o HTTPS correspondente. Nenhum certificado Fortinet foi recebido.

Os IPs remotos dos GETs desta amostra foram `216.198.79.1` para o domínio sem
`www`, `216.198.79.1` para `www` e `64.29.17.66` para o alias. A tabela DNS
anterior continua identificando a consulta das 21:00, não esta amostra.
Evidência sem dados de sessão/chaves:
[certificate-recheck.json](../tests/.artifacts/https-current/certificate-recheck.json).
Não houve nova rodada de navegador; o resultado CDP é o das **21:33 UTC**.

Esta confirmação não estabelece causalidade para o alerta do perfil habitual,
cujo emissor segue desconhecido. O histórico Fortinet não foi usado como prova
da causa atual. Nenhuma infraestrutura foi alterada e nenhum teste adicional
será iniciado para forçar uma explicação.
