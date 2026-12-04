import React, { useState } from "react";
import { Edit2, X, Check } from "lucide-react";

export default function EditTransactionModal({ transaction, onSave, onClose, loading = false }) {
  const [payerName, setPayerName] = useState(transaction?.payer_name || "");
  const [amount, setAmount] = useState(String(transaction?.amount || transaction?.jumlah || 20000));
  const [transactionDate, setTransactionDate] = useState(
    String(transaction?.transaction_date || "").slice(0, 10)
  );
  const [paymentMethod, setPaymentMethod] = useState(transaction?.payment_method || "DANA");

  if (!transaction) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numeric = parseInt(amount, 10) || 0;
    if (!payerName.trim() || numeric < 1000) return;

    await onSave(transaction.id, {
      payer_name: payerName.trim(),
      amount: numeric,
      transaction_date: transactionDate || new Date().toISOString().split("T")[0],
      payment_method: paymentMethod,
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/80 md:backdrop-blur-sm z-[99999] flex items-center justify-center p-4 animate-fade-up"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-zinc-900 border border-zinc-700/80 rounded-2xl p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Edit2 className="w-4 h-4 text-orange-400" />
            <h4 className="text-sm font-bold text-white">Edit Data Transaksi</h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
              Pembayar / Keterangan
            </label>
            <input
              type="text"
              required
              value={payerName}
              onChange={(e) => setPayerName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Nominal (Rp)
              </label>
              <input
                type="number"
                min="10000"
                step="1000"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs font-mono text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Metode
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white outline-none"
              >
                <option value="DANA">DANA</option>
                <option value="QRIS">QRIS</option>
                <option value="Transfer Bank">Transfer Bank</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
              Tanggal Transaksi
            </label>
            <input
              type="date"
              required
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
