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

As aplicações anteriores permanecem nos relatórios [Missão 1](MISSION_1_REPORT.md) e [Missão 2](MISSION_2_REPORT.md). A Missão 3 tem documentação própria na sua branch/PR, não deve ser recriada aqui. Matriz de fontes públicas/licenças e decisões de não instalação: [relatório da otimização](HARNESS_OPTIMIZATION_REPORT.md).

## Manutenção

Alterar apenas a skill responsável pela regra recorrente. Atualizar name/description somente com necessidade; referências devem continuar relativas ao repositório. Novas skills exigem lacuna recorrente comprovada, revisão de origem/licença, benefício e ausência de duplicação. Presença em marketplace, popularidade ou promessa de economia não bastam. Fontes externas são referências, não autorização para executar scripts, mudar stack, publicar ou delegar.
