# Estado das missões e continuidade

## Estado verificado

Main sincronizada para o teste Windows: `dc2abde1d1d3fa3b50ebf52eb6783fdc99f4e77a`, com Missões 0–4 e harness integrados. Revisão em 2026-10-19. Ajustes de distribuição estão em `codex/distribuicao-windows-teste`; confira Git/PR antes de retomar.

| Trabalho | Estado observado | Evidência / próximo passo |
| --- | --- | --- |
| Missão 0 — fundação | Integrada | [Relatório](MISSION_0_REPORT.md), PR #2 |
| Missão 1 — importação/análise | Integrada | [Relatório](MISSION_1_REPORT.md), PR #3 |
| Missão 2 — editor visual | Integrada | [Relatório](MISSION_2_REPORT.md), [contrato visual](EDITOR_MODEL.md), PR #4 |
| Missão 3 — modelos/SQLite | Integrada | [PR #5](https://github.com/leoiglesias98/reels-studio/pull/5), main e3dcad2; [relatório](MISSION_3_REPORT.md) e [persistência/recuperação](PERSISTENCE.md). CRUD/busca de modelos, PNG/JPEG incorporados, SQLite versionado/transacional e restauração da sessão preservados |
| Missão extra — harness | Integrada na main d30b614, preservando a Missão 3 | [Relatório e retomada desta missão](HARNESS_OPTIMIZATION_REPORT.md) |
| Missão 4 — fila/exportação | Integrada, main dc2abde; [PR #7](https://github.com/leoiglesias98/reels-studio/pull/7) | [Contrato](EXPORT.md), [relatório histórico](MISSION_4_REPORT.md). Validação manual no PC do proprietário pendente |
| Primeiro teste Windows | Preparação em branch/PR de distribuição | [Guia](WINDOWS_TEST_GUIDE.md), [build, CI e retomada](WINDOWS_TEST_BUILD_REPORT.md); não é a Missão 5 |
| Missão 5 | Não iniciada | Fora do escopo desta entrega |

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

0. Fundação; 1. importação e análise; 2. editor e prévia; 3. modelos reutilizáveis; 4. fila/exportação/recuperação; 5. desempenho/empacotamento amplo; 6. publicações por APIs oficiais após MVP. Novas funcionalidades exigem missão própria. O pacote privado de teste atual é um ajuste de distribuição autorizado, sem iniciar a Missão 5 nem alterar o produto.
