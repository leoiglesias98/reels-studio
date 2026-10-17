# Regras de segurança
1. Repositório privado; segredos em armazenamento seguro do sistema, nunca no Git.
2. Não versionar vídeos, miniaturas privadas, bancos, logs sensíveis, backups, chaves ou arquivos .env.
3. Tauri: privilégios mínimos, IPC explícito, sem shell arbitrário, sem servidor público ou porta 0.0.0.0 por padrão.
4. Validar extensões, cabeçalhos, tamanhos, nomes e caminhos; impedir traversal e gravação fora do diretório autorizado.
5. FFmpeg: argumentos parametrizados sem concatenação de shell; binário de fonte e licença verificadas.
6. Revisar dependências, licenças, avisos de segurança e Gitleaks; CI sem segredos para projetos locais.
7. Exportação remove metadados opcionais sem afirmar que isso evita reconhecimento ou concede direitos autorais.
8. Backup/restauração com validação e sem apagar dados sem confirmação.

## Estado na Missão 0

Sem plugins de shell, filesystem, HTTP ou abertura de URLs. Sem comandos IPC próprios. CSP de produção limita recursos à origem local e o canal interno do Tauri, bloqueando objetos, frames e formulários. O servidor Vite só escuta loopback e não deve ser usado para distribuição.

Validação de arquivos/paths não foi implementada porque não há importação ou escrita. Na Missão 1 será obrigatória antes de expor qualquer comando: autorização de diretório, canonicalização, traversal, links simbólicos, extensão/cabeçalho/tamanho e argumentos parametrizados. Nenhuma mídia privada é necessária para os testes atuais.

CI com `contents: read`, sem segredos, releases ou uploads. Actions referenciadas por versão principal exigem revisão e fixação por SHA antes de distribuição. Auditoria npm não substitui revisão de licenças, Gitleaks ou análise Rust.
