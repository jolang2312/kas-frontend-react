import React, { useEffect, useState, memo } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileSearch,
  ImageUp,
  SearchCheck,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import {
  auditKasAnalytics,
  createSignedBackup,
  generateKasPdfAndHash,
  verifySignedBackup,
} from "../utils/rustEngine";
import { formatRupiah, formatStatusLabel } from "../utils/formatters";

function KasAuditCard({
  isAdmin = false,
  user,
  transaksi = [],
  filteredTransaksi = [],
  filteredKasKeluar = [],
  kasKeluar = [],
  members = [],
  weeklyRate = 20000,
  elapsedWeeks = 4,
  periodeLabel = "Semua Periode",
  filteredTotalIn = 0,
  filteredTotalOut = 0,
  filteredSaldoBersih = 0,
  onShowToast,
}) {
  const [audit, setAudit] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);

  // Cek Kode Kwitansi Modal
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyInput, setVerifyInput] = useState("");
  const [verifyResult, setVerifyResult] = useState(null);
  const [scanningQr, setScanningQr] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await auditKasAnalytics(transaksi, {
          members,
          expenses: kasKeluar,
          weekly_rate: weeklyRate,
          elapsed_weeks: elapsedWeeks,
        });
        if (!cancelled) setAudit(res);
      } catch (err) {
        console.warn("Audit kas gagal:", err);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [transaksi, members, kasKeluar, weeklyRate, elapsedWeeks]);

  const handleDownloadRustPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      const rows = [];
      filteredTransaksi.forEach((t) => {
        rows.push({
          date: String(t.transaction_date || "-").slice(0, 10),
          description: t.payer_name || t.keterangan || "-",
          amount: parseInt(t.amount || t.jumlah || 0, 10) || 0,
          status: formatStatusLabel(t.status),
          method: t.payment_method || "DANA",
          kind: "income",
        });
      });
      filteredKasKeluar.forEach((k) => {
        rows.push({
          date: String(k.expense_date || "-").slice(0, 10),
          description: k.title || "Pengeluaran",
          amount: parseInt(k.amount || 0, 10) || 0,
          status: "Keluar",
          method: "KAS",
          kind: "expense",
        });
      });
      rows.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));

      const { pdfBytes, sha256 } = await generateKasPdfAndHash({
        title: "LAPORAN KAS SOUTHERN BASE",
        org_name: "SOUTHERN BASE - MANAJEMEN KAS",
        periode: periodeLabel,
        printed_at: new Date().toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        printed_by: user?.name || (isAdmin ? "Admin" : "Anggota"),
        total_in: filteredTotalIn,
        total_out: filteredTotalOut,
        saldo_bersih: filteredSaldoBersih,
        rows,
      });

      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Laporan_Kas_SouthernKas_${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      onShowToast?.(`PDF tersegel SHA-256 (${sha256.slice(0, 10)}...) berhasil diunduh!`, "success");
    } catch (err) {
      onShowToast?.("Gagal membuat PDF: " + err.message, "error");
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadBackup = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      const snapshot = {
        exported_at: new Date().toISOString(),
        exported_by: user?.name || "Admin",
        weekly_rate: weeklyRate,
        members: members.map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          role: m.role,
          phone: m.phone || "",
          division: m.division || "",
          avatar_url: m.avatar_url || "",
        })),
        transactions: transaksi,
        expenses: kasKeluar,
      };
      const { json } = await createSignedBackup(snapshot);
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Backup_SouthernKas_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onShowToast?.("Backup JSON tersegel SHA-256 berhasil diunduh!", "success");
    } catch (err) {
      onShowToast?.("Gagal membuat backup: " + err.message, "error");
    } finally {
      setBackupBusy(false);
    }
  };

  const handleVerifyBackupFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const valid = await verifySignedBackup(text);
      if (valid) {
        onShowToast?.("File backup VALID dan belum dimodifikasi (SHA-256 cocok).", "success");
      } else {
        onShowToast?.("File backup TIDAK VALID atau telah diubah!", "error");
      }
    } catch {
      onShowToast?.("Gagal membaca file backup JSON.", "error");
    }
  };

  const runReceiptVerification = async (rawQuery) => {
    const cleaned = String(rawQuery || "").trim();
    if (!cleaned) return;

    let searchHash = cleaned.toLowerCase();
    let txIdHint = null;
    try {
      const parsed = JSON.parse(cleaned);
      if (parsed?.sha256) searchHash = String(parsed.sha256).toLowerCase();
      if (parsed?.tx_id) txIdHint = parsed.tx_id;
    } catch {
      // plain SHA-256 or tx id
    }

    // Check against transactions by computing PDF seal or matching ID/prefix
    const candidates = txIdHint
      ? transaksi.filter((t) => String(t.id) === String(txIdHint))
      : transaksi;

    let matchedTx = null;
    let matchedHash = "";

    for (const tx of candidates) {
      const amount = parseInt(tx.amount || tx.jumlah || 0, 10) || 0;
      const payload = {
        title: `KWITANSI SETORAN KAS #${tx.id || "-"}`,
        org_name: "SOUTHERN BASE - MANAJEMEN KAS",
        periode: tx.transaction_date || "-",
        printed_at: new Date().toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        printed_by: tx.officer_name || "Sistem Southern Kas",
        total_in: amount,
        total_out: 0,
        saldo_bersih: amount,
        receipt_code: `SB-${tx.id || "0"}`,
        rows: [
          {
            date: String(tx.transaction_date || "-").slice(0, 10),
            description: tx.payer_name || tx.keterangan || "-",
            amount,
            status: formatStatusLabel(tx.status),
            method: tx.payment_method || "DANA",
            kind: "income",
          },
        ],
      };

      try {
        const res = await generateKasPdfAndHash(payload);
        if (
          res.sha256.toLowerCase() === searchHash ||
          res.sha256.toLowerCase().startsWith(searchHash) ||
          (txIdHint && String(tx.id) === String(txIdHint))
        ) {
          matchedTx = tx;
          matchedHash = res.sha256;
          break;
        }
      } catch {
        // continue checking
      }
    }

    if (matchedTx) {
      setVerifyResult({
        valid: true,
        tx: matchedTx,
        sha256: matchedHash,
      });
    } else {
      setVerifyResult({ valid: false });
    }
  };

  const handleQrImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (typeof window === "undefined" || !("BarcodeDetector" in window)) {
      onShowToast?.(
        "Browser belum mendukung scan gambar QR otomatis. Silakan tempel kode SHA-256 secara manual.",
        "info"
      );
      return;
    }

    setScanningQr(true);
    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      bitmap.close?.();
      if (!codes || codes.length === 0) {
        onShowToast?.("QR Code tidak terbaca di gambar. Coba foto lebih jelas atau tempel kode SHA-256.", "error");
        return;
      }
      const rawValue = codes[0].rawValue || "";
      setVerifyInput(rawValue);
      await runReceiptVerification(rawValue);
    } catch {
      onShowToast?.(
        "Gagal memindai QR gambar. Gunakan input teks kode SHA-256 di bawah.",
        "info"
      );
    } finally {
      setScanningQr(false);
    }
  };

  return (
    <>
      <section
        aria-label="Audit & Ketahanan Kas"
        className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-orange-500/15 text-orange-400 border border-orange-500/25">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide flex items-center gap-2">
                <span>Audit & Ketahanan Kas</span>
                <span className="px-1.5 py-0.2 rounded bg-zinc-800 border border-zinc-700 text-[9px] font-mono text-orange-300 uppercase">
                  Rust WASM
                </span>
              </h3>
              <p className="text-[11px] text-zinc-400">
                Estimasi runway, kepatuhan iuran mingguan, laporan PDF SHA-256 & backup
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              disabled={pdfBusy}
              onClick={handleDownloadRustPdf}
              className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 active:scale-[0.98] text-white text-xs font-bold transition duration-150 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{pdfBusy ? "Membuat PDF..." : "Unduh Laporan PDF"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setVerifyResult(null);
                setShowVerifyModal(true);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-[0.98] text-zinc-200 border border-zinc-700 text-xs font-semibold transition duration-150 flex items-center gap-1.5 cursor-pointer"
            >
              <SearchCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Cek Kode Kwitansi</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                disabled={backupBusy}
                onClick={handleDownloadBackup}
                className="px-2.5 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 active:scale-[0.98] text-zinc-200 border border-zinc-800 text-xs font-semibold transition duration-150 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <DatabaseBackup className="w-3.5 h-3.5 text-cyan-400" />
                <span>{backupBusy ? "Menyegel..." : "Backup Data (JSON)"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Analytics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800">
            <span className="text-[10px] font-mono uppercase text-zinc-400 block">
              Ketahanan Saldo (Runway)
            </span>
            <div className="text-sm sm:text-base font-extrabold text-white font-mono tabular-nums mt-0.5">
              {audit
                ? audit.runway_months >= 90
                  ? "Stabil (> 90 Bln)"
                  : `${audit.runway_months} Bulan (~${audit.runway_weeks} Mgg)`
                : "Menghitung..."}
            </div>
            <span className="text-[10px] text-zinc-500 font-mono tabular-nums">
              Rata-rata keluar: Rp {formatRupiah(audit?.avg_monthly_expense || 0)}/bln
            </span>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800">
            <span className="text-[10px] font-mono uppercase text-zinc-400 block">
              Kepatuhan Iuran Mingguan
            </span>
            <div className="text-sm sm:text-base font-extrabold text-emerald-400 font-mono tabular-nums mt-0.5">
              {audit ? `${audit.overall_compliance_percent}%` : "-"}
            </div>
            <span className="text-[10px] text-zinc-500 font-mono tabular-nums">
              Tarif aktif: Rp {formatRupiah(weeklyRate)}/minggu ({elapsedWeeks} mgg berjalan)
            </span>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase text-zinc-400 block">
                Total Tunggakan Anggota
              </span>
              <div className="text-sm sm:text-base font-extrabold text-amber-300 font-mono tabular-nums mt-0.5">
                Rp {formatRupiah(audit?.total_arrears_amount || 0)}
              </div>
              <span className="text-[10px] text-zinc-500">
                {audit?.duplicate_alerts?.length
                  ? `${audit.duplicate_alerts.length} potensi duplikat`
                  : "Tidak ada duplikat terdeteksi"}
              </span>
            </div>
            {isAdmin && (
              <label
                title="Verifikasi keaslian file Backup JSON"
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-semibold text-zinc-300 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Upload className="w-3 h-3 text-cyan-400" />
                <span>Cek Backup</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleVerifyBackupFile}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Duplicate Alert Banner */}
        {audit?.duplicate_alerts?.length > 0 && (
          <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 text-xs text-amber-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold">Deteksi Potensi Transaksi Duplikat:</strong>{" "}
              {audit.duplicate_alerts
                .slice(0, 3)
                .map(
                  (d) =>
                    `${d.payer_name} (Rp ${formatRupiah(d.amount)}, ${d.date} ×${d.count})`
                )
                .join("; ")}
            </div>
          </div>
        )}
      </section>

      {/* Modal Cek Kode Kwitansi (SHA-256 & QR Image Upload) */}
      {showVerifyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Verifikasi Kode Kwitansi"
          onClick={() => setShowVerifyModal(false)}
          className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-fade-up"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden"
          >
            <div className="h-[2px] bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />
            <div className="p-4 flex items-center justify-between border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <FileSearch className="w-4 h-4 text-emerald-400" />
                <h4 className="text-sm font-extrabold text-white">Cek Kode Kwitansi Digital</h4>
              </div>
              <button
                type="button"
                onClick={() => setShowVerifyModal(false)}
                className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 text-xs">
              <p className="text-zinc-400 leading-relaxed">
                Tempel kode verifikasi <strong>SHA-256</strong> atau unggah gambar{" "}
                <strong>QR Code</strong> kwitansi untuk mencocokkan keaslian transaksi.
              </p>

              <label className="w-full py-2.5 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800/80 border border-dashed border-zinc-700 text-zinc-200 font-semibold flex items-center justify-center gap-2 cursor-pointer transition">
                <ImageUp className="w-4 h-4 text-orange-400" />
                <span>{scanningQr ? "Memindai QR Code..." : "Unggah Gambar QR Kwitansi"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleQrImageUpload}
                  className="hidden"
                />
              </label>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  placeholder="Tempel kode SHA-256 atau isi QR..."
                  className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-emerald-500 text-xs font-mono text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => runReceiptVerification(verifyInput)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-bold transition cursor-pointer"
                >
                  Cek
                </button>
              </div>

              {verifyResult && (
                <div
                  className={`p-3 rounded-xl border ${
                    verifyResult.valid
                      ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-200"
                      : "bg-rose-950/40 border-rose-500/40 text-rose-200"
                  }`}
                >
                  {verifyResult.valid ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Kwitansi Asli & Terverifikasi</span>
                      </div>
                      <div>
                        Pembayar: <strong>{verifyResult.tx.payer_name || "-"}</strong>
                      </div>
                      <div className="font-mono tabular-nums">
                        Nominal: +Rp {formatRupiah(verifyResult.tx.amount || verifyResult.tx.jumlah)} (
                        {verifyResult.tx.transaction_date})
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-mono text-emerald-400 break-all">
                        <ShieldCheck className="w-3 h-3 shrink-0" />
                        <span>{verifyResult.sha256}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="font-semibold">
                      Kode tidak ditemukan atau tidak cocok dengan riwayat transaksi saat ini.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default memo(KasAuditCard);
