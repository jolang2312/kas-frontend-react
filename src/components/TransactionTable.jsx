import React, { useState, useMemo } from "react";
import {
  Eye,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react";
import {
  formatRupiah,
  formatStatusLabel,
  isStatusApproved,
  isStatusRejected,
} from "../utils/formatters";

export default function TransactionTable({
  transaksi = [],
  isAdmin = false,
  onApprove,
  onReject,
  onViewProof,
  itemsPerPage = 15,
}) {
  const [currentPage, setCurrentPage] = useState(1);

  // Pagination calculation
  const totalPages = Math.ceil(transaksi.length / itemsPerPage) || 1;
  const currentItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return transaksi.slice(start, start + itemsPerPage);
  }, [transaksi, currentPage, itemsPerPage]);

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  if (transaksi.length === 0) {
    return (
      <div className="py-12 px-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 text-zinc-500 flex items-center justify-center mx-auto mb-3">
          <Clock className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-zinc-300">
          Belum ada catatan transaksi
        </p>
        <p className="text-xs text-zinc-500 mt-1">
          Data transaksi yang sesuai dengan filter akan muncul di sini.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* DESKTOP TABLE VIEW (Laptop / Desktop: >= md screen) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-800 text-[11px] font-mono font-bold text-zinc-400 uppercase tracking-wider bg-zinc-950/40">
              <th className="py-3 px-3.5">Tanggal</th>
              <th className="py-3 px-3.5">
                {isAdmin ? "Pembayar / Anggota" : "Keterangan"}
              </th>
              <th className="py-3 px-3.5">Nominal</th>
              <th className="py-3 px-3.5">Status</th>
              <th className="py-3 px-3.5 text-right">Aksi / Bukti</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-850/60 text-xs">
            {currentItems.map((item) => {
              const approved = isStatusApproved(item.status);
              const rejected = isStatusRejected(item.status);
              const pending = !approved && !rejected;

              return (
                <tr
                  key={item.id}
                  className="hover:bg-zinc-850/40 transition-colors"
                >
                  <td className="py-3 px-3.5 font-mono text-zinc-400 whitespace-nowrap">
                    {item.transaction_date || "-"}
                  </td>
                  <td className="py-3 px-3.5 font-medium text-white max-w-xs truncate">
                    {item.payer_name || item.keterangan || "-"}
                  </td>
                  <td className="py-3 px-3.5 font-mono font-bold text-emerald-400 whitespace-nowrap">
                    +Rp {formatRupiah(item.amount || item.jumlah)}
                  </td>
                  <td className="py-3 px-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        approved
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                          : rejected
                          ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                          : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          approved
                            ? "bg-emerald-400"
                            : rejected
                            ? "bg-rose-400"
                            : "bg-amber-400"
                        }`}
                      />
                      {formatStatusLabel(item.status)}
                    </span>
                  </td>
                  <td className="py-3 px-3.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      {item.description &&
                        item.description.startsWith("data:image") && (
                          <button
                            type="button"
                            onClick={() => onViewProof(item.description)}
                            className="p-1.5 px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-zinc-300 hover:text-white border border-zinc-700 text-[11px] font-semibold transition flex items-center gap-1 cursor-pointer"
                            title="Lihat Bukti Transfer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Bukti</span>
                          </button>
                        )}

                      {isAdmin && pending && (
                        <>
                          <button
                            type="button"
                            onClick={() => onApprove(item.id)}
                            className="p-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition flex items-center gap-1 shadow-sm cursor-pointer"
                            title="Setujui Pembayaran"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Setujui</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onReject(item.id)}
                            className="p-1.5 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold transition flex items-center gap-1 shadow-sm cursor-pointer"
                            title="Tolak Pembayaran"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* MOBILE CARD VIEW (Phone: < md screen) - Super responsive & zero horizontal overflow! */}
      <div className="md:hidden divide-y divide-zinc-850">
        {currentItems.map((item) => {
          const approved = isStatusApproved(item.status);
          const rejected = isStatusRejected(item.status);
          const pending = !approved && !rejected;

          return (
            <div key={item.id} className="py-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-white text-xs truncate">
                    {item.payer_name || item.keterangan || "-"}
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono mt-0.5">
                    {item.transaction_date || "-"}
                  </div>
                </div>
                <div className="font-mono font-bold text-emerald-400 text-xs shrink-0">
                  +Rp {formatRupiah(item.amount || item.jumlah)}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    approved
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : rejected
                      ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      approved
                        ? "bg-emerald-400"
                        : rejected
                        ? "bg-rose-400"
                        : "bg-amber-400"
                    }`}
                  />
                  {formatStatusLabel(item.status)}
                </span>

                <div className="flex items-center gap-1.5">
                  {item.description &&
                    item.description.startsWith("data:image") && (
                      <button
                        type="button"
                        onClick={() => onViewProof(item.description)}
                        className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 border border-zinc-700 text-[10px] font-semibold flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Bukti</span>
                      </button>
                    )}

                  {isAdmin && pending && (
                    <>
                      <button
                        type="button"
                        onClick={() => onApprove(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => onReject(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold"
                      >
                        Tolak
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* PAGINATION CONTROLS */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 mt-3 border-t border-zinc-800 text-xs text-zinc-400">
          <div>
            Halaman <strong className="text-white">{currentPage}</strong> dari{" "}
            <strong className="text-white">{totalPages}</strong> (
            {transaksi.length} data)
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => handlePageChange(currentPage - 1)}
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white disabled:opacity-40 transition"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => handlePageChange(currentPage + 1)}
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white disabled:opacity-40 transition"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
