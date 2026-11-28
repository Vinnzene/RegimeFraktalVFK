/** Palet dan label kondisi pasar untuk seluruh halaman. */

export type Regime =
  | "persistent"
  | "random_like"
  | "anti_persistent"
  | "uncertain_rule"
  | "uncertain_lowconf";

export const REGIME_ORDER: Regime[] = [
  "persistent",
  "random_like",
  "anti_persistent",
  "uncertain_rule",
  "uncertain_lowconf",
];

export const REGIME_META: Record<
  Regime,
  { label: string; color: string; pattern: "solid" | "diagonal" | "dots"; note: string }
> = {
  persistent: {
    label: "Persistent",
    color: "#3b82f6",
    pattern: "solid",
    note: "Hurst dan DFA di atas batas atas, gerak harga cenderung berlanjut",
  },
  random_like: {
    label: "Random-like",
    color: "#808896",
    pattern: "solid",
    note: "Hurst dan DFA di dalam rentang tengah, menyerupai gerak acak",
  },
  anti_persistent: {
    label: "Anti-persistent",
    color: "#d4a20a",
    pattern: "solid",
    note: "Hurst dan DFA di bawah batas bawah, gerak harga cenderung berbalik arah",
  },
  uncertain_rule: {
    label: "Uncertain (rule)",
    color: "#64748b",
    pattern: "diagonal",
    note: "Pengukur Hurst dan DFA belum sepakat",
  },
  uncertain_lowconf: {
    label: "Uncertain (low-conf)",
    color: "#a371f7",
    pattern: "dots",
    note: "Keyakinan model di bawah batas 75%",
  },
};

/** Bahasa awam untuk tiap regime. */
export const REGIME_PLAIN: Record<
  Regime,
  { name: string; icon: string; summary: string; meaning: string; analogy: string }
> = {
  persistent: {
    name: "Tren Berlanjut",
    icon: "➜",
    summary: "Gerakan harga cenderung meneruskan arah sebelumnya.",
    meaning:
      "Saat harga naik, kecenderungannya terus naik; saat turun, cenderung terus turun. Pasar sedang memiliki momentum searah.",
    analogy: "Seperti bola yang menggelinding di turunan, sekali bergerak cenderung terus melaju.",
  },
  random_like: {
    name: "Acak / Tanpa Pola",
    icon: "≈",
    summary: "Gerakan harga sulit ditebak, mirip lempar koin.",
    meaning:
      "Arah sebelumnya tidak banyak memberi petunjuk tentang langkah berikutnya. Pasar sedang bergerak tanpa pola yang jelas.",
    analogy: "Seperti lempar koin, hasil sebelumnya tidak memengaruhi hasil berikutnya.",
  },
  anti_persistent: {
    name: "Cenderung Berbalik",
    icon: "⇄",
    summary: "Gerakan harga cenderung berbalik arah secara bergantian.",
    meaning:
      "Setelah naik, harga cenderung turun kembali, begitu pula sebaliknya. Pasar bergerak bolak-balik dalam kisaran tertentu.",
    analogy: "Seperti pegas yang ditarik ke satu arah lalu memantul kembali.",
  },
  uncertain_rule: {
    name: "Belum Jelas",
    icon: "?",
    summary: "Dua alat ukur memberi jawaban berbeda.",
    meaning:
      "Pengukur Hurst dan DFA menunjukkan arah berbeda sehingga sistem belum menetapkan satu kondisi.",
    analogy: "Seperti dua alat ukur yang menunjukkan angka berbeda, lebih aman menunggu.",
  },
  uncertain_lowconf: {
    name: "Model Ragu",
    icon: "?",
    summary: "Model belum cukup yakin memilih satu kondisi.",
    meaning:
      "Keyakinan model berada di bawah batas minimum 75% sehingga hasilnya ditandai ragu.",
    analogy: "Seperti prakiraan cuaca yang peluang cerah dan hujannya masih berimbang.",
  },
};

export function regimeLabel(regime: string): string {
  return REGIME_META[regime as Regime]?.label ?? regime;
}

export const SEGMENT_META: Record<string, { label: string; color: string }> = {
  train: { label: "Data latih", color: "rgba(74,158,255,0.12)" },
  purge: { label: "Jeda uji (500 bar)", color: "rgba(246,70,93,0.20)" },
  validation: { label: "Validasi", color: "rgba(240,185,11,0.14)" },
  test: { label: "Data uji", color: "rgba(46,189,133,0.12)" },
};
