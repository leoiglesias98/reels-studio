# FFprobe local no Windows

FFprobe acompanha as distribuições FFmpeg. Não é necessário pagar, criar conta ou enviar vídeos a servidores. O Reels Studio não inclui nem baixa executáveis de mídia.

1. Parta do site oficial https://ffmpeg.org/download.html e escolha um provedor Windows referenciado por ele. Revise a origem, a versão, os checksums publicados e a licença da distribuição escolhida antes de executá-la. Não use executáveis enviados junto de vídeos.
2. Extraia os arquivos em uma pasta local de ferramentas sob seu controle, como `C:\Tools\ffmpeg`. A pasta `bin` deve conter `ffprobe.exe`; `ffmpeg.exe` também é necessário para os testes sintéticos, mas a aplicação nesta missão executa apenas FFprobe.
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

`cargo test --locked --manifest-path crates/media-core/Cargo.toml` gera duas mídias pequenas com filtros `lavfi`, testa análise real e remove apenas os diretórios temporários criados pelo teste. Não forneça vídeos pessoais; nenhuma mídia é versionada. No CI Ubuntu, FFmpeg é instalado pelo apt; no Windows, pelo Chocolatey do runner. Isso é preparação de teste, não instalação automática do produto. A redistribuição futura de FFmpeg exigirá revisão de licença específica do build.
