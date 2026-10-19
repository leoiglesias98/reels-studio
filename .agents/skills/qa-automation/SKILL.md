---
name: qa-automation
description: Acione para planejar validação, reproduzir falhas, criar regressões ou concluir qualquer alteração de código, configuração ou tooling.
---

# qa-automation

## Quando usar

Acione para planejar validação, reproduzir falhas, criar regressões ou concluir qualquer alteração de código, configuração ou tooling. As regras comuns permanecem em [AGENTS.md](../../../AGENTS.md); abra apenas referências pertinentes.

## Procedimento

- Consulte [QA canônico](../../../docs/ACCEPTANCE.md). Escolha suites por camada; não rode o conjunto inteiro repetidamente sem mudança/falha que justifique.
- Antes da correção, reproduza o erro com fixture sintética quando viável. Teste comportamento/falha real, não detalhes internos que apenas repetem a implementação.
- npm run qa executa harness/web, Rust e Playwright. Perfis web/rust/e2e/desktop/security são independentes; pré-requisito ausente deve aparecer bloqueado, nunca aprovado.
- React/Vitest verifica estado/validação; Rust media-core verifica arquivos/FFprobe e transações SQLite reais isoladas; Playwright verifica browser e IPC simulado. Build Tauri Windows é outra evidência; seletores/WebView2 precisam de aceitação nativa.
- Vídeos/logos de teste devem ser gerados localmente e limpos apenas no diretório temporário próprio. Não use dados pessoais nem altere arquivos originais.
- Em CI: identifique SHA/run/job/primeiro erro útil, corrija a causa no menor escopo e confirme a nova execução. Use o conector disponível ou gh autenticado; não crie credenciais para contornar bloqueio.
- Informe totais reais, exit codes e limitações. Logs em work/qa são privados; resumo e cabeçalhos de erro são sanitizados. Falhas precisam de local/asserção ou erro útil no stdout do CI, sem depender de arquivos que desaparecem com o runner; não publique DOM, anexos ou dumps brutos. Não declare E2E desktop por mock/compilação.
- Este é um papel de QA reproduzível, não obrigação de criar outro agente. Se houver delegação autorizada, revisão isolada deve ser somente leitura e ter escopo/saída definidos.

## Evidência de conclusão

Relatório distingue passed/failed/blocked/not_run, regressão pertinente passa, resultado remoto refere-se ao SHA correto. Screenshots sintéticos e diferenças conhecidas identificados.
