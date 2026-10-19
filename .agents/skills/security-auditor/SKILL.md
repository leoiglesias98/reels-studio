---
name: security-auditor
description: Acione ao alterar IPC, CSP, capability, arquivos/paths, subprocessos, persistência, dependências, CI ou investigar um risco concreto.
---

# security-auditor

## Quando usar

Acione ao alterar IPC, CSP, capability, arquivos/paths, subprocessos, persistência, dependências, CI ou investigar um risco concreto. As regras comuns permanecem em [AGENTS.md](../../../AGENTS.md); abra apenas referências pertinentes.

## Procedimento

- Leia [fronteiras e limites](../../../docs/SECURITY.md). Defina range/base/head e inclua dirty/untracked pertinentes; não apague trabalho ou troque branch para revisar.
- Siga dado não confiável → autorização/validação → operação sensível. Inspecione callers, história e testes antes de afirmar vulnerabilidade.
- Tauri: comandos conhecidos, origem local, capability mínima e CSP sem wildcard/unsafe-eval ou novas origens sem motivo. Não exponha shell/SQL/filesystem genéricos.
- Arquivos: seletor backend, canonicalização, extensão/cabeçalho, links, limites, fingerprint/revalidação; IDs no frontend. Mtime não é hash; registre a janela residual real.
- Processos: executável de origem confiável, argv separado, protocolos permitidos, timeout/saída limitada, sem interpolação de shell. Não execute scripts de referências externas.
- CI: Actions fixadas por SHA, contents: read, sem pull_request_target/segredos, caches sem credenciais/dados pessoais e sem publicação automática de logs brutos/mídia.
- npm run qa -- --suite security utiliza scanners instalados. Auditoria de dependências, Gitleaks e revisão manual são evidências diferentes; falha de rede não prova segurança.
- Relate hipótese vs falha confirmada vs hardening, caminho alcançável, impacto, contraprova e validação. Evidência sensível fica em work/ fora do Git; versão pública apenas sanitizada.
- Correções pequenas autorizadas não devem mudar funções do produto. Falhas que exigem migração/destruição/custo ficam com proposta e bloqueio, enquanto o trabalho independente continua.

## Evidência de conclusão

Riscos sustentados por código/execução, mudanças mínimas verificadas, achados sensíveis não publicados, scanners/range/limites registrados. Ausência de achados não é garantia absoluta.
