# FFmpeg e FFprobe locais no Windows

FFprobe acompanha as distribuições FFmpeg. Não é necessário pagar, criar conta ou enviar vídeos a servidores. O Reels Studio não inclui nem baixa executáveis de mídia.

1. Parta do site oficial https://ffmpeg.org/download.html e escolha um provedor Windows referenciado por ele. Revise a origem, a versão, os checksums publicados e a licença da distribuição escolhida antes de executá-la. Não use executáveis enviados junto de vídeos.
2. Extraia os arquivos em uma pasta local de ferramentas sob seu controle, como `C:\Tools\ffmpeg`. A pasta `bin` deve conter `ffprobe.exe`; `ffmpeg.exe` é necessário para exportação, miniaturas locais e testes sintéticos. A distribuição precisa incluir libx264 e AAC.
3. No Windows, em «Editar as variáveis de ambiente da sua conta», adicione `C:\Tools\ffmpeg\bin` ao PATH do usuário. Preserve as entradas existentes e não inclua pastas temporárias ou de mídias não confiáveis.
4. Feche e reabra o terminal e o Reels Studio. Confira:

```powershell
where.exe ffprobe
ffprobe -version
ffmpeg -version
```

A Biblioteca mostra o diagnóstico e a versão encontrados. Se houver mais de uma instalação, a primeira localização absoluta e local válida no PATH será usada; revise `where.exe ffprobe`. Entradas relativas/vazias e o diretório de trabalho atual são ignorados. O aplicativo não executa um caminho recebido pelo frontend, não usa shell, não busca FFprobe na pasta do vídeo e não permite comandos personalizados.

## Solução de problemas

- **Não encontrado:** confirme o PATH herdado pelo aplicativo e reinicie-o. A importação pode ser feita antes da instalação; a análise fica pendente.
- **Falha ao executar:** verifique a distribuição, arquitetura, permissões e bloqueios do antivírus. Não desative proteções do sistema para contornar o diagnóstico.
- **Cabeçalho/arquivo corrompido:** extensão não garante um vídeo válido. Cada erro aparece no cartão; os demais arquivos continuam sendo analisados.
- **Arquivo alterado:** remova o registro da lista e importe novamente. Não é removido nenhum arquivo do disco.
- **Timeout:** a análise é interrompida após 30 s. Isso pode ocorrer com arquivos danificados ou armazenamento lento; o lote prossegue.
- **Sem prévia:** a análise FFprobe suporta mais codecs que o navegador. Prévia sem suporte mostra uma mensagem, sem transcodificar nem carregar o lote de vídeos.

Redes UNC, URLs, playlists e links simbólicos não são aceitos. Unidades mapeadas pelo sistema operacional devem ser tratadas como armazenamento remoto e não são um cenário suportado. Mantenha FFmpeg/FFprobe atualizados: mídia externa é entrada não confiável e a limitação de subprocesso não substitui correções de segurança do decodificador.

## Testes

`cargo test --locked --manifest-path crates/media-core/Cargo.toml` gera duas mídias pequenas com filtros `lavfi`, testa análise real e remove apenas os diretórios temporários criados pelo teste. Não forneça vídeos pessoais; nenhuma mídia é versionada. No CI Ubuntu, FFmpeg é instalado pelo apt; no Windows, por ZIP portátil Gyan com versão e SHA-256 fixos, TLS, retries e extração seletiva em scripts/install-ci-ffmpeg.ps1. Isso é preparação de teste, não instalação automática do produto. A redistribuição futura de FFmpeg exigirá revisão de licença específica do build.

## Exportação da Missão 4

Na Fila, use Verificar FFmpeg / FFprobe para conferir ambos os executáveis e encoders. Escolha pasta NTFS local com espaço livre; FAT/exFAT não oferecem a estratégia de publicação segura adotada. Use a mesma distribuição para ambos. O aplicativo não oferece filtros/comandos personalizados, não executa binários vindos de presets e não altera antivírus ou políticas do Windows. [Fluxo, recuperação e limitações](EXPORT.md).

## Miniaturas da Biblioteca/lote

FFmpeg gera um JPEG pequeno do primeiro quadro original, sob demanda. Cache só
na sessão, não no disco; não há upload/download. Sem ferramenta/codec/arquivo,
o cartão informa Miniatura indisponível; confira o diagnóstico/instalação e use
Tentar novamente. Isso não impede FFprobe ou a prévia compatível com o WebView2.
A extração é limitada a 8 s e pode falhar em armazenamento muito lento.
