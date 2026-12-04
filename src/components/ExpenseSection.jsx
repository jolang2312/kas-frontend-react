import React, { useState, memo } from "react";
import {
  ArrowDownRight,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from "lucide-react";
import { formatRupiah } from "../utils/formatters";

function ExpenseSection({
  expenses = [],
  onAddExpense,
  onDeleteExpense,
  loading = false,
  itemsPerPage = 10,
}) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [showAddForm, setShowAddForm] = useState(false);

  const totalPages = Math.ceil(expenses.length / itemsPerPage) || 1;
  const safePage = Math.min(currentPage, totalPages);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !amount) return;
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
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400">
            <ArrowDownRight className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Pengeluaran & Anggaran Kas
            </h3>
            <span className="text-[11px] text-zinc-400">
              Total {expenses.length} pos pengeluaran tercatat
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showAddForm ? "Tutup Form" : "Tambah Pengeluaran"}</span>
        </button>
      </div>

      {/* Collapsible Add Expense Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 animate-fade-up space-y-3"
        >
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
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-rose-500 text-xs text-white placeholder-zinc-500 outline-none transition"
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
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-rose-500 text-xs text-white placeholder-zinc-500 outline-none transition"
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
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-rose-500 text-xs text-white outline-none transition"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white text-xs font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition shadow-sm disabled:opacity-50 cursor-pointer"
            >
              Simpan Pengeluaran
            </button>
          </div>
        </form>
      )}

      {/* Expenses Table */}
      {expenses.length === 0 ? (
        <div className="py-8 text-center text-xs text-zinc-500">
          Belum ada data pengeluaran kas pada periode ini.
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] font-mono font-bold text-zinc-400 uppercase tracking-wider bg-zinc-950/40">
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3">Keterangan Pengeluaran</th>
                  <th className="py-2.5 px-3 text-right">Nominal Keluar</th>
                  {onDeleteExpense && <th className="py-2.5 px-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-xs">
                {currentExpenses.map((k) => (
                  <tr
                    key={k.id}
                    className="hover:bg-zinc-800/30 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono text-zinc-400 whitespace-nowrap">
                      {k.expense_date || "-"}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-white">
                      {k.title}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-400 whitespace-nowrap">
                      -Rp {formatRupiah(k.amount)}
                    </td>
                    {onDeleteExpense && (
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(k.id, k.title)}
                          className="p-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white transition cursor-pointer"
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
              <div key={k.id} className="py-3 flex justify-between items-center gap-2 cv-auto">
                <div className="min-w-0">
                  <div className="font-semibold text-white text-xs truncate">
                    {k.title}
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono mt-0.5">
                    {k.expense_date || "-"}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="font-mono font-bold text-rose-400 text-xs">
                    -Rp {formatRupiah(k.amount)}
                  </div>
                  {onDeleteExpense && (
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(k.id, k.title)}
                      className="p-1.5 rounded-lg bg-rose-600/15 text-rose-300"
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
                  className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={safePage === totalPages}
                  onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
                  className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 disabled:opacity-40 cursor-pointer"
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
