"use client";

import { useState } from "react";
import { useAppConfig } from "@/components/ConfigContext";
import TimeframeToggle from "@/components/TimeframeToggle";

/** Bar parameter global. */
export default function ParameterBar({ showTimeframe = true }: { showTimeframe?: boolean }) {
  const { config, loading, error } = useAppConfig();
  const [open, setOpen] = useState(false);

  if (error) {
    return (
      <div className="rounded border border-bearish/40 bg-bearish/10 px-3 py-2 text-[12px] text-bearish">
        Server analisis belum dapat dihubungi ({error}). Pastikan layanan backend berjalan, lalu muat ulang halaman.
      </div>
    );
  }
  if (loading || !config) {
    return <div className="h-9 animate-pulse rounded border border-edge bg-panel" />;
  }

  const items: [string, string, string][] = [
    ["Jendela", `${config.analysis.L} bar`, "Jumlah bar harga yang dianalisis dalam satu jendela pengamatan"],
    ["Wavelet", `db4 (${config.analysis.J} level)`, "Dekomposisi Stationary Wavelet Transform"],
    ["Ambang ragu", `${Math.round(config.model.tau * 100)}%`, "Batas keyakinan minimum model sebelum hasil ditandai ragu"],
    ["Jeda uji", `${config.model.purge_gap} bar`, "Jarak pemisah antara data latih dan data uji"],
    ...((config.analysis.threshold_mode ?? "quantile") === "quantile"
      ? ([
          [
            "Ambang label",
            config.analysis.threshold_source === "full_history" ? "Kuantil seluruh riwayat" : "Kuantil data latih",
            "Batas Hurst dan DFA dihitung dari sebaran nilai pada data latih",
          ],
        ] as [string, string, string][])
      : ([
          ["Batas Hurst", config.analysis.hurst_threshold.join("–"), "Rentang batas bawah dan atas Hurst"],
          ["Batas DFA", config.analysis.dfa_threshold.join("–"), "Rentang batas bawah dan atas DFA"],
        ] as [string, string, string][])),
  ];

  return (
    <div className="rounded-md border border-edge bg-panel px-3 py-2">
      <div className="flex flex-wrap items-center gap-3">
        {showTimeframe && (
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-txtDim">Skala waktu:</span>
            <TimeframeToggle />
            <span className="hidden text-[11px] text-txtMuted md:inline">
              1H = tiap bar 1 jam (detail) · 4H = tiap bar 4 jam (lebih tenang)
            </span>
          </div>
        )}
        <button
          onClick={() => setOpen((v) => !v)}
          className="ml-auto rounded border border-edge px-2 py-1 text-[11px] text-txtMuted transition hover:border-edgeBright hover:text-txtDim"
        >
          {open ? "Sembunyikan parameter teknis" : "Parameter teknis"}
        </button>
      </div>

      {open && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-edge pt-2">
          {items.map(([k, v, hint]) => (
            <span key={k} className="chip cursor-help" title={hint}>
              {k}: <span className="text-txt">{v}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
