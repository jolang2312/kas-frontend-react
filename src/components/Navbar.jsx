import React from "react";
import { RefreshCw, LogOut, BellRing } from "lucide-react";
import logoImg from "../assets/logo.jpeg";

export default function Navbar({
  user,
  isAdmin,
  refreshing,
  pendingCount = 0,
  onPendingClick,
  onRefresh,
  onLogout,
}) {
  return (
    <header className="sticky top-0 z-50 px-3 sm:px-6 pb-2.5 sm:pb-3 safe-top-header bg-zinc-950/95 md:bg-zinc-950/85 md:backdrop-blur-md border-b border-zinc-800/90 shadow-lg">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        {/* Logo & Branding */}
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={logoImg}
            alt="Logo Southern Base"
            decoding="async"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-contain bg-white p-0.5 border border-white/20 shadow-sm shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-extrabold tracking-tight text-white uppercase truncate">
                SOUTHERN BASE
              </span>
              <span
                className={`hidden sm:inline-flex px-2 py-0.5 rounded-md text-[9px] font-mono font-bold uppercase tracking-wider border shrink-0 ${
                  isAdmin
                    ? "bg-blue-500/15 text-blue-400 border-blue-500/30"
                    : "bg-orange-500/15 text-orange-400 border-orange-500/30"
                }`}
              >
                {isAdmin ? "ADMIN" : "ANGGOTA"}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
              <span className="truncate">Kas Vault • Mas Yud Ready</span>
            </div>
          </div>
        </div>

        {/* User Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isAdmin && pendingCount > 0 && (
            <button
              type="button"
              onClick={onPendingClick}
              title={`${pendingCount} transaksi menunggu verifikasi`}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 hover:bg-amber-500/25 transition flex items-center gap-1.5 text-[11px] font-bold cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>{pendingCount}</span>
              <span className="hidden md:inline">Pending</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            title="Sinkronkan Data Terbaru"
            className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition flex items-center gap-1.5 text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-orange-400" : ""}`}
            />
            <span className="hidden md:inline">Sinkronisasi</span>
          </button>

          {/* User Badge */}
          <div className="flex items-center gap-2 px-2 sm:px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 max-w-[125px] sm:max-w-[200px]">
            <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-black font-extrabold text-[11px] shrink-0">
              {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
            </div>
            <div className="text-left min-w-0">
              <div className="text-xs font-bold text-white truncate leading-tight">
                {user?.name || "Pengguna"}
              </div>
              <div className="text-[9px] font-mono text-zinc-400 uppercase truncate">
                {user?.role || "anggota"}
              </div>
            </div>
          </div>

          {/* Logout Button */}
          <button
            type="button"
            onClick={onLogout}
            title="Keluar Akun"
            className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
}
