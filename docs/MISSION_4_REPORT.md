# Missão 4 — renderização e exportação em massa

## Base, escopo e estado

Branch `codex/missao-4-exportacao` criada da main sincronizada `d30b614d0c4e488a371df483e346c3ad2ea1ebc6` em 2026-10-19. Missões 0–3 e harness já integrados. Sem merge automático e sem Missão 5. [Contrato completo e instruções](EXPORT.md).

Implementação: exportação individual/selecionados, composição em edição/modelo carregado ou snapshots aplicados, destino nativo, nomes/colisões, MP4 H.264/AAC real, progresso por FFmpeg, fila durável de um worker, cancelamento e recuperação do começo. Modelos, SQLite v2, imagens incorporadas, restauração e testes M3 preservados; fila usa banco separado.

## Baseline antes de editar

`npm run qa`, com Node 24.19, Rust 1.99.1, FFmpeg/FFprobe locais e `CI=true REELS_CHROMIUM_PATH=/usr/bin/chromium`, aprovado na main d30b614: 32 testes React, 23 Rust/Linux, 10 Playwright e 10 testes do harness. Lint, build TypeScript/Vite e ambos rustfmt aprovados. Tempos: React 9,18 s; build 3,99 s; Rust 0,57 s; Playwright 23,44 s. Logs preservados em work/mission4-baseline (ignorados).

Chromium empacotado do Playwright teve download HTTP403/Domain forbidden; usado Chromium já instalado, sem contornar a política. Host Linux não tem GTK/WebKit para Tauri; Windows será validado no CI. Avisos GTK/glib existentes são mantidos em SECURITY.md, sem supressão.

## Implementação e arquivos

| Área | Arquivos / comportamento |
| --- | --- |
| Núcleo de mídia | crates/media-core/src/render/{mod,layers,output,process}.rs: geometria, camadas, FFmpeg, validação, contenção e publicação |
| Persistência da fila | crates/media-core/src/queue.rs e queue/runner.rs: SQLite v1, transações, lock, recursos BLOB, worker e recuperação |
| Host | src-tauri/src/export.rs, lib.rs, persistence.rs; allow-export em build/permissions/capability; sem plugins genéricos |
| Interface | src/export, Dialog, App, Library, estilos; seleção/editor compartilhados, opções reais e painel de fila |
| Sessão/prévia | guardClose salva M3 antes de parar worker; fonte de decodificação ativa ancorada na viewport para preservar repaint do vídeo pausado |
| Verificação | testes export/geometry/React/Playwright, exemplos render_fixture/synthetic_export; harness e CI preservados/ampliados |
| Dependências | fontdue/sha2/same-file e contenção específica do SO; dois Cargo.lock atualizados, sem pacote npm novo |
| Memória | README, ARCHITECTURE, SECURITY, DECISIONS, ROADMAP, SKILLS, EDITOR_MODEL, ACCEPTANCE, FFPROBE_WINDOWS e EXPORT |

## Testes e resultados durante implementação

- Dois primeiros testes nativos reais: MP4 1080×1920 H.264/AAC, 30 FPS, duração e decodificação integral, Unicode, mais lote misto fonte ausente + retrato mudo. Aprovados.
- Ampliação: cancelamento ativo preserva original e não publica parcial; renomear/pular/confirmar; confirmação obsoleta; proteção hard link; validação de nomes/limpeza restrita; SQLite lock/rollback/versão futura/recuperação; recursos incorporados após exclusão do logo original.
- Fixture inicial tinha deslocamento fora do limite do editor: teste reprovou corretamente, fixture corrigida para entrada válida. Validações não foram relaxadas.
- Primeira suite completa encontrou regressão de repaint da prévia após carregar modelo M3: ao acrescentar controles, o vídeo invisível ficava fora da viewport; Chromium retornava pixels transparentes mesmo com readyState=4. Corrigido ancorando apenas a fonte de decodificação na viewport; Canvas permanece visível. Comparação exata e teste M3 originais passaram sem relaxamento. Tentativa intermediária de cache de quadro não resolveu e foi retirada, preservada apenas em work/ para diagnóstico.
- Fixture de rotação: FFmpeg 7 ignorou a antiga tag rotate=90 na cópia MP4. FFprobe confirmou ausência de matriz; substituída pelo input display_rotation=90, verificada como matriz real. Teste agora exige 90°, proporção invertida, saída sem rotação e duração/narração preservadas. Não houve relaxamento para arquivo sem rotação.
- Sincronização do temporário usa handle de leitura/escrita para suportar FlushFileBuffers no Windows. Nomes contam unidades UTF-16 e recusam variantes DOS reservadas. Erro real do FFmpeg ao abrir saída é exercitado com diretório inesperado isolado, preservando seu conteúdo.
- Equivalência MP4 real inicial: 98,9692% / 97,5078% / 98,5386% amostras dentro de RGB16 (contain-landscape/cover-portrait/zoom-pan); bbox de texto máximo 1 px. Todos acima dos limites documentados. Oráculo PNG anterior mantido.
- Gerador sintético executado localmente: 1080×1920 H.264/AAC, 2,000 s, decodificação integral aprovada; MP4/JSON somente em work/. Sem vídeo no Git.

## Resultado final e CI

QA local completo aprovado após correções: `CI=true REELS_CHROMIUM_PATH=/usr/bin/chromium npm run qa` com Cargo/Rust locais no PATH. **46 React, 34 Rust/Linux (19 unitários + 11 exportação + 4 importação), 15 Playwright e 10 harness**, lint, TypeScript/Vite, ambos rustfmt e build locked do renderer de equivalência aprovados. Tempos: React 10,66 s; build 3,99 s; Rust 12,40 s; Playwright 31,20 s. Logs completos ignorados em work/mission4-baseline/qa-ready.log e work/qa/local.

Quarto caso MP4 (texto multiline com alinhamento à direita e clipping): 98,3313% amostras dentro de RGB16; bbox máximo 1 px. Os quatro casos e os três PNG históricos passaram sem alterar os limites de aprovação.

`npm run qa -- --suite security`: aprovado com avisos explícitos. npm audit 0 vulnerabilidades; Gitleaks histórico sem achados; cargo-audit 0 vulnerabilidades classificadas como tal, 1 aviso no core / 6 no host. Novo RUSTSEC-2026-0192 (ttf-parser 0.25.1 sem manutenção) e cinco avisos anteriores listados em SECURITY.md, sem supressão. Licenças diretas conferidas nos manifests; análise completa transitiva antes de distribuir.

`cargo check --locked --manifest-path src-tauri/Cargo.toml`: **bloqueado neste Linux**, exit101 por glib-2.0.pc/GTK/WebKit ausentes. Não declarar host compilado a partir do rustfmt ou testes core. Primeiro CI do [PR #7](https://github.com/leoiglesias98/reels-studio/pull/7), [run 39297052818](https://github.com/leoiglesias98/reels-studio/actions/runs/39297052818): frontend, media-core e security aprovados. Windows compilou/executou core, com 18 unitários e 10/11 testes de exportação aprovados. Uma asserção exigia o diagnóstico genérico de saída inválida; Windows classifica diretório como Permission denied/EACCES, Linux como Is a directory/EISDIR. Teste corrigido para exigir uma das duas categorias sanitizadas, mantendo preservação de fonte/arquivos inesperados e proibição de paths brutos. Build Tauri foi bloqueado por essa etapa, não declarado aprovado; a nova execução está registrada abaixo. Seletores/Explorer/WebView2 manual não executados neste ambiente.

### CI da revisão 60f3f3a

[Workflow 39297820037](https://github.com/leoiglesias98/reels-studio/actions/runs/39297820037) concluído com sucesso nos quatro jobs; SHA 60f3f3ad9e5de5e25181c6dc4c011ea3a02c4fb6. [PR #7](https://github.com/leoiglesias98/reels-studio/pull/7), sem merge:

| Job / etapa | Resultado verificado |
| --- | --- |
| frontend | Aprovado: harness, lint, React, tsc/Vite, renderer real e 15 Playwright |
| media-core | Aprovado: rustfmt, testes Rust/Linux e exportação sintética com decodificação integral |
| security | Aprovado com os avisos de manutenção/unsoundness já expostos acima; sem supressão |
| desktop-check — Rust | Aprovado: testes nativos reais no Windows, incluindo cancelamento, colisões, imagens, recuperação, rotação/SAR e falha FFmpeg classificada por SO |
| desktop-check — release | Aprovado: Tauri build --no-bundle -- --locked no Windows |
| desktop-check — evidência | Aprovado: gerador sintético, FFprobe, decodificação integral e publicação dos dois arquivos autorizados |

Artefatos: [MP4/JSON Linux](https://github.com/leoiglesias98/reels-studio/actions/runs/39297820037/artifacts/12208591643) e [MP4/JSON Windows](https://github.com/leoiglesias98/reels-studio/actions/runs/39297820037/artifacts/12211745426). Ambos 1080×1920, H.264/AAC, 30 FPS, 2,000 s, decodificação integral aprovada. Expiram após 3 dias; o gerador fixo reproduz a evidência sem mídia pessoal. Build/testes CI não substituem a validação manual Windows descrita nas limitações.

Este registro posterior modifica apenas documentação. Consulte os checks do HEAD do PR para a execução mais recente; runs duplicados de push podem ser cancelados pela concorrência existente, sem cancelar os checks finais do PR. Não há merge, release ou Missão 5.


Nenhum vídeo, banco, sidecar, executável, build, log ou trace entra no commit. Screenshots versionados são sintéticos; artefatos CI são limitados aos dois arquivos do gerador fixo. Branch/PR sem merge automático.

## Limitações e riscos

- NTFS/local com hard links; exFAT/FAT/UNC e volumes remotos não suportados. Espaço/permissão/mudança de arquivo podem falhar por tarefa; originais são preservados.
- Perfil CRF20/fast/30 FPS é fixo; CPU, um worker. Normalização temporal e H.264/AAC são conversões com perdas. Não há UI de concorrência/GPU/corte/legendas/múltiplas faixas.
- Unicode sem shaping/fallback suportado é recusado com erro, não renderizado silenciosamente. HDR/ICC/cor/rasterização/decodificadores e casos não cobertos não têm equivalência universal.
- Validação runtime usa FFprobe; integridade de decodificação completa é adicional nos testes/CI. Contenção de processo não é sandbox de decoder.
- Crash após publicação antes de confirmar SQLite pode deixar MP4 válido com tarefa interrompida; conferir destino/reiniciar com política de colisão. Não retoma do quadro exato. Dados ainda não confirmados e falhas de hardware não têm garantia absoluta.
- Batches grandes: envio progressivo de 130 itens testado na UI; testes nativos usam lotes sintéticos pequenos. Stress prolongado com centenas de exportações e hardware Windows modesto não executado.
- TOCTOU residual contra modificações hostis de diretório/arquivo; mantenha ferramentas, banco e destino sob controle do usuário. Não importe bancos adulterados.
- Seletores nativos, Explorer, instalação e uso WebView2, encerramento forçado/hardware/antivírus precisam validação manual em PC Windows. CI de build + testes sintéticos não substitui essa etapa.
- Auditorias/licenças transitivas completas antes de distribuir; FFmpeg não é redistribuído. MSRV 1.89 declarado, não testado separadamente.

## Retomada

Consultar git status, branch e este relatório antes de continuar. Implementação bb5a1b2 publicada em codex/missao-4-exportacao; PR #7 aberto. QA local e scanner do diff staged aprovados, sem segredos. Correção 60f3f3a validada no CI, inclusive build Windows e evidência MP4. Restam revisão humana do PR e validação manual em PC Windows; conferir checks do HEAD após este registro documental. Não fazer merge nem iniciar Missão 5.

## Evidência de interface

![Fila com dados sintéticos](images/mission4-queue.png)

Captura do Chromium com adaptador IPC simulado, estados rotulados como teste; não comprova execução Tauri/WebView2. MP4 real é verificado separadamente pelo renderer nativo e evidência CI. Nenhuma mídia privada foi utilizada.
