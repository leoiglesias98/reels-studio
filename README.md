# Reels Studio

Fundação de um estúdio desktop Windows, privado e gratuito para edição em lote. Missão 0: navegação entre Estúdio, Biblioteca, Fila e Configurações. Importação, edição, persistência e exportação ainda não estão implementadas.

## Início rápido no Windows

Instale Node.js 24 LTS, Rust estável (toolchain MSVC), Visual Studio Build Tools com «Desktop development with C++», Windows SDK e Microsoft Edge WebView2 Runtime. Consulte os requisitos oficiais do Tauri 2: https://v2.tauri.app/start/prerequisites/ .

```powershell
npm ci
npm run tauri dev
# Verificações e compilação do executável sem instalador:
./scripts/windows.ps1 check
./scripts/windows.ps1 build
```

Os scripts não alteram a política de execução do PowerShell. Alternativa direta: `npm run lint`, `npm test`, `npm run build` e, dentro de `src-tauri`, `cargo check`.

## Interface web para desenvolvimento

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Vite escuta somente em `127.0.0.1:1420`. A versão web serve para revisar a interface; não comprova integração desktop. Os testes Playwright usam Chromium e não automatizam WebView2/Windows.

```mermaid
flowchart LR
  User[Usuário] --> UI[React + TypeScript]
  UI --> Views[Estúdio / Biblioteca / Fila / Configurações]
  Tauri[Tauri 2: janela local] --> UI
  Future[Próximas missões] -. não implementado .-> IPC[IPC validado]
  IPC -.-> Media[FFprobe / FFmpeg locais]
  IPC -.-> DB[(SQLite local)]
```

O aplicativo não contém telemetria, serviços pagos, fontes remotas, acesso ao shell ou integração de rede. O desenvolvimento e a obtenção de dependências exigem internet. Instalador, assinatura e distribuição não estão configurados.

Veja [arquitetura](docs/ARCHITECTURE.md), [segurança](docs/SECURITY.md), [skills](docs/SKILLS.md) e [relatório da missão](docs/MISSION_0_REPORT.md). A execução de GitHub Actions depende das cotas/configuração da conta: o aplicativo não depende desse serviço; o workflow não usa segredos nem publica artefatos ou releases.

## Recursos desktop e dependências Rust

Os [ícones originais](src-tauri/icons/README.md) são versionados, incluindo o ICO exigido pelo build Windows. `src-tauri/Cargo.lock` fixa as dependências do aplicativo; use Rust estável e `npm run tauri build -- --no-bundle -- --locked`. Os scripts Windows e o CI também exigem esse lockfile. O mínimo histórico declarado no Cargo.toml não foi validado com as dependências transitivas atuais; utilize a toolchain estável.
