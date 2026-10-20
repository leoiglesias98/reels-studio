# Foundation checks — CI sem segredos

Quatro jobs usam os mesmos perfis de QA locais; documentação canônica em [ACCEPTANCE](../../docs/ACCEPTANCE.md).

| Job | Verificações |
| --- | --- |
| frontend | npm ci, web (harness/lint/React/tsc+Vite), e2e Chromium/FFmpeg |
| media-core | Rustfmt core/host, testes Rust/FFprobe sintético e SQLite real Linux |
| desktop-check | Mesmos checks Rust no Windows + build release Tauri locked, sem instalador |
| security | npm audit, Gitleaks redigido no histórico completo do checkout, cargo-audit dos dois lockfiles |

Actions fixadas em commits: checkout v4 11d5960a326750d5838078e36cf38b85af677262; setup-node v4 49933ea5288caeca8642d1e84afbd3f7d6820020; cache v4 0057852bfaa89a56745cba8c7296529d2fc39830; rust-toolchain snapshot stable b725eda525362e7cf34af9a7243cac1e3f01a7ec. Atualizar por revisão deliberada de origem/diff e testar, não trocar por @main.

`contents: read`, sem segredos/deploy/release/upload de mídia. Gitleaks 8.30.1 é baixado da release oficial com checksum fixo antes da extração do binário; cargo-audit 0.22.2 é compilado com lockfile e sem features de inspeção de binários não utilizadas. A base RustSec é consultada atualizada, separada da versão do scanner; avisos conhecidos não são suprimidos. Repositório continua privado; uso de Actions depende das cotas da conta.

Caches Rust separados por job, SO, versão real do rustc e Cargo.lock. Restore prefix permite reaproveitar dependências; Cargo ainda verifica fingerprints/lockfiles. Nunca inclua credenciais, ~/.cargo inteiro, bancos ou dados privados. Cache não é evidência de aprovação; testes/build executam mesmo com hit. Para investigar suspeita, invalide o prefixo ou remova o cache via GitHub autorizado, sem apagar arquivos do usuário.

Grupo de concorrência por workflow/branch cancela execuções obsoletas ou a duplicata push/PR. Branches de outras missões têm grupos distintos. O status válido é o do SHA mais recente; execução cancelada não é aprovação.

Cada suite escreve tabela sanitizada em GITHUB_STEP_SUMMARY. Logs completos e relatórios/traces/screenshots ficam em work/qa e test-results no runner, sem artifact automático; podem desaparecer ao encerrar o job. Uma falha concluída preserva resultados anteriores e etapas não executadas no JSON local. Interrupção pode impedir o resumo final, não autoriza inventá-lo. Leia logs do job/etapa e primeiro erro útil; não copie dados sensíveis.

Preservados importação, testes reais FFprobe, artwork, compositor e três equivalências Canvas/FFmpeg, além de modelos/SQLite e restauração da Missão 3. Browser com IPC simulado não comprova E2E Tauri/WebView2. Confira execução/commit do PR e o [relatório desta otimização](../../docs/HARNESS_OPTIMIZATION_REPORT.md).

## Cobertura preservada das Missões 2 e 3

Missão 2: frontend também prepara FFmpeg e, naquela entrega, rodou oito cenários Playwright, incluindo compositor real e três equivalências de quadros Canvas/FFmpeg. Artwork é testado no mesmo media-core sem GTK. Os testes anteriores e o build Windows permanecem ativos. Capturas documentais só são regeneradas com REELS_CAPTURE; nada é publicado automaticamente.

Missão 3: cargo test também executa SQLite real com bancos temporários isolados, falhas/migrações e recursos sintéticos; SQLite bundled compila com o toolchain C do runner. Playwright cobre biblioteca de modelos e reabertura do contrato IPC simulado; não é E2E SQLite/WebView2 nativo. Build Windows e todas as regressões continuam habilitados.

## Integração do PR #6 com main e3dcad2 — 2026-10-19

Os comandos são descobertos por suite, sem lista fixa de arquivos: Vitest inclui Presets.test.tsx; cargo test do media-core inclui storage.rs e composition.rs; Playwright inclui presets.spec.ts e os adaptadores atualizados. SQLite bundled usa o compilador C do Ubuntu/MSVC do Windows. Os dois lockfiles novos invalidam as chaves exatas de cache; o prefixo só reaproveita dependências e Cargo revalida fingerprints. Nenhum teste foi removido ou excluído, e nenhum banco/sidecar entra no cache. A cobertura é de 32 React, 23 Rust Linux (21 esperados no Windows, dois casos Unix) e 10 Playwright, além dos 7 testes do harness. Resultados executados/CI por SHA no relatório da otimização e no PR.

## FFmpeg Windows e diagnósticos de falha

Chocolatey foi substituído pelo instalador portátil CI scripts/install-ci-ffmpeg.ps1: GyanD/codexffmpeg 9.0.2, URL/versionamento e SHA-256 fixos (metadata da release e download conferidos), TLS e retries limitados. Só ffmpeg.exe/ffprobe.exe são extraídos em RUNNER_TEMP; ambos precisam executar e corresponder à versão antes de adicionar GITHUB_PATH. Checksum, download ou versão inválidos reprovam o job. Não instala no aplicativo, não baixa script remoto, não altera permissões e não publica binários. Origem/licença: build Essentials do provedor Windows apontado por ffmpeg.org, para testes somente; revisar antes de futura redistribuição.

Falha do harness agora imprime diagnóstico sanitizado e tabela no log do job, sem depender de work/qa sobreviver ao runner. Cabeçalhos de erro/asserção são limitados; DOM, excerpts, attachments, mídia e traces não são enviados. Cada linha tem prefixo para impedir comandos de workflow vindos da saída. Nenhuma sanitização autoriza testes com dados pessoais.

## Missão 6

Foundation mantém os mesmos quatro jobs e descobre automaticamente novos testes
React/Rust/Playwright. `Windows private test package` inclui a branch
codex/missao-6-redesign-editor, preservando build locked, guard privado,
contents read, SHAs, licenças, PE, manifesto, ZIP/hashes e retenção. Nenhuma
verificação Windows foi retirada. Consulte o [relatório M6](../../docs/MISSION_6_REPORT.md)
para os SHAs/runs efetivamente validados; logs/traces/bancos privados não são
publicados. Cancelamento da duplicata push por concurrency não é aprovação.
