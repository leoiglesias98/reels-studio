# Missão 2 — Editor visual de lote

17/10/2026. Branch `codex/missao-2-editor-visual`, criada após fetch e fast-forward da main integrada (`90809d5`). AGENTS.md, docs e seis skills locais lidos. Biblioteca/importação/análise e testes anteriores preservados. Sem merge ou início da Missão 3.

## Implementação real

Editor no Estúdio, com ajustes à esquerda, Canvas central e seleção do lote. Canvas padrão 1080×1920, 9:16; proporção correta independente da janela. O usuário navega por vídeos analisados sem perder o draft, controla ajuste/preenchimento, zoom, alinhamento/deslocamento/área do vídeo, fundo, borda retangular, faixas superior/inferior, até 8 textos e 8 imagens. Textos têm fontes livres locais, tamanho/cor/alinhamento/posição/caixa; quebra explícita e clipping sem compressão silenciosa. Imagens mantêm sua proporção e têm largura/posição/opacidade configuráveis.

Em edição é uma prévia do draft; Aplicado mostra o snapshot daquele vídeo. Aplicar afeta somente IDs analisados selecionados, sem escrever/renderizar arquivos. Pendentes/erros não recebem composição. Restaurar altera o draft; desfazer/refazer cobre até 50 alterações de configurações/aplicações. Não há limite artificial de quantidade de vídeos, presets persistentes, fila de renderização ou postagem. Estado se perde ao fechar.

Prévia usa frames reais do vídeo local, com player/seek; controle não muda a fonte nem dispara recarga. Fontes/imagens carregadas são reaproveitadas durante navegação. Desenho em reprodução limitado a 30 fps; pausado redesenha apenas em mudanças/seek. Arquivo ausente/codec não suportado/fonte ou logo indisponível recebe aviso de composição incompleta. Não há mídia demonstrativa inserida no produto. Guias Shorts/Reels/TikTok são aproximações, separadas da composição, sem garantia de interface de cada plataforma.

## Arquivos e arquitetura

- src/editor/model.ts: contrato v1, validação/serialização e tipos de assets.
- scene.ts/paint.ts: geometria em pixels e compositor Canvas independente de React/processo.
- history.ts/useEditor.ts: draft, snapshots por vídeo, histórico, seleção e catálogo de assets.
- Editor.tsx/Controls.tsx/Preview.tsx/client.ts: interface, reprodução, fontes/imagens e IPC.
- src/App.tsx/src/styles.css: integração com Estúdio e sistema visual responsivo; Biblioteca preservada.
- crates/media-core/src/artwork.rs e Cargo.toml/Cargo.lock: validação/registro/leitura de PNG/JPEG. image com somente codecs PNG/JPEG; testes sem dependências gráficas.
- src-tauri/src/lib.rs, build.rs, permissions/library.toml, tauri.conf.json e Cargo.lock: novo seletor import_artwork, protocolo autorizado artwork, fila/concorrência e CSP.
- public/fonts/: Liberation Sans/Serif regulares e licença original, sem modificações nos TTF.
- Testes model.test.ts/Editor.test.tsx, editor.spec.ts/editor-fixtures.ts/equivalence.spec.ts; CI frontend instala FFmpeg para referências sintéticas. Checks Windows mantidos.
- README, ARCHITECTURE, SECURITY, DECISIONS, ROADMAP, SKILLS, EDITOR_MODEL e este relatório; docs/images/mission2-editor.png com evidência não sensível.

## Segurança

Comando de imagem recebe somente ação do seletor, nunca caminho do JavaScript. Aceita raster local regular até 8 MiB, 4096 por lado e 4 MP; limites de decodificação, validação de conteúdo/extensão e recusa de links, SVG, APNG e rotação EXIF. Protocolos media/artwork resolvem IDs de sessão, não caminhos de URL. Sem shell, filesystem genérico, telemetria, uploads, serviços pagos ou fontes remotas. Configuração não contém paths, filtros ou execução de subprocessos. Assets originais permanecem intocados. Limites/condições residuais descritos em SECURITY.md.

## Validação executada localmente

- Lint aprovado, sem avisos; TypeScript/Vite build aprovado (45 módulos, JS aproximadamente 266 kB antes de gzip).
- **25 testes React/modelo aprovados**: 9 anteriores + 12 de modelo/geometria/histórico + 4 de interface/seleção. Configurações inválidas, cores/fontes/IDs, NaN/Infinity, proporções 16:9/9:16/1:1/4:3/2,35, zoom/alinhamento, coordenadas de texto/logo, aplicação a subconjunto, mais de 50 vídeos no modelo, snapshots, restore/undo/redo, ausência/cancelamento de imagem e preservação de seleção durante análise/remoção.
- **12 testes Rust aprovados no Linux**, zero ignorados: 9 anteriores mais 3 de artwork, incluindo PNG/JPEG, extensão incoerente, imagem ausente, rejeição de SVG, dimensões excedidas, APNG e EXIF. Testes antigos com FFprobe real/mídia sintética continuam passando. No Windows, os dois casos específicos Unix não são compilados; são esperados 10 testes.
- **8 Playwright aprovados no Chromium local**: 3 anteriores; 2 do editor (vídeo WebM VP8 real, frames decodificados, texto/logo, navegação horizontal/vertical, seleção/aplicação, restore/undo, reprodução/pausa, arquivo ausente e layout móvel); 3 de equivalência com FFmpeg real.
- Equivalência: plano 360×640 com PNGs sintéticos, faixas/borda/logo com opacidade/texto nas duas fontes. Amostras fora da caixa de texto com erro RGB ≤8: 100%, 99,9957% e 99,6347% nos casos contain-landscape, cover-portrait e zoom-pan. Bboxes de texto diferiram em no máximo 1 px. Gates do teste: >97% e bbox ≤4 px. Não afirma identidade de rasterização, renderização final ou cobertura de todas as mídias.
- Captura revisada visualmente: compositor real com dados sintéticos e IPC simulado, sem conteúdo privado. O teste do editor usa o mesmo paintScene do produto. IPC simulado não substitui seletor e E2E desktop.
- `cargo check --locked --manifest-path src-tauri/Cargo.toml` executado, exit 101: GLib de desenvolvimento ausente (`glib-2.0.pc`). Host Linux não foi declarado compilado/aprovado; build Windows será conferido no CI do PR.

## Falhas encontradas e corrigidas antes de publicar

- Lint inicialmente recusou regex de controle; validação passou a usar códigos de caracteres sem desabilitar regra.
- Um teste de proporção revelou que arredondar dimensões intermediárias a pares produzia desvio desnecessário. Plano agora usa pixels inteiros RGB; canvas final continua par. Testes normais de proporção passaram.
- Consultas do teste após navegar precisaram reabrir o painel de texto; erro de tipo literal MIME no mock também corrigido.
- Playwright encontrou bug real: cleanup do vídeo removia src na repetição de effects do StrictMode. Setup restaura a fonte se cleanup a removeu, mantendo liberação ao sair. Regressão validada com vídeo real/reprodução.
- Output do range duplicava rótulo acessível; passou a valor visual sem região de status duplicada. Locators de textarea passaram a usar role/nome acessível para não incorporar seu conteúdo no texto do label. Não foram removidos testes ou afrouxadas as asserções de funcionalidade.

## Comandos reproduzíveis

```sh
npm run lint
npm test
npm run build
REELS_CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e
cargo test --locked --manifest-path crates/media-core/Cargo.toml
npm run tauri build -- --no-bundle -- --locked
```

FFmpeg/FFprobe são dependências locais dos testes sintéticos. REELS_CHROMIUM_PATH é opcional para navegador instalado; no CI, Playwright instala seu Chromium. Rust estável e toolchain MSVC/pré-requisitos Windows seguem necessários. Para a evidência: REELS_CAPTURE=1 com teste editor real. A captura usa somente mídia gerada temporariamente; os testes removem seus diretórios temporários próprios.

## CI e limites restantes

Resultados remotos e SHA conferido serão registrados no PR. Workflow executa lint/React/build/Playwright+equivalência, core com FFmpeg Ubuntu e Windows, e build Windows com lockfile. Não desabilita checks para obter aprovação.

Limites de fidelidade completos em EDITOR_MODEL.md: só casos sintéticos RGB representativos; fonte/antialiasing/kerning/Unicode fallback, HDR/ICC/YUV, rotação/SAR e particularidades de decodificadores requerem cobertura adicional antes da exportação. Texto usa quebras explícitas e clipping; não há auto-wrap. Guias de redes são aproximadas. Dados e assets são da sessão; não há salvamento de presets ou arquivos editados. Validação manual no Windows de seletores, WebView2, reprodução real, acessibilidade com leitor de tela e desempenho em hardware modesto segue pendente. Gitleaks e auditoria completa de licenças/dependências não foram declarados executados. Nenhuma funcionalidade da Missão 3 foi iniciada.

![Editor com mídia e logo sintéticos](images/mission2-editor.png)

*Captura do navegador com composição aplicada e dados gerados para teste. O contrato IPC é simulado; os pixels do compositor e do vídeo são reais.*
