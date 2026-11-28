"use client";

/** Kerangka penelitian dalam format masalah-solusi. */

interface Row {
  stage: string;
  content: string;
  kind: "problem" | "solution" | "output" | "analysis";
  evidence?: string;
}

const ROWS: Row[] = [
  {
    stage: "Masalah umum",
    kind: "problem",
    content:
      "Sifat gerakan harga Bitcoin (berlanjut, acak, atau cenderung berbalik) terus berubah dari waktu ke waktu sehingga strategi yang tidak sesuai kondisi pasar berisiko merugi.",
  },
  {
    stage: "Pendekatan dasar",
    kind: "solution",
    content: "Identifikasi kondisi pasar berbasis eksponen Hurst dan DFA pada jendela bergulir untuk skala waktu 1H dan 4H.",
    evidence: "Jendela 500 bar · geser 4 bar (1H) dan 2 bar (4H)",
  },
  {
    stage: "Tantangan pengukuran",
    kind: "problem",
    content:
      "Pengukur Hurst R/S dan DFA klasik sering memberikan kesimpulan berbeda pada data harga yang berfluktuasi tajam.",
    evidence: "Keduanya hanya sepakat pada 52,6% jendela pengamatan BTC/USDT 1H",
  },
  {
    stage: "Solusi pemodelan",
    kind: "solution",
    content:
      "Model Hybrid Attention-BiLSTM memadukan sekuens persistensi 32 langkah dan 56 fitur statistik (termasuk energi SWT) untuk mengidentifikasi kondisi pasar saat ini.",
    evidence: "Ketepatan uji 1H 81,00% (1.624/2.005) · 4H 74,64% (568/761) · Walk-forward 1H 64,82%",
  },
  {
    stage: "Evaluasi komponen",
    kind: "analysis",
    content:
      "Representasi sekuens persistensi terbukti menjadi penyumbang utama ketepatan identifikasi dibandingkan koefisien wavelet mentah.",
    evidence: "Rata-rata ketepatan tiga kelas 63,76% (1H) dan 59,40% (4H)",
  },
  {
    stage: "Keluaran sistem",
    kind: "output",
    content:
      "Informasi kondisi Tren Berlanjut, Acak, dan Cenderung Berbalik beserta tingkat keyakinan model pada dashboard web dan notifikasi Telegram.",
    evidence: "Ambang penanda ragu pada keyakinan di bawah 75%",
  },
  {
    stage: "Manfaat praktis",
    kind: "analysis",
    content:
      "Membantu menyaring kapan pasar sedang tidak memiliki pola terarah sehingga pengguna dapat menahan diri dari transaksi berbiaya tinggi.",
    evidence: "Efektif sebagai penyaring risiko saat kondisi pasar terbaca acak",
  },
];

const TONE: Record<Row["kind"], { border: string; label: string }> = {
  problem: { border: "border-l-bearish", label: "text-bearish" },
  solution: { border: "border-l-bullish", label: "text-bullish" },
  output: { border: "border-l-persistent", label: "text-persistent" },
  analysis: { border: "border-l-warn", label: "text-warn" },
};

export default function ResearchFramework() {
  return (
    <div className="space-y-1.5">
      {ROWS.map((row) => {
        const tone = TONE[row.kind];
        return (
          <div
            key={row.stage}
            className={`rounded border border-edge border-l-2 bg-surface/40 px-3 py-2 ${tone.border}`}
          >
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className={`shrink-0 text-2xs font-semibold uppercase tracking-wider ${tone.label}`}>
                {row.stage}
              </span>
              <span className="flex-1 text-[11px] leading-relaxed text-txtDim">
                {row.content}
              </span>
            </div>
            {row.evidence && (
              <div className="mt-1 font-mono text-2xs text-txtMuted">{row.evidence}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
