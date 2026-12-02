"use client";

import Link from "next/link";
import { useAppConfig } from "@/components/ConfigContext";
import { formatDate, formatDuration, pct, pctConf, runInfo } from "@/components/RegimeOverview";
import { useUser } from "@/components/UserContext";
import type { AiRegimeClass, AiRegimeResponse, Candle } from "@/lib/api-client";
import { REGIME_META, REGIME_PLAIN, type Regime } from "@/lib/regime";

/**
 * Tampilan ringkas halaman Ringkasan: grafik di kiri, panel kondisi di kanan,
 * rincian di bawah. Tanpa kartu: bagian-bagian hanya dipisah garis tipis. Nilai Hurst, DFA, dan bukti teknis lain tidak ditampilkan
 * di sini; semuanya ada di menu Identifikasi, yang hanya terbuka untuk admin.
 */

const DAY = 24 * 3600;
const AI_CLASSES: AiRegimeClass[] = ["persistent", "random_like", "anti_persistent"];

const TITLE = "text-[17px] font-semibold tracking-tight text-txt";

// Aset berharga kecil (mis. DOGE, ADA) perlu desimal lebih banyak agar tidak tampil "0,15".
const price = (v: number) =>
  v.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: Math.abs(v) >= 100 ? 2 : Math.abs(v) >= 1 ? 4 : 6 });
const percent = (v: number, d = 2) =>
  `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d })}%`;

/** Perubahan harga terhadap candle pertama dalam `seconds` terakhir. */
export function priceChange(candles: Candle[], seconds: number): number | null {
  if (candles.length < 2) return null;
  const last = candles[candles.length - 1];
  const target = last.time - seconds;
  let i = candles.length - 1;
  while (i > 0 && candles[i - 1].time >= target) i--;
  const ref = candles[i];
  return ref.close ? (last.close - ref.close) / ref.close : null;
}

type Reading = {
  key: AiRegimeClass;
  name: string;
  /** Keyakinan di bawah ambang: hasil ditandai ragu. */
  low: boolean;
  conf: number | null;
  tau: number;
  color: string;
  since: number | null;
  last: number | null;
  switches: number | null;
};

/**
 * Bagian hasil identifikasi yang dibaca tampilan ini. Dipenuhi oleh respons Ringkasan
 * (BTC/USDT) maupun hasil Analisis Aset, sehingga keduanya memakai komponen yang sama.
 */
export type KondisiSource = {
  current_regime?: AiRegimeClass | null;
  current_low_confidence?: boolean | null;
  current_probabilities?: Record<AiRegimeClass, number> | null;
  series?: { time: number; regime: string }[];
  detector?: { abstain_tau: number };
};

/** Hasil identifikasi terbaru satu skala waktu dalam bentuk siap tampil. */
function reading(d: KondisiSource | null | undefined): Reading | null {
  const key = d?.current_regime ?? null;
  if (!d || !key) return null;
  const low = Boolean(d.current_low_confidence);
  const shown: Regime = low ? "uncertain_lowconf" : key;
  const run = runInfo(d.series ?? []);
  return {
    key,
    name: REGIME_PLAIN[key].name,
    low,
    conf: d.current_probabilities?.[key] ?? null,
    tau: d.detector?.abstain_tau ?? 0.75,
    color: REGIME_META[shown].color,
    since: run?.since ?? null,
    last: run?.last ?? null,
    switches: run?.switches ?? null,
  };
}

/** Pilihan skala waktu sebagai pil. */
export function TimeframePills() {
  const { timeframe, setTimeframe, config } = useAppConfig();
  const options = config?.data.timeframes ?? ["1h", "4h"];
  return (
    <div className="inline-flex gap-1 rounded-xl bg-surface p-1" role="group" aria-label="Skala waktu">
      {options.map((tf) => {
        const on = timeframe === tf;
        return (
          <button
            key={tf}
            type="button"
            onClick={() => setTimeframe(tf)}
            aria-pressed={on}
            className={`min-h-[40px] min-w-[56px] rounded-lg px-3.5 text-[13.5px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
              on ? "bg-panel text-txt shadow-panel ring-1 ring-edge" : "text-txtMuted hover:text-txt"
            }`}
          >
            {tf.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Judul kartu grafik: kondisi pasar sekarang sebagai satu kesimpulan besar.
 * `end` mengganti pilihan skala waktu di sisi kanan (mis. tautan kembali di rincian aset).
 */
export function KondisiHeader({
  symbol,
  timeframe,
  active,
  end,
}: {
  symbol: string;
  timeframe: string;
  active: KondisiSource | null;
  end?: React.ReactNode;
}) {
  const r = reading(active);
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <div className="text-[13.5px] text-txtMuted">
          <span className="font-medium text-txtDim">{symbol.replace("USDT", "/USDT")}</span> · Kondisi pasar {timeframe.toUpperCase()}
        </div>
        {r ? (
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight" style={{ color: r.color }}>
              {r.name}
            </h1>
            {r.conf !== null && (
              <span className="text-[14.5px] font-medium tabular-nums" style={{ color: r.color }} title={`Batas yakin ${pct(r.tau)}`}>
                keyakinan {pctConf(r.conf, r.tau)} ({r.low ? "ragu" : "yakin"})
              </span>
            )}
          </div>
        ) : (
          <div className="mt-2 h-8 w-64 max-w-full animate-pulse rounded bg-surface" aria-busy="true" />
        )}
      </div>
      {end ?? (
        <span data-tour="timeframe">
          <TimeframePills />
        </span>
      )}
    </div>
  );
}

function Row({ label, sub, children }: { label: string; sub?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-[9px]">
      <dt className={sub ? "text-[13px] text-txtMuted" : "text-[14px] text-txtDim"}>{label}</dt>
      <dd className={`text-right tabular-nums ${sub ? "text-[13px] text-txtDim" : "text-[14.5px] font-semibold text-txt"}`}>{children}</dd>
    </div>
  );
}

function ReadingValue({ r }: { r: Reading | null }) {
  if (!r) return <span className="font-normal text-txtMuted">memuat…</span>;
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-x-1.5">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: REGIME_META[r.key].color }} aria-hidden />
      {r.name}
      {r.conf !== null && <span className="font-medium text-txtDim">{pctConf(r.conf, r.tau)}</span>}
      {r.low && <span className="font-medium text-uncertainLowconf">(ragu)</span>}
    </span>
  );
}

/**
 * Panel kanan: semua angka kondisi pasar, rata dengan garis pemisah.
 * Ringkasan mengisi `ai1h` dan `ai4h`; rincian satu aset mengisi `single` (satu skala waktu saja)
 * dan `footer` sebagai pengganti tautan admin.
 */
export function KondisiPanel({
  symbol,
  timeframe,
  ai1h = null,
  ai4h = null,
  single,
  candles,
  footer,
}: {
  symbol: string;
  timeframe: string;
  ai1h?: AiRegimeResponse | null;
  ai4h?: AiRegimeResponse | null;
  single?: KondisiSource | null;
  candles: Candle[];
  footer?: React.ReactNode;
}) {
  // Halaman Identifikasi khusus admin (middleware ADMIN_ONLY), jadi tautannya hanya tampil untuk admin.
  const isAdmin = Boolean(useUser().me?.admin);
  const solo = single !== undefined;
  const r1 = reading(ai1h);
  const r4 = reading(ai4h);
  const r = solo ? reading(single) : timeframe === "4h" ? r4 : r1;
  // Kelas sama dan keduanya yakin = sepakat; kelas sama tetapi ada yang ragu dibedakan dari kelas berbeda.
  const agreement = r1 && r4 ? (r1.key !== r4.key ? "Berbeda" : r1.low || r4.low ? "Sama, salah satu ragu" : "Sepakat") : null;
  const last = candles.length ? candles[candles.length - 1] : null;
  const change24h = priceChange(candles, DAY);
  const change30d = priceChange(candles, 30 * DAY);

  return (
    <aside className="flex flex-col divide-y divide-edge border-t border-edge xl:border-l xl:border-t-0" aria-label="Kondisi pasar">
      <div className="px-5 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={TITLE}>Kondisi pasar</h2>
        <span className="text-[13px] text-txtMuted">Skala {timeframe.toUpperCase()}</span>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-[14px] text-txtDim">Keyakinan model</span>
          <span className="text-[17px] font-semibold tabular-nums text-txt">{r && r.conf !== null ? pctConf(r.conf, r.tau) : "–"}</span>
        </div>
        <div
          className="relative mt-2.5 h-1.5 rounded-full bg-surface"
          role="meter"
          aria-label="Keyakinan model"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={r && r.conf !== null ? Math.round(r.conf * 100) : undefined}
        >
          {r && r.conf !== null && (
            <div className="h-full rounded-full transition-[width]" style={{ width: `${Math.min(100, r.conf * 100)}%`, backgroundColor: r.color }} />
          )}
          {r && <span aria-hidden className="absolute -top-[5px] h-4 w-0.5 rounded bg-txtDim" style={{ left: `${r.tau * 100}%` }} />}
        </div>
        {r && (
          <div className="mt-2 flex items-baseline justify-between gap-3 text-[12.5px]">
            <span className="font-medium" style={{ color: r.color }}>
              {r.low ? "Ragu" : "Yakin"}
            </span>
            <span className="text-txtMuted">batas yakin {pct(r.tau)}</span>
          </div>
        )}
      </div>
      </div>

      <dl className="px-5 py-2">
        <Row label="Berlangsung sejak">{r && r.since !== null ? formatDate(r.since) : "–"}</Row>
        {r && r.since !== null && r.last !== null && (
          <Row label="Lama berlangsung" sub>
            ± {formatDuration(r.last - r.since)}
          </Row>
        )}
        <Row label={`Harga ${symbol.replace("USDT", "/USDT")}`}>{last ? price(last.close) : "–"}</Row>
        {change24h !== null && (
          <Row label="Perubahan 24 jam" sub>
            <span className={change24h >= 0 ? "text-bullish" : "text-bearish"}>{percent(change24h)}</span>
          </Row>
        )}
        {change30d !== null && (
          <Row label="Perubahan 30 hari" sub>
            <span className={change30d >= 0 ? "text-bullish" : "text-bearish"}>{percent(change30d, 1)}</span>
          </Row>
        )}
      </dl>

      <dl className="px-5 py-2">
        {solo ? (
          <Row label={`Kondisi ${timeframe.toUpperCase()}`}>
            <ReadingValue r={r} />
          </Row>
        ) : (
          <>
            <Row label="Kondisi 1H">
              <ReadingValue r={r1} />
            </Row>
            <Row label="Kondisi 4H">
              <ReadingValue r={r4} />
            </Row>
          </>
        )}
        {agreement !== null && (
          <Row label="1H dan 4H" sub>
            {agreement}
          </Row>
        )}
        {r && r.switches !== null && (
          <Row label={`Pergantian kondisi ${timeframe.toUpperCase()}`} sub>
            {r.switches}× dalam 30 hari
          </Row>
        )}
      </dl>

      {footer && <div className="px-5 py-4">{footer}</div>}

      {!solo && isAdmin && (
        <div className="px-5 py-4">
          <Link
            href="/regime-explorer"
            className="flex min-h-[46px] items-center justify-center rounded-xl bg-txt px-4 text-[14px] font-semibold text-panel transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Lihat detail teknis
          </Link>
          <p className="mt-3 text-center text-[13px] leading-relaxed text-txtMuted">
            Khusus admin: nilai Hurst dan DFA ada di halaman detail teknis.{" "}
            <Link href="/evaluasi-identifikasi" className="font-medium text-accent hover:underline">
              Lihat hasil uji identifikasi
            </Link>
          </p>
        </div>
      )}
    </aside>
  );
}

type Share = { key: string; share: number };

/** Seberapa sering tiap kondisi terjadi: 30 hari terakhir dibanding seluruh riwayat. */
export function SebaranKondisi({
  recent,
  allTime,
  switches,
  allTimeLabel = "Seluruh riwayat sejak 2019",
}: {
  recent: Share[];
  allTime: Share[];
  switches: number | null;
  /** Keterangan cakupan `allTime`; aset selain BTC hanya punya data yang dianalisis. */
  allTimeLabel?: string;
}) {
  const keys = Array.from(new Set([...AI_CLASSES, ...recent.map((r) => r.key), ...allTime.map((r) => r.key)])).filter(
    (k) => recent.some((r) => r.key === k) || allTime.some((r) => r.key === k),
  );
  const share = (rows: Share[], k: string) => rows.find((r) => r.key === k)?.share ?? 0;

  return (
    <section className="flex flex-col" aria-label="Sebaran kondisi">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pb-3 pt-5">
        <h2 className={TITLE}>Sebaran kondisi</h2>
        {switches !== null && <span className="text-[13px] text-txtMuted">{switches}× berganti dalam 30 hari</span>}
      </div>
      {keys.length === 0 ? (
        <div className="px-5 pb-5 text-[13px] text-txtMuted">Memuat…</div>
      ) : (
        <div>
          {keys.map((k) => {
            const meta = REGIME_META[k as Regime] ?? REGIME_META.uncertain_rule;
            const now = share(recent, k);
            return (
              <div key={k} className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto] items-center gap-3 border-t border-edge px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: meta.color }} aria-hidden />
                  <span className="truncate text-[14px] font-medium text-txt">{REGIME_PLAIN[k as Regime]?.name ?? k}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface" title="Porsi 30 hari terakhir">
                  <div className="h-full rounded-full" style={{ width: `${now * 100}%`, backgroundColor: meta.color }} />
                </div>
                <div className="w-[52px] text-right text-[14px] font-semibold tabular-nums text-txt">{Math.round(now * 100)}%</div>
              </div>
            );
          })}
          <div className="border-t border-edge px-5 py-3 text-[13px] text-txtMuted">
            Porsi 30 hari terakhir. {allTimeLabel}:{" "}
            {keys.map((k, i) => (
              <span key={k}>
                {i > 0 && " · "}
                {REGIME_PLAIN[k as Regime]?.name ?? k} <span className="tabular-nums text-txtDim">{Math.round(share(allTime, k) * 100)}%</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/** Arti tiap kondisi dalam bahasa sehari-hari; kondisi yang sedang berlangsung ditandai. */
export function ArtiKondisi({ active }: { active: KondisiSource | null }) {
  const r = reading(active);
  return (
    <section className="p-5" aria-label="Arti kondisi">
      <h2 className={TITLE}>Arti kondisi</h2>
      <p className="mt-1 text-[13px] text-txtMuted">Sifat gerakan harga, bukan arah naik atau turun</p>
      <ul className="mt-3">
        {AI_CLASSES.map((k) => (
          <li key={k} className="flex gap-2.5 border-t border-edge py-3 first:border-t-0">
            <span className="mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: REGIME_META[k].color }} aria-hidden />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-txt">
                {REGIME_PLAIN[k].name}
                {r?.key === k && <span className="rounded-md bg-surface px-1.5 py-0.5 text-[11.5px] font-semibold text-txtDim">sekarang</span>}
              </div>
              <div className="mt-0.5 text-[13px] leading-snug text-txtDim">{REGIME_PLAIN[k].summary}</div>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-1 border-t border-edge pt-3 text-[13px] leading-relaxed text-txtMuted">
        <span className="font-medium text-uncertainLowconf">Ragu</span> berarti keyakinan model di bawah batas, jadi hasilnya belum pasti. Ini
        bukan ramalan harga atau saran jual beli.
      </p>
    </section>
  );
}
