---
name: video-processing
description: Acione ao mudar FFprobe/FFmpeg, metadados, proporções, geometria, formatos/recursos de mídia ou equivalência entre prévia e exportação.
---

# video-processing

## Quando usar

Acione ao mudar FFprobe/FFmpeg, metadados, proporções, geometria, formatos/recursos de mídia ou equivalência entre prévia e exportação. As regras comuns permanecem em [AGENTS.md](../../../AGENTS.md); abra apenas referências pertinentes.

## Procedimento

- Leia [contrato visual](../../../docs/EDITOR_MODEL.md) e [FFprobe Windows](../../../docs/FFPROBE_WINDOWS.md); identifique se o motor solicitado existe nesta branch.
- Preserve duration/resolução de exibição/SAR/rotação/FPS opcional/codec/tamanho/áudio. Dado desconhecido deve ser indisponível, não inventado.
- Mantenha escala uniforme e coordenadas canônicas de scene.ts. V1/v2 mantêm a ordem histórica; v3 usa layers.order para faixas, grupo vídeo/borda, textos e imagens. Fundo é fixo e guias não são exportadas. Preview e renderização devem seguir a mesma ordem.
- Use FFprobe local com argv fixo e protocolos/timeout/saída limitados, conforme probe.rs. Não receber binário/commandline do frontend ou buscar executável na pasta de mídia.
- Fixtures: lavfi/PNG/WebM sintéticos, dimensões e áudio intencionais, arquivos temporários isolados e descarte próprio. Nunca versionar vídeos ou amostras pessoais.
- Rode cargo test para parsing/processos e Playwright equivalence para Canvas/FFmpeg. Consulte métricas RGB/bbox e limitações antes de mudar tolerâncias; não afrouxe um teste só para aprovar.
- Fontes/fallback, Unicode/shaping, HDR/ICC/YUV, rotação/SAR e decodificadores podem divergir; teste novos casos quando a mudança atingir essas áreas.
- Renderização/fila dependem do escopo autorizado da missão; a Missão 4 usa [contrato de exportação](../../../docs/EXPORT.md). Não implemente download de redes ou redistribuição de FFmpeg sem autorização específica. Licença/origem do binário continuam decisões separadas.

## Evidência de conclusão

Metadados/transformações com casos sintéticos e erros relevantes, recursos originais preservados, limites de equivalência explícitos. Build e teste de quadro não provam exportação final em lote.
