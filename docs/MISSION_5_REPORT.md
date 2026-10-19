# Missão 5 — editor direto e texto previsível

## Base e escopo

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
| Windows/CI do head publicado | A consultar e registrar abaixo; não confundir com resultados locais |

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

Próxima ação: conferir head/PR/CI reais; investigar qualquer falha antes da entrega.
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
  permanecendo 40 no Windows, com todos os testes aplicáveis executados.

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
FFmpeg nessa correção. A próxima execução CI deve confirmar Windows e pacote.
