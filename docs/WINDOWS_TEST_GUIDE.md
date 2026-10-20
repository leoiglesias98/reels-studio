# Reels Studio — primeiro teste no Windows 64 bits

Este é um teste privado, sem assinatura digital. Não exige Node.js, Rust,
Visual Studio ou compilação no seu computador. Use Windows 10/11 x64 atualizado,
WebView2 Runtime e FFmpeg/FFprobe locais. Internet só é necessária para baixar
o pacote e essas dependências; o aplicativo processa seus vídeos localmente.

## 1. Baixar pelo GitHub

1. Entre no GitHub com a conta que tem acesso ao repositório privado
   https://github.com/leoiglesias98/reels-studio .
2. Clique em **Actions**, depois **Windows private test package**.
3. Abra a execução indicada na entrega, com conclusão verde. Confira branch,
   commit e o resumo do job `package`. Não baixe executáveis de comentários,
   mensagens desconhecidas ou sites de terceiros.
4. No fim da página, em **Artifacts**, clique exatamente em
   **reels-studio-windows-x64-test**. O arquivo fica disponível por **sete dias**;
   depois disso será necessário gerar outro. O acesso depende da permissão ao
   repositório; não existe release pública.
5. No Explorador, clique com o botão direito no download → **Extrair Tudo**.
   Dentro dele estarão `ReelsStudio-Windows-x64-test.zip` e `SHA256SUMS.txt`.
6. Confira o SHA-256 do ZIP antes de executá-lo. Na pasta extraída, clique com
   o botão direito → **Abrir no Terminal** e escolha **PowerShell**. No Windows 10
   sem Terminal, segure **Shift**, clique com o botão direito no espaço vazio da
   pasta e use **Abrir janela do PowerShell aqui**. Execute este comando do Windows:

```powershell
Get-FileHash -LiteralPath .\ReelsStudio-Windows-x64-test.zip -Algorithm SHA256
```

Compare o resultado completo com o SHA256 no resumo da execução do GitHub
e em `SHA256SUMS.txt`. O hash detecta alterações; a confiança também depende
de conferir a conta, o repositório privado e a execução correta.

7. Agora extraia também **ReelsStudio-Windows-x64-test.zip** com **Extrair Tudo**
   para uma pasta local sua, por exemplo `Documentos\ReelsStudio-Teste`.
   Não abra o programa de dentro do ZIP e mantenha os arquivos juntos.

### Conferir a versão da Missão 5

A distribuição do PR #8 já está na main. Para testar as melhorias do PR #9 antes
da revisão, use a execução verde indicada na entrega da branch
**codex/missao-5-editor-fluido**. Uma execução da main pode conter somente a versão
já integrada; o nome do artifact é o mesmo. Confira o commit no resumo e em
`manifest.json`, além do hash do ZIP.

O pacote dessa branch usa o editor da Missão 5: arraste e redimensionamento,
quebra automática, Sans/Serif/Mono Regular/Negrito, propriedades contextuais e
**Cancelar tudo** na Fila. Veja [roteiro de teste e compatibilidade dos modelos](MISSION_5_REPORT.md#teste-windows-pelo-proprietário).
Preserve a pasta privada de dados; não apague os bancos para trocar de versão.
Node/Rust continuam desnecessários no computador de teste; WebView2 e as ferramentas
abaixo continuam externos. Build e validação do ZIP não comprovam abertura da GUI.

## 2. Verificar WebView2

O programa usa **Microsoft Edge WebView2 Evergreen Runtime X64**. Ele costuma
estar presente no Windows 11, mas não é garantido em todo computador. Ter o
navegador Edge não substitui essa verificação. O abridor verifica a versão
registrada do Runtime, sem alterar o registro.

Se aparecer “WebView2 Runtime nao detectado”, obtenha **Evergreen Standalone
Installer → X64** no endereço oficial da Microsoft:
https://developer.microsoft.com/microsoft-edge/webview2/ . Confira a assinatura
Microsoft nas propriedades do instalador e execute-o. É possível instalar
por usuário; não execute o Reels Studio como administrador. Depois abra o
programa novamente. Em computador corporativo bloqueado, peça ajuda ao TI.

O pacote contém o loader estático MSVC, não o Runtime. Não há download ou
instalação automática de Runtime pelo Reels Studio. Procedimento oficial:
https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution .

## 3. Preparar FFmpeg e FFprobe sem instalar ferramentas de desenvolvimento

O ZIP do Reels Studio **não contém** esses dois programas. Eles são necessários
para analisar e exportar; a importação por si só não comprova sua presença.

O site oficial https://ffmpeg.org/download.html indica Gyan entre os fornecedores
de builds Windows. Para este teste, use a distribuição original **Gyan 9.0.2
essentials**, que inclui `libx264` e `aac`:

https://github.com/GyanD/codexffmpeg/releases/download/9.0.2/ffmpeg-9.0.2-essentials_build.zip

SHA-256 esperado do ZIP completo:

```text
60f467265b1e312373dbcd92200c2618a74850f98d3d078e94296bb3fa2047ba
```

1. Baixe esse ZIP original. Não baixe DLLs avulsas nem use sites de “correção de DLL”.
2. Na pasta de download, abra **PowerShell** pelo mesmo procedimento da etapa 1
   (**Abrir no Terminal → PowerShell** ou **Shift + botão direito** no Windows 10)
   e confira:

```powershell
Get-FileHash -LiteralPath .\ffmpeg-9.0.2-essentials_build.zip -Algorithm SHA256
```

3. Se divergir do valor acima, **não execute**. Confira a origem e informe o
   proprietário. Não substitua a versão/hash por tentativa.
4. Use **Extrair Tudo**. Abra a pasta extraída até encontrar `bin`, licenças
   e documentos do fornecedor. Copie **todo esse conteúdo**, não só os EXEs,
   para `Ferramentas\ffmpeg` dentro da pasta do Reels Studio.
5. Confira que existem estes dois arquivos, sem uma pasta intermediária extra:

```text
ReelsStudio-Teste\
  Abrir Reels Studio.cmd
  Reels Studio.exe
  LEIA-ME.txt
  manifest.json
  LICENCAS\...
  Ferramentas\ffmpeg\
    bin\ffmpeg.exe
    bin\ffprobe.exe
    ...licenças e demais documentos originais do fornecedor...
```

O abridor acrescenta essa pasta absoluta ao PATH **somente do processo**. Se
ela não existir, o aplicativo verifica o PATH já instalado e informa ausências.
Uma pasta com apenas um dos dois EXEs é recusada. Não execute o EXE diretamente
se quiser usar `Ferramentas\ffmpeg`. Não é preciso alterar configurações do Windows.

FFmpeg tem componentes LGPL/GPL; este build com libx264 inclui componentes GPL.
O download é feito por você da distribuição original, sem redistribuição pelo
Reels Studio. Preserve os avisos, licenças e referências de fontes do fornecedor.
Se pretender redistribuí-lo, confira as obrigações da versão/build, incluindo
fontes correspondentes e componentes vinculados: https://ffmpeg.org/legal.html
e https://www.gyan.dev/ffmpeg/builds/ . Este guia não concede licença sobre vídeos.

## 4. Abrir com segurança

Depois dessas verificações, dê dois cliques em **Abrir Reels Studio.cmd**.
Uma janela de diagnóstico pode permanecer aberta junto ao aplicativo; isso
é esperado. Não exige administrador. A janela do Reels Studio deve abrir;
se houver erro, guarde apenas a mensagem/código e consulte o proprietário.

Por não haver assinatura digital/reputação, o **SmartScreen** pode alertar.
Confira novamente a origem e o hash e faça a verificação pelo Microsoft Defender.
Somente se reconhecer e confiar neste teste, o aviso de aplicativo desconhecido
pode oferecer **Mais informações → Executar assim mesmo**. Se houver detecção
de malware, bloqueio por política ou opção indisponível, pare e consulte o
proprietário/TI. **Não desative SmartScreen, antivírus ou políticas do Windows.**
Orientação Microsoft: https://support.microsoft.com/windows .

## 5. Importar e exportar um lote pequeno

1. Comece com **dois ou três vídeos seus**, curtos e não sensíveis, em disco local.
   Mantenha os originais e espaço livre. Use uma pasta de saída **NTFS local**;
   pendrives FAT/exFAT e caminhos de rede não são suportados para publicação.
2. Abra **Biblioteca → Importar vídeos**, selecione os arquivos e confirme.
   **Importar pasta** também existe. A análise automática fica ativa por padrão.
3. Confira duração, resolução e áudio. Se faltar FFprobe, siga a etapa 3,
   feche/reabra pelo abridor, clique em **Verificar novamente** e **Analisar todos**.
   Erros por arquivo não devem encerrar todo o lote.
4. Em **Estúdio**, ajuste a composição ou use **Meus modelos** para carregar um
   modelo seu. Confira a prévia em cada vídeo. Guias de áreas seguras não são
   exportadas. Emojis e scripts complexos podem ser recusados na exportação;
   neste teste use textos simples com acentos pré-compostos.
5. Na **Biblioteca**, marque os vídeos analisados ou **Selecionar analisados**.
   Clique em **Exportar selecionados**, escolha a composição em edição (ou as
   composições já aplicadas aos vídeos) e uma **nova pasta de saída**.
6. Use o padrão `{nome}_reels_{indice}` e a política **renomear** no primeiro
   teste. Clique em **Iniciar exportação** e acompanhe a **Fila**. Não altere
   nomes/pastas manualmente durante o processamento.
7. Aguarde **Concluído**, use **Abrir pasta** e reproduza cada MP4 para conferir
   imagem, texto, áudio e duração. O motor usa H.264/AAC e 30 FPS. Uma falha
   individual aparece na fila. Cancelar não apaga os vídeos originais.
8. Salve um modelo em **Meus modelos → Salvar modelo**, feche normalmente e
   reabra para verificar a restauração da sessão/modelos. Se houver tarefas
   pendentes, o programa pede confirmação; tarefas interrompidas exigem retomada
   explícita, do início. Confira o destino antes de reenviar uma tarefa.

## 6. Dados, limites e ajuda

O executável é portátil; os **dados de trabalho não ficam no ZIP**. Presets,
imagens autorizadas, sessão e fila continuam em
`%LOCALAPPDATA%\com.reelsstudio.desktop`, nos mesmos bancos SQLite existentes.
Baixar outra versão não deve apagar esses dados. Não apague bancos/WAL/locks
ou temporários durante exportação. Feche o aplicativo antes de fazer backup
da pasta inteira. Não envie seus bancos, vídeos ou capturas privadas para o GitHub.

O pacote inclui somente executável, abridor, instruções, manifesto e licenças.
Não inclui projetos, PDBs, Node/Rust, vídeos, credenciais ou bancos pessoais.
`manifest.json` identifica commit, execução, dependências PE e hashes dos arquivos
originais. As ferramentas externas baixadas depois não estão nesse manifesto.

Compilação e validação estrutural em CI **não comprovam** abertura interativa,
SmartScreen, seletores nativos ou funcionamento no seu computador. Registre
versão do Windows, commit do manifesto, etapa e mensagem de erro; não envie
mídias ou traces pessoais. Não contorne políticas corporativas. Este teste
não inicia a Missão 5, não altera a privacidade do repositório e não publica release.
