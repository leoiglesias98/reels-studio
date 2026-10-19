# Estado das missões e continuidade

## Estado verificado

Na atualização do PR #6, a main está em `e3dcad262f80db4b3f2749b928ea8ff5c3cd1bcc`, com a Missão 3 integrada pelo PR #5. Data de revisão: 2026-10-19. Sempre confira Git/PR antes de retomar; esta tabela é uma evidência datada, não sincronização automática.

| Trabalho | Estado observado | Evidência / próximo passo |
| --- | --- | --- |
| Missão 0 — fundação | Integrada | [Relatório](MISSION_0_REPORT.md), PR #2 |
| Missão 1 — importação/análise | Integrada | [Relatório](MISSION_1_REPORT.md), PR #3 |
| Missão 2 — editor visual | Integrada | [Relatório](MISSION_2_REPORT.md), [contrato visual](EDITOR_MODEL.md), PR #4 |
| Missão 3 — modelos/SQLite | Integrada | [PR #5](https://github.com/leoiglesias98/reels-studio/pull/5), main e3dcad2; [relatório](MISSION_3_REPORT.md) e [persistência/recuperação](PERSISTENCE.md). CRUD/busca de modelos, PNG/JPEG incorporados, SQLite versionado/transacional e restauração da sessão preservados |
| Missão extra — harness | PR #6 em revisão, atualizado com a Missão 3 | [Relatório e retomada desta missão](HARNESS_OPTIMIZATION_REPORT.md) |
| Missão 4 — fila/exportação | Não iniciada por esta missão | Exige instrução explícita; não iniciada na resolução do PR #6 |

## Retomada de tarefas

1. Leia AGENTS.md e esta tabela. Rode `git status --short`, `git branch --show-current`, `git log -3 --oneline`. Registre SHA e alterações alheias antes de editar.
2. Consulte o PR/branch e o relatório da tarefa, com ferramentas autorizadas. Confirme base/head/estado; main, branch de trabalho e conversa podem divergir. Não faça merge só para atualizar memória.
3. Localize o contrato pelo mapa de ARCHITECTURE.md e o domínio em SKILLS.md. Abra somente os documentos e callers necessários. Histórico antigo não é uma instrução atual.
4. Confira processos/portas/outputs próprios antes de repetir testes. Não mate processos ou apague dados cuja origem desconhece. Reproduza a falha quando viável.
5. Escolha suite em ACCEPTANCE.md, critérios e próximo passo. Bloqueio em uma integração não impede trabalho independente autorizado.
6. Ao interromper, atualize o ponto de retomada do relatório da missão. Ao integrar, atualize esta tabela e o mapa atual; preserve evidências históricas com seus SHAs.

### Registro mínimo de retomada

No relatório existente da tarefa, mantenha: objetivo/escopo; branch/base/head; arquivos ou contratos alterados; conclusões verificadas; comandos e resultados reais; bloqueio/causa; **próxima ação executável**. Inclua PR/run quando disponíveis. Não retenha transcrições, caminhos pessoais, tokens, bancos, mídia real ou logs brutos. A retomada deve confirmar o estado, não confiar cegamente no registro.

## Direção do produto

0. Fundação; 1. importação e análise; 2. editor e prévia; 3. modelos reutilizáveis; 4. fila/exportação/recuperação; 5. desempenho/empacotamento; 6. publicações por APIs oficiais após MVP. Novas funcionalidades exigem missão própria. Esta missão extra não inicia renderização nem altera o produto.
