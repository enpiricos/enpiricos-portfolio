# Validação E2E — 27/11/2026

## Adendo: recuperação de senha no site e seção de projetos

- Build TypeScript/Vite e compilação dos testes aprovados; três testes PGlite aprovados (14 asserções), incluindo preservação do novo controle global de projetos em reexecuções.
- Recuperação: 26/27 cenários aprovados na execução ampliada; o cenário restante detectou uma corrida real ao recarregar enquanto `getUser` estava pendente. A consulta de papel administrativo concluía antes e liberava o timeout de URL inválida. Corrigido para aguardar a validação Auth; reteste específico aprovado. Não equivale a uma única execução integral com 27 aprovados.
- O SDK real processa callbacks fictícios e todas as chamadas Auth são interceptadas. Inclui envio sem login, resposta genérica para endereço desconhecido, intervalo de reenvio, link inválido/expirado, confirmação/mínimo de senha, falhas com preservação do formulário, retomada validada e trocas de conta. Cliente efêmero impede que o PUT use a identidade de outra aba.
- Telas de solicitação e nova senha verificadas em 375 e 1440px, sem rolagem horizontal; capturas ficam em arquivos ignorados.
- Regressões: 41/47 aprovadas, incluindo os sete cenários da seção de projetos. Os seis cenários restantes excederam o orçamento global durante execução concorrente no Windows e foram encaminhados a reteste serial. O login/restauração/logout já passou em reteste. O prazo global padrão foi ampliado de 30 para 60s, sem alterar os 5s das asserções.
- Evidências locais: `tests/.artifacts/auth-recovery-4181-report.json`, `auth-recovery-4181-refresh-retest-report.json`, `recovery-release-regressions-report.json` e `recovery-release-timeouts-retest-report.json`. A última execução estava em andamento ao registrar este adendo; a memória registra a confirmação posterior do CI/deploy.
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
