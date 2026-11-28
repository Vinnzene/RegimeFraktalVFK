"use client";

/** Pembungkus panel standar. */
export default function Panel({
  title,
  subtitle,
  badges,
  actions,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  badges?: string[];
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel flex flex-col ${className}`}>
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="panel-title">{title}</h2>
          {subtitle && <p className="panel-sub">{subtitle}</p>}
          {badges && badges.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {badges.map((b) => (
                <span key={b} className="chip text-txt">
                  {b}
                </span>
              ))}
            </div>
          )}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </header>

      <div className="flex-1">{children}</div>
    </section>
  );
}
