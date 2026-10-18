# Missão 3 — Modelos reutilizáveis e persistência local

18/10/2026. Main sincronizada em `2954bca`, contendo a Missão 2 integrada. Branch exclusiva `codex/missao-3-presets`. AGENTS.md, documentação e seis skills locais lidos; aplicação registrada em SKILLS.md. Sem merge ou início da Missão 4.

## Resultado real e uso

No Estúdio, **Salvar modelo** grava a composição atualmente exibida e seus recursos PNG/JPEG no SQLite privado. Nome, busca, listagem paginada, renomeação, duplicação, exclusão confirmada, atualização confirmada com revisão e Salvar como novo funcionam. Não existem modelos obrigatórios. Carregar coloca a configuração no rascunho para prévia real antes da aplicação explícita ao lote, preservando os snapshots já aplicados.

Enquadramento/zoom/alinhamento/posição, canvas, fundo/borda/faixas, tipografia/textos e imagens usam o mesmo Composition v1. Recursos são copiados transacionalmente: o modelo continua carregável se o logo original for movido/apagado depois da gravação. Vídeos não são copiados ao banco. A biblioteca usa símbolos ilustrativos, não miniaturas falsas de mídia.

Sessão com rascunho, composições aplicadas, seleção/ativo e referências de vídeos sobrevive à reabertura. A escolha de restauração vem antes de liberar edição/importação, sem sobrescrever silenciosamente o estado anterior. Referências ausentes/alteradas geram diagnóstico; vídeos restaurados entram pendentes e exigem **Analisar todos**. Recursos incorporados/configuração permanecem disponíveis. Histórico undo, reprodução, filtros e vínculo ao modelo em uso são voláteis.

Gravação automática serializada após 700 ms, botão manual e status de sucesso somente após resposta real. Fechamento normal interceptado tenta confirmar gravação antes de destruir a janela; falha mantém a janela aberta e avisa. Encerramento forçado pode perder alterações não confirmadas. Checkpoint da abertura anterior e WAL/FULL fornecem recuperação limitada, não backup histórico ilimitado. Instruções completas: [PERSISTENCE.md](PERSISTENCE.md).

## Arquivos alterados

- crates/media-core/Cargo.toml e Cargo.lock: rusqlite bundled, sem serviço de banco.
- composition.rs: validação independente de modelo/sessão e remapeamento de recursos; storage.rs: esquema, migrações, SQL parametrizado, revisão, transações/checkpoint e 11 testes novos de persistência.
- lib.rs: snapshots internos de vídeos e restauração com fingerprint/canonicalização; artwork.rs: registro de BLOBs validados, deduplicação de recursos carregados e protocolo existente reutilizado.
- src-tauri/src/persistence.rs: adaptador IPC tipado, diretório privado, recursos autorizados e remapeamento de registros.
- src-tauri/src/lib.rs/build.rs, Cargo.toml/Cargo.lock, permissions/library.toml e capabilities/main.json: inicialização, comando explícito e permissões mínimas de evento/fechamento.
- src/presets/client.ts/usePresets.ts/Models.tsx: contratos, estado/serialização, autosave/restauração, biblioteca, confirmações e fechamento; Presets.test.tsx: sete novos testes.
- src/App.tsx/App.test.tsx, editor/useEditor.ts/Editor.tsx, library/useLibrary.ts e styles.css: integração/preservação do editor e da Biblioteca; asserção de armazenamento antigo atualizada para o estado real.
- tests/e2e/presets.spec.ts: dois novos fluxos; editor-fixtures.ts e library.spec.ts: adaptadores anteriores reconhecem os novos comandos/eventos; testes anteriores mantidos.
- tests/fixtures/composition-v1.json: fixture sintética compartilhada TypeScript/Rust, nunca instalada como modelo do usuário.
- .gitignore: sidecars SQLite; README, docs de arquitetura/segurança/decisões/roadmap/skills/contrato de edição, .github/workflows/README, PERSISTENCE.md e este relatório.
- docs/images/mission3-models.png: captura revisada, somente mídia/logo/texto sintéticos e IPC de teste. Evidência histórica da Missão 2 preservada.

## Testes executados localmente

| Verificação | Resultado |
| --- | --- |
| npm run lint | aprovado, zero avisos |
| npm test | 32 aprovados: 25 anteriores + 7 de modelos/sessão |
| npm run build | TypeScript e Vite aprovados, 52 módulos, JS ~294 kB antes de gzip |
| cargo test --locked --manifest-path crates/media-core/Cargo.toml | 23 aprovados Linux: 19 unitários + 4 integração, zero ignorados |
| Playwright Chromium local | 10 aprovados: 8 anteriores + 2 de modelos/sessão |
| npm audit --omit=dev | zero vulnerabilidades reportadas nas dependências de produção |
| cargo check --locked --manifest-path src-tauri/Cargo.toml | executado, exit 101 por GLib ausente (glib-2.0.pc); host Linux não declarado compilado |

Rust usa SQLite real em diretórios temporários exclusivos: CRUD e reabertura exata do JSON/BLOB, imagem original apagada, deduplicação do recurso carregado, rollback após trigger de falha de gravação, bloqueio de outra conexão, conflito de revisão, migração v1→v2, falha de migração com rollback, banco/registro incompatível ou corrompido, recurso ausente, checkpoint anterior e descarte de transação não confirmada. Restauração de vídeos aceita somente snapshot válido e informa alterações/ausência. Não foi simulado corte de energia real.

React usa cliente de persistência simulado: nomes/versões/IDs, CRUD, busca, confirmação/cancelamento, prévia sem aplicação, atualização com conflito, gravação automática/manual/ao fechar, reabertura e falhas preservando o rascunho. Playwright usa vídeo/logo sintéticos reais, reload com adaptador em Node, carregamento do modelo e igualdade exata do Canvas antes/depois no caso testado; aplicação ao novo lote, confirmação de exclusão, restauração com arquivo ausente e layout estreito. Isso não substitui SQLite ou host nativo no navegador; a cobertura SQLite é Rust, e E2E WebView2 permanece manual.

Testes anteriores de geometria, lote, importação, FFprobe e equivalência Canvas/FFmpeg foram mantidos/aprovados. Limitações de cor/fontes/decodificadores e tolerâncias do FFmpeg continuam em EDITOR_MODEL.md. A igualdade exata do caso salvo não amplia essas garantias para todas as mídias.

## Falhas encontradas e correções

- Primeiro build web encontrou união TypeScript ambígua nas operações de exclusão/renomeação; o contrato agora discrimina as variantes antes do envio.
- Novo teste React usava nome exato sem o contador de Analisar todos e opção exact inexistente na API Testing Library; locators corrigidos sem retirar asserções.
- Primeira execução Playwright bloqueada pelo sandbox ao abrir loopback (`EPERM 127.0.0.1:1420`); nova execução com permissão de rede passou.
- Primeiro teste de modelo procurava rótulo Cor do fundo em vez de Cor de fundo; corrigido.
- A comparação inicial capturava Canvas antes do efeito de pintura terminar. O teste agora espera pixels reais do logo e vídeo antes da captura e mantém comparação exata após reabrir. PNGs temporários de diagnóstico ficaram apenas em work/, não no Git.
- A cópia anterior inicialmente rotacionaria em cada autosave; foi corrigida para manter o checkpoint anterior à primeira gravação desta abertura. Cobertura de múltiplos autosaves e recuperação adicionada.

- Primeira execução do build Windows no CI (`39083661689`, SHA `5846492`) falhou com E0432: o host usava serde_json sem dependência direta no seu Cargo.toml. Corrigido adicionando a dependência já utilizada no núcleo e atualizando o lockfile do host. Os 21 testes Rust Windows tinham passado antes dessa falha; o build não foi marcado como aprovado. A nova execução será conferida e registrada no PR.

## Segurança e limitações

IPC não recebe SQL, path de banco/imagem/vídeo nem bytes externos. Caminhos de vídeos persistidos vêm somente do catálogo nativo autorizado. JSON é validado em ambas as camadas; recursos PNG/JPEG têm limites e revalidação na gravação/carga. Nenhuma permissão genérica de filesystem/shell ou origem remota foi liberada. Novas permissões listen/unlisten/destroy são limitadas à janela main para fechamento seguro. Banco sem criptografia, protegido pela conta/ACL local; backups contêm dados pessoais. Exclusão é lógica, sem promessa de apagamento forense. Dados adulterados externamente não são um formato de importação suportado.

Formato desconhecido/versão futura/corrupção não gera reset. Limites técnicos de JSON e bytes estão documentados; não há teto fixo de 50 vídeos. DB e sidecars nunca são dados de teste versionados. Transações garantem atomicidade dentro das garantias do SO/SQLite, sem recuperar alterações nunca confirmadas.

Pendentes: validação manual Windows/WebView2 do fechamento, seletores, ACL/pasta e restauração entre processos completos; desempenho de bibliotecas muito grandes/disco quase cheio/hardware modesto; auditoria Rust, Gitleaks e revisão completa de licenças transitivas antes de distribuição. Host Linux bloqueado por GLib. Sem exportação/fila, sincronização, modelos externos, backup por interface ou Missão 4.

## CI e entrega

Resultados remotos, SHA final, PR e URL da execução serão registrados no Pull Request. O workflow existente mantém lint/testes/build web/Playwright e testes Rust Linux/Windows mais build Tauri Windows locked. São esperados 21 testes Rust no Windows, pois dois casos exclusivos Unix não são compilados. Não serão declarados aprovados antes da execução.

```sh
npm run lint
npm test
npm run build
REELS_CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e
cargo test --locked --manifest-path crates/media-core/Cargo.toml
npm run tauri build -- --no-bundle -- --locked
# Captura sintética opcional (ajustar sintaxe de variável no Windows):
REELS_CAPTURE_MODELS=1 npm run test:e2e -- --grep "modelos:"
```

![Modelos do usuário e composição sintética](images/mission3-models.png)

*Canvas/vídeo reais com adaptador IPC de teste; não é captura do host Windows nem conteúdo privado.*
