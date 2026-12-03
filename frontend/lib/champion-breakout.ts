/**
 * Breakout harian metode juara Robbins World Cup, dengan trailing stop ATR dan filter kondisi pasar.
 *
 * Aturan sama persis dengan uji yang sudah dijalankan (BTC/USDT 1H, lalu divalidasi tanpa
 * perubahan parameter di ETH, SOL, BNB, XRP, ADA, DOGE dan TAO):
 *   - Williams (volatility breakout): level = open hari UTC ini ± 0,5 × range hari sebelumnya.
 *   - Unger: level = high / low hari UTC sebelumnya.
 *   Sinyal pada candle pertama per sisi per hari yang close-nya menembus level.
 *   - Masuk di close candle sinyal, hanya bila label model = Cenderung Berbalik dengan keyakinan
 *     ≥ ambang (label lain tidak diberi sinyal); hanya satu posisi terbuka.
 *   - Stop awal 2 × ATR 14; setelah itu stop mengikuti close terbaik dikurangi 3 × ATR
 *     dan hanya bergeser searah posisi. Tanpa target; paling lama 120 candle.
 *   - Hasil dalam R (kelipatan jarak stop awal), sudah dikurangi biaya 0,085% per sisi.
 */

export type Bar = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type BreakoutMethod = "williams" | "unger";

export const BREAKOUT_RULES = {
  /** Faktor range hari sebelumnya untuk Williams. */
  williamsK: 0.5,
  atrN: 14,
  initAtr: 2,
  trailAtr: 3,
  maxHold: 120,
  /** Biaya pulang-pergi (0,085% per sisi). */
  cost: 0.0017,
};

const DAY = 86400;

/** ATR sederhana: rata-rata true range n candle (candle pertama memakai high − low). */
export function atr(bars: Bar[], n = BREAKOUT_RULES.atrN): (number | null)[] {
  const out: (number | null)[] = new Array(bars.length).fill(null);
  let sum = 0;
  const tr: number[] = [];
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const pc = i > 0 ? bars[i - 1].close : null;
    const v = pc == null ? b.high - b.low : Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc));
    tr.push(v);
    sum += v;
    if (i >= n) sum -= tr[i - n];
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
}

type Day = { open: number; high: number; low: number; close: number; count: number };

/** Ringkasan per hari UTC dari candle intraday. */
function dailyBars(bars: Bar[]): Map<number, Day> {
  const days = new Map<number, Day>();
  for (const b of bars) {
    const k = Math.floor(b.time / DAY);
    const d = days.get(k);
    if (!d) days.set(k, { open: b.open, high: b.high, low: b.low, close: b.close, count: 1 });
    else {
      d.high = Math.max(d.high, b.high);
      d.low = Math.min(d.low, b.low);
      d.close = b.close;
      d.count += 1;
    }
  }
  return days;
}

/** Jarak antar candle (detik), dari median selisih waktu. */
function barSeconds(bars: Bar[]): number {
  const d: number[] = [];
  for (let i = 1; i < Math.min(bars.length, 200); i++) d.push(bars[i].time - bars[i - 1].time);
  d.sort((a, b) => a - b);
  return d.length ? d[Math.floor(d.length / 2)] : 3600;
}

/**
 * Level breakout tiap candle: atas/bawah untuk hari candle itu.
 * Hari sebelumnya harus cukup lengkap (≥ separuh jumlah candle normal per hari), sama seperti
 * uji yang mensyaratkan ≥ 12 candle 1H.
 */
export function breakoutLevels(bars: Bar[], method: BreakoutMethod, k = BREAKOUT_RULES.williamsK) {
  const days = dailyBars(bars);
  const minCount = Math.max(1, Math.floor(DAY / barSeconds(bars) / 2));
  const upper: (number | null)[] = new Array(bars.length).fill(null);
  const lower: (number | null)[] = new Array(bars.length).fill(null);
  for (let i = 0; i < bars.length; i++) {
    const day = Math.floor(bars[i].time / DAY);
    const prev = days.get(day - 1);
    const today = days.get(day);
    if (!prev || !today || prev.count < minCount || !(prev.high > prev.low)) continue;
    if (method === "williams") {
      const rng = prev.high - prev.low;
      upper[i] = today.open + k * rng;
      lower[i] = today.open - k * rng;
    } else {
      upper[i] = prev.high;
      lower[i] = prev.low;
    }
  }
  return { upper, lower };
}

/** Sinyal: +1 beli / −1 jual pada candle pertama per sisi per hari yang close-nya menembus level. */
export function breakoutSignals(bars: Bar[], method: BreakoutMethod): number[] {
  const { upper, lower } = breakoutLevels(bars, method);
  const out = new Array(bars.length).fill(0);
  const seen = new Map<number, { up: boolean; dn: boolean }>();
  for (let i = 0; i < bars.length; i++) {
    const day = Math.floor(bars[i].time / DAY);
    const s = seen.get(day) ?? { up: false, dn: false };
    const c = bars[i].close;
    const up = upper[i] != null && c > (upper[i] as number);
    const dn = lower[i] != null && c < (lower[i] as number);
    if (up && !s.up) out[i] = 1;
    else if (dn && !s.dn) out[i] = -1;
    // Kemunculan pertama dihitung per sisi, walaupun sisi lain sudah memberi sinyal di candle yang sama.
    if (up) s.up = true;
    if (dn) s.dn = true;
    seen.set(day, s);
  }
  return out;
}

export type BreakoutTrade = {
  dir: 1 | -1;
  entryIdx: number;
  entry: number;
  /** Jarak stop awal (harga). */
  risk: number;
  /** null = posisi masih terbuka di candle terakhir. */
  exitIdx: number | null;
  exit: number | null;
  /** "stop" = kena stop, "waktu" = 120 candle tercapai. */
  reason: "stop" | "waktu" | null;
  /** Hasil bersih dalam R; null bila masih terbuka. */
  r: number | null;
  /** Stop yang berlaku di tiap candle, dari candle entry sampai candle keluar / terakhir. */
  stops: { i: number; v: number }[];
  /** Stop yang berlaku untuk candle berikutnya (posisi terbuka). */
  currentStop: number;
};

/**
 * Simulasi skema trailing: satu posisi sekaligus; sinyal saat posisi terbuka dilewati.
 * `allowed[i]` = boleh masuk di candle i (label Cenderung Berbalik yang yakin).
 */
export function simulateTrailing(bars: Bar[], signals: number[], allowed: boolean[], rules = BREAKOUT_RULES): BreakoutTrade[] {
  const a = atr(bars, rules.atrN);
  const n = bars.length;
  const trades: BreakoutTrade[] = [];
  let next = 0;
  for (let i = 1; i < n; i++) {
    const d = signals[i];
    const ai = a[i];
    if (d === 0 || !allowed[i] || i < next || ai == null) continue;
    const dir = d > 0 ? 1 : -1;
    const entry = bars[i].close;
    let sl = entry - dir * rules.initAtr * ai;
    const risk = (entry - sl) * dir;
    if (!(risk > 0)) continue;
    let best = entry;
    const stops = [{ i, v: sl }];
    const end = Math.min(i + rules.maxHold, n - 1);
    let exitIdx: number | null = null;
    let exit: number | null = null;
    let reason: BreakoutTrade["reason"] = null;
    for (let j = i + 1; j <= end; j++) {
      stops.push({ i: j, v: sl });
      if ((dir > 0 && bars[j].low <= sl) || (dir < 0 && bars[j].high >= sl)) {
        exitIdx = j;
        exit = sl;
        reason = "stop";
        break;
      }
      best = dir > 0 ? Math.max(best, bars[j].close) : Math.min(best, bars[j].close);
      const trail = best - dir * rules.trailAtr * (a[j] as number);
      sl = dir > 0 ? Math.max(sl, trail) : Math.min(sl, trail);
    }
    if (exitIdx == null && i + rules.maxHold <= n - 1) {
      exitIdx = end;
      exit = bars[end].close;
      reason = "waktu";
    }
    const r = exit == null ? null : (dir * (exit / entry - 1) - rules.cost) / (risk / entry);
    trades.push({ dir, entryIdx: i, entry, risk, exitIdx, exit, reason, r, stops, currentStop: sl });
    if (exitIdx == null) break; // posisi masih terbuka sampai candle terakhir
    next = exitIdx + 1;
  }
  return trades;
}

export type BreakoutStats = {
  trades: number;
  winners: number;
  winRate: number | null;
  avgR: number | null;
  totalR: number;
  bestR: number | null;
  worstR: number | null;
  open: BreakoutTrade | null;
};

/** Ringkasan trade yang sudah selesai; posisi terbuka dilaporkan terpisah. */
export function summarizeTrades(trades: BreakoutTrade[]): BreakoutStats {
  const done = trades.filter((t) => t.r != null).map((t) => t.r as number);
  const winners = done.filter((r) => r > 0).length;
  const totalR = done.reduce((s, r) => s + r, 0);
  return {
    trades: done.length,
    winners,
    winRate: done.length ? winners / done.length : null,
    avgR: done.length ? totalR / done.length : null,
    totalR,
    bestR: done.length ? Math.max(...done) : null,
    worstR: done.length ? Math.min(...done) : null,
    open: trades.find((t) => t.r == null) ?? null,
  };
}

/** Semua langkah sekaligus untuk chart. `regimes[i]` = label yakin di candle i (ragu = label lain). */
export function championBreakout(bars: Bar[], method: BreakoutMethod, regimes: (string | null)[], allowed = "anti_persistent") {
  const levels = breakoutLevels(bars, method);
  const signals = breakoutSignals(bars, method);
  const ok = regimes.map((r) => r === allowed);
  const trades = simulateTrailing(bars, signals, ok);
  return { levels, signals, trades, stats: summarizeTrades(trades) };
}
