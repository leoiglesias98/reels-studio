# Ícones do Reels Studio

`source.svg` é uma composição geométrica original criada para este projeto: monograma R, triângulo de reprodução e moldura arredondada, em azul lavanda sobre fundo escuro. Não utiliza fontes, imagens privadas ou marcas de terceiros.

Os PNG RGBA, ICO multirresolução (16, 24, 32, 48, 64 e 256 px) e ICNS foram gerados pela CLI Tauri 2 instalada pelo package-lock.json. São recursos de origem da aplicação, não artefatos de compilação; devem ser versionados. O ICO é necessário ao tauri-build no Windows mesmo com `--no-bundle`.

Para regenerar, a partir da raiz (Node/npm, sem Python ou ImageMagick):

```sh
npm ci
npm run tauri icon -- src-tauri/icons/source.svg --output work/regenerated-icons
```

Copie de work/regenerated-icons para esta pasta somente `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.png`, `icon.ico` e `icon.icns`. Os recursos Android/iOS/Appx gerados pela CLI não são usados nesta missão e não devem ser incluídos. `bundle.icon` declara os recursos desktop; o PNG de 512 px serve como prévia do desenho.
