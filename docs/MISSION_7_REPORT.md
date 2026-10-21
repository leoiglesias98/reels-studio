# Missão 7 — Studio 2.0 e exportação organizada

## Escopo e base

Branch `codex/missao-7-studio-2`, criada a partir da main
`c0bc591edfa5ec623bb716936dae46a5312e3e62`. PR #10/Missão 6 confirmado
integrado pela API antes de iniciar. Missões 0–6, distribuição e harness
preservados. Não fazer merge nem iniciar Missão 8.

O objetivo é melhorar o acabamento sem perder seleção progressiva, aplicação
da composição ao lote, modelos próprios, sessão e fila locais. A imagem do
pedido orienta a hierarquia; não são implementados áudio externo, rotação,
edição temporal ou resultados demonstrativos só porque aparecem na referência.

## Implementação

- Studio com lote à esquerda, prévia central, propriedades à direita e camadas
  abaixo. Ação de aplicar aos selecionados preservada; navegar não altera o
  estilo do lote. Camadas representam a composição inteira, sem uma linha do
  tempo fictícia com durações editáveis.
- Sistema visual compartilhado nas cinco áreas, com grafite, lavanda, contraste,
  superfícies e destaque discreto. A marca visual Studio 2.0 não altera app ID,
  diretórios, versão de banco ou compatibilidade das instalações existentes.
- Área segura com preferência local validada, perfil Reels/Shorts/TikTok e
  atalho Alt+Shift+S quando o foco está no visualizador. Nunca entra no vídeo
  exportado, modelo ou histórico. Falha de armazenamento dessa preferência não
  impede edição nem altera a sessão SQLite.
- Vídeo Livre atravessa as bordas durante arraste/resize/precisão. Posições
  de −4 a +4 canvas e dimensões de 0,01 a 4 canvas são limites numéricos de
  segurança, não barreiras nas bordas visíveis. Escala uniforme e recorte
  canônico preservados; escalas intermediárias acima de 32768 px são recusadas.
  Ajustar/Preencher reenquadram dentro do canvas; restaurar é reversível.
- 22 famílias adicionais e as três Liberation anteriores, inteiramente locais.
  Catálogo com busca, categorias, amostra e paginação. Arquivos, hashes, origem
  imutável e licenças acompanham o pacote. Detalhes em
  [fontes](../public/fonts/README.md). Fontes são carregadas/analisadas conforme
  o uso, sem parsing nativo de todo o pack a cada primeira exportação.
- Fila segmentada por Em andamento, Aguardando, Concluídos, Erros e
  Cancelados/pulados. Interrompidos ficam em Erros e pedidos de confirmação em
  Aguardando, preservando seus estados individuais e ações. Contadores globais
  e paginação filtrada vêm do SQLite; não são inferidos da página de 25 itens.
  Cancelar tudo, reinício individual/interrompidos e limpeza confirmada
  continuam disponíveis. Resumo no Studio abre o grupo correspondente.
- Imagem indisponível identifica o recurso e permite substituição por novo
  seletor autorizado, mantendo camada/posição, demais recursos e histórico.
  A prévia avisa que está incompleta; exportação continua revalidando e
  recusando imagens ausentes. A alteração exige aplicar/salvar novamente e não
  modifica snapshots de tarefas/modelos existentes.
- Exportação oferece numeração 001/0001, separador, nome original ou título
  base, prefixo e exemplos antes de enviar. Ordem é a seleção na ordem do lote,
  não a ordem dos cliques nos checkboxes. Cada envio completo começa em 1 e
  continua pelos chunks de 64; nomes são persistidos na inclusão transacional.
  Padrão avançado histórico permanece. Colisões continuam usando renomear,
  pular ou pedir confirmação; nenhum original pode ser substituído.

## Contratos e segurança

Composition v4 é a versão de novas gravações; v1/v2/v3 são lidas e convertidas
em memória. A versão nova distingue fontes adicionais e coordenadas negativas
que aplicativos antigos não reconhecem. SQLite studio v2, Session v1 e queue
v1 permanecem, sem migração destrutiva. Testes de reabertura verificam documentos
antigos coexistindo com v4.

O comando `export_command` existente recebe filtro opcional e início da
numeração. O núcleo usa apenas grupos fechados; parâmetros não viram SQL ou
shell. Não há novos privilégios, CSP, plugins, caminhos arbitrários ou
dependências de produto. FFmpeg continua externo; novas fontes livres são
recursos embarcados com proveniência e avisos em LICENCAS.

```mermaid
flowchart LR
  Studio[Studio / seleção do lote] --> V4[Composition v4 validada]
  V4 --> Preview[Canvas / recursos locais]
  V4 --> Models[(studio SQLite v2)]
  Studio --> Names[Nomes e prévia / ordem do lote]
  Names --> Queue[(queue SQLite v1 / snapshots)]
  Queue --> Groups[Filtros e contadores globais]
  Queue --> Worker[Worker FFmpeg existente]
  Worker --> Output[MP4 / publicação segura]
  Guides[Área segura local] --> Preview
```

## Evidências visuais

Todas as mídias e nomes são sintéticos, gerados localmente com FFmpeg. Antes:
main c0bc591. Depois: código desta branch. Mesmo lote de três itens e mesma
composição de texto para comparação; capturas não são evidência de GUI Windows.
O teste de fila com estados usa adaptador IPC explicitamente sintético, não
renderizações concluídas pelo desktop. Nada disso instala modelos/dados demo.

| Área | Antes | Depois |
| --- | --- | --- |
| Estúdio | [captura](images/mission7-before-studio.png) | [captura](images/mission7-after-studio.png) |
| Biblioteca | [captura](images/mission7-before-library.png) | [captura](images/mission7-after-library.png) |
| Modelos | [captura](images/mission7-before-models.png) | [captura](images/mission7-after-models.png) |
| Fila vazia | [captura](images/mission7-before-queue.png) | [captura](images/mission7-after-queue.png) |

[Catálogo de fontes](images/mission7-fonts.png) e
[fila com estados sintéticos](images/mission7-queue-statuses.png).

## Arquivos e fronteiras alterados

| Área | Arquivos principais |
| --- | --- |
| Studio/visual | src/App.tsx, src/styles.css; editor/Editor, Controls, Layers, Preview, LayerOverlay existente preservado |
| Modelo/gestos | editor/model, elements, viewPreferences, useEditor; Composition v4 |
| Fontes | editor/FontPicker, fonts, font-pack.css, font-metrics.json; public/fonts/pack (37 TTFs + 22 licenças + manifesto); media-core/font_sources e typography |
| Fila/nomes | export/Queue, QueueSummary, useExport, client, ExportDialog, naming; media-core/queue e render/output; src-tauri/export |
| QA/distribuição | scripts/font-pack, prepare-font-pack.py, qa, harness.test, windows-package e seus testes; branch no workflow privado existente |
| Regressão | React de editor/exportação; mission7.rs; fixture v4; Playwright de fontes/MP4/Studio/fila e seletores históricos ajustados |
| Documentação | README; arquitetura, modelo, segurança, persistência, exportação, decisões, roadmap, skills, QA, guia Windows e este relatório |

Não foram alterados lockfiles, dependências de produto, Tauri identifier/CSP/
capabilities/permissões, esquema SQLite, worker FFmpeg, ferramentas externas ou
políticas de publicação/colisão. O pipeline de distribuição preserva PE/allowlist/
licenças/manifesto/hashes/ZIP e acrescenta avisos explícitos das novas fontes.

## Verificação

Rodada completa local `npm run qa`, exit 0: todas as 12 etapas aprovadas no
checkout desta missão (base c0bc591 + alterações desta branch).

| Verificação executada | Resultado real |
| --- | --- |
| Lint / TypeScript / Vite | Aprovados; JS 862,36 kB / gzip 213,42 kB na medição intermediária. Vite mantém aviso de chunk >500 kB, não ocultado |
| React | 77 testes, 13 arquivos, aprovados |
| Rust Linux | 47 testes: 22 unitários + 3 editor v3 + 15 exportação/fila + 4 mídia + 3 M7; rustfmt core/host aprovados |
| Playwright Chromium | 66 aprovados, nenhum pulado: fluxos M1–M7, 44 MP4 reais e três equivalências PNG históricas |
| Harness | 14 aprovados; contagem adicional explícita com test-isolation=none |
| Distribuição Linux | 5 aprovados / 2 exclusivos Windows não aplicáveis; licenças de fontes e pacote conferidas |
| Font pack | 22 famílias / 37 TTFs, hashes/licenças conferidos; reprodução dos 22 com fontTools 4.61.1 aprovada |
| Segurança | npm audit sem vulnerabilidades; Gitleaks sem achados no histórico examinado; cargo-audit exit 0 com 1 aviso no core / 6 no host, IDs conhecidos em SECURITY.md, sem supressões |
| Desktop local | Bloqueado, exit 1: host Linux; nenhum build/GUI Windows local declarado |
| Windows CI / pacote privado | Resultados por SHA, execução e artifact final registrados na [entrega do PR #11](https://github.com/leoiglesias98/reels-studio/pull/11); build/ZIP não equivalem a GUI validada |

As novas equivalências usam as 22 famílias em negrito/alias de peso único e
vídeo parcial/totalmente fora do canvas. RGB/bbox mantêm os limites anteriores
(>97% de amostras com diferença RGB ≤16/255 no MP4; bbox ≤4 px; PNG mantém RGB ≤8).
A suíte nativa verifica avanços de todas as 25 famílias em 400/700. Não se afirma
identidade pixel a pixel. Teste de gesto atual manteve zero novas requisições de
mídia; não é medição de performance no computador Windows do proprietário.

Logs completos e mídias temporárias ficam em work/test-results, fora do Git.
Capturas foram revistas visualmente. Windows GUI/WebView2 não foi executado aqui.
Implementação registrada em 0ad02e4 (135 arquivos, incluindo 37 TTFs e dez
capturas). Inspeção do commit confirmou ausência de mídias, bancos, credenciais,
logs ou artefatos de build. Avisos/licenças são textos upstream preservados
byte a byte, inclusive espaços/CRLF; .gitattributes impede conversão no checkout
Windows. A checagem de whitespace do código/documentação exclui somente esses
textos de terceiros imutáveis. A publicação foi autorizada e concluída; os
resultados remotos/commit final estão na entrega do PR #11.

### Falhas encontradas e tratadas

- Chromium esperado pelo Playwright não estava no cache padrão; foi usado o
  Chromium instalado via REELS_CHROMIUM_PATH. A primeira tentativa bloqueada
  não conta como teste de navegador aprovado.
- Consulta direta ao host api.github.com recebeu 403 pela política de rede.
  Metadados foram lidos pelo conector GitHub autorizado e TTFs/licenças pelo
  host oficial raw.githubusercontent.com permitido, com commit/hashes fixos.
- Conferência do commit detectou CRLF/espaços originais em licenças upstream.
  Bytes e hashes foram preservados; atributos Git impedem conversão automática
  no Windows, sem ocultar os textos no diff ou alterar os testes.
- Lint detectou regex com caracteres de controle; sanitização passou a usar
  pontos de código, sem desativar regra.
- Teste de métrica exata encontrou ruído de parsing JSON f64 de ~5e-14 numa
  métrica originalmente f32. A asserção compara os valores no tipo nativo f32;
  tolerâncias de RGB/bbox não mudaram e os mesmos avanços continuam compartilhados.
- Novos controles fizeram seletores históricos parciais se tornarem ambíguos.
  Usam agora nome exato ou status dentro do cartão da tarefa. Nenhuma asserção
  de funcionamento foi removida.
- Camadas abaixo da prévia exigem rolagem. O teste bloqueio mede coordenadas
  relativas ao canvas e o teste imagem traz o elemento à vista antes de arrastar.
  Foi corrigida também a causa real de resize ao rolar: o cálculo usa posição
  documental estável, sem depender da rolagem atual da janela.
- Revisão corrigiu centralização de vídeo maior que o canvas (posição negativa
  é válida) e página filtrada que ficava fora do intervalo após tarefas terminarem.
- npx offline buscava Prettier mais recente ausente no cache; foi utilizado o
  Prettier 3.6.2 já presente em work/, sem mudar dependências do aplicativo.

## Limitações e próximos passos

Não há áudio adicional, rotação, keyframes, cortes temporais, camadas de vídeo
duplicadas ou mudança de duração nesta missão. Há uma fonte de vídeo por item;
texto/imagem continuam duplicáveis e faixas editáveis. Conteúdo fora do canvas
é recortado no MP4; controles muito afastados podem exigir os campos de precisão
ou Restaurar enquadramento. Exportação sem numeração e com título único pode
produzir colisões, tratadas pela política escolhida.

Modelos e sessão novos em v4 exigem esta versão para serem abertos; documentos
antigos permanecem legíveis. Emoji, shaping complexo, HDR e diferenças de
rasterização mantêm os limites documentados. Guias são aproximadas. Uso real
de WebView2, codecs variados, DPI, teclado assistivo e performance no hardware
do proprietário exigem teste manual. Futuras melhorias dependem de outra missão.

## Histórico do bloqueio de publicação — resolvido

- Implementação local: 0ad02e4099e8bff4bd4af609520304135516ad9f.
- Integridade de checkout Windows/fontes:
  096e8abd7d20737b9c0e40a2d819693e793727d0. Depois desse commit,
  Gitleaks examinou 61 commits / ~3,79 MB sem achados. Simulação de checkout com
  core.autocrlf=true preservou todos os hashes TTF e 23 avisos/proveniência.
- Main/base permanece c0bc591; branch local codex/missao-7-studio-2. Nenhum
  merge ou trabalho de Missão 8. Código, testes, capturas e recursos estão
  commitados; o registro de bloqueio é um commit documental posterior.
- GitHub confirmou destino leoiglesias98/reels-studio privado e permissão de
  escrita. Não foi um erro de compilação, FFmpeg ou indisponibilidade de rede.
- Antes da autorização explícita posterior, duas tentativas de push foram
  rejeitadas pela revisão automática: a segunda
  manteve que falta autorização explícita do usuário para publicar este conjunto
  de código/fontes nesse repositório. O pedido de PR no anexo não foi aceito
  como autorização suficiente pela ferramenta. Nenhum push havia sido executado
  naquele encerramento; esse bloqueio foi resolvido pela autorização explícita.
- Naquele encerramento, Windows CI, artifact novo e PR estavam **não executados/não criados**.
  Não há substituição por CI de missão anterior nem alegação de GUI validada.
- Bundle Git dos três commits antes da publicação: work/reels-studio-missao7.bundle,
  ignorado no Git, com base c0bc591. Corpo de PR preparado em
  work/mission7-pr-body.md. Esses arquivos são preservação local, não publicação.

## Validação remota inicial do código publicado

Head c326fc258d514c3604c887548aad0e6ee3bdf69a:

- [Foundation checks 39684210611](https://github.com/leoiglesias98/reels-studio/actions/runs/39684210611):
  **4/4 jobs aprovados** — frontend, media-core, security e desktop-check.
  Web inclui font-pack, harness, lint/React/TypeScript/Vite e Playwright. Rust e
  build Tauri Windows aprovados; MP4 sintético 1080x1920 H.264/AAC, 2,000 s,
  exportado e decodificado completamente tanto no Linux quanto no Windows.
- Segurança: npm audit e Gitleaks aprovados; Cargo mantém os 1/6 avisos
  conhecidos documentados em SECURITY.md, sem supressões.
- [Pacote inicial 39684153818](https://github.com/leoiglesias98/reels-studio/actions/runs/39684153818):
  **7/7 testes de distribuição aprovados**, PE AMD64 GUI com DLLs somente do
  Windows; 516 arquivos no manifesto e 517 entradas no ZIP, incluindo manifesto.
  Todos os hashes das entradas foram verificados na reabertura. As 22 novas
  licenças e a proveniência de fontes acompanham o pacote.

Após corrigir o guia para apontar à Missão 7, uma nova publicação documental
aciona CI e pacote correspondentes. O **artifact final para baixar é o indicado
na entrega do PR #11**, não o pacote inicial descrito acima. Esse registro
preserva evidência do código validado; nenhum código funcional foi alterado
pela correção documental. O run duplicado de push foi cancelado pela política
existente de concorrência em favor do run pull_request; não é falha de teste.

## Publicação e retomada atuais

O proprietário autorizou explicitamente a publicação dos três commits acima
em leoiglesias98/reels-studio. O push normal foi concluído e o
[PR #11](https://github.com/leoiglesias98/reels-studio/pull/11) foi aberto para
main, sem merge. O destino permanece privado. Este registro e o guia recebem
uma correção documental posterior; código funcional e recursos de fontes não
são alterados por ela. A orientação antiga para baixar M6 foi substituída pela
branch/entrega M7 para evitar confusão entre artifacts com o mesmo nome.

A descrição do PR é a fonte canônica para **commit final, resultados do CI,
URL da execução Windows, artifact, expiração e hashes do pacote desta entrega**.
Consulte os links de Foundation checks (frontend, media-core, security e
desktop-check) e Windows private test package correspondentes ao SHA indicado.
Não usar resultados de outra missão como evidência deste build.

Artifact esperado: **reels-studio-windows-x64-test**, contendo
ReelsStudio-Windows-x64-test.zip e SHA256SUMS.txt, acesso restrito às pessoas
autorizadas no repositório e retenção de sete dias. Sem release pública,
credenciais, bancos, vídeos pessoais, fontes de desenvolvimento ou FFmpeg
redistribuído. PE AMD64 GUI, dependências, allowlist/licenças/manifesto e
reabertura/hashes de cada entrada do ZIP são verificados pelo workflow.

Próxima ação do proprietário: baixar o artifact verde indicado no PR, conferir
commit/hash, extrair os dois níveis de ZIP e seguir o
[guia Windows](WINDOWS_TEST_GUIDE.md#studio-20--roteiro-da-missão-7). Testar um
lote pequeno e comparar nome/recorte/texto/áudio no MP4; registrar comportamento
real de WebView2 e desempenho do computador. Não apagar bancos ou originais,
não fazer merge e não iniciar Missão 8. Antes de retomar manutenção, conferir
git status/log e o head real do PR, pois os SHAs históricos acima não incluem
os próprios registros documentais posteriores.
