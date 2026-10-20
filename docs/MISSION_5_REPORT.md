# Missão 5 — editor direto e texto previsível

## Estado atual após a integração do PR #8

Atualização solicitada em 2026-10-20: o PR #8 foi integrado por squash à main
`1678c148b3971c01ea4ec7c57e766cb0b148ba27`. A branch existente da Missão 5
incorpora essa main; o PR #9 continua aberto e não é integrado automaticamente.
[Relatório desta resolução](#resolução-dos-conflitos-do-pr-9-com-main-1678c14)
contém conflitos, preservação, testes e ponto de retomada. As seções da entrega original
conservam seus SHAs/resultados históricos.

## Base e escopo original

Main conferida por fetch: `dc2abde1d1d3fa3b50ebf52eb6783fdc99f4e77a`.
Branch: `codex/missao-5-editor-fluido`, iniciada em `d9b4b47` para preservar
integralmente a distribuição privada do PR #8, **aberto e não integrado** na
consulta inicial. O PR desta missão terá base main e incluirá esses commits
pendentes; nenhum PR foi integrado automaticamente. Reconfirmar o estado antes
de retomar. Missão 6 e release pública permanecem fora do escopo.

O proprietário relatou execução real no seu Windows: importação, editor, modelos
e exportação MP4 funcionavam. Relatou cortes de texto, manipulação difícil,
fluidez e controle da fila. Essa validação é do proprietário, não uma execução
interativa Windows deste agente. Referência de hardware solicitada: i5-3470,
16 GB, RTX 3050 6 GB e HDD; esse computador não está disponível neste ambiente.

## Diagnóstico e implementação

- O layout anterior dividia exclusivamente em Enter e recortava pela caixa, tanto
  no Canvas quanto em fontdue. A nova **Composition v2** acrescenta `layout`,
  `weight`, `padding` e `leading`. A quebra greedy prefere espaços, divide palavras
  compridas e preserva parágrafos. Não reduz fonte nem remove texto silenciosamente.
- `font-metrics.json` é gerado dos seis TTF imutáveis pelo exemplo Rust
  `font_metrics`. TS e Rust usam os mesmos avanços de glifo, sem kerning no modo
  wrap; cada glifo é posicionado explicitamente. Canvas e exportação usam
  Liberation Sans, Serif e Mono em Regular/Negrito, sem CDN/fontes do sistema.
  Licença OFL e origem/hash documentados em public/fonts/README.md.
- Prévia avisa caixa insuficiente ou caracteres não suportados. Exportação do
  modo wrap recusa overflow em vez de entregar MP4 com texto truncado. Aumente
  caixa, reduza tamanho ou ajuste margens/entrelinhas. O aviso não é um ajuste
  automático disfarçado.
- Textos e imagens podem ser selecionados na prévia/lista, arrastados e
  redimensionados pelo canto. A imagem mantém proporção; textos ajustam largura
  e altura. Movimento fica limitado ao canvas e encaixa próximo do centro;
  Alt suspende encaixe. Guias de plataforma continuam aproximadas e não exportadas.
- Setas movem 1 px do canvas, Shift 10 px; a alça aceita setas. Delete/Backspace
  remove a camada focada; Escape cancela gesto. Campos numéricos, centralização,
  duplicação/exclusão e navegação por Tab complementam o mouse. Ctrl/Cmd+Z,
  Ctrl+Shift+Z/Ctrl+Y fora dos campos acionam histórico; digitação mantém undo nativo.
- Movimento usa estado transitório local coalescido por requestAnimationFrame.
  Só pointerup confirma uma alteração no histórico/autosave, evitando 40 snapshots
  para um arraste. Cancelamento de ponteiro não confirma. Não altera src do vídeo,
  não recarrega imagens/fontes nem chama FFprobe ao editar. Reprodução segue 30 fps,
  sem loop contínuo quando pausada. Fontes nativas são parseadas/cacheadas uma vez.
- Zoom da prévia é de interface; coordenadas usam o retângulo real exibido e
  continuam em frações do canvas. Snapshots aplicados por vídeo permanecem separados
  do draft. Seleção/navegação não apagam o trabalho.
- **Cancelar tudo** exige confirmação e permite incluir ou preservar a tarefa
  em processamento. Backend cancela pendentes/confirmações/interrompidas numa
  transação, sem depender da paginação, e sinaliza o worker sob o mesmo lock da
  seleção de tarefas. Repetição é segura. Running só vira cancelado depois do
  encerramento real; publicação iniciada termina com segurança. MP4s concluídos,
  originais e presets não são apagados. Novos envios posteriores são novos trabalhos.

## Persistência e segurança

Composition v1 é aceita no Rust e convertida em memória no frontend para v2 com
`layout=legacy`, peso 400, padding 0 e entrelinhas 1,2: **aparência antiga preservada**.
Ativar Quebra automática é uma decisão explícita. Documentos legados não são
reescritos ao listar/carregar. Uma gravação/atualização explícita ou autosave após
restauração usa v2; a proteção de revisões e checkpoint da Missão 3 é mantida.

`studio.sqlite3` continua esquema v2, Session v1 e `queue.sqlite3` esquema v1:
JSON já é o payload versionado, portanto não é necessária migração SQL.
Snapshots v1 existentes da fila continuam renderizáveis. Versão futura/chaves,
pesos/fontes inválidos são recusados no backend sem substituir dados. Aplicativos
antigos podem recusar composições v2: antes de trocar de versão, feche normalmente
e preserve cópia da pasta privada inteira, conforme PERSISTENCE.md.

Sem nova permissão Tauri, plugin genérico, origem de rede, shell livre, SQL do
frontend, telemetria ou dependência paga. `cancel_all` é variante do enum já
controlado `export_command`, com confirmação validada. Fontes são assets próprios
licenciados, não mídia pessoal. Vídeos/bancos/logs/traces não entram no Git nem no
artifact privado; o pacote continua apenas executável/guia/manifesto/licenças.

## Verificações e resultados

Baseline limpo d9b4b47: `npm run qa` aprovado — lint, 46 testes React, 34 Rust,
15 Playwright, harness 11, distribuição 5 aprovados/2 não aplicáveis Linux,
TypeScript/build web e rustfmt. Relatórios completos ficam ignorados em work/.

Validação local executada em Linux (Node 24, Rust estável, FFmpeg/FFprobe local,
Chromium):

| Verificação | Resultado observado |
| --- | --- |
| `npm run qa` completo após correções principais | Aprovado: 58 React, 40 Rust (22 unitários, 14 exportação/fila, 4 mídia), 24 Playwright; lint/TS/web/rustfmt/harness/distribuição |
| `npm run qa -- --suite web` após comando de área segura e rótulo final | Aprovado: **59 React**, lint/TS/build, harness 11, distribuição 5 aprovados/2 não aplicáveis Linux |
| Playwright direcionado `--grep 'M5:'` após esses últimos ajustes | **3/3 aprovados**, incluindo enquadramento na área segura e cancelamento com rótulo final |
| `npm run qa -- --suite security` | Exit 0; npm audit zero vulnerabilidades, Gitleaks sem achados; cargo-audit mantém 1 aviso core/6 host documentados em SECURITY.md |
| `npm run qa -- --suite desktop` neste host | **Bloqueado** por plataforma Linux; exit 1 esperado, sem declarar build Windows local aprovado |
| Windows/CI do código publicado e8cce72 | Aprovado, inclusive Rust, Tauri release e MP4 sintético decodificado; links abaixo |

Nenhuma expectativa, tolerância, timeout ou teste Windows foi removido para aprovar.
Os quatro casos MP4 M4 e três PNG históricos continuam; seis casos MP4 novos
cobrem Sans/Serif/Mono × Regular/Negrito com título acentuado e quebra real.
Nas dez comparações MP4 locais, 97,5078–98,9692% das amostras externas ao texto
ficaram em RGB≤16/255, bbox diferiu no máximo **1 px** (limites mantidos >97%,
≤4 px). Nos novos wrap: 97,9936–98,1909%. Não é igualdade pixel a pixel.

Medição sintética final dirigida: 60 amostras após 5 de aquecimento, 1 título e
Canvas 1080×1920 no Chromium Linux. Layout: mediana **0,1 ms**, p95 **0,2 ms**;
submissão de desenho Canvas: mediana **1,6 ms**, p95 **2,0 ms**. Não inclui conclusão
GPU, decodificação completa, I/O de HDD nem todo o lote. Arraste de 40 eventos
via Playwright levou 736 ms incluindo automação; não é um benchmark de FPS.
A asserção confirmou **zero requisições adicionais de vídeo durante a edição**.
Sem comparação cronometrada com o binário antigo ou promessa de desempenho no i5.

![Editor da Missão 5 com vídeo e logo inteiramente sintéticos](images/mission5-editor.png)

O comando **Enquadrar camada na área segura** ajusta a camada à guia escolhida,
preservando aspecto da imagem e sem reduzir fonte; testes cobrem as três guias.
Avisos de erro/gravação foram preservados ao compactar os painéis superiores.
Testes novos cobrem arraste/resize/teclado/histórico, wrapping/overflow/fontes,
compatibilidade v1/v2, reabertura SQLite real e cancelamento de todas as páginas,
worker real, limpeza própria, idempotência e recuperação. Browser usa IPC simulado;
FFmpeg/Rust/SQLite são executados realmente nos respectivos testes nativos.

Falhas intermediárias investigadas: importação JSON exigiu atributo `type: json`
no Node 24/Playwright; campos numéricos exigiram seletores acessíveis inequívocos;
fixtures históricas passaram a declarar layout/peso/margem originais explicitamente
para não herdar os novos padrões. Tolerâncias e verificações Windows são mantidas.
Uma repetição de Playwright encontrou porta ocupada por outra execução própria;
execuções seguintes são sequenciais, sem relaxar configuração do servidor.

## Teste Windows pelo proprietário

Siga [download e dependências oficiais](WINDOWS_TEST_GUIDE.md), usando o artifact
da execução desta branch. Extraia numa pasta nova e confira SHA/manifesto.
O abridor e diretório privado do aplicativo permanecem os mesmos: não apague bancos.

1. Importe dois vídeos sintéticos ou próprios autorizados, horizontal e vertical.
2. Em Textos, escreva título acentuado longo, escolha fonte/peso, ajuste largura,
   margem e altura até remover aviso de overflow; confira Enter e quebra automática.
3. Arraste, redimensione, centralize; teste setas, Shift, undo/redo e zoom da prévia.
4. Adicione logo PNG/JPEG próprio, ajuste sem distorcer e alterne os vídeos.
5. Salve modelo com novo nome, feche normalmente/reabra, restaure e confira os ajustes.
   Confira um modelo antigo antes de optar por ativar a nova quebra.
6. Exporte lote pequeno para NTFS. Enquanto processa, edite o próximo lote. Na Fila,
   confira Cancelar tudo com a opção da tarefa atual desmarcada e depois marcada.
   Aguarde estados finais; preserve originais/resultados anteriores. Reabra e confira
   que pendentes canceladas não voltam automaticamente à fila.
7. Compare os MP4s com a prévia; registre diferenças de layout e lentidão com
   dimensões/duração/quantidade, sem anexar banco, mídia pessoal ou logs sensíveis.

## Limitações

Sem teste deste agente no hardware informado ou GUI WebView2 Windows. CI build,
Canvas Chromium e IPC simulado não substituem isso. Sem suporte novo a emojis,
combining marks ou scripts que exigem shaping; recusados/avisados. Sem fontes
externas, outline/shadow nesta entrega, rotação livre, agrupamento/multisseleção
ou resizing por todas as bordas. Caixa wrap tem altura explícita, diagnóstico e
ajuste manual previsível, sem auto-fit de fonte. Limites anteriores de camadas,
Unicode, HDR/ICC e filesystem permanecem.

Preparação raster pode atrasar o cancelamento; crash antes do reconhecimento de
cancelamento da tarefa running a torna interrompida, exigindo reinício explícito,
não conclusão inventada. Tarefas pendentes canceladas já estão confirmadas no SQLite.
Publicação é trecho crítico não cancelável. O aviso de overflow usa métricas
conservadoras de altura; antialiasing e compressão continuam com tolerâncias medidas.


## Arquivos e retomada

- Produto: src/editor (modelo, layout, pintura, gesto, contexto/histórico),
  src/export (comando/diálogo da fila e proteção contra poll antigo), App/styles;
  crates/media-core (validação, fontes/layout/raster e cancelamento), adaptação
  tipada em src-tauri/src/export.rs. Sem mudanças de lockfiles, permissões,
  identificador do app, codecs/perfil de saída ou esquema SQL.
- Assets: quatro TTF OFL adicionais e tabela gerada; exemplo Rust regenerador;
  captura sintética. Licença original preservada e hashes/origem registrados.
- QA: testes React/hooks, Rust temporário/FFmpeg, Playwright/legado/presets e
  equivalência. Workflow privado de pacote inclui esta branch, mantendo guards.
- Memória: README, ARCHITECTURE, EDITOR_MODEL, PERSISTENCE, EXPORT, SECURITY,
  DECISIONS, ROADMAP, SKILLS, ACCEPTANCE e este relatório. Documentos históricos
  das missões anteriores e guia/distribuição do PR #8 foram preservados.

Próxima ação após revisão: proprietário validar GUI/hardware com o pacote privado abaixo; conferir novos checks do PR se houver outro commit.
Depois da revisão, proprietário valida GUI/hardware com as instruções acima.
Não integrar PR automaticamente, não alterar privacidade e não iniciar Missão 6.


## Primeira execução CI e correções verificáveis

Head 1013f08, [Foundation 39343325766](https://github.com/leoiglesias98/reels-studio/actions/runs/39343325766):
frontend e segurança aprovados; media-core e desktop-check falharam. O
[empacotamento 39343259981](https://github.com/leoiglesias98/reels-studio/actions/runs/39343259981)
também falhou; não gerou pacote utilizável.

- Windows: TypeScript escolheu `manipulation.ts` ao resolver o componente
  `Manipulation.tsx` em filesystem sem distinção de caixa. Componente renomeado
  para **LayerOverlay.tsx**, com basename distinto. Harness agora recusa colisões
  equivalentes `.ts/.tsx` também no Linux e publica códigos de erro TypeScript
  sanitizados no diagnóstico desktop. Não altera paths/permissões do produto.
- Linux: teste histórico de reabrir fila falhou após drop do owner. Novo teste
  determinístico mantém um filho forkado vivo antes de exec: antes da correção,
  reabertura falha com “Outra instância controla a fila”; depois, passa. CLOEXEC
  só fecha no exec, e fechar a cópia do FD do pai pode deixar o flock no filho.
  **QueueLock libera explicitamente o lock após fechar SQLite**, inclusive ao
  falhar abertura, sem liberar lock de outra instância. Teste original mantido,
  sem serializar suite, retries, aumento de timeout ou remoção de expectativa.
  Teste de fork usa somente chamadas libc async-signal-safe no filho e o recolhe
  antes das asserções. É específico Linux: total passa a 41 nativos no Linux,
  e 38 casos aplicáveis no Windows (21 unitários, 14 exportação/fila e 3 mídia).
  Além do fork, timeout/symlink Unix já eram específicos de plataforma.
  Nenhum teste Windows foi removido.

Revisão adicional de desempenho, separada do cenário normal: oito caixas mínimas
com 1.200 caracteres cada (overflow avisado e exportação recusada), 20 pinturas
no Chromium Linux: mediana 7,3 ms, p95 13,9 ms; primeiro layout 9,2 ms. Isso mede
submissão Canvas, sem I/O/GPU concluída. Não é evidência no PC i5 do proprietário.
A implementação não adiciona bibliotecas/serviços para otimização especulativa.

Após essas correções, verificações locais executadas novamente: web (59 React,
lint, TypeScript/build e distribuição) aprovado; Rust **41/41** Linux aprovado;
Playwright completo **24/24** aprovado; harness atualizado **13/13** aprovado e
checagem do repositório aprovada. O teste determinístico de herança do lock teve
falha antes e aprovação depois. Não há alteração de schema, dependência ou perfil
FFmpeg nessa correção. Windows e pacote foram confirmados na execução do código e8cce72 registrada abaixo.


## Entrega original publicada e resultados CI do código (histórico)

[PR #9 para main](https://github.com/leoiglesias98/reels-studio/pull/9), aberto,
sem merge/auto-merge. Commits de produto: 1013f08 + e8cce72. O PR #8 continua
preservado como base não integrada; main não foi alterada por esta tarefa.

Head de código validado: `e8cce72e212dab6f310cfaac912fd1f56e415ceb`.

| Workflow / job | Resultado |
| --- | --- |
| [Foundation checks 39343921553](https://github.com/leoiglesias98/reels-studio/actions/runs/39343921553) — frontend | Aprovado: web/lint/TS/React/harness/distribuição e Playwright/equivalência |
| Mesmo run — media-core Linux | Aprovado: rustfmt, Rust incluindo regressão do lock; exportação sintética e decodificação integral |
| Mesmo run — security | Aprovado pelos scanners; avisos conhecidos 1 core/6 host permanecem, sem supressão |
| Mesmo run — desktop-check Windows | Aprovado: Rust aplicável, Tauri release locked (162,67 s nesta execução), MP4 sintético e decodificação integral |
| [Windows private test package 39343917231](https://github.com/leoiglesias98/reels-studio/actions/runs/39343917231) | Aprovado: build Windows x64, **7/7** testes do empacotador, inspeção PE/allowlist/licenças/manifesto e ZIP **494 arquivos** verificado |

Artifact privado: **reels-studio-windows-x64-test**, ID `12231020137`,
7.994.079 bytes, expira **2026-10-26 23:55:05 UTC**.
[Baixar pelo GitHub autenticado](https://github.com/leoiglesias98/reels-studio/actions/runs/39343917231/artifacts/12231020137).
O primeiro ZIP é o envelope do artifact GitHub; siga as duas extrações do guia.

- SHA-256 do ZIP interno de distribuição: `bbec2de6b63e9e8417c10e2885a42289c9b58244f139162ef9ebec5ab0cbd7c1`.
- SHA-256 do executável: `221e7c51eb91f45a142aef80819912aa49159c2ba87d57456b09ac40eded3d60`.
- Hash do envelope do artifact (diferente do ZIP interno): `276ff6536e2819c65582345eab649e97fc596c474f8d993b99771f3c9e216cf0`.

Sem FFmpeg/FFprobe redistribuído, bancos, mídia pessoal, logs ou traces no pacote.
WebView2 e ferramentas locais seguem o guia oficial do PR #8; não se instala
Node/Rust no PC do proprietário. SmartScreen: confira origem/hash e instruções do
guia; não desative proteções. Não há assinatura Authenticode nesta versão de teste.
As seis fontes são do pacote Debian fonts-liberation 1:2.1.5-3; a licença instalada
foi conferida como SIL OFL 1.1 e coincide com a licença preservada no repositório.

O commit seguinte registra somente documentação. Não muda código/assets/configuração
do pacote e8cce72. Os checks do PR continuam exigidos para esse commit; o estado
atual final e o link da execução ficam também no corpo do PR, evitando confundir
artifact anterior, código validado e revisão de documentação.

Runs de push Foundation cancelados automaticamente pelos correspondentes runs de
pull_request seguem a política de concorrência existente; não são falhas ocultadas.
A primeira execução falhou e foi diagnosticada acima; a execução corrigida passou.
Abertura interativa, seletores/SmartScreen/WebView2 e desempenho no i5/HDD permanecem
**não testados por este agente** e precisam da verificação do proprietário.

Arquivos específicos da Missão 5 (comparação d9b4b47..e8cce72, além dos commits do
PR #8 preservados):

```text
.github/workflows/windows-test-package.yml
README.md
crates/media-core/examples/font_metrics.rs
crates/media-core/src/composition.rs
crates/media-core/src/lib.rs
crates/media-core/src/queue.rs
crates/media-core/src/queue/runner.rs
crates/media-core/src/render/layers.rs
crates/media-core/src/storage.rs
crates/media-core/src/typography.rs
crates/media-core/tests/export.rs
docs/ACCEPTANCE.md
docs/ARCHITECTURE.md
docs/DECISIONS.md
docs/EDITOR_MODEL.md
docs/EXPORT.md
docs/MISSION_5_REPORT.md
docs/PERSISTENCE.md
docs/ROADMAP.md
docs/SECURITY.md
docs/SKILLS.md
docs/images/mission5-editor.png
public/fonts/LiberationMono-Bold.ttf
public/fonts/LiberationMono-Regular.ttf
public/fonts/LiberationSans-Bold.ttf
public/fonts/LiberationSerif-Bold.ttf
public/fonts/README.md
scripts/harness.test.mjs
scripts/qa-diagnostics.mjs
scripts/repository-checks.mjs
src-tauri/src/export.rs
src/App.tsx
src/editor/Controls.tsx
src/editor/Editor.tsx
src/editor/LayerOverlay.tsx
src/editor/Preview.tsx
src/editor/font-metrics.json
src/editor/interaction.test.ts
src/editor/manipulation.ts
src/editor/model.test.ts
src/editor/model.ts
src/editor/paint.ts
src/editor/scene.ts
src/editor/typography.ts
src/editor/useEditor.ts
src/export/Export.test.tsx
src/export/Queue.tsx
src/export/client.ts
src/export/useExport.test.ts
src/export/useExport.ts
src/styles.css
tests/e2e/editor.spec.ts
tests/e2e/equivalence.spec.ts
tests/e2e/export-equivalence.spec.ts
tests/e2e/mission5.spec.ts
tests/e2e/presets.spec.ts
```


## Resolução dos conflitos do PR #9 com main 1678c14

### Base e conflitos reais

Branch existente `codex/missao-5-editor-fluido`, HEAD inicial `5075966`, checkout
limpo. Fetch confirmou main `1678c148b3971c01ea4ec7c57e766cb0b148ba27` e API confirmou
PR #8 merged=true nesse commit; PR #9 aberto, mergeable=false/dirty.
Main foi incorporada localmente à branch com `git merge --no-commit --no-ff
origin/main`; isso não integra o PR #9 à main.

A árvore completa da main 1678c14 é **idêntica** à árvore d9b4b47, já ancestral da
Missão 5. O squash mudou a ancestralidade: Git usou dc2abde como merge-base e
reencontrou alterações já presentes. Os conflitos foram reproduzidos e resolvidos:

| Arquivo | Conflito | Resolução |
| --- | --- | --- |
| .github/workflows/windows-test-package.yml | add/add; lista de branches | Mantida a versão da Missão 5, incluindo ambas as branches de teste. Preservados build Tauri, checkout, PE/ZIP/manifesto/licenças, Actions fixadas, contents read, guard de repositório privado e retenção de 7 dias |
| docs/ROADMAP.md | estado antigo vs Missão 5 | Preservado o estado da Missão 5 e relato atribuído ao proprietário; atualizado PR #8 integrado/main 1678c14. Sem regressão para “Missão 5 não iniciada” |
| scripts/repository-checks.mjs | formatação do laço de workflows | Mantida a versão M5: todos os workflows continuam auditados; guard de módulos ambíguos Windows preservado. Nenhuma regra de segurança removida |

Após resolver e antes de atualizar documentação, `git diff HEAD` e
`git diff --cached HEAD` ficaram vazios: o conteúdo resultante era integralmente
igual ao HEAD inicial 5075966. A integração é de ancestralidade e memória, não
uma reimplementação do produto.

### Preservação e pacote Windows

Comparações byte a byte contra a main e contra 5075966, registradas em work/
ignorado, verificam:

- Scripts/launcher/licenças de distribuição e relatório histórico Windows idênticos
  à main, incluindo download FFmpeg verificado, PE x64, VCRuntime estático,
  WebView2 externo, allowlist/manifesto/hashes e ZIP validado.
- Workflow Foundation, capabilities/permissões/CSP/configuração Tauri preservados.
- Todo `src`, `crates`, `src-tauri`, `public`, testes e manifests/lockfiles do produto
  idênticos a 5075966: arraste, resize, wrap, fontes, controles, Cancelar tudo,
  SQLite/presets/recursos/restauração e correção QueueLock preservados.
- Guia Windows ganha somente instrução para escolher a execução da branch M5 e
  conferir SHA/manifesto, evitando baixar o pacote da main M4 com o mesmo nome.
  Dependências oficiais, verificações e instruções de SmartScreen permanecem.

O novo pacote foi compilado pelo workflow privado a partir do commit desta
integração, `a5041f4800e44e2747d9e7c244a9ce442bc21bff`. A prova de inclusão M5 combina árvore de fontes preservada, checkout
real do commit, build de frontend/host, testes comportamentais dos mesmos fontes
e manifesto com SHA. Não é uma declaração de abertura interativa WebView2.
Sem release pública, alteração de privacidade, binários FFmpeg, vídeos pessoais,
bancos, credenciais, logs ou traces adicionados ao Git/pacote.

### Verificações desta atualização

Executadas em 2026-10-20 sobre a integração resolvida, antes do commit:

| Comando / verificação | Resultado real |
| --- | --- |
| `npm run qa` | Aprovado; todos os 11 passos |
| Harness / testes do runner | Aprovado; 13 testes |
| Distribuição no Linux | 5 aprovados; 2 específicos de Windows não aplicáveis neste host |
| ESLint / TypeScript / Vite | Aprovados |
| React/Vitest | 59 testes, 9 arquivos, aprovados |
| Rust core + SQLite/FFmpeg reais | 41 testes aprovados (22 unitários, 15 exportação/fila, 4 mídia); nenhum ignorado |
| Playwright | 24 aprovados, incluindo editor/modelos/fila e equivalência com render Rust/FFmpeg sintético |
| `npm run qa -- --suite security` | Aprovado: npm audit sem vulnerabilidades, Gitleaks sem achados; cargo-audit exit 0 com 1 aviso core / 6 host, já documentados em SECURITY.md e não suprimidos |
| `npm run qa -- --suite desktop` local | **Bloqueado**, exit 1 esperado: host Linux, perfil exige Windows/CI. Não é falha de produto nem aprovação de desktop |
| Preservação por hashes / `git diff --check` | Aprovados: 99 arquivos do produto, 11 de distribuição, workflow Foundation e 4 capabilities/permissões idênticos às referências |

Não houve falhas nos testes executáveis neste host. Não foi executada GUI
WebView2, teste no hardware do proprietário ou build Tauri Linux (GTK/WebKit).
### CI real da integração e entrega Windows

Commit de integração publicado: **`a5041f4800e44e2747d9e7c244a9ce442bc21bff`**,
com pais 5075966 (Missão 5) e 1678c14 (main/PR #8). A consulta ao PR #9 depois
do push confirmou base 1678c14, `mergeable=true`, aberto e `merged=false`.

[Foundation checks 39458908154](https://github.com/leoiglesias98/reels-studio/actions/runs/39458908154),
evento pull_request, SHA a5041f4, **concluído com sucesso nos quatro jobs**:

| Job | Resultado confirmado |
| --- | --- |
| frontend | Aprovado: harness, distribuição aplicável Linux, lint, 59 React, TypeScript/Vite e 24 Playwright/equivalência |
| media-core | Aprovado: formatação e Rust Linux/SQLite/FFmpeg reais |
| security | Aprovado: npm audit/Gitleaks; cargo-audit mantém 1/6 avisos conhecidos, sem supressão |
| desktop-check | Aprovado: Rust Windows, build Tauri locked e MP4 sintético real 1080×1920 H.264/AAC, 2,000 s, com decodificação integral |

O run push 39458901007 foi cancelado automaticamente por concurrency quando
começou o run pull_request; não é falha de teste. Nenhum teste foi retirado,
relaxado ou desabilitado para aprovar esta integração.

[Windows private test package 39458900908](https://github.com/leoiglesias98/reels-studio/actions/runs/39458900908)
aprovado, mesmo SHA **a5041f4**: **7/7 testes** de distribuição no Windows,
PE AMD64 GUI/allowlist de DLLs, licenças, manifesto e **494 arquivos do ZIP**
conferidos por hash após reabertura do arquivo.

- [Artifact privado reels-studio-windows-x64-test](https://github.com/leoiglesias98/reels-studio/actions/runs/39458900908/artifacts/12282640449),
  ID 12282640449, **7.994.479 bytes**, retenção 7 dias, expiração informada pelo
  GitHub: **2026-10-27 16:40:51 UTC**.
- SHA-256 do ZIP interno `ReelsStudio-Windows-x64-test.zip`:
  `4b8776e0f7fed82bab94efa05c6021e471d255d14b2193f553b21cedeae65c30`.
- SHA-256 do executável `Reels Studio.exe`:
  `a32a983ebd49471a47b02a76e020b4a1362a265d024d9867ad9796e720052e38`.
- Digest do envelope artifact (diferente do ZIP interno):
  `0e2750b13054a154af653399961d701a3d93f22f8c113acaefde971b4bb6ef9b`.

A API e o manifesto do empacotador identificam o SHA da integração; fontes,
assets/fonts e host são os da Missão 5 preservada. O pacote incorpora suas
funcionalidades, sem depender do pacote histórico e8cce72. Este registro e o
roadmap são finalizados em commit **somente documental** depois desse build:
não mudam produto, workflow, scripts, dependências ou pacote a5041f4. O CI do
HEAD documental será novamente conferido e seu link final registrado no PR #9.
Isso evita confundir o SHA do manifesto com o SHA de uma atualização do relatório.

### Arquivos e retomada desta resolução

Os três conflitos foram resolvidos conservando as versões mais recentes da
Missão 5. O diff da integração contra 5075966 altera somente:
`docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/MISSION_5_REPORT.md`,
`docs/ROADMAP.md` e `docs/WINDOWS_TEST_GUIDE.md`. O commit final de evidência
altera somente relatório e roadmap; nenhum arquivo privado/build/banco foi
adicionado. Os arquivos de produto e distribuição herdados continuam versionados.

Próxima ação: revisão do PR #9 e teste interativo do proprietário pelo guia
Windows. Confirmar drag/resize, fontes/quebra, modelos/restauração e Cancelar
tudo com mídia própria local. Abertura WebView2/desempenho no i5/HDD não foram
executados pelo agente. Não fazer merge automático, não iniciar Missão 6.
