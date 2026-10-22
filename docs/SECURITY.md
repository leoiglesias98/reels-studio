# Regras de segurança

## Pacote privado de teste Windows

Distribuição autorizada neste escopo: artifact `reels-studio-windows-x64-test`,
sete dias, somente neste repositório privado; sem release pública ou credenciais
de assinatura. O workflow tem contents read, Actions por SHA e não roda em
repositório público/fork. Nenhum trace, log bruto, vídeo ou banco é enviado.

Empacotamento copia apenas arquivos conhecidos, verifica arquitetura/imports PE,
conteúdo/hashes do ZIP e inclui manifesto de proveniência e licenças. Nunca copiar
recursivamente target, work, perfil local ou repositório inteiro. VCRuntime/loader
estáticos não dispensam WebView2 Runtime. FFmpeg/FFprobe são downloads separados
do usuário, com origem/versão/checksum explícitos e licenças originais preservadas.
O abridor só consulta o registro e ajusta o PATH do próprio processo; não instala,
não eleva privilégios, não usa ExecutionPolicy Bypass e não desliga proteções.

O programa continua sem download/rede de produto. Usuários autorizados ao repo
podem baixar artifacts: privado não significa acesso exclusivo ao proprietário.
Hashes dependem da confiança no run/commit; não substituem assinatura ou análise
do Defender. Código do produto/IPC/CSP, identifier e bancos são preservados.
Veja [instruções e SmartScreen](WINDOWS_TEST_GUIDE.md) e [proveniência/licenças](WINDOWS_TEST_BUILD_REPORT.md).

## Regras gerais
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

## Missão 1: fronteiras e limitações

- Capability main autoriza somente `allow-library`, definida em permissions/library.toml e declarada no AppManifest de build.rs. Sem permissões filesystem, shell ou diálogo genéricas; sem acesso remoto habilitado por capability.
- Caminhos vêm somente do seletor nativo, nunca dos argumentos IPC. Análise/remoção/prévia recebem apenas ID de registro autorizado. Links, arquivos especiais, caminhos relativos e UNC são rejeitados; a descoberta não segue links, inclusive na raiz. Acesso é somente de leitura.
- Canonicalização e revalidação de tamanho/data/caminho ocorrem antes do uso; alterações geram erro e exigem nova importação. Não há escrita/exportação, portanto não existe caminho de saída construído a partir de nome externo. Deduplicação é por caminho canônico (case-insensitive no Windows), não hash de conteúdo ou identidade de hard link. Hard links e cópias diferentes não são considerados duplicatas.
- FFprobe é localizado no PATH local controlado pelo usuário, ignorando caminhos relativos/vazios e cwd. Subprocesso recebe argumentos separados, stdin nulo, sem shell, protocolos limitados a file/pipe, timeout de 30 s, JSON máximo de 1 MiB e stderr máximo de 16 KiB. Saída bruta e caminhos de erro não vão para logs; erro técnico de processo vira mensagem resumida por arquivo. Disponibilidade tem timeout de 5 s. Diagnóstico/análise são serializados.
- Extensão é allowlist e cabeçalho é verificado antes do FFprobe. Isso não autentica conteúdo nem elimina vulnerabilidades de decodificação. Não há sandbox de memória/CPU do sistema operacional. Use FFprobe atualizado de origem confiável. Há uma janela residual de corrida entre validar caminho e o subprocesso abri-lo; não processe pastas modificadas por processos hostis. Unidades de rede mapeadas não são suportadas.
- Protocolo media resolve IDs no mesmo catálogo, não caminhos da URL. Aceita GET/HEAD e Range simples, até 1 MiB por leitura; sem cache, com MIME permitido e nosniff, origem local validada e concorrência limitada a duas leituras. Sem Range, apenas arquivos até 1 MiB são servidos; o WebView2 normalmente pede Range. Não oferece listagem de pastas. Remover registro revoga novas leituras; trechos já carregados no navegador não podem ser revogados.
- CSP permite media: e http://media.localhost somente para a prévia. Nenhuma origem de rede externa foi liberada. Logs e testes não coletam vídeos pessoais. Estado e metadados ficam somente em memória, sem persistência automática.

Antes de distribuir: revisar as licenças transitivas (incluindo RFD e build FFmpeg escolhido), executar Gitleaks, fixar Actions por SHA e fazer avaliação manual do WebView2. A segurança é revisada por fronteira, não afirmada como garantia contra arquivos deliberadamente maliciosos.

## Missão 2: imagens e modelo visual

- `import_artwork` é o único novo comando, explicitamente declarado no AppManifest e na permissão allow-library. Caminhos entram só pelo seletor backend; o frontend usa IDs art-N. Não há permissão genérica de leitura/escrita nem shell.
- ArtworkCatalog aceita PNG/JPEG locais regulares, até 8 MiB, até 4096 px por dimensão e 4.194.304 pixels. Decodificação nativa tem limite de alocação de 64 MiB. Verifica extensão/conteúdo e recusa SVG, formatos ativos/animados, APNG e orientação EXIF diferente de normal para evitar divergência de geometria. Arquivo é somente lido; a mensagem orienta a salvar outra cópia em editor externo quando necessário.
- Protocolo artwork só aceita GET de origem local, resolve ID registrado e revalida caminho canônico/tamanho/mtime. MIME explícito, CORS local, no-store e nosniff; até duas leituras, com espera assíncrona. Cada resposta tem no máximo 8 MiB. CSP libera apenas artwork: e http://artwork.localhost para imagens. Fontes são locais; nenhuma origem externa foi liberada.
- Imagens já decodificadas são mantidas apenas na memória do preview para evitar recarga em cada controle/vídeo. Não há monitoramento contínuo de arquivos; mudanças/exclusões são detectadas em novas leituras. A futura exportação terá que revalidar todos os recursos. Snapshot por mtime/tamanho não é hash e mantém a corrida residual de arquivos já documentada na Missão 1.
- Configuração serializável valida versão, números finitos, limites de camadas/coordenadas, cores opacas, fontes em enum e IDs. Texto é dado do Canvas/React, sem HTML, URLs ou filtro de shell. Não são persistidos caminhos ou bytes de mídia no modelo. Não há importação de JSON nem execução FFmpeg de exportação no produto nesta missão.
- Somente assets do produto (TTF livres/ícones) e screenshot de dados sintéticos entram no Git. Vídeos e logos de usuários continuam nos locais originais, nunca são copiados ao repositório. Licença das fontes foi preservada; a revisão completa das dependências e a validação manual Windows permanecem separadas dos testes automatizados.

## Missão 3: armazenamento controlado

- Novo comando `storage_command` aceita enum de operações com campos conhecidos; nenhuma API genérica SQLite/SQL/paths/bytes é exposta. Escritas somente no banco resolvido pelo host em app_local_data_dir. Pasta final/banco com links são recusados; fronteiras de confiança e corrida de filesystem local continuam aplicáveis.
- Backend valida Composition/Session independentemente de TypeScript, rejeitando chaves extras, versões incompatíveis, caminhos e IDs não autorizados. Recursos vêm do catálogo ou de BLOBs revalidados PNG/JPEG; ausências/corrupção impedem carga ou gravação, sem remover silenciosamente camadas.
- Modelos carregados contêm cópias de imagens, não referências abertas a arquivos arbitrários. Sessões contêm referências privadas de vídeos autorizados pelo seletor; na restauração, canonicalização/extensão/tamanho/mtime são verificados novamente e metadados exigem nova análise. O banco local é parte do armazenamento confiável da conta, não formato de intercâmbio externo. Proteja-o contra adulteração por outros processos da mesma conta.
- SQL parametrizado, chaves estrangeiras, revisões otimistas, migrações transacionais e WAL/FULL. Falhas não disparam reset. Há limites de bytes/pixels/JSON/recursos; não são limites fixos de quantidade de vídeos. Banco não é criptografado, backups contêm dados pessoais e exclusão lógica não equivale a apagamento seguro.
- Capability main acrescenta somente listen/unlisten de eventos e destruição da própria janela para concluir gravação antes de fechar; sem shell/filesystem ou acesso remoto genérico. Falha na proteção de fechamento fica visível. Encerramento forçado pode perder estado ainda não confirmado.
- `.gitignore` cobre bancos e sidecars. Testes usam paths temporários próprios, mídia/logos sintéticos e adaptadores IPC exclusivos de teste. Sem sincronização, telemetria, serviços pagos ou segredos novos. Auditoria Rust/licenças transitivas e E2E nativo manual continuam pendentes antes de distribuição.

## Auditoria da missão extra — 2026-10-18 (histórico, base anterior à Missão 3)

Escopo: main 2954bca e diff de harness; fronteiras analisadas em src-tauri/src/lib.rs/build.rs/permissions/capabilities/tauri.conf.json, media-core/lib.rs/artwork.rs/probe.rs e workflow/scripts. Não houve alteração da CSP, permissões ou comandos do aplicativo. Entrada local → catálogo/revalidação → subprocesso/protocolos foi revisada; limites residuais descritos acima continuam válidos. Não é pentest, revisão completa de código transitivo ou E2E Windows.

Hardening implementado: Actions fixadas em SHAs verificados, permissões contents: read mantidas, sem evento pull_request_target/segredos; scanners e checagem de arquivos publicáveis; runner usa argv sem shell, perfis fechados e logs locais. Caches Rust incluem registry/targets, nunca ~/.cargo inteiro/credentials, bancos ou mídia. GitHub isola cache por refs; não executar workflow privilegiado contra código não confiável. Mudança no escopo do cache exige revisão.

Gitleaks 8.30.1 da release oficial teve SHA-256 verificado. Histórico alcançável da branch do baseline foi escaneado com --redact=100, sem achados. Repetição após commit 4e75333: 31 commits/~1,40 MB, sem achados. O CI também executa o scanner por commit. Git scan não comprova conteúdo de arquivos ignorados ou alterações ainda não commitadas. Não adicione allowlist genérica nem publique valores detectados. O runner não publica logs/traces/screenshots automaticamente.

npm audit completo reportou 0 vulnerabilidades. cargo-audit 0.22.2, base RustSec 999ec89d5d3f10f20be14750ec8c2d8b44e0ac9b, reportou 0 vulnerabilidades classificadas como tal e **5 avisos** no host; core sem avisos:

| Aviso | Pacote | Diagnóstico / disposição |
| --- | --- | --- |
| RUSTSEC-2024-0370 | proc-macro-error 1.0.4 | Sem manutenção; transitivo. Acompanhar GTK/Tauri/upstream, não trocar API por patch forçado |
| RUSTSEC-2026-0371 | zbus_names 4.3.5 | Sem manutenção; stack DBus de plataforma. Reavaliar ao atualizar RFD/desktop Linux |
| RUSTSEC-2026-0370 | zvariant 5.15.1 | Sem manutenção; stack DBus. Não migrar API maior no harness |
| RUSTSEC-2026-0372 | zvariant_derive 5.15.1 | Sem manutenção; mesma família DBus |
| RUSTSEC-2024-0429 | glib 0.18.5 | Unsoundness em VariantStrIter; corrigido upstream em >=0.20.0, incompatível com a família GTK atual. Não aparece na árvore do target x86_64-pc-windows-msvc verificada; requer revisão antes de suportar/distribuir Linux |

Não foram ignorados avisos via configuração de scanner. Cargo-audit considera esses avisos informativos e pode terminar com 0; QA mostra IDs no resumo, não os chama de ausência de riscos. Não houve demonstração de exploit do Reels Studio. Revalidar versões/base/advisories após mudanças de dependências; scanner limpo não garante segurança. Full license audit, revisão de fontes transitivas, runtime WebView2 e condições hostis de filesystem continuam pendentes.

## Integração com a Missão 3 — 2026-10-19

A atualização do PR #6 incorpora main e3dcad2. Código nativo/React, permissões de armazenamento/fechamento, CSP, dois Cargo.lock, validação e testes de persistência permanecem idênticos à main. As regras de SQLite/BLOBs, WAL/FULL, revisões, checkpoint e restauração acima são atuais, não substituídas pelo escopo antigo da auditoria de 18/10. A revisão desta atualização é de integração/documentação/QA, não uma nova auditoria completa do código da Missão 3.

Scanners são reexecutados com os lockfiles da Missão 3 e a base RustSec atual; resultados ficam no registro de integração do relatório/PR. Na repetição local desta integração, core sem avisos e host com os mesmos cinco IDs listados acima, sem vulnerabilidades classificadas como tal; nenhum aviso foi suprimido. O inventário depende da base/lockfiles e deve ser reconfirmado no CI. Bancos, sidecars, mídia privada e logs continuam fora do Git/cache. Sem nova permissão, origem, SQL/FS genérico, credencial, serviço ou supressão de avisos. Revisão integral de licenças transitivas e E2E nativo permanecem pendentes.

## Diagnóstico CI e ferramenta portátil — correção final do PR #6

O runner Windows usa release portátil GyanD/codexffmpeg 9.0.2, URL e SHA-256 fixados/conferidos (detalhes no relatório), TLS e tentativas limitadas. A extração aceita somente dois nomes conhecidos; executáveis precisam corresponder à versão. Falha de hash/versão/download interrompe a instalação, sem fallback para binário não verificado. O produto não instala/redistribui FFmpeg nem muda seu resolvedor ou permissões.

O harness publica cabeçalhos de erro/asserção limitados e sanitizados, sem DOM/source excerpts/call logs, anexos, vídeos, imagens, traces ou env dumps. Prefixos impedem comandos Actions via stdout. Redação de strings, paths, URLs/emails, dados opacos e credenciais conhecidas é testada com dados sintéticos; não garante reconhecimento universal de todo dado privado. Testes devem continuar exclusivamente sintéticos, e logs brutos permanecem ignorados. A tabela é emitida em finally e exit codes de falha permanecem falha.

## Missão 4: saída autorizada e fila

- Única nova permissão app-scoped `allow-export`, para enum fechado `export_command`; capability main permanece sem plugins FS/shell/opener genéricos e CSP inalterada. Destino vem de RFD nativo; IPC aceita IDs autorizados, Composition v1, padrão de nome e ações/revisões, nunca paths de saída, SQL, executável, filtro ou argumentos arbitrários.
- Backend revalida configurações/imagens e snapshots de fonte/destino antes de usar/publicar. Recusa traversal, nomes reservados, links/junções reconhecidos pelo sistema, UNC/relativos e arquivos especiais. Protege fontes registradas, inclusive identidade hard link. O resolvedor de FFmpeg ignora cwd e PATH relativo/vazio, como FFprobe; a pasta de ferramentas deve ser confiável.
- FFmpeg usa argv estruturado, stdin nulo, `file,pipe`, stderr drenado com até 32 KiB retidos só na memória para classificação, linhas de progresso limitadas a 256 bytes. Texto é rasterizado, sem interpolação em filtros. Timeout proporcional à duração, máximo 24 h, controle de cancelamento e contenção de vida do processo (Job Object Windows/PDEATHSIG Linux). Isso não isola vulnerabilidades do decoder: use executáveis atualizados e mídia confiável.
- Saída em staging na mesma pasta/volume, marcador de propriedade, publicação sem sobrescrita por hard link, substituição somente com confirmação/revisão/fingerprint SHA-256 e rename. Limpeza remove só nomes internos conhecidos, sem recursão; originais/finais nunca são apagados por Cancelar/Limpar histórico. Sem hard links (ex.: exFAT), falha fechada: NTFS local é requisito. Resta janela residual de TOCTOU contra alterações hostis, inclusive links/renomeações após validação; não usar diretórios controlados por terceiros.
- queue.sqlite3 v1 é separado do studio.sqlite3 v2. Transações/WAL/FULL, lock exclusivo, imagens deduplicadas e revalidadas e versão futura recusada. Fila contém nomes, caminhos privados, configurações e imagens; nunca vídeos. Banco, WAL/SHM/lock, temporários e backups não devem ser enviados ao Git/artifacts. Banco adulterado por atacante local não é um formato de importação confiável; não há promessa contra controle da conta do usuário.
- UI só recebe diagnósticos classificados, sem stderr/argv/env bruto. Nomes e pasta escolhida são mostrados localmente ao usuário, não enviados a serviços. Testes usam apenas mídia sintética. CI publica **exclusivamente** synthetic.mp4 e metadata.json criados pelo exemplo fixo synthetic_export, sem opção de mídia externa, por 3 dias. Usuário autorizou evidência de MP4 sintético nesta missão; a proibição de mídia privada/logs/traces permanece. Action upload-artifact v4 foi fixada no SHA oficial ea165f8d65b6e75b540449e92b4886f43607fa02.
- Dependências diretas: fontdue 0.9.5 (MIT OR Apache-2.0 OR Zlib), sha2 0.10.9 (MIT OR Apache-2.0), same-file 1.0.6 (Unlicense/MIT); windows-sys/libc para contenção específica do SO. Licenças declaradas conferidas nos manifests obtidos do registry; revisão integral transitiva/distribuição continua pendente. FFmpeg externo não é redistribuído. Rust mínimo declarado 1.89 para File::try_lock, sem afirmar teste dedicado de MSRV.

Testes/limites atuais e CI por SHA: [MISSION_4_REPORT.md](MISSION_4_REPORT.md). Riscos transitivos GTK/glib previamente registrados acima não são ocultados ou corrigidos por essa implementação de mídia.

### Auditoria após as dependências de renderização

Na Missão 4, npm audit continuou com zero vulnerabilidades e Gitleaks sem achados no histórico verificado. Cargo-audit retornou zero vulnerabilidades classificadas como tal, **1 aviso no core e 6 no host**: os cinco avisos históricos acima mais **RUSTSEC-2026-0192, ttf-parser 0.25.1 sem manutenção**, introduzido transitivamente por fontdue. Não foi ignorado/suprimido. Este parser lê somente os dois TTF Liberation imutáveis embarcados, sem upload/importação de fontes externas, reduzindo a exposição; não elimina dívida de manutenção. Acompanhar substituição/upstream antes da distribuição; não declarar auditoria sem riscos porque exit code foi 0.

## Missão 5 — manipulação e tipografia offline

Sem novas capabilities/CSP/plugins/dependências externas. Composition v2 valida
fontes/pesos/layout/padding/leading no Rust; v1 continua válido. Fontes são seis
TTF imutáveis, sem fontes do usuário, sob a mesma OFL. A tabela gerada limita os
caracteres do wrap; texto não entra em shell/HTML/filtros. Overflow de wrap é
recusado antes de publicar. A dívida ttf-parser/fontdue acima continua aplicável,
agora aos seis TTF do produto; cache não altera a fronteira de confiança.

`cancel_all` só existe no enum export_command já autorizado, exige confirmação
booleana, não recebe paths/SQL/argv e cancela pendentes transacionalmente.
Running é sinalizado sob o lock do worker; publishing/concluídos são preservados.
O frontend mostra pedido de parada até o encerramento real, sem afirmar que
apagou o original ou o MP4. Captura documentada contém somente lavfi/logo
sintético do próprio teste; mídias, bancos, traces e logs brutos continuam privados.

Auditoria local M5: npm audit sem vulnerabilidades; Gitleaks sem achados no
histórico examinado; cargo-audit core/host exit 0 com os mesmos 1/6 avisos,
incluindo RUSTSEC-2026-0192. Não foram atualizadas dependências/lockfiles nem
suprimidos avisos; CI deve verificar o novo commit completo.

## Missão 6 — fronteiras preservadas

Sem novas dependências de produto, plugins, capabilities, CSP, seletores,
permissões, comandos IPC, serviços ou downloads. Composition v3 é validada
independentemente no Rust: versão, chaves exatas, estados e ordem fechada de
camadas, números finitos/limites, modos e IDs de imagens autorizadas. Ordem
visual nunca vira filtro recebido do frontend; FFmpeg continua com argv interno.
Flags de bloqueio/visibilidade não autorizam acesso a novos arquivos.

SQLite, recursos e worker preservam transações/revisões/revalidação. Ocultar ou
excluir uma camada não remove arquivo; ocultar vídeo mantém o áudio. Fontes
continuam as seis Liberation locais. As capturas desta missão contêm somente
vídeos/logos gerados por FFmpeg e dados de adaptadores sintéticos; bancos,
traces, logs brutos, caches e mídia privada permanecem ignorados. Pacote privado
Windows conserva SHA de Actions, PE/allowlist/licenças/ZIP, sete dias e fonte
FFmpeg externa verificada. A branch M6 é adicionada ao trigger existente.

## Missão 7 — fontes, filtros e numeração

Sem novos plugins, capabilities, CSP, download de produto ou dependências
de execução. Novas fontes têm commit Google Fonts imutável, SHA256 dos
originais/TTFs locais/licenças e allowlist em public/fonts/pack/manifest.json.
Variáveis viram instâncias estáticas offline com nomes próprios; avisos e
proveniência acompanham o ZIP. font-pack.mjs confere hashes/paths antes da
distribuição. Python/fontTools é ferramenta opcional de manutenção, fora do
pacote e dos pré-requisitos do proprietário.

export_command mantém enum fechado; filtro só seleciona SQL estático conhecido,
start_index é numérico limitado e tokens de nome são conhecidos, sem execução
de shell. Numeração/prefixo não contornam validate_name, confirmação ou proteção
de fontes. Tamanho/posição de vídeo ampliados em v4 têm limites finitos e
continuam sujeitos a recusa de escala extrema no backend. Nenhum path entra
na composição. Substituir imagem reaproveita o seletor/catálogo autorizado, sem
filesystem genérico. Preferências de guia contêm só boolean e enum; nunca
SQL, mídias, paths ou conteúdo de texto.

## Missão 8 — interface e distribuição privada

Sem novas dependências, capabilities, CSP, IPC, fontes externas ou acesso a
arquivos. Nenhum dado de sessão sai do SQLite; o cabeçalho só apresenta o hook
existente. Símbolos de mídia e capas de modelos são gráficos ilustrativos, sem
leitura antecipada dos arquivos. Metadados técnicos recolhidos não escondem
erros. Capturas versionadas são exclusivamente sintéticas. Trigger do pacote
inclui a branch M8, mantendo guard privado/owner, PE/allowlist/hashes/licenças e
sete dias; sem logs/traces/mídias privadas. Auditoria mantém os 1/6 avisos
transitivos acima, sem supressão.

## Continuação 8B — preferências sem mídia

Chave de workspace limitada a 4096 caracteres e esquema fechado: versão 1,
booleanos, enum de densidade e larguras inteiras limitadas. Nada de paths, texto
do vídeo, SQL, recursos, URLs ou CSS arbitrário. Estado crítico continua no
SQLite; falha de storage mantém uso em memória e mostra diagnóstico. Ler versão
futura/corrompida não apaga o valor. Restaurar layout só altera essa chave,
preservando bancos, guia M7 e arquivos. Sem IPC/capabilities/CSP/lockfiles novos.
Foco/recolhimento não afetam worker; apenas o proprietário pode fechar a versão
anterior após suas exportações. Capturas e testes continuam sintéticos/isolados.

## Missão 8C — thumbnails autorizados e efêmeros

Novo comando `thumbnail_video` só aceita ID de vídeo no catálogo nativo. Valida
cabeçalho e fingerprint antes/depois; remoção durante processo revoga entrega.
Nenhum path/filtro/binário/SQL vem do frontend. FFmpeg segue localizador confiável,
argv fixo sem shell, file/pipe, stdin nulo, 8 s, uma thread/processo; resposta
limitada e JPEG final até 320 px/256 KiB. Não há escrita em disco/banco nem protocolo
genérico. max_alloc não é sandbox de memória total; o risco residual de decoder e
corrida entre validação/abertura permanece. [Limites completos](MISSION_8C_VISUAL_AUDIT.md#miniaturas-contrato-e-limites).

Frontend limita fila/páginas e cache LRU de sessão (96 entradas, sem descartar
consumidores ativos). Requisições fora de vista não iniciadas são descartadas;
processo iniciado termina ou expira. URLs Blob só contêm resposta local, são revogadas
em descarte/erro/remoção; CSP acrescenta blob: somente em img-src, sem novas origens
remotas ou permissões genéricas. Quadro no cache não substitui revalidação para exportar.
Nenhuma miniatura privada é versionada, incluída no pacote ou publicada pelo CI.
