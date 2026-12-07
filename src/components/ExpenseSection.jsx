import React, { useState, memo } from "react";
import {
  ArrowDownRight,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  RotateCcw,
} from "lucide-react";
import { formatRupiah } from "../utils/formatters";

const QUICK_AMOUNTS = [5000, 10000, 20000, 50000, 100000];

function ExpenseSection({
  expenses = [],
  onAddExpense,
  onDeleteExpense,
  loading = false,
  dataLoading = false,
  hasActiveFilter = false,
  onResetFilters,
  itemsPerPage = 10,
}) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [showAddForm, setShowAddForm] = useState(false);
  const [chipMode, setChipMode] = useState("set");

  const totalPages = Math.ceil(expenses.length / itemsPerPage) || 1;
  const safePage = Math.min(currentPage, totalPages);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !amount || !onAddExpense) return;
    const ok = await onAddExpense({
      title: title.trim(),
      amount: parseInt(amount, 10) || 0,
      expense_date: date || new Date().toISOString().split("T")[0],
    });
    if (ok) {
      setTitle("");
      setAmount("");
      setDate("");
      setShowAddForm(false);
    }
  };

  const currentExpenses = expenses.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-4 transition-tactile">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/25">
            <ArrowDownRight className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Pengeluaran & Anggaran Kas
            </h3>
            <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
              Total {expenses.length} pos pengeluaran tercatat
            </span>
          </div>
        </div>

        {onAddExpense && (
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white text-xs font-bold transition duration-150 flex items-center justify-center gap-1.5 shadow-sm self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddForm ? "Tutup Form" : "Tambah Pengeluaran"}</span>
          </button>
        )}
      </div>

      {/* Collapsible Add Expense Form */}
      {onAddExpense && showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 animate-fade-up space-y-3"
        >
          {/* Quick Amount Chips for Expense */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-bold">
                Nominal Cepat
              </span>
              <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-800 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setChipMode("set")}
                  className={`px-2 py-0.5 rounded-md transition duration-150 cursor-pointer ${
                    chipMode === "set" ? "bg-rose-600 text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Isi
                </button>
                <button
                  type="button"
                  onClick={() => setChipMode("add")}
                  className={`px-2 py-0.5 rounded-md transition duration-150 cursor-pointer ${
                    chipMode === "add" ? "bg-rose-600 text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  + Tambah
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_AMOUNTS.map((val) => {
                const isSelected = chipMode === "set" && Number(amount) === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      if (chipMode === "add") {
                        const current = parseInt(amount, 10) || 0;
                        setAmount(String(current + val));
                      } else {
                        setAmount(String(val));
                      }
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold font-mono tabular-nums border transition duration-150 active:scale-[0.98] cursor-pointer ${
                      isSelected
                        ? "bg-rose-600 text-white border-rose-500"
                        : "bg-zinc-900 text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    {chipMode === "add" ? "+" : ""}Rp {formatRupiah(val)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Keterangan Keperluan:
              </label>
              <input
                type="text"
                placeholder="Contoh: Beli Konsumsi / Banner"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-rose-500 text-xs text-white placeholder-zinc-500 outline-none transition duration-150"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Nominal Biaya (Rp):
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="1000"
                placeholder="Contoh: 50000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-rose-500 text-xs font-mono tabular-nums text-white placeholder-zinc-500 outline-none transition duration-150"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Tanggal Pengeluaran:
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-rose-500 text-xs text-white outline-none transition duration-150"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white active:scale-[0.98] text-xs font-medium transition duration-150 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white text-xs font-bold transition duration-150 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              Simpan Pengeluaran
            </button>
          </div>
        </form>
      )}

      {/* Skeleton Loader */}
      {dataLoading && expenses.length === 0 ? (
        <div className="space-y-2.5 animate-pulse">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/70 flex items-center justify-between gap-3"
            >
              <div className="space-y-1.5 flex-1">
                <div className="h-3.5 w-40 rounded bg-zinc-800" />
                <div className="h-3 w-24 rounded bg-zinc-800/70" />
              </div>
              <div className="h-4 w-24 rounded bg-zinc-800" />
            </div>
          ))}
        </div>
      ) : expenses.length === 0 ? (
        <div className="py-10 px-4 text-center space-y-2.5">
          <p className="text-xs font-semibold text-zinc-300">
            {hasActiveFilter
              ? "Tidak ada pengeluaran yang cocok dengan filter"
              : "Belum ada data pengeluaran kas pada periode ini."}
          </p>
          {hasActiveFilter && onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 active:scale-[0.98] text-rose-300 border border-rose-500/35 text-xs font-bold transition duration-150 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] font-mono font-bold text-zinc-400 uppercase tracking-wider bg-zinc-950/40">
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3">Tipe</th>
                  <th className="py-2.5 px-3">Keterangan Pengeluaran</th>
                  <th className="py-2.5 px-3 text-right">Nominal Keluar</th>
                  {onDeleteExpense && <th className="py-2.5 px-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-xs">
                {currentExpenses.map((k) => (
                  <tr
                    key={k.id}
                    className="hover:bg-rose-950/15 transition-colors duration-150"
                  >
                    <td className="py-2.5 px-3 font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                      {k.expense_date || "-"}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[10px] font-bold">
                        <ArrowDownRight className="w-3 h-3" />
                        <span>Keluar</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-white">
                      {k.title}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-400 whitespace-nowrap">
                      -Rp {formatRupiah(k.amount)}
                    </td>
                    {onDeleteExpense && (
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(k.id, k.title)}
                          className="p-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600 active:scale-[0.98] text-rose-300 hover:text-white transition duration-150 cursor-pointer"
                          title="Hapus Pengeluaran"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-zinc-800/80">
            {currentExpenses.map((k) => (
              <div
                key={k.id}
                className="py-3 pl-2.5 border-l-2 border-rose-500/50 flex justify-between items-center gap-2 cv-auto"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[9px] font-bold shrink-0">
                      <ArrowDownRight className="w-2.5 h-2.5" />
                      Keluar
                    </span>
                    <span className="font-semibold text-white text-xs truncate">
                      {k.title}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono tabular-nums mt-1">
                    {k.expense_date || "-"}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="font-mono tabular-nums font-bold text-rose-400 text-xs">
                    -Rp {formatRupiah(k.amount)}
                  </div>
                  {onDeleteExpense && (
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(k.id, k.title)}
                      className="p-1.5 rounded-lg bg-rose-600/15 active:scale-[0.98] text-rose-300 transition duration-150"
                      aria-label="Hapus Pengeluaran"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-3 border-t border-zinc-800 text-xs text-zinc-400">
              <span>
                Halaman {safePage} dari {totalPages}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
                  className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 active:scale-[0.98] disabled:opacity-40 transition duration-150 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={safePage === totalPages}
                  onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
                  className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 active:scale-[0.98] disabled:opacity-40 transition duration-150 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default memo(ExpenseSection);
