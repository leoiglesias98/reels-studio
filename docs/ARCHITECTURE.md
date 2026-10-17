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
