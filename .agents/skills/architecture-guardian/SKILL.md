---
name: architecture-guardian
description: Acione ao mudar contratos React/Tauri/Rust, modelos serializados, dependências, persistência ou limites entre camadas.
---

# architecture-guardian

## Quando usar

Acione ao mudar contratos React/Tauri/Rust, modelos serializados, dependências, persistência ou limites entre camadas. As regras comuns permanecem em [AGENTS.md](../../../AGENTS.md); abra apenas referências pertinentes.

## Procedimento

- Leia [arquitetura](../../../docs/ARCHITECTURE.md), o contrato afetado e seus consumidores. Não transforme esta skill em uma revisão visual.
- Mapeie entrada → validação → estado → efeito nativo. React apresenta/coordena; o host autoriza arquivos; media-core concentra lógica testável sem GTK.
- Mantenha Composition/model, scene, painter e futuro processamento separados. Examine src/editor/model.ts e docs/EDITOR_MODEL.md quando o contrato visual mudar.
- Para IPC: compare src-tauri/build.rs, permissões, capability, handler e cliente. Dependência usada no host deve estar no seu Cargo.toml, não apenas transitivamente no núcleo.
- Dependência nova exige necessidade, licença, efeito nos dois lockfiles e alternativa existente. Não adote outra stack para seguir um exemplo externo.
- Persistência da Missão 3 já integrada: consulte docs/PERSISTENCE.md e os validadores/consumidores antes de alterar esquema, BLOBs ou restauração. Preserve migrações, revisão otimista e checkpoint; fila/exportação exigem missão autorizada. Confirme sempre a integração pelo Git.
- Registre decisões duráveis em docs/DECISIONS.md, sem copiar todo o código para a memória.

## Evidência de conclusão

Contrato/callers identificados, decisão e alternativas proporcionais, testes da fronteira executados ou bloqueio explícito. Layout e cores pertencem à ui-ux-designer; riscos adversariais à security-auditor.
