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
