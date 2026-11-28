"use client";

import Disclaimer from "@/components/Disclaimer";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import ParameterBar from "@/components/ParameterBar";
import RegimeLegend from "@/components/RegimeLegend";
import ResearchFramework from "@/components/ResearchFramework";
import WalkForwardDiagram from "@/components/WalkForwardDiagram";

const CONCEPT_SECTIONS = [
  {
    id: "hurst",
    title: "Eksponen Hurst (R/S)",
    summary: "Mengukur kecenderungan kelanjutan gerak harga pada jendela 500 bar.",
    body: "Nilai di atas rentang tengah menandakan pergerakan harga cenderung meneruskan arah sebelumnya, sedangkan nilai di bawah rentang tengah menandakan harga cenderung memantul berbalik arah. Perhitungan diterapkan pada perubahan harga logaritmik agar deret bersifat stasioner.",
  },
  {
    id: "dfa",
    title: "Detrended Fluctuation Analysis (DFA-1)",
    summary: "Mengukur kemiringan fluktuasi setelah tren linier lokal dibersihkan.",
    body: "DFA membagi jendela pengamatan menjadi segmen-segmen kecil dan menghitung besarnya simpangan setelah garis tren lokal dihapus. Pendekatan ini lebih stabil terhadap pergeseran tren jangka pendek dibandingkan metode R/S tunggal.",
  },
  {
    id: "consensus",
    title: "Konsensus Label Kondisi Pasar",
    summary: "Menggabungkan pembacaan Hurst R/S, DFA-1, dan skor efisiensi arah.",
    body: "Batas bawah dan batas atas ditentukan dari kuantil sepertiga dan dua pertiga pada data latih. Ketika salah satu pengukur berada di zona tren atau berbalik sementara pengukur lainnya di area tengah, skor efisiensi arah digunakan sebagai penentu. Jika keduanya saling bertolak belakang, jendela ditandai Belum Jelas.",
  },
  {
    id: "swt",
    title: "Stationary Wavelet Transform (SWT)",
    summary: "Memecah perubahan harga menjadi komponen tren dasar dan fluktuasi 4 level.",
    body: "Berbeda dari transformasi wavelet biasa, SWT mempertahankan panjang deret yang sama pada setiap level frekuensi. Dekomposisi dijalankan khusus pada data yang sudah tertutup di dalam jendela 500 bar sehingga terhindar dari kebocoran informasi masa depan.",
  },
  {
    id: "model",
    title: "Hybrid Attention-BiLSTM",
    summary: "Memadukan pembacaan urutan waktu dua arah dengan ringkasan fitur statistik.",
    body: "Cabang pertama membaca sekuens persistensi 32 langkah menggunakan jaringan BiLSTM dan lapisan bobot perhatian, sedangkan cabang kedua mengolah 56 fitur statistik dan energi wavelet. Keluaran akhir merupakan rata-rata probabilitas dari ensemble 3 model.",
  },
  {
    id: "validation",
    title: "Pemisahan Data dan Pencegahan Kebocoran",
    summary: "Pembagian urutan waktu ketat dengan jeda pemisah 500 bar.",
    body: "Data dibagi berurutan menjadi data latih (70%), validasi (15%), dan uji (15%) tanpa pengacakan urutan waktu. Di setiap perbatasan disisipkan jeda uji 500 bar agar tidak ada bar yang tumpang tindih antara proses pelatihan dan pengujian.",
  },
];

export default function MethodologyPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="Metodologi"
        description="Penjelasan ringkas mengenai cara kerja pengukuran statistik, pembentukan label acuan, arsitektur model, dan skema evaluasi yang digunakan pada aplikasi."
      />

      <ParameterBar showTimeframe={false} />
      <Disclaimer variant="fractal" />

      <Panel
        title="Kerangka Penelitian"
        subtitle="Hubungan antara permasalahan pasar, pendekatan statistik, dan solusi pemodelan."
      >
        <ResearchFramework />
      </Panel>

      <div className="grid gap-3 lg:grid-cols-2">
        {CONCEPT_SECTIONS.map((s) => (
          <Panel key={s.id} title={s.title} subtitle={s.summary}>
            <p className="text-[11.5px] leading-relaxed text-txtDim">{s.body}</p>
          </Panel>
        ))}
      </div>

      <Panel
        title="Kategori Kondisi Pasar"
        subtitle="Tiga kondisi utama beserta dua penanda ketidakpastian dari sumber yang berbeda."
      >
        <RegimeLegend />
        <p className="mt-3 text-[11.5px] leading-relaxed text-txtDim">
          Kategori Belum Jelas muncul pada perhitungan klasik ketika Hurst R/S dan DFA memberikan kesimpulan yang saling
          berlawanan. Sementara itu, kategori Model Ragu muncul pada identifikasi AI ketika probabilitas tertinggi berada
          di bawah ambang keyakinan 75%. Pada data validasi, jendela yang melampaui ambang 75% mencapai ketepatan 85,7%
          (1H) dan 94,8% (4H).
        </p>
      </Panel>

      <Panel
        title="Evaluasi Berjalan (Walk-Forward)"
        subtitle="Periode latih diperluas bertahap dengan jeda pemisah sebelum periode uji."
      >
        <WalkForwardDiagram />
        <p className="mt-3 text-[11.5px] leading-relaxed text-txtDim">
          Selain pengujian pada satu partisi uji akhir, evaluasi walk-forward menguji apakah ketepatan identifikasi model
          tetap terjaga ketika periode pelatihan dan pengujian digeser maju melintasi berbagai fase pasar.
        </p>
      </Panel>

      <Panel
        title="Alur Pemrosesan"
        subtitle="Urutan langkah sistem mulai dari data candle mentah hingga tampilan kondisi pasar."
      >
        <ol className="space-y-2 text-[11.5px] leading-relaxed text-txtDim">
          {[
            "Harga penutupan dari bar yang sudah selesai ditutup diubah menjadi perubahan logaritmik agar sifat deretnya stasioner.",
            "Jendela bergulir sepanjang 500 bar dibentuk setiap 4 bar (pada 1H) atau setiap 2 bar (pada 4H) menggunakan data hingga titik pengamatan saat itu.",
            "Dari setiap jendela diekstraksi sekuens persistensi 32 langkah serta 56 fitur statistik dan rasio energi wavelet, lalu dinormalisasi menggunakan parameter data latih.",
            "Ensemble 3 model Hybrid Attention-BiLSTM menghasilkan probabilitas untuk kelas Tren Berlanjut, Acak / Tanpa Pola, dan Cenderung Berbalik.",
            "Apabila probabilitas tertinggi berada di bawah 75%, hasil identifikasi diberi penanda Model Ragu.",
            "Nilai Hurst R/S dan DFA α dihitung secara paralel sebagai pembanding langsung pada halaman Ringkasan dan Hurst-DFA Klasik.",
            "Notifikasi pergantian kondisi dikirimkan ke Telegram setelah kondisi baru bertahan selama 3 jendela berturut-turut.",
          ].map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-edge font-mono text-2xs text-txtMuted">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}
