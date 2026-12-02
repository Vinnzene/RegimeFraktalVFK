"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import CandlestickChart from "@/components/CandlestickChart";
import ChartCredits from "@/components/ChartCredits";
import { useRecentRegimes } from "@/components/MarketSummary";
import RegimeHistoryTable from "@/components/RegimeHistoryTable";
import RegimeLegend from "@/components/RegimeLegend";
import { formatDate } from "@/components/RegimeOverview";
import { ArtiKondisi, KondisiHeader, KondisiPanel, SebaranKondisi } from "@/components/RingkasanSimple";
import { analyses, SOURCE_META, toCandles, type AnalysisResult } from "@/lib/analyses-client";

/**
 * Hasil satu analisis aset; memantau status sampai deteksi selesai. Segmen alamat berupa ID
 * analisis (16 heksadesimal) atau simbol Top Assets (mis. ETHUSDT) yang hasilnya sudah siap.
 *
 * Tampilannya sama dengan Ringkasan: grafik berpita di kiri, panel kondisi di kanan, rincian
 * dilipat di bawah. Nilai Hurst dan DFA tidak ditampilkan di sini, sama seperti di Ringkasan.
 */

const JOB_ID = /^[0-9a-f]{16}$/;

const BACK =
  "inline-flex min-h-[40px] items-center rounded-xl bg-surface px-3.5 text-[13.5px] font-semibold text-txtDim transition hover:text-txt focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

function BackLink() {
  return (
    <Link href="/analisis" className={BACK}>
      ← Semua aset
    </Link>
  );
}

function Progress({ data }: { data: AnalysisResult | null }) {
  const p = Math.round((data?.progress ?? 0) * 100);
  return (
    <div className="max-w-xl">
      <div className="text-[14px] font-medium text-txt">
        {data?.status === "running" ? "Menjalankan detektor…" : "Menunggu giliran di antrean…"}
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface">
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.max(5, p)}%` }} />
      </div>
      <p className="mt-2 text-[13px] text-txtMuted">Biasanya 10–60 detik. Halaman ini diperbarui otomatis.</p>
    </div>
  );
}

function Result({ d }: { d: AnalysisResult }) {
  const series = useMemo(() => d.series ?? [], [d.series]);
  const candles = useMemo(() => toCandles(d.candles), [d.candles]);
  const recent = useRecentRegimes(series);
  const tau = d.detector?.abstain_tau ?? 0.75;
  const tf = d.timeframe.toUpperCase();
  const label = d.symbol.replace("USDT", "/USDT");

  const [chartHeight, setChartHeight] = useState(480);
  const [showMore, setShowMore] = useState(false);
  useEffect(() => {
    // Sama dengan Ringkasan: grafik mengisi sisa tinggi layar di bawah menu dan judul.
    const resize = () => setChartHeight(Math.max(360, Math.min(720, window.innerHeight - 256)));
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  const allTime = Object.entries(d.distribution ?? {})
    .map(([key, v]) => ({ key, share: v.share }))
    .filter((r) => r.share > 0)
    .sort((a, b) => b.share - a.share);

  const updated = new Date((d.updated_at ?? d.created_at) * 1000).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <>
      <div className="grid flex-1 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <div className="border-b border-edge px-5 py-4">
            <KondisiHeader symbol={d.symbol} timeframe={d.timeframe} active={d} end={<BackLink />} />
          </div>
          <CandlestickChart
            candles={candles}
            regimes={series}
            height={chartHeight}
            symbol={d.symbol}
            timeframe={d.timeframe}
            defaultRange="ALL"
            showToolbar={false}
            legend={<RegimeLegend compact />}
            abstainTau={tau}
            flat
          />
        </div>

        <KondisiPanel
          symbol={d.symbol}
          timeframe={d.timeframe}
          single={d}
          candles={candles}
          footer={
            <div className="space-y-2 text-[13px] leading-relaxed text-txtMuted">
              <p>
                {d.n_bars?.toLocaleString("id-ID")} bar {tf} dari {SOURCE_META[d.source]?.label ?? d.source}
                {d.first_time && d.last_time ? `, ${formatDate(d.first_time)} – ${formatDate(d.last_time)}` : ""}.{" "}
                {d.top_asset ? `Diperbarui otomatis, terakhir ${updated}.` : `Dianalisis ${updated}.`}
              </p>
              {d.experimental && (
                <p>
                  <span className="font-medium text-warn">Eksperimental.</span> Model divalidasi pada BTC/USDT 1H dan 4H; hasil untuk {label} {tf}{" "}
                  belum divalidasi khusus.
                </p>
              )}
            </div>
          }
        />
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
          <div className="grid divide-y divide-edge border-t border-edge xl:grid-cols-[1.1fr_1.15fr_1fr] xl:divide-x xl:divide-y-0">
            <RegimeHistoryTable series={series} tau={tau} timeframe={d.timeframe} rows={6} />
            <SebaranKondisi
              recent={recent?.recentShare ?? []}
              allTime={allTime}
              switches={recent?.switches ?? null}
              allTimeLabel="Seluruh data yang dianalisis"
            />
            <ArtiKondisi active={d} />
          </div>
          <ChartCredits className="border-t border-edge px-5 py-3" />
        </>
      )}
    </>
  );
}

export default function AnalisisDetailPage({ params }: { params: { id: string } }) {
  const [data, setData] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const d = await (JOB_ID.test(params.id) ? analyses.get(params.id) : analyses.topAsset(params.id));
        if (stop) return;
        setData(d);
        if (d.status === "queued" || d.status === "running") timer = setTimeout(tick, 2000);
      } catch (e: any) {
        if (!stop) setError(e.message);
      }
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [params.id]);

  const done = !error && data?.status === "done" && Boolean(data.current_regime);
  const failure = error ?? (data?.status === "failed" ? `Analisis gagal: ${data.error}` : null);
  // Selesai tetapi tanpa hasil identifikasi (data terlalu pendek) diperlakukan sebagai kegagalan yang jelas.
  const empty = !error && data?.status === "done" && !data.current_regime;

  return (
    <div className="flex min-h-full flex-col bg-panel">
      {done && data ? (
        <Result d={data} />
      ) : (
        <div className="px-5 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[13.5px] text-txtMuted">Analisis Aset{data ? ` · ${data.timeframe.toUpperCase()}` : ""}</div>
              <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight text-txt">
                {data?.symbol.replace("USDT", "/USDT") ?? (JOB_ID.test(params.id) ? "Analisis" : params.id.toUpperCase().replace("USDT", "/USDT"))}
              </h1>
            </div>
            <BackLink />
          </div>
          <div className="mt-5">
            {failure ? (
              <div className="rounded-lg border border-bearish/30 bg-bearish/5 px-3 py-2 text-[13px] text-bearish">{failure}</div>
            ) : empty ? (
              <div className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-[13px] text-warn">
                Data aset ini belum cukup untuk diidentifikasi.
              </div>
            ) : (
              <Progress data={data} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
