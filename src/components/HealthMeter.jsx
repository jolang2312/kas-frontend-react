import React from "react";
import { PieChart, TrendingUp } from "lucide-react";
import { formatRupiah } from "../utils/formatters";

export default function HealthMeter({
  kasHealthRatio,
  totalIn,
  totalOut,
}) {
  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/80 border border-zinc-800 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-400">
            <PieChart className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold text-white text-xs sm:text-sm tracking-wide block">
              Kesehatan & Efisiensi Kas
            </span>
            <span className="text-[11px] text-zinc-400">
              Perbandingan kas masuk vs pengeluaran terpakai
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-400 self-start sm:self-auto">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>{kasHealthRatio}% Saldo Tersisa</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 rounded-full bg-zinc-800 overflow-hidden flex shadow-inner">
        <div
          className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full transition-all duration-500 rounded-l-full"
          style={{ width: `${kasHealthRatio}%` }}
          title={`Tersimpan: ${kasHealthRatio}%`}
        />
        <div
          className="bg-rose-500 h-full transition-all duration-500 rounded-r-full"
          style={{ width: `${100 - kasHealthRatio}%` }}
          title={`Terpakai: ${100 - kasHealthRatio}%`}
        />
      </div>

      <div className="flex items-center justify-between text-[11px] text-zinc-400 mt-2.5 font-mono">
        <span className="text-emerald-400">
          Masuk: Rp {formatRupiah(totalIn)}
        </span>
        <span className="text-rose-400">
          Keluar: Rp {formatRupiah(totalOut)}
        </span>
      </div>
    </div>
  );
}
