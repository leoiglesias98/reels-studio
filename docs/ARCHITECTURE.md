# Arquitetura — mapa atual

## Leitura inicial

Main conferida: Missões 0–7, harness e distribuição integrados em 4fe1a5c
(PR #11). Missão 8 altera somente apresentação e distribuição de teste;
[estado de integração](ROADMAP.md) e [relatório atual](MISSION_8_REPORT.md).


| Responsabilidade | Entrada / contrato | Abra sob demanda |
| --- | --- | --- |
| Shell e visual | src/App.tsx, src/styles.css, src/components | [QA e identidade](ACCEPTANCE.md#interface-e-identidade) |
| Importação e análise | src/library → src-tauri/src/lib.rs → crates/media-core | [FFprobe Windows](FFPROBE_WINDOWS.md), [segurança](SECURITY.md) |
| Composição | src/editor/model.ts → scene.ts → paint.ts; history/useEditor | [Contrato de coordenadas e equivalência](EDITOR_MODEL.md) |
| Modelos e sessão durável | src/presets → src-tauri/src/persistence.rs → media-core::composition/storage | [SQLite, esquema e recuperação](PERSISTENCE.md), [relatório da Missão 3](MISSION_3_REPORT.md) |
| Autorização nativa | build.rs, permissions, capabilities, tauri.conf.json | [Fronteiras](SECURITY.md), skill security-auditor |
| Exportação e fila | src/export → src-tauri/src/export.rs → media-core::render/queue | [Contrato de exportação](EXPORT.md), [relatório M4](MISSION_4_REPORT.md) |
| QA/harness | scripts/qa.mjs, repository-checks.mjs, CI | [Comandos e resultados](ACCEPTANCE.md), [skills](SKILLS.md) |
| Pacote privado Windows | windows-test-package.yml, scripts/windows-package.mjs e zip-windows-package.ps1 | [Guia do proprietário](WINDOWS_TEST_GUIDE.md), [relatório](WINDOWS_TEST_BUILD_REPORT.md) |
| Estado/decisões | ROADMAP.md, DECISIONS.md, relatório de cada missão | [Retomada](ROADMAP.md#retomada-de-tarefas) |

A main mantém catálogo/edição em memória durante o uso, PNG/JPEG autorizados e FFprobe local, com modelos e sessão durável em SQLite bundled. O banco guarda composições e imagens validadas, nunca os vídeos originais. Restauração revalida referências e exige reanálise. A Missão 4 adiciona exportação/fila separadas, descritas abaixo; studio.sqlite3 e seus contratos são preservados. Model/UI/processamento são fronteiras diferentes; os testes do browser usam IPC simulado, não host Windows.

## Histórico arquitetural por missão

### Distribuição de teste (sem alterar o produto)

CI compila `x86_64-pc-windows-msvc` release, VCRuntime estático padrão Tauri e frontend embarcado,
mantendo `bundle.active=false`. O ZIP contém somente arquivos autorizados e
avisos/licenças; PE/imports e cada entrada/hash do ZIP são validados antes do upload.
O loader WebView2 MSVC é estático; o Runtime é pré-requisito externo. SQLite bundled
continua estático, sem serviço ou banco no pacote. App identifier e diretórios de
dados são preservados. O abridor usa ferramentas externas verificadas por PATH
absoluto do processo, sem novos comandos IPC, permissões ou downloads no produto.

```mermaid
flowchart LR
  MAIN[main dc2abde: produto intacto] --> CI[Actions Windows MSVC release]
  CI --> PE[Validar AMD64 GUI e imports]
  PE --> ZIP[ZIP allowlist e hashes]
  ZIP --> ART[Artifact privado: 7 dias]
  ART --> PC[Extrair no PC Windows]
  WV[WebView2 oficial] --> PC
  FF[FFmpeg original verificado pelo usuário] --> PC
  PC --> DB[SQLite local existente preservado]
```

As seções abaixo preservam decisões anteriores. Não descrevem todas o estado atual; use o mapa acima e o código do checkout.

### Proposta inicial (histórica)
- Desktop: Tauri 2 + Rust, React + TypeScript (Vite).
- Processamento: FFmpeg e FFprobe locais, sem uploads para servidores.
- Persistência: SQLite para lotes, presets e estado de filas; arquivos ficam em pastas do usuário.
- Testes: Vitest (lógica), Playwright (interface), testes de integração com mídia sintética e ffprobe.
- Interface: componentes acessíveis e sistema visual consistente; shadcn/ui como candidato, não obrigação.

```mermaid
flowchart LR
  UI[Interface React] --> CORE[Núcleo local Tauri]
  CORE --> DB[(SQLite)]
  CORE --> QUEUE[Fila de exportação]
  QUEUE --> FFMPEG[FFmpeg/FFprobe]
  FFMPEG --> FILES[Arquivos locais]
```

A implementação deve manter acessos a arquivos restritos e validar paths; a execução de testes E2E de Windows depende do ambiente disponível.

## Fundação implementada

`src/App.tsx` mantém apenas seleção de página em memória; `src/components/Panel.tsx` compõe áreas reutilizáveis; `src/styles.css` centraliza o sistema visual responsivo, foco visível e contraste. Não há dados de mídia nem armazenamento persistente.

`src-tauri` contém o host Tauri 2 mínimo, sem plugins ou comandos IPC. A capability `main` tem lista vazia de permissões. Compilação nativa ainda exige validação Windows. FFmpeg e SQLite no diagrama original são planos, não dependências instaladas.

## Missão 1: catálogo local e FFprobe

O estado anterior da fundação fica acima como histórico. Agora existem cinco comandos app-scoped, habilitados somente pela capability `main`: `probe_status`, `begin_import`, `import_next`, `analyze_video` e `remove_video`. O seletor nativo RFD é chamado no backend; não existe plugin genérico de diálogo/arquivo/shell exposto ao JavaScript.

```mermaid
sequenceDiagram
  participant UI as Biblioteca React
  participant Host as Tauri
  participant Core as media-core
  participant Probe as FFprobe
  UI->>Host: begin_import(folder)
  Host->>Host: Seleção nativa do usuário
  loop Até acabar a descoberta
    UI->>Host: import_next()
    Host->>Core: até 128 entradas de diretório
    Core-->>UI: registros, duplicatas, erros e done
  end
  loop Análise automática ou Analisar todos
    UI->>Host: analyze_video(id)
    Host->>Core: resolver registro e revalidar
    Core->>Probe: argumentos fixos, sem shell
    Probe-->>Core: JSON limitado
    Core-->>UI: metadados ou erro individual
  end
```

`crates/media-core` isola validação, descoberta, catálogo, parsing, execução FFprobe e leitura parcial para testes sem WebView/GTK. `src-tauri` adapta os seletores, controla concorrência e expõe o protocolo `media`. `src/library` define contratos TypeScript, cliente IPC, estado da sessão e apresentação. `useLibrary` permanece no App, preservando o lote ao navegar entre as quatro áreas.

Cada MediaEntry tem ID opaco à interface, nome, pasta e tamanho. O backend mantém caminho canônico e snapshot (tamanho/data de alteração). Metadata adiciona duração, resolução de exibição, SAR/proporção, orientação, FPS opcional, codec, áudio e rotação. Status e erro por item são separados dos metadados. IDs são válidos somente na sessão; presets e fila poderão referenciar um modelo persistente de asset em uma missão posterior. Não há banco, presets, fila de processamento ou renderização nesta entrega.

Descoberta usa iterador recursivo sem seguir links, com até 16 descritores abertos e até 128 entradas examinadas por chamada, sem percentual fictício para pastas de tamanho desconhecido. Contagem/progresso da análise vem de respostas reais, com um FFprobe por vez. Todos os metadados ficam em memória; mídia não é carregada pelo importador. Cartões são paginados em 24 itens; uma única prévia lê intervalos de até 1 MiB, com até duas leituras simultâneas. Não há geração automática de miniaturas.

## Missão 2: composição visual em sessão

O módulo src/editor separa modelo/validação (`model.ts`), geometria em pixels (`scene.ts`), desenho (`paint.ts`), histórico/aplicação (`history.ts`), estado (`useEditor.ts`) e componentes de ajustes/preview/lote. O App preserva Biblioteca e editor ao navegar; vídeo/Canvas são montados somente na área ativa. O núcleo de importação/FFprobe existente permanece intacto.

Um novo comando `import_artwork` abre seletor nativo e retorna somente ID/nome/dimensões/tamanho/MIME após validação pelo ArtworkCatalog em media-core. O protocolo `artwork` serve apenas IDs autorizados em PNG/JPEG, sem scope de filesystem global. Leitura de imagens tem fila assíncrona e limite próprio de duas operações, independente das leituras parciais de vídeo.

Composition v1 tem canvas, área/fit/zoom/alinhamento do vídeo, cores/faixas/borda, textos e IDs de imagens. Configuração aplicada por vídeo e draft são separados; não existe exportação de mídia, banco ou preset. O plano reproduzível em pixels é a fronteira proposta para o futuro motor FFmpeg. [EDITOR_MODEL.md](EDITOR_MODEL.md) define coordenadas, ordem de desenho, clipping, fontes, histórico e testes de equivalência com suas limitações.

## Missão 3: modelos e sessão durável

`src/presets` contém contrato IPC tipado, validação de sessão, hook de gravação serializada/debounce e biblioteca de modelos/diálogos. `useEditor` expõe hidratação e carregamento de configuração validada com recursos; `useLibrary` recebe registros restaurados como pendentes de análise. Importação, scene/painter e contrato de exportação futuro permanecem separados.

`media-core::composition` valida novamente o modelo v1 no backend, inclusive chaves desconhecidas, fontes, IDs e limites. `media-core::storage` usa SQLite bundled, esquema v2 e transações para documento+imagens. `src-tauri::persistence` resolve a pasta privada, adapta operações explícitas e remapeia recursos/IDs de vídeos. O frontend nunca escolhe paths nem envia bytes ou SQL. Apenas referências de vídeos nativamente autorizados entram no snapshot da sessão.

Sessão anterior é oferecida antes de liberar edição; restauração revalida referências e exige nova análise FFprobe. Modelos são independentes do lote e não gravam vídeos. Imagens utilizadas são cópias privadas validadas, reutilizáveis mesmo sem o arquivo original. [PERSISTENCE.md](PERSISTENCE.md) especifica esquema, limites, fechamento, checkpoint e recuperação. Seções anteriores descrevem o histórico das respectivas missões.

## Missão 4: exportação local e fila durável

`src/export` separa contrato IPC, hook de polling serial (1 s), diálogo e painel paginado. Seleção compartilha useEditor; configurações e imagens viram snapshots independentes. `src-tauri::export` autoriza destino por RFD e recebe somente IDs/composições/operações fechadas via allow-export, sem plugins genéricos.

`media-core::render` calcula geometria equivalente a scene.ts, gera camadas raster com fontes locais e executa FFmpeg com argv seguro. `render::output` valida destinos/nomes, protege fontes e publica temporários próprios. `queue` usa queue.sqlite3 v1 independente do studio.sqlite3 v2 da Missão 3; `queue::runner` é o único worker, compartilhado pelo host e testes reais. Lock de processo, WAL/FULL e recursos BLOB deduplicados garantem recuperação explícita de tarefas interrompidas.

```mermaid
flowchart LR
  UI[Seleção / editor / modelos] -->|IDs e Composition v1| IPC[Comando export_command]
  IPC -->|Seletor nativo| DEST[Destino autorizado]
  IPC --> QUEUE[(queue.sqlite3 v1)]
  QUEUE --> WORKER[Um worker Rust]
  WORKER --> GEO[Geometria e camadas PNG]
  GEO --> FF[FFmpeg local / progresso]
  FF --> CHECK[FFprobe valida MP4]
  CHECK --> PUB[Publicação segura no destino]
  QUEUE -->|Status paginado| UI
  SESSION[(studio.sqlite3 v2)] --> UI
```

Fechamento preserva primeiro a sessão M3 e solicita parada da fila. Não há migração destrutiva dos dados M3 ou armazenamento de vídeos. [EXPORT.md](EXPORT.md) define estados, tolerâncias, perfil, filesystem, limites de Unicode, interrupção e publicação.

## Missão 5 — estado atual do editor

`Composition v2` é o contrato de novas gravações. `validateComposition` converte
v1 em memória com modo legacy, mantendo o enquadramento e texto original.
Rust aceita ambos os formatos, com chaves e enumerações fechadas. Sem migração SQL:
studio v2, Session v1 e queue v1 permanecem. [Compatibilidade](PERSISTENCE.md).

```mermaid
flowchart LR
  Pointer[Ponteiro / teclado / campos] --> Gesture[LayerOverlay: draft transitório por rAF]
  Gesture -->|pointerup: 1 commit| History[Histórico e autosave M3]
  History --> Model[Composition v2 / v1 compatível]
  Fonts[TTFs e avanços versionados] --> Layout[Layout TS e Rust]
  Model --> Layout
  Layout --> Canvas[Canvas: mesma quebra e posições]
  Layout --> Raster[Raster Rust: bloqueia overflow wrap]
  Raster --> FF[FFmpeg local M4]
  Cancel[Cancelar tudo confirmado] --> Tx[Transação pendentes + token worker]
  Tx --> Queue[(queue.sqlite3 preservada)]
```

Sem gravação/IPC por movimento, recarga de vídeo/imagem por ajuste ou FFprobe no
gesto. Fontes são cacheadas no processo Rust; pintura é separada da geometria,
UI e armazenamento. Cancelamento segue ordem store→current do worker, exclui
publicação e confirma estados finais somente após encerramento real.
[Contrato visual atual](EDITOR_MODEL.md), [relatório](MISSION_5_REPORT.md).

## Missão 6 — elementos e sistema visual

O shell existente ganha navegação Modelos, ícones locais e tokens em
src/styles.css. `Layers.tsx` e `elements.ts` oferecem seleção, enquadramento,
ordem/visibilidade/bloqueio e precisão; `LayerOverlay` continua com ponteiro
capturado, estado transitório rAF e um commit por gesto. Painéis e ações
existentes de Biblioteca, modelos, fila e configurações usam o mesmo sistema.

Composition v3 acrescenta `video.mode`, `layers {order,locked,hidden}` e x/y/width
às faixas. Fit contain/cover continua sendo a base geométrica única; o modo
custom permite os controles anteriores. Não há filtros, caminhos, CSS ou argv
no documento. TypeScript converte v1/v2 somente em memória e Rust aceita as três
versões estritamente. SQLite studio v2, Session v1 e queue v1 permanecem:
a evolução é do JSON validado, não requer migração SQL nem reset de dados.

Ordem global inclui faixas, grupo vídeo/borda, textos e imagens. Background é
fixo. `paintScene` segue a ordem; `render::layers` rasteriza os elementos abaixo
do vídeo em background.png e os acima em foreground.png. FFmpeg insere o vídeo
entre esses planos; vídeo oculto não desenha pixels e preserva o áudio da fonte.
Bloqueio afeta edição, não é uma permissão de segurança ou efeito de renderização.

```mermaid
flowchart LR
  Pointer[Ponteiro e teclado] --> Gesture[Gesto local rAF]
  Inspector[Propriedades contextuais] --> V3[Composition v3 validada]
  Gesture -->|um commit| V3
  V3 --> History[Histórico e snapshots do lote]
  History --> SQLite[(SQLite existente)]
  V3 --> Scene[Geometria e ordem de elementos]
  Scene --> Canvas[Prévia Canvas]
  Scene --> Planes[Raster abaixo e acima do vídeo]
  Planes --> FF[FFmpeg local e fila existente]
```

## Missão 7 — Studio 2.0

Composition v4 amplia somente a área do vídeo para coordenadas fora do canvas e
as chaves de fontes. TypeScript converte v1/v2/v3 em memória; Rust valida cada
versão de forma independente. Não há mudança de schema SQL: studio v2, Session
v1 e queue v1. Preview, geometria e planos raster mantêm a mesma transformação;
limite intermediário de 32768 px continua aplicável.

`FontPicker` consulta catálogo fechado em fonts.ts; faces CSS e TTFs são locais.
`typography::font` usa OnceLock por face, carregando somente fontes utilizadas.
Métricas de avanços são geradas dos mesmos bytes. O manifesto de fontes é a
allowlist de hashes/proveniência/licenças usada pelo harness e empacotador.

Camadas ficam abaixo da prévia; são globais na duração do vídeo. QueueSummary
reutiliza o polling de useExport, sem abrir outro loop. QueueStore aplica grupos
fechados em consulta paginada e contadores globais. O status tem filtered_total
separado do total persistente. Numeração usa start_index opcional por chunk;
nomes completos entram na mesma transação dos snapshots, preservando colisões.
ViewPreferences usa apenas localStorage validado para guia/visibilidade, sem
arquivos, paths ou dados pessoais. Nenhum estado crítico sai do SQLite.

## Missão 8 — apresentação 3.0

Shell, cartões e painéis usam o mesmo CSS/tokens e ícones locais; o estado da
sessão muda de lugar no DOM, sem alterar o hook. Camadas ficam junto ao lote;
o inspector continua contextual e o canvas usa a mesma geometria. Detalhes
nativos HTML recolhem metadados secundários e ajuda. Fonte de interface usa
TTF já embarcado. Sem alterações em Composition v4, IPC, SQL, host, worker,
transações, caminhos ou permissões. [Sistema visual](VISUAL_SYSTEM.md).

## Continuação 8B — workspace de apresentação

App mantém useWorkspace e entrega suas preferências ao Editor e à Configurações.
O hook só grava localStorage versionado e validado; painéis e densidade não entram
em Composition, histórico de edição ou autosave de sessão. PanelResize altera
variáveis CSS durante o gesto por rAF e confirma uma preferência no pointerup;
Escape/cancelamento restaura. Elementos ocultos permanecem montados, mantendo
mídia/recursos, com hidden real para sair da tabulação. Preview recalcula apenas
a escala de exibição em foco/janela; geometria/renderer e SQLite permanecem.

```mermaid
flowchart LR
  Layout[Controles / divisórias] --> Pref[Workspace schema 1 validado]
  Pref --> Local[localStorage: apenas apresentação]
  Pref --> CSS[Colunas / foco / densidade]
  CSS --> Preview[Mesmo player e Canvas]
  Edicao[Composition v4] --> SQLite[(SQLite existente)]
  Edicao --> Preview
  SQLite --> Worker[Worker e exportação preservados]
```

## Continuação 8C — miniaturas locais descartáveis

`thumbnail_video(id)` resolve somente catálogo autorizado, com revalidação antes/depois
da extração e antes da entrega. `media-core::thumbnail` separa JPEG limitado de
composição/exportação; usa FFmpeg local via argv fixo e timeout, sem arquivos de saída.
`library/Thumbnail` observa viewport e `thumbnails.ts` serializa/compartilha cache LRU
em memória. Blob URLs são revogáveis; não entram em modelos/sessão/SQLite/fila.
No host há gate de um processo, sem mutex de catálogo durante await. BuildManifest,
allow-library, handler e cliente explicitam o comando; img-src recebe só blob local.
A arquitetura dos bancos e renderer permanece a mesma. [Contrato, limites e
auditoria](MISSION_8C_VISUAL_AUDIT.md).
