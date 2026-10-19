# Validação das seis skills

Verificadas as seis pastas em `.agents/skills`: todas contêm `SKILL.md` legível, frontmatter com `name` e `description`, e processo de cinco passos compatível com AGENTS.md. São instruções textuais, sem ferramentas executáveis ou testes próprios. Não exigem delegação nem aprovação adicional. A validação não comprova qualidade de implementações futuras.

| Skill | Aplicação nesta missão | Uso nas próximas missões |
| --- | --- | --- |
| architecture-guardian | Separação React/host nativo; sem processamento prematuro | Revisar IPC, SQLite e fila local |
| ui-ux-designer | Quatro áreas, foco, navegação por teclado, estados honestos | Fluxos de importação, prévia e edição |
| security-auditor | Capability vazia, CSP, loopback e ausência de shell | Validar paths, binários, licenças e segredos |
| qa-automation | Vitest, smoke web e CI sem segredos | Mídia sintética, ffprobe e testes desktop Windows |
| project-memory | Decisões, arquitetura, relatório e README | Registrar decisões e critérios a cada missão |
| video-processing | Revisada; processamento não implementado nesta missão | FFprobe na Missão 1; FFmpeg e validação de exportação posteriormente |

As seis compartilham um processo genérico; ainda não especificam casos de teste ou modelos de ameaça detalhados. Cada missão deve concretizar seus critérios verificáveis. Não houve avanço para a Missão 1.

## Aplicação na Missão 1

| Skill | Evidência concreta |
| --- | --- |
| architecture-guardian | media-core independente, fronteira de IPC por ID, sem persistência/fila prematuras |
| ui-ux-designer | biblioteca responsiva, busca, status, paginação, progresso real e erros por arquivo |
| security-auditor | seletor backend, canonicalização, ACL app-scoped, leitura limitada, subprocesso sem shell e CSP |
| qa-automation | testes de estado/UI, contrato IPC no Playwright e núcleo com FFprobe real e mídia sintética |
| project-memory | README, arquitetura, decisões, segurança, roadmap, instruções FFprobe e relatório da missão |
| video-processing | parsing FFprobe (rotação/SAR/FPS/áudio), timeout e protocolos limitados; sem renderização nesta missão |

## Aplicação na Missão 2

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
