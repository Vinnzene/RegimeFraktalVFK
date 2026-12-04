/** Unit test breakout juara (Williams, Unger) dengan trailing stop ATR dan filter kondisi pasar. */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BREAKOUT_RULES,
  atr,
  breakoutLevels,
  breakoutSignals,
  championBreakout,
  championSignals,
  dayProfiles,
  rollingPctRank,
  rollingZ,
  simulateTrailing,
  summarizeTrades,
  type Bar,
} from "./champion-breakout.ts";

const H = 3600;
const DAY = 86400;

/** n candle 1H datar mulai hari ke-`day`, high/low ± spread. */
const flat = (n: number, price = 100, spread = 1, day = 0): Bar[] =>
  Array.from({ length: n }, (_, i) => ({
    time: day * DAY + i * H,
    open: price,
    high: price + spread,
    low: price - spread,
    close: price,
    volume: 1,
  }));

test("ATR = rata-rata true range 14 candle; candle pertama memakai high − low", () => {
  const bars = flat(15);
  const a = atr(bars);
  assert.equal(a[12], null);
  assert.equal(a[13], 2);
  bars[14] = { ...bars[14], high: 116, low: 100, close: 115 }; // TR = 16
  assert.ok(Math.abs((atr(bars)[14] as number) - (13 * 2 + 16) / 14) < 1e-12);
});

test("Level Williams = open hari ini ± 0,5 × range kemarin; Unger = high/low kemarin", () => {
  const bars = [...flat(24, 100, 2, 0), ...flat(24, 110, 1, 1)];
  bars[24] = { ...bars[24], open: 108 };
  const w = breakoutLevels(bars, "williams");
  assert.equal(w.upper[10], null); // hari pertama: belum ada hari sebelumnya
  assert.equal(w.upper[30], 108 + 0.5 * 4);
  assert.equal(w.lower[30], 108 - 0.5 * 4);
  const u = breakoutLevels(bars, "unger");
  assert.equal(u.upper[30], 102);
  assert.equal(u.lower[30], 98);
});

test("Hari sebelumnya yang terlalu pendek tidak dipakai", () => {
  const bars = [...flat(24, 100, 2, 0).slice(20), ...flat(24, 100, 1, 1)];
  assert.equal(breakoutLevels(bars, "unger").upper[10], null);
});

test("Sinyal hanya candle pertama per sisi per hari", () => {
  const bars = [...flat(24, 100, 1, 0), ...flat(24, 100, 0.5, 1)];
  // Hari 2: tembus high kemarin (101) dua kali, lalu tembus low kemarin (99).
  bars[26] = { ...bars[26], high: 103, close: 102 };
  bars[27] = { ...bars[27], high: 104, close: 103 };
  bars[30] = { ...bars[30], low: 97, close: 98 };
  bars[31] = { ...bars[31], low: 96, close: 97 };
  const s = breakoutSignals(bars, "unger");
  assert.deepEqual(
    s.flatMap((v, i) => (v ? [[i, v]] : [])),
    [
      [26, 1],
      [30, -1],
    ],
  );
});

test("Trailing: stop awal 2 ATR, naik mengikuti close terbaik − 3 ATR, keluar di stop; R bersih biaya", () => {
  const bars = flat(30);
  const sig = new Array(30).fill(0);
  sig[20] = 1; // ATR = 2 → stop awal 96
  bars[21] = { ...bars[21], close: 110, high: 111, low: 100 }; // ATR naik sedikit
  const ok = new Array(30).fill(true);
  const trades = simulateTrailing(bars, sig, ok);
  assert.equal(trades.length, 1);
  const t = trades[0];
  assert.equal(t.entry, 100);
  assert.equal(t.risk, 4);
  assert.equal(t.stops[0].v, 96);
  // Setelah close 110: stop = 110 − 3 × ATR(21); candle 22 (low 99) di bawah stop → keluar.
  const a21 = atr(bars)[21] as number;
  assert.equal(t.exitIdx, 22);
  assert.equal(t.reason, "stop");
  assert.ok(Math.abs((t.exit as number) - (110 - 3 * a21)) < 1e-9);
  const r = ((t.exit as number) / 100 - 1 - BREAKOUT_RULES.cost) / (4 / 100);
  assert.ok(Math.abs((t.r as number) - r) < 1e-9);
});

test("Stop short hanya turun dan keluar saat high menyentuh stop", () => {
  const bars = flat(30);
  const sig = new Array(30).fill(0);
  sig[20] = -1;
  bars[21] = { ...bars[21], close: 95, high: 100, low: 94 };
  bars[22] = { ...bars[22], close: 96, high: 112, low: 95 };
  const t = simulateTrailing(bars, sig, new Array(30).fill(true))[0];
  assert.equal(t.dir, -1);
  assert.equal(t.exitIdx, 22);
  // Stop awal 104; setelah close 95 stop turun ke 95 + 3 × ATR(21) bila lebih rendah.
  const a21 = atr(bars)[21] as number;
  assert.ok(Math.abs((t.exit as number) - Math.min(104, 95 + 3 * a21)) < 1e-9);
});

test("Tanpa label yang diizinkan tidak ada trade; posisi yang belum selesai dilaporkan terbuka", () => {
  const bars = flat(30);
  const sig = new Array(30).fill(0);
  sig[20] = 1;
  assert.equal(simulateTrailing(bars, sig, new Array(30).fill(false)).length, 0);
  const t = simulateTrailing(bars, sig, new Array(30).fill(true));
  assert.equal(t.length, 1);
  assert.equal(t[0].exitIdx, null);
  assert.equal(t[0].r, null);
  assert.equal(t[0].currentStop, 96);
  const s = summarizeTrades(t);
  assert.equal(s.trades, 0);
  assert.equal(s.open, t[0]);
});

test("Keluar karena waktu setelah 120 candle bila stop tidak tersentuh", () => {
  const bars = flat(200);
  const sig = new Array(200).fill(0);
  sig[20] = 1;
  sig[50] = 1; // dilewati: posisi masih terbuka
  const t = simulateTrailing(bars, sig, new Array(200).fill(true));
  assert.equal(t.length, 1);
  assert.equal(t[0].exitIdx, 140);
  assert.equal(t[0].reason, "waktu");
  assert.ok(Math.abs((t[0].r as number) - -BREAKOUT_RULES.cost / 0.04) < 1e-9);
});

test("championBreakout hanya mengizinkan label Cenderung Berbalik", () => {
  const bars = [...flat(24, 100, 1, 0), ...flat(24, 100, 0.5, 1)];
  bars[26] = { ...bars[26], high: 103, close: 102 };
  const reg = bars.map(() => "persistent");
  assert.equal(championBreakout(bars, "unger", reg).trades.length, 0);
  reg[26] = "anti_persistent";
  assert.equal(championBreakout(bars, "unger", reg).trades.length, 1);
  reg[26] = "uncertain_lowconf";
  assert.equal(championBreakout(bars, "unger", reg).trades.length, 0);
});

test("Profil volume: POC di harga dengan volume terbesar, value area 70% melebar ke sisi yang lebih padat", () => {
  // 12 candle di 100–101 bervolume 10, satu candle 100–110 bervolume 1: POC di sekitar 100,5.
  const bars: Bar[] = [
    ...Array.from({ length: 12 }, (_, i) => ({ time: i * H, open: 100.5, high: 101, low: 100, close: 100.5, volume: 10 })),
    { time: 12 * H, open: 101, high: 110, low: 100, close: 109, volume: 1 },
  ];
  const p = dayProfiles(bars).get(0)!;
  // 60 bin selebar 1/6: bin 0–5 sama padat (POC = bin pertama), 70% tercapai setelah 5 bin.
  assert.ok(Math.abs(p.poc - (100 + 1 / 12)) < 1e-9);
  assert.equal(p.val, 100);
  assert.ok(Math.abs(p.vah - (100 + 5 / 6)) < 1e-9);
  assert.equal(dayProfiles(bars.slice(0, 11)).size, 0); // kurang dari 12 candle 1H
});

test("Z-skor bergulir memakai simpangan baku sampel dan kosong bila ada data hilang", () => {
  const x = [1, 2, 3, 4, 10];
  const z = rollingZ(x, 5);
  const m = 4, sd = Math.sqrt(((1 - m) ** 2 + (2 - m) ** 2 + (3 - m) ** 2 + 0 + (10 - m) ** 2) / 4);
  assert.ok(Math.abs((z[4] as number) - (10 - m) / sd) < 1e-12);
  assert.equal(z[3], null);
  assert.equal(rollingZ([1, null, 3, 4, 10], 5)[4], null);
});

test("Peringkat persentil: nilai seri dirata-rata", () => {
  assert.equal(rollingPctRank([1, 2, 3, 4], 4)[3], 1);
  assert.equal(rollingPctRank([4, 3, 2, 1], 4)[3], 0.25);
  assert.equal(rollingPctRank([1, 2, 2, 2], 4)[3], (1 + 2) / 4);
});

test("Unger + filter pola hanya memakai hari kemarin yang badannya < 50% range", () => {
  const day0 = flat(24, 100, 1, 0);
  const day1 = flat(24, 100, 0.5, 1);
  day1[2] = { ...day1[2], high: 103, close: 102 };
  // Kemarin: open 100, close 100 → badan 0 → sinyal tetap ada.
  assert.equal(championSignals([...day0, ...day1], "ungerf").signals[26], 1);
  // Kemarin: open 99,2, close 100,8 dari range 2 → badan 80% → sinyal dibuang.
  const trendDay = day0.map((b, i) => ({ ...b, open: i === 0 ? 99.2 : b.open, close: i === 23 ? 100.8 : b.close }));
  assert.equal(championSignals([...trendDay, ...day1], "ungerf").signals[26], 0);
  assert.equal(championSignals([...trendDay, ...day1], "unger").signals[26], 1);
});

test("Valentini tanpa data taker tidak memberi sinyal; model tren butuh agresi searah", () => {
  const day0 = flat(24, 100, 1, 0);
  const rest = Array.from({ length: 9 }, (_, k) => flat(24, 100, 1, k + 1)).flat();
  const bars = [...day0, ...rest];
  const i = bars.length - 5;
  // Tutup di atas VAH kemarin, low menyentuh VAH.
  bars[i] = { ...bars[i], low: 100.5, high: 103, close: 102.5 };
  assert.ok(championSignals(bars, "valtrend").signals.every((s) => s === 0));
  const taker = bars.map((b, k) => b.volume / 2 + (k % 2 ? 0.05 : -0.05));
  assert.equal(championSignals(bars, "valtrend", taker).signals[i], 0); // delta biasa
  taker[i] = bars[i].volume; // semua volume beli taker → z besar
  assert.equal(championSignals(bars, "valtrend", taker).signals[i], 1);
  taker[i] = 0; // agresi jual
  assert.equal(championSignals(bars, "valtrend", taker).signals[i], 0);
});
