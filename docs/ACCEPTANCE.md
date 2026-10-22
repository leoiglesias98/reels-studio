# QA reproduzível e critérios de aceitação

## Entrada e pré-requisitos

Node.js 24 e npm, `npm ci`, Rust estável com cargo/rustfmt e compilador C (SQLite bundled da Missão 3), FFmpeg e FFprobe no PATH. Playwright precisa do Chromium instalado (`npx playwright install chromium`) ou REELS_CHROMIUM_PATH apontando a uma instalação local. Windows desktop também exige MSVC/SDK/WebView2; veja README e FFPROBE_WINDOWS.md. O runner não instala pré-requisitos, inicia serviços pagos, publica ou aplica migrações.

```sh
npm run qa                     # web + Rust + e2e; sem build desktop nem scanners opcionais
npm run qa -- --suite web       # links/skills/JSON/política, harness, distribuição, lint, React, build com tsc
npm run qa -- --suite rust      # rustfmt core/host, testes reais media-core
npm run qa -- --suite e2e       # compila renderer Rust + browser + equivalência MP4 real
npm run qa -- --suite desktop   # build release Tauri locked; exige Windows
npm run qa -- --suite security  # npm audit, Gitleaks e cargo-audit dos dois lockfiles
npm run qa -- --suite all       # tudo solicitado; bloqueio/falha => exit 1
```

Os comandos individuais (`npm test`, `npm run build`, cargo test, etc.) continuam disponíveis. Build inclui TypeScript, agora também para tests/e2e. Não há segundo typecheck redundante no runner. Scripts Windows mantêm install/dev/check/build e adicionam qa; check preserva a checagem nativa anterior, qa inclui o browser.

Scanners opcionais: Gitleaks 8.30.1 e cargo-audit 0.22.2 foram avaliados nesta missão, instalados apenas em work/ no ambiente. Não há instalação global automática. Em outra máquina, obtenha uma versão oficial/revisada e confira checksum/licença; o perfil security registra bloqueado se estiverem ausentes. Cargo-audit precisa da base RustSec e npm audit da rede; falha de consulta não equivale a ausência de vulnerabilidades.

## Resultados e diagnóstico

Distribuição Windows tem verificação adicional no workflow **Windows private test
package**: compilação MSVC x64 release/VCRuntime estático padrão Tauri, testes do empacotador,
imports PE/arquitetura/subsystem, allowlist, manifesto e reabertura/hash de cada
entrada do ZIP. `npm run test:distribution` roda os testes isolados em qualquer
host Node 24. A Foundation checks permanece completa, inclusive Windows/Rust,
Playwright e exportação sintética. Upload do pacote exige repositório privado e
mantém só ZIP/checksum por sete dias; não prova abertura interativa no WebView2.
[Guia](WINDOWS_TEST_GUIDE.md) e [resultados](WINDOWS_TEST_BUILD_REPORT.md).

Cada suite grava work/qa/SUITE/report.json, summary.md e um log por etapa. JSON inclui schema, SHA real do checkout, dirty, plataforma, comandos, exit codes, duração e resultado. Os arquivos são locais/ignorados, sobrescritos na próxima execução da mesma suite; preserve uma cópia em work/ se estiver comparando casos. Não execute a mesma suite simultaneamente no mesmo checkout. Não versione outputs ou traces brutos.

| Estado | Significado | Efeito no exit code |
| --- | --- | --- |
| passed / Aprovado | comando executado e terminou com 0 | 0 somente se todos os solicitados passaram |
| failed / Reprovado | comando executado falhou | 1 |
| blocked / Bloqueado | ferramenta/pré-requisito/plataforma indisponível | 1 |
| not_run / Não executado | etapa ainda não alcançada/interrupção | nunca aprovação parcial |

O arquivo é atualizado após cada etapa; se houver interrupção, os restantes continuam not_run. Falhas/bloqueios não impedem etapas independentes da mesma suite. Um aviso de cargo-audit pode coexistir com exit 0: IDs ficam no resumo, e riscos conhecidos em SECURITY.md. Um scanner aprovado não certifica segurança.

No CI, o mesmo runner imprime sua tabela e escreve resumo sanitizado em GITHUB_STEP_SUMMARY, inclusive em falha concluída (finally). Falhas têm diagnóstico limitado de asserção/local do JSON Playwright ou cabeçalhos de erro do subprocesso; paths/strings/dados/credenciais são redigidos, sem DOM, anexos ou logs brutos. O JSON Playwright antigo é removido antes de executar, para não reportar outra execução. Não são enviados automaticamente logs brutos, screenshots, traces, vídeos pessoais ou bancos a artifacts. Exceção autorizada na Missão 4: somente MP4/JSON produzidos pelo gerador sintético fixo, com retenção de 3 dias; veja EXPORT.md. Para depurar, leia o log local relevante com buscas específicas; Playwright mantém JSON em work/qa/playwright-results.json e screenshot/trace somente em falha em test-results/. As mídias são sintéticas; uso de mídia pessoal em testes é proibido.

## Escolher a menor verificação suficiente

| Mudança | Verificação mínima pertinente | Complemento |
| --- | --- | --- |
| Docs/skills/tooling | web (inclui harness); testes novos de parsing/runner | links e retomada em contexto limpo quando observável |
| Estado/modelo/React | web + e2e do fluxo alterado | regressão StrictMode, teclado/erros/seleção |
| Rust/paths/FFprobe | rust + e2e se muda IPC/metadados | build Windows no CI |
| Tauri/permissões/dependência host | desktop Windows + rust + security | validação manual no WebView2; revisar host Cargo.toml/lock |
| Geometria/fontes/cores | web + e2e equivalence | ampliar casos sintéticos se muda contrato/tolerância |
| Persistência (Missão 3 integrada) | testes temporários de salvar/reabrir/migrar/falhar | SQLite real no Rust; IPC simulado no browser não prova persistência nativa |
| Renderização/fila | rust + web + e2e + desktop Windows | MP4 sintético real, codec/duração/áudio, cancelamento/colisões/recuperação e evidência CI |
| CI/cache | testes do runner + execução remota real | confirmar hit/miss e mesmo SHA; cache não substitui testes |

Corrija regressão demonstrada antes de ampliar testes. Depois de checks pertinentes aprovados, repita somente com mudança, falha ou hipótese concreta. Não enfraqueça expectativas/Windows para aprovar. Um PR precisa de base/head/run reais, não status de execução anterior.

## Interface e identidade

O sistema atual usa grafite (#0c0d12/#14151e), texto claro, lavanda da marca (#bda7ff) e foco visível (#b1bfff), centralizados em src/styles.css. Não inicialize shadcn/Tailwind nem copie outro produto apenas para seguir uma skill.

- Fluxo Estúdio/Biblioteca/Modelos/Fila/Configurações, uma ação principal por tarefa e estados vazios/erro honestos.
- Teclado, labels/nome acessível estável, foco, contraste e largura de 390 px sem overflow. Modal, escape e confirmação devem ser testados se forem alterados.
- Contadores e progresso de operações reais. Vídeo/fonte/logo ausente deve avisar; nenhuma mídia demonstrativa inserida no produto.
- Proporção/escala uniformes, parâmetros da composição separados dos guias aproximados. Antes de alegar fidelidade, veja EDITOR_MODEL.md.
- Fontes Canvas locais, sem downloads remotos. Screenshots documentais só com mídia sintética e revisão visual, preservando evidências históricas.
- Métricas de bundle/renderização/frames exigem baseline, caso comparável e método. Não deduza melhoria por estética ou tamanho de arquivo isolado.

## Cobertura e limites

React verifica estado/validação, modelos e ciclo de gravação/reabertura com cliente simulado. Rust usa catálogo, FFprobe e SQLite reais em diretórios temporários próprios, incluindo migrações, rollback, revisões, BLOBs, checkpoints e recuperação. Playwright descobre também presets.spec.ts (criação/aplicação/reabertura e recurso ausente). Nenhum filtro por contagem ou lista antiga de arquivos exclui os testes novos. Playwright testa browser real e contrato IPC simulado; três casos usam FFmpeg real para comparar quadros Canvas. Build Windows gera executável sem instalador; não é E2E dos seletores, WebView2, codecs variados, leitor de tela ou hardware modesto.

O papel qa-automation guia execução/revisão, sem roster obrigatório ou subagentes recursivos. Uma checagem estática de SKILL.md não prova descoberta/ativação pelo cliente. Para validar uma sessão nova, abrir Codex no checkout, ler somente AGENTS/índice, localizar a skill por uma tarefa delimitada e registrar ações observadas; não criar API/credenciais para simular isso. Se não observado, classificar não executado.

```mermaid
flowchart LR
  Scope[Escopo e contrato] --> Checks[Suites pertinentes]
  Checks --> Evidence[JSON e resumo local]
  Checks --> CI[CI no SHA do PR]
  Evidence --> Review[Revisão e limitações]
  CI --> Review
  Review --> Memory[Decisões e próximo passo]
```

Os critérios originais da Missão 0 permanecem no relatório MISSION_0_REPORT.md: desktop local gratuito, interface acessível, testes/evidências reais, CI sem segredos, sem mídia/bancos privados e sem alegar E2E nativo não executado.

## Regressão da Missão 5

Mesmas suites; nenhuma verificação Windows removida. React testa layout, fontes,
manipulação e confirmação do lote; Rust testa validação v1/v2, SQLite real,
wrapping e cancelamento do worker/páginas/reabertura. Playwright acrescenta
`mission5.spec.ts` (arraste/resize/teclado/histórico, legado/overflow e edição com
fila ativa); presets inclui campos novos e reabertura/pixels; equivalência MP4
inclui wrap Sans Bold/Serif/Mono Bold, mantendo tolerâncias anteriores.

`REELS_CAPTURE_M5=true npm run test:e2e -- --grep 'M5: arrasta'` grava captura
somente sintética em docs/images/mission5-editor.png; confirme antes de versionar.
Métricas de tempo de testes não equivalem a benchmark no i5/HDD do proprietário.
Workflow privado de pacote aceita também codex/missao-5-editor-fluido, com os
mesmos guards/retention/allowlist do PR #8; build não prova abertura GUI Windows.

## Regressão da Missão 6

As mesmas suites incluem elements.test, Preview.test, editor_v3.rs e
mission6.spec.ts. Cobertura nova: primeiro frame sem gesto/reprodução, seleção e
resize do vídeo, Ajustar/Preencher/Livre, faixas, flags/ordem, teclado/390 px,
persistência v1/v2/v3/reabertura e casos MP4 com fontes quadradas/panorâmicas,
transformação livre, planos reordenados e vídeo oculto. Tolerâncias anteriores
RGB/bbox permanecem. Eventos do adaptador Playwright incluem cleanup do plugin;
não substituem WebView2/seletores do desktop real.

Não editar/formatar fontes enquanto Playwright usa Vite: HMR altera a instância
em teste e pode invalidar a execução. Capture antes/depois apenas com os helpers
sintéticos. Build e ZIP Windows mantêm todas as verificações de distribuição;
a branch codex/missao-6-redesign-editor usa o workflow privado existente.

## Regressão da Missão 7

Perfis existentes preservados; web acrescenta font-pack (hashes/proveniência/
licenças). React verifica fronteiras, métricas e nomes; Rust inclui mission7.rs
com v4/legado/SQLite, 65 nomes através de chunks, filtros globais/paginação e
rollback. Equivalência MP4 cobre as 22 fontes novas e vídeo parcial/totalmente
fora do canvas sem afrouxar RGB/bbox. Playwright M7 verifica área segura, lote,
fontes, substituição de imagem e filtros/nomes. `REELS_CAPTURE_M7=after` grava
somente capturas sintéticas; revise antes de versionar. Não editar/formatar
fontes enquanto Playwright estiver usando Vite.

Node deste ambiente resume execução isolada por arquivo; para contagens
explícitas também foram usados `node --test --test-isolation=none
scripts/harness.test.mjs` e `node --test --test-isolation=none
scripts/windows-package.test.mjs`. Isso não remove nenhum teste ou isolamento
de banco/fixture; não muda scripts do CI. Windows ainda exige execução real
no Actions e aceitação manual do proprietário para GUI/WebView2.

## Revisão da Missão 8

Mesmo QA integral, quatro jobs Foundation e pacote Windows privado.
mission8.spec.ts verifica cinco áreas, largura 390/1280/1640, detalhes por
teclado, edição/aplicação sem novas leituras de vídeo e erro de vídeo ausente.
Capturas antes/depois reproduzíveis e critérios no [sistema visual](VISUAL_SYSTEM.md);
[relatório](MISSION_8_REPORT.md). Grupos técnicos recolhem com summary/Enter,
sem remover verificações precisas. Não confundir estrutura responsiva,
compilação e adaptador IPC com teste GUI Windows ou benchmark em HD.

## Workspace da continuação 8B

QA integral continua descobrindo todos os testes. preferences.test.tsx verifica
esquema/localStorage isolado, reabertura, versões/JSON/falhas sem apagar dados.
mission8b.spec.ts verifica resize rAF com uma gravação por gesto, cancelamento,
setas, foco que amplia canvas sem remontar player, controles, reset, aplicação
e DPR 1,5 emulado em 1280/960/390 px. Precisão de enquadramento abre seu grupo
avançado antes da operação; tolerâncias anteriores de geometria/RGB permanecem.
REELS_CAPTURE_M8B=before/after usa cinco telas e estado sintético comparável.
Windows real e hardware/DPI do proprietário permanecem validação manual, após
o término de sua exportação anterior. [Relatório](MISSION_8_REPORT.md).
