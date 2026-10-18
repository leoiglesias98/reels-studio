# Arquitetura — mapa atual

## Leitura inicial

Estado da main observada: Missão 2 integrada. A Missão 3 está separada no PR #5; [estado de integração](ROADMAP.md) é a referência para não confundir planejamento, branch e main.

| Responsabilidade | Entrada / contrato | Abra sob demanda |
| --- | --- | --- |
| Shell e visual | src/App.tsx, src/styles.css, src/components | [QA e identidade](ACCEPTANCE.md#interface-e-identidade) |
| Importação e análise | src/library → src-tauri/src/lib.rs → crates/media-core | [FFprobe Windows](FFPROBE_WINDOWS.md), [segurança](SECURITY.md) |
| Composição | src/editor/model.ts → scene.ts → paint.ts; history/useEditor | [Contrato de coordenadas e equivalência](EDITOR_MODEL.md) |
| Autorização nativa | build.rs, permissions, capabilities, tauri.conf.json | [Fronteiras](SECURITY.md), skill security-auditor |
| QA/harness | scripts/qa.mjs, repository-checks.mjs, CI | [Comandos e resultados](ACCEPTANCE.md), [skills](SKILLS.md) |
| Estado/decisões | ROADMAP.md, DECISIONS.md, relatório de cada missão | [Retomada](ROADMAP.md#retomada-de-tarefas) |

A main usa catálogo/edição em memória, PNG/JPEG autorizados e FFprobe local. SQLite/presets existem somente na branch da Missão 3 enquanto ela não for integrada. Exportação/fila permanecem futuras. Model/UI/processamento são fronteiras diferentes; os testes do browser usam IPC simulado, não host Windows.

## Histórico arquitetural por missão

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
