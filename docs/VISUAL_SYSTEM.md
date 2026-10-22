# Direção visual — Studio 3.1 (continuação 8B)

Um espaço de edição escuro, discreto e reconhecível. Grafite nas superfícies,
lavanda nas decisões e cores semânticas nos resultados. O diferencial é editar
um lote com controle, sem transformar o aplicativo em um painel técnico.

## Sistema único

A implementação canônica continua em `src/styles.css`, com tokens de cor,
espaçamento e raios. Não há framework de estilos ou biblioteca de ícones nova.

| Elemento | Regra |
| --- | --- |
| Base | Fundo #0c0d12, painéis #14151e, elevação #1c1e2a; sem blur ou animação contínua |
| Marca | Lavanda #bda7ff sobre grafite; acento suave #2a2340; monograma vetorial próprio |
| Texto | Interface usa a fonte local RS Pack F01 já licenciada; família original Inter. Corpo 14 px, controles 12 px, contexto menor com contraste claro |
| Hierarquia | Título da página, grupo de tarefa, ação principal; evitar banners repetindo a mesma informação |
| Espaçamento | Grade de 4 px; intervalos usuais 8/12/16/24/32 px |
| Superfícies | Raio 7/12/18 px conforme token; bordas finas, sem sombras em todos os cartões |
| Ações | Primária preenchida; secundária contornada; navegação/apoio discreto; perigo com rótulo e confirmação preservada |
| Seleção | Fundo e borda lavanda, além de checkbox ou estado acessível; não depender só de cor |
| Estado | Texto explícito para erro, cancelamento e conclusão; progresso e contadores vêm do mesmo estado real |
| Ícones | SVGs locais de traço uniforme, decorativos `aria-hidden`; ações continuam com nome acessível |

A versão visual 3.1 não muda a versão técnica 0.1.0 de teste nem o identificador
do aplicativo. Não implica estabilidade de uma versão comercial.

## Organização por tarefa

```mermaid
flowchart LR
  Biblioteca[Importar e analisar] --> Studio[Compor e conferir]
  Modelos[Seu estilo salvo] --> Studio
  Studio --> Selecao[Aplicar à seleção]
  Selecao --> Exportar[Confirmar saída e nomes]
  Exportar --> Fila[Acompanhar estados reais]
  Sessao[Sessão no cabeçalho] --- Studio
```

No Estúdio, lote e camadas formam a coluna esquerda, com ações do elemento
selecionado abaixo do player; prévia fica no centro;
propriedades por contexto ficam à direita. Camadas são globais no vídeo, sem
linha do tempo fictícia. Modelos/exportação compartilham uma barra e aplicação
continua destacada com a quantidade selecionada. A sessão fica no cabeçalho;
restauração e erros ganham destaque quando precisam de decisão.

Na Biblioteca, duração/resolução/FPS resumido/tamanho ficam disponíveis na leitura
rápida. **Informações técnicas** expande pasta, proporção, FPS preciso, codec e
áudio pelo teclado ou mouse. Símbolos indicam formato, **não são miniaturas de
vídeos**. Só o vídeo de prévia solicitado é carregado.

Em Modelos, capas gráficas representam a biblioteca de estilos, **não previews
renderizados do conteúdo salvo**. O botão de prévia carrega a composição real no
editor. Não se geram imagens lendo todos os modelos ou vídeos.

A Fila usa abas de status com contadores globais e linhas de tarefas com estado,
mensagem e ação contextual. Cancelar tudo, reiniciar e limpar histórico mantêm
suas confirmações e contratos. Configurações agrupa privacidade, ferramentas,
continuidade e atalhos; não há controles de preferências ainda inexistentes.

## Revisão visual e funcional

- Comparar as cinco telas no mesmo viewport, mesmo lote sintético e mesmo texto.
  Evidências e justificativas: [relatório M8](MISSION_8_REPORT.md).
- Verificar foco, teclado, diálogos, erros, estados vazios e 390/1280/1640 px.
  Reduzir largura reorganiza os painéis; não remove controles úteis.
- Detalhes técnicos e ajuda podem recolher; erros de mídia/salvamento e
  confirmação de ações destrutivas permanecem visíveis e acessíveis.
- Não otimizar a estética com truncamento de dados críticos, resultados de
  exemplo no produto, novos players ou recarga de mídia por ajuste.
- Sem alterações de Composition v4, SQL, IPC, processamento ou geometria nesta
  missão. A equivalência Canvas/MP4 e as regressões anteriores continuam no CI.
- Inspeção no Chromium não comprova DPI, foco nativo, leitor de tela, WebView2 ou
  desempenho do computador do proprietário. O pacote Windows serve a essa revisão.

## Workspace adaptável e estabilidade — 8B

Vídeos/camadas e propriedades recolhem sem desmontar o player. Foco no canvas
prioriza a prévia, preserva aplicar/exportar e pode ser desfeito. Divisórias têm
ponteiro, teclado e campos equivalentes em Layout. Reset repõe a disposição,
nunca configurações da composição. Densidade altera só espaçamento da interface.
Preferências são validadas em chave própria, fora do SQLite e dos modelos.

Feedback reserva uma linha: nenhuma mensagem normal deve empurrar a prévia
durante um gesto. Resize de painel persiste no fim, não a cada pointermove.
Ações raras/precisão e orientações podem recolher; avisos de vídeo/recurso ausente
e falhas de armazenamento continuam visíveis. Menus fecham por Escape e clique
externo; foco e nomes acessíveis dos ícones são obrigatórios. Borda de campo usa
#62677e, texto secundário #afb4c6, superfícies de painel #171921 e cartões #1d202b.
Não depender de cor ou de hover para descobrir uma operação essencial.

A comparação 8B usa a versão 3.0 como antes, nas mesmas cinco áreas; há evidência
adicional de foco e largura estreita. Fontes continuam locais. Gradiente/imagem
de fundo de composição exigem contrato/raster/testes e ficam explicitamente
fora desta continuação, sem previews CSS que a exportação não reproduza.

## Revisão 8C — direção de arte e fidelidade honesta

Shell compacto, superfícies #0e1016/#171922, separadores #2d3040, acento moderado
#bd99ef com texto #1b102e e foco #d1b4fa. Espaçamentos predominantes 4/6/8/12/16/20;
raios 6/8, fonte/ícones já locais, sem blur ou animação contínua. Os tokens anteriores
continuam valendo quando não redefinidos; não há segundo framework.

Modelos na faixa de edição, exportação no cabeçalho, centro/canvas prioritário;
colunas persistentes e inspector rolável. Biblioteca orientada ao quadro original,
nome em duas linhas, duração e barra de seleção sticky. Cards de modelos sem thumb
real usam texto/fallback explícito; fila e configurações conservam estados e funções
reais. Não copiar mídia/identidade do material conceitual nem controles sem contrato.
[Comparação das cinco áreas e métricas](MISSION_8C_VISUAL_AUDIT.md).
