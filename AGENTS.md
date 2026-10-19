# Reels Studio — entrada do Codex

Aplicativo Windows local: Tauri 2, React/TypeScript/Vite, Rust e FFprobe. Preserve a stack, identidade e funcionalidades. Sem telemetria, nuvem, serviços pagos ou envio de código/mídia a terceiros.

## Antes de agir

1. Confira `git status`, branch e SHA. Leia [estado e retomada](docs/ROADMAP.md#retomada-de-tarefas); não presuma que um PR já entrou na main.
2. Leia [produto](docs/PROJECT.md), mapa atual em [arquitetura](docs/ARCHITECTURE.md) e fronteiras em [segurança](docs/SECURITY.md). Abra detalhes somente para a área alterada.
3. Defina escopo, critérios de aceitação e verificações proporcionais. Escolha apenas skills pertinentes pelo [índice](docs/SKILLS.md); não carregue todas por padrão.

## Trabalhar e verificar

- Use `rg` e leituras direcionadas. Preserve mudanças alheias; não faça merge, release ou alteração de outra missão sem autorização.
- Arquivos locais somente por comandos controlados; valide entradas/paths. Sem shell arbitrário. Nunca versione bancos, sidecars, credenciais, mídia privada ou logs sensíveis.
- Comandos: `npm ci`; `npm run dev`; `npm run qa` (local); `npm run qa -- --suite desktop` (Windows). [QA, pré-requisitos e diagnósticos](docs/ACCEPTANCE.md).
- Falha afeta suas dependências, não encerra tarefas independentes. Corrija regressões; nunca desabilite verificações para aprovar.
- Registre decisões em [DECISIONS](docs/DECISIONS.md), estado/retomada em [ROADMAP](docs/ROADMAP.md) e evidências no relatório da missão. Separe aprovado, reprovado, bloqueado e não executado.
- Relate arquivos, comandos, resultados e limites reais; build Windows e IPC simulado não comprovam E2E WebView2. Logs completos ficam em `work/`, fora do Git.
