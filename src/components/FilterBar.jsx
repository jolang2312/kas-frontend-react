import React, { useState, useMemo } from "react";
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
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";

function buildMonthOptions() {
  const options = [];
  const now = new Date();
  for (let i = 0; i < 12; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const monthIdx = d.getMonth();
    const monthStr = String(monthIdx + 1).padStart(2, "0");
    const lastDay = new Date(year, monthIdx + 1, 0).getDate();
    const label = d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    options.push({
      value: `${year}-${monthStr}`,
      label,
      start: `${year}-${monthStr}-01`,
      end: `${year}-${monthStr}-${String(lastDay).padStart(2, "0")}`,
    });
  }
  return options;
}

const MONTH_OPTIONS = buildMonthOptions();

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
  typeFilter = "all",
  setTypeFilter,
  onReset,
  onSetBulanIni,
  onExportCSV,
  onPrintPDF,
  onCopySummary,
  hasActiveFilter,
  summaryText,
}) {
  const [showDateInputs, setShowDateInputs] = useState(false);

  const selectedMonthValue = useMemo(() => {
    if (!filterStartDate || !filterEndDate) return "";
    const match = MONTH_OPTIONS.find(
      (opt) => opt.start === filterStartDate && opt.end === filterEndDate
    );
    if (match) return match.value;
    // Juga cocokan jika filterStartDate adalah tanggal 1 bulan berjalan (dari "Bulan Ini")
    const ym = filterStartDate.slice(0, 7);
    const partial = MONTH_OPTIONS.find(
      (opt) => opt.value === ym && filterStartDate === opt.start && filterEndDate <= opt.end
    );
    return partial ? partial.value : "custom";
  }, [filterStartDate, filterEndDate]);

  const handleMonthChange = (e) => {
    const val = e.target.value;
    if (!val) {
      setFilterStartDate("");
      setFilterEndDate("");
      return;
    }
    const opt = MONTH_OPTIONS.find((m) => m.value === val);
    if (opt) {
      setFilterStartDate(opt.start);
      setFilterEndDate(opt.end);
    }
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-3.5 transition-tactile">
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
              Cari, saring tipe & bulan, lalu bagikan atau unduh laporan
            </span>
          </div>
        </div>

        {/* Action Buttons: Salin Rekap WA, Unduh CSV, PDF, Bulan Ini, Reset */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {onCopySummary && (
            <button
              type="button"
              onClick={onCopySummary}
              title="Salin rekap rapi untuk dikirim ke WhatsApp"
              className="px-2.5 py-1.5 rounded-xl bg-teal-600/90 hover:bg-teal-500 active:scale-[0.98] text-white text-xs font-bold transition duration-150 shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Salin Rekap WA</span>
            </button>
          )}

          {onExportCSV && (
            <button
              type="button"
              onClick={onExportCSV}
              className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white text-xs font-bold transition duration-150 shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV</span>
            </button>
          )}

          {onPrintPDF && (
            <button
              type="button"
              onClick={onPrintPDF}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-bold transition duration-150 shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
          )}

          {onSetBulanIni && (
            <button
              type="button"
              onClick={onSetBulanIni}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-[0.98] text-zinc-300 text-xs font-medium transition duration-150 border border-zinc-700 flex items-center gap-1 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-zinc-400" />
              <span>Bulan Ini</span>
            </button>
          )}

          {hasActiveFilter && onReset && (
            <button
              type="button"
              onClick={onReset}
              className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 active:scale-[0.98] text-rose-300 text-xs font-semibold transition duration-150 border border-rose-500/30 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Primary Search + Month Selector + Toggle Custom Date Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className={isAdmin ? "sm:col-span-4" : "sm:col-span-6"}>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari nama, keterangan, atau nominal..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition duration-150"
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
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition duration-150"
            />
          </div>
        )}

        {/* Month / Period Dropdown */}
        <div className={isAdmin ? "sm:col-span-3" : "sm:col-span-3"}>
          <select
            aria-label="Pilih Bulan atau Periode"
            value={selectedMonthValue}
            onChange={handleMonthChange}
            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-zinc-200 outline-none transition duration-150 cursor-pointer"
          >
            <option value="">Semua Bulan</option>
            {selectedMonthValue === "custom" && (
              <option value="custom">Rentang Tanggal Kustom</option>
            )}
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className={isAdmin ? "sm:col-span-2" : "sm:col-span-3"}>
          <button
            type="button"
            onClick={() => setShowDateInputs((v) => !v)}
            className={`w-full px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-between transition duration-150 active:scale-[0.98] cursor-pointer ${
              filterStartDate || filterEndDate
                ? "bg-orange-500/15 border-orange-500/40 text-orange-300"
                : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700"
            }`}
          >
            <span className="flex items-center gap-1.5 truncate">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Tanggal</span>
            </span>
            {showDateInputs ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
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
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white outline-none transition duration-150"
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
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white outline-none transition duration-150"
            />
          </div>
        </div>
      )}

      {/* Transaction Type Chips + Status Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-0.5">
        {setTypeFilter && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-mono text-zinc-500 uppercase mr-1">
              TIPE:
            </span>
            {[
              { id: "all", label: "Semua", activeClass: "bg-zinc-100 text-zinc-950 shadow-sm" },
              {
                id: "income",
                label: "Pemasukan",
                icon: ArrowUpRight,
                activeClass: "bg-emerald-600 text-white shadow-sm",
              },
              {
                id: "expense",
                label: "Pengeluaran",
                icon: ArrowDownRight,
                activeClass: "bg-rose-600 text-white shadow-sm",
              },
            ].map((tp) => {
              const IconComp = tp.icon;
              const isActive = typeFilter === tp.id;
              return (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => setTypeFilter(tp.id)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition duration-150 active:scale-[0.98] inline-flex items-center gap-1 cursor-pointer ${
                    isActive
                      ? tp.activeClass
                      : "bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800"
                  }`}
                >
                  {IconComp && <IconComp className="w-3 h-3" />}
                  <span>{tp.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-1.5 flex-wrap">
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
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition duration-150 active:scale-[0.98] cursor-pointer ${
                statusFilter === st.id
                  ? "bg-orange-600 text-white shadow-sm"
                  : "bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Filter Summary Bar */}
      {hasActiveFilter && summaryText && (
        <div className="pt-2 border-t border-zinc-800/80 text-[11px] font-mono tabular-nums text-zinc-400 flex items-center justify-between flex-wrap gap-2">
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
