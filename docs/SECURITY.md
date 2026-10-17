# Regras de segurança
1. Repositório privado; segredos em armazenamento seguro do sistema, nunca no Git.
2. Não versionar vídeos, miniaturas privadas, bancos, logs sensíveis, backups, chaves ou arquivos .env.
3. Tauri: privilégios mínimos, IPC explícito, sem shell arbitrário, sem servidor público ou porta 0.0.0.0 por padrão.
4. Validar extensões, cabeçalhos, tamanhos, nomes e caminhos; impedir traversal e gravação fora do diretório autorizado.
5. FFmpeg: argumentos parametrizados sem concatenação de shell; binário de fonte e licença verificadas.
6. Revisar dependências, licenças, avisos de segurança e Gitleaks; CI sem segredos para projetos locais.
7. Exportação remove metadados opcionais sem afirmar que isso evita reconhecimento ou concede direitos autorais.
8. Backup/restauração com validação e sem apagar dados sem confirmação.
