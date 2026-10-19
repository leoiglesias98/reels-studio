# Fontes locais do compositor

LiberationSans-Regular.ttf e LiberationSerif-Regular.ttf copiados sem modificação do pacote fonts-liberation do Debian deste ambiente. Fonte upstream: https://github.com/liberationfonts/liberation-fonts . Os TTF são software de fonte livre sob SIL Open Font License 1.1; atribuições e texto da licença foram preservados em LICENSE.txt (metadados do pacote Debian incluem também uma seção separada referente ao empacotamento).

As famílias CSS RS Sans/RS Serif são aliases locais. Os nomes internos e bytes dos arquivos não foram alterados. A prévia e as referências FFmpeg dos testes usam estes mesmos arquivos. Não é preciso instalar fontes no Windows, chamar CDN ou aceitar fontes arbitrárias. Preservar a licença ao distribuir a aplicação.


## Ampliação na Missão 5

Liberation Sans/Serif Bold e Mono Regular/Bold vêm do mesmo pacote Debian
fonts-liberation, sem modificação dos bytes/nomes internos. Mesma fonte upstream
e SIL OFL 1.1 em LICENSE.txt. Três famílias × dois pesos ficam embarcados; não
há download nem importação de fontes externas. Aliases CSS não alteram os TTF.

`src/editor/font-metrics.json` é gerado por
`cargo run --locked --manifest-path crates/media-core/Cargo.toml --example font_metrics`
(stdout; redirecione a work/ e compare antes de substituir). Avanços a 1024 px,
sem kerning, para os caracteres suportados; TS/Rust compartilham o mesmo arquivo.
Não editar métricas manualmente. Teste Rust confere métricas/TTFs.

| Arquivo | SHA-256 |
| --- | --- |
| LiberationMono-Bold.ttf | `ddce09ee3483b2d5faf61f0baba8592e76e0ac6dd4ab36683e5334c288bf5eef` |
| LiberationMono-Regular.ttf | `5883330d94debd992952cd8f0571b225f478c2d797d3f36c7521b0a5c9bde0f2` |
| LiberationSans-Bold.ttf | `1b5f2da6f4cadce4c05b9ecebe3a6fcd374eb95ae443605e799f4c3287978939` |
| LiberationSans-Regular.ttf | `bade59d822652f76e6941aa87b40a87c13d1cc70db98ededb5011127efafd1d3` |
| LiberationSerif-Bold.ttf | `443a4dbd694b6e4689925947b456e0532e10b19c90fa32eb39ea6c2cd9db9ebd` |
| LiberationSerif-Regular.ttf | `9caef765d2e891c10dd73658894f01e660fe0c1c83e0bda7d6edf561d8f623d4` |
