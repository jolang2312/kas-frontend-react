import React, { memo } from "react";
import { PieChart, TrendingUp, ShieldCheck, AlertTriangle } from "lucide-react";
import { formatRupiah } from "../utils/formatters";

function HealthMeter({ kasHealthRatio, totalIn, totalOut, saldoBersih = 0 }) {
  const isHealthy = kasHealthRatio >= 60;
  const isWarning = kasHealthRatio >= 30 && kasHealthRatio < 60;

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm">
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
              Rasio cadangan saldo dibanding total pemasukan
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              isHealthy
                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                : isWarning
                ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                : "bg-rose-500/15 text-rose-400 border-rose-500/30"
            }`}
          >
            {isHealthy ? (
              <ShieldCheck className="w-3 h-3" />
            ) : (
              <AlertTriangle className="w-3 h-3" />
            )}
            <span>{isHealthy ? "Sehat" : isWarning ? "Waspada" : "Menipis"}</span>
          </span>

          <div className="flex items-center gap-1 text-xs font-mono font-bold text-emerald-400">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{kasHealthRatio}% Tersisa</span>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 rounded-full bg-zinc-800 overflow-hidden flex shadow-inner">
        <div
          className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full transition-all duration-300 rounded-l-full"
          style={{ width: `${kasHealthRatio}%` }}
          title={`Tersimpan: ${kasHealthRatio}%`}
        />
        <div
          className="bg-rose-500 h-full transition-all duration-300 rounded-r-full"
          style={{ width: `${100 - kasHealthRatio}%` }}
          title={`Terpakai: ${100 - kasHealthRatio}%`}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 mt-2.5 font-mono">
        <span className="text-emerald-400">
          Masuk: +Rp {formatRupiah(totalIn)}
        </span>
        <span className="text-zinc-300 font-semibold">
          Saldo: Rp {formatRupiah(saldoBersih)}
        </span>
        <span className="text-rose-400">
          Keluar: -Rp {formatRupiah(totalOut)}
        </span>
      </div>
    </div>
  );
}

export default memo(HealthMeter);
