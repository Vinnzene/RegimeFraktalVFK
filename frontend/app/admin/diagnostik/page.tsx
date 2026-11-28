"use client";

import { useEffect, useState } from "react";
import FittingLab from "@/components/admin/FittingLab";
import WaveletLab from "@/components/admin/WaveletLab";
import YellowbrickLab from "@/components/admin/YellowbrickLab";

type AdminTab = "yellowbrick" | "fitting" | "wavelet";

const TABS: { key: AdminTab; label: string; hint: string }[] = [
  {
    key: "yellowbrick",
    label: "Metrik Yellowbrick",
    hint: "Classification Report, Confusion Matrix, Prediction Error, ROC-AUC, dan Precision-Recall Curve",
  },
  {
    key: "fitting",
    label: "Diagnosis Overfitting",
    hint: "Perbandingan latih vs validasi vs uji, validitas label, dan kurva belajar walk-forward",
  },
  {
    key: "wavelet",
    label: "Tahap 2 · Penduga Wavelet",
    hint: "Eksperimen penduga wavelet pada data sintetis dan kesepakatannya dengan R/S & DFA",
  },
];

/** Halaman lab diagnostik model terpadu khusus admin: Yellowbrick + Fitting + Wavelet. */
export default function AdminDiagnosticsPage() {
  const [tab, setTab] = useState<AdminTab>("yellowbrick");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q === "fitting" || q === "wavelet" || q === "yellowbrick") {
      setTab(q);
    }
  }, []);

  const current = TABS.find((t) => t.key === tab) ?? TABS[0];

  return (
    <div className="mx-auto max-w-[1360px] space-y-4 px-1 pb-10 sm:px-4">
      <header className="flex flex-wrap items-end justify-between gap-3 pt-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-bold tracking-tight text-txt">Diagnostik Model &amp; Lab</h1>
            <span className="rounded border border-accent/40 bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent">
              khusus admin
            </span>
          </div>
          <p className="mt-1 text-[12.5px] text-txtMuted">{current.hint}</p>
        </div>

        <div
          className="inline-flex flex-wrap rounded-xl border border-edge bg-panel p-1 shadow-panel"
          role="tablist"
          aria-label="Menu diagnostik model admin"
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={`rounded-lg px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                  active ? "bg-txt text-panel shadow-sm" : "text-txtDim hover:text-txt"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      {tab === "yellowbrick" && <YellowbrickLab embedded />}
      {tab === "fitting" && <FittingLab embedded />}
      {tab === "wavelet" && <WaveletLab embedded />}
    </div>
  );
}
