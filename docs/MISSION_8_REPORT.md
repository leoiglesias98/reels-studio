# Missão 8 — Redesign visual 3.0

## Escopo e origem

Base confirmada por Git e GitHub: `4fe1a5cc034bbc9e68deda7f1bb0f5b968a11a24`,
main com PR #11 integrado. Branch `codex/missao-8-redesign-visual`.
Pedido: transformação perceptível das cinco áreas, limpeza, identidade e
preservação funcional. Nenhuma Missão 9, merge ou release pública.

O proprietário relatou que as funcionalidades anteriores passaram em teste
real Windows. Esse relato é diferente da execução deste agente em Linux/Chromium.
A avaliação estética final e o teste no hardware i5/16 GB/RTX 3050/HD continuam
sendo do proprietário. [Direção visual e critérios](VISUAL_SYSTEM.md).

## O que mudou

| Área | Antes | Agora / motivo |
| --- | --- | --- |
| Shell | Tipografia do sistema, banners verticais repetidos | Fonte local já licenciada, monograma próprio, cabeçalho com sessão, hierarquia de página única, grafite/lavanda consistente |
| Estúdio | Camadas e ações sob a prévia; várias barras antes do canvas | Lote e camadas na mesma coluna; canvas central sobe; modelos/exportação em uma barra, aplicação em outra faixa compacta; histórico com ícones; propriedades com navegação visual |
| Biblioteca | Todas as especificações abertas em cada cartão | Resumo de duração/resolução/FPS e tamanho; detalhes técnicos expansíveis; cartões selecionados reconhecíveis e indicação gráfica do formato |
| Modelos | Símbolo pequeno e cartões sem distinção | Capas gráficas ilustrativas, hierarquia de nome/revisão/ação; prévia real continua no editor; CRUD e confirmações intactos |
| Fila | Grandes cartões de filtros e tarefas altas | Abas compactas com contadores, tarefas em linhas e ações contextuais, estado semântico e progresso real |
| Configurações | Blocos homogêneos sem contexto visual | Visão de privacidade e grupos claros de ferramentas, dados e atalhos; diagnósticos reais, sem controles fictícios |

Removidos da apresentação principal: repetição de contexto de exportação, texto
longo de instruções sob o canvas e grande banner normal da sessão. Nada disso
remove operações: instruções continuam nos guias, status/salvar sessão ficam no
cabeçalho, e exportação atual/selecionados ficam na barra do Estúdio.
**Como editar textos** e **Informações técnicas** são expansíveis nativos, com
acesso por teclado. Erros e avisos de preview incompleto não são recolhidos.

## Evidências antes/depois

Todas as capturas usam Chromium, viewport 1640 × 1100, mesmos três vídeos lavfi,
texto e adaptadores de modelos/fila exclusivamente sintéticos. A página inteira
pode superar a altura do viewport. Antes: código da main 4fe1a5c, com apenas o
roteiro de captura adicionado. Depois: código desta missão. Não foram retocadas.
Nenhum nome, vídeo, banco ou trace pessoal foi versionado.

| Tela | Antes | Depois |
| --- | --- | --- |
| Estúdio | [Abrir](images/mission8-before-studio.png) | [Abrir](images/mission8-after-studio.png) |
| Biblioteca | [Abrir](images/mission8-before-library.png) | [Abrir](images/mission8-after-library.png) |
| Modelos | [Abrir](images/mission8-before-models.png) | [Abrir](images/mission8-after-models.png) |
| Fila | [Abrir](images/mission8-before-queue.png) | [Abrir](images/mission8-after-queue.png) |
| Configurações | [Abrir](images/mission8-before-settings.png) | [Abrir](images/mission8-after-settings.png) |

![Estúdio 3.0 com composição sintética](images/mission8-after-studio.png)

Reprodução: `REELS_CAPTURE_M8=after npm run test:e2e -- tests/e2e/mission8.spec.ts`
(sintaxe da variável conforme shell; Chromium/FFmpeg locais necessários).
Não sobrescrever as evidências históricas de missões anteriores.

## Preservação e desempenho

Sem mudança em Rust, host Tauri, modelo v4, scene/painter, banco, hook de editor,
importação, persistência ou exportação. Os dois lockfiles Rust e package-lock
permanecem intactos. SQLite studio v2, sessão v1 e queue v1 mantêm caminhos,
transações, migrações e revisão otimista; não existe reset ou migração de dados.

Preservados: edição em massa, aplicação com contagem, navegação, modelos/CRUD,
restauração, fila durável, nomes numerados, colisões, cancelamento, guias e Área
segura, Ajustar/Preencher/Livre, vídeo externo ao canvas, fontes offline e
substituição de imagem ausente. Nenhum controle útil de composição foi retirado.

Sem dependências de produto ou assets remotos novos. A interface reutiliza uma
fonte do pack existente e SVGs locais. Não há blur, efeitos de GPU, animação
contínua, miniaturas automáticas ou players extras. CSS centralizado preserva
`prefers-reduced-motion` e foco. O teste M8 verifica 20 movimentos de teclado,
alteração de texto e aplicação sem novas requisições de vídeo; não é benchmark
no PC de referência nem garantia de fluidez em HD.

## Verificações e falhas

`npm run qa` concluído com exit 0: **12/12 etapas aprovadas** no checkout da
base 4fe1a5c com as alterações desta missão. Logs brutos locais ficam ignorados
em work/qa; a entrega do PR registra SHA final, runs e artifact reais quando
publicados. Compilar não comprova abertura da GUI.

| Verificação local Linux | Resultado realmente executado |
| --- | --- |
| Font pack, links/JSON/skills/política | Aprovados |
| Harness | 14 testes aprovados; contagem confirmada com node --test --test-isolation=none |
| Empacotador | 5 aprovados / 2 específicos Windows não aplicáveis em Linux |
| ESLint / TypeScript / Vite | Aprovados; JS 864,90 kB / gzip 214,25 kB; aviso de chunk >500 kB permanece |
| React/Vitest | 77 aprovados, 13 arquivos |
| Rust / rustfmt core e host | 47 testes aprovados, formatação aprovada |
| Playwright/Chromium | 68 aprovados; inclui 44 comparações com MP4 real e 3 PNG anteriores |
| Segurança | npm audit e Gitleaks sem achados; cargo-audit exit 0 com 1/6 avisos conhecidos |
| Build Tauri Windows local | Bloqueado, Linux; requerido no CI |
| GUI WebView2 / hardware do proprietário | Não executado pelo agente |

Roteiro de captura antes: 1 teste aprovado na main com somente o teste sintético
adicionado. Novo roteiro inclui 15 combinações de tela/largura, detalhes por
Enter, 20 movimentos de teclado sem novas leituras e aviso de vídeo ausente.
Regressão M5 também mediu 40 movimentos em 872 ms, zero novas requisições de
mídia, layout mediana 0,10/p95 0,20 ms e submissão Canvas 1,70/p95 2,00 ms em
60 amostras sintéticas Linux. Não representa FPS real ou benchmark Windows.

Falhas iniciais reais:

- Vite não pôde abrir 127.0.0.1:1420 no sandbox (`listen EPERM`). Reexecução com
  permissão de rede do ambiente permitiu os testes, sem mudar o binding local.
- Harness sem acesso ao índice Git e SHA `unknown` no primeiro perfil restrito.
  Reexecução no ambiente com acesso apropriado, sem relaxar verificações.
- React: 76/77 aprovados; a verificação de FPS preciso esperava o detalhe aberto.
  Teste passou a conferir que o dado está recolhido, abrir o grupo e verificar o
  mesmo valor. Nenhuma asserção de metadados foi removida.
- Primeiro Playwright completo: 67/68 aprovados; o teste novo esperava outra
  formulação para o aviso de mídia ausente. Corrigida a asserção para o texto
  real, preservando a exigência de aviso visível. Reexecução integral: 68/68.
- Revisão dos cartões preservou a pasta também para vídeos pendentes/com erro,
  dentro dos detalhes; metadados só aparecem após análise real.
- Perfil desktop local bloqueado, exit 1: Linux não é Windows. Build MSVC/Tauri
  e verificações de pacote dependem do CI Windows.

Scanners locais: npm audit sem vulnerabilidades; Gitleaks sem achados no histórico
examinado e no diff completo preparado (2,11 MB, incluindo arquivos novos); cargo-audit exit 0 com os mesmos **1 aviso core / 6 host** documentados
em [segurança](SECURITY.md). Não suprimidos. A revisão final inclui os novos
arquivos e o range da missão antes da publicação.

## Arquivos e fronteiras

- `src/App.tsx`, `src/components/Icon.tsx`, `src/styles.css`: shell, tokens, fonte,
  identidade, sessão e agrupamento de ações.
- `src/editor/Editor.tsx`, `Controls.tsx`, `Layers.tsx`: apresentação dos painéis,
  camadas e ajuda contextual; mesmo estado/contratos/gestos.
- `src/library/Library.tsx`, `src/presets/Models.tsx`, `src/export/Queue.tsx`:
  cartões, detalhes e organização, sem nova operação nativa.
- `src/library/Library.test.tsx`, `tests/e2e/mission8.spec.ts`: detalhe técnico,
  navegação responsiva, captura reproduzível e regressão do fluxo de lote.
- Workflow privado: acrescenta somente esta branch ao trigger; mantém SHA de
  Actions, guard privado/owner, PE, allowlist, hashes, licenças e sete dias.
- Documentos/skill: direção visual, estado, contratos preservados, critérios QA,
  guia Windows, decisões e este relatório; dez PNGs sintéticos antes/depois.

## Entrega e próximos passos

Branch publicada e [PR #12](https://github.com/leoiglesias98/reels-studio/pull/12)
aberto para main, sem merge. A descrição do PR é o registro canônico do commit
final, resultados remotos dos quatro jobs, execução/URL do artifact, expiração e
SHA256 do pacote, atualizada após conclusão real. Este relatório registra os
resultados locais; nunca inferir CI aprovado de uma etapa ainda em andamento.
Conferir **reels-studio-windows-x64-test** no mesmo commit. ZIP usa o executável
compilado do frontend atualizado, sem ferramentas de desenvolvimento ou mídia.
WebView2 e FFmpeg/FFprobe continuam externos, com instruções oficiais e hash da
fonte preservados no [guia Windows](WINDOWS_TEST_GUIDE.md).

Após baixar, o proprietário deve conferir o SHA/manifesto, preservar bancos e
backups, revisar as cinco telas e exportar um lote pequeno. Testar DPI, navegação
por teclado, texto longo, modelo anterior, Área segura, imagem ausente, filtro de
fila, numeração e cancelamento. O agente não executou uma janela interativa
Windows. Sem assinatura: SmartScreen pode aparecer; não desativar proteções.
Apenas a revisão e o teste real Windows ficam para o proprietário; Missão 9 fora
do escopo.

## Missão 8B — diagnóstico e plano anterior à implementação

Continuação no mesmo PR #12/branch, confirmados abertos em b0abbe9; main continua
4fe1a5c. O proprietário ainda não aprovou o visual M8 no Windows e informou uma
exportação em andamento na versão anterior. Esta tarefa trabalha exclusivamente
no checkout/CI e em fixtures temporárias; não abre o aplicativo nem acessa bancos,
processos ou arquivos do computador do proprietário.

Diagnóstico das cinco capturas M8 e componentes:

- Estúdio: prévia perde altura para duas barras mais metadados; painéis de largura
  fixa não acompanham a tarefa. Ações da camada ocupam a coluna do lote mesmo
  durante edição de texto. Enquadramento aparece como seletor e três botões.
- Biblioteca: importação e exportação estão distantes; diagnóstico normal,
  contadores e detalhes da seleção criam várias faixas antes da grade. Cartões
  ainda reservam grande espaço para símbolos, não miniaturas reais.
- Modelos: biblioteca já é uma página, mas mantém botão de abrir/fechar e
  apresentação de revisão com peso excessivo; capas são apenas ilustrativas.
- Fila: grupos são corretos, mas introdução, totais, progresso e ações consomem
  muito espaço vertical. Não é necessário mudar estados ou worker.
- Configurações: diagnóstico, armazenamento e atalhos sempre abertos; falta um
  lugar claro para preferências visuais efetivamente configuráveis.

Plano objetivo, registrado antes de alterar o produto:

1. Refinar tokens 3.1/editoriais, contraste, escala tipográfica e superfícies no
   CSS existente; sem efeitos contínuos ou dependências novas. Densidade visual
   confortável/compacta será uma preferência local real.
2. Estúdio com cabeçalho do canvas compacto e barra contextual de camada; manter
   aplicar/exportar, os três enquadramentos, Área segura e precisão. Agrupar
   suporte/ações menos usuais em detalhes acessíveis, sem esconder erros.
3. Painéis de lote/propriedades recolhíveis, foco no canvas, ajuste de larguras
   por ponteiro/teclado, restauração e persistência validada em chave própria.
   Nunca desmontar o player para mudar layout. Em janela estreita, empilhar e
   manter acesso aos painéis; não prometer validação nativa DPI por viewport.
4. Concentrar ações do lote na Biblioteca, reduzir cabeçalhos repetidos de
   Modelos/Fila e agrupar detalhes de Configurações. Não inventar thumbnails:
   leitura indiscriminada de vídeos para decorar a grade prejudicaria o HD.
5. Capturar antes/depois das cinco áreas no mesmo roteiro sintético, mais foco
   e janela estreita. Testar persistência/falhas de storage, resize/cancelamento,
   teclado, acesso a controles, ausência de novas leituras e regressões.
6. Executar QA integral, scanners e os quatro jobs CI; gerar novo pacote privado
   Windows do SHA final, no mesmo PR, sem merge/release/Missão 9.

### Avaliação de fundos de composição

Cor sólida já funciona atrás do vídeo, no preview, presets e exportação. Gradiente
ou imagem de fundo dedicado exigem evolução compatível do JSON validado (TS e
Rust), scene/painter, raster de background, remapeamento/autorização de recursos,
snapshots de modelos/sessão/fila e equivalência MP4. Não basta um CSS no canvas.
Riscos concretos: modelos antigos, recurso ausente e divergência de crop/cor entre
prévia e render. Testes necessários incluiriam versões antigas, restore, lote,
imagem ausente e casos 9:16 com vídeo Ajustar/Preencher/Livre. Nenhuma estimativa
de tempo foi medida. Conforme prioridade autorizada, manteremos **cor sólida**
e motor intacto nesta continuação; sem botões incompletos de gradiente/imagem.
