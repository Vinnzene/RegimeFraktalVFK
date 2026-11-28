"use client";

/** Catatan konteks dan penjelasan istilah di antarmuka. */
export default function Disclaimer({
  variant,
  className = "",
}: {
  variant: "backtest" | "fractal" | "mock" | "archive" | "classic";
  className?: string;
}) {
  const content = {
    backtest: {
      tone: "border-warn/40 bg-warn/10 text-warn",
      title: "Catatan evaluasi strategi",
      body: "Bagian ini menguji kesesuaian strategi terhadap kondisi pasar pada data historis sebagai bahan evaluasi, tanpa menjamin keuntungan maupun memberikan saran transaksi.",
    },
    fractal: {
      tone: "border-edge bg-surface/50 text-txtMuted",
      title: "Catatan istilah",
      body: "Istilah regime fraktal digunakan secara operasional untuk menggambarkan kecenderungan gerak harga (berlanjut, acak, atau cenderung berbalik) berdasarkan estimasi Hurst dan DFA.",
    },
    mock: {
      tone: "border-uncertainLowconf/40 bg-uncertainLowconf/10 text-uncertainLowconf",
      title: "Mode data simulasi",
      body: "Angka pada halaman ini memakai data simulasi lokal karena koneksi data historis belum aktif.",
    },
    archive: {
      tone: "border-uncertainRule/60 bg-uncertainRule/15 text-txtDim",
      title: "Arsip eksperimen awal",
      body: "Halaman ini menampilkan pengujian tahap awal menggunakan fitur arus order. Identifikasi kondisi pasar utama tersedia pada halaman Ringkasan.",
    },
    classic: {
      tone: "border-edge bg-surface/50 text-txtDim",
      title: "Label konsensus Hurst-DFA",
      body: "Label pada halaman ini dihitung langsung dari konsensus Hurst R/S, DFA-1, dan skor efisiensi arah menggunakan ambang kuantil data latih. Jendela yang kedua pengukurnya bertolak belakang ditandai sebagai Belum Jelas.",
    },
  }[variant];

  return (
    <div
      className={`rounded border px-3 py-2 text-[11px] leading-relaxed ${content.tone} ${className}`}
    >
      <span className="font-semibold">{content.title}. </span>
      {content.body}
    </div>
  );
}
