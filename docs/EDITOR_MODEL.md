# Modelo da composição e fidelidade da prévia

A composição v1 é um objeto JSON validado por `src/editor/model.ts`. Não contém caminhos locais, comandos, filtros de shell ou dados de reprodução. `serializeComposition` valida e produz JSON; não existe importação de JSON externo. A Missão 3 persiste o mesmo contrato em SQLite controlado, conforme PERSISTENCE.md.

## Coordenadas e ordem

- Canvas padrão: 1080 × 1920, 9:16. O modelo suporta dimensões pares entre 256 e 4096, até 16 megapixels, para adaptação futura; o editor oferece somente o formato vertical nesta missão.
- Posições e caixas usam frações do canvas (0 a 1); controles mostram porcentagens. Textos usam tamanho de fonte em pixels do canvas, não pixels da janela.
- Ordem de desenho: fundo → faixas → vídeo recortado pela sua área → borda interna → textos → imagens. Guias são um SVG separado, nunca parte da composição.
- `contain` ajusta a mídia inteira à área; `cover` preenche com recorte. Uma escala uniforme é calculada a partir da proporção de exibição do FFprobe (incluindo SAR e rotação). Zoom multiplica essa escala. Alinhamento e deslocamentos alteram a posição sem esticar intencionalmente a imagem.
- O plano canônico arredonda dimensões e posições a pixels inteiros; há quantização de até meio pixel por dimensão. Camadas intermediárias RGB podem ter dimensões ímpares; apenas o canvas final é obrigatoriamente par. Escalas intermediárias maiores que 32768 px são recusadas, com mensagem de redução de zoom.
- Borda retangular dentro da área do vídeo, até 40 px. Faixas superior/inferior têm até 40% da altura, cor sólida e podem ser desativadas.
- Texto: até 8 camadas, 1.200 caracteres/8 linhas por camada, tamanho 16–200 px, alinhamento horizontal, caixa/posição/cor/fontes configuráveis. Quebras são explícitas com Enter. Não há quebra automática, compressão de texto nem redução silenciosa de fonte: o excedente é recortado pela caixa. Baseline é `y + tamanho + linha × tamanho × 1,2`.
- Imagens: até 8 camadas, por ID do catálogo autorizado. Largura, posição e opacidade são configuráveis; altura deriva da proporção original. Fora do canvas, camadas são recortadas. Remover camada não remove o arquivo.

## Edição em lote

`history.ts` mantém `{draft, applied: {videoId: composition}}`. A navegação não altera o draft. Novos vídeos analisados entram na seleção; arquivos pendentes/com erro não recebem composição. É possível desmarcar vídeos e aplicar a um subconjunto. Configurações aplicadas são snapshots independentes das alterações seguintes do draft.

**Em edição** mostra o draft sobre o vídeo atual, inclusive quando ele estiver fora da seleção (avisado na interface). **Aplicado** mostra o snapshot desse vídeo; se não existir, informa que está exibindo o padrão. Alterar um controle volta a Em edição. Aplicar não renderiza nem grava arquivos. O histórico mantém até 50 alterações de composição/aplicação; navegação, seleção, reprodução e guias não entram no histórico. Restaurar altera somente o draft e pode ser desfeito. O histórico continua volátil. A Missão 3 permite salvar modelos e restaurar composições/imagens/seleção, com validação e remapeamento de IDs; veja PERSISTENCE.md.

## Prévia e motor futuro

```mermaid
flowchart LR
  Controls[Ajustes e seleção] --> Model[Composition v1 validada]
  Model --> Scene[Plano de pixels: scene.ts]
  Meta[Metadados FFprobe por vídeo] --> Scene
  Scene --> Paint[paintScene: Canvas 2D]
  Media[Vídeo local e imagens autorizadas] --> Paint
  Scene --> Reference[Teste: interpretação FFmpeg de um quadro sintético]
  Scene -. contrato futuro .-> Engine[Motor de exportação ainda não implementado]
```

O compositor `paint.ts` não conhece importação, React ou subprocessos. A interface `Preview.tsx` fornece o frame decodificado, carrega fontes/logos e controla reprodução. Controles não trocam o src do vídeo; assets permanecem carregados durante a navegação entre vídeos quando o conjunto de IDs não muda. Desenho em reprodução é limitado a 30 fps, sem ciclo contínuo quando pausado; seek e mudança de ajustes redesenham. Sair do editor pausa e libera a mídia. Fonte, vídeo e imagem indisponíveis produzem aviso de prévia incompleta, sem fallback de vídeo fictício.

As fontes Liberation Sans/Serif regulares são incluídas sem modificação, sob SIL OFL 1.1. Os mesmos TTF são utilizados nos testes FFmpeg; veja public/fonts/LICENSE.txt. A futura exportação deverá resolver font keys e IDs no backend, revalidar arquivos, aplicar a geometria canônica e tratar texto como dado (por exemplo textfile validado), nunca concatená-lo em shell. O interpretador de filtros em tests/e2e/equivalence.spec.ts é somente um oráculo de teste, não um comando de exportação do produto. O clipping de caixas de texto também deverá ser implementado no motor futuro.

## Equivalência medida e limites

Três casos com PNGs sintéticos e canvas 360 × 640 exercitam: landscape/contain, portrait/cover e zoom/pan. Incluem fundo, faixas, borda, logo com opacidade, alinhamento e texto latino com as duas fontes. FFmpeg produz referências PNG; o próprio paintScene desenha os mesmos planos no Chromium. Exige-se >97% das amostras fora da caixa de texto com erro RGB ≤8/255; bbox dos glifos brancos deve diferir no máximo 4 px. Não é uma afirmação de identidade pixel a pixel.

Na execução local: 100%, 99,9957% e 99,6347% das amostras atenderam ao limite RGB, respectivamente; as bordas de texto diferiram em no máximo 1 px. As amostras usam passo de 3 px. Textos têm rasterização/kerning diferentes entre Canvas e FreeType: bounding box compatível não comprova igualdade de todos os glifos. Os testes não cobrem todas as posições, multiline/clipping de texto, todos os caracteres, cores ICC/HDR, todos os codecs, rotação real/SAR de cada decodificador ou WebView2 em hardware Windows. Emojis e caracteres ausentes nas fontes podem usar fallback do sistema na prévia e divergir no FFmpeg. Transparência, conversão de cor, scaler e YUV/chroma também podem diferir.

Reprodução do editor é testada com WebM VP8 sintético real e canvas 1080 × 1920. O contrato IPC é simulado no Playwright; seleção nativa e reprodução WebView2 no Windows exigem validação manual. A exportação futura deverá ampliar casos e tolerâncias antes de afirmar fidelidade de renderização final.

Guias Shorts/Reels/TikTok são margens aproximadas definidas em scene.ts para ajudar a composição. As interfaces das redes variam com aparelho, app, legenda e controles. Confira a publicação final em cada destino; guias não são garantia universal nem são gravadas na composição.

## Exportação implementada na Missão 4

As seções anteriores preservam o histórico M2/M3. O motor agora existe em media-core::render, separado do modelo e da UI. Oito fixtures comuns testam geometria Rust/TS; quatro casos adicionais comparam MP4s reais do motor com paintScene sem alterar tolerâncias dos testes PNG anteriores. Texto/clipping/imagens são rasterizados no Rust; fallback complexo é recusado. Consulte [perfil, tolerâncias e limites atuais](EXPORT.md). Modelos e sessão M3 continuam usando Composition v1.

## Contrato atual — Missão 5 (substitui o layout histórico para novas edições)

Novas configurações são Composition v2. Cada texto tem layout `wrap|legacy`, peso
400/700, padding 0–80 px do canvas e leading 1–2. Font keys sans/serif/mono resolvem
seis TTF locais OFL. Tamanho permanece 16–200 px; limites de camadas/texto preservados.

Modo wrap: largura/altura da caixa quantizadas como antes; área interna desconta
2×padding. Avanços compartilhados de `font-metrics.json`, gerados por fontdue a
1024 px, determinam quebra greedy por espaços ou por caractere de palavra longa.
Enter preserva parágrafos. Baseline = y + padding + size + linha×size×leading.
Não há kerning/ligaduras no modo wrap; glifos têm posições explícitas iguais no
Canvas/Rust. Altura conservadora = (n−1)×size×leading + 1,25×size + 2×padding.
Overflow e caractere não suportado aparecem na prévia; Rust recusa exportar wrap
com overflow. Não existe diminuição silenciosa de fonte nem perda de texto.

V1 converte para v2 legacy/400/0/1,2 somente em memória. Legacy mantém kerning,
Enter e clipping históricos (com aviso). Ativar wrap reorganiza o texto
explicitamente e pode exigir ajustar caixa. Listar/carregar não migra banco.
Novas gravações preservam os novos campos; app antigo pode recusá-los.

Manipulação: coordenadas de ponteiro divididas pelo retângulo atual da prévia,
independentemente do zoom de interface; imagem preserva aspecto; arraste é
limitado ao canvas, com encaixe de centro tolerância 0,008 (Alt desativa).
As guias aproximadas de redes são auxiliares; não restringem posição nem são
exportadas. Alça inferior direita redimensiona; campos numéricos dão precisão.
Cada gesto confirma um único passo no histórico; ponteiro cancelado/Escape não
confirma. Cópias e remoções alteram camadas, nunca arquivos. Até 50 passos mantidos.

Testes PNG históricos fixam explicitamente legacy/peso400/padding0; oráculo e
limites RGB ≤8/bbox≤4 px preservados. Casos MP4 de produção acrescentam wrap com
acentos, três famílias e negrito, mantendo RGB≤16 e bbox≤4 px, sem afrouxamento.
Métricas e resultados efetivos em MISSION_5_REPORT.md. Scripts complexos/combining/
emoji continuam sem shaping e são diagnosticados. Compressão, antialiasing,
HDR/ICC e decodificador WebView2 mantêm limitações anteriores.

**Enquadrar camada na área segura** ajusta posição e, se necessário, caixa/escala
para a guia escolhida. Mantém a proporção de imagens; não altera o tamanho de
fonte, portanto texto pode exigir ajustar altura/tamanho após a operação e mantém
aviso de overflow. Guias não bloqueiam deliberadamente o arraste pelo canvas,
pois interfaces das redes variam. Imagem cujo aspecto exigiria menos que a largura
mínima é recusada com diagnóstico, sem ajuste inválido. Há testes nas três guias.

## Contrato atual — Missão 6

Composition v3 mantém v1/v2 legíveis. Novas gravações têm `layers` (order, locked,
hidden), `video.mode` contain/cover/custom e x/y/width nas duas faixas. Textos e
imagens mantêm todos os campos M5. Ordem histórica é reconstruída na leitura;
não há regravação de modelos ao listar/carregar nem migração SQL destrutiva.

- **Ajustar / mostrar inteiro:** fit=contain, zoom=1 e deslocamentos=0, área
  limitada ao canvas. A geometria mostra toda a fonte, preservando SAR/rotação
  já tratados pelo catálogo. Fundo ocupa o restante. Camadas sobrepostas ou
  bordas escolhidas pelo usuário ainda podem encobrir pixels, sem recorte geométrico.
- **Preencher / recortar:** fit=cover, zoom=1 e deslocamentos=0. A prévia informa
  o recorte efetivo. A proporção da mídia permanece uniforme.
- **Livre / personalizado:** conserva a base contain/cover anterior; essa base,
  zoom e posição podem ser editados nos avançados. Arrastar move a área de
  enquadramento; resize de vídeo escala largura e altura da área uniformemente.
  O conteúdo mantém a proporção da fonte e é recortado por essa área/canvas.
  Vídeos diferentes de um lote usam a mesma área com seus próprios aspectos.
- **Restaurar enquadramento:** restaura área/fit/zoom/alinhamento/deslocamento
  iniciais; não apaga fundo, textos, imagens, estilos de borda ou modelos.

Seleção direta e teclado incluem vídeo, faixas habilitadas, textos e imagens.
Caixas novas e ajustes numéricos de posição são limitados para permanecerem
alcançáveis. Modelos antigos fora do canvas mantêm seus dados e diagnósticos;
camadas continuam alcançáveis pela lista e pelos controles de centralização.
Imagens mantêm proporção; razão extrema que não cabe na largura mínima é
recusada com orientação, sem apagar arquivos.

IDs reservados @video/@top/@bottom não colidem com IDs de texto/imagem. Ordem
versionada contém todos os IDs uma vez; flags só referenciam IDs existentes.
Backend recusa ordem/versões/chaves inválidas. Mudanças estruturais da UI
reconciliam IDs antes de validar, sem descartar dados armazenados desconhecidos.
Vídeo/borda são um grupo. Background é uma superfície fixa. Vídeo pode ser
movido, redimensionado, ordenado, bloqueado e ocultado; não é duplicado porque
há uma fonte por composição. Faixas têm quantidade fixa; duplicação é de
textos/imagens, respeitando limites existentes.

Prévia e renderização seguem a mesma ordem, com camadas raster antes/depois
do vídeo. Ocultar vídeo preserva áudio e arquivo original. Guias e seleção não
são exportadas. Bloqueio é auxílio de edição; não altera pixels nem substitui
validação nativa. Equivalência é medida, não perfeita: mantenha as limitações
anteriores de cor/YUV, rasterização, shaping, codecs e WebView2.

## Contrato atual — Missão 7

Novas composições são v4. Leitura v1/v2/v3 e sua geometria/ordem permanecem;
a conversão ocorre em memória. Apenas video.frame amplia x/y para −4..4 e
width/height para 0,01..4. Arraste e resize uniforme não param nas bordas.
Limites numéricos protegem o motor; o canvas é sempre a região final recortada.
Ajustar/Preencher voltam a uma área interna válida. Alt desativa snap por gesto.
Fonte de vídeo continua única; rotação/timing/áudio extra não são implementados.

25 famílias fechadas, incluindo 22 novas, usam TTFs imutáveis compartilhados
por Canvas e Rust. O seletor identifica variantes derivadas com nome próprio e
sua família de origem; pesos únicos não oferecem negrito sintético. Métricas
compartilhadas e wrapping continuam; caractere ausente não é substituído sem
diagnóstico. [Proveniência e licenças](../public/fonts/README.md).

Área segura é preferência separada da composição, persistida localmente com
validação e fallback. Alt+Shift+S funciona com foco no visualizador. Não afeta
MP4/modelos. Imagem que não carrega mantém as outras camadas visíveis com aviso
de prévia incompleta. Substituir autoriza novamente o recurso pelo seletor,
preserva caixa/ID da camada e exige reaplicar/salvar para atualizar snapshots.
