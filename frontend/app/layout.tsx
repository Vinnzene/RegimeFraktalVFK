import type { Metadata } from "next";
import "./globals.css";
import "katex/dist/katex.min.css";
import AppChrome from "@/components/AppChrome";
import { THEME_INIT_SCRIPT } from "@/lib/theme-script";

export const metadata: Metadata = {
  title: "RFraktal · Identifikasi Kondisi Pasar BTC/USDT",
  description:
    "Aplikasi identifikasi kondisi pasar BTC/USDT multi-skala waktu dan panduan kesesuaian strategi berbasis karakter pergerakan harga.",
};

/** Tata letak dua baris header, tanpa sidebar. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <AppChrome>{children}</AppChrome>
      </body>
    </html>
  );
}
