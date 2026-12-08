import React, { useState, useMemo, memo } from "react";
import {
  Eye,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertCircle,
  RotateCcw,
  Edit2,
  Trash2,
  CheckCheck,
  ArrowUpRight,
  QrCode,
} from "lucide-react";
import {
  formatRupiah,
  formatStatusLabel,
  isStatusApproved,
  isStatusRejected,
} from "../utils/formatters";

function TransactionTable({
  transaksi = [],
  isAdmin = false,
  loading = false,
  hasActiveFilter = false,
  onResetFilters,
  onApprove,
  onReject,
  onBatchApprove,
  onEditTransaction,
  onDeleteTransaction,
  onViewProof,
  onViewReceipt,
  onResubmit,
  itemsPerPage = 15,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);

  const totalPages = Math.ceil(transaksi.length / itemsPerPage) || 1;
  const safePage = Math.min(currentPage, totalPages);

  const currentItems = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return transaksi.slice(start, start + itemsPerPage);
  }, [transaksi, safePage, itemsPerPage]);

  const allPendingIds = useMemo(
    () =>
      transaksi
        .filter((t) => !isStatusApproved(t.status) && !isStatusRejected(t.status))
        .map((t) => t.id),
    [transaksi]
  );

  const validSelectedIds = useMemo(() => {
    const pendingSet = new Set(allPendingIds);
    return selectedIds.filter((id) => pendingSet.has(id));
  }, [selectedIds, allPendingIds]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  if (loading && transaksi.length === 0) {
    return (
      <div className="space-y-2.5 animate-pulse">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/70 flex items-center justify-between gap-3"
          >
            <div className="space-y-2 flex-1">
              <div className="h-3.5 w-48 rounded bg-zinc-800" />
              <div className="h-3 w-32 rounded bg-zinc-800/70" />
            </div>
            <div className="space-y-1.5 text-right">
              <div className="h-4 w-24 rounded bg-zinc-800 ml-auto" />
              <div className="h-4 w-16 rounded-full bg-zinc-800/70 ml-auto" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (transaksi.length === 0) {
    return (
      <div className="py-12 px-4 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-zinc-950 border border-zinc-800 text-zinc-500 flex items-center justify-center mx-auto">
          <Clock className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm font-semibold text-zinc-200">
            {hasActiveFilter
              ? "Tidak ada transaksi yang sesuai filter"
              : "Belum ada catatan transaksi"}
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            {hasActiveFilter
              ? "Coba ubah kata kunci pencarian, periode bulan, atau reset semua filter."
              : "Data transaksi yang tercatat akan muncul di sini."}
          </p>
        </div>
        {hasActiveFilter && onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 active:scale-[0.98] text-white text-xs font-bold transition duration-150 shadow-sm cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filter</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* ADMIN BATCH ACTION BAR */}
      {isAdmin && allPendingIds.length > 0 && onBatchApprove && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="text-xs text-amber-200">
            <strong>{allPendingIds.length} transaksi pending</strong> siap diverifikasi
            {validSelectedIds.length > 0 && (
              <span className="ml-1.5 text-amber-300">
                ({validSelectedIds.length} dipilih)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {validSelectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onBatchApprove(validSelectedIds);
                  setSelectedIds([]);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Setujui Terpilih ({validSelectedIds.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onBatchApprove(allPendingIds);
                setSelectedIds([]);
              }}
              className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Setujui Semua Pending ({allPendingIds.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* DESKTOP TABLE VIEW */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-800 text-[11px] font-mono font-bold text-zinc-400 uppercase tracking-wider bg-zinc-950/40">
              {isAdmin && <th className="py-3 px-3 w-8">Pilih</th>}
              <th className="py-3 px-3.5">Tanggal</th>
              <th className="py-3 px-3.5">
                {isAdmin ? "Pembayar / Anggota" : "Keterangan"}
              </th>
              <th className="py-3 px-3.5">Nominal</th>
              <th className="py-3 px-3.5">Status</th>
              <th className="py-3 px-3.5 text-right">Aksi / Bukti</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60 text-xs">
            {currentItems.map((item) => {
              const approved = isStatusApproved(item.status);
              const rejected = isStatusRejected(item.status);
              const pending = !approved && !rejected;
              const checked = validSelectedIds.includes(item.id);

              return (
                <tr
                  key={item.id}
                  className="hover:bg-zinc-800/30 transition-colors"
                >
                  {isAdmin && (
                    <td className="py-3 px-3">
                      {pending ? (
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(item.id)}
                          className="rounded border-zinc-700 bg-zinc-950 text-orange-500 cursor-pointer"
                          aria-label={`Pilih transaksi ${item.payer_name}`}
                        />
                      ) : (
                        <span className="text-zinc-700">—</span>
                      )}
                    </td>
                  )}
                  <td className="py-3 px-3.5 font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                    <div>{item.transaction_date || "-"}</div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[9px] font-sans font-bold">
                        <ArrowUpRight className="w-2.5 h-2.5" />
                        Masuk
                      </span>
                      {item.payment_method && (
                        <span className="text-[10px] text-zinc-500 uppercase">
                          {item.payment_method}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3.5 font-medium text-white max-w-xs">
                    <div className="truncate">{item.payer_name || item.keterangan || "-"}</div>
                    {rejected && item.rejection_reason && (
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-rose-300">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span className="truncate">Alasan: {item.rejection_reason}</span>
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3.5 font-mono tabular-nums font-bold text-emerald-400 whitespace-nowrap">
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
                      {onViewProof && (
                        <button
                          type="button"
                          onClick={() => onViewProof(item)}
                          className="p-1.5 px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 text-[11px] font-semibold transition flex items-center gap-1 cursor-pointer"
                          title="Lihat Bukti Transfer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Bukti</span>
                        </button>
                      )}

                      {onViewReceipt && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(item)}
                          className="p-1.5 px-2 rounded-lg bg-emerald-600/15 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 text-[11px] font-semibold transition flex items-center gap-1 cursor-pointer"
                          title="Kwitansi Digital (QR + SHA-256)"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>Kwitansi</span>
                        </button>
                      )}

                      {!isAdmin && rejected && onResubmit && (
                        <button
                          type="button"
                          onClick={() => onResubmit(item)}
                          className="p-1.5 px-2.5 rounded-lg bg-orange-600/20 hover:bg-orange-600 text-orange-300 hover:text-white border border-orange-500/30 text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                          title="Kirim ulang pembayaran ini dengan bukti baru"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Ajukan Ulang</span>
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

                      {isAdmin && onEditTransaction && (
                        <button
                          type="button"
                          onClick={() => onEditTransaction(item)}
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 transition cursor-pointer"
                          title="Edit Transaksi"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {isAdmin && onDeleteTransaction && (
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(item)}
                          className="p-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white transition cursor-pointer"
                          title="Hapus Transaksi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* MOBILE CARD VIEW - Optimized with content-visibility: auto */}
      <div className="md:hidden divide-y divide-zinc-800/80">
        {currentItems.map((item) => {
          const approved = isStatusApproved(item.status);
          const rejected = isStatusRejected(item.status);
          const pending = !approved && !rejected;
          const checked = validSelectedIds.includes(item.id);

          return (
            <div key={item.id} className="py-3.5 pl-2.5 border-l-2 border-emerald-500/50 space-y-2 cv-auto">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  {isAdmin && pending && (
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(item.id)}
                      className="mt-1 rounded border-zinc-700 bg-zinc-950 text-orange-500"
                      aria-label={`Pilih transaksi ${item.payer_name}`}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[9px] font-bold shrink-0">
                        <ArrowUpRight className="w-2.5 h-2.5" />
                        Masuk
                      </span>
                      <span className="font-semibold text-white text-xs truncate">
                        {item.payer_name || item.keterangan || "-"}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono tabular-nums mt-1 flex items-center gap-2">
                      <span>{item.transaction_date || "-"}</span>
                      {item.payment_method && (
                        <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-300 text-[9px]">
                          {item.payment_method}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="font-mono tabular-nums font-bold text-emerald-400 text-xs shrink-0">
                  +Rp {formatRupiah(item.amount || item.jumlah)}
                </div>
              </div>

              {rejected && item.rejection_reason && (
                <div className="px-2.5 py-1.5 rounded-lg bg-rose-950/50 border border-rose-800/60 text-[11px] text-rose-200 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <span>Ditolak: {item.rejection_reason}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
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

                <div className="flex items-center gap-1.5 flex-wrap">
                  {onViewProof && (
                    <button
                      type="button"
                      onClick={() => onViewProof(item)}
                      className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 border border-zinc-700 text-[11px] font-semibold flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Bukti</span>
                    </button>
                  )}

                  {onViewReceipt && (
                    <button
                      type="button"
                      onClick={() => onViewReceipt(item)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold flex items-center gap-1"
                    >
                      <QrCode className="w-3 h-3" />
                      <span>Kwitansi</span>
                    </button>
                  )}

                  {!isAdmin && rejected && onResubmit && (
                    <button
                      type="button"
                      onClick={() => onResubmit(item)}
                      className="px-2.5 py-1 rounded-lg bg-orange-600/20 text-orange-300 border border-orange-500/30 text-[11px] font-bold flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Ajukan Ulang</span>
                    </button>
                  )}

                  {isAdmin && pending && (
                    <>
                      <button
                        type="button"
                        onClick={() => onApprove(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => onReject(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                      >
                        Tolak
                      </button>
                    </>
                  )}

                  {isAdmin && onEditTransaction && (
                    <button
                      type="button"
                      onClick={() => onEditTransaction(item)}
                      className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300 border border-zinc-700"
                      aria-label="Edit transaksi"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {isAdmin && onDeleteTransaction && (
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(item)}
                      className="p-1.5 rounded-lg bg-rose-600/15 text-rose-300 border border-rose-500/30"
                      aria-label="Hapus transaksi"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
            Hal <strong className="text-white">{safePage}</strong> /{" "}
            <strong className="text-white">{totalPages}</strong> (
            {transaksi.length} data)
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => handlePageChange(safePage - 1)}
              className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white disabled:opacity-40 transition cursor-pointer"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={safePage === totalPages}
              onClick={() => handlePageChange(safePage + 1)}
              className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white disabled:opacity-40 transition cursor-pointer"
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

export default memo(TransactionTable);
