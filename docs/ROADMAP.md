# Roadmap
0. Fundação: app abre localmente, documentação, testes e ferramentas.
1. Importação e análise de mídias com FFprobe.
2. Editor visual e prévia para lote.
3. Presets salvos e ajustes individuais opcionais.
4. Fila, exportação MP4, recuperação de falhas.
5. Refino de desempenho, empacotamento Windows e documentação ilustrada.
6. Planejamento de publicações e APIs oficiais — somente depois de validar MVP.

## Estado após preparação da Missão 0
Fundação implementada em branch separada; lint, testes unitários e build web executados. Aceitação desktop Windows e smoke de navegador pendentes por limitações documentadas em MISSION_0_REPORT.md. Missão 1 não iniciada.

## Missão 1
Importação múltipla/recursiva, deduplicação por caminho, catálogo em memória, análise local FFprobe e prévia sob demanda implementados em branch exclusiva. Testes/limitações e resultado de CI constam no relatório da missão e no PR. Missão 2 não iniciada; edição, presets, persistência e renderização permanecem fora deste escopo.

## Missão 2
Editor visual de composição, canvas 9:16, seleção/aplicação em sessão, textos/logos e prévia local implementados em branch própria. Testes e limites de equivalência em EDITOR_MODEL.md; relatório/evidências em MISSION_2_REPORT.md. Missão 3 não iniciada: presets persistentes continuam fora do escopo, assim como exportação em massa e postagem.

## Missão 3
Modelos do usuário reutilizáveis, biblioteca com CRUD/busca, recursos PNG/JPEG incorporados, SQLite versionado/transacional e recuperação da última sessão implementados em branch exclusiva. Testes e limites em MISSION_3_REPORT.md e PERSISTENCE.md. Não inclui ajustes individuais adicionais, renderização, fila, exportação ou Missão 4.
