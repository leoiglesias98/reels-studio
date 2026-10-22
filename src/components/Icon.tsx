/** Small original line icons; no runtime icon library or network font. */
export function Icon({
  name,
}: {
  name:
    | "Estúdio"
    | "Biblioteca"
    | "Modelos"
    | "Fila"
    | "Configurações"
    | "video"
    | "text"
    | "image"
    | "visual"
    | "undo"
    | "redo"
    | "reset"
    | "apply"
    | "import"
    | "folder"
    | "eye"
    | "eye-off"
    | "lock"
    | "unlock"
    | "shield"
    | "arrow"
    | "focus"
    | "remove";
}) {
  const paths = {
    remove: "M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
    focus: "M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5 M9 9h6v6H9z",
    video: "M4 5h16v14H4z M10 9l5 3-5 3z",
    text: "M5 5h14 M12 5v15 M8 20h8 M5 5v3 M19 5v3",
    image: "M4 4h16v16H4z M4 16l5-5 4 4 3-3 4 4 M15 8h.01",
    visual: "M12 3l8 9-8 9-8-9z M4 12h16",
    undo: "M8 5L3 10l5 5 M3 10h11a6 6 0 010 12",
    redo: "M16 5l5 5-5 5 M21 10H10a6 6 0 000 12",
    reset: "M4 10a8 8 0 118 10 M4 4v6h6",
    apply: "M4 12l5 5L20 6",
    import: "M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5",
    folder: "M3 7h7l2 3h9v10H3z M3 7V4h7l2 3h8v3",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 11-6 0 3 3 0 016 0",
    "eye-off":
      "M3 3l18 18 M7 6c-3 2-5 6-5 6s4 7 10 7c2 0 4-1 5-2 M11 5h1c6 0 10 7 10 7s-1 2-3 4",
    lock: "M6 10h12v11H6z M8 10V6a4 4 0 018 0v4",
    unlock: "M6 10h12v11H6z M8 10V6a4 4 0 018 0",
    shield: "M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6",
    arrow: "M4 12h16 M14 6l6 6-6 6",
    Estúdio: "M4 4h16v16H4z M9 4v16 M9 9h11 M13 12l4 2.5-4 2.5z",
    Biblioteca: "M3 6h7l2 3h9v11H3z M3 6V4h7l2 2h8v3",
    Modelos: "M4 4h6v7H4z M14 4h6v7h-6z M4 15h6v5H4z M14 15h6v5h-6z",
    Fila: "M4 5h12 M4 10h12 M4 15h7 M16 14l5 3-5 3z",
    Configurações: "M4 7h16 M4 17h16 M9 4v6 M16 14v6",
  };
  return (
    <svg
      aria-hidden="true"
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
