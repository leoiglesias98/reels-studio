import type { ReactNode } from "react";
export function Panel({
  title,
  children,
  collapsible = false,
}: {
  collapsible?: boolean;
  title: string;
  children: ReactNode;
}) {
  if (collapsible)
    return (
      <details className="panel settings-details">
        <summary>
          <h2>{title}</h2>
        </summary>
        <div className="settings-details-body">{children}</div>
      </details>
    );
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
