import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Icon } from "../components/Icon";
import type { LibraryClient } from "./types";
import { thumbnails } from "./thumbnails";
export function Thumbnail({
  id,
  name,
  client,
  ready,
  small = false,
}: {
  id: string;
  name: string;
  client: LibraryClient;
  ready: boolean;
  small?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const cache = thumbnails(client);
  useEffect(() => {
    const element = ref.current;
    if (!element || !ready || !client.thumbnail) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setVisible(entries.some((entry) => entry.isIntersecting));
      },
      { rootMargin: "120px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [id, ready, client]);
  const subscribe = useCallback(
    (listener: () => void) =>
      visible && ready ? cache.subscribe(id, listener) : () => {},
    [cache, id, visible, ready],
  );
  const state = useSyncExternalStore(subscribe, () => cache.snapshot(id));
  return (
    <div
      ref={ref}
      className={`thumbnail ${small ? "thumbnail-small" : ""}`}
      title={
        state.error ??
        (state.url
          ? `Quadro original de ${name}; sem composição`
          : "Miniatura local sob demanda")
      }
    >
      {state.url ? (
        <img
          src={state.url}
          alt=""
          decoding="async"
          onError={() => cache.failed(id)}
        />
      ) : (
        <div className="thumbnail-fallback">
          <Icon name="video" />
          {!small && (
            <span>
              {!ready
                ? "Análise pendente ou com erro"
                : state.error || !client.thumbnail
                  ? "Miniatura indisponível"
                  : "Preparando miniatura…"}
            </span>
          )}
        </div>
      )}
      {!small && state.error && client.thumbnail && ready && (
        <button
          className="thumbnail-retry"
          aria-label={`Tentar miniatura de ${name}`}
          onClick={() => cache.retry(id)}
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}
