# Preparação do primeiro teste Windows

## Escopo e retomada

Base main `dc2abde1d1d3fa3b50ebf52eb6783fdc99f4e77a`, Missões 0–4 e harness
integrados. Branch `codex/distribuicao-windows-teste`. Sem alteração do código,
permissões, lockfiles ou configuração do produto. Sem merge, release pública,
mudança de privacidade ou Missão 5. [Guia do proprietário](WINDOWS_TEST_GUIDE.md).

## Entrega técnica

- `.github/workflows/windows-test-package.yml`: Windows x64 MSVC/VCRuntime estático,
  Actions fixadas, contents read, guarda para este repositório privado, sem secrets.
  Gatilho push na branch de distribuição e execução manual após integração.
- `scripts/windows-package.mjs`: seleção explícita de arquivos, licenças/inventário
  sanitizado, manifesto com SHA/URL e hashes, validação PE AMD64 GUI e dependências.
- `scripts/zip-windows-package.ps1`: ZIP e reabertura/verificação de todos os
  nomes e hashes; rejeita extras, duplicatas e traversal. Publica apenas ZIP e checksum.
- `distribution/windows`: abridor CMD sem admin, sem mudar ExecutionPolicy ou
  registro; detecta WebView2 e PATH local opcional de FFmpeg/FFprobe.
- `scripts/windows-package.test.mjs`: arquitetura/imports normais e adiados,
  arquivos extras, adulteração, ausência, traversal, links e destino existente.
  QA web inclui esses testes. Harness cobre política de todos os workflows.
- README, arquitetura, segurança, decisões, QA e roadmap atualizados; documentação
  histórica das Missões 0–4 preservada.

Artifact: **reels-studio-windows-x64-test**, retenção **7 dias**. Contém
`ReelsStudio-Windows-x64-test.zip` e `SHA256SUMS.txt`. O ZIP contém EXE, abridor,
LEIA-ME, espaço/instrução para ferramentas externas, manifesto e licenças.
Não contém mídia, banco, .env, PDB, código-fonte, Node/Rust ou dados pessoais.

## Dependências e licenças

Frontend/fontes/SQLite são embarcados; SQLite não exige instalação. VCRuntime estático
padrão Tauri evita exigir Visual C++ Redistributable; UCRT pertence ao Windows
10/11. O CI verifica imports e recusa DLLs não
pertencentes ao Windows, inclusive VCRUNTIME/MSVCP140, SQLite e loader dinâmico.
Essa inspeção não garante compatibilidade com toda versão/política do Windows.

WebView2 Runtime é externo, com orientação oficial; o loader MSVC é estático.
Seu `WebView2LoaderStatic.lib` x64 (webview2-com-sys 0.39.1) foi comparado byte a
byte ao SDK Microsoft.Web.WebView2 **1.0.3800.47** do NuGet oficial:
https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3800.47/microsoft.web.webview2.1.0.3800.47.nupkg .
SHA256 do pacote SDK: `56c9f26bdd07916a2d1949fb58a5c7e434dfa1173577dca879206050c4e718db`.
SHA256 do loader: `89c6b872783b8f6c3cedbff618adb42082d455c615453ae10cfc753f1e8f25d8`.
Texto Microsoft original acompanha o ZIP; nenhum SDK/binário extra é versionado.

Licenças npm/Cargo são copiadas dos pacotes já fixados. Exceções sem texto na
crate: webview2-rs MIT da revisão edc2caf886175ccaebe86078c9cfe1ae2a187328;
alloc-stdlib BSD do upstream Dropbox 0a81fd6928ea3b33c8cd484aa4575d50ffb98012;
MPL2 original do cssparser 0.37.0, também aplicável a selectors. Inventário inclui
URLs das fontes correspondentes públicas e avisos MPL; inclui transitivas de
build, portanto é conservador, não uma afirmação de tudo que está ligado no EXE.
Atualizações que mudem essas exceções/loader exigem revisão, não aceite silencioso.

FFmpeg/FFprobe **não são redistribuídos**. O guia indica o ZIP original Gyan 9.0.2
(fornecedor ligado pelo site oficial FFmpeg), SHA256 fixo e extração completa,
incluindo licenças/avisos e referências de fontes do fornecedor. Libx264 implica
componentes GPL; não assumir licença apenas LGPL nem copiar só dois EXEs para
redistribuição. O proprietário faz seu download para uso local; não há instalador
remoto executado ou download no aplicativo. O script CI de FFmpeg anterior fica intacto.

## Preservação e limites

`src/`, `src-tauri/`, `crates/`, `public/` e lockfiles permanecem idênticos à main
de base. Mesmo identifier `com.reelsstudio.desktop`, `studio.sqlite3` v2 e
`queue.sqlite3` v1 no appLocalDataDir; modelos, imagens, restauração e fila não
são movidos, resetados ou incluídos no pacote. O executável é portátil, os dados
continuam por usuário. Faça backup com o aplicativo fechado antes de testes.

Sem assinatura paga/certificado/telemetria. SmartScreen pode alertar; guia orienta
conferir origem/hash/Defender, nunca desativar proteções ou contornar políticas.
Artifact é acessível às pessoas autorizadas ao repositório, não exclusivamente a
uma única pessoa; não compartilhar o download. CI privado pode consumir a cota
de minutos/armazenamento da conta; não foram contratados serviços.

## Resultados

Primeira execução real de pacote, [39327328305](https://github.com/leoiglesias98/reels-studio/actions/runs/39327328305):
MSVC/CRT estático compilou em 12m25s e os seis testes do empacotador passaram no
Windows. A inspeção recusou `combase.dll` por falta na lista inicial, apesar de
ser componente do Windows. Lista corrigida para COM/WinRT, DPI e acessibilidade
do sistema; imports externos continuam recusados, com diagnóstico agregado.
Referências Microsoft: https://learn.microsoft.com/en-us/windows/win32/api/roapi/nf-roapi-roinitialize ,
https://learn.microsoft.com/en-us/windows/win32/api/shellscalingapi/nf-shellscalingapi-getdpiformonitor
e https://learn.microsoft.com/en-us/windows/win32/api/dispatcherqueue/nf-dispatcherqueue-createdispatcherqueuecontroller .
Nenhum artifact foi publicado nessa execução reprovada. Cache do build passa a
ser salvo após compilação bem-sucedida, antes da inspeção; isso não muda o resultado
dos testes nem permite upload de pacote reprovado.

A execução seguinte [39329349578](https://github.com/leoiglesias98/reels-studio/actions/runs/39329349578)
demorou mais de 20 minutos no build separado e foi substituída, sem aprovação
nem artifact. Revisão do código e schema **já fixados** confirmou que Tauri
2.7.3/CLI ativa `build.windows.staticVCRuntime=true` por padrão. A flag extra
`+crt-static` e o diretório de target separado eram desnecessários para esta
entrega. O workflow final usa o mesmo comando/build/cache da Foundation checks,
verifica host MSVC x64 e mantém a rejeição de VCRUNTIME140/MSVCP140/imports externos.
Não há nova instalação de runtime Visual C++ ou mudança de configuração do produto.
Isso reutiliza a configuração já testada, sem enfraquecer testes ou validações.

[39333939198](https://github.com/leoiglesias98/reels-studio/actions/runs/39333939198),
revisão dc8456f: cache canônico restaurado; build em **1m19s**; PE AMD64 GUI,
imports sem DLL externa e **493 arquivos + manifesto** validados. A etapa ZIP
detectou argumento vazio em `String.Replace`, causado por escape incorreto no
script. Corrigido com valores de caracteres explícitos (92/47), sem remover a
validação. Um teste Windows novo cria ZIP real, relê/verifica entradas e compara
o checksum em pasta com espaços/acento, antes do build. Nenhum artifact foi
publicado pela execução reprovada.

QA local completo aprovado: lint, React, build web, rustfmt core/host, Rust com
SQLite/mídia sintética, renderer de equivalência e Playwright:

| Verificação local executada | Resultado |
| --- | --- |
| React/Vitest | 46 aprovados em 7 arquivos |
| Rust media-core | 34 aprovados: 19 unitários (inclui SQLite), 11 fila/render, 4 importação/análise |
| Playwright/Chromium | 15 aprovados, incluindo MP4 real/equivalência e regressão de modelos |
| Harness Node | 11 aprovados na revisão final dos testes |
| Empacotador Node | Revisão final: 5 aprovados no Linux e 2 exclusivos Windows não executados no Linux; 7 aprovados no Windows, sem skips |
| Lint, tsc/Vite, rustfmt core/host e política de repositório | Aprovados |
| npm audit e Gitleaks (histórico e diff preparado) | Aprovados, nenhum achado |
| cargo-audit | Executado com exit 0; avisos existentes: 1 core, 6 host, detalhados em SECURITY.md; não foram suprimidos |

Após ajustes do
empacotador, QA web repetido e aprovado; testes novos incluem versões Cargo com
build metadata e ausência de paths locais no inventário. Licenças reais foram
coletadas com um PE sintético (493 arquivos), sem confundir isso com build Windows.
Uma primeira checagem do índice Git no sandbox foi bloqueada; repetida com a
permissão de rede/subprocessos do ambiente, passou. Nenhum teste foi removido.

PR publicado: [#8](https://github.com/leoiglesias98/reels-studio/pull/8), aberto,
sem merge. [Foundation checks 39329355507](https://github.com/leoiglesias98/reels-studio/actions/runs/39329355507),
revisão e2adea7: **frontend, media-core, desktop-check e security aprovados**.
Windows executou Rust real, build Tauri e exportou/decodificou integralmente MP4
sintético 1080×1920 H.264/AAC; FFmpeg/FFprobe 9.0.2 verificados no runner.
Execuções duplicadas/obsoletas foram canceladas pela concorrência existente,
não tratadas como testes aprovados ou falhas do produto.

## Entrega Windows confirmada

Revisão do pacote: `4a85747d8b417c9bb011887e4c5c6df94ce15235`.

| Execução / saída | Resultado observado |
| --- | --- |
| [Windows private test package 39334747835](https://github.com/leoiglesias98/reels-studio/actions/runs/39334747835) | **Aprovado**, build release 2m22s após cache; host MSVC x64; 7 testes, 7 aprovados, zero skips |
| Inspeção do executável | AMD64, Windows GUI, imports somente de componentes Windows; VCRUNTIME140/MSVCP140, SQLite e loader dinâmico externos não necessários |
| ZIP real | **494 arquivos** conferidos por nome/hash, incluindo manifesto; nenhum extra ou arquivo ausente |
| [Foundation checks 39334755623](https://github.com/leoiglesias98/reels-studio/actions/runs/39334755623) | **frontend, media-core, desktop-check e security aprovados**, inclusive Windows/MP4 sintético |
| Artifact | **reels-studio-windows-x64-test**, ID **12226372978**, 6.483.185 bytes (ZIP externo do GitHub), não expirado na entrega |
| Retenção | 7 dias; expiração registrada: **2026-10-26 22:30:41 UTC** |

**[Baixar artifact pelo GitHub privado](https://github.com/leoiglesias98/reels-studio/actions/runs/39334747835/artifacts/12226372978)**.
É necessário entrar com conta autorizada ao repositório. O download contém
`ReelsStudio-Windows-x64-test.zip` e `SHA256SUMS.txt`; extraia o ZIP externo e o
interno conforme o [passo a passo](WINDOWS_TEST_GUIDE.md).

SHA256 do **ZIP interno** `ReelsStudio-Windows-x64-test.zip`:

```text
b3e14484db90b7c2aba1e7fb9a609ffa6d498c18f55e82c0dffd20adafcb36ce
```

SHA256 do executável `Reels Studio.exe`:

```text
9bad3772418b5a59b38331047fdf513d458809fa58901c72796dddb37d23c512
```

O digest automático do artifact GitHub refere-se ao ZIP **externo**, portanto
não deve ser confundido com o checksum do ZIP interno acima. A validação
estrutural foi executada no runner Windows antes do upload. Não houve abertura
interativa do aplicativo, teste de SmartScreen, seletores/Explorer ou teste no
PC do proprietário; isso continua como validação manual, com poucos vídeos
próprios, destino NTFS, presets e reabertura da sessão.

O commit posterior de encerramento atualiza somente este relatório; o pacote
corresponde à revisão indicada e mantém o mesmo código/scripts/guia. Não houve
merge, release pública, mudança de privacidade ou Missão 5. Se o artifact expirar,
o proprietário pode usar **Re-run all jobs** nessa execução para gerar outro e
usar seu novo checksum; workflow_dispatch também estará disponível na interface
depois de o workflow existir na branch padrão, mediante revisão/merge separado.

Próxima ação: proprietário seguir o guia, conferir dependências/hash e validar
manualmente abrir → importar/analisar 2–3 vídeos → editar/carregar modelo →
exportar → reproduzir MP4 → fechar/reabrir e conferir sessão. Reportar somente
versão do Windows, commit, etapa e mensagem; não enviar mídias/bancos/traces privados.
