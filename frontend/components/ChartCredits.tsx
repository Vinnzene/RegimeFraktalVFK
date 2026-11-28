/** Atribusi pustaka chart di luar area grafik sesuai ketentuan lisensi. */
export default function ChartCredits({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[11px] leading-relaxed text-txtMuted ${className}`}>
      Grafik menggunakan{" "}
      <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" className="hover:text-txtDim hover:underline">
        TradingView Lightweight Charts™
      </a>{" "}
      (© TradingView, Inc., lisensi Apache 2.0).
    </p>
  );
}
