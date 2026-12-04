import React, { useState } from "react";
import {
  SlidersHorizontal,
  Search,
  Calendar,
  RotateCcw,
  Download,
  Printer,
  Share2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export default function FilterBar({
  isAdmin = false,
  filterStartDate,
  setFilterStartDate,
  filterEndDate,
  setFilterEndDate,
  filterMemberName,
  setFilterMemberName,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  onReset,
  onSetBulanIni,
  onExportCSV,
  onPrintPDF,
  onCopySummary,
  hasActiveFilter,
  summaryText,
}) {
  const [showDateInputs, setShowDateInputs] = useState(false);

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-3.5">
      {/* Top Header & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-400">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Filter & Laporan Kas
            </h3>
            <span className="text-[11px] text-zinc-400">
              Cari, saring periode, dan ekspor laporan cepat
            </span>
          </div>
        </div>

        {/* Action Buttons: WA Summary, CSV, Print, Bulan Ini, Reset */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {onCopySummary && (
            <button
              type="button"
              onClick={onCopySummary}
              title="Salin ringkasan rapi untuk dikirim ke WhatsApp"
              className="px-2.5 py-1.5 rounded-xl bg-teal-600/90 hover:bg-teal-500 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Salin WA</span>
            </button>
          )}

          {onExportCSV && (
            <button
              type="button"
              onClick={onExportCSV}
              className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          )}

          {onPrintPDF && (
            <button
              type="button"
              onClick={onPrintPDF}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
          )}

          {onSetBulanIni && (
            <button
              type="button"
              onClick={onSetBulanIni}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium transition border border-zinc-700 flex items-center gap-1 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-zinc-400" />
              <span>Bulan Ini</span>
            </button>
          )}

          {hasActiveFilter && onReset && (
            <button
              type="button"
              onClick={onReset}
              className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold transition border border-rose-500/30 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Primary Search + Toggle Date Filters (cleaner on mobile!) */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className={isAdmin ? "sm:col-span-6" : "sm:col-span-9"}>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari nama, keterangan, atau nominal..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
            />
          </div>
        </div>

        {isAdmin && setFilterMemberName && (
          <div className="sm:col-span-3">
            <input
              type="text"
              placeholder="Filter nama anggota..."
              value={filterMemberName}
              onChange={(e) => setFilterMemberName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
            />
          </div>
        )}

        <div className="sm:col-span-3">
          <button
            type="button"
            onClick={() => setShowDateInputs((v) => !v)}
            className={`w-full px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-between transition cursor-pointer ${
              filterStartDate || filterEndDate
                ? "bg-orange-500/15 border-orange-500/40 text-orange-300"
                : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>{filterStartDate || filterEndDate ? "Periode Aktif" : "Pilih Tanggal"}</span>
            </span>
            {showDateInputs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Collapsible Date Inputs */}
      {showDateInputs && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 animate-fade-up">
          <div>
            <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
              Mulai Tanggal:
            </label>
            <input
              type="date"
              value={filterStartDate}
              onChange={(e) => setFilterStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white outline-none transition"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
              Sampai Tanggal:
            </label>
            <input
              type="date"
              value={filterEndDate}
              onChange={(e) => setFilterEndDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white outline-none transition"
            />
          </div>
        </div>
      )}

      {/* Status Pills */}
      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
        <span className="text-[10px] font-mono text-zinc-500 uppercase mr-1">
          STATUS:
        </span>
        {[
          { id: "all", label: "Semua" },
          { id: "settlement", label: "Disetujui" },
          { id: "pending", label: "Menunggu" },
          { id: "ditolak", label: "Ditolak" },
        ].map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setStatusFilter(st.id)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
              statusFilter === st.id
                ? "bg-orange-600 text-white shadow-sm"
                : "bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800"
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {/* Active Filter Summary Bar */}
      {hasActiveFilter && summaryText && (
        <div className="pt-2 border-t border-zinc-800/80 text-[11px] font-mono text-zinc-400 flex items-center justify-between flex-wrap gap-2">
          <span>{summaryText}</span>
          <button
            type="button"
            onClick={onReset}
            className="text-orange-400 hover:underline text-[10px] cursor-pointer"
          >
            Hapus Semua Filter
          </button>
        </div>
      )}
    </div>
  );
}
