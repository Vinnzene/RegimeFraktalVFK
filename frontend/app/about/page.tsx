"use client";

import DataStatusBar from "@/components/DataStatusBar";
import Disclaimer from "@/components/Disclaimer";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import ParameterBar from "@/components/ParameterBar";
import { ApiState, useApi } from "@/components/useApi";
import { api } from "@/lib/api-client";

export default function AboutPage() {
  const status = useApi(() => api.dataStatus(), []);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tentang Aplikasi"
        description="Aplikasi identifikasi kondisi pasar BTC/USDT multi-skala waktu menggunakan Stationary Wavelet Transform dan Hybrid Attention-BiLSTM berbasis konsensus Hurst-DFA."
      />

      <ParameterBar showTimeframe={false} />
      <DataStatusBar />

      <Panel
        title="Sumber Data"
        subtitle="Asal data historis yang digunakan pada seluruh analisis di dashboard ini."
      >
        <ApiState loading={status.loading} error={status.error} />
        {!status.loading && !status.error && status.data && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead className="text-txtMuted">
                  <tr className="border-b border-edge">
                    <th className="py-1 text-left">Skala waktu</th>
                    <th className="py-1 text-right">Jumlah bar</th>
                    <th className="py-1 text-right">Bar pertama</th>
                    <th className="py-1 text-right">Bar terakhir</th>
                    <th className="py-1 text-right">Sumber</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-txtDim">
                  {status.data.timeframes.map((t: any) => (
                    <tr key={t.timeframe} className="border-b border-edge/50">
                      <td className="py-1 font-sans text-txtDim">
                        {t.timeframe.toUpperCase()}
                      </td>
                      <td className="py-1 text-right">{t.rows?.toLocaleString("id-ID") ?? "–"}</td>
                      <td className="py-1 text-right">
                        {t.first_time
                          ? new Date(t.first_time * 1000).toISOString().slice(0, 10)
                          : "–"}
                      </td>
                      <td className="py-1 text-right">
                        {t.last_time
                          ? new Date(t.last_time * 1000).toISOString().slice(0, 16).replace("T", " ")
                          : "–"}
                      </td>
                      <td className="py-1 text-right text-txtMuted">{t.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-txtDim">
              Data diambil dari layanan data pasar resmi Binance sepanjang {status.data.years} tahun terakhir. Bar yang
              belum selesai ditutup diabaikan sebelum perhitungan agar nilai Hurst dan identifikasi kondisi pada jendela
              terakhir tetap stabil setiap kali data diperbarui.
            </p>
          </>
        )}
      </Panel>

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Latar Belakang">
          <p className="text-[11px] leading-relaxed text-txtDim">
            Aplikasi ini dirancang untuk mengidentifikasi karakter pergerakan harga BTC/USDT: apakah dalam suatu periode
            gerakannya cenderung berlanjut (persistent), bergerak acak (random-like), atau cenderung berbalik arah
            (anti-persistent). Karena pengukur Hurst R/S dan DFA tunggal sering kali belum sepakat pada deret harga kripto,
            label acuan dibentuk melalui konsensus Hurst R/S, DFA-1, dan efisiensi arah, lalu dipelajari oleh model Hybrid
            Attention-BiLSTM menggunakan sekuens persistensi serta fitur statistik multiskala.
          </p>
        </Panel>

        <Panel title="Tujuan Sistem">
          <ul className="space-y-1.5 text-[11px] leading-relaxed text-txtDim">
            {[
              "Menyajikan identifikasi kondisi pasar BTC/USDT secara otomatis pada skala 1H dan 4H.",
              "Membandingkan pembacaan model AI terhadap pengukur Hurst R/S dan DFA klasik beserta pita acaknya.",
              "Menampilkan dekomposisi wavelet multiskala dan distribusi perhatian model secara transparan.",
              "Menyediakan evaluasi ketepatan identifikasi pada data uji terpisah dan walk-forward.",
              "Memberikan panduan kesesuaian strategi dan notifikasi pergantian kondisi melalui Telegram.",
            ].map((t, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-persistent">•</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Ruang Lingkup dan Batasan">
          <ul className="space-y-1.5 text-[11px] leading-relaxed text-txtDim">
            {[
              "Berfokus pada identifikasi kondisi pasar yang sedang berlangsung sebagai konteks analisis.",
              "Menggunakan data harga dan volume historis (OHLCV) tanpa variabel berita atau sentimen.",
              "Berfungsi sebagai alat bantu informasi tanpa eksekusi transaksi otomatis ke bursa.",
              "Validasi utama dilakukan pada pasangan BTC/USDT skala 1H dan 4H.",
              "Konfirmasi pergantian kondisi membutuhkan beberapa bar karena jendela pengamatan mencakup 500 bar.",
              "Seluruh informasi bersifat edukatif dan tidak menjamin hasil transaksi di masa mendatang.",
            ].map((t, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-antiPersistent">•</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Ringkasan Hasil Evaluasi">
          <ul className="space-y-1.5 text-[11px] leading-relaxed text-txtDim">
            {[
              "Pengukur Hurst R/S dan DFA tunggal hanya sepakat pada 52,6% jendela pengamatan BTC/USDT 1H.",
              "Model Hybrid Attention-BiLSTM mencapai ketepatan identifikasi 81,00% pada data uji 1H dan 74,64% pada 4H.",
              "Pada evaluasi berjalan 5 tahap (walk-forward), ketepatan gabungan tercatat 64,82% (1H) dan 57,23% (4H).",
              "Jendela dengan keyakinan di atas ambang 75% memiliki ketepatan yang jauh lebih konsisten dibandingkan jendela berkeyakinan rendah.",
              "Informasi kondisi acak bermanfaat sebagai penyaring untuk menghindari penggunaan strategi aktif saat pasar tanpa pola.",
            ].map((t, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-txtMuted">◦</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Disclaimer variant="fractal" />
      <Disclaimer variant="backtest" />
    </div>
  );
}
