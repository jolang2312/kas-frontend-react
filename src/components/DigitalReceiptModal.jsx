import React, { useEffect, useState } from "react";
import { X, Download, Copy, Check, QrCode, ShieldCheck } from "lucide-react";
import { generateKasPdfAndHash, generateReceiptQrSvg } from "../utils/rustEngine";
import { formatRupiah, formatStatusLabel } from "../utils/formatters";

export default function DigitalReceiptModal({ transaction, onClose, onShowToast }) {
  const [qrSvg, setQrSvg] = useState("");
  const [sha256, setSha256] = useState("");
  const [pdfBytes, setPdfBytes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    if (!transaction) return undefined;
    let cancelled = false;

    const buildReceipt = async () => {
      setLoading(true);
      try {
        const amount = parseInt(transaction.amount || transaction.jumlah || 0, 10) || 0;
        const payload = {
          title: `KWITANSI SETORAN KAS #${transaction.id || "-"}`,
          org_name: "SOUTHERN BASE - MANAJEMEN KAS",
          periode: transaction.transaction_date || "-",
          printed_at: new Date().toLocaleDateString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
          printed_by: transaction.officer_name || "Sistem Southern Kas",
          total_in: amount,
          total_out: 0,
          saldo_bersih: amount,
          receipt_code: `SB-${transaction.id || "0"}`,
          rows: [
            {
              date: String(transaction.transaction_date || "-").slice(0, 10),
              description: transaction.payer_name || transaction.keterangan || "-",
              amount,
              status: formatStatusLabel(transaction.status),
              method: transaction.payment_method || "DANA",
              kind: "income",
            },
          ],
        };

        const pdfRes = await generateKasPdfAndHash(payload);
        if (cancelled) return;
        setPdfBytes(pdfRes.pdfBytes);
        setSha256(pdfRes.sha256);

        const qrContent = JSON.stringify({
          app: "SouthernKas",
          tx_id: transaction.id,
          payer: transaction.payer_name || transaction.keterangan || "-",
          amount,
          date: transaction.transaction_date || "-",
          sha256: pdfRes.sha256.slice(0, 16),
        });
        const qrRes = await generateReceiptQrSvg(qrContent);
        if (!cancelled) setQrSvg(qrRes.svg);
      } catch (err) {
        if (!cancelled) {
          console.error("Gagal membuat kwitansi digital:", err);
          onShowToast?.("Gagal memuat kwitansi digital: " + err.message, "error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    buildReceipt();

    const handleEsc = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      cancelled = true;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [transaction, onClose, onShowToast]);

  if (!transaction) return null;

  const amount = parseInt(transaction.amount || transaction.jumlah || 0, 10) || 0;

  const handleDownloadPdf = () => {
    if (!pdfBytes) return;
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Kwitansi_SouthernKas_${transaction.id || Date.now()}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast?.("Kwitansi PDF berhasil diunduh!", "success");
  };

  const handleCopyHash = async () => {
    if (!sha256) return;
    try {
      await navigator.clipboard.writeText(sha256);
      setCopiedHash(true);
      onShowToast?.("Kode verifikasi SHA-256 disalin!", "success");
      setTimeout(() => setCopiedHash(false), 2500);
    } catch {
      onShowToast?.("Gagal menyalin kode verifikasi.", "error");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kwitansi Digital Southern Kas"
      onClick={onClose}
      className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-fade-up"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden"
      >
        <div className="h-[2px] bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />
        <div className="p-4 flex items-center justify-between border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400">
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-white">Kwitansi Digital Resmi</h4>
              <span className="text-[10px] font-mono text-zinc-400">
                ID Transaksi #{transaction.id || "-"} • Segel Rust SHA-256
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kwitansi"
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white active:scale-[0.98] transition duration-150 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {loading ? (
            <div className="py-10 flex flex-col items-center gap-3 animate-pulse">
              <div className="w-44 h-44 rounded-xl bg-zinc-800" />
              <div className="h-4 w-48 rounded bg-zinc-800" />
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center">
                {qrSvg && (
                  <div
                    className="w-44 h-44 p-2.5 rounded-xl bg-white border border-zinc-700 shadow-lg"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                )}
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] text-emerald-400 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" /> Terverifikasi Integritas SHA-256
                </span>
              </div>

              <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">Pembayar</span>
                  <span className="font-bold text-white text-right truncate max-w-[210px]">
                    {transaction.payer_name || transaction.keterangan || "-"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">Nominal</span>
                  <span className="font-mono tabular-nums font-extrabold text-emerald-400">
                    +Rp {formatRupiah(amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">Tanggal / Metode</span>
                  <span className="font-mono text-zinc-200">
                    {transaction.transaction_date || "-"} • {transaction.payment_method || "DANA"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">Status</span>
                  <span className="font-bold text-zinc-200">
                    {formatStatusLabel(transaction.status)}
                  </span>
                </div>
              </div>

              {sha256 && (
                <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase text-zinc-400">
                      Kode Verifikasi SHA-256
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyHash}
                      className="text-[10px] font-bold text-orange-400 hover:text-orange-300 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedHash ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedHash ? "Disalin" : "Salin Kode"}</span>
                    </button>
                  </div>
                  <div className="font-mono text-[10px] text-zinc-300 break-all select-all">
                    {sha256}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={!pdfBytes}
                onClick={handleDownloadPdf}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 active:scale-[0.98] text-white font-bold text-xs transition duration-150 shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Unduh Kwitansi PDF</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
