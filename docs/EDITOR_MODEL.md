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
