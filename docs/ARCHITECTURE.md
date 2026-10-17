# Arquitetura proposta (a validar na Missão 0)
- Desktop: Tauri 2 + Rust, React + TypeScript (Vite).
- Processamento: FFmpeg e FFprobe locais, sem uploads para servidores.
- Persistência: SQLite para lotes, presets e estado de filas; arquivos ficam em pastas do usuário.
- Testes: Vitest (lógica), Playwright (interface), testes de integração com mídia sintética e ffprobe.
- Interface: componentes acessíveis e sistema visual consistente; shadcn/ui como candidato, não obrigação.

```mermaid
flowchart LR
  UI[Interface React] --> CORE[Núcleo local Tauri]
  CORE --> DB[(SQLite)]
  CORE --> QUEUE[Fila de exportação]
  QUEUE --> FFMPEG[FFmpeg/FFprobe]
  FFMPEG --> FILES[Arquivos locais]
```

A implementação deve manter acessos a arquivos restritos e validar paths; a execução de testes E2E de Windows depende do ambiente disponível.

## Fundação implementada

`src/App.tsx` mantém apenas seleção de página em memória; `src/components/Panel.tsx` compõe áreas reutilizáveis; `src/styles.css` centraliza o sistema visual responsivo, foco visível e contraste. Não há dados de mídia nem armazenamento persistente.

`src-tauri` contém o host Tauri 2 mínimo, sem plugins ou comandos IPC. A capability `main` tem lista vazia de permissões. Compilação nativa ainda exige validação Windows. FFmpeg e SQLite no diagrama original são planos, não dependências instaladas.
