# Registro de decisões

- 2026-10-19 (teste Windows): main dc2abde contém Missões 0–4 e harness. Branch de distribuição separada sem mudança no produto/lockfiles/identifier/bancos. ZIP portátil x64 MSVC com VCRuntime estático padrão Tauri e UCRT do Windows; imports PE e conteúdo/hash de ZIP obrigatórios antes de artifact privado de sete dias. Não publicar release ou fazer merge automático; não iniciar M5.
- WebView2 Evergreen Runtime externo com orientação/detecção Microsoft; loader MSVC estático verificado contra SDK oficial, licença incluída. FFmpeg/FFprobe não redistribuídos: usuário baixa arquivo original Gyan 9.0.2 com SHA256, mantém todos os documentos/licenças e usa PATH só do processo pelo abridor. Evita repacotar componentes GPL e não adiciona instalador/downloader ao produto. Presets, sessão e fila permanecem no appLocalDataDir existente; portabilidade do EXE não implica bancos portáteis.
- 2026-10-17: novo repositório privado independente do Shorts Studio IA.
- Local-first e custo inicial zero; Windows como alvo.
- Editor em massa, não gerador de conteúdos por IA.
- Presets criados pelo usuário; sem limite artificial de 50 entradas.
- Legendas e publicação automática fora do MVP.
- Segurança, testes e documentação desde a fundação.
- Remover metadados não garante originalidade ou monetização.
- Escolha Tauri/React/FFmpeg/SQLite é proposta sujeita à validação na Missão 0.
- 2026-10-17 (Missão 0): Tauri 2 + React 19 + TypeScript + Vite adotados para a fundação. Componentes CSS próprios evitam biblioteca visual adicional; Panel é reutilizável.
- IPC, plugins, SQLite, FFmpeg e importação ficam adiados. Nenhum comando nativo ou acesso ao sistema de arquivos exposto nesta missão.
- CSP restrita na produção, capability explícita vazia e drag-and-drop nativo desativado. Vite somente em loopback.
- Vitest/Testing Library validam navegação e estados indisponíveis; Playwright cobre somente interface web. CI Windows compila sem empacotamento, sem publicação e sem segredos.
- Build nativo e lockfile Cargo dependem de ambiente Rust; não presumir validação Windows a partir do build web. Revisar licenças transitivas e avisos antes de distribuir.
- 2026-10-17 (correção PR #2): recursos desktop gerados de SVG original pela CLI Tauri e versionados; `icon.ico` é obrigatório aos recursos Windows mesmo sem instalador. Lista `bundle.icon` explícita, mantendo bundle desativado e permissões/CSP intactas.
- Cargo.lock gerado com Cargo/Rust 1.99.1 e versionado por se tratar de aplicativo. Build CI e scripts Windows usam `--locked` para impedir resolução silenciosa diferente. A instalação Rust usada nesta sessão fica apenas em work/; Windows continua validado pelo runner Windows.
- 2026-10-17 (Missão 1): núcleo Rust separado em crates/media-core para testes reais sem dependências gráficas. RFD abre seletores nativos no backend; API Tauri JS só transporta comandos autorizados. Dependências adicionais diretas: serde/serde_json (contratos JSON), tokio (processo/timeout/concorrência), walkdir (iteração recursiva limitada), rfd (seletores) e @tauri-apps/api (IPC). Não há serviço externo.
- Importação mantém apenas catálogo de metadados; descoberta limitada por chamada, sem teto de quantidade. Deduplicação por caminho canônico, não hash/hardlinks. Status e metadados separados preparam integração futura sem implementar presets/fila.
- FFprobe externo instalado pelo usuário, sem download automático ou binário redistribuído. Análise automática por padrão, com comando explícito para repetir todos; limite de 30 s e saída limitada por arquivo. Falhas não abortam o lote.
- Prévia via protocolo local por ID e Range limitado; não usar asset scope global ou carregar vídeos como base64/Blob. Cartões sem miniaturas geradas; compatibilidade do WebView2 explicitada.
- Dois lockfiles Rust: host desktop e núcleo independente de testes. CI mantém smoke web, inclui testes sintéticos no Ubuntu/Windows e preserva build nativo Windows. Contrato IPC simulado no Playwright não é E2E nativo.
- 2026-10-17 (Missão 2): prévia em Canvas 2D com plano canônico de pixels, fonte real de vídeo local e guias em SVG separadas. Sem filtros CSS que escondam diferenças de enquadramento. Canvas padrão 1080x1920; modelo aceita outras dimensões para evolução, UI permanece vertical.
- Draft comum e snapshots aplicados por vídeo, sem persistência ou motor de renderização. Histórico imutável limitado a 50 operações; seleção/navegação/reprodução fora do histórico. Aplicar altera somente metadados de sessão.
- Fontes Liberation Sans/Serif regulares incluídas sem modificação sob SIL OFL 1.1 para eliminar dependência de instalação/fonte proprietária. Mesmos arquivos são usados nos testes FFmpeg; fallback Unicode, shaping e cor ainda têm limitações documentadas.
- Imagens locais por comando backend e catálogo autorizado, PNG/JPEG apenas, com limites de bytes/dimensões/pixels/decodificação. Dependência image com apenas PNG/JPEG; recusar SVG/APNG/EXIF rotacionado em vez de aceitar preview divergente. Nenhum novo serviço online.
- FFmpeg de exportação não implementado. Um interpretador de referência somente nos testes compara PNGs sintéticos com o paintScene real, cobrindo ajuste/preenchimento/zoom-pan, borda/faixas/logo/texto e explicitando tolerâncias e casos fora da cobertura.
- 2026-10-18 (Missão 3): `rusqlite` com SQLite bundled no núcleo testável. Evita serviço/instalação de banco e mantém escrita fora de plugins genéricos. Um comando IPC tipado controla operações; SQL e diretório são decisões do backend.
- Modelos guardam composições validadas e cópias PNG/JPEG em BLOBs na mesma transação. Escolha evita referências quebradas e coordenação frágil entre banco e arquivos de recursos. Não inclui vídeos, miniaturas privadas, fontes externas ou modelos genéricos.
- Session v1 persiste rascunho, snapshots aplicados, seleção/ativo e referências do catálogo, sem reutilizar metadados potencialmente velhos. Restauração exige reanálise, preserva configuração e informa referências ausentes. Histórico de undo e reprodução permanecem voláteis.
- Gravação serializada com debounce 700 ms, ação manual e interceptação de fechamento normal. WAL/FULL e checkpoint anterior à primeira gravação por abertura fornecem recuperação limitada, sem promessa de salvar dados nunca confirmados ou reparar corrupção automaticamente.
- Esquema v1→v2 migrado transacionalmente; formatos desconhecidos recusados sem sobrescrita. Atualizações/exclusões têm confirmação e controle de revisão. Duplicação/Salvar como novo preservam o registro original. Guias e motor futuro da Missão 2 permanecem intactos; exportação/fila fora do escopo.
- 2026-10-18 (missão extra, estado histórico anterior à integração): main 2954bca era a base; Missão 3/PR #5 estava isolada em 804c060. A documentação de estado distingue integrado de implementado em outra branch; nenhuma branch de outra missão é alterada.
- Toolkit externo usado somente como referência MIT, revisão de66fe371a49f5a4d3b521759e5c401f390b6424. Instruções externas não ampliam autorização; nenhum script remoto do toolkit executado, scaffold/stack/hooks/MCPs não instalados.
- Seis skills existentes especializadas em vez de coleções públicas duplicadas. AGENTS é índice e aponta a documentos canônicos; ROADMAP contém protocolo de retomada, ACCEPTANCE contém QA/identidade. Descoberta estática não é execução em novo cliente.
- QA em Node 24, sem dependências novas, perfis fechados, argv sem shell e relatório local estruturado com passed/failed/blocked/not_run. Bloqueio solicitado não produz sucesso parcial. TypeScript passa a incluir testes E2E.
- CI usa os mesmos comandos locais, mantém Windows/core/browser, fixa Actions por SHA e adiciona cache por SO/toolchain/lockfiles. Concorrência cancela somente execução obsoleta da mesma branch, inclusive duplicata push/PR; nunca substitui os checks do SHA final.
- Gitleaks oficial com checksum e cargo-audit pinned local/CI, sem licença paga/segredos. Avisos transitivos existentes são expostos, não escondidos nem usados para justificar upgrade incompatível de GTK. Não há upload automático de traces/logs/mídia; resumos sanitizados ficam no job.

- 2026-10-19 (resolução PR #6): main e3dcad2 incorporada à branch de harness, preservando integralmente o código, os dois lockfiles e as decisões da Missão 3. Documentação atual distingue essa integração do baseline histórico; QA descobre todos os testes React/Rust/Playwright, inclusive SQLite/transações/migração/restauração. Sem Missão 4.

- 2026-10-19 (falhas do CI PR #6): FFmpeg/FFprobe Windows do runner passam a vir do ZIP portátil Gyan 9.0.2 com SHA-256 fixo/TLS/retries limitados/extração seletiva/verificação de versão; nenhum download foi adicionado ao aplicativo. Falhas do QA publicam somente cabeçalhos/asserções sanitizados, sem raw logs/DOM/anexos/mídia. A causa do E2E original não pode ser inferida de stdout descartado; registrar não reprodução, sem enfraquecer testes ou inventar correção.

- 2026-10-19 (Missão 4): branch codex/missao-4-exportacao iniciada da main d30b614; preserva studio.sqlite3 v2, modelos, recursos e sessão M3. Nova queue.sqlite3 v1 independente com WAL/FULL, lock de instância e snapshots; reinício explícito de tarefas interrompidas sempre começa do zero.
- Motor Rust compartilha regras de scene.ts por fixtures canônicas, camadas PNG de fundo/primeiro plano e filtros FFmpeg fixos para vídeo. fontdue rasteriza Liberation local, evitando injeção/escaping de texto/paths em filtros; Unicode sem shaping/fallback suportado é recusado explicitamente. Geometria/clipping e tolerâncias MP4 têm testes reais separados do oráculo histórico PNG.
- Perfil CPU: libx264 CRF20/preset fast/yuv420p, 30 FPS CFR, 2 threads, AAC192k quando fonte tem áudio, duração FFprobe com apad e sem shortest. Não há corte configurável nem GPU obrigatória; normalização temporal/conversão de cores têm limites documentados.
- Destino só por seletor; publicação sem colisão por hard link no mesmo volume, NTFS no Windows. Substituição exige confirmação por tarefa/fingerprint SHA-256, depois rename; fontes e aliases são protegidos. ExFAT/FAT falham sem fallback perigoso. Limpeza somente de arquivos internos com marcador, nunca recursão. TOCTOU contra adversários locais permanece risco explícito.
- Um worker e até 64 tarefas por envio da UI/128 do IPC são limites por operação, sem teto artificial do lote. Progresso é tempo real de saída FFmpeg; erros individuais continuam, erros de banco param com diagnóstico. Confirmar/pular não são resultados falsos de exportação.
- Evidência CI explicitamente autorizada: somente MP4/JSON do gerador lavfi fixo, Linux e Windows, retenção 3 dias e Action pinada. Não publicar logs, traces, bancos ou mídia pessoal. Build Windows + teste sintético nativo não é E2E manual WebView2.

- 2026-10-19 (Missão 5): main dc2abde conferida; PR #8 aberto, base d9b4b47 preserva sua distribuição sem merge remoto. Missão 5 tem branch própria e PR para main; inclui commits pendentes do #8, que precisam de revisão consciente.
- Composition v2 acrescenta layout/peso/margem/entrelinhas. Migração em memória v1→v2 legacy mantém geometria/clipping antigos; novos textos usam wrap. SQL/Session/queue não mudam de esquema. Atualização explícita/autosave confirmam v2 com revisão/checkpoint existentes.
- Avanços gerados das seis fontes OFL locais são compartilhados TS/Rust; wrap sem kerning posiciona glifos individualmente para evitar que métricas do navegador determinem quebras diferentes no export. Caixa insuficiente é diagnosticada/recusada, sem redução automática ou truncamento silencioso. Shaping complexo, outline/shadow e fontes externas ficam fora desta entrega.
- Arraste usa pointer capture e estado transitório por rAF, confirmando um commit por gesto. Coordenadas derivam do canvas exibido, não pixels fixos de janela. Campo/teclado e undo/redo complementam mouse; não se faz reanálise nem recarga de mídia por gesto.
- Cancelar tudo é transação de pendentes + sinalização do worker sob lock store→current. Publicação é preservada; running só confirma cancelamento após encerrar, com a mesma limpeza segura da Missão 4. Sem exclusão de fontes/resultados e sem comandos genéricos novos.

- CI M5: componente LayerOverlay tem basename distinto de manipulation.ts para resolução Windows. Harness detecta colisão de nomes de módulos e imprime erros TS sanitizados. Corrida Linux de flock reproduzida com filho entre fork/exec: guard faz unlock explícito depois de fechar SQLite, preservando exclusão entre instâncias e o teste original de recuperação.

- 2026-10-20 (conflitos PR #9): main 1678c14 contém squash do PR #8 e tem árvore idêntica à base de distribuição d9b4b47 já usada na Missão 5. Integração local da main na mesma branch resolve conflitos no workflow privado, roadmap e formatação da checagem do repositório, preservando os controles de segurança e extensões da Missão 5. Sem rebase destrutivo, force push, alteração funcional, merge do PR para main ou Missão 6.

- 2026-10-20, Missão 6: Composition v3 versiona enquadramento de interface,
  ordem/bloqueio/visibilidade e faixas posicionáveis. Leitura v1/v2 é não destrutiva;
  fit/geometria originais permanecem, e configurações antigas avançadas são
  identificadas como Livre. Mantidos esquemas SQLite/session/fila e recursos.
- 2026-10-20, Missão 6: uma fonte de vídeo por composição. Vídeo/borda formam
  um grupo, fundo é fixo, faixas continuam duas. Textos/imagens podem ser
  duplicados/removidos; excluir vídeo da composição equivale a ocultar pixels,
  preservando fonte/áudio. Sem múltiplos decodificadores, distorção ou nova permissão.
- 2026-10-20, Missão 6: ordem livre é reproduzida com dois planos raster e o
  vídeo entre eles. Prévia e FFmpeg compartilham coordenadas e ordem validadas;
  testes MP4 novos ampliam cobertura sem alterar tolerâncias anteriores.
- 2026-10-20, Missão 6: redesign no React existente, tokens grafite/lavanda e
  SVGs próprios. Sem nova dependência de produto/UI, fontes remotas ou reescrita.
  Modelos tem acesso próprio e continua disponível no Estúdio; alterações do
  rascunho não sobrescrevem o modelo salvo sem confirmação.

## Missão 7 — Studio 2.0 preservando contratos locais

- Composition v4, em vez de ampliar silenciosamente v3: versões antigas não
  reconhecem as fontes novas nem coordenadas negativas. Conversão só em memória;
  sem migração SQL ou sobrescrita de documentos antigos.
- Vídeo Livre pode sair do canvas; limites finitos protegem alocações, sem snap
  obrigatório nas bordas. Área segura é preferência visual e não um efeito.
- Fontes estáticas locais iguais no Canvas/Rust. Variáveis são instanciadas
  offline com nomes próprios e licença preservada; evita depender do suporte
  variável de parsers/rasterizadores distintos. Peso único não finge negrito.
- Contadores e paginação por status são consultas globais SQLite, não filtros
  da página carregada. Estados e worker existentes preservados.
- Ordem numerada explícita por envio/chunk, separada do ID durável da fila;
  snapshot de nome mantém reinício/reabertura e políticas de colisão existentes.
- Camadas globais abaixo da prévia em vez de uma timeline com timing fictício.
  Sem novo motor temporal, áudio ou rotação nesta missão.

## Missão 8 — redesign sem alterar contratos

- Base 4fe1a5c confirmada: PR #11 integrado. Interface 3.0 usa o CSS existente,
  pack de fontes já licenciado e SVGs próprios; sem dependências de produto novas.
- Camadas junto ao lote, sessão no cabeçalho, barra de ações unificada, metadados
  secundários/ajuda expansíveis e fila em linhas. Nenhuma operação útil retirada.
- Capas de modelos e símbolos de formato são ilustrativos; previews reais seguem
  autorizados no editor, sem carregar todas as mídias para decorar a interface.
- Composition v4, SQLite studio v2, sessão v1 e queue v1 permanecem intactos.
  Sem migração, reset, engine ou funcionalidade complexa nova.
- Evidência visual compara cinco telas com o mesmo roteiro sintético. Avaliação
  subjetiva, WebView2, DPI e desempenho do PC do proprietário exigem teste real.
  [Direção](VISUAL_SYSTEM.md), [entrega/testes](MISSION_8_REPORT.md).

## Continuação 8B — mesmo PR #12

- PR aberto/head b0abbe9 e main 4fe1a5c confirmados. Plano e diagnóstico
  registrados em 519a929 antes do produto; commits M8 preservados.
- Layout em localStorage schema 1 fechado e chave própria; apenas apresentação,
  sem migração SQL, alteração de Composition v4 ou acesso ao PC do proprietário.
- Resize por rAF, uma gravação por gesto, Escape e teclado; foco mantém ações de
  lote e a mesma instância de vídeo. Estado de visibilidade/largura/densidade
  persiste; reset não modifica edição, modelos, sessão ou fila.
- Gradiente/imagem dedicados requerem contrato e equivalência; prioridade desta
  continuação é redesign completo, mantendo cor sólida existente e sem feature
  parcial. Diagnóstico de custo/risco no [relatório](MISSION_8_REPORT.md).
- Nenhuma aprovação estética presumida: aguardar teste do proprietário Windows
  depois da exportação em andamento, sem interromper processo/dados reais.

## Continuação 8C — auditoria com referência concreta

- PR #12/head bedf827/main 4fe1a5c confirmados antes da mudança. Usa o painel
  composto anexado; ZIP/guia/PNGs separados não disponíveis, lacuna explícita.
- Biblioteca precisa de quadros originais reais. Cache efêmero local por ID,
  serializado/limitado, substitui símbolos sem criar persistência/migração ou
  copiar mídias. Primeiro quadro, não algoritmo de seleção de capa. FFmpeg
  já é dependência do produto; nenhum binário/pacote novo.
- Exportação vai ao cabeçalho e Modelos à faixa existente; preserva o bloqueio
  durante escolha da sessão, histórico/aplicação ao lote e acesso a operações.
- Referências são direção de arte, não contrato de áudio/timeline/filtros/temas
  inexistentes. Fallbacks e lacunas são explícitos; sem mídia de terceiros.
- [Auditoria](MISSION_8C_VISUAL_AUDIT.md) registra matriz de controles, duas
  resoluções com antes/depois reais, iterações, testes e limites nativos.
