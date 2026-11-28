"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import ParameterBar from "@/components/ParameterBar";
import { useAppConfig } from "@/components/ConfigContext";
import { ApiState, useApi } from "@/components/useApi";
import { api } from "@/lib/api-client";

export default function MultifractalPage() {
  const { timeframe } = useAppConfig();
  const [limit, setLimit] = useState<number>(600);

  const mf = useApi(() => api.multifractal(timeframe, limit), [timeframe, limit]);

  const series = mf.data?.series ?? [];
  const summary = mf.data?.summary ?? {};
  const crossCheck = mf.data?.cross_check;
  const params = mf.data?.parameters ?? {};

  const chartData = useMemo(() => {
    return series.map((pt: any) => ({
      time: pt.time ? new Date(pt.time * 1000).toLocaleDateString("id-ID", { month: "short", day: "numeric" }) : "",
      fullTime: pt.time ? new Date(pt.time * 1000).toLocaleString("id-ID") : "",
      hq_1: pt.hq_1 != null ? Number(pt.hq_1.toFixed(3)) : null,
      hq_2: pt.hq_2 != null ? Number(pt.hq_2.toFixed(3)) : null,
      hq_4: pt.hq_4 != null ? Number(pt.hq_4.toFixed(3)) : null,
      hq_width: pt.hq_width != null ? Number(pt.hq_width.toFixed(3)) : null,
      hurst_rs: pt.hurst_rs != null ? Number(pt.hurst_rs.toFixed(3)) : null,
    }));
  }, [series]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Analisis Multifraktal"
        description="Pengukuran keragaman gerak harga pada berbagai ukuran fluktuasi, memisahkan dinamika perubahan harian yang kecil dari lonjakan harga besar yang jarang terjadi."
      />

      <ParameterBar />

      <ApiState loading={mf.loading} error={mf.error} />

      {!mf.loading && !mf.error && (
        <>
          {/* Ringkasan Metrik Kunci */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded border border-edge bg-panel p-3">
              <div className="text-2xs font-medium uppercase tracking-wider text-txtDim">
                Rata-rata Lebar Spektrum
              </div>
              <div className="mt-1 text-xl font-bold font-mono text-txt">
                {summary.mean_width?.toFixed(3) ?? "–"}
              </div>
              <div className="mt-0.5 text-2xs text-txtMuted">Selisih fluktuasi kecil &amp; besar</div>
            </div>

            <div className="rounded border border-edge bg-panel p-3">
              <div className="text-2xs font-medium uppercase tracking-wider text-txtDim">
                Median Lebar Spektrum
              </div>
              <div className="mt-1 text-xl font-bold font-mono text-accent">
                {summary.median_width?.toFixed(3) ?? "–"}
              </div>
              <div className="mt-0.5 text-2xs text-txtMuted">Nilai tengah sebaran</div>
            </div>

            <div className="rounded border border-edge bg-panel p-3">
              <div className="text-2xs font-medium uppercase tracking-wider text-txtDim">
                Lebar Spektrum Tertinggi
              </div>
              <div className="mt-1 text-xl font-bold font-mono text-txt">
                {summary.max_width?.toFixed(3) ?? "–"}
              </div>
              <div className="mt-0.5 text-2xs text-txtMuted">Puncak keragaman fluktuasi</div>
            </div>

            <div className="rounded border border-edge bg-panel p-3">
              <div className="text-2xs font-medium uppercase tracking-wider text-txtDim">
                Jumlah Jendela Pengamatan
              </div>
              <div className="mt-1 text-xl font-bold font-mono text-txt">
                {summary.n_finite?.toLocaleString("id-ID") ?? "–"}
              </div>
              <div className="mt-0.5 text-2xs text-txtMuted">Jendela {params.window ?? 500} bar</div>
            </div>
          </div>

          {/* Grafik Utama */}
          <Panel
            title="Dinamika Spektrum Multifraktal dari Waktu ke Waktu"
            subtitle="Membandingkan perilaku fluktuasi kecil, fluktuasi menengah, dan lonjakan besar beserta lebar spektrumnya."
            badges={[
              `Jendela ${params.window ?? 500} bar`,
              `${chartData.length.toLocaleString("id-ID")} titik`,
            ]}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4 text-txtDim">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Fluktuasi kecil
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Fluktuasi menengah
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Lonjakan besar
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-pink-500" /> Lebar spektrum
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-2xs text-txtMuted">Kepadatan titik:</span>
                <select
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="rounded border border-edge bg-panelAlt px-2 py-0.5 text-xs text-txt font-mono"
                >
                  <option value={300}>300 titik</option>
                  <option value={600}>600 titik</option>
                  <option value={1200}>1.200 titik</option>
                </select>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey="time"
                    stroke="#888"
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    stroke="#888"
                    domain={[0.2, 0.8]}
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#161b22",
                      borderColor: "#30363d",
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullTime ?? ""}
                  />
                  <Line
                    type="monotone"
                    dataKey="hq_1"
                    name="Fluktuasi kecil"
                    stroke="#3b82f6"
                    strokeWidth={1.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="hq_2"
                    name="Fluktuasi menengah"
                    stroke="#10b981"
                    strokeWidth={1.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="hq_4"
                    name="Lonjakan besar"
                    stroke="#f59e0b"
                    strokeWidth={1.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="hq_width"
                    name="Lebar spektrum"
                    stroke="#ec4899"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-3 rounded border border-accent/20 bg-accent/5 p-3 text-xs leading-relaxed text-txtDim">
              <span className="font-semibold text-accent">Interpretasi lebar spektrum: </span>
              Lebar spektrum mendekati nol menandakan sifat pergerakan yang seragam di seluruh ukuran fluktuasi, sedangkan
              rata-rata di atas 0,12 menunjukkan adanya perbedaan perilaku antara gerak harga kecil sehari-hari dan lonjakan
              harga tajam pada BTC/USDT.
            </div>
          </Panel>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Panel
              title="Pemeriksaan Silang terhadap Hurst R/S"
              subtitle="Tingkat keselarasan pengukuran multifraktal menengah dengan pengukur Hurst klasik."
            >
              {crossCheck ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="rounded border border-edge bg-panelAlt p-3">
                      <div className="text-2xs text-txtMuted">Korelasi Pearson</div>
                      <div className="mt-1 font-mono text-lg font-bold text-bullish">
                        {crossCheck.korelasi_hq2_vs_rs > 0 ? "+" : ""}
                        {crossCheck.korelasi_hq2_vs_rs.toFixed(4)}
                      </div>
                      <div className="text-2xs text-txtMuted">{crossCheck.n.toLocaleString("id-ID")} jendela</div>
                    </div>
                    <div className="rounded border border-edge bg-panelAlt p-3">
                      <div className="text-2xs text-txtMuted">Selisih Rata-rata</div>
                      <div className="mt-1 font-mono text-lg font-bold text-txt">
                        {crossCheck.selisih_rata_rata > 0 ? "+" : ""}
                        {crossCheck.selisih_rata_rata.toFixed(4)}
                      </div>
                      <div className="text-2xs text-txtMuted">Terhadap Hurst R/S</div>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-txtDim">
                    Kedua pengukuran bergerak searah dari waktu ke waktu dengan selisih rata-rata yang konsisten akibat
                    perbedaan kepekaan terhadap lonjakan ekstrem pada jendela terbatas.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-txtMuted">Data pemeriksaan silang belum cukup untuk dihitung.</p>
              )}
            </Panel>

            <Panel
              title="Cara Membaca Analisis Multifraktal"
              subtitle="Mengapa satu nilai Hurst tunggal terkadang belum menggambarkan seluruh dinamika pasar."
            >
              <div className="space-y-2.5 text-xs leading-relaxed text-txtDim">
                <p>
                  Pengukur Hurst biasa merangkum kecenderungan gerak harga menjadi satu angka rata-rata. Pada pasar kripto,
                  pergerakan tenang sehari-hari dan lonjakan tajam saat terjadi gejolak sering kali memiliki sifat kelanjutan
                  yang berbeda.
                </p>
                <p>
                  Grafik di atas memisahkan pembacaan tersebut ke dalam tiga tingkat kepekaan: garis biru mengamati fluktuasi
                  kecil yang rutin terjadi, garis hijau mengamati variasi menengah, dan garis kuning berfokus pada lompatan
                  harga besar.
                </p>
                <p className="text-2xs text-txtMuted">
                  Selisih di antara ketiganya dirangkum sebagai lebar spektrum pada jendela bergulir 500 bar dan ikut menjadi
                  bagian dari 56 fitur statistik yang dibaca model identifikasi utama.
                </p>
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
