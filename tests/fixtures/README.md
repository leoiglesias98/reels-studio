Usar vídeos sintéticos pequenos e licenciados, gerados sob demanda para testes. Nunca subir vídeos pessoais ou mídias de terceiros sem permissão.

Na Missão 1, `crates/media-core/tests/media.rs` usa filtros lavfi de FFmpeg para gerar MP4 horizontal com áudio e vertical sem áudio em diretório temporário próprio. Testa também um arquivo corrompido e mais de 50 registros sintéticos. O teste apaga somente esse diretório temporário. Não há mídia binária para baixar ou versionar.
