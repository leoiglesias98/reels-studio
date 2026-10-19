import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
export function Dialog({
  title,
  busy = false,
  close,
  children,
}: {
  title: string;
  busy?: boolean;
  close(): void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    if (dialog?.showModal && !dialog.open) dialog.showModal();
    else dialog?.setAttribute("open", "");
    return () => {
      dialog?.close?.();
      opener?.focus();
    };
  }, []);
  return (
    <dialog
      className="model-dialog export-dialog"
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <span className="eyebrow">EXPORTAÇÃO LOCAL / REELS STUDIO</span>
      <h2 id={id}>{title}</h2>
      {children}
    </dialog>
  );
}
