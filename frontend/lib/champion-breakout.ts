/**
 * Metode juara Robbins World Cup dan Fabio Valentini, dengan trailing stop ATR dan filter kondisi pasar.
 *
 * Aturan sama persis dengan uji yang sudah dijalankan (BTC/USDT 1H, lalu divalidasi tanpa
 * perubahan parameter di ETH, SOL, BNB, XRP, ADA, DOGE dan TAO):
 *   - Williams (volatility breakout): level = open hari UTC ini ± 0,5 × range hari sebelumnya.
 *   - Unger: level = high / low hari UTC sebelumnya.
 *     Sinyal pada candle pertama per sisi per hari yang close-nya menembus level.
 *   - Unger + filter pola: sinyal Unger hanya bila badan candle harian kemarin < 50% range-nya.
 *   - Profil volume harian (POC, VAH, VAL 70%) dari candle 1H, volume disebar merata high–low.
 *   - Valentini model tren: close di luar value area kemarin, sempat menyentuh tepinya (toleransi
 *     0,2%), dengan agresi searah (z-skor delta taker 200 candle > 1).
 *   - Valentini model revert: breakout gagal, high di atas VAH tetapi close kembali di antara VAH
 *     dan POC dengan agresi berlawanan (z < −1); cermin di VAL.
 *   - Bruni: volatilitas tinggi (ATR 14 di kuartil teratas 500 candle), arah = migrasi POC harian,
 *     harga kembali ke value area kemarin lalu candle engulfing menutup di luarnya searah tren.
 *   - Masuk di close candle sinyal, hanya bila label model = Cenderung Berbalik dengan keyakinan
 *     ≥ ambang (label lain tidak diberi sinyal); hanya satu posisi terbuka.
 *   - Stop awal 2 × ATR 14; setelah itu stop mengikuti close terbaik dikurangi 3 × ATR
 *     dan hanya bergeser searah posisi. Tanpa target; paling lama 120 candle.
 *   - Hasil dalam R (kelipatan jarak stop awal), sudah dikurangi biaya 0,085% per sisi.
 */

export type Bar = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type BreakoutMethod = "williams" | "unger" | "ungerf" | "valtrend" | "valrevert" | "bruni";

/** Metode yang butuh volume beli taker per candle (order flow Binance). */
export const NEEDS_TAKER: readonly BreakoutMethod[] = ["valtrend", "valrevert"];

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

/** Jumlah candle minimum agar satu hari dipakai (12 untuk 1H). */
const minDayBars = (bars: Bar[]) => Math.max(1, Math.floor(DAY / barSeconds(bars) / 2));

/**
 * Level breakout tiap candle: atas/bawah untuk hari candle itu.
 * Hari sebelumnya harus cukup lengkap (≥ separuh jumlah candle normal per hari), sama seperti
 * uji yang mensyaratkan ≥ 12 candle 1H.
 */
export function breakoutLevels(bars: Bar[], method: "williams" | "unger", k = BREAKOUT_RULES.williamsK) {
  const days = dailyBars(bars);
  const minCount = minDayBars(bars);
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
export function breakoutSignals(bars: Bar[], method: "williams" | "unger"): number[] {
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

export type DayProfile = Day & { poc: number; vah: number; val: number };

const BINS = 60;
/** Jumlah tepi ≤ x (side "right") atau < x (side "left"), seperti numpy.searchsorted. */
function searchsorted(edges: number[], x: number, side: "left" | "right"): number {
  let lo = 0,
    hi = edges.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (side === "right" ? edges[mid] <= x : edges[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Profil volume per hari UTC: POC, VAH, VAL (70% volume) dengan 60 bin; volume candle disebar merata high–low. */
export function dayProfiles(bars: Bar[]): Map<number, DayProfile> {
  const minCount = minDayBars(bars);
  const groups = new Map<number, Bar[]>();
  for (const b of bars) {
    const k = Math.floor(b.time / DAY);
    const g = groups.get(k);
    if (g) g.push(b);
    else groups.set(k, [b]);
  }
  const out = new Map<number, DayProfile>();
  for (const [day, g] of groups) {
    let lo = Infinity,
      hi = -Infinity;
    for (const b of g) {
      lo = Math.min(lo, b.low);
      hi = Math.max(hi, b.high);
    }
    if (!(hi > lo) || g.length < minCount) continue;
    const step = (hi - lo) / BINS;
    const edges = Array.from({ length: BINS + 1 }, (_, i) => (i === BINS ? hi : i * step + lo));
    const vol = new Array(BINS).fill(0);
    for (const b of g) {
      const a = Math.max(0, searchsorted(edges, b.low, "right") - 1);
      const e = Math.max(a, Math.min(BINS - 1, searchsorted(edges, b.high, "left") - 1));
      for (let k = a; k <= e; k++) vol[k] += b.volume / (e - a + 1);
    }
    let poc = 0;
    for (let k = 1; k < BINS; k++) if (vol[k] > vol[poc]) poc = k;
    let loI = poc,
      hiI = poc,
      acc = vol[poc];
    const tot = vol.reduce((x, y) => x + y, 0);
    while (acc < 0.7 * tot) {
      const up = hiI + 1 < BINS ? vol[hiI + 1] : -1;
      const dn = loI - 1 >= 0 ? vol[loI - 1] : -1;
      if (up >= dn) acc += vol[++hiI];
      else acc += vol[--loI];
    }
    out.set(day, {
      open: g[0].open,
      high: hi,
      low: lo,
      close: g[g.length - 1].close,
      count: g.length,
      poc: (edges[poc] + edges[poc + 1]) / 2,
      vah: edges[hiI + 1],
      val: edges[loI],
    });
  }
  return out;
}

/** Z-skor bergulir (rata-rata dan simpangan baku sampel n candle); null bila jendela belum lengkap. */
export function rollingZ(x: (number | null)[], n = 200): (number | null)[] {
  const out: (number | null)[] = new Array(x.length).fill(null);
  for (let i = n - 1; i < x.length; i++) {
    let s = 0,
      ok = true;
    for (let j = i - n + 1; j <= i; j++) {
      const v = x[j];
      if (v == null || !Number.isFinite(v)) {
        ok = false;
        break;
      }
      s += v;
    }
    if (!ok) continue;
    const m = s / n;
    let ss = 0;
    for (let j = i - n + 1; j <= i; j++) ss += ((x[j] as number) - m) ** 2;
    const sd = Math.sqrt(ss / (n - 1));
    if (sd > 0) out[i] = ((x[i] as number) - m) / sd;
  }
  return out;
}

/** Peringkat persentil ATR di jendela n candle (seri dirata-rata, seperti pandas rank pct). */
export function rollingPctRank(x: (number | null)[], n = 500): (number | null)[] {
  const out: (number | null)[] = new Array(x.length).fill(null);
  for (let i = n - 1; i < x.length; i++) {
    const v = x[i];
    if (v == null) continue;
    let less = 0,
      eq = 0,
      ok = true;
    for (let j = i - n + 1; j <= i; j++) {
      const w = x[j];
      if (w == null) {
        ok = false;
        break;
      }
      if (w < v) less++;
      else if (w === v) eq++;
    }
    if (ok) out[i] = (less + (eq + 1) / 2) / n;
  }
  return out;
}

export type ChampionSignals = {
  signals: number[];
  /** Garis acuan di chart: level breakout, atau VAH/VAL hari sebelumnya untuk metode profil volume. */
  upper: (number | null)[];
  lower: (number | null)[];
};

/**
 * Sinyal +1 beli / −1 jual untuk semua metode. `taker[i]` = volume beli taker candle i
 * (wajib untuk Valentini; null = tidak ada data, candle itu dan 200 candle sesudahnya tanpa sinyal).
 */
export function championSignals(bars: Bar[], method: BreakoutMethod, taker?: (number | null)[]): ChampionSignals {
  const n = bars.length;
  if (method === "williams" || method === "unger") {
    const { upper, lower } = breakoutLevels(bars, method);
    return { signals: breakoutSignals(bars, method), upper, lower };
  }
  if (method === "ungerf") {
    const { upper, lower } = breakoutLevels(bars, "unger");
    const days = dailyBars(bars);
    const sig = breakoutSignals(bars, "unger").map((s, i) => {
      const p = days.get(Math.floor(bars[i].time / DAY) - 1);
      return s !== 0 && p && Math.abs(p.close - p.open) / (p.high - p.low) < 0.5 ? s : 0;
    });
    return { signals: sig, upper, lower };
  }

  const prof = dayProfiles(bars);
  const signals = new Array(n).fill(0);
  const upper: (number | null)[] = new Array(n).fill(null);
  const lower: (number | null)[] = new Array(n).fill(null);
  const prevOf = (i: number) => prof.get(Math.floor(bars[i].time / DAY) - 1);
  for (let i = 0; i < n; i++) {
    const p = prevOf(i);
    if (p) {
      upper[i] = p.vah;
      lower[i] = p.val;
    }
  }

  if (method === "bruni") {
    const pct = rollingPctRank(atr(bars), 500);
    for (let i = 2; i < n; i++) {
      const p = prevOf(i);
      const p2 = prof.get(Math.floor(bars[i].time / DAY) - 2);
      const q = pct[i];
      if (!p || !p2 || q == null || q < 0.75) continue;
      const trend = Math.sign(p.poc - p2.poc);
      const { open: o, close: c } = bars[i];
      const { open: po, close: pc } = bars[i - 1];
      const lo3 = Math.min(bars[i].low, bars[i - 1].low, bars[i - 2].low);
      const hi3 = Math.max(bars[i].high, bars[i - 1].high, bars[i - 2].high);
      if (!(lo3 <= p.vah && hi3 >= p.val)) continue;
      const bullEng = c > o && po > pc && c >= po && o <= pc;
      const bearEng = c < o && po < pc && c <= po && o >= pc;
      if (trend > 0 && bullEng && c > p.vah) signals[i] = 1;
      else if (trend < 0 && bearEng && c < p.val) signals[i] = -1;
    }
    return { signals, upper, lower };
  }

  // Valentini: agresi = z-skor delta taker (beli taker − jual taker) 200 candle.
  const delta = bars.map((b, i) => {
    const t = taker?.[i];
    return t == null ? null : 2 * t - b.volume;
  });
  const z = rollingZ(delta, 200);
  for (let i = 0; i < n; i++) {
    const p = prevOf(i);
    const zi = z[i];
    if (!p || zi == null) continue;
    const { high: h, low: l, close: c } = bars[i];
    if (method === "valtrend") {
      const tol = 0.002 * c;
      if (c > p.vah && l <= p.vah + tol && zi > 1) signals[i] = 1;
      else if (c < p.val && h >= p.val - tol && zi < -1) signals[i] = -1;
    } else {
      if (l < p.val && c > p.val && c < p.poc && zi > 1) signals[i] = 1;
      else if (h > p.vah && c < p.vah && c > p.poc && zi < -1) signals[i] = -1;
    }
  }
  return { signals, upper, lower };
}

/** Semua langkah sekaligus untuk chart. `regimes[i]` = label yakin di candle i (ragu = label lain). */
export function championBreakout(
  bars: Bar[],
  method: BreakoutMethod,
  regimes: (string | null)[],
  allowed = "anti_persistent",
  taker?: (number | null)[],
) {
  const { signals, upper, lower } = championSignals(bars, method, taker);
  const ok = regimes.map((r) => r === allowed);
  const trades = simulateTrailing(bars, signals, ok);
  return { levels: { upper, lower }, signals, trades, stats: summarizeTrades(trades) };
}
