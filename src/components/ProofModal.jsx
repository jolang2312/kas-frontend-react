import React, { useState, useEffect } from "react";
import { FileText, X, Download, RefreshCw, AlertCircle } from "lucide-react";
import { supabase } from "../supabaseClient";
import { formatRupiah } from "../utils/formatters";

/**
 * Lazy-loading Proof Modal:
 * - Accepts either a direct URL/Base64 string OR a transaction object { id, payer_name, amount, transaction_date, description }.
 * - Fetches `description` column on-demand by transaction ID only if not already loaded (for legacy Base64 or Storage URL).
 */
export default function ProofModal({ proof, onClose }) {
  const [imageSrc, setImageSrc] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    const clear = () => {
      if (cancelled) return;
      setImageSrc("");
      setErrorMsg("");
      setLoading(false);
    };

    if (!proof) {
      Promise.resolve().then(clear);
      return () => {
        cancelled = true;
      };
    }

    // String passed directly
    if (typeof proof === "string") {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setImageSrc(proof);
        setErrorMsg("");
        setLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    // Transaction object with pre-attached URL/image
    if (proof.description && (proof.description.startsWith("http") || proof.description.startsWith("data:image"))) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setImageSrc(proof.description);
        setErrorMsg("");
        setLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    // Lazy-load description column by ID so initial list stays ultra-fast
    const loadProof = async () => {
      setLoading(true);
      setErrorMsg("");
      setImageSrc("");
      try {
        const { data, error } = await supabase
          .from("transactions")
          .select("description")
          .eq("id", proof.id)
          .maybeSingle();

        if (cancelled) return;
        if (error) throw error;

        const src = data?.description || "";
        if (!src || (!src.startsWith("http") && !src.startsWith("data:image"))) {
          setErrorMsg("Transaksi ini tidak memiliki lampiran gambar bukti transfer.");
        } else {
          setImageSrc(src);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg("Gagal memuat gambar bukti: " + (err.message || "Coba lagi."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadProof();
    return () => {
      cancelled = true;
    };
  }, [proof]);

  if (!proof) return null;

  const isObj = typeof proof === "object";

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/85 md:backdrop-blur-sm z-[99999] flex items-center justify-center p-3 sm:p-6 animate-fade-up"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-zinc-900 border border-zinc-700/70 rounded-2xl p-4 sm:p-6 shadow-2xl relative flex flex-col max-h-[90vh]"
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-orange-400 shrink-0" />
              <h4 className="text-sm font-bold text-white tracking-wide truncate">
                Bukti Transfer
              </h4>
            </div>
            {isObj && (
              <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                {proof.payer_name || "-"} • Rp {formatRupiah(proof.amount || proof.jumlah)} ({proof.transaction_date || "-"})
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white transition p-1.5 rounded-lg hover:bg-zinc-800 cursor-pointer shrink-0"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 flex-1 flex items-center justify-center p-2 min-h-[240px]">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-zinc-400 text-xs">
              <RefreshCw className="w-5 h-5 animate-spin text-orange-400" />
              <span>Memuat bukti transfer...</span>
            </div>
          ) : errorMsg ? (
            <div className="flex flex-col items-center gap-2 text-zinc-400 text-xs text-center px-4">
              <AlertCircle className="w-6 h-6 text-zinc-500" />
              <span>{errorMsg}</span>
            </div>
          ) : imageSrc ? (
            <img
              src={imageSrc}
              alt="Bukti Transfer"
              decoding="async"
              className="max-h-[60vh] w-auto max-w-full object-contain rounded-lg"
            />
          ) : null}
        </div>

        <div className="flex items-center gap-2.5 mt-4">
          {imageSrc && (
            <a
              href={imageSrc}
              target="_blank"
              rel="noopener noreferrer"
              download="bukti-transfer.jpg"
              className="flex-1 py-2.5 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition border border-zinc-700"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh / Buka</span>
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-3 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-orange-950/40 cursor-pointer"
          >
            Tutup Pratinjau
          </button>
        </div>
      </div>
    </div>
  );
}
