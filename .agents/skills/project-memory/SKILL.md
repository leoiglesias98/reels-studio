---
name: project-memory
description: Acione ao iniciar, retomar ou encerrar uma missão, mudar arquitetura ou descobrir uma solução recorrente que outras sessões precisarão recuperar.
---

# project-memory

## Quando usar

Acione ao iniciar, retomar ou encerrar uma missão, mudar arquitetura ou descobrir uma solução recorrente que outras sessões precisarão recuperar. As regras comuns permanecem em [AGENTS.md](../../../AGENTS.md); abra apenas referências pertinentes.

## Procedimento

- Comece pela [retomada](../../../docs/ROADMAP.md#retomada-de-tarefas). Confira checkout, diff, SHA e processos; um resumo não prova o estado atual.
- Use docs/PROJECT.md para visão; ARCHITECTURE.md para estado implementado; DECISIONS.md para decisões; ROADMAP.md para integração e próximo passo; relatório da missão para evidências.
- Reutilize fontes canônicas e links. Não crie outro PRODUCT/quality/setup se há equivalente. Histórico precisa de rótulo; fato antigo não pode parecer estado atual.
- Atualize o ponto de retomada com branch/base, escopo concluído, testes reais, bloqueios e próxima ação verificável. Não salve transcrições extensas.
- Não retenha paths pessoais, nomes de mídia real, tokens, bancos, logs brutos ou dados de usuários. Use exemplos sintéticos e links do PR/CI autorizados.
- Rode npm run check:repository para links/metadados. O carregador do Codex depende do cliente: presença no disco não comprova ativação numa sessão nova.
- Meça bytes/tempo apenas quando houver método e baseline. Não converta palavras em alegação de economia de tokens.

## Evidência de conclusão

Um leitor sem a conversa localiza estado, decisão, evidência e próximo passo pelas referências. Duplicações/suposições removidas; links verificados; fatos pendentes rotulados.
