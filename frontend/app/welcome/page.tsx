import type { Metadata } from "next";
import Link from "next/link";
import BrandMark from "@/components/login/BrandMark";
import ThemeToggle from "@/components/ThemeToggle";

/** Landing page publik (tanpa login). */

export const metadata: Metadata = {
  title: "RFraktal · Kenali sifat pasar sebelum memilih strategi",
  description:
    "Identifikasi kondisi pasar BTC/USDT berbasis Attention-BiLSTM: berlanjut, berbalik, atau acak, lengkap dengan tingkat keyakinan dan hasil evaluasi.",
};

const STATS = [
  { value: "81,00%", label: "jendela uji BTC/USDT 1H teridentifikasi benar (1.624 dari 2.005)" },
  { value: "74,64%", label: "jendela uji BTC/USDT 4H teridentifikasi benar (568 dari 761)" },
  { value: "64,82%", label: "ketepatan gabungan walk-forward 5 tahap 1H" },
  { value: "3", label: "model digabungkan dalam satu ensemble" },
];

const FEATURES = [
  {
    title: "Kondisi pasar 1H & 4H",
    text: "Model menilai 500 bar terakhir secara berkala untuk menentukan apakah gerak harga cenderung berlanjut, berbalik, atau acak beserta tingkat keyakinannya.",
  },
  {
    title: "Transparan saat ragu",
    text: "Keyakinan di bawah 75% otomatis ditandai ragu agar pengguna mengetahui kapan sinyal statistik pasar sedang kurang tegas.",
  },
  {
    title: "Pembanding Hurst & DFA",
    text: "Nilai Hurst R/S dan DFA ditampilkan bersama pita acak sebagai pembanding langsung terhadap pembacaan model.",
  },
  {
    title: "Hasil evaluasi terbuka",
    text: "Rincian ketepatan identifikasi per kelas ditampilkan terbuka, baik pada data uji terpisah maupun evaluasi walk-forward 5 tahap.",
  },
  {
    title: "Dekomposisi Wavelet (SWT)",
    text: "Pemisahan komponen tren utama dan fluktuasi harga pada empat skala frekuensi menggunakan Stationary Wavelet Transform.",
  },
  {
    title: "Fokus model",
    text: "Visualisasi bobot perhatian pada 32 langkah sekuens untuk melihat bagian riwayat harga yang paling diperhatikan model.",
  },
];

const STEPS = [
  { n: "01", title: "Hanya bar yang sudah tutup", text: "Perhitungan memakai candle yang sudah selesai ditutup, diubah ke perubahan logaritmik, lalu dinilai per jendela 500 bar." },
  {
    n: "02",
    title: "Belajar dari konsensus statistik",
    text: "Hybrid Attention-BiLSTM dilatih pada 70% riwayat awal BTC/USDT untuk mengenali konsensus Hurst R/S, DFA-1, dan efisiensi arah, kemudian diuji pada periode yang terpisah.",
  },
  { n: "03", title: "Kondisi dan tingkat keyakinan", text: "Setiap 4 bar (1H) atau 2 bar (4H) sistem memperbarui kondisi pasar beserta probabilitas tiap kelas dan penanda ambang ragu 75%." },
];

// Hanya model aplikasi (tanpa perbandingan algoritma).
const BARS = [
  { label: "BTC/USDT 1H · 1.624 dari 2.005 jendela uji", value: 0.81, tone: "bg-accent" },
  { label: "BTC/USDT 4H · 568 dari 761 jendela uji", value: 0.7464, tone: "bg-accent/70" },
];

const LIMITS = [
  "Mengukur sifat gerak harga (berlanjut, acak, atau cenderung berbalik), sehingga kondisi tren berlanjut berlaku baik saat naik maupun turun.",
  "Kondisi acak memiliki porsi terkecil pada data historis (11,39% jendela pada BTC/USDT 1H) dan berada di perbatasan dua kelas lain, sehingga ketepatannya paling rendah.",
  "Model utama divalidasi secara khusus pada pasangan BTC/USDT skala 1H dan 4H menggunakan data spot Binance.",
  "Berfokus mengidentifikasi kondisi pasar yang sedang berlangsung sebagai konteks analisis risiko, tanpa memberikan sinyal beli atau jual.",
];

function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-edge/70 bg-panel/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-5">
        <Link href="/welcome" className="flex items-center gap-2">
          <BrandMark size={28} />
          <span className="font-brand text-[18px] font-extrabold leading-none tracking-[-0.02em] text-txt">
            R<span className="text-brand">Fraktal</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-[14px] text-txtDim md:flex" aria-label="Navigasi landing">
          <a href="#fitur" className="hover:text-txt">Fitur</a>
          <a href="#cara-kerja" className="hover:text-txt">Cara kerja</a>
          <a href="#bukti" className="hover:text-txt">Bukti</a>
          <a href="#batasan" className="hover:text-txt">Batasan</a>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <div className="rounded-full border border-edge p-0.5">
            <ThemeToggle />
          </div>
          <Link href="/login" className="hidden text-[14px] text-txtDim hover:text-txt sm:inline">
            Masuk
          </Link>
          <Link href="/login" className="rounded-full bg-txt px-4 py-2 text-[14px] font-semibold text-panel transition hover:opacity-90">
            Mulai
          </Link>
        </div>
      </div>
    </header>
  );
}

function Screenshot({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  return (
    <figure>
      <div className="overflow-hidden rounded-2xl border border-edge bg-panelAlt shadow-[0_30px_80px_-20px_rgba(16,24,40,0.35)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="block w-full" loading="lazy" />
      </div>
      {caption && <figcaption className="mt-3 text-center text-[13px] text-txtMuted">{caption}</figcaption>}
    </figure>
  );
}

export default function WelcomePage() {
  return (
    <div className="h-screen overflow-y-auto bg-panel text-txt">
      <Nav />

      <main>
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-60"
            style={{ background: "radial-gradient(60% 60% at 50% 0%, rgb(var(--c-surface)) 0%, transparent 100%)" }}
            aria-hidden
          />
          <div className="relative mx-auto max-w-[1100px] px-5 pb-10 pt-16 text-center sm:pt-24">
            <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-edge px-3 py-1 text-[12.5px] text-txtDim">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Identifikasi regime fraktal BTC/USDT
            </p>
            <h1 className="mx-auto mt-6 max-w-[900px] text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[72px] lg:text-[88px]">
              Kenali sifat pasar, sebelum memilih strategi.
            </h1>
            <p className="mx-auto mt-6 max-w-[720px] text-[17px] leading-relaxed text-txtDim sm:text-[19px]">
              Detektor berbasis SWT dan Attention-BiLSTM yang menyatakan apakah gerakan harga cenderung berlanjut, berbalik, atau
              sekadar acak, lengkap dengan tingkat keyakinan dan bukti ujinya.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full bg-txt px-6 py-3 text-[15px] font-semibold text-panel transition hover:opacity-90"
              >
                Buka dashboard <span aria-hidden>→</span>
              </Link>
              <a
                href="#cara-kerja"
                className="rounded-full border border-edge bg-panel px-6 py-3 text-[15px] font-medium text-txt transition hover:bg-surface"
              >
                Lihat cara kerja
              </a>
            </div>
            <p className="mt-5 text-[13px] text-txtMuted">Untuk riset dan edukasi. Bukan saran keuangan.</p>
          </div>

          <div className="relative mx-auto max-w-[1180px] px-5 pb-16">
            <Screenshot src="/landing/dashboard-dark.webp" alt="Tampilan ringkasan pasar: kondisi 1H dan 4H, pembanding Hurst/DFA, grafik dengan pita regime" />
          </div>
        </section>

        <section className="border-y border-edge bg-panelAlt">
          <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-px px-5 py-10 md:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.value} className="px-4 py-2 text-center">
                <div className="font-mono text-[34px] font-semibold tracking-tight text-txt sm:text-[40px]">{s.value}</div>
                <div className="mx-auto mt-1 max-w-[220px] text-[13px] leading-snug text-txtMuted">{s.label}</div>
              </div>
            ))}
          </div>
        </section>

        <section id="fitur" className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-20">
          <h2 className="max-w-[640px] text-[34px] font-semibold leading-tight tracking-[-0.02em] sm:text-[44px]">
            Satu layar untuk tahu kondisi pasar sekarang.
          </h2>
          <p className="mt-3 max-w-[640px] text-[16px] text-txtDim">
            Dirancang untuk membaca sifat pergerakan harga sehingga pemilihan strategi sesuai dengan kondisi pasar yang sedang berlangsung.
          </p>
          <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-edge bg-edge sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-panel p-6">
                <h3 className="text-[17px] font-semibold text-txt">{f.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-txtDim">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="cara-kerja" className="scroll-mt-20 border-t border-edge bg-panelAlt">
          <div className="mx-auto max-w-[1200px] px-5 py-20">
            <h2 className="text-[34px] font-semibold tracking-[-0.02em] sm:text-[44px]">Cara kerja</h2>
            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {STEPS.map((s) => (
                <div key={s.n}>
                  <div className="font-mono text-[13px] text-accent">{s.n}</div>
                  <h3 className="mt-2 text-[19px] font-semibold text-txt">{s.title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-txtDim">{s.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="bukti" className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-20">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <h2 className="text-[34px] font-semibold leading-tight tracking-[-0.02em] sm:text-[44px]">Diuji pada periode terpisah.</h2>
              <p className="mt-3 text-[16px] leading-relaxed text-txtDim">
                Model dilatih pada 70% awal riwayat BTC/USDT, lalu diuji pada 15% data akhir dengan jeda pemisah 500 bar. Ambang label
                dihitung khusus dari data latih, dengan tingkat ketepatan terendah pada kondisi acak (random-like).
              </p>
            </div>
            <div className="rounded-2xl border border-edge bg-panel p-6 shadow-panel">
              <div className="text-[13px] font-medium text-txtDim">Persentase identifikasi benar Hybrid Attention-BiLSTM pada data uji (jendela 500 bar)</div>
              <div className="mt-5 space-y-5">
                {BARS.map((b) => (
                  <div key={b.label}>
                    <div className="flex items-baseline justify-between gap-3 text-[14px]">
                      <span className="text-txt">{b.label}</span>
                      <span className="font-mono font-semibold text-txt">{(b.value * 100).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface">
                      <div className={`h-full rounded-full ${b.tone}`} style={{ width: `${b.value * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-[12.5px] text-txtMuted">
                Ensemble 3 model · Rata-rata tiga kelas: 63,76% (1H) dan 59,40% (4H) · Walk-forward 5 tahap: 64,82% (1H) dan 57,23% (4H).
              </p>
            </div>
          </div>
        </section>

        <section id="batasan" className="scroll-mt-20 border-t border-edge bg-panelAlt">
          <div className="mx-auto max-w-[1200px] px-5 py-20">
            <h2 className="text-[34px] font-semibold tracking-[-0.02em] sm:text-[44px]">Jujur soal batasannya.</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {LIMITS.map((l) => (
                <li key={l} className="rounded-xl border border-edge bg-panel p-5 text-[14.5px] leading-relaxed text-txtDim">
                  {l}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-[1100px] px-5 py-24 text-center">
          <h2 className="text-[36px] font-semibold tracking-[-0.025em] sm:text-[56px]">Lihat kondisi pasar hari ini.</h2>
          <div className="mt-8 flex justify-center">
            <Link href="/login" className="inline-flex items-center gap-2 rounded-full bg-txt px-7 py-3.5 text-[15px] font-semibold text-panel transition hover:opacity-90">
              Buka dashboard <span aria-hidden>→</span>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-edge">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-5 py-8 text-[12.5px] text-txtMuted">
          <span>© 2026 Vinnzene Fernando Karim · Skripsi S1 Informatika, Universitas Bunda Mulia</span>
          <span>Konten untuk riset dan edukasi, bukan saran keuangan. Hasil masa lalu tidak menjamin hasil di masa depan.</span>
        </div>
      </footer>
    </div>
  );
}
