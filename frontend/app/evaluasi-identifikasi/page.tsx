"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import ParameterBar from "@/components/ParameterBar";
import { useAppConfig } from "@/components/ConfigContext";
import { ApiState, useApi } from "@/components/useApi";
import { api } from "@/lib/api-client";
import { REGIME_META, REGIME_PLAIN } from "@/lib/regime";

const CLASSES = ["persistent", "random_like", "anti_persistent"] as const;
/** Urutan lima model untuk admin. Pengguna biasa hanya melihat model aplikasi (hybrid_ps). */
const MODEL_ORDER = ["swt_bilstm", "swt_attention_bilstm", "structural_mlp", "hybrid_swt", "hybrid_ps"];
const APP_MODEL = "hybrid_ps";
const APP_MODEL_NAME = "Hybrid Attention-BiLSTM";
const id = (v: number) => v.toLocaleString("id-ID");
const pc = (v: number) => `${v.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

type Cls = { total: number; correct: number; pct: number };

function ClassCells({ per }: { per: Record<string, Cls> }) {
  return (
    <>
      {CLASSES.map((c) => (
        <td key={c} className="py-1.5 text-right">
          {id(per[c].correct)}/{id(per[c].total)} <span className="text-txtMuted">({pc(per[c].pct)})</span>
        </td>
      ))}
    </>
  );
}

function ClassHeads() {
  return (
    <>
      {CLASSES.map((c) => (
        <th key={c} className="py-1.5 text-right font-medium" style={{ color: REGIME_META[c].color }}>
          {REGIME_PLAIN[c].name}
        </th>
      ))}
    </>
  );
}

/** Halaman ringkasan hasil pengujian identifikasi kondisi pasar. */
export default function EvaluationPage() {
  const { timeframe } = useAppConfig();
  const ev = useApi(() => api.evaluation(), []);
  const d = ev.data?.timeframes?.[timeframe];

  // Status admin dibaca sama seperti TopNav; bawaan false sampai respons datang.
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    fetch("/api/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => setAdmin(Boolean(r?.admin)))
      .catch(() => setAdmin(false));
  }, []);
  const models = admin ? MODEL_ORDER : [APP_MODEL];
  const modelName = (label: string) => (admin ? label : APP_MODEL_NAME);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Hasil Uji Identifikasi"
        description={
          admin
            ? "Jumlah dan persentase jendela yang teridentifikasi dengan benar pada data uji terpisah (backtesting) serta pada evaluasi berjalan 5 tahap (walk-forward). Label acuan dibentuk dari konsensus Hurst R/S, DFA-1, dan efisiensi arah menggunakan ambang kuantil data latih."
            : "Jumlah dan persentase jendela yang teridentifikasi dengan benar oleh model Hybrid Attention-BiLSTM (ensemble 3 model) pada data uji terpisah (backtesting) serta evaluasi berjalan 5 tahap (walk-forward)."
        }
      />
      {admin && (
        <p className="text-[12px] text-txtMuted">Tabel perbandingan antar-arsitektur hanya ditampilkan untuk akun admin.</p>
      )}
      <ParameterBar />
      <ApiState loading={ev.loading} error={ev.error} />

      {d && (
        <>
          <Panel
            title={`Pengujian Data Uji Terpisah (Backtesting) · ${timeframe.toUpperCase()}`}
            subtitle={`Dievaluasi pada ${id(d.partitions.test.definitive)} jendela berlabel di partisi uji (pembagian data 70/15/15, jeda uji 500 bar).`}
            badges={["Jendela 500 bar", `Geser ${d.stride_bars} bar`, "Ensemble 3 model"]}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="text-txtMuted">
                  <tr className="border-b border-edge">
                    <th className="py-1.5 text-left font-medium">Model</th>
                    <th className="py-1.5 text-right font-medium">Benar</th>
                    <th className="py-1.5 text-right font-medium">% benar</th>
                    <th className="py-1.5 text-right font-medium">Rata-rata 3 kelas</th>
                    <ClassHeads />
                  </tr>
                </thead>
                <tbody className="font-mono text-txtDim">
                  {models.map((k) => {
                    const m = d.backtest[k];
                    const main = admin && k === APP_MODEL;
                    return (
                      <tr key={k} className={`border-b border-edge/50 ${main ? "bg-surface/70 text-txt" : ""}`}>
                        <td className="py-1.5 font-sans">{modelName(m.label)}</td>
                        <td className="py-1.5 text-right">
                          {id(m.correct)}/{id(m.total)}
                        </td>
                        <td className="py-1.5 text-right font-semibold">{pc(m.pct)}</td>
                        <td className="py-1.5 text-right">{pc(m.balanced_pct)}</td>
                        <ClassCells per={m.per_class} />
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel
            title={`Evaluasi Walk-Forward 5 Tahap · ${timeframe.toUpperCase()}`}
            subtitle={
              admin
                ? "Model dilatih ulang pada tiap tahap dengan ambang label yang dikalibrasi khusus dari data latih tahap tersebut. Baris tebal menandai Hybrid Attention-BiLSTM."
                : "Model dilatih ulang secara bertahap pada tiap periode dengan ambang label yang dikalibrasi dari data latih periode tersebut."
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="text-txtMuted">
                  <tr className="border-b border-edge">
                    <th className="py-1.5 text-left font-medium">Tahap</th>
                    <th className="py-1.5 text-right font-medium">Latih</th>
                    <th className="py-1.5 text-right font-medium">Uji</th>
                    <th className="py-1.5 text-right font-medium">Hybrid Attention-BiLSTM benar</th>
                    <th className="py-1.5 text-right font-medium">% benar</th>
                    <ClassHeads />
                  </tr>
                </thead>
                <tbody className="font-mono text-txtDim">
                  {d.walk_forward.folds.map((f: any) => {
                    const m = f.models.hybrid_ps;
                    return (
                      <tr key={f.fold} className="border-b border-edge/50">
                        <td className="py-1.5 font-sans">Tahap {f.fold}</td>
                        <td className="py-1.5 text-right">{id(f.n_train)}</td>
                        <td className="py-1.5 text-right">{id(f.n_test)}</td>
                        <td className="py-1.5 text-right">
                          {id(m.correct)}/{id(m.total)}
                        </td>
                        <td className="py-1.5 text-right font-semibold">{pc(m.pct)}</td>
                        <ClassCells per={m.per_class} />
                      </tr>
                    );
                  })}
                  <tr className="bg-surface/70 text-txt">
                    <td className="py-1.5 font-sans font-semibold">Gabungan</td>
                    <td />
                    <td className="py-1.5 text-right">{id(d.walk_forward.summary.hybrid_ps.total_test_pooled)}</td>
                    <td className="py-1.5 text-right">
                      {id(d.walk_forward.summary.hybrid_ps.total_correct_ensemble)}/{id(d.walk_forward.summary.hybrid_ps.total_test_pooled)}
                    </td>
                    <td className="py-1.5 text-right font-semibold">{pc(d.walk_forward.summary.hybrid_ps.pooled_pct_ensemble)}</td>
                    <td colSpan={3} className="py-1.5 text-right font-sans text-2xs text-txtMuted">
                      rata-rata antar-tahap {pc(d.walk_forward.summary.hybrid_ps.fold_avg_pct)} ± {pc(d.walk_forward.summary.hybrid_ps.fold_std_pct)} (ensemble 3 model)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-4 overflow-x-auto">
              <div className="mb-1 text-[12px] font-medium text-txt">
                {admin ? "Gabungan 5 tahap, seluruh model (ensemble)" : "Gabungan 5 tahap (ensemble 3 model)"}
              </div>
              <table className="w-full text-[12px]">
                <thead className="text-txtMuted">
                  <tr className="border-b border-edge">
                    <th className="py-1.5 text-left font-medium">Model</th>
                    <th className="py-1.5 text-right font-medium">Benar</th>
                    <th className="py-1.5 text-right font-medium">% benar</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-txtDim">
                  {models.map((k) => {
                    const s = d.walk_forward.summary[k];
                    return (
                      <tr key={k} className={`border-b border-edge/50 ${k === APP_MODEL ? "text-txt" : ""}`}>
                        <td className="py-1.5 font-sans">{modelName(s.label)}</td>
                        <td className="py-1.5 text-right">
                          {id(s.total_correct_ensemble)}/{id(s.total_test_pooled)}
                        </td>
                        <td className="py-1.5 text-right font-semibold">{pc(s.pooled_pct_ensemble)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
