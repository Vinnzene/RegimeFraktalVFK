"use client";

import { useEffect, useState } from "react";
import CandlestickChart from "@/components/CandlestickChart";
import Disclaimer from "@/components/Disclaimer";
import HowToRead from "@/components/HowToRead";
import { useRecentRegimes } from "@/components/MarketSummary";
import RegimeHistoryTable from "@/components/RegimeHistoryTable";
import RegimeLegend from "@/components/RegimeLegend";
import { ArtiKondisi, KondisiHeader, KondisiPanel, SebaranKondisi } from "@/components/RingkasanSimple";
import { useAppConfig } from "@/components/ConfigContext";
import { ApiState, useApi } from "@/components/useApi";
import ChartCredits from "@/components/ChartCredits";
import { api } from "@/lib/api-client";

export default function DashboardPage() {
  const { timeframe, config } = useAppConfig();
  const symbol = config?.data.symbol ?? "BTCUSDT";

  const [chartHeight, setChartHeight] = useState(480);
  // Rincian tambahan dilipat secara bawaan agar halaman utama tetap ringkas.
  const [showMore, setShowMore] = useState(false);
  useEffect(() => {
    // Grafik mengisi sisa tinggi layar di bawah menu, judul, dan baris rincian.
    const resize = () => setChartHeight(Math.max(360, Math.min(720, window.innerHeight - 256)));
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  // Seluruh riwayat, tidak dipotong; hasil di-cache per timeframe.
  const ohlcv = useApi(() => api.ohlcvHistory(timeframe), [timeframe]);
  // Detektor resmi untuk kedua timeframe: yang aktif untuk grafik dan kartu utama.
  const ai1h = useApi(() => api.aiRegime("1h"), []);
  const ai4h = useApi(() => api.aiRegime("4h"), []);
  const regime = timeframe === "4h" ? ai4h : ai1h;

  // Chart harga hanya menunggu OHLCV; overlay regime menyusul.
  const loading = ohlcv.loading;
  const error = ohlcv.error;

  const candles = ohlcv.data?.candles ?? [];
  const series = regime.data?.series ?? [];
  const distribution = regime.data?.distribution ?? {};
  const recent = useRecentRegimes(series);
  const detector = regime.data?.detector;
  const tau = detector?.abstain_tau ?? 0.75;

  const allTime = Object.entries(distribution)
    .map(([key, v]) => ({ key, share: v.share }))
    .filter((r) => r.share > 0)
    .sort((a, b) => b.share - a.share);

  return (
    <div className="flex min-h-full flex-col bg-panel">
      {config?.runtime.use_mock && (
        <div className="px-5 pt-3">
          <Disclaimer variant="mock" />
        </div>
      )}
      {(loading || error) && (
        <div className="p-5">
          <ApiState loading={loading} error={error} />
        </div>
      )}

      {!loading && !error && (
        <>
          {regime.error && (
            <div className="mx-5 mt-3 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-[12px] text-warn">
              Analisis kondisi pasar gagal dimuat ({regime.error}). Grafik harga tetap ditampilkan.
            </div>
          )}

          {/* Satu permukaan tanpa kartu: grafik di kiri, panel kondisi di kanan, dipisah garis. */}
          <div className="grid flex-1 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div data-tour="chart" className="min-w-0">
              <div data-tour="overview" className="border-b border-edge px-5 py-4">
                <KondisiHeader symbol={symbol} timeframe={timeframe} active={regime.data} />
              </div>
              <CandlestickChart
                candles={candles}
                regimes={series}
                height={chartHeight}
                symbol={symbol}
                timeframe={timeframe}
                defaultRange="3M"
                showToolbar={false}
                legend={<RegimeLegend compact />}
                abstainTau={tau}
                flat
              />
            </div>

            <KondisiPanel symbol={symbol} timeframe={timeframe} ai1h={ai1h.data} ai4h={ai4h.data} candles={candles} />
          </div>

          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
            className="flex w-full items-center gap-2.5 border-t border-edge px-5 py-3 text-left transition hover:bg-surface/50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          >
            <span className={`text-txtMuted transition-transform ${showMore ? "rotate-90" : ""}`} aria-hidden>
              ▸
            </span>
            <span className="text-[14px] font-medium text-txt">{showMore ? "Sembunyikan rincian" : "Rincian lainnya"}</span>
            {!showMore && <span className="hidden text-[13px] text-txtMuted sm:inline">· riwayat, sebaran, dan arti kondisi</span>}
          </button>

          {showMore && (
            <>
              {/* Riwayat, sebaran, dan arti kondisi: tiga kolom rata. */}
              <div className="grid divide-y divide-edge border-t border-edge xl:grid-cols-[1.1fr_1.15fr_1fr] xl:divide-x xl:divide-y-0">
                <RegimeHistoryTable series={series} tau={tau} timeframe={timeframe} rows={6} />
                <SebaranKondisi recent={recent?.recentShare ?? []} allTime={allTime} switches={recent?.switches ?? null} />
                <ArtiKondisi active={regime.data} />
              </div>

              {/* Panel lipat dipakai halaman lain juga; di sini bingkainya dilepas agar rata. */}
              <div className="border-t border-edge [&>section]:rounded-none [&>section]:border-0 [&>section]:border-b [&>section]:shadow-none">
                <HowToRead />
              </div>

              <ChartCredits className="px-5 py-3" />
            </>
          )}
        </>
      )}
    </div>
  );
}
