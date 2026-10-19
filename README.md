# Reels Studio

Estúdio desktop Windows, gratuito e privado. A Missão 3 acrescenta modelos reutilizáveis e sessão persistente ao editor visual local: configure enquadramento, fundos, faixas, textos e imagens autorizadas, aplique ao lote e navegue pelas prévias. Salve suas próprias composições no SQLite local e reutilize-as em novos lotes. Renderização final permanece para as próximas missões.

## Início rápido no Windows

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
4. Consulte duração, resolução de exibição (rotação considerada), proporção numérica, orientação, FPS, codec, tamanho e presença de áudio. FPS desconhecido é indicado como indisponível.
5. Busque por nome e filtre por status. A paginação de 24 cartões não limita a quantidade importada. A prévia carrega apenas o vídeo escolhido em trechos locais; seu suporte depende do WebView2/codec.
6. **Remover da lista** remove somente o registro da sessão. Os arquivos do computador ficam intactos. A última sessão pode ser restaurada ao reabrir; os vídeos exigem nova análise.

Se FFprobe estiver ausente, a importação continua disponível; o diagnóstico explica como corrigir. Depois de instalar/reiniciar, use **Verificar novamente** e **Analisar todos**. Erros de arquivo não interrompem os demais. A análise tem timeout de 30 s por arquivo. Use somente discos locais: caminhos UNC, links simbólicos e arquivos especiais são recusados.

## Desenvolvimento e testes

Comece por [AGENTS.md](AGENTS.md) para trabalho assistido, [estado/retomada](docs/ROADMAP.md) e [QA reproduzível](docs/ACCEPTANCE.md). A main `e3dcad2` já integra a Missão 3 pelo [PR #5](https://github.com/leoiglesias98/reels-studio/pull/5): modelos, SQLite e restauração estão disponíveis. Os perfis de QA incluem seus testes de persistência e reabertura.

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
npm run test:e2e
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

Sem telemetria, uploads, fontes remotas ou APIs pagas. O aplicativo não expõe shell, leitura genérica de arquivos ou servidor público. Internet é necessária para obter dependências, não para importar, analisar ou editar. A execução do CI em repositório privado depende das cotas da conta; nenhum segredo, deploy, release ou upload de mídia é configurado.

Consulte [arquitetura](docs/ARCHITECTURE.md), [segurança](docs/SECURITY.md), [skills](docs/SKILLS.md), [relatório da Missão 1](docs/MISSION_1_REPORT.md) e [ícones originais](src-tauri/icons/README.md). Os dois lockfiles Rust fixam a aplicação (`src-tauri/Cargo.lock`) e o núcleo testável isoladamente (`crates/media-core/Cargo.lock`). Use Rust estável; a versão mínima histórica declarada no manifesto não foi validada com todas as dependências atuais.

## Missão 2 — Editor visual

Depois de importar/analisar na Biblioteca, abra **Estúdio**. O editor mantém ajustes comuns enquanto você navega pelos vídeos:

1. Selecione os vídeos analisados no painel do lote. Pendentes/erros continuam acessíveis na Biblioteca.
2. Em **Vídeo**, escolha ajustar/preencher, zoom, alinhamento e deslocamento. Em **Visual**, personalize fundo, borda e faixas. **Textos** oferece título e camadas adicionais com fonte, cor, tamanho e posição. Use Enter para quebrar linhas.
3. Em **Imagens**, autorize PNG/JPEG próprios pelo seletor nativo (até 8 MiB, 4096 px por lado e 4 megapixels). PNG animado, SVG, links e orientação EXIF não normalizada são recusados. Fonte original nunca é alterada.
4. **Em edição** mostra os ajustes em andamento; **Aplicar a N selecionados** guarda a composição na sessão para aqueles vídeos. **Aplicado** permite conferir o snapshot de cada vídeo. Vídeos fora da seleção não recebem os ajustes.
5. **Desfazer/Refazer** cobre as últimas 50 alterações de composição e aplicação. **Restaurar ajustes** restaura o draft; use Aplicar se quiser substituir composições já aplicadas. O histórico de desfazer é volátil; a Missão 3 permite restaurar a composição e a sessão.

A prévia usa vídeo real e proporção correta do canvas. Guias aproximadas de Shorts/Reels/TikTok podem ser ocultadas e não integram o resultado. Compatibilidade de mídia, antialiasing, fontes/fallback e cores podem diferir da futura exportação; veja os [limites e testes de equivalência](docs/EDITOR_MODEL.md). Não há renderização final ou postagem. Modelos persistentes estão disponíveis conforme a seção da Missão 3.

![Editor da Missão 2 com mídia sintética](docs/images/mission2-editor.png)

*Evidência do compositor real no Chromium, com vídeos e logo sintéticos e contrato IPC simulado. Não é captura de dados privados nem prova de E2E desktop Windows.*

Os testes Playwright agora requerem FFmpeg local para gerar mídias e referências de quadros; `npm run test:e2e` mantém os testes anteriores. Para regenerar a captura não sensível: `REELS_CAPTURE=1 npm run test:e2e -- --grep "editor real"` (sintaxe de variável conforme seu shell). Fontes livres locais e licença ficam em public/fonts/. Relatório: [docs/MISSION_2_REPORT.md](docs/MISSION_2_REPORT.md).


## Modelos reutilizáveis e última sessão — Missão 3

Em **Estúdio → Meus modelos → Salvar modelo**, nomeie a configuração exibida. Abra a biblioteca para buscar, renomear, duplicar ou excluir com confirmação. **Pré-visualizar no editor** carrega o rascunho; confira os vídeos antes de aplicar ao lote. **Atualizar modelo existente** pede confirmação; **Salvar como novo modelo** preserva o anterior.

A sessão é salva automaticamente após 700 ms sem alterações e pode ser confirmada com **Salvar sessão agora**. Ao reabrir, escolha restaurar ou continuar sem restaurar. Reanalise os vídeos restaurados na Biblioteca. Logos PNG/JPEG utilizados são copiados ao banco privado; vídeos permanecem nos locais originais. Sem internet, modelos obrigatórios ou sincronização.

Leia [armazenamento, esquema e recuperação](docs/PERSISTENCE.md) e [relatório da Missão 3](docs/MISSION_3_REPORT.md). O fechamento normal aguarda gravação pendente; encerramentos forçados podem perder alterações ainda não confirmadas. Banco e backups contêm dados pessoais: não os versione ou compartilhe.

![Biblioteca de modelos com composição sintética](docs/images/mission3-models.png)

*Evidência do compositor real com dados sintéticos e adaptador IPC de teste. Não é uma captura do host Windows.*
