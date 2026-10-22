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

### Conferir a versão da Missão 8/8B — Studio 3.1

A main 4fe1a5c inclui as Missões 0–7. Para testar o redesign 3.0 antes do merge,
use a execução verde de **Windows private test package** do SHA final 8B da branch
**codex/missao-8-redesign-visual**, indicada na
[entrega do PR #12](https://github.com/leoiglesias98/reels-studio/pull/12).
O [relatório](MISSION_8_REPORT.md) reúne alterações, capturas e resultados.
O nome do artifact continua **reels-studio-windows-x64-test**: confira branch,
commit do resumo/manifest.json e SHA256 do ZIP para não baixar uma versão antiga.

O pacote M8 preserva edição, modelos, sessão, fila, exportação numerada, 25
famílias offline, guias e vídeo Livre fora do canvas. A marca mostra **3.1**;
é a versão visual, enquanto o executável continua 0.1.0 de teste.
Node/Rust e ferramentas de desenvolvimento continuam desnecessários.

Preserve sua pasta privada de dados e backups. Modelos v1/v2/v3/v4 continuam
legíveis; não há migração ou reset de banco. Novas gravações v4 exigem M7 ou
versão compatível e não abrem no aplicativo M6 anterior. Build/ZIP não comprovam
abertura interativa da GUI. WebView2 e FFmpeg/FFprobe continuam externos,
conforme abaixo. O roteiro Studio 2.0 histórico ao fim deste guia ainda se aplica;
a seção Studio 3.0 destaca as diferenças de navegação.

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
não inicia a missão seguinte, não altera a privacidade do repositório e não publica release.

## 7. Roteiro de teste da Missão 6

1. Importe dois vídeos curtos, preferencialmente um horizontal e um vertical ou
   quadrado. Aguarde a análise real e abra Estúdio.
2. Na aba Vídeo, compare **Ajustar · mostrar inteiro** com **Preencher · recorta
   excedentes**. Confira as quatro bordas da imagem e o aviso de recorte.
3. Selecione o vídeo na prévia, arraste e use a alça inferior direita. A área
   muda sem esticar a fonte. Livre conserva a base Ajustar/Preencher; os
   avançados permitem conferir base, escala e posição. Teste Restaurar e Desfazer.
4. Acrescente título e imagem própria. Arraste, redimensione, centralize e teste
   ordem, bloqueio e ocultação em Camadas. Faixas ativadas também são editáveis.
5. Use Aplicar na seleção, navegue entre vídeos e compare **Em edição** com
   **Aplicado**. Salve um modelo com nome próprio, feche e reabra. Restaure a
   sessão e analise novamente; confira composição/recursos e reaplique o modelo.
6. Exporte apenas um lote pequeno para pasta NTFS local de teste. Confira a
   composição escolhida no diálogo. Assista aos MP4s, compare posição, corte,
   textos, imagens e áudio com a prévia. Teste Cancelar tudo com confirmação.
7. Relate fonte/formato, dimensões da janela, passos e resultado esperado/obtido.
   Não envie vídeos pessoais, bancos ou traces ao repositório. Informe se houve
   travamento no i5/HDD; esse hardware não foi medido pelo agente.

## Studio 2.0 — roteiro da Missão 7

1. Baixe o artifact privado da execução indicada no relatório M7, extraia todo
   o ZIP e use o abridor. Mantenha as orientações WebView2/FFmpeg/SmartScreen
   acima; não desative proteções. Preserve uma cópia dos bancos antes de
   experimentar versões anteriores: novos modelos v4 exigem este aplicativo.
2. Importe dois ou três vídeos de teste e aguarde análise. No Estúdio, ajuste
   o estilo em um vídeo, navegue entre os demais e use **Aplicar a N selecionados**.
   Textos, imagens e camadas ficam nas propriedades e abaixo da prévia.
3. **Livre** permite ultrapassar bordas; somente a área do canvas aparece no
   MP4. **Ajustar**, **Preencher** e Restaurar enquadramento permitem recuperar
   a posição. Alt evita snap no gesto. Área segura pode ser ligada/desligada e
   sua preferência sobrevive à navegação; não é exportada.
4. Em Textos, escolha a fonte ou abra Explorar fontes, busque a família de
   origem e filtre categorias. RS Fnn identifica uma variante estática local
   licenciada, com origem ao lado. Não precisa instalar fontes no Windows.
5. Se uma imagem faltar, leia o aviso e use **Substituir imagem N**. Confira
   proporção e reaplique ao lote; modelos e tarefas antigas não são sobrescritos.
6. Exporte os selecionados, escolha pasta de teste NTFS e confira **Assim ficará
   na pasta**. Escolha 001/0001, separador, nome original ou título e prefixo.
   A numeração segue a ordem do lote, começando em 1 por envio; colisões seguem
   a política escolhida. Não use originais como destino de substituição.
7. Na Fila, use os cards por status. Erros inclui interrompidos; Cancelados/
   pulados não significa sucesso. Abra o resultado de uma tarefa concluída e
   compare texto, recorte, áudio e nome antes de exportar lotes maiores.

[Implementação, resultados e pendências](MISSION_7_REPORT.md). Build/ZIP validado
não demonstra que a janela abriu no seu computador; reporte falhas e ambiente
sem anexar bancos, vídeos privados, credenciais ou logs brutos.

## Studio 3.0 — roteiro da Missão 8

1. Importe dois ou três vídeos não sensíveis na Biblioteca. Veja resumo no
   cartão e abra **Informações técnicas** para codec/FPS preciso/pasta/áudio.
2. No Estúdio, confira seleção e camadas na esquerda, canvas no centro e
   propriedades na direita. Em janela estreita os painéis passam para baixo.
3. Ajuste texto, fonte e enquadramento. A ajuda **Como editar textos** recolhe;
   avançados, Área segura e substituição de imagem ausente continuam disponíveis.
4. **Aplicar a N selecionados** confirma a composição. Navegue entre vídeos e
   confira o modo Aplicado antes de exportar. **Salvar sessão agora** está no
   cabeçalho; restauração da última sessão continua oferecida ao reabrir.
5. **Salvar modelo** e **Abrir modelos** estão na barra do Estúdio. As capas na
   página Modelos são ilustrativas; **Pré-visualizar no editor** carrega o estilo
   real. CRUD e confirmação de sobrescrita/exclusão permanecem.
6. Exporte um lote pequeno com numeração. Na Fila, use abas por status, confira
   contadores/mensagens e abra a pasta do resultado. Não teste Cancelar tudo em
   tarefas importantes; use apenas um lote próprio de teste e leia a confirmação.
7. Reabra o aplicativo, restaure e reanalise. Confira um modelo anterior e seus
   arquivos MP4. Anote legibilidade/DPI, foco, tamanho da janela e fluidez no seu
   computador. Não envie vídeos/bancos privados para relatar um problema.

## Continuação 8B — testar sem interromper a versão anterior

Se existe exportação em andamento, **aguarde terminar**. Você pode baixar o
pacote, mas não abra duas versões ao mesmo tempo nem substitua arquivos da
instância em execução. Depois da conclusão, feche normalmente para preservar a
sessão/fila, mantenha seus bancos/backups e extraia em uma **pasta nova**. Este
processo não exige apagar nem migrar bancos. Não troque o FFmpeg durante um lote.

No Estúdio 3.1, use **Vídeos e camadas** / **Propriedades** para recolher/expandir.
**Foco no canvas** dá mais espaço à prévia; **Sair do foco** devolve os painéis.
Aplicar e Exportar permanecem acessíveis. Em janelas largas, arraste a divisória
ou foque nela e use setas (16 px), Shift+setas (32 px), Home/End; Escape cancela
um arraste. Em **Layout**, campos ajustam as larguras em qualquer janela;
**Restaurar layout padrão** repõe a disposição, sem alterar modelos/composição.
Configurações → Aparência e workspace escolhe Confortável/Compacta. Essas escolhas
sobrevivem à reabertura; se o armazenamento falhar, o aplicativo avisa.

Os três modos Ajustar/Preencher/Livre continuam junto à prévia. O seletor preciso
fica em **Vídeo → Escala e posição avançadas**. Ações do elemento selecionado
ficam abaixo do player. Em Modelos, a página já está aberta; o botão **Abrir
modelos** continua na barra do Estúdio. Biblioteca concentra seleção/exportação
perto da grade. Guias, precisão e diagnósticos permanecem disponíveis.

Teste depois um lote pequeno, um modelo anterior, restauração e numeração da
saída. Avalie DPI/legibilidade/teclado/fluidez no i5-3470 e HD. Capturas e CI não
substituem sua aprovação visual. Fundos de composição seguem sendo de cor sólida;
gradiente e imagem dedicados não foram adicionados nesta continuação.

## Continuação 8C — checklist curto

Espere a exportação da versão anterior terminar e feche normalmente. Preserve
os bancos/backups existentes; extraia o pacote 8C em pasta nova e não abra duas
versões no mesmo perfil. O download privado está no PR #12, junto ao SHA/run/hash
correspondentes; o artifact expira após sete dias. Não confunda pacote antigo 8B.

1. Abra pelo Abrir Reels Studio.cmd; confira origem/hash/Defender conforme acima.
   Não desative SmartScreen/antivírus. WebView2 e ferramentas são dependências
   externas oficiais; Node, Rust e ferramentas de desenvolvimento são dispensados.
2. Importe 3–5 vídeos autorizados e aguarde análise. Confira miniaturas originais
   e duração; sem FFmpeg há fallback, não download automático.
3. No Estúdio, use Ajustar/Preencher/Livre, mova fora do canvas, selecione vídeos,
   altere texto/fonte e aplique aos selecionados. Recolha painéis e teste resize/foco.
4. Salve modelo, reabra por Abrir modelos, confira/aplique; atualizar pede
   confirmação. Feche normalmente e reabra para oferecer restauração da sessão.
5. Exporte lote curto numerado a uma pasta de teste. Confira nomes, imagem/áudio,
   filtros de estados, cancelamento e MP4 concluídos sem alterar originais.
6. Confira em 1366×768 e na sua escala Windows: títulos, controles, scroll interno,
   foco/teclado, falta de mídia e imagem relocalizada. Relate escala e tela se houver
   corte. Abertura WebView2, Explorer, codecs/hardware e aprovação estética ainda
   dependem deste teste nativo; build CI não comprova esses pontos.

As miniaturas mostram o primeiro quadro **original**, não a composição aplicada.
Use o Estúdio (Em edição/Aplicado) para conferir textos, enquadramento e imagens
antes de exportar. O cache de miniaturas só existe enquanto o aplicativo está
aberto; não copia vídeos nem grava thumbnails nas suas pastas. Um primeiro quadro
preto pode produzir uma miniatura preta. Se faltar FFmpeg ou a leitura exceder 8 s,
use Tentar novamente após conferir a ferramenta/arquivo.
