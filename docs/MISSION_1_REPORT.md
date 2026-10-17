# Missão 1 — Importação e análise local

17/10/2026. Branch exclusiva `codex/missao-1-importacao`, criada após fetch e atualização fast-forward da main (`6e4af66`), que já contém a Missão 0. Não há merge automático nem implementação da Missão 2.

## Funcionalidades reais

- Seleção nativa de múltiplos vídeos ou pasta recursiva. Cancelar o seletor não cria registros.
- Descoberta incremental (até 128 entradas de diretório por chamada), sem limite artificial de 50 vídeos. Sem leitura dos conteúdos de todos os vídeos. Testes usam 152 entradas no catálogo e 65 na interface.
- Catálogo em memória com IDs de sessão, caminho interno autorizado, nome, pasta, tamanho e snapshot para detectar alterações. Deduplicação por caminho canônico; no Windows, chave case-insensitive. Não deduplica cópias/hard links por conteúdo.
- FFprobe real local, com parsing de duração, resolução de exibição, proporção/SAR, orientação, FPS opcional, codec, tamanho do arquivo, presença de áudio e rotação. Capa incorporada não é escolhida como stream principal.
- Análise automática após importar, habilitada por padrão; comando Analisar todos repete o lote inteiro. Progresso conta conclusões reais, inclusive erros. A análise é sequencial, assíncrona e não bloqueia o thread da interface.
- Biblioteca com busca, filtros por status, contadores, paginação de 24 cartões e falhas por arquivo. Rejeições na descoberta têm contagem integral e últimas 100 mensagens; não são inventados percentuais de descoberta para pastas sem total conhecido.
- Remoção somente do registro da lista. Nenhuma operação de exclusão/escrita sobre mídia original. Navegação entre áreas mantém o lote enquanto o aplicativo estiver aberto.
- Prévia sob demanda de um vídeo registrado, via protocolo local com Range, sem escopo filesystem global e sem converter vídeos para base64. Compatibilidade depende do contêiner/codec do WebView2; indisponibilidade mostra mensagem.
- Diagnóstico real de FFprobe ausente/inexecutável e verificação repetível. A importação funciona sem FFprobe; a análise pode ser feita após instalar a ferramenta.

## Implementação e arquivos

| Área | Arquivos principais |
| --- | --- |
| Núcleo Rust | crates/media-core/Cargo.toml, Cargo.lock, src/lib.rs, src/probe.rs, tests/media.rs |
| Host e segurança Tauri | src-tauri/src/lib.rs, build.rs, Cargo.toml/Cargo.lock, permissions/library.toml, capabilities/main.json, tauri.conf.json |
| Biblioteca React | src/library/types.ts, client.ts, useLibrary.ts, Library.tsx, Library.test.tsx; integração em src/App.tsx e styles.css |
| Testes preservados/adaptados | src/App.test.tsx (mesmos três cenários, rótulos atualizados); smoke.spec.ts; novo library.spec.ts; playwright.config.ts |
| Dependências | package.json/package-lock.json: @tauri-apps/api; Rust: serde, serde_json, tokio, walkdir, rfd |
| CI e comandos | .github/workflows/ci.yml e README.md; scripts/windows.ps1 |
| Documentação | README, ARCHITECTURE, SECURITY, DECISIONS, ROADMAP, SKILLS, FFPROBE_WINDOWS e este relatório |

Os arquivos TypeScript/CSS da fundação e o Rust foram formatados para manutenção; não houve troca de stack, identidade visual, ícones ou recursos futuros. O core separado permite testes sem GTK/WebView. Dois lockfiles fixam o core independente e o host Tauri.

## Segurança e privacidade

Cinco comandos explicitamente autorizados, sem shell ou filesystem genéricos. Caminhos entram apenas por seletor nativo; IPC recebe IDs. Canonicalização, recusa de links/caminhos relativos/UNC, allowlist de extensão e validação de cabeçalho precedem o uso. Os arquivos são revalidados para alterações. FFprobe recebe argumentos separados, stdin nulo e protocolos file/pipe; timeout 30 s, stdout limitado a 1 MiB e stderr a 16 KiB. Diagnóstico/análise serializados. Nenhum stderr bruto é apresentado como log de usuário.

Prévia limitada a 1 MiB por leitura, duas leituras simultâneas, MIME explícito, no-store e nosniff, sem acesso a caminhos fornecidos na URL. A CSP libera somente o protocolo local de mídia. Sem telemetria, uploads, conta ou serviço pago. Mídias de teste são sintéticas e temporárias, geradas por FFmpeg, sem arquivos pessoais no repositório.

## Testes e comandos executados localmente

- `git fetch origin main`, `git switch main`, `git merge --ff-only origin/main`, `git switch -c codex/missao-1-importacao`: concluídos; checkout inicial limpo.
- `npm install @tauri-apps/api@^2 --cache work/npm-cache`: concluído, lockfile atualizado.
- `cargo generate-lockfile` dos dois manifestos: concluído. Host resolveu 478 dependências; core independente 25.
- `npm run lint`: aprovado, sem avisos.
- `npm test`: **9 testes aprovados** (3 preservados da fundação + 6 da biblioteca). Cobre importação automática, pasta, mais de 50 arquivos/paginação, duplicatas, falha individual, progresso aguardando promessa real, preservação ao navegar, remoção, ausência de FFprobe/repetição, cancelamento e falha do seletor.
- `npm run build`: TypeScript/Vite aprovado (36 módulos, JS cerca de 238 kB antes de gzip).
- `REELS_CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`: **3 testes Playwright aprovados**. Smoke original sem requisições externas, contrato IPC simulado da biblioteca e layout móvel sem overflow. Isso não é automação do seletor/Tauri/Windows.
- `cargo test --locked --manifest-path crates/media-core/Cargo.toml`: **9 testes Rust aprovados no Linux**, zero ignorados (5 unitários e 4 integração). Validação JSON/SAR/FPS/rotação, limites de saída, busca de FFprobe, timeout/kill, 152 registros, duplicatas, remoção preservando originais, mudanças/ausência de arquivo, symlinks, Range limitado e duas mídias sintéticas analisadas por FFprobe real; um corrompido não interrompe os demais.
- `cargo check --locked --manifest-path src-tauri/Cargo.toml`: executado, **bloqueado com exit 101 por GLib de desenvolvimento ausente** (`glib-2.0.pc`, glib-sys). GTK/WebKit também não estão disponíveis para compilar/abrir o host Linux. Isso não é declarado aprovado.
- Rustfmt não estava instalado inicialmente; instalado em work/ e formatação Rust concluída. Prettier executado temporariamente via npm exec, sem dependência adicional do produto.
- Primeira rodada dos novos testes React teve duas falhas por consultas de texto ambíguas entre heading e nome acessível do botão. Rótulo acessível passou para aria-label e os nove testes foram aprovados na repetição.

## CI e verificação Windows

Workflow preserva frontend completo e build Windows com `--locked`. Adiciona testes do core com FFmpeg/FFprobe reais no Ubuntu e Windows (apt/Chocolatey preparam somente o runner). Os dois testes específicos Unix — symlinks e encerramento de processo sleep — são condicionais por plataforma; no Windows são esperados 7 testes do core, sem alegar cobertura desses dois casos Unix.

O resultado da execução remota será registrado na descrição do PR com link e SHA do commit verificado. Build Windows, seletor nativo, reprodução WebView2 e E2E desktop não foram executados nesta máquina Debian. Não inferir aprovação desses cenários a partir dos testes web.

## Limitações e próximos passos

- Sem persistência: lista/metadados perdidos ao fechar. IDs são de sessão. Preparação de modelo separa registro, metadados e estado; não inclui presets/fila/renderização.
- Não gera miniaturas; cards têm representação visual neutra e prévia apenas sob demanda. Prévia suporta mais comumente MP4/WebM, dependendo dos codecs. Sem Range, somente arquivos até 1 MiB; intervalos inválidos recebem 416.
- Detecção de mudanças é por caminho, tamanho e mtime, não hash. Existe corrida residual entre validação e abertura pelo FFprobe; não é sandbox de decodificação. Unidades mapeadas de rede e pastas modificadas por processos hostis não são cenário suportado. FFprobe deve vir de origem confiável e estar atualizado.
- Não há cancelamento imediato do subprocesso via UI; cada arquivo termina ou expira em 30 s. Em lotes muito grandes, metadados crescem linearmente em memória e atualizações de lista têm custo proporcional ao catálogo. Não foi feito benchmark com centenas de milhares de arquivos.
- Revisão manual de acessibilidade com leitor de tela, seletor Windows, prévia/WebView2, Gitleaks e auditoria completa de licenças permanecem pendentes. Nenhum instalador, assinatura ou distribuição de FFmpeg foi adicionado.
- Próximo passo autorizado nesta entrega: publicar branch/PR e corrigir eventuais regressões no CI. Missão 2 só deve começar por solicitação posterior.

Revisão final local antes da publicação: nova execução de lint, 9 testes React, build web, 3 Playwright e 9 testes Rust aprovados. `npm audit --audit-level=moderate` reportou zero vulnerabilidades conhecidas; não é auditoria Rust/licenças. `git diff --check`, parsing dos manifestos JSON/TOML e revisão de 66 arquivos versionáveis passaram, sem alertas por padrões de credenciais ou arquivos privados/bancos/mídias. Gitleaks não está instalado; não foi declarado executado. Capturas desktop/móvel foram revisadas visualmente com dados de demonstração e IPC simulado, em work/ ignorado pelo Git.

Refino da prévia: abertura move foco e rola até a região do vídeo; fechamento devolve o foco ao botão de origem. O teste existente da biblioteca também valida esse ciclo. As permissões geradas automaticamente pelo AppManifest ficam ignoradas no Git; somente a permissão explícita library.toml é mantida como fonte.

Primeiro CI remoto (run 39074975309, commit 7365b4e): frontend completo e core Ubuntu aprovados; os 7 testes do core Windows também passaram. O build Tauri Windows encontrou E0277/E0597 na assinatura de probe_status: comando async com State precisa retornar Result. Corrigido para Result<Diagnostic, String>, clonando o Arc da sessão antes do await. O payload JSON de sucesso permanece compatível com o cliente. Nenhum check foi desabilitado. Resultado da repetição final será anexado ao PR.
