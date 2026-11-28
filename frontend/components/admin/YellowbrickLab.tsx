"use client";

import { useEffect, useState } from "react";

type SplitMetrics = {
  n: number;
  correct: number;
  accuracy: number;
  balanced_accuracy: number;
  macro_f1: number;
  roc_auc: Record<string, number>;
  average_precision: Record<string, number>;
};

type Manifest = Record<string, SplitMetrics>;

type ChartDef = {
  key: string;
  title: string;
  subtitle: string;
  wide?: boolean;
};

const CHARTS: ChartDef[] = [
  {
    key: "classification_report",
    title: "Classification Report",
    subtitle: "Ringkasan Precision, Recall, F1-Score, dan jumlah jendela uji (support) untuk ketiga kondisi pasar.",
    wide: true,
  },
  {
    key: "confusion_matrix",
    title: "Confusion Matrix",
    subtitle: "Perbandingan kelas sebenarnya (baris) dengan hasil identifikasi model (kolom).",
  },
  {
    key: "prediction_error",
    title: "Class Prediction Error",
    subtitle: "Sebaran komposisi kelas sebenarnya pada tiap kategori hasil prediksi model.",
  },
  {
    key: "rocauc",
    title: "ROC Curves & AUC",
    subtitle: "Kemampuan pemisahan tiap kelas terhadap probabilitas prediksi (beserta kurva rata-rata micro/macro).",
  },
  {
    key: "pr_curve",
    title: "Precision-Recall Curve",
    subtitle: "Keseimbangan presisi dan recall per kelas beserta kurva referensi nilai F1 (iso-F1).",
  },
];

const pct = (v: number, d = 2) => `${(v * 100).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d })}%`;
const card = "rounded-xl border border-edge bg-panel p-5 shadow-panel";

/** Galeri metrik evaluasi Yellowbrick (Python) khusus sisi admin. */
export default function YellowbrickLab({ embedded = false }: { embedded?: boolean }) {
  const [tf, setTf] = useState<"1h" | "4h">("1h");
  const [split, setSplit] = useState<"backtest" | "walk_forward">("backtest");
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState<{ src: string; title: string; subtitle: string } | null>(null);

  useEffect(() => {
    fetch("/api/admin/yellowbrick?manifest=1", { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`);
        setManifest(body);
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomed(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomed]);

  const activeKey = `${tf}_${split}`;
  const metrics = manifest?.[activeKey];

  return (
    <div className="space-y-4">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-txt">
              {embedded ? "Visualisasi Metrik Yellowbrick (Python)" : "Metrik Evaluasi Yellowbrick"}
            </h2>
            <p className="mt-1 text-[12.5px] text-txtMuted">
              Dirender langsung dengan pustaka Python Yellowbrick dari keluaran probabilitas ensemble 3 model Hybrid Attention-BiLSTM.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-edge p-0.5 text-[12px]">
              {(
                [
                  ["backtest", "Backtest (15% Akhir)"],
                  ["walk_forward", "Walk-Forward (5 Tahap)"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSplit(k)}
                  className={`rounded-md px-3 py-1 font-semibold ${
                    split === k ? "bg-txt text-panel" : "text-txtDim hover:text-txt"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex rounded-lg border border-edge p-0.5 text-[12px]">
              {(["1h", "4h"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTf(t)}
                  className={`rounded-md px-3.5 py-1 font-semibold ${
                    tf === t ? "bg-txt text-panel" : "text-txtDim hover:text-txt"
                  }`}
                >
                  {t.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-lg border border-bearish/30 bg-bearish/5 px-3 py-2 text-[12.5px] text-bearish">
            {error}
          </p>
        )}

        {metrics && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-edge bg-surface/40 px-4 py-3">
              <div className="metric-label">Ketepatan keseluruhan</div>
              <div className="mt-1 font-mono text-[22px] font-bold text-txt">{pct(metrics.accuracy)}</div>
              <div className="text-[11.5px] text-txtMuted">
                {metrics.correct.toLocaleString("id-ID")} / {metrics.n.toLocaleString("id-ID")} jendela
              </div>
            </div>
            <div className="rounded-lg border border-edge bg-surface/40 px-4 py-3">
              <div className="metric-label">Balanced accuracy</div>
              <div className="mt-1 font-mono text-[22px] font-bold text-txt">{pct(metrics.balanced_accuracy)}</div>
              <div className="text-[11.5px] text-txtMuted">Rata-rata recall tiga kelas</div>
            </div>
            <div className="rounded-lg border border-edge bg-surface/40 px-4 py-3">
              <div className="metric-label">Macro F1-score</div>
              <div className="mt-1 font-mono text-[22px] font-bold text-txt">{pct(metrics.macro_f1)}</div>
              <div className="text-[11.5px] text-txtMuted">Bobot setara tiap kelas</div>
            </div>
            <div className="rounded-lg border border-edge bg-surface/40 px-4 py-3">
              <div className="metric-label">ROC-AUC per kelas</div>
              <div className="mt-1.5 space-y-0.5 font-mono text-[11.5px] text-txtDim">
                {Object.entries(metrics.roc_auc).map(([cls, val]) => (
                  <div key={cls} className="flex justify-between gap-2">
                    <span className="font-sans text-txtMuted">{cls}</span>
                    <span className="font-semibold text-txt">{val.toLocaleString("id-ID", { minimumFractionDigits: 3 })}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {CHARTS.map((c) => {
          const filename = `${tf}_${split}_${c.key}.png`;
          const src = `/api/admin/yellowbrick?file=${encodeURIComponent(filename)}`;
          return (
            <section key={c.key} className={`${card} ${c.wide ? "lg:col-span-2" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-[14.5px] font-semibold text-txt">{c.title}</h3>
                  <p className="mt-0.5 text-[12px] text-txtMuted">{c.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setZoomed({ src, title: `${c.title} · ${tf.toUpperCase()}`, subtitle: c.subtitle })}
                  className="rounded-md border border-edge bg-surface px-2.5 py-1 text-[11px] font-medium text-txtDim transition hover:border-edgeBright hover:text-txt"
                >
                  Perbesar
                </button>
              </div>
              <div className="mt-3 overflow-hidden rounded-lg border border-edge bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`${c.title} BTC/USDT ${tf.toUpperCase()} (${split})`}
                  onClick={() => setZoomed({ src, title: `${c.title} · ${tf.toUpperCase()}`, subtitle: c.subtitle })}
                  className={`mx-auto h-auto cursor-zoom-in rounded ${c.wide ? "max-h-[420px]" : "w-full"}`}
                  loading="lazy"
                />
              </div>
            </section>
          );
        })}
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setZoomed(null)}
          role="dialog"
          aria-modal="true"
          aria-label={zoomed.title}
        >
          <div
            className="max-h-[92vh] w-full max-w-4xl overflow-auto rounded-xl border border-edge bg-panel p-4 shadow-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h4 className="text-[15px] font-semibold text-txt">{zoomed.title}</h4>
                <p className="text-[12px] text-txtMuted">{zoomed.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                className="rounded-md border border-edge bg-surface px-3 py-1 text-[12px] font-medium text-txtDim hover:text-txt"
              >
                Tutup
              </button>
            </div>
            <div className="rounded-lg bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={zoomed.src} alt={zoomed.title} className="mx-auto h-auto max-h-[75vh] w-auto" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
