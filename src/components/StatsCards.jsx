import React, { memo, useState } from "react";
import { Wallet, ArrowUpRight, ArrowDownRight, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { formatRupiah } from "../utils/formatters";
import { loadPrivacyMode, savePrivacyMode } from "../utils/kasSettings";

function StatsCards({
  isAdmin,
  userName,
  saldoBersih,
  totalIn,
  totalOut,
  totalVerifiedUser,
  transaksiCount,
  pengeluaranCount,
  pendingCount,
  activeFilter = "all",
  onSelectFilter,
}) {
  const [hideBalance, setHideBalance] = useState(() => loadPrivacyMode());

  const togglePrivacy = (e) => {
    e.stopPropagation();
    const next = !hideBalance;
    setHideBalance(next);
    savePrivacyMode(next);
  };

  const maskRupiah = (val) => (hideBalance ? "••••••" : formatRupiah(val));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
      {/* Card 1: Saldo Bersih / Total Kas Terverifikasi */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectFilter && onSelectFilter("all")}
        onKeyDown={(e) => e.key === "Enter" && onSelectFilter && onSelectFilter("all")}
        className={`p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border transition duration-150 active:scale-[0.99] cursor-pointer relative overflow-hidden ${
          activeFilter === "all"
            ? "border-orange-500/60 shadow-lg shadow-orange-950/20 bg-gradient-to-br from-zinc-900 to-orange-950/20"
            : "border-zinc-800 hover:border-zinc-700"
        }`}
      >
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-orange-500/80 via-amber-400/60 to-transparent" />
        <div className="flex items-center justify-between text-zinc-400 mb-2">
          <span className="text-[11px] font-mono tracking-wider uppercase text-orange-400 font-semibold">
            {isAdmin ? "TOTAL SALDO KAS" : "KAS SAYA TERVERIFIKASI"}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePrivacy}
              aria-label={hideBalance ? "Tampilkan saldo" : "Sembunyikan saldo"}
              title={hideBalance ? "Tampilkan saldo" : "Mode privasi (sembunyikan saldo)"}
              className="p-2 rounded-xl bg-zinc-950/90 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 active:scale-[0.95] transition duration-150 cursor-pointer"
            >
              {hideBalance ? <EyeOff className="w-4 h-4 text-orange-400" /> : <Eye className="w-4 h-4" />}
            </button>
            <div className="p-2 rounded-xl bg-orange-500/10 text-orange-400 border border-orange-500/20">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
        </div>
        <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono tabular-nums">
          Rp {maskRupiah(isAdmin ? saldoBersih : totalVerifiedUser)}
        </div>
        <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
          <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isAdmin ? "Saldo Organisasi" : "Terverifikasi"}</span>
          </span>
          <span className="font-mono text-[10px] text-zinc-500 uppercase truncate max-w-[120px]">
            {isAdmin ? "KAS UTAMA" : userName}
          </span>
        </div>
      </div>

      {/* Card 2: Total Kas Masuk */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectFilter && onSelectFilter("in")}
        onKeyDown={(e) => e.key === "Enter" && onSelectFilter && onSelectFilter("in")}
        className={`p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border transition duration-150 active:scale-[0.99] cursor-pointer relative overflow-hidden ${
          activeFilter === "in"
            ? "border-emerald-500/60 shadow-lg shadow-emerald-950/20 bg-gradient-to-br from-zinc-900 to-emerald-950/20"
            : "border-zinc-800 hover:border-zinc-700"
        }`}
      >
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-500/80 via-teal-400/50 to-transparent" />
        <div className="flex items-center justify-between text-zinc-400 mb-2">
          <span className="text-[11px] font-mono tracking-wider uppercase text-emerald-400 font-semibold">
            TOTAL KAS MASUK
          </span>
          <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl sm:text-3xl font-extrabold text-emerald-400 tracking-tight font-mono tabular-nums">
          +Rp {maskRupiah(totalIn)}
        </div>
        <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
          <span>{transaksiCount} Transaksi Masuk</span>
          {pendingCount > 0 ? (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold text-[10px] border border-amber-500/30">
              {pendingCount} Menunggu
            </span>
          ) : (
            <span className="text-emerald-400/80 text-[10px] font-mono">BERSIH</span>
          )}
        </div>
      </div>

      {/* Card 3: Total Pengeluaran */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectFilter && onSelectFilter("out")}
        onKeyDown={(e) => e.key === "Enter" && onSelectFilter && onSelectFilter("out")}
        className={`p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border transition duration-150 active:scale-[0.99] cursor-pointer relative overflow-hidden sm:col-span-2 lg:col-span-1 ${
          activeFilter === "out"
            ? "border-rose-500/60 shadow-lg shadow-rose-950/20 bg-gradient-to-br from-zinc-900 to-rose-950/20"
            : "border-zinc-800 hover:border-zinc-700"
        }`}
      >
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-rose-500/80 via-pink-400/50 to-transparent" />
        <div className="flex items-center justify-between text-zinc-400 mb-2">
          <span className="text-[11px] font-mono tracking-wider uppercase text-rose-400 font-semibold">
            TOTAL PENGELUARAN
          </span>
          <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <ArrowDownRight className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl sm:text-3xl font-extrabold text-rose-400 tracking-tight font-mono tabular-nums">
          -Rp {maskRupiah(totalOut)}
        </div>
        <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
          <span>{pengeluaranCount} Catatan Pengeluaran</span>
          <span className="text-zinc-500 text-[10px] font-mono uppercase">
            OPERASIONAL
          </span>
        </div>
      </div>
    </div>
  );
}

export default memo(StatsCards);
