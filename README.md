# Reels Studio

Estúdio desktop Windows, gratuito e privado. Importe e analise vídeos, componha
com texto/imagens, salve modelos no SQLite local e exporte MP4s reais com FFmpeg.
A fila persistente mantém cancelamento e recuperação. O Studio 3.1 (continuação 8B) organiza lote,
canvas, propriedades e camadas, com painéis recolhíveis/redimensionáveis, foco
e preferências locais de layout/densidade. Mantém sessão no cabeçalho e detalhes técnicos
recolhíveis; vídeo Livre pode ultrapassar as bordas. São 25
famílias de fontes offline, área segura opcional, filtros globais da fila e
nomes numerados com prévia. Modelos e sessão anteriores continuam compatíveis.
[Redesign, comparações e limites da Missão 8](docs/MISSION_8_REPORT.md).


## Testar no Windows sem ferramentas de desenvolvimento

Baixe o artifact privado **reels-studio-windows-x64-test** do workflow **Windows private test package**. O ZIP inclui executável x64, abridor, instruções, manifesto e licenças; expira em sete dias. Não há release pública. Siga o [passo a passo de download, dependências e primeiro lote](docs/WINDOWS_TEST_GUIDE.md). WebView2 Runtime e FFmpeg/FFprobe são obtidos separadamente de fontes verificadas. Node/Rust/MSVC não são necessários no computador de teste. [Build e limites de validação](docs/WINDOWS_TEST_BUILD_REPORT.md).

## Desenvolvimento no Windows

Instale Node.js 24 LTS, Rust estável MSVC, Visual Studio Build Tools com «Desktop development with C++», Windows SDK e Microsoft Edge WebView2 Runtime ([requisitos Tauri 2](https://v2.tauri.app/start/prerequisites/)).

Instale uma distribuição confiável do FFmpeg que inclua `ffprobe.exe`, seguindo [as instruções e cuidados locais](docs/FFPROBE_WINDOWS.md). Adicione sua pasta `bin` ao PATH do usuário e reinicie o terminal/aplicativo.

```powershell
where.exe ffprobe
ffprobe -version
npm ci
npm run tauri dev
# Verificações e build sem instalador:
./scripts/windows.ps1 check
./scripts/windows.ps1 build
```

Os scripts não alteram a política de execução do PowerShell. O comando `check` também executa testes com mídia sintética: FFmpeg e FFprobe precisam estar no PATH. Não existem downloads ou instalações automáticas dentro do aplicativo.

## Biblioteca local

1. Abra **Biblioteca** e escolha **Importar vídeos** (seleção múltipla) ou **Importar pasta** (inclui subpastas).
2. Os arquivos aparecem progressivamente. Duplicatas da mesma localização são contadas; nenhum original é copiado, alterado ou apagado.
3. **Analisar ao importar** está ativo por padrão. **Analisar todos** executa novamente o lote inteiro; progresso conta arquivos concluídos, incluindo falhas.
4. Miniaturas mostram o primeiro quadro original, extraído localmente por FFmpeg sob demanda e mantido apenas em cache de sessão; falhas mostram fallback e Tentar novamente. Duração, resolução de exibição (rotação considerada), FPS resumido e tamanho ficam no cartão. Abra **Informações técnicas** para pasta, proporção numérica, FPS preciso, codec e presença de áudio. FPS desconhecido é indicado como indisponível.
5. Busque por nome e filtre por status. A paginação de 24 cartões não limita a quantidade importada. A prévia carrega apenas o vídeo escolhido em trechos locais; seu suporte depende do WebView2/codec.
6. **Remover da lista** remove somente o registro da sessão. Os arquivos do computador ficam intactos. A última sessão pode ser restaurada ao reabrir; os vídeos exigem nova análise.

Se FFprobe estiver ausente, a importação continua disponível; o diagnóstico explica como corrigir. Depois de instalar/reiniciar, use **Verificar novamente** e **Analisar todos**. Erros de arquivo não interrompem os demais. A análise tem timeout de 30 s por arquivo. Use somente discos locais: caminhos UNC, links simbólicos e arquivos especiais são recusados.

## Compor com o editor

1. No Estúdio, escolha o vídeo do lote e selecione um elemento na prévia ou em
   **Camadas**. Arraste, use a alça ou as setas; Shift move 10 pixels.
2. **Vídeo → Enquadramento:** Ajustar mostra a imagem inteira; Preencher admite
   recortes; Livre preserva a base de escala e permite ajustes manuais. Restaurar
   enquadramento mantém textos/imagens. A prévia informa recortes efetivos.
3. Os controles seguem o elemento selecionado. Avançados ficam recolhidos;
   fontes, cores, alinhamento e tamanho continuam disponíveis. Camadas podem
   ser ordenadas, bloqueadas ou ocultadas; originais não são apagados.
4. **Em edição** altera o estilo comum, sem sobrescrever um modelo salvo.
   Trocar vídeo muda a mídia da prévia. **Aplicar a … selecionados** confirma
   snapshots para a seleção; escolha a fonte correta no diálogo de exportação.
5. Em **Modelos**, salve seu próprio estilo e reutilize no próximo lote. Atualizar
   um modelo exige confirmação. v1/v2/v3 continuam abrindo; novas gravações v4
   exigem M7 ou versão compatível. Preserve seus bancos ao trocar de versão.

## Desenvolvimento e testes

Comece por [AGENTS.md](AGENTS.md) para trabalho assistido, [estado/retomada](docs/ROADMAP.md) e [QA reproduzível](docs/ACCEPTANCE.md). Main verificada: `4fe1a5c`, Missões 0–7 e distribuição integradas. Missão 8 fica em branch/PR próprio, sem merge automático. Os perfis de QA incluem os testes de persistência, reabertura e fila.

```sh
npm run qa                       # harness + web + Rust + browser
npm run qa -- --suite desktop    # build Windows
npm run qa -- --suite security   # scanners instalados; sem instalação automática
```

Resultados e logs ficam em work/qa, ignorados pelo Git. Ferramenta ausente/falha não vira aprovação parcial. [Relatório de otimização e matriz do toolkit](docs/HARNESS_OPTIMIZATION_REPORT.md).


```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npx playwright install chromium
npm run qa -- --suite e2e
# Requer Rust, FFmpeg e FFprobe:
cargo test --locked --manifest-path crates/media-core/Cargo.toml
# Build desktop com dependências Rust fixadas:
npm run tauri build -- --no-bundle -- --locked
```

Vite escuta somente `127.0.0.1:1420`. No navegador, as operações nativas ficam indisponíveis e isso é informado. Playwright testa o shell web e o contrato IPC simulado, não o seletor/host desktop. Opcionalmente, `REELS_CHROMIUM_PATH` seleciona um Chromium já instalado para testes locais.

```mermaid
flowchart LR
  UI[React: Biblioteca e Editor] -->|comandos permitidos| HOST[Tauri]
  HOST --> PICK[Seletor nativo]
  PICK --> SCAN[Descoberta progressiva]
  SCAN --> CATALOG[Catálogo autorizado em memória]
  HOST -->|ID registrado| PROBE[FFprobe local: JSON limitado]
  PROBE --> UI
  CATALOG -->|Range até 1 MiB| PREVIEW[Prévia de um vídeo]
```

Sem telemetria, uploads no aplicativo, fontes remotas ou APIs pagas. O aplicativo não expõe shell, leitura genérica de arquivos ou servidor público. Internet é necessária para obter dependências, não para importar, analisar ou editar. A execução do CI em repositório privado depende das cotas da conta; não há segredo, deploy ou release. MP4/JSON gerados por filtros sintéticos são evidência de CI (3 dias). O pacote de teste autorizado nesta entrega tem retenção de 7 dias; nunca inclui mídias do usuário, traces ou bancos.

Consulte [arquitetura](docs/ARCHITECTURE.md), [segurança](docs/SECURITY.md), [skills](docs/SKILLS.md), [relatório da Missão 1](docs/MISSION_1_REPORT.md) e [ícones originais](src-tauri/icons/README.md). Os dois lockfiles Rust fixam a aplicação (`src-tauri/Cargo.lock`) e o núcleo testável isoladamente (`crates/media-core/Cargo.lock`). Use Rust estável; a versão mínima histórica declarada no manifesto não foi validada com todas as dependências atuais.

## Missão 2 — Editor visual

Depois de importar/analisar na Biblioteca, abra **Estúdio**. O editor mantém ajustes comuns enquanto você navega pelos vídeos:

1. Selecione os vídeos analisados no painel do lote. Pendentes/erros continuam acessíveis na Biblioteca.
2. Em **Vídeo**, escolha ajustar/preencher, zoom, alinhamento e deslocamento. Em **Visual**, personalize fundo, borda e faixas. **Textos** oferece título e camadas adicionais com fonte, cor, tamanho e posição. Use Enter para quebrar linhas.
3. Em **Imagens**, autorize PNG/JPEG próprios pelo seletor nativo (até 8 MiB, 4096 px por lado e 4 megapixels). PNG animado, SVG, links e orientação EXIF não normalizada são recusados. Fonte original nunca é alterada.
4. **Em edição** mostra os ajustes em andamento; **Aplicar a N selecionados** guarda a composição na sessão para aqueles vídeos. **Aplicado** permite conferir o snapshot de cada vídeo. Vídeos fora da seleção não recebem os ajustes.
5. **Desfazer/Refazer** cobre as últimas 50 alterações de composição e aplicação. **Restaurar ajustes** restaura o draft; use Aplicar se quiser substituir composições já aplicadas. O histórico de desfazer é volátil; a Missão 3 permite restaurar a composição e a sessão.

A prévia usa vídeo real e proporção correta do canvas. Guias aproximadas de Shorts/Reels/TikTok podem ser ocultadas e não integram o resultado. Compatibilidade de mídia, antialiasing, fontes/fallback e cores podem diferir da exportação; veja os [limites e testes de equivalência](docs/EDITOR_MODEL.md). A Missão 4 adiciona renderização local; não há postagem. Modelos persistentes estão disponíveis conforme a seção da Missão 3.

![Editor da Missão 2 com mídia sintética](docs/images/mission2-editor.png)

*Evidência do compositor real no Chromium, com vídeos e logo sintéticos e contrato IPC simulado. Não é captura de dados privados nem prova de E2E desktop Windows.*

Os testes Playwright requerem FFmpeg/FFprobe e Rust para gerar mídias e renderizar MP4s reais; `npm run qa -- --suite e2e` compila o renderer de teste e mantém os testes anteriores. Para regenerar a captura não sensível: `REELS_CAPTURE=1 npm run test:e2e -- --grep "editor real"` (sintaxe de variável conforme seu shell). Fontes livres locais e licença ficam em public/fonts/. Relatório: [docs/MISSION_2_REPORT.md](docs/MISSION_2_REPORT.md).


## Modelos reutilizáveis e última sessão — Missão 3

Em **Estúdio → Meus modelos → Salvar modelo**, nomeie a configuração exibida. Abra a biblioteca para buscar, renomear, duplicar ou excluir com confirmação. **Pré-visualizar no editor** carrega o rascunho; confira os vídeos antes de aplicar ao lote. **Atualizar modelo existente** pede confirmação; **Salvar como novo modelo** preserva o anterior.

A sessão é salva automaticamente após 700 ms sem alterações e pode ser confirmada com **Salvar sessão agora**. Ao reabrir, escolha restaurar ou continuar sem restaurar. Reanalise os vídeos restaurados na Biblioteca. Logos PNG/JPEG utilizados são copiados ao banco privado; vídeos permanecem nos locais originais. Sem internet, modelos obrigatórios ou sincronização.

Leia [armazenamento, esquema e recuperação](docs/PERSISTENCE.md) e [relatório da Missão 3](docs/MISSION_3_REPORT.md). O fechamento normal aguarda gravação pendente; encerramentos forçados podem perder alterações ainda não confirmadas. Banco e backups contêm dados pessoais: não os versione ou compartilhe.

![Biblioteca de modelos com composição sintética](docs/images/mission3-models.png)

*Evidência do compositor real com dados sintéticos e adaptador IPC de teste. Não é uma captura do host Windows.*

## Exportação MP4 — Missão 4

Biblioteca → selecionar vídeos analisados → composição atual/modelo carregado ou snapshots aplicados → escolher pasta/padrão/política → Iniciar exportação → Fila. Use Exportar no cartão para um vídeo. MP4 H.264 CRF20/preset fast, 30 FPS, AAC quando houver áudio, um worker CPU. Progresso real, cancelamento e erros individuais; saída publicada só após validação.

Escolha NTFS local (publicação exige hard links). A fila é persistida separadamente dos modelos/sessão. Após fechar ou interromper, reinicie tarefas do começo; confira resultados que já existam no destino. Substituição pede confirmação por arquivo; Limpar histórico não apaga MP4s. Recursos Unicode complexos/HDR e diferenças de rasterização têm limites explícitos.

Leia [uso, perfil e segurança da exportação](docs/EXPORT.md) e [relatório da Missão 4](docs/MISSION_4_REPORT.md). Não há distribuição de FFmpeg, GPU obrigatória, nuvem ou postagem automática.

## Auditoria visual 8C — mesmo PR #12

Estúdio com Modelos compacto e exportação no cabeçalho, miniaturas locais reais na
Biblioteca/lote e revisão das cinco áreas. Veja [auditoria, matriz de controles,
capturas e limites](docs/MISSION_8C_VISUAL_AUDIT.md). Nenhuma mudança de banco ou
Composition; pacote Windows privado continua sem Node/Rust no PC do usuário.
