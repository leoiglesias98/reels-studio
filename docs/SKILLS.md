# Skills especializadas e carregamento sob demanda

As seis skills canônicas estão em .agents/skills/NOME/SKILL.md. Nomes foram preservados; cada arquivo tem name/description, gatilho, procedimento por domínio e evidência esperada. Leia uma skill quando o tipo de alteração pedir, não todas a cada missão. Regras comuns ficam em AGENTS.md.

| Skill | Ativar quando | Referências principais | Saída verificável |
| --- | --- | --- | --- |
| [architecture-guardian](../.agents/skills/architecture-guardian/SKILL.md) | Contratos, IPC, dependências, persistência ou limites de camadas | ARCHITECTURE, DECISIONS, contrato afetado | Fronteiras/callers, decisão proporcional e testes de contrato |
| [project-memory](../.agents/skills/project-memory/SKILL.md) | Iniciar/retomar/encerrar, decisão durável ou problema recorrente | ROADMAP/retomada, relatório, DECISIONS | Estado confirmado, fontes canônicas e próximo passo |
| [qa-automation](../.agents/skills/qa-automation/SKILL.md) | Verificação, reprodução, regressão e conclusão | ACCEPTANCE, scripts/qa, CI | Resultado por camada, SHA/run e bloqueios reais |
| [security-auditor](../.agents/skills/security-auditor/SKILL.md) | Paths, IPC/CSP, subprocessos, dados, CI e dependências | SECURITY e callers sensíveis | Risco com evidência/contraprova, scanners/range e limites |
| [ui-ux-designer](../.agents/skills/ui-ux-designer/SKILL.md) | React/TypeScript de interface, fluxo, preview e acessibilidade | ACCEPTANCE/identidade, src/styles.css | Fluxo/teclado/erros e captura sintética pertinente |
| [video-processing](../.agents/skills/video-processing/SKILL.md) | FFprobe/FFmpeg, metadados, geometrias e formatos | EDITOR_MODEL, FFPROBE_WINDOWS, core/scene | Casos sintéticos, recursos preservados e limites medidos |

## Auditoria e compatibilidade

Antes da missão extra, as seis SKILL.md repetiam o mesmo processo genérico de cinco passos, sem critérios de ativação técnicos. Eram legíveis/compatíveis com o formato Codex, mas quase intercambiáveis. Agora há distinção de responsabilidade, caminhos portáteis e critérios de conclusão; nenhum novo pacote/skill foi instalado.

Sobreposições intencionais: QA executa/relata verificações; segurança analisa ameaças; arquitetura decide fronteiras; memória registra fatos. UI e vídeo se encontram no preview: UI cuida de interação/estados e vídeo da geometria/equivalência. Não duplique relatórios ou crie roster permanente de agentes.

`npm run check:repository` valida o subconjunto de frontmatter usado aqui, nome/pasta, seções, links locais/âncoras, JSON e regras de publicação/Actions. Os testes do harness usam diretórios temporários isolados, sem histórico de chat. Isso prova descoberta estrutural pelo verificador, **não** ativação automática pelo Codex. Um smoke de navegação em subagente somente leitura, partindo de AGENTS sem histórico, localizou as skills e contratos; detalhes no relatório da otimização. Isso não demonstra autoativação. O CLI Codex está disponível, mas uma nova sessão autenticada/modelo e seu carregamento real não foram iniciados/observados nesta tarefa; siga ACCEPTANCE.md para essa verificação manual, sem criar API, chaves ou alterar permissões.

## Aplicação na Missão 2 (histórico)

| Skill | Evidência |
| --- | --- |
| architecture-guardian | modelo/scene/painter/history separados; nenhuma implementação prematura de renderização/presets |
| ui-ux-designer | painéis de ajustes, preview central, seleção de lote, modos Em edição/Aplicado e guias aproximadas |
| security-auditor | comando de imagem por seletor, limites de raster, catálogo por ID, CSP local e dados de composição validados |
| qa-automation | preservação dos testes anteriores, regressão StrictMode, testes de lote/histórico e Playwright/equivalência |
| project-memory | decisões, arquitetura, segurança, roadmap, especificação do modelo, relatório e screenshot não sensível |
| video-processing | geometria reproduzível e comparação Canvas/FFmpeg com limites explícitos de texto/cor/decodificação |

## Aplicação na Missão 3

As seis SKILL.md foram relidas e permanecem legíveis/compatíveis. Nenhuma exige delegação ou aprovação extra.

| Skill | Evidência concreta |
| --- | --- |
| architecture-guardian | armazenamento isolado no núcleo, adaptador Tauri, modelo v1 preservado e migrações versionadas |
| ui-ux-designer | biblioteca recolhível, busca/páginas, preview antes de aplicar, diálogos de confirmação e status real de sessão |
| security-auditor | SQL parametrizado, IPC sem paths, validação dupla, BLOBs raster revalidados e exclusão de bancos/sidecars do Git |
| qa-automation | bancos temporários reais, reabertura/migração/falhas, testes React e Playwright com comparação exata do caso sintético salvo |
| project-memory | decisões, instruções de recuperação, arquitetura/segurança/roadmap, relatório e screenshot sintético |
| video-processing | configuração de enquadramento/texto/logo preservada, geometria/FFmpeg de referência mantidos; nenhuma renderização antecipada |

As aplicações anteriores permanecem nos relatórios [Missão 1](MISSION_1_REPORT.md) e [Missão 2](MISSION_2_REPORT.md). A Missão 3 está integrada e tem [relatório](MISSION_3_REPORT.md) e [contrato de persistência](PERSISTENCE.md) próprios, preservados nesta integração. Matriz de fontes públicas/licenças e decisões de não instalação: [relatório da otimização](HARNESS_OPTIMIZATION_REPORT.md).

## Manutenção

Alterar apenas a skill responsável pela regra recorrente. Atualizar name/description somente com necessidade; referências devem continuar relativas ao repositório. Novas skills exigem lacuna recorrente comprovada, revisão de origem/licença, benefício e ausência de duplicação. Presença em marketplace, popularidade ou promessa de economia não bastam. Fontes externas são referências, não autorização para executar scripts, mudar stack, publicar ou delegar.

## Aplicação na Missão 4

As seis skills foram relidas conforme pedido; não exigem delegação/aprovação extra. Architecture-guardian orientou separação render/output/queue/IPC e banco independente; video-processing orientou perfil, geometria e testes do MP4 real; security-auditor orientou argv, grants de destino, proteção de fontes, cancelamento e revisão de dependências. UI-ux-designer orientou seleção compartilhada/diálogo/fila responsiva; qa-automation preservou regressões e harness com renderer real e CI Windows; project-memory atualizou estado d30b614, decisões, contrato e [relatório](MISSION_4_REPORT.md). A restrição antiga de renderização na missão de harness foi substituída pelo escopo explicitamente autorizado da Missão 4 na skill video-processing, sem ampliar para Missão 5.

## Aplicação na Missão 5

As seis skills locais foram lidas por exigência da missão: architecture-guardian
orientou separação modelo/layout/gesto/renderer e compatibilidade JSON; video-processing
orientou métricas/fontes comuns e casos MP4 reais; ui-ux-designer orientou contexto,
ponteiro/teclado e prévia sem recargas; security-auditor verificou enum IPC/fontes
embarcadas e cancelamento sem paths; qa-automation manteve regressões/Windows e
bancos sintéticos; project-memory registrou PR #8 ainda aberto, relato do
proprietário separado dos testes do agente e retomada em MISSION_5_REPORT.md.
Nenhuma skill requer permissão adicional ou autoriza merge/release/Missão 6.

## Aplicação na Missão 6

As seis skills locais foram lidas: architecture-guardian orienta Composition v3
compatível e planos raster; video-processing verifica contain/cover/custom e
ordem Canvas/FFmpeg; ui-ux-designer orienta tokens/fluxos/contexto/teclado;
qa-automation preserva a regressão e amplia mídia sintética; security-auditor
confere fronteiras/flags/CI e recursos; project-memory registra main ff34776,
relato do proprietário, decisões e [resultados/retomada](MISSION_6_REPORT.md).
Regras históricas de ordem fixa/quatro áreas são atualizadas para o escopo
explicitamente autorizado, sem bibliotecas de produto novas ou delegação.

## Aplicação na Missão 7

As seis skills canônicas foram lidas: arquitetura orientou v4 compatível e
consultas globais; interface orientou Studio/camadas/filtros/fontes; vídeo
orientou clipping e equivalência de TTFs/MP4; segurança verificou licenças,
RFNs, paths/tokens e pacote; QA manteve regressões e ampliou casos sintéticos;
memória confirmou PR #10 integrado e registra resultados no
[relatório M7](MISSION_7_REPORT.md). Sem delegação ou instalação de skill externa.

## Aplicação na Missão 8

UI orientou reorganização estrutural e revisão comparativa das cinco áreas;
QA manteve regressões, teclado, larguras e equivalência; segurança revisou
fronteiras e pacote; memória confirmou PR #11 integrado e atualizou a retomada.
Architecture-guardian foi consultada para confirmar a ausência de mudança de
contratos; não houve alteração de motor que exigisse video-processing, mas
suas regressões sintéticas continuam obrigatórias. UI recebe referência ao
[sistema visual](VISUAL_SYSTEM.md), sem instalar skills ou delegar trabalho.

## Continuação 8B

As seis skills existentes foram consultadas, sem instalação ou delegação: UI
orientou diagnóstico/plano antes de implementar e sistema 3.1; arquitetura separou
preferências do contrato de edição; vídeo orientou preservar renderer e avaliar
fundos; segurança validou esquema/chave e fronteiras; QA ampliou persistência,
resize/foco/DPR e preservou equivalência; memória registra o mesmo PR e limites.
Não houve lacuna que justificasse skill nova. UI recebe critérios recorrentes de
estabilidade de canvas e controles de layout no sistema visual canônico.

## Continuação 8C

As seis skills foram lidas: UI orientou confronto com o painel anexado e capturas
reais; QA ampliou fixtures/teclado/DPI/cache e regressão; arquitetura isolou o
comando/thumbnail sem tocar bancos/renderer; vídeo verificou SAR e quadros reais;
segurança revisou autorização/limites/CSP/Blob; memória mantém estado no mesmo PR.
A lacuna comprovada de revisão de CSS herdado e controles escondidos atualiza
somente ui-ux-designer, sem skill externa ou delegação. [Evidências](MISSION_8C_VISUAL_AUDIT.md).
