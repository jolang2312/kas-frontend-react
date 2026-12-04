import React, { memo } from "react";
import { BarChart3 } from "lucide-react";
import { formatRupiah } from "../utils/formatters";

/**
 * Ultra-lightweight pure CSS 6-month Cashflow Chart.
 * Zero heavy SVG chart libraries -> instantaneous rendering on mobile.
 */
function CashflowChart({ monthlyStats = [] }) {
  const maxVal = Math.max(
    1,
    ...monthlyStats.map((m) => Math.max(m.income || 0, m.expense || 0))
  );

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Tren Arus Kas 6 Bulan Terakhir
            </h3>
            <span className="text-[11px] text-zinc-400">
              Perbandingan kas masuk disetujui vs pengeluaran bulanan
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono">
          <span className="flex items-center gap-1.5 text-emerald-400">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
            Masuk
          </span>
          <span className="flex items-center gap-1.5 text-rose-400">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
            Keluar
          </span>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-36 pt-2">
        {monthlyStats.map((m) => {
          const inPct = Math.round(((m.income || 0) / maxVal) * 100);
          const outPct = Math.round(((m.expense || 0) / maxVal) * 100);

          return (
            <div key={m.ym} className="flex flex-col items-center gap-1.5 h-full justify-end">
              <div className="w-full flex items-end justify-center gap-1 h-24">
                <div
                  title={`Masuk ${m.label}: Rp ${formatRupiah(m.income)}`}
                  className="w-3 sm:w-4 bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-md transition-all duration-300 min-h-[3px]"
                  style={{ height: `${Math.max(4, inPct)}%` }}
                />
                <div
                  title={`Keluar ${m.label}: Rp ${formatRupiah(m.expense)}`}
                  className="w-3 sm:w-4 bg-gradient-to-t from-rose-600 to-rose-400 rounded-t-md transition-all duration-300 min-h-[3px]"
                  style={{ height: `${Math.max(4, outPct)}%` }}
                />
              </div>
              <div className="text-center">
                <div className="text-[10px] font-bold text-zinc-300">{m.label}</div>
                <div className="text-[9px] font-mono text-zinc-500 hidden sm:block">
                  +{m.income >= 1000 ? `${Math.round(m.income / 1000)}k` : m.income}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default memo(CashflowChart);
