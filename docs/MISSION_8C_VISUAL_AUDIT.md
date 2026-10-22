# Missão 8C — auditoria visual e funcional

## Base e método

PR #12 aberto, branch real `codex/missao-8-redesign-visual`, base main
4fe1a5cc034bbc9e68deda7f1bb0f5b968a11a24; início em
bedf8272a9457c950043c72f8a084e0efb22e575. Sem merge, release ou Missão 9.
O proprietário relata aprovação funcional anterior no Windows; isso não é teste
nativo executado pelo agente nesta missão. Sua versão/exportação não é acessada.

Referência efetivamente disponível: painel composto de cinco telas anexado ao
pedido. O ZIP `REELS_STUDIO_REFERENCIAS_E_CODEX_8C.zip`, seus seis PNGs separados
e `GUIA_VISUAL_E_FUNCIONAL.md` não foram fornecidos neste ambiente. A inspeção
compara o painel visível com capturas reais Chromium; não alega ter aberto esses
arquivos ausentes. Nenhuma mídia GTA, externa ou pessoal será incorporada.

## Diagnóstico anterior à implementação

- Estúdio: cabeçalho/Modelos/exportação/ações empilham barras; canvas perde altura.
  Lote/camadas e propriedades existem, mas precisam de hierarquia compacta.
- Biblioteca: símbolos de formato não são miniaturas; cartões grandes, nomes
  extensos, muitos metadados e controles acima do conteúdo. Seleção é global.
- Modelos: CRUD real e confirmação existem. Capa é ilustrativa, não uma renderização.
- Fila: grupos e operações reais existem; cabeçalhos e cartões consomem altura.
- Configurações: preferências reais e diagnóstico existem; painel de privacidade
  domina a primeira dobra. Não há tema claro ou toggles de efeito inexistente.

## Plano verificável

1. Fixture isolada de 116 registros, 12 selecionados, 1 modelo, erro de análise,
   mídia ausente e cinco estados de fila. Capturar cinco telas antes/depois nos
   mesmos viewports 1366×768 e 1920×1080; medir canvas e overflow.
2. Estúdio com Modelos em barra compacta (CRUD acessível), reduzir empilhamento,
   painel esquerdo coeso, centro amplo e inspector contextual com scroll próprio.
3. Miniaturas locais sob demanda: ID autorizado → revalidação → FFmpeg com argv
   fixo/tempo/saída limitados → raster pequeno → cache de sessão limitado, sem disco,
   sem mídia no banco, sem download ou URL externa. Fallback de erro explícito.
4. Biblioteca orientada a imagem/duração, nomes limitados a duas linhas, ações
   próximas da seleção. Modelos com fallback honesto; Fila compacta; Configurações
   agrupadas sem controles fictícios.
5. Regredir importação/análise, edição, lote, modelos/sessão, fila e MP4 reais;
   registrar matriz de controles, capturas, diferenças e lacunas nativas.
6. Scanners, lint/TS/React/Rust/Playwright/harness/build, CI de quatro jobs e pacote
   privado Windows com hashes; atualizar este relatório com resultados reais.

Resultados e evidências serão preenchidos após execução; nenhum resultado
planejado é considerado aprovado.

## Implementação e fronteiras preservadas

- Modelos está na barra do editor, não num painel superior permanente. Salvar
  continua visível; Abrir modelos mostra biblioteca/menu com busca, atualização
  confirmada e CRUD. Escape fecha e devolve foco; clique/foco externo fecha.
- Exportar fica no cabeçalho; Aplicar aos N, desfazer/refazer/restaurar e workspace
  ficam na mesma faixa do editor. Escolha/restauração de sessão mantém ações inertes.
- Lote usa miniaturas pequenas reais, busca, seleção/páginas e camadas no mesmo
  painel. Colunas continuam ajustáveis e recolhíveis; propriedades têm scroll próprio.
- Prévia conserva o mesmo vídeo/Canvas, geometria e coordenadas. Toolbar compacta
  e cálculo da escala usam espaço recuperado; vídeos fora do canvas continuam válidos.
- Biblioteca: miniaturas/duração, nome até duas linhas com tooltip completo, seleção
  sobre a imagem, ações por ícones com nome acessível e tooltip, metadados em detalhes.
  Tamanho continua acessível em Informações técnicas. Barra de seleção é sticky.
- Modelos sem miniatura usam fallback explicitamente identificado; não há thumbnail
  fictícia, modelo pronto inventado nem obtenção automática de todas as composições.
- Fila preserva filtros/contadores/progresso/erro/cancelar/reiniciar/abrir pasta;
  linhas compactas substituem cabeçalhos excessivos. Ícone da fila não é uma thumb.
- Configurações apresenta preferências reais, privacidade/ferramentas e detalhes de
  continuidade/teclado, sem banner decorativo gigante ou toggles fictícios.
- Nenhuma alteração em Composition v4, scene/painter/worker/exportação, fontes,
  esquema studio.sqlite3 v2, sessão JSON v1 ou queue.sqlite3 v1. Sem migração/reset;
  identifier e distribuição privada preservados. Nenhuma dependência nova.

### Miniaturas: contrato e limites

`thumbnail_video(id)` é declarado em build.rs, handler e allow-library. Não recebe
path, filtro, comando, tempo ou binário do JavaScript. Resolve o catálogo autorizado,
valida cabeçalho/caminho/tamanho/mtime antes e depois e revalida autorização antes de
entregar. Não escreve arquivos nem banco. Usa o mesmo localizador FFmpeg do produto,
argv fixo, protocolos file/pipe, sem shell/stdin, um processo/uma thread por vez,
probesize 5 MiB, analyzeduration 2 s, timeout 8 s, stdout até 1 MiB e stderr 16 KiB.
JPEG final é verificado: até 320×320 e 256 KiB. SAR é respeitado; autorrotação segue
FFmpeg. A imagem representa o primeiro quadro ORIGINAL, sem composição.

Frontend observa a proximidade do viewport (120 px), serializa requisições, compartilha
consumidores e mantém LRU de até 96 entradas, preservando apenas entradas ainda em uso
se necessário. Biblioteca renderiza 24 itens/página; lote 20. URLs Blob são locais,
revogadas no descarte/erro/remoção; a CSP acrescenta somente `blob:` em img-src. Fila
fora de vista é descartada; decodificação já iniciada termina ou expira em até 8 s.
Não persiste miniaturas entre aberturas. Sem FFmpeg, arquivo alterado/ausente,
codec inválido ou imagem ilegível: fallback e Tentar novamente na Biblioteca;
análise, seleção e prévia suportada pelo navegador continuam independentes.

Um quadro preto é possível quando o primeiro quadro original é preto. Não se faz
varredura do vídeo para escolher uma imagem artificialmente melhor. Cache representa
o momento da leitura; alterações posteriores são verificadas ao recarregar/exportar,
não por monitoramento contínuo. Fingerprint não é hash de conteúdo; corrida residual
de filesystem e falta de sandbox de CPU/memória do decodificador permanecem conforme
[segurança](SECURITY.md). `max_alloc` limita alocações individuais, não o processo todo.

```mermaid
flowchart LR
  Visible[Cartão próximo ao viewport] --> FIFO[Fila frontend serial / LRU de sessão]
  FIFO --> IPC[thumbnail_video: ID apenas]
  IPC --> Catalog[Catálogo autorizado e revalidação]
  Catalog --> FF[FFmpeg local / argv fixo / 8 s]
  FF --> JPEG[JPEG até 320 px e 256 KiB]
  JPEG --> Validate[Revalidar arquivo e autorização]
  Validate --> Blob[Blob local / revogável]
  Blob --> Visible
  FF --> Error[Fallback e retry explícito]
```

## Matriz de controles reais

Linhas com operações por item/camada cobrem cada instância renderizada; nomes
acessíveis incluem o nome do arquivo. Não há botões de timeline, áudio ou rotacionar
fictícios. Campos de edição mantêm os handlers e validadores anteriores.

| Tela / controle | Finalidade → handler | Ação visível / indisponibilidade | Evidência automatizada |
| --- | --- | --- | --- |
| Todas: Estúdio/Biblioteca/Modelos/Fila/Configurações | App.setPage; Modelos abre biblioteca | Área ativa e aria-current; teclado Enter | App.test, smoke, mission8c |
| Todas: Pular conteúdo / marca | âncora #conteudo | Foco/conteúdo principal | App.test; roteiro manual leitor de tela |
| Sessão: salvar agora | usePresets.saveSession | Estado real; busy desabilita | Presets.test, presets.spec, Rust storage |
| Sessão anterior: restaurar / continuar / cópia anterior | restore/startNew/restore(true) | Escolha explícita, erros visíveis; bloqueio durante operação | Presets.test, presets.spec, Rust storage |
| Estúdio: Importar / Biblioteca / Ver fila no vazio | importVideos/setPage | Importa de verdade ou navega; desktop/busy condicionam seletor | Library.test, editor.spec |
| Estúdio: Salvar modelo | ConfirmDialog → save(name,null) | Nome/validação/confirmação de gravação; desktop/busy/init | Presets.test, presets.spec |
| Estúdio: Abrir/Fechar modelos | usePresets.setOpen | Menu real com busca/CRUD; Escape/clique/foco externo | mission8c e Presets.test |
| Estúdio: desfazer/refazer | useEditor.undo/redo | Histórico real; desabilitados sem histórico | Editor.test, editor.spec, mission5/6 |
| Estúdio: restaurar ajustes | useEditor.restore | Draft padrão, snapshots preservados | Editor.test, mission6 |
| Estúdio: Aplicar aos N | applySelected | Snapshots e feedback; zero selecionados desabilita | Editor.test, mission8c, mission7 |
| Estúdio: vídeos/camadas, propriedades, foco | workspace.update | Painéis reais, mídia não remonta | preferences.test, mission8b |
| Estúdio: Layout / larguras / restaurar | disclosure + workspace.update/reset | Preferência validada; sem apagar composição; falha de gravação avisada | preferences.test, mission8b |
| Estúdio: divisórias | PanelResize commit | rAF, 1 escrita/gesto; Escape/setas/Home/End; só desktop largo | mission8b |
| Lote: buscar / páginas | search/setPage | 20 por página, não limita importação | Editor.test, mission8c |
| Lote: selecionar analisados / limpar / checkbox | selectAll/clearSelection/toggle | Seleção global; pendente/erro desabilitado | Editor.test, mission8c, export.spec |
| Lote: visualizar vídeo | setActiveId | Troca prévia e mantém estilo; só analisados | editor.spec, mission7/8 |
| Camadas: selecionar / ocultar / bloquear | selectLayer/change(flagLayer) | Estado real na prévia e inspector | mission6, Editor.test |
| Camadas: centrar X/Y, ordem, duplicar, remover | centerElement/reorderLayer/duplicate/removeElement | Respeita lock, seleção, limites e draft; vídeo não é apagado | mission5/6; manipulation/elements tests |
| Inspector: Vídeo/Visual/Textos/Imagens | setSettingsTab/selectLayer | Só grupo atual; campos inertes no Aplicado | Editor.test, editor.spec |
| Inspector: enquadramento, escala/posição, cor/faixas/borda | change + model/elements validators | Modelo real serializável; números inválidos recusados | model/scene/elements tests, 44 equivalências MP4 |
| Inspector: texto/fonte/peso/busca/categoria/páginas/posição | change + FontPicker | Fontes offline, métricas verdadeiras; peso limitado por família | model/fonts tests, mission5/6/7 |
| Inspector: importar/substituir/remover imagem | importImage/replaceImage/change | Seletor nativo autorizado; ausente avisa, não some silenciosamente | presets.spec, mission7, Rust artwork/storage |
| Preview: Ajustar/Preencher/Livre | framing → change | Transformação verdadeira, lock desabilita | mission6/7/8, equivalência |
| Preview: arraste/alça/teclado | LayerOverlay → change | Captura, snap/Alt, 1 commit; Escape cancela | mission5/6, manipulation tests |
| Preview: Em edição / Aplicado | setMode | Draft ou snapshot real; aviso se não aplicado | Editor.test, editor.spec, mission8c |
| Preview: reproduzir/pausar/tempo | HTMLVideoElement.play/pause/currentTime | Estado real; indisponível sem vídeo confiável | editor.spec, mission8 |
| Preview: zoom / área segura / perfil / encaixar | previewScale/viewPreferences/fitSafeArea | Só zoom/guia não exportam; encaixe altera elemento e respeita lock | mission7/8b, scene/viewPreferences tests |
| Preview: Sobre esta prévia | details nativo | Limites da prévia; erros críticos fora do disclosure | mission8, presets.spec |
| Biblioteca: importar arquivos / pasta | importVideos(false/true) | Descoberta progressiva; disponível só desktop e sem busy | Library.test, Rust media; seletor Windows manual |
| Biblioteca: Analisar todos / ao importar | analyzeAll/setAutoAnalyze | Contadores/erros reais; busy bloqueia ações conflitantes | Library.test, Rust media/probe |
| Biblioteca: diagnóstico / verificar novamente | details + refreshDiagnostic | Erro FFprobe abre diagnóstico; sucesso pode recolher | Library.test; FFprobe ausente nativo manual |
| Biblioteca: busca/status/páginas | search/filter/setPage | 24 por página; seleção persiste fora do filtro | Library.test, mission8c |
| Biblioteca: seleção por cartão / selecionar / limpar | editor.toggle/selectAll/clearSelection | Analisados somente; seleção global em páginas/filtros | mission8c, export.spec |
| Biblioteca: miniatura / tentar novamente | ThumbnailCache.subscribe/retry | Primeiro quadro ou erro claro; fila/cache limitados | thumbnails.test; Rust thumbnails; mission8c |
| Biblioteca: Informações técnicas | details nativo | Pasta/tamanho/proporção/FPS/codec/áudio reais | Library.test, mission8 |
| Biblioteca: pré-visualizar / fechar | setSelected + foco do opener | Um vídeo por vez; erro de codec explícito | Library.test, editor.spec |
| Biblioteca: remover da lista | useLibrary.remove + thumbnails.forget | Só catálogo, revoga cache; busy desabilita | Library.test, Rust media, thumbnails.test |
| Exportar selecionados / atual / cartão | App.setExportIds | Abre ExportDialog; desktop/seleção/análise exigidos | export.spec, mission7 |
| ExportDialog: destino/perfil/fonte/nome/índice/colisão/enfileirar/cancelar | ExportClient.request + validação | Só destino autorizado, preview de nomes, sem sobrescrita implícita | Export.test, export.spec, mission7; Rust export_queue |
| Modelos: buscar/paginar/atualizar lista | query/page/refresh | Busca real e estados vazio/erro; busy desabilita | Presets.test, presets.spec |
| Modelos: pré-visualizar | load(model), onPreview | Carrega configuração, confere antes de aplicar; sem aplicar silenciosamente | Presets.test, presets.spec |
| Modelos: renomear/duplicar/excluir | ConfirmDialog → manage | Nome/revisão/confirmar exclusão; originais e snapshots preservados | Presets.test, Rust storage |
| Modelos: atualizar / salvar como novo | save(name,model/null) | Atualizar pede confirmação; revisão evita sobrescrita acidental | Presets.test, Rust storage |
| Fila: verificar FFmpeg/FFprobe | checkTools | Diagnóstico real; desktop/busy condicionam | Export.test, export.spec; Windows manual |
| Fila: todas/grupos/páginas | setGroup/setOffset | Consultas/contadores globais reais, erros não escondidos | mission7/8c; Rust mission7/export_queue |
| Fila: Cancelar tudo / incluir atual / confirmar / voltar | act(cancel_all) | Confirmação; publicando preservada; texto aguarda final real | export.spec, Rust export_queue |
| Fila: cancelar/reiniciar/interrompidas/substituição | act(op,id,revision) | Estado determina ação; revisão confirma colisão | export.spec, Rust export_queue |
| Fila: abrir pasta / limpar histórico confirmado | act(open_folder/clear_finished) | Não apaga MP4/originais; só finalizados | export.spec, Rust export_queue; Explorer manual |
| Configurações: densidade / restaurar layout | workspace.update/reset | Persistência de apresentação real, falhas avisadas | preferences.test, mission8b/8c |
| Configurações: Dados/Teclado | details nativo | Informação/recovery existentes sem botão fictício | App.test; teclado manual leitor de tela |

## Evidências reais e comparação

Os PNGs abaixo são capturas da interface Vite aberta em Chromium Linux com IPC de
teste, não mockups de telas e não imagens geradas por IA. O lote é de 116 registros
sintéticos: 115 analisados, um erro de análise (#116), 12 selecionados/aplicados,
um modelo e cinco estados de fila. Dois vídeos lavfi reais de 2 s (160×90/90×160)
usam quadrantes RGB para tornar proporções/ausências verificáveis; 116 registros
não significam 116 decodificações simultâneas. #3 simula ausência de mídia;
miniatura falha e pode ser tentada novamente após correção da fixture. Nenhuma
mídia, path pessoal, banco ou log bruto foi versionado. A renderização de thumbnails
nativa é testada separadamente com arquivos reais e JPEG, não pelo mock IPC.

| Tela | Antes 1366×768 | Depois 1366×768 | Antes 1920×1080 | Depois 1920×1080 |
| --- | --- | --- | --- | --- |
| Estúdio | [PNG](images/mission8c-before-1366-studio.png) | [PNG](images/mission8c-after-1366-studio.png) | [PNG](images/mission8c-before-1920-studio.png) | [PNG](images/mission8c-after-1920-studio.png) |
| Biblioteca | [PNG](images/mission8c-before-1366-library.png) | [PNG](images/mission8c-after-1366-library.png) | [PNG](images/mission8c-before-1920-library.png) | [PNG](images/mission8c-after-1920-library.png) |
| Modelos | [PNG](images/mission8c-before-1366-models.png) | [PNG](images/mission8c-after-1366-models.png) | [PNG](images/mission8c-before-1920-models.png) | [PNG](images/mission8c-after-1920-models.png) |
| Fila | [PNG](images/mission8c-before-1366-queue.png) | [PNG](images/mission8c-after-1366-queue.png) | [PNG](images/mission8c-before-1920-queue.png) | [PNG](images/mission8c-after-1920-queue.png) |
| Configurações | [PNG](images/mission8c-before-1366-settings.png) | [PNG](images/mission8c-after-1366-settings.png) | [PNG](images/mission8c-before-1920-settings.png) | [PNG](images/mission8c-after-1920-settings.png) |

![Estúdio implementado, captura real 1366×768](images/mission8c-after-1366-studio.png)
![Biblioteca implementada, captura real 1366×768](images/mission8c-after-1366-library.png)

### Diferenças anotadas em relação à direção de arte

| Referência conceitual | Implementação / motivo da diferença |
| --- | --- |
| Lote/camadas esquerda, canvas centro, inspector direita | Mesma distribuição; resize/foco/recolhimento existentes mantidos. Janela pequena reorganiza painéis para evitar overflow. |
| Miniaturas GTA e canvas ilustrado | Quadros ORIGINAIS do usuário em produção; evidência usa lavfi neutro. Nenhuma mídia externa incorporada. |
| Timeline/filmstrip inferior | Camadas globais e painel do lote reais; não há edição temporal avançada. Não foi criada timeline falsa. |
| Rotação, máscara, transição, áudio avançado | Sem equivalente implementado no modelo/renderer. Nenhum controle exibido prometendo essas funções. |
| Card de modelo com imagem | Fallback explícito; dados resumidos não contêm imagem renderizada. A prévia real continua no editor antes de aplicar. Não extrai modelo inteiro em massa para decorar grade. |
| Biblioteca por tipo/data/grid-list | Busca/status/paginação reais; não se adicionam filtros sem contrato ou controles de layout sem efeito. |
| Favoritos/modelos padrão/editar | Usuário cria seus próprios modelos; CRUD e carregar no editor. Não há templates obrigatórios ou favoritos fictícios. |
| Miniatura de job finalizado | Ícone de vídeo e nome do snapshot: fila não garante autorização atual da mídia. Não se usa ID de job como ID de catálogo. |
| Tema claro/sistema/paleta/toggles | Densidade/layout persistentes e informações locais verdadeiras; tema/paleta não implementados. Sem toggles sem efeito. |
| Configurações em abas | Grupos reais em painéis e disclosures; diagnóstico/privacidade acessíveis, sem esconder falhas atrás de uma aba decorativa. |

### Iterações observadas

1. Base: canvas abaixo de múltiplas barras e biblioteca dominada por nomes/glyphs.
2. Primeira captura depois: novo thumbnail herdou flex antigo e comprimiu nomes
   do lote. Corrigido para grid explícito, coluna de 34 px e nome truncado.
3. Biblioteca ainda tinha cartões altos e faixa de duração esticada por regra CSS
   antiga mais específica. Ações viraram ícones nomeados; tamanho foi movido para
   os detalhes; duração tem largura própria e nome limitado a duas linhas.
4. Estúdio ainda perdia altura com barra separada. Exportar foi ao cabeçalho;
   Modelos foi à faixa de ações existente. Reserva de feedback continua estável.
5. Duplicatas exatas de seletores CSS raiz foram consolidadas (258 declarações
   sobrepostas removidas); regras responsivas preservadas. Regredir após consolidação.

Sem nota estética arbitrária. Os critérios são operações reais, layout inspecionado,
nome/proporção corretos, ações encontráveis e ausência de overflow nos casos testados.
A aprovação subjetiva final pertence ao proprietário e não é presumida pelo CI.

### Medidas comparáveis

Métricas DOM (`getBoundingClientRect`, DPR 1) após o mesmo roteiro; não são benchmark
de GPU/FPS. Scroll vertical inclui controles avançados acessíveis, não é overflow
horizontal. Foram inspecionadas as vinte capturas individuais, sem retoque.

| Viewport | Canvas antes → depois | Topo antes → depois | Área do canvas | Biblioteca: altura total antes → depois | Fila: altura total antes → depois |
| --- | --- | --- | --- | --- | --- |
| 1366×768 | 200×356 → 238×423 px | 399 → 260 px | +41.6% | 3160 → 1475 px | 1218 → 945 px |
| 1920×1080 | 346×615 → 414×736 px | 399 → 260 px | +43.2% | 2756 → 1475 px | 1218 → 1080 px |

Nenhuma das cinco áreas excedeu a largura global em 1366/1920. O teste adicional
verifica 1600×900, 1093×614 CSS com DPR 1,25 (aproximação de 1366×768 físico a 125%)
e 390×844; M8B mantém DPR 1,5. DPI emulado não comprova escala nativa Windows.
O teste de contraste verifica cinco pares usados nos tokens (texto, muted, subtle,
primário e foco) com razão ≥4,5:1; não é auditoria WCAG completa/leitor de tela.

## Comandos reproduzíveis e resultados locais

Ambiente Linux, Node 24, Rust e FFmpeg locais, Chromium em `/usr/bin/chromium`.
Pré-requisitos detalhados em [QA](ACCEPTANCE.md). Fontes de teste e bancos temporários
são gerados pelos testes e nunca fornecidos pelo usuário.

```sh
npm run qa
npm run qa -- --suite security
npm run qa -- --suite desktop
REELS_CHROMIUM_PATH=/usr/bin/chromium REELS_CAPTURE_M8C=after npm run test:e2e -- tests/e2e/mission8c.spec.ts
```

Para a comparação anterior: checkout isolado bedf827, copiar somente
`tests/e2e/mission8c.spec.ts` e o helper de IPC sintético desta revisão; executar
`REELS_CAPTURE_M8C=before` filtrando `--grep 'auditoria reproduzível'`. Não executar
captura before sobre código novo: o nome do arquivo não altera o app. As capturas
before versionadas foram feitas no código bedf827 antes de editar módulos do produto.
Variáveis de toolchain e permissões de loopback do ambiente cloud são específicas
do runner, não exigências do aplicativo Windows. Não modificar CSS/módulos durante
Playwright: o HMR altera o cenário e invalida a evidência.

| Verificação local | Resultado realmente observado |
| --- | --- |
| `npm run qa` no produto 8C, antes do ajuste final de fixture | 12/12 etapas aprovadas, exit 0 |
| Lint, TypeScript, Vite | Aprovados; aviso de bundle >500 kB continua visível |
| React/Vitest | 94 aprovados, 15 arquivos; quatro casos novos de cache |
| Rust media-core | 50 aprovados no Linux; três novos (um unitário, duas integrações FFmpeg reais) |
| Playwright completo no produto 8C | 73 aprovados; 44 comparações MP4 reais e três PNG preservadas, sem mudar tolerâncias |
| Ajuste final da fixture | Lint e 3 testes M8C aprovados; dimensões reais de vídeos #1/#2/#5 conferidas contra metadados. CI completo confirma o snapshot publicado |
| Harness | Etapa/testes aprovados; 14 testes de harness |
| Distribuição local | 5 aprovados, 2 específicos Windows não aplicáveis no Linux |
| Segurança | npm audit sem vulnerabilidades; Gitleaks histórico sem achados; cargo-audit exit 0 com avisos existentes (um core/seis host), sem supressão |
| Tauri Windows / pacote / hashes | Exigem CI Windows no SHA publicado; resultado final e links no PR #12 |
| GUI Tauri Windows / WebView2 / Explorer / PC do proprietário | Não executados neste ambiente Linux |

Os avisos Rust existentes são os mesmos documentados em SECURITY.md:
RUSTSEC-2026-0192 (core/host), RUSTSEC-2024-0370, RUSTSEC-2026-0371,
RUSTSEC-2026-0370, RUSTSEC-2026-0372 e RUSTSEC-2024-0429 (host).
Auditoria sem achados não é garantia contra toda entrada maliciosa.

Falhas encontradas e corrigidas, sem ocultar testes: lint exigiu dependência correta
do effect do menu; dois testes React precisavam abrir disclosures/menus para acessar
controles movidos (as asserções de revisão/conflito/erros foram preservadas). A revisão
visual encontrou flex herdado comprimindo nomes e seletor de duração antigo esticando
badge. Na conferência final da fixture, a rota de mídia foi alinhada à alternância
paisagem/retrato dos 116 registros; isso não muda o produto e mantém o vídeo da
captura (#1) idêntico. Uma rodada intermediária passou 72 Playwright; a final amplia para 73 com
teclado, contraste e cinco áreas em outras dimensões. Nenhuma tolerância de imagem,
teste Windows ou segurança foi desabilitado.

## Arquivos e entrega

- `src/App.tsx`, `src/components/Icon.tsx`, `src/styles.css`: shell e ações reais.
- `src/editor/Editor.tsx`, `Preview.tsx`: disposição e escala de exibição; motor intacto.
- `src/library/Library.tsx`, `Thumbnail.tsx`, `thumbnails.ts`, cliente/tipos/hook:
  apresentação e cache/revogação. Testes React de biblioteca/cache ampliados.
- `src/presets/Models.tsx`, `Presets.test.tsx`: menu e fallback, confirmação preservada.
- `crates/media-core/src/thumbnail.rs`, lib.rs e tests/thumbnails.rs: extração isolada.
- `src-tauri/src/lib.rs`, build.rs, permissions/library.toml, tauri.conf.json:
  comando explícito/gate/CSP mínima; nenhuma capability genérica nova.
- `tests/e2e/mission8c.spec.ts`, editor-fixtures.ts: fixture/testes reproduzíveis.
- Documentação canônica/skill UI e vinte PNGs sintéticos antes/depois.
- Lockfiles/dependências, fontes/licenças, workflow/empacotador, Composition,
  renderer/worker e persistência permanecem sem alterações nesta revisão.

Publicação e resultados remotos do **SHA exato** ficam no
[PR #12](https://github.com/leoiglesias98/reels-studio/pull/12), incluindo artifact
`reels-studio-windows-x64-test`, validade e hashes do ZIP interno/executável.
Não usar um run 8B antigo como validação da 8C. Sem merge/release pública/Missão 9.

## Pendências e checklist nativo curto

1. ZIP/guia/PNGs separados da referência não disponíveis. A revisão foi possível
   com o painel anexado; uma comparação de detalhes/pixels com os arquivos originais
   exige fornecê-los. O produto não copia marca/mídia/recursos conceituais.
2. Aguarde a exportação antiga terminar; feche normalmente, preserve bancos/backups
   e extraia o novo ZIP em outra pasta. Não abra duas versões no mesmo perfil SQLite.
3. Siga [guia Windows](WINDOWS_TEST_GUIDE.md): conferir origem/SHA/Defender,
   WebView2 e FFmpeg/FFprobe oficiais; nunca desativar proteções.
4. Importe 3–5 vídeos autorizados, confira thumbs/duração/erros, configure composição,
   aplique aos selecionados, salve/reabra modelo e sessão, relocalize imagem ausente.
5. Exporte lote pequeno numerado, verifique MP4/imagem/áudio/nomes e estados/cancelar.
   Teste resize, foco, scroll e teclado na escala Windows real.
6. Não foi medido desempenho do i5-3470/HD/RTX do proprietário, nem certificada
   compatibilidade de todos os codecs/HDR/ICC. Não exige GPU dedicada; cache/fila
   limitados não substituem esse teste real. Aprovação estética não é inferida do CI.

Nota de execução da entrega: o disparo manual via `gh workflow run` recebeu HTTP
403 neste ambiente. O workflow existente também aceita push que altera o guia
Windows; a orientação acima sobre miniaturas originais/cache foi publicada por
esse caminho, gerando o pacote no SHA final, sem reduzir guarda privada, retenção,
verificações ou permissões. Resultados e artifact finais constam no PR.
