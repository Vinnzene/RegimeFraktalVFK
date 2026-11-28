"use client";

import { useState } from "react";

/** Panel yang dapat dilipat. */
export default function CollapsiblePanel({
  title,
  subtitle,
  badges,
  defaultOpen = false,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  badges?: string[];
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className={`rounded-md border border-edge bg-panel shadow-panel ${className}`}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-4 py-2.5 text-left transition-colors hover:bg-surface/40"
      >
        <span
          className={`text-txtMuted transition-transform ${open ? "rotate-90" : ""}`}
          aria-hidden
        >
          ▸
        </span>
        <span className="panel-title">{title}</span>
        {subtitle && !open && (
          <span className="truncate text-2xs text-txtMuted">· {subtitle}</span>
        )}
        {badges && open && (
          <span className="ml-auto flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <span key={b} className="chip text-txt">
                {b}
              </span>
            ))}
          </span>
        )}
      </button>

      {open && (
        <div className="border-t border-edge px-4 pb-3 pt-3">
          {subtitle && <p className="panel-sub mb-3">{subtitle}</p>}
          {children}
        </div>
      )}
    </section>
  );
}
