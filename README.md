# Reels Studio

Estúdio desktop Windows, gratuito e privado. A Missão 1 permite importar múltiplos vídeos e pastas recursivamente, analisar automaticamente com FFprobe local e organizar os resultados na Biblioteca. A edição, os presets, a persistência e a renderização continuam reservados às próximas missões.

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
6. **Remover da lista** remove somente o registro da sessão. Os arquivos do computador ficam intactos. A lista não é persistida ao fechar o app.

Se FFprobe estiver ausente, a importação continua disponível; o diagnóstico explica como corrigir. Depois de instalar/reiniciar, use **Verificar novamente** e **Analisar todos**. Erros de arquivo não interrompem os demais. A análise tem timeout de 30 s por arquivo. Use somente discos locais: caminhos UNC, links simbólicos e arquivos especiais são recusados.

## Desenvolvimento e testes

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
  UI[React: Biblioteca] -->|comandos permitidos| HOST[Tauri]
  HOST --> PICK[Seletor nativo]
  PICK --> SCAN[Descoberta progressiva]
  SCAN --> CATALOG[Catálogo autorizado em memória]
  HOST -->|ID registrado| PROBE[FFprobe local: JSON limitado]
  PROBE --> UI
  CATALOG -->|Range até 1 MiB| PREVIEW[Prévia de um vídeo]
```

Sem telemetria, uploads, fontes remotas ou APIs pagas. O aplicativo não expõe shell, leitura genérica de arquivos ou servidor público. Internet é necessária para obter dependências, não para importar/analisar. A execução do CI em repositório privado depende das cotas da conta; nenhum segredo, deploy, release ou upload de mídia é configurado.

Consulte [arquitetura](docs/ARCHITECTURE.md), [segurança](docs/SECURITY.md), [skills](docs/SKILLS.md), [relatório da Missão 1](docs/MISSION_1_REPORT.md) e [ícones originais](src-tauri/icons/README.md). Os dois lockfiles Rust fixam a aplicação (`src-tauri/Cargo.lock`) e o núcleo testável isoladamente (`crates/media-core/Cargo.lock`). Use Rust estável; a versão mínima histórica declarada no manifesto não foi validada com todas as dependências atuais.
