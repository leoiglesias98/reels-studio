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
