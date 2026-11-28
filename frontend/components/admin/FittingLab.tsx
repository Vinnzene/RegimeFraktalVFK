"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  ErrorBar,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AXIS_TICK, GRID_STROKE, LEGEND_STYLE, TOOLTIP_LABEL_STYLE, TOOLTIP_STYLE } from "@/lib/chart-theme";

/** Diagnosis overfitting/underfitting model final (khusus admin). */

type Split = {
  n: number;
  accuracy: number;
  balanced_accuracy: number;
  macro_f1: number;
  recall: Record<string, number>;
  per_seed_accuracy?: number[];
  mean_confidence?: number;
  confusion_matrix?: number[][];
};
type TfDiag = { seeds: number[]; splits: Record<string, Split>; epochs_per_seed: number[] | null; test_matches_paper: boolean };
type Fold = { fold: number; n_train: number; n_test: number; pct: number; balanced_pct: number; mlp_pct: number };
type Payload = {
  generated_at: string;
  source: string;
  timeframes: Record<string, TfDiag>;
  learning_curve: Record<string, { folds: Fold[]; pooled_pct_ensemble: number; backtest_pct: number }>;
  label_validity?: LabelValidity | null;
};
type Zone = {
  band: string;
  n: number;
  share_pct?: number;
  accuracy?: number;
  ci95?: [number, number];
  majority_baseline?: number;
  majority_class?: string;
  per_class?: Record<string, { n: number; recall: number | null }>;
};
type Errors = { n: number; benar_pct: number; salah_tetangga_pct: number; salah_jauh_pct: number; salah_jauh_n: number };
type ValSplit = { n: number; accuracy: number; qwk: number; qwk_ci95: [number, number]; errors: Errors; zones: Zone[] };
type SynRun = { labeled_pct: number; accuracy: number; recall: Record<string, number>; qwk: number };
type LabelValidity = {
  generated_at: string;
  source: string;
  n_boot: number;
  btc: Record<string, { thresholds: { hurst: number[]; dfa: number[] }; splits: Record<string, ValSplit> }>;
  synthetic: { scenario: string; rs_only: { accuracy: number }; dfa_only: { accuracy: number }; hard_consensus: SynRun; soft_consensus_er: SynRun }[];
};

const C = { train: "#3b82f6", val: "#a78bfa", test: "#f59e0b", mlp: "#94a3b8", good: "#22c55e", bad: "#ef4444" };
const CLASS_LABEL: Record<string, string> = { persistent: "Persistent", random_like: "Random-like", anti_persistent: "Anti-persistent" };
const SPLIT_LABEL: Record<string, string> = { train: "Latih", validation: "Validasi", test: "Uji" };
const pct = (v: number, d = 1) => `${(100 * v).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d })}%`;
const pp = (v: number) => `${v > 0 ? "+" : ""}${(100 * v).toLocaleString("id-ID", { maximumFractionDigits: 1 })} poin`;
const card = "rounded-xl border border-edge bg-panel p-5 shadow-panel";

// Aturan praktis yang dipakai untuk label diagnosis.
const OVERFIT_GAP = 0.1;
const WATCH_GAP = 0.05;
const UNDERFIT_BA = 0.75;
const CLASS_WEAK = 0.5;

function diagnose(d: TfDiag) {
  const tr = d.splits.train, te = d.splits.test;
  const gap = tr.accuracy - te.accuracy;
  const gapBa = tr.balanced_accuracy - te.balanced_accuracy;
  // Selisih terbesar dari akurasi dan balanced accuracy yang dipakai.
  const worst = Math.max(gap, gapBa);
  const over = worst > OVERFIT_GAP ? "overfit" : worst > WATCH_GAP ? "watch" : "ok";
  const under = tr.balanced_accuracy < UNDERFIT_BA;
  const weak = Object.entries(tr.recall).filter(([, v]) => v < CLASS_WEAK).map(([k]) => k);
  return { gap, gapBa, over, under, weak };
}

// Kurva ilustrasi: galat latih turun terus, galat uji berbentuk U.
const CONCEPT = Array.from({ length: 41 }, (_, i) => {
  const x = i / 40;
  return { x, latih: 0.55 * Math.exp(-3.2 * x) + 0.04, uji: 0.55 * Math.exp(-3.2 * x) + 0.1 + 0.42 * x * x * x };
});

function Concept() {
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold text-txt">Ilustrasi konsep</h2>
      <p className="mt-1 text-[12px] text-txtMuted">Bukan data model; hanya gambaran pola galat latih dan galat uji.</p>
      <div className="mt-3 h-[240px]">
        <ResponsiveContainer>
          <ComposedChart data={CONCEPT} margin={{ top: 10, right: 16, bottom: 18, left: 0 }}>
            <CartesianGrid stroke={GRID_STROKE} vertical={false} />
            <ReferenceArea x1={0} x2={0.25} fill={C.mlp} fillOpacity={0.08} label={{ value: "Underfitting", position: "insideTop", fill: "rgb(var(--c-txt-dim))", fontSize: 11 }} />
            <ReferenceArea x1={0.25} x2={0.55} fill={C.good} fillOpacity={0.1} label={{ value: "Pas", position: "insideTop", fill: "rgb(var(--c-txt-dim))", fontSize: 11 }} />
            <ReferenceArea x1={0.55} x2={1} fill={C.bad} fillOpacity={0.08} label={{ value: "Overfitting", position: "insideTop", fill: "rgb(var(--c-txt-dim))", fontSize: 11 }} />
            <XAxis dataKey="x" type="number" domain={[0, 1]} tick={false} label={{ value: "kompleksitas model / lama pelatihan →", position: "insideBottom", offset: -6, fontSize: 11, fill: "rgb(var(--c-txt-muted))" }} />
            <YAxis tick={false} width={14} label={{ value: "galat", angle: -90, position: "insideLeft", fontSize: 11, fill: "rgb(var(--c-txt-muted))" }} />
            <Area dataKey="uji" stroke="none" fill={C.test} fillOpacity={0.06} legendType="none" tooltipType="none" isAnimationActive={false} />
            <Line dataKey="latih" name="Galat latih" stroke={C.train} strokeWidth={2.5} dot={false} isAnimationActive={false} />
            <Line dataKey="uji" name="Galat uji" stroke={C.test} strokeWidth={2.5} dot={false} isAnimationActive={false} />
            <Legend wrapperStyle={LEGEND_STYLE} verticalAlign="top" align="right" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 grid gap-2 text-[12.5px] sm:grid-cols-3">
        <div className="rounded-lg border border-edge bg-surface/40 px-3 py-2"><b className="text-txt">Underfitting</b><br /><span className="text-txtDim">latih rendah, uji juga rendah</span></div>
        <div className="rounded-lg border border-edge bg-surface/40 px-3 py-2"><b className="text-txt">Pas</b><br /><span className="text-txtDim">latih ≈ uji, keduanya baik</span></div>
        <div className="rounded-lg border border-edge bg-surface/40 px-3 py-2"><b className="text-txt">Overfitting</b><br /><span className="text-txtDim">latih tinggi, uji jauh lebih rendah</span></div>
      </div>
    </section>
  );
}

function Verdict({ d }: { d: TfDiag }) {
  const g = diagnose(d);
  const overText = { overfit: "Ada indikasi overfitting", watch: "Overfitting ringan, perlu diawasi", ok: "Tidak ada tanda overfitting" }[g.over];
  const overCol = g.over === "overfit" ? "text-bearish" : g.over === "watch" ? "text-warn" : "text-bullish";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-lg border border-edge bg-surface/40 px-4 py-3">
        <div className="metric-label">Overfitting</div>
        <div className={`mt-1 text-[18px] font-semibold ${overCol}`}>{overText}</div>
        <div className="text-[12px] text-txtDim">
          Akurasi latih − uji: <b className="text-txt">{pp(g.gap)}</b> · balanced acc.: <b className="text-txt">{pp(g.gapBa)}</b>
        </div>
        <div className="text-2xs text-txtMuted">
          aturan: selisih terbesar &gt; {OVERFIT_GAP * 100} poin = overfitting, {WATCH_GAP * 100}–{OVERFIT_GAP * 100} poin = ringan
        </div>
      </div>
      <div className="rounded-lg border border-edge bg-surface/40 px-4 py-3">
        <div className="metric-label">Underfitting</div>
        <div className={`mt-1 text-[18px] font-semibold ${g.under ? "text-warn" : "text-bullish"}`}>
          {g.under ? "Underfitting sebagian" : "Data latih dikuasai"}
        </div>
        <div className="text-[12px] text-txtDim">
          Balanced acc. latih <b className="text-txt">{pct(d.splits.train.balanced_accuracy)}</b>
          {g.weak.length > 0 && <> · kelas lemah di data latih: <b className="text-txt">{g.weak.map((k) => CLASS_LABEL[k]).join(", ")}</b></>}
        </div>
        <div className="text-2xs text-txtMuted">aturan: balanced acc. latih &lt; {UNDERFIT_BA * 100}% atau recall kelas latih &lt; {CLASS_WEAK * 100}%</div>
      </div>
    </div>
  );
}

function SplitChart({ d }: { d: TfDiag }) {
  const rows = [
    { m: "Akurasi", ...Object.fromEntries(["train", "validation", "test"].map((k) => [k, d.splits[k].accuracy])) },
    { m: "Balanced acc.", ...Object.fromEntries(["train", "validation", "test"].map((k) => [k, d.splits[k].balanced_accuracy])) },
    { m: "Macro-F1", ...Object.fromEntries(["train", "validation", "test"].map((k) => [k, d.splits[k].macro_f1])) },
  ];
  return (
    <div className="h-[260px]">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="m" tick={AXIS_TICK} />
          <YAxis domain={[0, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={AXIS_TICK} width={40} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(v: number, k: string) => [pct(v), SPLIT_LABEL[k] ?? k]} />
          <Legend wrapperStyle={LEGEND_STYLE} formatter={(k: string) => SPLIT_LABEL[k] ?? k} />
          <ReferenceLine y={1 / 3} stroke={C.bad} strokeDasharray="4 4" />
          <Bar dataKey="train" fill={C.train} radius={[3, 3, 0, 0]} />
          <Bar dataKey="validation" fill={C.val} radius={[3, 3, 0, 0]} />
          <Bar dataKey="test" fill={C.test} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function ClassChart({ d }: { d: TfDiag }) {
  const rows = Object.keys(CLASS_LABEL).map((c) => ({
    c: CLASS_LABEL[c],
    ...Object.fromEntries(["train", "validation", "test"].map((k) => [k, d.splits[k].recall[c]])),
  }));
  return (
    <div className="h-[260px]">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="c" tick={AXIS_TICK} />
          <YAxis domain={[0, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={AXIS_TICK} width={40} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(v: number, k: string) => [pct(v), SPLIT_LABEL[k] ?? k]} />
          <Legend wrapperStyle={LEGEND_STYLE} formatter={(k: string) => SPLIT_LABEL[k] ?? k} />
          <ReferenceLine y={CLASS_WEAK} stroke={C.mlp} strokeDasharray="4 4" />
          <Bar dataKey="train" fill={C.train} radius={[3, 3, 0, 0]} />
          <Bar dataKey="validation" fill={C.val} radius={[3, 3, 0, 0]} />
          <Bar dataKey="test" fill={C.test} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const CM_ORDER = ["persistent", "random_like", "anti_persistent"];
const CM_SHORT: Record<string, string> = { persistent: "Pers", random_like: "Rand", anti_persistent: "Anti" };

function Matrix({ title, s, mode }: { title: string; s: Split; mode: "pct" | "count" }) {
  const m = s.confusion_matrix;
  if (!m) return null;
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[13px] font-semibold text-txt">{title}</h3>
        <span className="text-2xs text-txtMuted">
          n = {s.n.toLocaleString("id-ID")} · akurasi {pct(s.accuracy)}
        </span>
      </div>
      <table className="mt-2 w-full table-fixed border-separate border-spacing-1 text-center text-[12px]">
        <thead>
          <tr className="text-2xs text-txtMuted">
            <th className="w-[64px] text-left font-normal">benar \ prediksi</th>
            {CM_ORDER.map((c) => (
              <th key={c} className="font-medium">{CM_SHORT[c]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {m.map((row, i) => {
            const total = row.reduce((a, b) => a + b, 0) || 1;
            return (
              <tr key={i}>
                <th className="text-left text-2xs font-medium text-txtMuted">{CM_SHORT[CM_ORDER[i]]}</th>
                {row.map((v, j) => {
                  const share = v / total;
                  const col = i === j ? C.good : C.bad;
                  return (
                    <td
                      key={j}
                      className="rounded-md py-2.5 font-mono"
                      style={{ background: `${col}${Math.round(18 + share * 200).toString(16).padStart(2, "0")}` }}
                      title={`${CLASS_LABEL[CM_ORDER[i]]} → ${CLASS_LABEL[CM_ORDER[j]]}: ${v.toLocaleString("id-ID")} (${pct(share)} dari baris)`}
                    >
                      <div className="font-semibold text-txt">{mode === "pct" ? pct(share, 0) : v.toLocaleString("id-ID")}</div>
                      <div className="text-2xs text-txtDim">{mode === "pct" ? v.toLocaleString("id-ID") : pct(share, 0)}</div>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ConfusionMatrices({ d }: { d: TfDiag }) {
  const [mode, setMode] = useState<"pct" | "count">("pct");
  const parts: [string, string][] = [
    ["train", "Latih"],
    ["validation", "Validasi"],
    ["test", "Uji"],
  ];
  if (d.splits.train_extra_eth_bnb?.confusion_matrix) parts.push(["train_extra_eth_bnb", "Latih tambahan ETH/BNB"]);
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-txt">Confusion matrix</h2>
        <div className="flex rounded-lg border border-edge p-0.5 text-[12px]">
          {(["pct", "count"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setMode(k)}
              className={`rounded-md px-3 py-1 font-semibold ${mode === k ? "bg-txt text-panel" : "text-txtDim hover:text-txt"}`}
            >
              {k === "pct" ? "Persen per baris" : "Jumlah"}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-[12px] text-txtMuted">Baris = label sebenarnya, kolom = prediksi model. Hijau = benar, merah = salah; makin pekat makin besar porsinya.</p>
      <div className={`mt-3 grid gap-5 md:grid-cols-2 ${parts.length > 3 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
        {parts.map(([k, label]) => (
          <Matrix key={k} title={label} s={d.splits[k]} mode={mode} />
        ))}
      </div>
    </section>
  );
}

const SCENARIO_LABEL: Record<string, string> = {
  S1: "S1 · fGn murni",
  S4: "S4 · ekor gemuk + volatilitas + lonjakan",
  S4k: "S4k · dikalibrasi ke BTC",
};

function ZoneChart({ s }: { s: ValSplit }) {
  const rows = s.zones
    .filter((z) => z.n > 0)
    .map((z) => ({
      band: z.band,
      akurasi: 100 * (z.accuracy ?? 0),
      err: [100 * ((z.accuracy ?? 0) - (z.ci95?.[0] ?? 0)), 100 * ((z.ci95?.[1] ?? 0) - (z.accuracy ?? 0))],
      mayoritas: 100 * (z.majority_baseline ?? 0),
    }));
  return (
    <div className="h-[260px]">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 10, right: 10, bottom: 18, left: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="band" tick={AXIS_TICK} label={{ value: "jarak ke ambang Hurst/DFA terdekat", position: "insideBottom", offset: -8, fontSize: 11, fill: "rgb(var(--c-txt-muted))" }} />
          <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={AXIS_TICK} width={40} />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            formatter={(v: number | number[], k: string) => (Array.isArray(v) ? [null, null] : [`${v.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`, k])}
          />
          <Legend wrapperStyle={LEGEND_STYLE} verticalAlign="top" align="right" />
          <Bar dataKey="akurasi" name="Akurasi model (CI95)" fill={C.train} radius={[3, 3, 0, 0]} isAnimationActive={false}>
            <ErrorBar dataKey="err" width={8} strokeWidth={1.5} stroke="rgb(var(--c-txt))" />
          </Bar>
          <Bar dataKey="mayoritas" name="Tebak kelas mayoritas" fill={C.mlp} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function ErrorStack({ v }: { v: Record<string, ValSplit> }) {
  const rows = (["test", "validation"] as const)
    .filter((k) => v[k])
    .map((k) => ({
      split: `${SPLIT_LABEL[k]} · QWK ${v[k].qwk.toLocaleString("id-ID", { maximumFractionDigits: 2 })}`,
      benar: v[k].errors.benar_pct,
      tetangga: v[k].errors.salah_tetangga_pct,
      jauh: v[k].errors.salah_jauh_pct,
    }));
  return (
    <div className="h-[150px]">
      <ResponsiveContainer>
        <BarChart data={rows} layout="vertical" margin={{ top: 6, right: 16, bottom: 0, left: 10 }}>
          <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} allowDataOverflow tickFormatter={(x) => `${x}%`} tick={AXIS_TICK} />
          <YAxis type="category" dataKey="split" width={150} tick={AXIS_TICK} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(x: number, k: string) => [`${x.toLocaleString("id-ID")}%`, k]} />
          <Legend wrapperStyle={LEGEND_STYLE} />
          <Bar dataKey="benar" name="Benar" stackId="e" fill={C.good} isAnimationActive={false} />
          <Bar dataKey="tetangga" name="Salah ke kelas tetangga" stackId="e" fill={C.test} isAnimationActive={false} />
          <Bar dataKey="jauh" name="Salah jauh (persistent ↔ anti)" stackId="e" fill={C.bad} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function LabelValiditySection({ lv, tf }: { lv: LabelValidity; tf: string }) {
  const [split, setSplit] = useState<"test" | "validation">("test");
  const v = lv.btc[tf];
  if (!v) return null;
  const s = v.splits[split];
  const syn = lv.synthetic.map((r) => ({
    sc: r.scenario,
    "R/S saja": 100 * r.rs_only.accuracy,
    "DFA saja": 100 * r.dfa_only.accuracy,
    "Konsensus keras": 100 * r.hard_consensus.accuracy,
    "Soft consensus + ER": 100 * r.soft_consensus_er.accuracy,
  }));
  return (
    <>
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-txt">Akurasi per zona jarak ke ambang {tf.toUpperCase()}</h2>
          <div className="flex rounded-lg border border-edge p-0.5 text-[12px]">
            {(["test", "validation"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setSplit(k)}
                className={`rounded-md px-3 py-1 font-semibold ${split === k ? "bg-txt text-panel" : "text-txtDim hover:text-txt"}`}
              >
                {SPLIT_LABEL[k]}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-[12px] text-txtMuted">
          Jarak = selisih terkecil H ke ambang H ({v.thresholds.hurst.map((x) => x.toLocaleString("id-ID")).join("; ")}) atau α ke ambang DFA (
          {v.thresholds.dfa.map((x) => x.toLocaleString("id-ID")).join("; ")}). CI95 dari block bootstrap {lv.n_boot}×.
        </p>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <ZoneChart s={s} />
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead className="text-txtMuted">
                <tr className="border-b border-edge">
                  <th className="py-1.5 text-left font-medium">Zona</th>
                  <th className="py-1.5 text-right font-medium">Jendela</th>
                  <th className="py-1.5 text-right font-medium">Akurasi [CI95]</th>
                  <th className="py-1.5 text-right font-medium">Mayoritas</th>
                  <th className="py-1.5 text-right font-medium">Recall P / R / A</th>
                </tr>
              </thead>
              <tbody className="text-txtDim">
                {s.zones.map((z) => (
                  <tr key={z.band} className="border-b border-edge/50">
                    <td className="py-1.5 font-semibold text-txt">{z.band}</td>
                    <td className="py-1.5 text-right font-mono">
                      {z.n.toLocaleString("id-ID")} ({(z.share_pct ?? 0).toLocaleString("id-ID")}%)
                    </td>
                    <td className="py-1.5 text-right font-mono text-txt">
                      {z.n ? `${pct(z.accuracy ?? 0)} [${pct(z.ci95?.[0] ?? 0, 0)}–${pct(z.ci95?.[1] ?? 0, 0)}]` : "–"}
                    </td>
                    <td className="py-1.5 text-right font-mono">{z.n ? pct(z.majority_baseline ?? 0) : "–"}</td>
                    <td className="py-1.5 text-right font-mono">
                      {z.per_class
                        ? Object.keys(CLASS_LABEL)
                            .map((c) => {
                              const pc = z.per_class![c];
                              return pc.recall == null ? "–" : `${pct(pc.recall, 0)} (${pc.n})`;
                            })
                            .join(" / ")
                        : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-2xs text-txtMuted">Semua jendela random-like berada di zona terdekat karena pita kelasnya sempit.</p>
          </div>
        </div>
        <h3 className="mt-4 text-[13px] font-semibold text-txtDim">Jenis kesalahan (ordinal: anti &lt; random &lt; persistent)</h3>
        <ErrorStack v={v.splits} />
      </section>

      <section className={card}>
        <h2 className="text-[15px] font-semibold text-txt">Seberapa benar label Hurst/DFA? Uji pada data sintetis</h2>
        <p className="mt-1 text-[12px] text-txtMuted">
          Deret dengan H sebenarnya diketahui (benchmark Fase 1, n = 500). Aturan label yang sama dengan BTC dibandingkan dengan kelas sebenarnya.
          Ini mengukur kebenaran label, bukan kecocokan model dengan label.
        </p>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="h-[260px]">
            <ResponsiveContainer>
              <BarChart data={syn} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={GRID_STROKE} vertical={false} />
                <XAxis dataKey="sc" tick={AXIS_TICK} />
                <YAxis domain={[0, 100]} tickFormatter={(x) => `${x}%`} tick={AXIS_TICK} width={40} />
                <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(x: number, k: string) => [`${x.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`, k]} />
                <Legend wrapperStyle={LEGEND_STYLE} />
                <ReferenceLine y={33.33} stroke={C.bad} strokeDasharray="4 4" />
                <Bar dataKey="R/S saja" fill={C.mlp} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="DFA saja" fill={C.val} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Konsensus keras" fill={C.test} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Soft consensus + ER" fill={C.train} radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead className="text-txtMuted">
                <tr className="border-b border-edge">
                  <th className="py-1.5 text-left font-medium">Skenario</th>
                  <th className="py-1.5 text-right font-medium">Label benar</th>
                  <th className="py-1.5 text-right font-medium">Berlabel</th>
                  <th className="py-1.5 text-right font-medium">Recall random-like</th>
                  <th className="py-1.5 text-right font-medium">QWK</th>
                </tr>
              </thead>
              <tbody className="text-txtDim">
                {lv.synthetic.map((r) => (
                  <tr key={r.scenario} className="border-b border-edge/50">
                    <td className="py-1.5 text-txt">{SCENARIO_LABEL[r.scenario] ?? r.scenario}</td>
                    <td className="py-1.5 text-right font-mono text-txt">{pct(r.soft_consensus_er.accuracy)}</td>
                    <td className="py-1.5 text-right font-mono">{r.soft_consensus_er.labeled_pct.toLocaleString("id-ID")}%</td>
                    <td className="py-1.5 text-right font-mono">{pct(r.soft_consensus_er.recall.random_like)}</td>
                    <td className="py-1.5 text-right font-mono">{r.soft_consensus_er.qwk.toLocaleString("id-ID", { maximumFractionDigits: 3 })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-2xs text-txtMuted">Kolom tabel memakai aturan konsensus Hurst-DFA dan efisiensi arah yang digunakan pada BTC.</p>
          </div>
        </div>
      </section>
    </>
  );
}

function LearningCurve({ lc }: { lc: Payload["learning_curve"][string] }) {
  const rows = lc.folds.map((f) => ({ ...f, label: `F${f.fold} · ${f.n_train.toLocaleString("id-ID")}` }));
  return (
    <div className="h-[280px]">
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ top: 10, right: 44, bottom: 18, left: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} />
          <XAxis dataKey="label" tick={AXIS_TICK} label={{ value: "fold · jumlah jendela latih", position: "insideBottom", offset: -8, fontSize: 11, fill: "rgb(var(--c-txt-muted))" }} />
          <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={AXIS_TICK} width={40} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} formatter={(v: number, k: string) => [`${v.toLocaleString("id-ID")}%`, k]} />
          <Legend wrapperStyle={LEGEND_STYLE} verticalAlign="top" align="right" />
          <ReferenceLine y={33.33} stroke={C.bad} strokeDasharray="4 4" label={{ value: "tebakan acak", position: "insideBottomRight", fontSize: 10, fill: C.bad }} />
          <ReferenceLine y={lc.backtest_pct} stroke={C.test} strokeDasharray="6 3" label={{ value: `backtest ${lc.backtest_pct.toLocaleString("id-ID")}%`, position: "insideTopLeft", fontSize: 10, fill: C.test }} />
          <Line dataKey="pct" name="Akurasi Hybrid" stroke={C.train} strokeWidth={2.5} dot={{ r: 4 }} isAnimationActive={false} />
          <Line dataKey="balanced_pct" name="Balanced acc. Hybrid" stroke={C.val} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
          <Line dataKey="mlp_pct" name="Akurasi MLP" stroke={C.mlp} strokeWidth={1.5} strokeDasharray="5 4" dot={{ r: 3 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function FittingLab({ embedded = false }: { embedded?: boolean }) {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tf, setTf] = useState<"1h" | "4h">("1h");

  useEffect(() => {
    fetch("/api/admin/fitting", { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`);
        setData(body);
      })
      .catch((e) => setError(e.message));
  }, []);

  const d = data?.timeframes[tf];
  const lc = data?.learning_curve[tf];
  const extra = d?.splits.train_extra_eth_bnb;
  const tableRows = useMemo(() => (d ? (["train", "validation", "test"] as const).map((k) => ({ k, s: d.splits[k] })) : []), [d]);

  return (
    <div className={embedded ? "space-y-4" : "mx-auto max-w-[1300px] space-y-4 px-1 pb-10 sm:px-4"}>
      <header className={`flex flex-wrap items-end justify-between gap-3 ${embedded ? "" : "pt-2"}`}>
        {embedded ? (
          <h2 className="text-[17px] font-semibold tracking-tight text-txt">Diagnosis Overfitting / Underfitting</h2>
        ) : (
          <h1 className="text-[24px] font-bold tracking-tight text-txt">Diagnosis Overfitting / Underfitting</h1>
        )}
        <div className="flex rounded-lg border border-edge p-0.5">
          {(["1h", "4h"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTf(t)}
              className={`rounded-md px-4 py-1.5 text-[13px] font-semibold ${tf === t ? "bg-txt text-panel" : "text-txtDim hover:text-txt"}`}
            >
              {t.toUpperCase()}
            </button>
          ))}
        </div>
      </header>
      {error && <p className="rounded-lg border border-bearish/30 bg-bearish/5 px-3 py-2 text-[12.5px] text-bearish">{error}</p>}
      {!data && !error && <div className={card}>Memuat…</div>}

      <Concept />

      {d && lc && (
        <>
          <section className={card}>
            <h2 className="text-[15px] font-semibold text-txt">Diagnosis model final {tf.toUpperCase()}</h2>
            <div className="mt-3">
              <Verdict d={d} />
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div>
                <h3 className="text-[13px] font-semibold text-txtDim">
                  Latih vs validasi vs uji <span className="font-normal text-txtMuted">(garis merah = tebakan acak 33%)</span>
                </h3>
                <SplitChart d={d} />
              </div>
              <div>
                <h3 className="text-[13px] font-semibold text-txtDim">
                  Recall per kelas <span className="font-normal text-txtMuted">(garis abu-abu = 50%)</span>
                </h3>
                <ClassChart d={d} />
              </div>
            </div>
          </section>

          <ConfusionMatrices d={d} />

          {data?.label_validity && <LabelValiditySection lv={data.label_validity} tf={tf} />}

          <section className={card}>
            <h2 className="text-[15px] font-semibold text-txt">Kurva belajar walk-forward {tf.toUpperCase()}</h2>
            <LearningCurve lc={lc} />
          </section>

          <section className={card}>
            <h2 className="text-[15px] font-semibold text-txt">Angka lengkap</h2>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead className="text-txtMuted">
                  <tr className="border-b border-edge">
                    <th className="py-1.5 text-left font-medium">Bagian data</th>
                    <th className="py-1.5 text-right font-medium">Jendela</th>
                    <th className="py-1.5 text-right font-medium">Akurasi</th>
                    <th className="py-1.5 text-right font-medium">Balanced acc.</th>
                    <th className="py-1.5 text-right font-medium">Macro-F1</th>
                    <th className="py-1.5 text-right font-medium">Recall P / R / A</th>
                    <th className="py-1.5 text-right font-medium">Akurasi per seed</th>
                  </tr>
                </thead>
                <tbody className="text-txtDim">
                  {tableRows.map(({ k, s }) => (
                    <tr key={k} className="border-b border-edge/50">
                      <td className="py-1.5 font-semibold text-txt">{SPLIT_LABEL[k]}</td>
                      <td className="py-1.5 text-right font-mono">{s.n.toLocaleString("id-ID")}</td>
                      <td className="py-1.5 text-right font-mono text-txt">{pct(s.accuracy, 2)}</td>
                      <td className="py-1.5 text-right font-mono">{pct(s.balanced_accuracy, 2)}</td>
                      <td className="py-1.5 text-right font-mono">{s.macro_f1.toLocaleString("id-ID", { minimumFractionDigits: 3 })}</td>
                      <td className="py-1.5 text-right font-mono">
                        {Object.keys(CLASS_LABEL).map((c) => pct(s.recall[c], 0)).join(" / ")}
                      </td>
                      <td className="py-1.5 text-right font-mono">{(s.per_seed_accuracy ?? []).map((v) => pct(v, 1)).join(" · ")}</td>
                    </tr>
                  ))}
                  {extra && (
                    <tr className="border-b border-edge/50">
                      <td className="py-1.5 font-semibold text-txt">Latih tambahan ETH/BNB</td>
                      <td className="py-1.5 text-right font-mono">{extra.n.toLocaleString("id-ID")}</td>
                      <td className="py-1.5 text-right font-mono text-txt">{pct(extra.accuracy, 2)}</td>
                      <td className="py-1.5 text-right font-mono">{pct(extra.balanced_accuracy, 2)}</td>
                      <td className="py-1.5 text-right font-mono">{extra.macro_f1.toLocaleString("id-ID", { minimumFractionDigits: 3 })}</td>
                      <td className="py-1.5 text-right font-mono">{Object.keys(CLASS_LABEL).map((c) => pct(extra.recall[c], 0)).join(" / ")}</td>
                      <td className="py-1.5 text-right font-mono">–</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-2xs text-txtMuted">
              Ensemble 3 model tanpa pelatihan ulang · berhenti di epoch {(d.epochs_per_seed ?? []).join(", ")} (early stopping)
            </p>
          </section>
        </>
      )}
    </div>
  );
}
