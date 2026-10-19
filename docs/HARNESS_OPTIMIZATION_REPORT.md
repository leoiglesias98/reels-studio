# Otimização do ambiente de desenvolvimento

## Correção das falhas do CI 39280751268 — 2026-10-19

A execução de 95a8ecd terminou com security/media-core aprovados e frontend/desktop-check reprovados. Windows: Chocolatey recebeu HTTP 503 no feed community; a etapa retornou sem FFmpeg utilizável e Rust bloqueou corretamente, exit 1. Frontend: Playwright falhou em 21,48 s, mas a versão anterior do harness reteve stdout/stderr/JSON apenas no runner efêmero. O log baixado não contém a asserção e não há artifact desses arquivos; não é possível recuperar a causa original a partir desse log. Não foi inventada uma causa.

Correções iniciais:

- Instalador CI Windows portátil em scripts/install-ci-ffmpeg.ps1: GyanD/codexffmpeg 9.0.2, provedor Windows referenciado pelo site FFmpeg; URL imutável de release e SHA-256 fixados, curl/TLS com quatro retries limitados, extração apenas de ffmpeg.exe e ffprobe.exe, verificação de execução/versão e GITHUB_PATH. Sem Chocolatey/admin/instalador remoto executável ou download pelo aplicativo.
- ZIP oficial baixado e SHA-256 conferido neste ambiente: **60f467265b1e312373dbcd92200c2618a74850f98d3d078e94296bb3fa2047ba**. Mesmo digest da metadata oficial GitHub da release. Paths internos e licença inspecionados; binários Windows não foram executados no Linux. Arquivo somente em work/, não redistribuído com produto.
- QA imprime sua tabela inclusive em falha e emite diagnóstico limitado do JSON Playwright (local de teste/asserção e erro), com fallback para cabeçalhos de erro do subprocesso. Remove ANSI/controles, valores de variáveis sensíveis, formatos conhecidos de credencial, strings citadas, paths, URLs/emails e dados opacos/mídia. Prefixo por linha impede comandos Actions vindos do subprocesso. DOM/call log/source excerpts/anexos não são publicados, nem mídias/traces/artifacts. Logs brutos continuam ignorados. Saída e resumo não convertem exit não zero em sucesso; JSON antigo é removido antes do Playwright para evitar diagnóstico obsoleto.
- Sanitização é defesa para testes exclusivamente sintéticos, não autorização para processar dados privados ou prova universal de remoção de qualquer segredo desconhecido.

Reprodução inicial: CI=true com Chromium do sistema passou os 10 E2E. A suite local completa de a85e72f passou com checkout limpo: 32 React, 23 Rust Linux, 10 Playwright, 10 harness, lint, TypeScript/Vite e rustfmt. Uma reprodução adicional com --workers=2 --repeat-each=3 passou os 30 E2E em 54,4 s, sem retries e sem alteração de asserções. Instalar o Chromium 156.0.8078.4 exato do CI em work/ foi bloqueado por HTTP 403 Domain forbidden do ambiente. Não houve bypass da política. O frontend do novo CI [39286787489](https://github.com/leoiglesias98/reels-studio/actions/runs/39286787489), a85e72f, passou com o Chromium 156 do próprio CI (Playwright em 12,00 s). Portanto a falha original não reproduziu nessas tentativas; a causa específica permanece indeterminada, e nenhuma correção de produto/race é alegada. A perda do diagnóstico original foi corrigida para falhas futuras. Nenhuma asserção/retry de testes ou código do produto foi alterado nesta etapa.

Validação das mudanças de diagnóstico: 10 testes do harness (três regressões novas: erro Playwright sem anexos/DOM, subprocesso realmente reprovado com redação e proteção de comandos Actions, JSON inválido com fallback), lint e referências. O primeiro lint encontrou no-control-regex no sanitizador; corrigido usando stripVTControlCharacters do Node e filtragem de caracteres, mantendo a regra habilitada. Resultados do novo CI e investigação E2E serão registrados no PR #6 pelo SHA efetivamente executado, sem atribuir a ele aprovações antigas.

Resultado remoto de a85e72f: frontend, media-core e segurança aprovados; no Windows, instalador verificado, testes Rust e build Tauri --locked/--no-bundle aprovados, inclusive todas as etapas de pós-processamento. Execução [#28](https://github.com/leoiglesias98/reels-studio/actions/runs/39286787489). Sem desativação/retry de testes e sem modificar produto ou os E2E existentes. A API de artifacts da execução antiga também retornou lista vazia, confirmando que não há report Playwright para recuperar daquela tentativa.

O fechamento altera documentação/skills e amplia a fixture do teste de diagnóstico para verificar o local real da asserção pelo stack, sem publicar o path absoluto. Os 10 testes do harness, lint e referências foram aprovados novamente após isso. Resultado remoto do SHA final será registrado no corpo do PR #6, sem commits recursivos de status. Gitleaks/auditorias locais passaram no código novo: core sem avisos e host com os mesmos 5 avisos, não suprimidos; Gitleaks a85e72f, 34 commits sem achados.

Limitação explícita: não foi possível identificar a asserção perdida nem provar a causa específica da falha E2E de 95a8ecd. Ela não reproduziu em dois runs locais completos, no ensaio de 30 cenários paralelos e no CI #28. Não se deve chamar isso de correção demonstrada de uma race/regressão. A correção comprovada é de observabilidade e instalação; eventuais novas falhas poderão ser diagnosticadas. WebView2/seletores/fechamento nativo manual permanecem fora da cobertura de compilação/browser.

Ponto de retomada desta correção: conferir o CI do último SHA publicado no PR #6 e seu erro sanitizado, se falhar. Preservar main e3dcad2, presets/SQLite/sessão e Missão 4 não iniciada. Não fazer merge ou alterar asserções para obter aprovação.


## Atualização do PR #6 após a integração da Missão 3 — 2026-10-19

Base atual incorporada: **main e3dcad262f80db4b3f2749b928ea8ff5c3cd1bcc**, que integrou o PR #5. Branch mantida: codex/missao-extra-harness. O material de 18/10 abaixo é histórico; seus números/estado da main não substituem este registro nem comprovam o CI desta atualização.

### Conflitos e preservação

Cinco conflitos de conteúdo foram resolvidos semanticamente:

| Arquivo | Resolução |
| --- | --- |
| .github/workflows/README.md | Quatro jobs/pins/cache do harness + cobertura SQLite bundled, modelos e reabertura da Missão 3 |
| docs/DECISIONS.md | Todas as decisões da Missão 3 preservadas junto às do harness; base antiga datada como histórica |
| docs/ROADMAP.md | Missão 3 integrada e links de persistência/relatório; protocolo de retomada mantido; Missão 4 não iniciada |
| docs/SECURITY.md | Fronteiras storage_command/BLOBs/fechamento/WAL mantidas; auditoria de 18/10 rotulada, integração e scanners atualizados |
| docs/SKILLS.md | Especialização/gatilhos do harness + evidências das seis skills na Missão 3, sem apagar aplicações históricas |

README e topo de ARCHITECTURE tiveram merge textual automático, mas ainda diziam que SQLite estava só em outra branch: corrigidos para refletir a main atual. ACCEPTANCE e skills de arquitetura/QA agora apontam explicitamente para persistência integrada. PERSISTENCE.md, MISSION_3_REPORT.md, EDITOR_MODEL.md e screenshot da Missão 3 foram preservados integralmente.

Comparação com e3dcad2 em src/, src-tauri/, crates/, public/ e tests/: **nenhum diff**. Inclui presets/CRUD/busca/confirmação/prévia, composição e recursos PNG/JPEG, SQLite bundled/esquema/migrações/transações/revisão, autosave e gravação ao fechar, checkpoint/restauração e testes. Nenhuma substituição de código, downgrade de dependência/lockfile ou alteração dos limites de segurança. Sem renderização, Missão 4, release ou merge do PR.

### Compatibilidade e validação desta integração

Os perfis existentes descobrem todos os testes sem filtros por quantidade/arquivo. Vitest inclui Presets.test.tsx; Cargo inclui os módulos composition/storage e os bancos temporários reais; Playwright inclui presets.spec.ts (modelos e sessão) e preserva as equivalências Canvas/FFmpeg. Os runners já fornecem compilador C/MSVC para SQLite bundled. Chaves por lockfile revalidam caches após a Missão 3. Não foi necessário alterar comandos do workflow ou enfraquecer testes.

Execução local no diff integrado, antes do commit de merge (HEAD ae8f9bf, dirty=true, incluindo main e3dcad2):

| Verificação | Resultado |
| --- | --- |
| Harness/links/skills/JSON/Actions | Aprovado; 7 testes Node, referências e diff --check |
| Lint | Aprovado, zero avisos |
| React | 32 aprovados, incluindo os 7 de modelos/sessão |
| TypeScript e Vite | Aprovados, incluindo todos os E2E no typecheck |
| Rustfmt core/host | Aprovado |
| Rust Linux | 23 aprovados (19 unitários + 4 integração), zero ignorados; SQLite real incluído |
| Playwright | 10 aprovados; modelos/sessão e três equivalências Canvas/FFmpeg mantidos |
| Segurança | npm audit sem vulnerabilidades; Gitleaks sem achados no histórico então commitado; cargo-audit core sem avisos e host com os mesmos 5 avisos explicitados em SECURITY, sem supressão |
| Desktop local | Bloqueado por plataforma Linux, exit 1; build Windows será confirmado no CI do novo SHA |

Nenhuma regressão observada nos testes executados; não foi necessário alterar scripts ou código do produto. Foram repetidas somente as checagens documentais após a edição final; segurança/Gitleaks será repetido após commit e no CI.

Resultados remotos do SHA publicado serão complementados no [PR #6](https://github.com/leoiglesias98/reels-studio/pull/6), sem atribuir resultados dos runs de 18/10 ao novo merge. Build Windows não comprova seletores/WebView2 ou fechamento nativo manual. Host Linux exige GTK/WebKit não disponíveis neste ambiente; perfil desktop local registra bloqueado. Nenhuma economia de tokens ou comparação de performance entre o produto sem/com SQLite é alegada.

Ponto de retomada atual: conflitos reconciliados e código da Missão 3 preservado; concluir validação, commit de integração e push na mesma branch; confirmar os quatro jobs do SHA final no PR. Não fazer merge do PR #6 nem iniciar Missão 4.

## Registro original — 2026-10-18 (histórico)

Missão extra, 2026-10-18. Branch codex/missao-extra-harness, base main `2954bca3e418a9c4efeecb1a072aa6c3c6f01bdc`. Produto/stack preservados; sem edição de vídeo nova, merge, release, alteração de visibilidade, APIs/modelos pagos ou serviços externos novos.

## Diagnóstico e baseline

A main observada contém Missões 0–2. Missão 3 está preservada em codex/missao-3-presets, SHA `804c060e17e1274896e618d6f6ef4f2d5df01289`, PR #5; não estava integrada e não foi mesclada/recriada/modificada por este trabalho. Seu CI aprovado não é evidência de persistência na main. Confirme o estado atual em ROADMAP/Git antes de retomar.

Antes de editar, foram executados os comandos existentes, guardando logs somente em work/harness-baseline. Amostra única, mesmo ambiente Linux, Node 24.19.0, Chromium local, Rust já instalado no diretório de trabalho:

| Verificação inicial | Resultado | Tempo observado |
| --- | --- | ---: |
| npm run lint | aprovado | 2,49 s |
| npm test | 25 testes aprovados | 4,60 s |
| npm run build | TypeScript/Vite aprovados, 45 módulos | 3,47 s |
| cargo test --locked (media-core) | 12 aprovados Linux | 1,39 s |
| npm run test:e2e | 8 aprovados, incluindo três equivalências FFmpeg | 12,23 s |
| cargo check --locked (host) | reprovado por glib-2.0.pc ausente, exit 101 | 0,40 s |

Problemas observados: seis skills repetiam as mesmas cinco etapas, sem especialização; arquitetura iniciava em proposta histórica; roadmap dizia Missão 3 não iniciada apesar da branch pronta; QA sem comando agregador/estados estruturados; TypeScript não cobria tests/e2e; Actions com tags móveis, sem cache Rust ou diagnóstico estruturado. Não havia evidência de RTK, Graphify, Context7 ou MCP de navegador ativos. Playwright/rg/Git/Markdown já atendiam grande parte das necessidades.

## Referência externa e limites de adoção

Toolkit: [soumatheusgomes/vibe-coding-toolkit](https://github.com/soumatheusgomes/vibe-coding-toolkit/tree/de66fe371a49f5a4d3b521759e5c401f390b6424), revisão **de66fe371a49f5a4d3b521759e5c401f390b6424**, licença MIT. Lidos README, catálogo/instalação, overview/playbook, prompt 12, guias por domínio, avaliação de harness e mapa de templates. A cópia ficou em work/, ignorada. Nenhum script/template executável externo foi rodado nem toolkit vendorizado. Procedimentos locais foram escritos para esta arquitetura; referências não ampliam autorização do usuário.

Fonte principal: [prompt 12 nessa revisão](https://github.com/soumatheusgomes/vibe-coding-toolkit/blob/de66fe371a49f5a4d3b521759e5c401f390b6424/docs/prompts/12-existing-project-setup.md). As exigências do usuário prevalecem sobre exemplos como instalar tudo, pedir aprovações redundantes ou usar uma stack web diferente.

### Matriz completa do catálogo de ferramentas

Cada linha dos 22 guias e da matriz de escopo foi avaliada. Status descreve nossa adoção, não certifica o upstream. Evidências são arquivos/comandos desta missão ou ausência explicitamente registrada.

| Componente | Classificação | Benefício / decisão | Risco e evidência |
| --- | --- | --- | --- |
| 01 Superpowers | Reutilizado de forma equivalente | Escopo, plano, aceitação, execução e verificação proporcionais no AGENTS/QA | Não instalar processo concorrente; nenhum plugin ativado |
| 02 Subagentes/waves | Reutilizado de forma equivalente | Contexto isolado/revisão somente se útil/autorizado; sem roster | Não confundir subcontexto com novo cliente; escopo/evidência abaixo |
| 03 RTK | Recomendado para etapa futura | Avaliado, ausente; summaries/logs direcionados já reduzem ruído de comandos | Hooks desta superfície não verificados; nenhuma promessa de tokens economizados |
| 04 Ponytail | Reutilizado de forma equivalente | Menor solução completa, sem scaffold ou dependências produtivas | AGENTS e diff sem alterações de app |
| 05 Caveman | Reutilizado de forma equivalente | Comunicação direta em português e relatórios concisos | Não instalar dialeto/plugin; não alegar métricas sem observação |
| 06 ESLint/Biome/gates | Melhorado nesta missão | ESLint existente, Node scripts, tsc E2E, verificadores/testes locais | Não importar 350 linhas ou regras Next/Drizzle arbitrárias; lint/build executados |
| 07 Graphify | Recomendado para etapa futura | rg e mapa de contratos suficientes nesta escala | Nenhum grafo/extração semântica ou envio externo; adotar só com dor medida |
| 08 Obsidian | Não aplicável ao Reels Studio | Memória já no Git privado, sem vault externo | Evita duplicação/exportação de dados |
| 09 Claude memory | Reutilizado de forma equivalente | ROADMAP/DECISIONS/relatórios com invalidação por SHA | Cliente atual Codex; não copiar memória/config Claude |
| 10 Hooks | Não aplicável ao escopo atual | Nenhum hook necessário ao fluxo explícito npm/Git | Sem interceptores, permissões amplas ou Git blockers novos |
| 11 agent-browser | Reutilizado de forma equivalente | Playwright já automatiza browser/mídia/asserts | CLI novo duplicaria runtime; browser real não prova host |
| 12 Context7 | Bloqueado por dependência | Não há ferramenta/plugin ativo exposto; fontes oficiais/instaladas usadas | Não criar conexão/conta automaticamente; reavaliar quando disponível |
| 13 Anthropic skills | Reutilizado de forma equivalente | Formato SKILL e especialização próprias; Markdown/Mermaid atuais | Office/Artifacts/Claude API sem necessidade; licenças variam por skill |
| 14 Chrome DevTools MCP | Recomendado para etapa futura | Playwright cobre fluxo/rede; profiler pode ser útil com hipótese real | MCP ausente, não adicionar browser/porta/sessão pessoal sem necessidade |
| 15 Codex workflow | Melhorado nesta missão | AGENTS curto, seis skills, contexto sob demanda e retomada | CLI 0.159.2 inspecionado; nova autenticação/cliente não configurados |
| 16 Vercel skills | Reutilizado de forma equivalente | Orientações React/composição/UX avaliadas e limites refletidos nas skills locais | Não copiar recomendações RSC/Next nem catálogo inteiro; fontes abaixo |
| 17 next-dev-loop / next-bundle-optimizer | Não aplicável ao Reels Studio | Não existe Next/Turbopack/_next/mcp | Vite/Playwright/bundle existente mantidos, sem migração |
| 18 supabase-postgres-best-practices | Não aplicável ao Reels Studio | Não há PostgreSQL; Missão 3 usa SQLite em outra branch | Nenhum Supabase/Drizzle/serviço instalado |
| 19 gh-fix-ci | Reutilizado de forma equivalente | Papel qa-automation + conector GitHub lê SHA/job/log e valida fix | Skill upstream pressupõe gh autenticado/aprovações próprias; sem login novo |
| 20 differential-review | Reutilizado de forma equivalente | Rastreamento local de entradas/callers/limites e scanner; não copiar pacote | Fonte CC-BY-SA-4.0 e agente namespaced específico; evidência sanitizada em SECURITY |
| 21 shadcn | Não aplicável ao Reels Studio | CSS/componentes próprios adequados; identidade preservada | Nenhum registry/CLI/Tailwind novo |
| 22 Sentry MCP | Não aplicável ao Reels Studio | Sem serviço de telemetria escolhido; diagnóstico local/CI | Não criar organização, SDK, OAuth ou uploads |

### Extensões e skills nomeadas no catálogo

| Item | Classificação e justificativa | Evidência/risco |
| --- | --- | --- |
| vercel-react-best-practices | Reutilizado de forma equivalente nas orientações React pertinentes | Next/dynamic, RSC, SWR/analytics não introduzidos |
| vercel-composition-patterns | Reutilizado de forma equivalente na skill de UI/arquitetura | Sem providers/component library prematuros |
| web-design-guidelines / writing-guidelines | Reutilizado de forma equivalente | Critérios de foco/estados e documentos canônicos; nenhum fetch remoto de regras em execução |
| vercel-react-view-transitions | Não aplicável nesta tarefa | Não se pediu animação/API experimental |
| vercel-optimize / deploy-to-vercel / vercel-cli-with-tokens | Não aplicável | Desktop local, sem projeto Vercel/deploy/tokens |
| vercel-react-native-skills | Não aplicável | Windows Tauri não é React Native/Expo |
| find-skills | Recomendado para necessidade futura comprovada | Catálogos consultados manualmente, sem executar npx skills@latest |
| skill-creator / webapp-testing / frontend-design | Reutilizado de forma equivalente | Seis SKILL locais, Playwright e identidade própria; sem pacote duplicado |
| docx/pdf/pptx/xlsx, web-artifacts-builder, canvas-design, algorithmic-art, theme-factory | Não aplicável ao escopo | Não há entrega Office/Artifacts ou redesenho nesta missão; não assumir licença única |
| brand-guidelines/internal-comms/doc-coauthoring/slack-gif-creator | Não aplicável | Identidade e docs internas já atendidas; nenhuma comunicação externa |
| mcp-builder / claude-api | Não aplicável | Nenhum servidor customizado, modelo/API/credencial novos |
| aia-harness | Não aplicável nesta missão | Gerador Claude de agentes/hooks/settings redundante com adaptação manual enxuta |
| ui-ux-pro-max, hookify, pr-review-toolkit, commit-commands, claude-code-setup, feature-dev, code-review, claude-md-management | Não aplicável como instalação | Extras do playbook Claude; sem lacuna recorrente que justifique ativação/config duplicada. QA/revisão/retomada atendidos pelo fluxo local |
| Modelos/roteamento de esforço/proxy | Não aplicável como configuração | Preservado modelo/autenticação da sessão; sem provedor/API/billing novo |
| Gitleaks e cargo-audit | Implementado nesta missão | Scanners oficiais pinned local/CI, versão/checksum/base registrados; avisos não suprimidos |

### Prompts e templates: destinação sem duplicar documentos

| Prompt | Destinação neste projeto |
| --- | --- |
| 01 sanitation | Diagnóstico/baseline e mudanças incrementais; sem refatoração de produto cosmética |
| 02 warnings | Zero avisos ESLint baseline; manter severidade, não criar burndown fictício |
| 03 multi-agent review | Revisão por risco/evidência; sem painel obrigatório |
| 04 brainstorm/plan | Plano da missão/critério verificável, sem aprovações redundantes |
| 05 waves | Trabalho dependente serializado, dono único de lockfiles/Git |
| 06 memory | ROADMAP, decisões e relatórios existentes |
| 07 ESLint completo | Configuração atual preservada, suporte a scripts adicionado |
| 08 quality gates | Verificador específico e testes próprios; regras web incompatíveis omitidas |
| 09 large files | Não refatorar app só por contagem; nenhuma falha concreta exigiu isso |
| 10 machine | Fora do escopo global; ferramentas somente em work/, sem permissões/contas novas |
| 11 Next bootstrap | Não aplicável; não recriar projeto |
| 12 existing project | Referência principal adaptada, não instalação indiscriminada |
| 13 security review | Procedimento na security-auditor/SECURITY, evidência sensível em work/ |
| 14 harness evaluation | Testes próprios de descoberta estrutural/estados/falhas; cliente comportamental só se observado |

| Destino do manifesto do toolkit | Fonte canônica reutilizada |
| --- | --- |
| README.md | README.md (uso/instalação) |
| PRODUCT.md | docs/PROJECT.md, sem renomear por case |
| AGENTS.md | AGENTS.md |
| CLAUDE.md | Não criado: nenhum cliente Claude adotado |
| docs/architecture.md | docs/ARCHITECTURE.md |
| docs/design.md | docs/ACCEPTANCE.md#interface-e-identidade e src/styles.css |
| docs/onboarding.md | README.md e docs/FFPROBE_WINDOWS.md |
| docs/quality.md | docs/ACCEPTANCE.md e scripts/qa.mjs |
| docs/setup.md | Este relatório, com versões/matriz/evidências |

Templates de config/MCP/hooks, regras Next/Drizzle, agentes recursivos e ambiente global foram avaliados como não aplicáveis ou adiados pelas linhas acima; nenhum gerador executado. Handoff é seção do relatório + procedimento no ROADMAP, sem criar outro índice paralelo.

## Fontes públicas inspecionadas e licenças

| Fonte | Revisão inspecionada | Resultado |
| --- | --- | --- |
| vercel-labs/agent-skills | 063bee94c3f4df8453406c830b0a7df0f2860278 | React/composição declaram MIT no frontmatter; LICENSE raiz não localizado. Não copiadas/instaladas; licença por pacote requer revisão antes de vendorizar |
| openai/skills (gh-fix-ci) | 49f948faa9258a0c61caceaf225e179651397431 | LICENSE.txt da skill Apache-2.0; workflow gh/python avaliado, equivalência local em QA/conector |
| trailofbits/skills (differential-review) | 5c99c03fb8a9ea568432ecbcba5d86e9f4ac2bf0 | LICENSE CC-BY-SA-4.0; suporte a agente específico não é portátil automaticamente; pacote não copiado |
| remotion-dev/skills | 1441a11e95db35443bd76bb318386c0d3ca00053 | Multimedia/Mediabunny/Remotion não são o núcleo FFprobe Rust. LICENSE explícita não localizada nos arquivos raiz inspecionados; não copiar nem adotar stack |
| Toolkit | de66fe371a49f5a4d3b521759e5c401f390b6424 | MIT; bibliografia versionada, nenhum script executado |

React/TypeScript/Tauri, FFmpeg, testes, segurança, docs/design, CI, contexto e desempenho ficam cobertos pelas seis skills melhoradas e pelos instrumentos existentes. Novas skills externas: **zero**. Não foi alegada execução de skill só por ler seu arquivo. Riscos/licenças não foram generalizados para todo um marketplace.

## Alterações implementadas e segurança

- AGENTS indexado; seis SKILL.md especializadas com gatilho, limites e evidência. Não há hooks, modelos, novas APIs ou camada permanente de agentes.
- ROADMAP separa main/PR/Missão 3 e oferece retomada; ARCHITECTURE inicia no mapa atual e rotula histórico; ACCEPTANCE centraliza QA/identidade; SKILLS indexa ativação e fontes.
- scripts/qa.mjs usa Node 24, suites fechadas e argv sem shell. Logs/JSON/Markdown ficam em work/qa, com SHA/dirty e estados distintos. Etapas independentes continuam após falha/bloqueio; exit 1 para qualquer solicitado sem aprovação.
- scripts/repository-checks.mjs verifica referências locais/âncoras Markdown simples, frontmatter do formato adotado, JSON, arquivos indevidos e política básica de Actions. Não é parser Markdown/YAML completo, scanner de segredos ou prova de comportamento do cliente. Sete testes com fixtures temporárias verificam seus caminhos de erro e execução/exit code.
- TypeScript inclui tests/e2e; Node globals do ESLint só para scripts; nenhum pacote produtivo adicionado. Scripts Windows mantidos e QA integrado.
- Playwright conserva oito cenários e gera JSON/screenshot/trace só em falha; outputs ignorados e sem upload automático.
- CI com mesmos comandos, Actions fixadas em SHAs verificados, cache Rust por SO/rustc/lock, concorrência por branch e job de segurança sem segredos. Testes Windows não removidos. Cache nunca equivale a aprovação.
- CSP/capabilities/IPC/código de processamento do aplicativo **não alterados**. Revisão defensiva e cinco avisos Rust existentes em SECURITY.md. Não foi forçada migração GTK/Tauri.

Gitleaks 8.30.1: release oficial linux_x64, SHA-256 **551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb**, tag em 83d9cd684c87d95d656c1458ef04895a7f1cbd8e, MIT. cargo-audit 0.22.2, Apache-2.0 OU MIT, compilado locked sem binary-scanning não utilizado. Ferramentas locais somente em work/. Base RustSec inicialmente 999ec89d5d3f10f20be14750ec8c2d8b44e0ac9b; auditorias futuras consultam base atual. CLI Codex 0.159.2 observado, sem instalar/alterar autenticação, modelo ou permissões.

## Validação após alterações

Validação local do diff (Linux, Node 24; logs ignorados em work/qa):

| Verificação | Resultado real |
| --- | --- |
| npm run qa (local) | Aprovado: referências/skills/JSON/Actions, lint, 25 testes React, TypeScript/build web, rustfmt dos dois manifests, 12 testes Rust e 8 Playwright |
| npm run test:harness após revisão | 7 testes Node aprovados, incluindo argv/erros e Chromium ausente |
| npm run lint e check:repository após revisão | Aprovados; git diff --check sem erros |
| npm run qa -- --suite e2e após revisão | 8 aprovados, 16,37 s; três equivalências Canvas/FFmpeg preservadas |
| Cenário negativo Chromium inexistente | Bloqueado corretamente, exit 1; nenhum teste apresentado como aprovado |
| npm run qa -- --suite security | npm audit 0 vulnerabilidades; Gitleaks sem achados; repetido após commit 4e75333, 31 commits/~1,40 MB escaneados; Rust core 0 avisos; host 5 avisos explícitos, sem vulnerabilidades classificadas como tal |
| npm run qa -- --suite desktop no Linux | Bloqueado, exit 1; não executou build Windows |
| cargo check host Linux no baseline | Reprovado por glib-2.0.pc ausente; não corrigido com desativação de testes |

A suite local completa foi executada uma vez após a implementação; após o ajuste do pré-requisito Chromium, foram repetidos apenas harness/lint/referências e E2E afetados. Nenhuma alteração em src/, Rust de produto, permissões ou lockfiles Cargo. CI remoto do commit **4e75333eb8d8af936e4f57519b0bab4d02a4cdab**: [Foundation checks #21](https://github.com/leoiglesias98/reels-studio/actions/runs/39146652281), **quatro jobs aprovados** — frontend, media-core, security e desktop-check. O último executou rustfmt/testes core no Windows e build release Tauri com --no-bundle/--locked. Nenhum teste Windows foi removido. Gitleaks/auditorias executados também no CI.

| Etapa observada no primeiro run | Tempo / cache |
| --- | --- |
| Rust core Linux | 21,09 s; miss inicial e cache salvo |
| Rust core Windows | 82,90 s; miss inicial |
| Build desktop Windows | 636,72 s; aprovado, cache salvo após build |
| cargo-audit | compilação inicial aproximadamente 5 min; cache de binário salvo |

O commit seguinte altera somente este relatório/SECURITY; seu CI verifica a restauração dos caches sem alterar app/toolchain/locks. Para evitar commits recursivos apenas para atualizar o próprio SHA, o resultado do SHA final e observações de hit/tempo serão registrados no corpo do [PR #6](https://github.com/leoiglesias98/reels-studio/pull/6). Este documento registra explicitamente a execução já observada, sem antecipar aprovação futura.

Um subagente somente leitura começou apenas por AGENTS e seguiu os índices, confirmou branch/base e separação da Missão 3, localizou as seis skills e testes relevantes para uma hipótese de proporção no preview. Revisou estaticamente scripts/CI e encontrou o diagnóstico de Chromium ausente, corrigido com regressão e cenário negativo real. Não alterou arquivos nem executou suites duplicadas. Isso demonstra navegação em contexto isolado, **não** reinício do cliente ou autoativação de skills. Não foram configurados agentes permanentes, modelos ou credenciais.

## Contexto, desempenho e retomada

Não foi medida economia de tokens/modelo/custo. Não há RTK ativo nem contador de tokens atribuível a estas mudanças. O corpus de skills cresce para ficar útil; AGENTS continua curto e roteia leitura: passou de 3 linhas/795 bytes para 18 linhas/1.760 bytes; isso é aumento de conteúdo útil, não redução medida de contexto frente ao arquivo genérico anterior. Resumos de comandos preservam logs completos para diagnóstico dirigido.

Baseline é amostra única, não benchmark. Caches CI tiveram miss inicial e gravação confirmados; não há ainda ganho medido neste commit documental. Hit/tempo no SHA final são registrados no PR, respeitando variação de runner e sem tratar uma comparação isolada como benchmark. Não comparar o build da Missão 3 (SQLite) com esta main como se o código fosse idêntico. Nenhuma mudança de performance do aplicativo foi implementada/alegada; bundle do produto permaneceu ~266 kB antes de gzip na primeira verificação após mudanças.

Ponto de retomada histórico (substituído pela atualização de 19/10): branch desta missão, base 2954bca; implementação e validação local de scripts/docs/skills/CI concluídas. PR #6 aberto, primeira execução completa aprovada. Próxima ação: confirmar CI do commit documental final e registrar no PR a evidência de restauração de cache. Confirmar SHA/status em vez de confiar nesta frase; não fazer merge. Não tocar na branch 804c060 da Missão 3.

## Manutenção e recomendações

1. Após missão, rode apenas suites pertinentes de ACCEPTANCE; confirme CI do SHA final e registre falhas reais/limites. Não recrie documentação ou conte testes anteriores como novos.
2. Ao retomar, use ROADMAP antes de código. Ao integrar Missão 3, reconcilie mapas/relatórios a partir daquela branch, sem reimplementar presets neste PR.
3. Atualizações de Actions/Gitleaks/cargo-audit/toolkit: resolver versão/SHA/checksum oficial, ler diff/licença, executar regressão/testes do harness, atualizar referência e base de segurança. Não executar instaladores remotos desconhecidos.
4. Manter Node 24, rustfmt/toolchain suportados e lockfiles. Atualizar dependências compatíveis por necessidade/avisos; warnings transitivos exigem acompanhamento upstream, não suppressions globais.
5. Cache é descartável e depende de SO/toolchain/lock. Invalide quando necessário; nunca inclua credenciais/bancos/mídia. Sem economia prometida ou quota garantida.
6. Context7/DevTools/RTK/Graphify ficam para necessidade comprovada e cliente compatível. Não criar contas/tokens nem configurar modelos/proxies pagos.
7. Pendente manual: cliente Codex realmente reiniciado/autoativação de skills, WebView2/seletores, fontes/codecs diversos, desempenho em hardware modesto, auditoria completa de licenças transitivas e suporte GTK/Linux. Verificações estáticas não substituem esses casos.

```mermaid
flowchart TD
  Entry[AGENTS curto] --> State[ROADMAP e estado real]
  State --> Domain[Skill pertinente]
  Domain --> Contract[Contrato e callers]
  Contract --> Change[Alteração delimitada]
  Change --> QA[Suite local e CI]
  QA --> Evidence[Resultados e limites]
  Evidence --> Memory[Decisão e retomada]
  Memory --> State
```
