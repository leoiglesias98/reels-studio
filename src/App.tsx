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
import { Icon } from "./components/Icon";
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
  "Modelos",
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
            REELS
            <span className="brand-sub">
              STUDIO <b>2.0</b>
            </span>
          </span>
        </a>
        <div className="nav-label">CRIAR E ORGANIZAR</div>
        <nav aria-label="Navegação principal">
          {pages.map((item) => (
            <button
              key={item}
              title={item}
              aria-current={page === item ? "page" : undefined}
              onClick={() => {
                setPage(item);
                if (item === "Modelos") presets.setOpen(true);
              }}
            >
              <Icon name={item} />
              {item}
              {(item === "Biblioteca" || item === "Fila") && (
                <span className="nav-count" aria-hidden="true">
                  {item === "Biblioteca"
                    ? library.items.length
                    : (exports.status?.overview.waiting ?? 0)}
                </span>
              )}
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
            Meu espaço <span className="muted">/ {page}</span>
          </span>
          <span className="header-local">
            <span className="dot" /> Processamento local
          </span>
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
          <div className="eyebrow">SEU ESPAÇO DE CRIAÇÃO</div>
          <h1>{page}</h1>
          <p className="intro">
            {page === "Estúdio"
              ? "Uma composição própria. Todos os vídeos do seu lote."
              : page === "Biblioteca"
                ? "Todos os seus arquivos, em um só lugar."
                : page === "Modelos"
                  ? "Seu estilo, pronto para o próximo lote."
                  : page === "Fila"
                    ? "Acompanhe cada etapa das suas exportações."
                    : "Uma base privada para o seu fluxo de trabalho."}
          </p>
          {presetsClient.available && <SessionStatus state={presets} />}
          <div inert={presets.initializing || presets.sessionChoice}>
            <div className={page === "Estúdio" ? "studio-tools" : "page-tools"}>
              {page === "Estúdio" && <Models state={presets} compact />}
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
                        <button
                          className="secondary"
                          onClick={editor.selectAll}
                        >
                          Selecionar analisados
                        </button>
                        <button
                          className="link"
                          onClick={editor.clearSelection}
                        >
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
            </div>
            {page === "Estúdio" &&
            (library.items.length > 0 || !!presets.activeModel) ? (
              <Editor
                exports={exports}
                onQueue={(group) => {
                  exports.setGroup(group);
                  setPage("Fila");
                }}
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
            ) : page === "Modelos" ? (
              <Models
                state={presets}
                onPreview={() => {
                  presets.setOpen(false);
                  setPage("Estúdio");
                }}
              />
            ) : page === "Configurações" ? (
              <div className="settings-grid">
                <Panel title="Privacidade por padrão">
                  <dl>
                    <dt>Armazenamento</dt>
                    <dd>SQLite local: modelos, recursos e última sessão</dd>
                    <dt>Conexões externas do aplicativo</dt>
                    <dd>Nenhum serviço online integrado</dd>
                    <dt>Processamento de mídia</dt>
                    <dd>
                      FFprobe para análise · FFmpeg local para exportar MP4
                      H.264 / AAC
                    </dd>
                  </dl>
                  <p className="muted">
                    As preferências editáveis serão adicionadas quando houver
                    funções configuráveis.
                  </p>
                </Panel>
                <Panel title="Ferramentas de mídia">
                  <p>O aplicativo usa as ferramentas do seu computador.</p>
                  <dl>
                    <dt>Análise de vídeos</dt>
                    <dd>
                      {library.diagnostic?.message ??
                        "Diagnóstico ainda não disponível"}
                    </dd>
                    <dt>Exportação</dt>
                    <dd>
                      {exports.status?.error ??
                        (exports.status
                          ? "Fila local disponível. FFmpeg e FFprobe são conferidos ao exportar."
                          : "Abra o aplicativo desktop para consultar a fila.")}
                    </dd>
                  </dl>
                </Panel>
                <Panel title="Dados e continuidade">
                  <p>
                    Modelos, recursos e sessão ficam no SQLite privado. Os
                    vídeos originais permanecem nas pastas escolhidas.
                  </p>
                  <p>
                    Antes de trocar de versão, preserve sua pasta de dados. A
                    restauração revalida os arquivos e pede nova análise.
                  </p>
                </Panel>
                <Panel title="Teclado no Estúdio">
                  <dl>
                    <dt>Setas / Shift + setas</dt>
                    <dd>Mover 1 / 10 pixels</dd>
                    <dt>Ctrl + Z / Ctrl + Shift + Z</dt>
                    <dd>Desfazer / refazer</dd>
                    <dt>Escape / Delete</dt>
                    <dd>Cancelar gesto / remover camada editável</dd>
                    <dt>Alt durante arraste</dt>
                    <dd>Desativar encaixe ao centro</dd>
                  </dl>
                </Panel>
              </div>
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
