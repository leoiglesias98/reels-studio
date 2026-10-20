# Missão 6 — redesign e transformação de elementos

## Estado e entrega

Branch `codex/missao-6-redesign-editor`, criada da main
`ff34776181f574d29fdee54e8b1a2c6b18cbcfc3`. A API confirmou PR #9 integrado.
O proprietário relatou testes Windows M5 aprovados; esse relato não é teste
interativo Windows do agente nesta missão. Nenhum merge automático/Missão 7.

Implementados redesign funcional, manipulação de vídeo/faixas, modos de
enquadramento, ordem/bloqueio/visibilidade e contrato compatível com presets.
Publicado no [PR #10](https://github.com/leoiglesias98/reels-studio/pull/10),
sem merge. Código: `ad1256ef8dec1fde29ca1f8c79ec1f78e3621a11`;
documentação/evidências/pacote: `5cc022a22c07a080e75a0fdc9e5fbbaca56119d1`.
CI e pacote desse SHA aprovados, com evidência abaixo.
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

Não há falha local restante após as correções. Windows foi confirmado depois,
pelos runs abaixo; não foi antecipadamente marcado como aprovado. Registros
brutos permanecem ignorados. Gitleaks repetido após os dois commits: 56 commits,
2,84 MB examinados, nenhum achado. Os scanners do CI também aprovaram o SHA publicado.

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

### CI e pacote Windows efetivamente executados

[Foundation checks 39512399358](https://github.com/leoiglesias98/reels-studio/actions/runs/39512399358),
SHA **5cc022a22c07a080e75a0fdc9e5fbbaca56119d1**, quatro jobs aprovados:

| Job | Resultado |
| --- | --- |
| frontend | Aprovado: harness, lint/React/TS/build e Playwright completo/equivalência |
| media-core | Aprovado: Rust Linux, SQLite/FFmpeg reais e exportação sintética |
| security | Aprovado: npm audit/Gitleaks; cargo-audit mantém 1/6 avisos conhecidos, não suprimidos |
| desktop-check | Aprovado: Rust Windows, Tauri release locked e MP4 sintético 1080×1920 H.264/AAC de 2,000 s, com decodificação integral |

[Windows private test package 39512261506](https://github.com/leoiglesias98/reels-studio/actions/runs/39512261506)
aprovado no mesmo SHA: **7/7 testes** Windows, **zero ignorados**, executável PE
AMD64 GUI e somente imports de DLLs do Windows, licenças/allowlist/manifesto e
**494 arquivos do ZIP** reaberto e conferido por hash.

- [Baixar artifact privado reels-studio-windows-x64-test](https://github.com/leoiglesias98/reels-studio/actions/runs/39512261506/artifacts/12306227586).
- ID 12306227586; **8.002.883 bytes**; retenção de sete dias. Expiração informada
  pelo GitHub: **27/10/2026 às 20:06:19, horário de Brasília (UTC−03)**.
- SHA-256 do ZIP interno `ReelsStudio-Windows-x64-test.zip`:
  `871c794b70ae44225c6f761f5158d5b92bd287364e4d55542567ddb9cec0c96c`.
- SHA-256 de `Reels Studio.exe`:
  `341c107ec799218e7e154459c946915132f315e9c92ea7f80914dcee9c3727fd`.
- Digest do envelope artifact (distinto do ZIP interno):
  `a8d13c22cc51084a02fad52a80fb9014726dd4e92fb9635e57905bd76a323228`.

API e manifesto identificam 5cc022a: esse build incorpora os novos fontes React,
CSS, fonts existentes e core v3, sem dados de adaptadores de teste no produto.
O registro final de CI/roadmap é um commit **somente documental** posterior:
não modifica executável/fontes de produto, scripts, dependências ou pacote.
O CI desse HEAD documental será conferido novamente e seu link final ficará
no PR #10. Não confundir SHA do manifesto com SHA de atualização do relatório.

A execução push Foundation 39512261525 foi substituída por concurrency pela
execução pull_request; cancelamento de duplicata não é falha nem aprovação de
uma suíte. Nenhuma checagem foi desabilitada. Comparações Canvas/MP4 v3 foram
executadas no Linux; Rust/compilação/exportação sintética no Windows são evidências
separadas da interação GUI WebView2 no computador do proprietário.

Pendente do proprietário: abrir o novo executável em WebView2 real, codecs/DPI e
hardware de referência, comportamento de mouse/touch/atalhos e desempenho HDD.
Scanners, screenshots, IPC simulado, SQLite/FFmpeg nativos e build Windows são
evidências distintas. Não foi declarada aprovação manual Windows pelo agente.

## Publicação e retomada

**Bloqueio de publicação documental:** o push do commit local bb5fecd foi
rejeitado duas vezes pela revisão automática de aprovação. A primeira avaliação
usou o pedido antigo do PR #9; após conferir o anexo atual (linhas 151–158:
publicar commits/abrir PR da Missão 6), a segunda avaliação informou que o anexo
não estabelece autorização confiável para a mutação externa. Não houve tentativa
de contornar a rejeição por outra API ou execução indireta.

Produto, PR #10 e artifact já estão publicados em 5cc022a, com CI aprovado.
Os commits documentais posteriores permanecem locais e preservados. Próxima ação
executável: obter confirmação explícita no chat para push da branch M6/atualização
do PR/CI; depois publicar os registros, conferir o CI do HEAD documental e manter
PR sem merge. Não declarar os documentos locais como publicados.

PR #10 publicado e sem conflitos na consulta; base main ff34776. Código,
regressões e distribuição permanecem na branch existente. Esta finalização
muda somente MISSION_6_REPORT e ROADMAP. A revisão e a abertura/avaliação manual
Windows são os próximos passos do proprietário pelo guia acima. Main não foi
alterada pelo agente. Não fazer merge automático nem iniciar Missão 7.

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
