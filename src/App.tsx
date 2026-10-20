import { useState } from "react";
import { exportClient as desktopExports } from "./export/client";
import type { ExportClient } from "./export/client";
import { useExport } from "./export/useExport";
import { ExportDialog } from "./export/ExportDialog";
import { Queue } from "./export/Queue";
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
  exportsClient = desktopExports,
}: {
  client?: LibraryClient;
  artworkClient?: ArtworkClient;
  presetsClient?: PresetClient;
  exportsClient?: ExportClient;
} = {}) {
  const library = useLibrary(client);
  const editor = useEditor(library.items, artworkClient);
  const presets = usePresets(editor, library, presetsClient);
  const exports = useExport(exportsClient);
  const [exportIds, setExportIds] = useState<string[] | null>(null);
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
          <div className="eyebrow">REELS STUDIO / COMPOSIÇÃO LOCAL</div>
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
            {(page === "Estúdio" || page === "Biblioteca") &&
              library.items.length > 0 && (
                <div className="export-toolbar">
                  <div>
                    <strong>
                      {editor.selectedIds.length} vídeos selecionados
                    </strong>
                    <span>Composição própria → MP4 local</span>
                  </div>
                  {page === "Biblioteca" && (
                    <>
                      <button className="secondary" onClick={editor.selectAll}>
                        Selecionar analisados
                      </button>
                      <button className="link" onClick={editor.clearSelection}>
                        Limpar seleção
                      </button>
                    </>
                  )}
                  <button
                    className="primary"
                    disabled={
                      !exportsClient.available || !editor.selectedIds.length
                    }
                    onClick={() => setExportIds([...editor.selectedIds])}
                  >
                    Exportar selecionados
                  </button>
                  {page === "Estúdio" && (
                    <button
                      className="secondary"
                      disabled={!exportsClient.available || !editor.active}
                      onClick={() =>
                        editor.active && setExportIds([editor.active.id])
                      }
                    >
                      Exportar vídeo atual
                    </button>
                  )}
                </div>
              )}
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
                    <p>
                      {exports.status
                        ? `${exports.status.overview.total} tarefas salvas · ${exports.status.overview.finished} finalizadas`
                        : "Consulte sua fila local de exportação."}
                    </p>
                    <button className="link" onClick={() => setPage("Fila")}>
                      Ver fila →
                    </button>
                  </Panel>
                </div>
              </>
            ) : page === "Biblioteca" ? (
              <Library
                state={library}
                selection={editor.selected}
                toggle={editor.toggle}
                exportVideo={(id) => setExportIds([id])}
                canExport={exportsClient.available}
              />
            ) : page === "Configurações" ? (
              <Panel title="Privacidade por padrão">
                <dl>
                  <dt>Armazenamento</dt>
                  <dd>SQLite local: modelos, recursos e última sessão</dd>
                  <dt>Conexões externas do aplicativo</dt>
                  <dd>Nenhum serviço online integrado</dd>
                  <dt>Processamento de mídia</dt>
                  <dd>
                    FFprobe para análise · FFmpeg local para exportar MP4 H.264
                    / AAC
                  </dd>
                </dl>
                <p className="muted">
                  As preferências editáveis serão adicionadas quando houver
                  funções configuráveis.
                </p>
              </Panel>
            ) : (
              <Queue state={exports} />
            )}
          </div>
          {exportIds && (
            <ExportDialog
              ids={exportIds}
              editor={editor}
              client={exportsClient}
              close={() => setExportIds(null)}
              queued={() => {
                setExportIds(null);
                setPage("Fila");
                void exports.refresh().catch(() => {});
              }}
            />
          )}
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
