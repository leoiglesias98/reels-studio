# Missão 6 — redesign e transformação de elementos

## Estado e entrega

Branch `codex/missao-6-redesign-editor`, criada da main
`ff34776181f574d29fdee54e8b1a2c6b18cbcfc3`. A API confirmou PR #9 integrado.
O proprietário relatou testes Windows M5 aprovados; esse relato não é teste
interativo Windows do agente nesta missão. Nenhum merge automático/Missão 7.

Implementados redesign funcional, manipulação de vídeo/faixas, modos de
enquadramento, ordem/bloqueio/visibilidade e contrato compatível com presets.
Publicação, CI Windows e artifact serão registrados abaixo após execução real.
[Uso para Windows sem ferramentas de desenvolvimento](WINDOWS_TEST_GUIDE.md#7-roteiro-de-teste-da-missão-6).

## Diagnóstico e direção visual

O layout anterior empilhava cabeçalho, sessão, modelos, exportação e ajustes;
prévia e controles disputavam espaço, havia muitos campos expostos e o vídeo
não participava da seleção direta. O fluxo foi reorganizado no aplicativo
existente, sem landing page, segunda stack ou biblioteca visual nova.

Tokens em src/styles.css: grafite #101215/#15171b, texto #f1f2f6, lavanda #abb9ff,
superfícies, linhas, foco, estados semânticos, espaçamentos, raios e sombra leve.
Fonte de interface local do sistema; seis Liberation do compositor preservadas.
Ícones SVG próprios, transições discretas de cor e respeito a reduced-motion.
Contadores, diagnósticos, estados vazios, erros e disponibilidade vêm dos hooks
existentes. Sem mídia/modelos fictícios instalados no produto.

| Área | Mudança funcional/visual |
| --- | --- |
| Navegação | Cinco acessos claros: Estúdio, Biblioteca, Modelos, Fila, Configurações; nomes acessíveis e contadores reais |
| Estúdio | Lote à esquerda, canvas central, propriedades à direita; cabeçalho compacto, zoom ajustado ao espaço da janela, avançados recolhíveis e orientação sobre edição comum vs snapshots aplicados |
| Biblioteca/importação | Ações, progresso/diagnóstico, filtros e cartões técnicos com hierarquia, seleção e ações preservadas; paginação não limita o lote |
| Modelos | Área própria com busca/cartões/gestão; salvar e abrir continuam no Estúdio; pré-visualizar pela área própria retorna ao editor. Atualização/exclusão continuam confirmadas |
| Fila | Métricas, progresso, estados e ações consistentes, incluindo Cancelar tudo; implementação do worker/publicação/recuperação preservada |
| Configurações | Cards de privacidade, dados/continuidade, diagnóstico disponível e atalhos; sem preferências fictícias ou botões sem operação |
| Diálogos | Mesmas operações/confirmações, com superfícies, campos, foco e ações consistentes |

Layout adaptativo com rolagem acessível e painéis internos; Playwright verifica
390 px sem overflow horizontal. Isso não é teste de leitor de tela ou de todas
as combinações de DPI/tamanho de janela do Windows.

## Elementos e enquadramento

| Elemento | Interações reais |
| --- | --- |
| Vídeo principal | Selecionar, mover área, resize uniforme, alinhar, enquadrar na guia, ordenar, bloquear e ocultar; borda acompanha o grupo |
| Texto | Mover, resize da caixa, alinhar, fontes/tamanho/cor/quebra, ordenar, bloquear, ocultar, duplicar e excluir |
| Imagem | Mover/resize proporcional, alinhar, opacidade, ordenar, bloquear, ocultar, duplicar e excluir |
| Duas faixas | Seleção direta, posição/dimensões, precisão numérica, cores, ordem, bloqueio, visibilidade e remoção da composição (desativar) |
| Fundo/borda | Fundo sólido fixo do canvas; borda é atributo do vídeo. Não há transformação independente sem sentido ou duplicação desses atributos |

Uma fonte de vídeo por composição e duas faixas continuam sendo o modelo
existente. Duplicação é oferecida a textos/imagens; vídeo pode ser ocultado e
restaurado, sem duplicar decodificadores. Ocultar vídeo conserva o áudio se
houver. Excluir camada nunca apaga arquivos originais. Limites anteriores de
8 textos/8 imagens continuam; não há novo limite de 50 vídeos.

- **Ajustar / mostrar inteiro:** contain, zoom 1, deslocamento zero e área dentro
  do canvas; preserva toda a geometria da fonte. Fundo preenche o restante.
- **Preencher / recortar:** cover, escala uniforme e aviso de recorte efetivo.
- **Livre / personalizado:** preserva a base contain/cover anterior, permite
  arraste/resize da área e controles avançados de escala, alinhamento e offsets.
  A base é explícita. Conteúdo é recortado pela área/canvas; não é esticado.
- **Restaurar enquadramento:** retorna área/fit/zoom/alinhamento/deslocamentos
  iniciais e mantém textos, imagens, fundo e borda. Pode ser desfeito.

A alça do vídeo escala a área uniformemente; cada fonte do lote mantém sua
proporção dentro dessa área. Imagens preservam aspecto. Ajustes numéricos novos
mantêm caixas alcançáveis; modelos antigos fora do canvas não são reformatados
silenciosamente e continuam acessíveis pela lista/centralização. Imagens com
proporção que não cabe na largura mínima recebem diagnóstico, sem apagar dados.

Ponteiro capturado e rAF usam um draft transitório local; pointerup confirma um
passo de histórico, Escape/cancel não confirma. Setas movem 1 pixel, Shift 10;
alça também aceita teclado; Alt suspende encaixe. Ctrl+Z, Ctrl+Shift+Z/Ctrl+Y
respeitam digitação em campos. Delete remove/oculta somente a camada editável.
Bloqueio impede gesto/edição/ordenação/remoção daquela camada, sem bloquear
criação de outras ou o fundo. Restaurar/carregar um modelo são substituições
explícitas do rascunho, não permissões de filesystem.

## Arquitetura, persistência e fidelidade

Composition v3 acrescenta video.mode, layers {order, locked, hidden} e retângulos
das faixas. IDs reservados não colidem com IDs de texto/imagem. Rust valida
versão/chaves/valores/ordem/flags independentemente do TypeScript; filtros,
comandos, SQL e paths nunca fazem parte da configuração.

V1/v2 convertem em memória preservando fit, zoom, offsets e layout legacy. Novas
gravações são v3; aplicações antigas podem recusá-las. Não há migração SQL:
studio.sqlite3 v2, Session v1 e queue.sqlite3 v1 permanecem, com recursos,
revisões, checkpoint, transações e recuperação. O teste nativo salva v1/v2/v3 e
sessão, fecha/reabre e compara os documentos sem reescrever os antigos.

A ordem é global. Canvas segue layers.order; Rust rasteriza elementos abaixo do
vídeo no fundo e acima na camada de frente, com vídeo/borda entre esses planos.
FFmpeg usa a geometria canônica anterior, argv interno e publicação segura.
Guias/seleção/bloqueio não aparecem no MP4. [Contrato](EDITOR_MODEL.md#contrato-atual--missão-6),
[persistência](PERSISTENCE.md#compatibilidade-da-missão-6) e [motor](EXPORT.md#evolução-na-missão-6).

```mermaid
flowchart LR
  UI[Seleção / gesto / propriedades] --> V3[Composition v3 validada]
  V3 --> History[Histórico e snapshots do lote]
  History --> DB[(SQLite existente)]
  V3 --> Scene[Coordenadas e ordem comuns]
  Scene --> Canvas[Canvas com frame decodificado real]
  Scene --> Raster[Planos abaixo/acima do vídeo]
  Raster --> FF[FFmpeg / fila / MP4]
```

Dez casos novos de MP4 real ampliam as dez comparações de produção anteriores:
contain vertical/quadrado/panorâmico, cover quadrado/panorâmico, transformação
livre, texto atrás do vídeo, ordem de imagem/faixa, vídeo oculto e faixa
posicionada. Há verificações explícitas de oclusão e cor, além de comparação de
quadros. Mantidos >97% de amostras RGB com erro ≤16 e bbox de texto ≤4 px; os
três casos PNG antigos mantêm RGB≤8, sem afrouxar tolerâncias.

Medição efetiva da rodada local (RGB ≤16 e bbox ≤4 px):

| Caso M6 | Amostras dentro do limite RGB | Maior diferença bbox |
| --- | --- | --- |
| m6-contain-portrait | 98.0515% | 1 px |
| m6-text-order | 98.3516% | 1 px |
| m6-contain-square | 98.7909% | 1 px |
| m6-cover-square | 98.5517% | 1 px |
| m6-contain-ultrawide | 99.4650% | 1 px |
| m6-cover-ultrawide | 98.1472% | 1 px |
| m6-custom | 97.9863% | 1 px |
| m6-reordered | 98.9866% | 1 px |
| m6-hidden-video | 100.0000% | 1 px |
| m6-positioned-band | 98.3516% | 1 px |

Texto atrás do vídeo teve **zero pixels brancos** em ambos os quadros na área
de oclusão. A faixa reordenada teve cor esperada conferida no Canvas e no MP4.

Nos casos M6 medidos, a comparação Canvas/MP4 não é identidade perfeita: escala,
YUV/chroma/H.264 e rasterização diferem. Shaping complexo, emoji/fallback,
HDR/ICC e codecs/WebView2 variados mantêm limitações M5. Sobreposições/bordas
escolhidas pelo usuário podem encobrir pixels mesmo em Ajustar, sem recorte
geométrico da fonte.

## QA, falhas encontradas e correções

Baseline ff34776, checkout limpo: `npm run qa` aprovado, com 59 React, 41 Rust,
24 Playwright, 13 harness, lint/TS/Vite, distribuição Linux e rustfmt.

Durante desenvolvimento foram identificados e corrigidos:

1. Formatação de fontes durante Vite/Playwright provocou HMR e invalidou a
   instância em teste; rodada registrada como falha, não aprovação. Rodadas
   seguintes usam árvore estável. Adaptador Tauri passou a incluir cleanup do
   plugin de eventos, sem mudar o produto nativo.
2. Seletor de enquadramento precisava de nome acessível explícito; corrigido o
   aria-label, mantendo asserções e sem relaxar seletores para esconder falha.
3. Redesign alterou a posição do vídeo invisível usado pelo Canvas. Restaurada a
   fonte de decodificação fixa na viewport; Chromium pode entregar transparência
   para fonte pausada fora da tela mesmo com readyState=4.
4. Loadeddata/canplay podem anteceder o primeiro frame desenhável. Acrescentados
   repaint do evento e callback de frame decodificado, uma vez por fonte, usando
   a cena/fontes atuais. Sem loop contínuo quando pausado. O teste exige pixels
   reais antes de editar/reproduzir; houve reprodução isolada com fonte opaca e
   canvas ainda no fundo, seguida de correção verificada.
5. TypeScript detectou adaptador incompleto num teste de Preview; substituído por
   cliente tipado completo, sem cast para suprimir o erro.
6. Bloqueios foram limitados aos campos da camada correspondente: não impedem
   editar fundo/criar outra camada. Asserções de navegador cobrem o fluxo.

Nenhum teste/Windows foi removido, desabilitado ou enfraquecido. Os testes M5,
fontes, tolerâncias, fila e falhas de mídia continuam no conjunto completo.
Logs/traces brutos ficam ignorados em work/test-results, não são publicados.

### Resultados locais de encerramento

`npm run qa` concluiu com exit 0 sobre a implementação resolvida, ainda sem
commit (HEAD-base ff34776, dirty=true no relatório). Todos os 11 passos aprovados:

| Verificação local | Resultado executado |
| --- | --- |
| Harness / testes do runner | Aprovados; 13 testes |
| Distribuição Linux | 5 aprovados, 2 específicos de Windows não aplicáveis neste host |
| ESLint / TypeScript / Vite | Aprovados; build inclui checagem dos testes |
| React/Vitest | 71 testes em 11 arquivos aprovados, incluindo primeiro quadro e controles/contexto |
| rustfmt core / host | Aprovados |
| Rust Linux | 44 aprovados: 22 unitários, 3 v3/SQLite, 15 exportação/fila e 4 mídia; nenhum ignorado |
| Renderer de fixture | Compilado com --locked |
| Playwright | 38 aprovados, incluindo 20 casos MP4 reais, 3 PNG históricos e fluxos/regressões |
| Segurança | npm audit, Gitleaks e cargo-audit executados; ressalvas abaixo |

Não há falha local restante após as correções. CI/Windows é outra evidência e
não foi antecipadamente marcado como aprovado. Registros brutos permanecem
ignorados; os resultados remotos serão associados ao SHA publicado.

Segurança local: npm audit/Gitleaks aprovados; cargo-audit exit 0 com os mesmos
1 aviso core / 6 host conhecidos, sem supressão. [Riscos](SECURITY.md).
Desktop local: perfil executado, **bloqueado/exit 1** por host Linux; exige
Windows/CI. Build Tauri Linux/GTK e GUI WebView2 não foram executados.

## Desempenho e limites reais

Nenhum FFprobe ou recarga de mídia é iniciado por transformação. Atualização
transitória fica em Preview, sem IPC/autosave por movimento; commit único aciona
persistência existente após o gesto. Fontes/recursos mantêm os caches anteriores.
FFmpeg segue libx264 CPU e um worker; não exige GPU dedicada.

O caso sintético existente mede 60 amostras após 5 aquecimentos em 1080×1920:
layout e submissão Canvas, não tempo completo de GPU nem FPS garantido.
Na última rodada: layout mediana **0,10 ms**, p95 **0,20 ms**; submissão Canvas
mediana **1,70 ms**, p95 **1,90 ms**. Os 40 movimentos automatizados levaram
**771 ms**, incluindo agendamento da automação; requisições de mídia adicionais
no gesto: **zero**. O teste de Preview também confirma que não chama análise ou
importação para desenhar. Não há benchmark controlado antes/depois nem execução
no i5-3470/16 GB/RTX 3050/HDD; não é alegação de ganho medido nesse Windows.

## Evidências visuais

Browser Chromium, viewport 1640×1100, full-page, mídia FFmpeg e dados de
adaptadores exclusivamente sintéticos. Antes: fonte ff34776; Biblioteca foi
reproduzida em snapshot isolado desses mesmos fontes. Depois: layout M6.
Modelos e fila ilustram registros sintéticos adicionais; não são dados privados,
presets obrigatórios ou prova de exportação real da GUI. Cartões de modelos têm
símbolos ilustrativos, não miniaturas prometidas de mídia.

| Tela | Antes (M5) | Depois (M6) |
| --- | --- | --- |
| Biblioteca | [Antes](images/mission6-before-library.png) | [Depois](images/mission6-after-library.png) |
| Estúdio | [Antes](images/mission6-before-studio.png) | [Depois](images/mission6-after-studio.png) |
| Modelos | [Antes](images/mission6-before-models.png) | [Depois](images/mission6-after-models.png) |
| Fila | [Antes](images/mission6-before-queue.png) | [Depois](images/mission6-after-queue.png) |

![Estúdio M6 com mídia sintética](images/mission6-after-studio.png)

## Segurança, distribuição e teste Windows

Sem nova dependência de produto, telemetria, serviço, pagamento, capability,
CSP, comando IPC ou acesso genérico. Host Tauri, catálogo, probe, storage, queue,
worker, fontes, lockfiles e scripts de distribuição permanecem preservados.
O workflow de pacote ganha a branch M6 e mantém repositório privado, SHAs,
contents read, build locked, licenças/PE/manifesto/ZIP e sete dias. FFmpeg/FFprobe
não são redistribuídos; WebView2 Runtime continua externo, com fontes oficiais.

Siga o [roteiro Windows](WINDOWS_TEST_GUIDE.md#7-roteiro-de-teste-da-missão-6).
Preserve dados/checkpoints, teste dois vídeos curtos, compare Ajustar/Preencher,
arraste/resize, ordem/bloqueio, texto/logo, modelo salvo e restauração. Exporte
lote pequeno em NTFS e compare os MP4s; confirme Cancelar tudo. Sem desligar
SmartScreen/Defender, sem Node/Rust no computador de teste.

Pendente do proprietário: abrir o novo executável em WebView2 real, codecs/DPI e
hardware de referência, comportamento de mouse/touch/atalhos e desempenho HDD.
Scanners, screenshots, IPC simulado, SQLite/FFmpeg nativos e build Windows são
evidências distintas. Não foi declarada aprovação manual Windows pelo agente.

## Publicação e retomada

Próxima ação: consolidar QA/segurança, commitar/publicar a branch, abrir PR para
main e conferir quatro jobs Foundation e pacote Windows do SHA correto. Registrar
URLs/hash/limitações reais e manter PR aberto. Não fazer merge/Missão 7.

## Arquivos alterados nesta missão

Lista do diff e novos arquivos desta entrega (work, mídia, bancos e caches não
fazem parte do commit):

```text
.agents/skills/ui-ux-designer/SKILL.md
.agents/skills/video-processing/SKILL.md
.github/workflows/README.md
.github/workflows/windows-test-package.yml
README.md
crates/media-core/src/composition.rs
crates/media-core/src/render/layers.rs
crates/media-core/src/render/mod.rs
crates/media-core/tests/editor_v3.rs
docs/ACCEPTANCE.md
docs/ARCHITECTURE.md
docs/DECISIONS.md
docs/EDITOR_MODEL.md
docs/EXPORT.md
docs/MISSION_6_REPORT.md
docs/PERSISTENCE.md
docs/ROADMAP.md
docs/SECURITY.md
docs/SKILLS.md
docs/WINDOWS_TEST_GUIDE.md
docs/images/mission6-after-library.png
docs/images/mission6-after-models.png
docs/images/mission6-after-queue.png
docs/images/mission6-after-studio.png
docs/images/mission6-before-library.png
docs/images/mission6-before-models.png
docs/images/mission6-before-queue.png
docs/images/mission6-before-studio.png
src/App.test.tsx
src/App.tsx
src/components/Icon.tsx
src/editor/Controls.tsx
src/editor/Editor.tsx
src/editor/LayerOverlay.tsx
src/editor/Layers.tsx
src/editor/Preview.test.tsx
src/editor/Preview.tsx
src/editor/elements.test.ts
src/editor/elements.ts
src/editor/history.ts
src/editor/interaction.test.ts
src/editor/model.test.ts
src/editor/model.ts
src/editor/paint.ts
src/editor/scene.ts
src/editor/useEditor.ts
src/presets/Models.tsx
src/presets/Presets.test.tsx
src/styles.css
tests/e2e/editor-fixtures.ts
tests/e2e/editor.spec.ts
tests/e2e/export-equivalence.spec.ts
tests/e2e/mission6.spec.ts
tests/e2e/presets.spec.ts
```
