/** Small original line icons; no runtime icon library or network font. */
export function Icon({
  name,
}: {
  name: "Estúdio" | "Biblioteca" | "Modelos" | "Fila" | "Configurações";
}) {
  const paths = {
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
