import React, { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";
import qrisImg from "../assets/qris.jpeg";
import { formatRupiah, getCurrentMonthLabel } from "../utils/formatters";
import { compressReceiptPhoto } from "../utils/rustEngine";
import { buildTxLockKey, saveTxRateLock } from "../utils/kasSettings";
import {
  Check,
  Copy,
  Eye,
  X,
  Download,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Send,
  Sparkles,
} from "lucide-react";

const RECEIPTS_BUCKET = "receipts";

export default function InputForm({
  weeklyRate = 20000,
  onSuccess,
  onShowToast,
  prefillData,
  onClearPrefill,
}) {
  const safeRate = Number(weeklyRate) > 0 ? Math.max(1000, parseInt(weeklyRate, 10) || 20000) : 20000;
  const [nominal, setNominal] = useState(() =>
    prefillData?.amount ? String(prefillData.amount) : String(safeRate)
  );
  const [keterangan, setKeterangan] = useState(() => prefillData?.keterangan || "");
  const [paymentMethod, setPaymentMethod] = useState(
    () => prefillData?.payment_method || "DANA"
  );
  const [transactionDate, setTransactionDate] = useState(
    () => prefillData?.date || new Date().toISOString().split("T")[0]
  );
  const [buktiFile, setBuktiFile] = useState(null);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showZoom, setShowZoom] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [chipMode, setChipMode] = useState("set"); // "set" | "add"

  const nomorDana = "083153755970";
  const namaPemilik = "Santio Aril";
  const currentMonthLabel = getCurrentMonthLabel();

  // Clean up object URL to prevent memory leaks on mobile
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleCopyNomor = () => {
    navigator.clipboard.writeText(nomorDana);
    setCopied(true);
    if (onShowToast) onShowToast("Nomor DANA berhasil disalin!", "success");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNominalChange = (e) => {
    let raw = e.target.value.replace(/[^0-9]/g, "");
    if (raw.startsWith("0")) raw = raw.substring(1);
    setNominal(raw);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("File harus berupa gambar (JPG, PNG, atau WEBP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg("Ukuran file terlalu besar (maksimal 10MB).");
      return;
    }
    setErrorMsg("");
    setBuktiFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  };

  const handleLanjutKonfirmasi = (e) => {
    e.preventDefault();
    setErrorMsg("");

    const numericAmount = parseInt(nominal, 10) || 0;
    if (numericAmount < 5000) {
      setErrorMsg("Minimal pembayaran kas adalah Rp 5.000.");
      return;
    }

    if (numericAmount % 1000 !== 0) {
      setErrorMsg("Nominal harus dalam kelipatan Rp 1.000 (Contoh: 15000, 20000).");
      return;
    }

    if (!buktiFile) {
      setErrorMsg("Wajib melampirkan foto bukti transfer untuk verifikasi.");
      return;
    }

    setStep(2);
  };

  const handleSimpanTransaksi = async () => {
    if (loading) return;
    setLoading(true);
    setErrorMsg("");

    try {
      let savedUser = {};
      try {
        savedUser = JSON.parse(sessionStorage.getItem("user") || "{}") || {};
      } catch {
        savedUser = {};
      }
      const currentUserName = savedUser?.name || "Anggota";
      const numericAmount = parseInt(nominal, 10) || 0;

      if (numericAmount <= 0) throw new Error("Nominal tidak valid.");

      const txDate = transactionDate || new Date().toISOString().split("T")[0];
      const safeSlug =
        currentUserName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "anggota";

      // 1. Kompres gambar di sisi klien via Rust WASM lalu upload ke Supabase Storage
      const compressed = await compressReceiptPhoto(buktiFile, 960, 75);
      const storagePath = `${txDate}/${Date.now()}-${safeSlug}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from(RECEIPTS_BUCKET)
        .upload(storagePath, compressed.blob, {
          contentType: "image/jpeg",
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(
          `Gagal mengunggah bukti ke Storage (${uploadError.message}). Pastikan bucket "${RECEIPTS_BUCKET}" sudah dibuat di Supabase.`
        );
      }

      const { data: publicData } = supabase.storage
        .from(RECEIPTS_BUCKET)
        .getPublicUrl(storagePath);

      const receiptPublicUrl = publicData?.publicUrl || storagePath;

      const finalPayerName = keterangan.trim()
        ? `${currentUserName} - ${keterangan.trim()}`
        : currentUserName;

      // Historical Rate Lock: kunci jumlah minggu terbayar & tarif aktif saat transaksi dibuat
      const lockedWeeksCovered = Math.floor(numericAmount / safeRate);
      const baseRecord = {
        payer_name: finalPayerName,
        amount: numericAmount,
        payment_method: paymentMethod,
        transaction_type: "income",
        transaction_date: txDate,
        officer_name: currentUserName,
        status: "pending",
        description: receiptPublicUrl,
      };

      // 2. Simpan ke database (sertakan weeks_covered & applied_rate dengan fallback jika kolom belum dimigrasi)
      let { data: insertedRows, error } = await supabase
        .from("transactions")
        .insert([
          {
            ...baseRecord,
            weeks_covered: lockedWeeksCovered,
            applied_rate: safeRate,
          },
        ])
        .select("id");

      if (error && /weeks_covered|applied_rate/i.test(String(error.message || ""))) {
        const fb = await supabase
          .from("transactions")
          .insert([baseRecord])
          .select("id");
        insertedRows = fb.data;
        error = fb.error;
      }

      if (error) throw error;

      const lockInfo = { weeks_covered: lockedWeeksCovered, applied_rate: safeRate };
      if (insertedRows?.[0]?.id) {
        saveTxRateLock(insertedRows[0].id, lockInfo);
      }
      saveTxRateLock(buildTxLockKey(baseRecord), lockInfo);

      if (onShowToast) {
        onShowToast(
          `Pembayaran Rp ${formatRupiah(numericAmount)} (${lockedWeeksCovered} minggu) berhasil dikirim! Menunggu verifikasi admin.`,
          "success"
        );
      }

      // Reset form
      setKeterangan("");
      setNominal(String(safeRate));
      setTransactionDate(new Date().toISOString().split("T")[0]);
      setBuktiFile(null);
      setPreviewUrl(null);
      setStep(1);
      if (onClearPrefill) onClearPrefill();

      if (onSuccess) onSuccess();
    } catch (err) {
      console.error("Gagal simpan transaksi:", err);
      setErrorMsg(err.message || "Gagal mengirim data. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Zoom QRIS Modal */}
      {showZoom && !imgError && (
        <div
          onClick={() => setShowZoom(false)}
          className="fixed inset-0 bg-black/85 md:backdrop-blur-sm z-[99999] flex items-center justify-center p-4 animate-fade-up"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-zinc-900 border border-zinc-700 rounded-2xl p-5 shadow-2xl text-center"
          >
            <div className="flex justify-between items-center mb-3">
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                Scan QRIS DANA
              </span>
              <button
                type="button"
                onClick={() => setShowZoom(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-white p-3 rounded-xl overflow-hidden shadow-inner">
              <img
                src={qrisImg}
                alt="QRIS DANA"
                decoding="async"
                className="w-full h-auto object-contain max-h-[55vh] mx-auto rounded-lg"
              />
            </div>
            <div className="flex gap-2 mt-4">
              <a
                href={qrisImg}
                download="QRIS_DANA_Santio_Aril.jpeg"
                className="flex-1 py-2 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition border border-zinc-700"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh</span>
              </a>
              <button
                type="button"
                onClick={() => setShowZoom(false)}
                className="flex-1 py-2 px-3 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {prefillData && (
        <div className="mb-3 p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-between gap-2 text-[11px] text-orange-200">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            {prefillData.source === "mas-yud"
              ? "Data diisi otomatis oleh Mas Yud dari struk. Tinggal lampirkan foto bukti & kirim!"
              : "Mengajukan ulang pembayaran. Silakan unggah bukti terbaru."}
          </span>
          {onClearPrefill && (
            <button
              type="button"
              onClick={onClearPrefill}
              className="text-orange-400 hover:text-white font-bold px-1.5 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      )}

      {step === 1 ? (
        <div>
          <p className="text-xs text-zinc-400 mb-3">
            Transfer kas melalui QRIS DANA atau transfer nomor DANA di bawah:
          </p>

          {/* QRIS & Rekening Info Box */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-zinc-950/90 border border-zinc-800 text-center mb-4">
            {!imgError ? (
              <div
                onClick={() => setShowZoom(true)}
                className="cursor-pointer relative inline-block group"
                title="Klik untuk memperbesar QRIS"
              >
                <img
                  src={qrisImg}
                  alt="QRIS DANA"
                  decoding="async"
                  onError={() => setImgError(true)}
                  className="w-40 sm:w-44 h-auto mx-auto rounded-lg bg-white p-1.5 shadow-sm transition-transform duration-200 group-hover:scale-[1.02]"
                />
                <span className="absolute bottom-2 right-2 bg-black/80 text-white px-2 py-0.5 rounded text-[10px] font-medium flex items-center gap-1">
                  <Eye className="w-3 h-3" /> Perbesar
                </span>
              </div>
            ) : (
              <div className="py-6 text-zinc-400 text-xs">
                QRIS DANA siap dipindai
              </div>
            )}

            <div className="mt-3 pt-3 border-t border-zinc-800/80">
              <div className="text-xs font-bold text-orange-400">
                Transfer DANA a.n. {namaPemilik}
              </div>
              <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800">
                <span className="font-mono text-xs sm:text-sm font-bold text-zinc-100">
                  {nomorDana}
                </span>
                <button
                  type="button"
                  onClick={handleCopyNomor}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition cursor-pointer ${
                    copied
                      ? "bg-emerald-600 text-white"
                      : "bg-orange-600 hover:bg-orange-500 text-white"
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3" /> Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" /> Salin
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 p-3 mb-3.5 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Pintasan Rapel Mingguan + Nominal Cepat */}
          <div className="mb-3.5 space-y-2.5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                  Bayar Sekaligus (Rapel • Rp {formatRupiah(safeRate)}/mgg)
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 4, 5].map((weeks) => {
                  const total = weeks * safeRate;
                  const isActiveRapel = Number(nominal) === total;
                  return (
                    <button
                      key={weeks}
                      type="button"
                      onClick={() => {
                        setNominal(String(total));
                        if (!keterangan.trim()) {
                          setKeterangan(`Rapel ${weeks} Minggu`);
                        }
                      }}
                      className={`py-2 px-1.5 rounded-xl text-[11px] font-bold transition duration-150 active:scale-[0.98] border cursor-pointer text-center ${
                        isActiveRapel
                          ? "bg-emerald-600 text-white border-emerald-500 shadow-sm"
                          : "bg-zinc-950 text-zinc-200 hover:text-white border-zinc-800 hover:border-zinc-700"
                      }`}
                    >
                      <div>{weeks} Mgg</div>
                      <div className="text-[9px] font-mono tabular-nums opacity-80">
                        Rp {formatRupiah(total)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-bold">
                Nominal Cepat
              </span>
              <div className="inline-flex rounded-lg bg-zinc-950 border border-zinc-800 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setChipMode("set")}
                  className={`px-2 py-0.5 rounded-md transition duration-150 cursor-pointer ${
                    chipMode === "set" ? "bg-orange-600 text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Isi
                </button>
                <button
                  type="button"
                  onClick={() => setChipMode("add")}
                  className={`px-2 py-0.5 rounded-md transition duration-150 cursor-pointer ${
                    chipMode === "add" ? "bg-orange-600 text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  + Tambah
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[5000, 10000, 20000, 50000, 100000].map((val) => {
                const isSelected = chipMode === "set" && Number(nominal) === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      if (chipMode === "add") {
                        const current = parseInt(nominal, 10) || 0;
                        setNominal(String(current + val));
                      } else {
                        setNominal(String(val));
                      }
                    }}
                    className={`flex-1 min-w-[92px] py-2 px-2.5 rounded-xl text-xs font-bold font-mono tabular-nums transition duration-150 active:scale-[0.98] border cursor-pointer ${
                      isSelected
                        ? "bg-orange-600 text-white border-orange-500 shadow-md shadow-orange-950/30"
                        : "bg-zinc-950 text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    {chipMode === "add" ? `+` : ""}Rp {formatRupiah(val)}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleLanjutKonfirmasi} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Nominal Transfer (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={nominal}
                  onChange={handleNominalChange}
                  required
                  placeholder="Contoh: 20000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-sm font-mono tabular-nums font-bold text-white outline-none transition"
                />
                {(parseInt(nominal, 10) || 0) > 0 && (
                  <p className="mt-1 text-[11px] text-emerald-400 font-medium tabular-nums">
                    Setara{" "}
                    <strong>{Math.floor((parseInt(nominal, 10) || 0) / safeRate)} minggu</strong>{" "}
                    iuran (tarif Rp {formatRupiah(safeRate)}/minggu)
                    {(parseInt(nominal, 10) || 0) % safeRate > 0 && (
                      <span className="text-amber-300">
                        {" "}
                        • sisa deposit Rp {formatRupiah((parseInt(nominal, 10) || 0) % safeRate)}
                      </span>
                    )}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Metode Transfer
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs font-semibold text-white outline-none transition"
                >
                  <option value="DANA">DANA Transfer</option>
                  <option value="QRIS">QRIS DANA</option>
                  <option value="Transfer Bank">Transfer Bank / Lainnya</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Tanggal Transfer
                </label>
                <input
                  type="date"
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white outline-none transition"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Keterangan (Opsional)
                  </label>
                  <button
                    type="button"
                    onClick={() => setKeterangan(`Kas ${currentMonthLabel}`)}
                    className="text-[10px] text-orange-400 hover:underline font-semibold cursor-pointer"
                  >
                    + {currentMonthLabel}
                  </button>
                </div>
                <input
                  type="text"
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder={`Contoh: Kas ${currentMonthLabel}`}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Unggah Bukti Transfer
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                required
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-400 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-zinc-800 file:text-zinc-200 hover:file:bg-zinc-700 cursor-pointer"
              />
              {previewUrl && (
                <div className="mt-2 flex items-center gap-2.5 p-2 rounded-xl bg-zinc-950 border border-zinc-800">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    decoding="async"
                    className="w-10 h-10 object-cover rounded-lg border border-zinc-700"
                  />
                  <span className="text-[11px] text-emerald-400 font-medium truncate flex-1">
                    ✓ {buktiFile?.name || "Gambar bukti siap"}
                  </span>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 active:scale-[0.98] text-white font-bold text-xs uppercase tracking-wider transition duration-150 shadow-lg shadow-orange-950/40 flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              <span>Lanjut Konfirmasi</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        /* Step 2: Konfirmasi */
        <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 animate-fade-up">
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
            Periksa Rincian Sebelum Kirim
          </h4>

          {errorMsg && (
            <div className="flex items-center gap-2 p-3 mb-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-2 text-xs divide-y divide-zinc-800/80">
            <div className="flex justify-between py-1.5">
              <span className="text-zinc-400">Nominal Kas:</span>
              <span className="font-mono font-bold text-emerald-400 text-sm">
                Rp {formatRupiah(nominal)}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-zinc-400">Tanggal:</span>
              <span className="font-mono text-zinc-200">{transactionDate}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-zinc-400">Metode:</span>
              <span className="font-semibold text-zinc-200">{paymentMethod}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-zinc-400">Keterangan:</span>
              <span className="font-semibold text-white">
                {keterangan.trim() || "-"}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-zinc-400">Bukti Transfer:</span>
              <span className="text-zinc-300 truncate max-w-[180px]">
                {buktiFile?.name || "-"}
              </span>
            </div>
          </div>

          <div className="p-3 my-3.5 rounded-xl bg-orange-500/10 border border-orange-500/20 text-[11px] text-orange-200">
            Bukti transfer akan diunggah ke Storage aman dengan status <b>Menunggu Verifikasi</b>.
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setStep(1);
              }}
              className="flex-1 py-2.5 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition border border-zinc-700 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleSimpanTransaksi}
              className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-bold transition duration-150 shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{loading ? "Mengunggah..." : "Kirim Sekarang"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
