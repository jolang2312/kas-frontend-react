import React from "react";
import { FileText, X, Download } from "lucide-react";

export default function ProofModal({ proof, onClose }) {
  if (!proof) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[99999] flex items-center justify-center p-3 sm:p-6 animate-fade-up"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-zinc-900 border border-zinc-700/70 rounded-2xl p-4 sm:p-6 shadow-2xl relative flex flex-col max-h-[90vh]"
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-orange-400" />
            <h4 className="text-sm font-bold text-white tracking-wide">
              Bukti Transfer
            </h4>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white transition p-1.5 rounded-lg hover:bg-zinc-800"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 flex-1 flex items-center justify-center p-2 min-h-[220px]">
          <img
            src={proof}
            alt="Bukti Transfer"
            className="max-h-[60vh] w-auto max-w-full object-contain rounded-lg"
          />
        </div>

        <div className="flex items-center gap-2.5 mt-4">
          <a
            href={proof}
            download="bukti-transfer.jpg"
            className="flex-1 py-2.5 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition border border-zinc-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Gambar</span>
          </a>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 px-3 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-orange-950/40"
          >
            Tutup Pratinjau
          </button>
        </div>
      </div>
    </div>
  );
}
