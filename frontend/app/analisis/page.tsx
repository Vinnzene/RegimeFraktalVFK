"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import SymbolSearch, { type SymbolItem } from "@/components/SymbolSearch";
import {
  analyses,
  PRESET_BARS,
  PRESET_TIMEFRAME,
  SOURCE_META,
  type AnalysisRecord,
  type AnalysisSource,
  type TopAssetRow,
  type TopAssetsResponse,
} from "@/lib/analyses-client";
import { REGIME_META, REGIME_PLAIN, type Regime } from "@/lib/regime";

/**
 * Analisis Aset: Top Assets (dihitung berkala oleh server, sekali klik langsung tampil) dan
 * analisis aset lain atas permintaan, dibatasi 10 per hari per akun. Timeframe dan jumlah bar
 * memakai nilai bawaan; pengguna cukup memilih aset.
 */

const price = (v: number) =>
  v.toLocaleString("id-ID", { minimumFractionDigits: v < 10 ? 4 : 2, maximumFractionDigits: v < 10 ? 4 : 2 });
const clock = (t: number) => new Date(t * 1000).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function StatusBadge({ r }: { r: AnalysisRecord }) {
  if (r.status === "done" && r.current_regime) {
    const key: Regime = r.low_confidence ? "uncertain_lowconf" : r.current_regime;
    const color = REGIME_META[key].color;
    return (
      <span className="inline-flex items-center gap-1.5 text-txt">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
        {REGIME_PLAIN[key].name}
        {r.confidence !== null && r.confidence !== undefined && (
          <span className="font-mono text-[12px] text-txtMuted">{Math.round(r.confidence * 100)}%</span>
        )}
      </span>
    );
  }
  if (r.status === "failed") return <span className="text-bearish">Gagal</span>;
  return <span className="text-txtMuted">Diproses…</span>;
}

/** Kondisi pada titik-titik terakhir sebagai pita kecil; kiri = terlama, kanan = terbaru. */
function MiniBand({ recent, hours }: { recent: string[]; hours: number }) {
  return (
    <div
      className="flex h-4 w-[132px] overflow-hidden rounded-sm"
      role="img"
      aria-label={`Kondisi ${Math.round((recent.length * hours) / 24)} hari terakhir`}
    >
      {recent.map((k, i) => (
        <span
          key={i}
          className="h-full flex-1"
          style={{ backgroundColor: REGIME_META[k as Regime]?.color ?? "transparent", opacity: k === "uncertain_lowconf" ? 0.35 : 0.85 }}
        />
      ))}
    </div>
  );
}

function TopAssets({ data, error }: { data: TopAssetsResponse | null; error: string | null }) {
  const router = useRouter();
  const tau = data?.abstain_tau ?? 0.75;
  const tf = (data?.timeframe ?? "1h").toUpperCase();
  const hours = data?.stride_bars ?? 4;
  const pending = data?.items.filter((r) => r.status !== "done").length ?? 0;
  const updated = Math.max(0, ...(data?.items.map((r) => r.updated_at ?? 0) ?? []));

  const row = (r: TopAssetRow) => {
    if (r.status !== "done" || !r.regime || r.confidence === undefined || r.price === undefined) {
      return (
        <tr key={r.symbol} className="border-t border-edge text-txtMuted">
          <td className="py-3 pl-5">
            <div className="font-semibold">{r.label}</div>
            <div className="text-[11.5px]">{r.name}</div>
          </td>
          <td colSpan={5} className="py-3 pr-5 text-[12.5px]">
            {r.status === "failed" ? `Belum dapat dihitung: ${r.error ?? "galat tidak diketahui"}` : "Sedang dihitung…"}
          </td>
        </tr>
      );
    }
    const key: Regime = r.low_confidence ? "uncertain_lowconf" : r.regime;
    const color = REGIME_META[r.regime].color;
    const href = `/analisis/${r.symbol}`;
    const up = (r.change_24h ?? 0) >= 0;
    return (
      <tr
        key={r.symbol}
        onClick={() => router.push(href)}
        className="cursor-pointer border-t border-edge transition hover:bg-surface/60"
      >
        <td className="py-3 pl-5">
          <Link href={href} onClick={(e) => e.stopPropagation()} className="font-semibold text-txt hover:text-accent">
            {r.label}
          </Link>
          <div className="text-[11.5px] text-txtMuted">{r.name}</div>
        </td>
        <td className="py-3 text-right font-mono tabular-nums text-txt">{price(r.price)}</td>
        <td className={`hidden py-3 text-right font-mono tabular-nums sm:table-cell ${up ? "text-bullish" : "text-bearish"}`}>
          {r.change_24h === null || r.change_24h === undefined
            ? "–"
            : `${up ? "+" : "−"}${Math.abs(r.change_24h * 100).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`}
        </td>
        <td className="py-3 pl-6">
          <span className="inline-flex items-center gap-1.5 text-txt">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
            {REGIME_PLAIN[r.regime].name}
          </span>
          {r.since !== undefined && <div className="pl-3.5 text-[11.5px] text-txtMuted">sejak {clock(r.since)}</div>}
        </td>
        <td className="py-3">
          <div className="flex items-center gap-2.5">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface" aria-hidden>
              <div className="h-full rounded-full" style={{ width: `${Math.round(r.confidence * 100)}%`, backgroundColor: REGIME_META[key].color }} />
            </div>
            <span className="font-mono tabular-nums text-txt">{Math.round(r.confidence * 100)}%</span>
            {r.low_confidence && (
              <span className="rounded px-1.5 py-0.5 text-2xs" style={{ color: REGIME_META.uncertain_lowconf.color, backgroundColor: "rgb(var(--c-surface))" }}>
                ragu
              </span>
            )}
          </div>
        </td>
        <td className="hidden py-3 pr-5 md:table-cell">
          <div className="flex justify-end">{r.recent && <MiniBand recent={r.recent} hours={hours} />}</div>
        </td>
      </tr>
    );
  };

  return (
    <section className="rounded-xl border border-edge bg-panel shadow-panel" aria-label="Top Assets">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pb-3 pt-4">
        <div>
          <h2 className="text-[16px] font-semibold text-txt">Top Assets</h2>
          <p className="mt-0.5 text-[12.5px] text-txtMuted">
            Binance · {tf} · diurutkan dari keyakinan model tertinggi. Klik aset untuk melihat grafik dengan pita kondisi.
          </p>
        </div>
        <span className="text-[12px] text-txtMuted">
          {pending > 0 ? `${pending} aset masih dihitung…` : updated ? `Diperbarui ${clock(updated)}` : ""}
        </span>
      </div>
      {error ? (
        <div className="px-5 pb-5 text-[13px] text-bearish">Top Assets gagal dimuat: {error}</div>
      ) : !data ? (
        <div className="px-5 pb-5 text-[13px] text-txtMuted">Memuat…</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-surface/70 text-left text-[12px] text-txtDim">
              <tr>
                <th className="py-2 pl-5 font-medium">Aset</th>
                <th className="py-2 text-right font-medium">Harga (USDT)</th>
                <th className="hidden py-2 text-right font-medium sm:table-cell">24 jam</th>
                <th className="py-2 pl-6 font-medium">Kondisi sekarang</th>
                <th className="py-2 font-medium">Keyakinan model</th>
                <th className="hidden py-2 pr-5 text-right font-medium md:table-cell">7 hari terakhir</th>
              </tr>
            </thead>
            <tbody>{data.items.map(row)}</tbody>
          </table>
        </div>
      )}
      <p className="border-t border-edge px-5 py-3 text-[12px] leading-relaxed text-txtMuted">
        Keyakinan adalah probabilitas kelas teratas dari model; di bawah {Math.round(tau * 100)}% ditandai <b className="font-medium text-txtDim">ragu</b>.
        Keyakinan tinggi berarti model yakin pada <b className="font-medium text-txtDim">sifat gerakan</b> (berlanjut, acak, atau berbalik), bukan arah
        harga, dan bukan saran jual beli.
      </p>
    </section>
  );
}

export default function AnalisisPage() {
  const router = useRouter();
  const [source, setSource] = useState<AnalysisSource>("binance");
  const [picked, setPicked] = useState<SymbolItem | null>(null);
  const [items, setItems] = useState<AnalysisRecord[] | null>(null);
  const [quota, setQuota] = useState<{ used: number; limit: number; remaining: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [top, setTop] = useState<TopAssetsResponse | null>(null);
  const [topError, setTopError] = useState<string | null>(null);

  const load = useCallback(() => {
    analyses
      .list()
      .then((d) => {
        setItems(d.items);
        setQuota(d.quota);
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  // Selama masih ada aset yang dihitung, tabel diperiksa lebih sering.
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () =>
      analyses
        .top()
        .then((d) => {
          if (stop) return;
          setTop(d);
          setTopError(null);
          timer = setTimeout(tick, d.items.some((r) => r.status !== "done") ? 15_000 : 300_000);
        })
        .catch((e: Error) => {
          if (stop) return;
          setTopError(e.message);
          timer = setTimeout(tick, 30_000);
        });
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, []);

  const timeframe = PRESET_TIMEFRAME[source];
  const pickSource = (s: AnalysisSource) => {
    setSource(s);
    setPicked(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!picked) return setError("Pilih simbol dari daftar terlebih dahulu.");
    setBusy(true);
    setError(null);
    try {
      const job = await analyses.create({ source, symbol: picked.symbol, timeframe, bars: PRESET_BARS });
      router.push(`/analisis/${job.id}`);
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
      load();
    }
  };

  const exhausted = quota !== null && quota.remaining <= 0;

  return (
    <div className="mx-auto max-w-[1200px] space-y-4 px-1 pb-8 sm:px-4">
      <header className="pt-2">
        <h1 className="text-[26px] font-bold tracking-tight text-txt">Analisis Aset</h1>
        <p className="mt-1 text-[13px] text-txtMuted">
          Kondisi pasar menurut model identifikasi untuk aset pilihan, atau cari pair kripto (Binance) dan saham, indeks, emas, forex (Yahoo Finance) lain.
        </p>
      </header>

      <TopAssets data={top} error={topError} />

      <form onSubmit={submit} className="rounded-xl border border-edge bg-panel p-5 shadow-panel">
        <h2 className="text-[16px] font-semibold text-txt">Aset lain</h2>
        <p className="mt-0.5 text-[12.5px] text-txtMuted">
          Tidak ada di daftar? Pilih asetnya saja; timeframe dan jumlah bar sudah diatur ({timeframe.toUpperCase()},{" "}
          {PRESET_BARS.toLocaleString("id-ID")} bar terakhir).
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-[auto_1fr_auto] md:items-end">
          <div className="block" role="group" aria-label="Sumber data">
            <span className="mb-1 block text-[12px] font-medium text-txtDim">Sumber data</span>
            <div className="inline-flex gap-0.5 rounded-lg border border-edge bg-surface p-0.5">
              {(Object.keys(SOURCE_META) as AnalysisSource[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => pickSource(s)}
                  aria-pressed={source === s}
                  className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition ${source === s ? "bg-txt text-panel shadow-panel" : "text-txtDim hover:text-txt"}`}
                >
                  {SOURCE_META[s].label}
                </button>
              ))}
            </div>
          </div>
          <div className="block">
            <span className="mb-1 block text-[12px] font-medium text-txtDim">Simbol (ketik untuk mencari, lalu pilih)</span>
            <SymbolSearch source={source} value={picked} onChange={setPicked} />
          </div>
          <button
            type="submit"
            disabled={busy || exhausted}
            className="rounded-lg bg-txt px-5 py-2 text-[14px] font-semibold text-panel transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "Mengambil data…" : "Analisis"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-txtMuted">
          <span>Perhitungan biasanya 10–60 detik.</span>
          <span className="ml-auto">
            {quota ? (
              <>
                Kuota hari ini: <b className="text-txt">{quota.remaining}</b> dari {quota.limit} tersisa · direset 00.00 WIB
              </>
            ) : (
              "Memuat kuota…"
            )}
          </span>
        </div>
        {error && <p className="mt-3 rounded-lg border border-bearish/30 bg-bearish/5 px-3 py-2 text-[12.5px] text-bearish">{error}</p>}
      </form>

      <p className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-2.5 text-[12.5px] leading-relaxed text-txtDim">
        <b className="text-txt">Eksperimental untuk aset selain BTC/USDT 1H dan 4H.</b> Model identifikasi dilatih dan diuji pada BTC/USDT
        1H dan 4H saja; untuk aset dan timeframe lain belum ada validasi. Gunakan hasil untuk aset lain sebagai gambaran, bukan kepastian.
      </p>

      <section className="rounded-xl border border-edge bg-panel shadow-panel">
        <div className="px-5 pb-2 pt-4">
          <h2 className="text-[16px] font-semibold text-txt">Riwayat analisis</h2>
        </div>
        {items === null ? (
          <div className="px-5 pb-5 text-[13px] text-txtMuted">Memuat…</div>
        ) : items.length === 0 ? (
          <div className="px-5 pb-5 text-[13px] text-txtMuted">Belum ada analisis aset lain.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-surface/70 text-left text-[12px] text-txtDim">
                <tr>
                  <th className="py-2 pl-5 font-medium">Simbol</th>
                  <th className="py-2 font-medium">Sumber</th>
                  <th className="py-2 font-medium">TF</th>
                  <th className="py-2 font-medium">Kondisi terakhir</th>
                  <th className="py-2 pr-5 text-right font-medium">Dibuat</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id} className="border-t border-edge transition hover:bg-surface/50">
                    <td className="py-2.5 pl-5">
                      <Link href={`/analisis/${r.id}`} className="font-mono font-semibold text-txt hover:text-accent">
                        {r.symbol}
                      </Link>
                    </td>
                    <td className="py-2.5 text-txtDim">{SOURCE_META[r.source]?.label ?? r.source}</td>
                    <td className="py-2.5 font-mono text-txtDim">{r.timeframe.toUpperCase()}</td>
                    <td className="py-2.5">
                      <StatusBadge r={r} />
                    </td>
                    <td className="py-2.5 pr-5 text-right text-[12px] text-txtMuted">{clock(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
