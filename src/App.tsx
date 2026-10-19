import { useState } from "react";
import { presetClient as desktopPresets } from "./presets/client";
import type { PresetClient } from "./presets/client";
import { usePresets } from "./presets/usePresets";
import { Models, SessionStatus } from "./presets/Models";
import { Panel } from "./components/Panel";
import { Library } from "./library/Library";
import { useLibrary } from "./library/useLibrary";
import { Editor } from "./editor/Editor";
import { useEditor } from "./editor/useEditor";
import { artworkClient as desktopArtwork } from "./editor/client";
import type { ArtworkClient } from "./editor/model";
import { desktopClient } from "./library/client";
import type { LibraryClient } from "./library/types";
export const pages = [
  "Estúdio",
  "Biblioteca",
  "Fila",
  "Configurações",
] as const;
type Page = (typeof pages)[number];
export function App({
  client = desktopClient,
  artworkClient = desktopArtwork,
  presetsClient = desktopPresets,
}: {
  client?: LibraryClient;
  artworkClient?: ArtworkClient;
  presetsClient?: PresetClient;
} = {}) {
  const library = useLibrary(client);
  const editor = useEditor(library.items, artworkClient);
  const presets = usePresets(editor, library, presetsClient);
  const [page, setPage] = useState<Page>("Estúdio");
  return (
    <div className="app">
      <a className="skip" href="#conteudo">
        Pular para o conteúdo
      </a>
      <aside>
        <a className="brand" href="#conteudo" aria-label="Reels Studio início">
          <span className="mark">R</span>
          <span>
            REELS<span className="brand-sub">STUDIO / LOCAL</span>
          </span>
        </a>
        <div className="nav-label">ÁREA DE TRABALHO</div>
        <nav aria-label="Navegação principal">
          {pages.map((item, i) => (
            <button
              key={item}
              aria-current={page === item ? "page" : undefined}
              onClick={() => setPage(item)}
            >
              <span aria-hidden="true">{["◫", "▤", "☷", "⚙"][i]}</span>
              {item}
            </button>
          ))}
        </nav>
        <div className="privacy">
          <span className="dot" /> Seu espaço. Seus arquivos.
          <p>
            Processamento local.
            <br />
            Sem uploads ou telemetria.
          </p>
        </div>
        <small>EDITOR LOCAL · v0.1.0</small>
      </aside>
      <div className="workspace">
        <header>
          <span>
            Workspace pessoal <span className="muted">/ {page}</span>
          </span>
          <span className="badge">LOCAL FIRST</span>
        </header>
        <main
          id="conteudo"
          tabIndex={-1}
          className={
            page === "Estúdio" && library.items.length
              ? "studio-main"
              : undefined
          }
        >
          <div className="eyebrow">REELS STUDIO / MISSÃO 3</div>
          <h1>{page}</h1>
          <p className="intro">
            {page === "Estúdio"
              ? "Uma composição própria. Todos os vídeos do seu lote."
              : page === "Biblioteca"
                ? "Todos os seus arquivos, em um só lugar."
                : page === "Fila"
                  ? "Acompanhe cada etapa das suas exportações."
                  : "Uma base privada para o seu fluxo de trabalho."}
          </p>
          {presetsClient.available && <SessionStatus state={presets} />}
          <div inert={presets.initializing || presets.sessionChoice}>
            {page === "Estúdio" && <Models state={presets} />}
            {page === "Estúdio" &&
            (library.items.length > 0 || !!presets.activeModel) ? (
              <Editor
                items={library.items}
                client={client}
                state={editor}
                onLibrary={() => setPage("Biblioteca")}
              />
            ) : page === "Estúdio" ? (
              <>
                <div className="hero">
                  <div>
                    <span className="badge">
                      SUA PRÓXIMA CRIAÇÃO COMEÇA AQUI
                    </span>
                    <h2>
                      Crie em escala.
                      <br />
                      <em>Mantenha o controle.</em>
                    </h2>
                    <p>
                      Importe seus vídeos e analise cada detalhe.
                      <br />
                      Tudo acontece no seu computador.
                    </p>
                    <button
                      className="primary"
                      disabled={!client.available || !!library.busy}
                      onClick={() => {
                        setPage("Biblioteca");
                        void library.importVideos(false);
                      }}
                    >
                      Importar vídeos
                    </button>
                  </div>
                  <div className="frame-art" aria-hidden="true">
                    <div className="frame back" />
                    <div className="frame front">
                      <span>9:16</span>
                      <div className="play">▷</div>
                      <div className="lines">
                        ━━━━
                        <br />
                        ━━━
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid">
                  <Panel title="01 / Biblioteca">
                    <p>Comece com seus arquivos locais.</p>
                    <button
                      className="link"
                      onClick={() => setPage("Biblioteca")}
                    >
                      Explorar biblioteca →
                    </button>
                  </Panel>
                  <Panel title="02 / Fila de exportação">
                    <p>Nenhuma tarefa em processamento.</p>
                    <button className="link" onClick={() => setPage("Fila")}>
                      Ver fila →
                    </button>
                  </Panel>
                </div>
              </>
            ) : page === "Biblioteca" ? (
              <Library state={library} />
            ) : page === "Configurações" ? (
              <Panel title="Privacidade por padrão">
                <dl>
                  <dt>Armazenamento</dt>
                  <dd>SQLite local: modelos, recursos e última sessão</dd>
                  <dt>Conexões externas do aplicativo</dt>
                  <dd>Nenhum serviço online integrado</dd>
                  <dt>Processamento de mídia</dt>
                  <dd>
                    FFprobe local para análise · FFmpeg de renderização ainda
                    não integrado
                  </dd>
                </dl>
                <p className="muted">
                  As preferências editáveis serão adicionadas quando houver
                  funções configuráveis.
                </p>
              </Panel>
            ) : (
              <Panel title="Nenhuma exportação na fila">
                <div className="empty-icon" aria-hidden="true">
                  ☷
                </div>
                <p>
                  O processamento e a fila persistente serão implementados em
                  uma missão futura.
                </p>
                <button disabled>Exportar · indisponível</button>
              </Panel>
            )}
          </div>
          <footer>
            <span>
              <span className="dot" /> Ambiente local e privado
            </span>
            <span>Editor visual · processamento local</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
