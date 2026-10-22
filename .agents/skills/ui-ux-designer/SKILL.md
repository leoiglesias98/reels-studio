---
name: ui-ux-designer
description: Acione ao criar ou revisar interface React, componentes, navegação, formulários, prévia visual, responsividade ou acessibilidade.
---

# ui-ux-designer

## Quando usar

Acione ao criar ou revisar interface React, componentes, navegação, formulários, prévia visual, responsividade ou acessibilidade. As regras comuns permanecem em [AGENTS.md](../../../AGENTS.md); abra apenas referências pertinentes.

## Procedimento

- Preserve src/styles.css, marca lavanda/grafite, áreas funcionais (incluindo Modelos) e componentes existentes. O redesign autorizado na Missão 6 usa tokens no mesmo CSS, sem outra stack. [Critérios visuais](../../../docs/ACCEPTANCE.md#interface-e-identidade) orientam revisão; não inicialize outro design system.
- Hierarquia: ação principal clara, secundárias discretas, agrupamento por tarefa e estados loading/empty/error reais. Rótulos em português, sem detalhes internos inúteis ao usuário.
- React/TypeScript: estado derivado simples não precisa de effect; efeitos precisam de cleanup e regressão StrictMode. Separe lógica testável de apresentação; não crie providers/abstrações antes da necessidade.
- Acessibilidade: nomes acessíveis estáveis, labels, foco visível, tabulação, modal/escape quando houver, contraste e janela estreita sem overflow. Desabilitado deve corresponder a indisponibilidade real.
- Preview: proporção correta, nenhuma distorção ou mídia fictícia; aviso para fonte/logo/vídeo ausente. Guias de redes são aproximadas. Painter/scene não são CSS decorativo.
- Evite reler/recarregar vídeo em cada controle. Meça renderizações, frames, bytes ou latência antes de otimizar; recomendações Next/RSC não se aplicam automaticamente ao Vite/Tauri.
- Em redesign autorizado, use [direção visual](../../../docs/VISUAL_SYSTEM.md): comparar as cinco telas com mesmo lote/viewport, revisar hierarquia e excesso de controles, distinguir capas ilustrativas de prévias reais. Recolher ajuda/metadados não deve esconder erros ou retirar operações. Sem blur/animação contínua; manter fonte/ícones locais e reduced-motion.
- Workspace adaptável: preferências só de apresentação, esquema/chave próprios; não desmontar player ao recolher. Resize confirma uma vez por gesto, tem Escape/teclado/alternativa numérica; reservar feedback para não deslocar o canvas. Testar fechamento de menus, foco, reabertura e viewport/DPR sem afirmar validação nativa Windows.
- Auditoria com referência: confirme quais arquivos foram efetivamente fornecidos e inspecionados; não alegue abrir ZIP/PNG/guia ausentes. Compare cinco telas com lote/viewport conhecidos, antes/depois reais e métricas de área/overflow. Após trocar glyph por thumbnail, confira flex/grid e regras herdadas mais específicas. Teste controles movidos abrindo seus menus, Escape e foco restaurado; screenshot bonito não prova handler real. Não edite módulos/CSS durante Playwright ativo (HMR invalida a evidência).
- Execute React e Playwright pertinentes; compare captura sintética existente quando houver alteração visual. Screenshots não comprovam acessibilidade ou host Windows por si só.

## Evidência de conclusão

Fluxo principal e erros funcionam com teclado/janela estreita, estados honestos e estilo preservado. Registre testes/captura e o que requer validação manual; não afirme performance sem medição.
