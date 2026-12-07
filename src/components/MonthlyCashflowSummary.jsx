import React, { memo } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarRange, TrendingUp } from "lucide-react";
import { formatRupiah } from "../utils/formatters";

function MonthlyCashflowSummary({
  periodeLabel = "Semua Periode",
  totalIn = 0,
  totalOut = 0,
  saldoBersih = 0,
  incomeCount = 0,
  expenseCount = 0,
  loading = false,
}) {
  const totalFlow = Math.max(0, totalIn) + Math.max(0, totalOut);
  const inPercent = totalFlow > 0 ? Math.round((Math.max(0, totalIn) / totalFlow) * 100) : 0;
  const outPercent = totalFlow > 0 ? 100 - inPercent : 0;
  const isSurplus = saldoBersih >= 0;

  if (loading) {
    return (
      <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-3 animate-pulse">
        <div className="flex items-center justify-between">
          <div className="h-4 w-44 rounded bg-zinc-800" />
          <div className="h-5 w-28 rounded-full bg-zinc-800" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="h-16 rounded-xl bg-zinc-950 border border-zinc-800/80" />
          <div className="h-16 rounded-xl bg-zinc-950 border border-zinc-800/80" />
          <div className="h-16 rounded-xl bg-zinc-950 border border-zinc-800/80" />
        </div>
        <div className="h-2.5 w-full rounded-full bg-zinc-800" />
      </div>
    );
  }

  return (
    <section
      aria-label="Ringkasan Arus Kas Periode"
      className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-3.5 transition-tactile"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-400 border border-orange-500/20">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Ringkasan Arus Kas
            </h3>
            <p className="text-[11px] text-zinc-400">
              Kalkulasi otomatis sesuai filter & periode aktif
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300">
          <CalendarRange className="w-3 h-3 text-orange-400" />
          <span>{periodeLabel}</span>
        </span>
      </div>

      {/* 3 Metric Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/25 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-semibold block">
              Total Pemasukan
            </span>
            <div className="text-sm sm:text-base font-extrabold text-emerald-300 font-mono tabular-nums mt-0.5 truncate">
              +Rp {formatRupiah(totalIn)}
            </div>
            <span className="text-[10px] text-zinc-400 font-mono tabular-nums">
              {incomeCount} transaksi
            </span>
          </div>
          <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/25 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-rose-400 font-semibold block">
              Total Pengeluaran
            </span>
            <div className="text-sm sm:text-base font-extrabold text-rose-300 font-mono tabular-nums mt-0.5 truncate">
              -Rp {formatRupiah(totalOut)}
            </div>
            <span className="text-[10px] text-zinc-400 font-mono tabular-nums">
              {expenseCount} catatan
            </span>
          </div>
          <div className="p-2 rounded-lg bg-rose-500/15 text-rose-400 shrink-0">
            <ArrowDownRight className="w-4 h-4" />
          </div>
        </div>

        <div
          className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
            isSurplus
              ? "bg-zinc-950/90 border-zinc-700/80"
              : "bg-rose-950/30 border-rose-500/35"
          }`}
        >
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-semibold block">
              Selisih Bersih
            </span>
            <div
              className={`text-sm sm:text-base font-extrabold font-mono tabular-nums mt-0.5 truncate ${
                isSurplus ? "text-white" : "text-rose-300"
              }`}
            >
              {saldoBersih < 0 ? "-" : ""}Rp {formatRupiah(Math.abs(saldoBersih))}
            </div>
            <span
              className={`text-[10px] font-mono font-semibold ${
                isSurplus ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {isSurplus ? "Surplus / Aman" : "Defisit Periode Ini"}
            </span>
          </div>
          <span
            className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border shrink-0 ${
              isSurplus
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : "bg-rose-500/15 text-rose-300 border-rose-500/30"
            }`}
          >
            {isSurplus ? "SURPLUS" : "DEFISIT"}
          </span>
        </div>
      </div>

      {/* Proportion Visual Bar */}
      <div className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
          <span className="text-emerald-400 font-semibold">
            Masuk {inPercent}%
          </span>
          <span className="text-zinc-500">
            {totalFlow > 0 ? "Proporsi Arus Kas" : "Belum ada arus kas pada periode ini"}
          </span>
          <span className="text-rose-400 font-semibold">
            Keluar {outPercent}%
          </span>
        </div>

        <div className="h-2.5 w-full rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden flex">
          {totalFlow > 0 ? (
            <>
              {inPercent > 0 && (
                <div
                  style={{ width: `${inPercent}%` }}
                  className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-200"
                />
              )}
              {outPercent > 0 && (
                <div
                  style={{ width: `${outPercent}%` }}
                  className="h-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all duration-200"
                />
              )}
            </>
          ) : (
            <div className="h-full w-full bg-zinc-800/50" />
          )}
        </div>
      </div>
    </section>
  );
}

export default memo(MonthlyCashflowSummary);
