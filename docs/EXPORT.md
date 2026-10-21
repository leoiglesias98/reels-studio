# Exportação local — Missão 4

## Fluxo no Windows

1. Instale FFmpeg/FFprobe pelo [procedimento Windows](FFPROBE_WINDOWS.md). Ambos devem estar no PATH; FFmpeg precisa dos encoders `libx264` e `aac`. O aplicativo não baixa executáveis.
2. Importe e analise os vídeos. Na Biblioteca, marque cartões ou use Selecionar analisados. A seleção é a mesma do editor; não há teto de 50 vídeos.
3. No Estúdio, configure a composição ou carregue um modelo em Meus modelos e confira a prévia. Aplique ao lote se desejar manter snapshots diferentes por vídeo.
4. Use Exportar selecionados, Exportar vídeo atual ou Exportar no cartão. Escolha composição em edição (inclusive modelo carregado) ou composição já aplicada por vídeo. Se faltar composição aplicada, o envio é recusado, sem inventar um padrão.
5. Escolha a pasta pelo seletor nativo. Use padrão como `{nome}_reels_{indice}` (extensão .mp4 acrescentada). `{indice}` é a sequência da fila, compartilhada entre envios progressivos; pode reiniciar depois de limpar todo o histórico. Nomes reservados do Windows, caminhos e tokens desconhecidos são recusados.
6. Escolha renomear, pular ou confirmar substituição. A confirmação aparece por tarefa na Fila, com a revisão do arquivo existente. Mudança desse arquivo invalida a confirmação. Fontes registradas e seus hard links nunca são substituídos.
7. Acompanhe a Fila. Cancelar encerra FFmpeg e limpa apenas temporários próprios. MP4 final só aparece após verificação e publicação segura. Abrir pasta usa Explorer no Windows; não há abertura genérica de URLs/comandos.

A interface envia até 64 tarefas por chamada, sem limitar o total de vídeos. O backend aceita até 128 por chamada para limitar trabalho IPC e até 128 MiB de imagens por envio. Vídeos são referências; não são carregados como BLOBs. Alterar a seleção, remover da lista ou editar depois não cancela tarefas já enfileiradas; use Cancelar na Fila. Se uma chamada posterior falhar, as anteriores permanecem na fila, e a mensagem informa quantas entraram. Confira a fila antes de reenviar.

## Perfil equilibrado

| Parâmetro | Valor / consequência |
| --- | --- |
| Canvas | 1080 × 1920 por padrão; composição v1 aceita dimensões pares de 256 a 4096 |
| Vídeo | MP4, libx264, CRF 20, preset fast, yuv420p, CPU, 2 threads de codec e 1 de filtros |
| FPS | 30 constante; entradas VFR/24/60 FPS são normalizadas, duplicando/descartando quadros conforme necessário |
| Áudio | Primeiro stream de áudio, AAC 192 kbit/s, resample async com timestamps a partir de zero; sem áudio sintético se a fonte for muda |
| Duração | Duração de contêiner detectada pelo FFprobe; `apad` evita terminar antes da narração; nenhum corte configurável nesta missão |
| Metadados | Metadados opcionais/capítulos removidos; rotação normalizada e faststart; isso não concede direitos sobre conteúdo |
| Concorrência | Uma renderização por vez; configuração por hardware fica futura, sem dependência de GPU |

A conversão para 30 FPS e compressão com perdas não preserva todos os quadros/amostras originais. Preserve os originais. Verificação nativa exige H.264/yuv420p, dimensões esperadas, presença AAC coerente e duração com diferença máxima de 0,25 s. Não faz decodificação integral de cada exportação no produto: testes e evidência CI fazem essa verificação adicional. Não há promessa de reprodução de HDR/ICC, múltiplas faixas de áudio, legendas ou todos os metadados.

## Motor e fidelidade

`Composition v1` continua separada da interface. `scene.ts` e `render::geometry` seguem arredondamento Math.round, contain/cover, alinhamento, zoom, deslocamento e clipping. Oito fixtures JSON comuns exercitam ambos os motores, inclusive deslocamentos negativos/SAR/aspecto rotacionado. O processamento não recebe filtros, SQL, binário, paths de imagens ou argumentos livres do frontend.

Fundo/faixas e primeiro plano (borda/texto/imagens) são PNGs gerados no Rust. Vídeo real é escalado/cortado pelo FFmpeg entre essas camadas. Fontes Liberation embarcadas são as mesmas do Canvas. Textos são dados rasterizados com fontdue: nunca entram em filtros/shell. Ordem preservada: fundo → faixas → vídeo recortado → borda → textos recortados → imagens. Guias não são exportadas. Decodificador considera rotação; primeiro stream `V` exclui capas anexadas. A proporção de exibição inclui SAR.

Texto latino pré-composto, grego/cirílico básico e pontuação disponível nas fontes são suportados. Emojis, combining marks e scripts complexos sem shaping são recusados por tarefa, com mensagem, em vez de uma exportação enganosa. Use acentos pré-compostos e as fontes locais. A prévia pode ter fallback do sistema; por isso não garante que todo Unicode será exportável.

Testes anteriores de referência PNG permanecem com >97% das amostras fora do texto dentro de RGB ≤8/255. Os quatro novos testes (contain, cover, zoom/pan e texto multiline recortado) usam **o renderer Rust de produção**, geram MP4 real, extraem o primeiro quadro e comparam com `paintScene`: >97% das amostras (passo 3 px) dentro de RGB ≤16/255; bbox branca de texto diverge no máximo 4 px. Tolerância maior cobre compressão CRF20/YUV420 e conversão do WebM sintético, sem alterar testes anteriores. Não é igualdade pixel a pixel nem cobertura de todos os conteúdos/fontes/cores.

A prévia mantém uma única fonte de vídeo ativa. A fonte de decodificação invisível fica ancorada na viewport para evitar que Chromium descarte o quadro pausado ao rolar os novos controles; o Canvas continua sendo a apresentação visível. Trocar de vídeo libera a fonte anterior; não há cache do lote ou quadros fictícios.

## Fila, interrupção e publicação

```mermaid
stateDiagram-v2
  [*] --> Aguardando
  Aguardando --> Processando
  Processando --> Confirmacao: saída existe
  Confirmacao --> Aguardando: revisão confirmada
  Processando --> Publicando: MP4 validado
  Publicando --> Concluido: publicação segura
  Processando --> Falhou: erro individual
  Processando --> Cancelado: encerra processo
  Aguardando --> Cancelado
  Processando --> Interrompido: fechamento ou crash
  Aguardando --> Interrompido: reabertura
  Publicando --> Interrompido: crash antes de confirmar no banco
  Interrompido --> Aguardando: reiniciar do começo
```

`queue.sqlite3` v1 fica no appLocalDataDir, separado de `studio.sqlite3` v2 da Missão 3. WAL/FULL, transações por envio, imagens BLOB deduplicadas por SHA-256, snapshots validados de composição/fonte/destino e lock exclusivo por processo. Banco não contém vídeos. Segunda instância não recupera tarefas ativas de outra; presets/sessão continuam independentes.

Progresso por vídeo vem de `out_time_us` do FFmpeg dividido pela duração FFprobe. Vai até 99% durante verificação/publicação; 100% só em concluído. O agregado combina tarefas finalizadas (inclui falhas/canceladas/puladas, com rótulo explícito) e fração ativa. Sem ETA inventada. Cartões da fila paginam em 25; uma tarefa com erro não interrompe as seguintes quando o banco permanece saudável.

Temporário `.reels-studio-<token>` é criado na pasta autorizada, com marcador de propriedade e nomes de arquivos internos conhecidos. Limpeza nunca é recursiva; arquivos desconhecidos, links ou identidade alterada são preservados com erro. Publicação sem substituição usa hard link atômico no mesmo volume e falha se o nome passou a existir. **Use NTFS local** no Windows. FAT/exFAT/volumes sem hard links não são suportados para essa publicação; não há fallback que possa sobrescrever silenciosamente.

Substituição explícita compara SHA-256 completo, tamanho e data do arquivo confirmado e usa rename no mesmo volume. Custará leitura adicional de arquivos grandes. Existe janela residual entre validação e operações do sistema; não use pastas modificadas por processos hostis. Não há garantia contra crash de hardware ou adversário com controle do diretório/banco.

FFmpeg é encerrado por cancelamento/timeout e `kill_on_drop`. Windows usa Job Object com KILL_ON_JOB_CLOSE; Linux usa PDEATHSIG. Isso controla vida do processo, não é sandbox de decodificação. Preparação raster bloqueante é limitada, mas pode atrasar alguns segundos o cancelamento. Publicação é um trecho crítico curto e não aceita cancelamento no meio.

Fechamento normal aguarda a gravação da sessão da Missão 3, pede confirmação nativa se houver fila pendente, interrompe o worker e mantém tarefas para reinício. Se não conseguir encerrar em 15 s, mantém a janela aberta. Na reabertura, queued/running/publishing viram interrompidas; retomada exige ação e começa de zero. Se houve crash após publicar e antes de gravar concluído, pode já existir um MP4 válido: confira o destino; a política de colisão é aplicada novamente. Não há promessa de retomar de um quadro exato.

Não apague banco, WAL, lock ou temporários durante uma exportação. Limpar histórico exige confirmação e remove só registros finalizados/recursos não referenciados e temporários próprios: nunca MP4s finais, originais, modelos ou sessão. Banco/fonte/recurso incompatível ou inacessível falha sem reset automático dos dados.

## Verificações e evidências

Use `npm run qa` para harness/web/Rust/Playwright. O perfil e2e também compila o exemplo Rust `render_fixture` com lockfile e exige Rust/compilador C. `npm run test:e2e` direto exige esse exemplo previamente compilado. O exemplo é ferramenta de teste local com paths explícitos, não um comando IPC.

`cargo run --locked --manifest-path crates/media-core/Cargo.toml --example synthetic_export` gera apenas lavfi e gráficos do projeto em work/mission4-evidence, exporta 1080×1920 H.264/AAC e decodifica integralmente. O destino final não pode existir; preserve/renomeie sua evidência anterior antes de repetir. CI limpo publica somente synthetic.mp4 + metadata.json por 3 dias, em Linux e Windows, sem traces, fontes, bancos ou logs. Não forneça mídia pessoal a esses exemplos/testes.

Resultados, falhas e limites do ambiente: [relatório da Missão 4](MISSION_4_REPORT.md). Build/teste nativo no runner não equivale à validação manual de seletores, Explorer, encerramento forçado e WebView2 em um PC Windows.

## Evolução na Missão 5

Composition v2 usa as mesmas fontes/avanços/wrapping do Canvas, com fonte Mono e
Regular/Negrito. Wrap com overflow falha por tarefa antes de publicar, orientando
ajustar a caixa; v1/legacy mantém aparência anterior com aviso na prévia.
[Layout e tolerâncias atuais](EDITOR_MODEL.md#contrato-atual--missão-5-substitui-o-layout-histórico-para-novas-edições).

**Cancelar tudo** exige confirmação e cancela aguardando, confirmação e
interrompidas em todas as páginas. Por padrão mantém a exportação atual; marque
para solicitar seu encerramento. O estado real aparece após resposta/poll; a
parada pode aguardar preparação raster. Publicação já iniciada é preservada.
Chamadas repetidas não reabrem/corrompem tarefas. Envios novos posteriores não
fazem parte do cancelamento anterior. Crash antes do reconhecimento da parada
running ainda pode deixá-la interrompida (reinício explícito); pendentes canceladas
já ficam salvas assim na reabertura. Limpeza própria/NTFS e proteção dos originais
seguem iguais. Novo teste nativo cancela worker FFmpeg real e confere temporários.

## Evolução na Missão 6

Composition v3 mantém a geometria contain/cover do motor existente e distingue
modo de interface Ajustar/Preencher/Livre. Ordem e flags são validadas no core;
camadas são rasterizadas abaixo/acima do vídeo conforme layers.order. Faixas
podem ser posicionadas. Vídeo e borda são um grupo; vídeo oculto mantém áudio e
originais. Guias/bloqueio não mudam pixels. Não há novo perfil de codec, filtro
recebido do frontend, GPU obrigatória ou mudança de publicação segura/fila.
V1/v2 e jobs já salvos continuam válidos. Casos MP4 novos mantêm as tolerâncias;
[resultados e limitações](MISSION_6_REPORT.md) distinguem CI de teste GUI Windows.

## Missão 7 — organização dos nomes e da fila

Fluxo simples: numeração opcional 001/0001, separador, nome original ou título
base e prefixo, com três exemplos da seleção antes de enviar. A ordem é a do
lote, independente da sequência de cliques. Cada envio completo começa em 1,
continua pelos chunks de 64 e guarda nomes transacionalmente. start_index é
opcional/validado (1..1.000.000.000); IPC histórico sem esse campo continua válido.
{ordem} e {ordem4} significam padding mínimo 3/4; após 999/9999 os números crescem
sem truncar. {indice} mantém a sequência histórica da fila. Políticas rename,
skip, ask, confirmação por fingerprint e proteção de originais permanecem.

QueueStore consulta um filtro fechado (processing/waiting/completed/errors/
cancelled), retorna contadores do banco inteiro, filtered_total e páginas de
25 em ordem crescente de inclusão. Publishing é Em andamento; interrupted é
Erros; awaiting_confirmation é Aguardando; skipped é Cancelados/pulados. Os
estados originais e ações individuais permanecem explícitos. Nenhum erro ou
cancelamento é contado como sucesso. Composition v4 mantém o mesmo renderer,
clipping do canvas, limites de escala e validação de recursos antes de publicar.
