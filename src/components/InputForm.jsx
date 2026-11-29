import React, { useState } from "react";
import { supabase } from "../supabaseClient";
import qrisImg from "../assets/qris.jpeg";
import { compressImage, formatRupiah } from "../utils/formatters";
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
} from "lucide-react";

export default function InputForm({ onSuccess, onShowToast }) {
  const [nominal, setNominal] = useState("20000");
  const [keterangan, setKeterangan] = useState("");
  const [buktiFile, setBuktiFile] = useState(null);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showZoom, setShowZoom] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);

  const nomorDana = "083153755970";
  const namaPemilik = "Santio Aril";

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
    if (file) {
      setBuktiFile(file);
      // Create local preview URL
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const handleLanjutKonfirmasi = (e) => {
    e.preventDefault();
    setErrorMsg("");

    const numericAmount = parseInt(nominal) || 0;
    if (numericAmount < 10000) {
      setErrorMsg("Minimal pembayaran kas adalah Rp 10.000.");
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
    setLoading(true);
    setErrorMsg("");

    try {
      const savedUser = JSON.parse(sessionStorage.getItem("user") || "{}");
      const currentUserName = savedUser.name || "Anggota";
      const numericAmount = parseInt(nominal) || 0;

      if (numericAmount <= 0) throw new Error("Nominal tidak valid.");

      // CLIENT-SIDE IMAGE COMPRESSION: Resize and compress to avoid huge memory / payload
      let base64Image = "";
      if (buktiFile) {
        base64Image = await compressImage(buktiFile, 800, 0.65);
      }

      const todayDate = new Date().toISOString().split("T")[0];
      const finalPayerName = keterangan.trim()
        ? `${currentUserName} - ${keterangan.trim()}`
        : currentUserName;

      const { error } = await supabase.from("transactions").insert([
        {
          payer_name: finalPayerName,
          amount: numericAmount,
          payment_method: "DANA",
          transaction_type: "income",
          transaction_date: todayDate,
          officer_name: currentUserName,
          status: "pending",
          description: base64Image,
        },
      ]);

      if (error) throw error;

      if (onShowToast) {
        onShowToast(
          `Pembayaran Rp ${formatRupiah(numericAmount)} berhasil dikirim! Menunggu verifikasi admin.`,
          "success"
        );
      }

      // Reset form
      setKeterangan("");
      setNominal("20000");
      setBuktiFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setStep(1);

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
          className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[99999] flex items-center justify-center p-4 animate-fade-up"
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
                onClick={() => setShowZoom(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-white p-3 rounded-xl overflow-hidden shadow-inner">
              <img
                src={qrisImg}
                alt="QRIS DANA"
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
                onClick={() => setShowZoom(false)}
                className="flex-1 py-2 px-3 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold rounded-xl transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 1 ? (
        <div>
          <p className="text-xs text-zinc-400 mb-3">
            Transfer kas melalui QRIS DANA atau transfer nomor DANA di bawah:
          </p>

          {/* QRIS & Rekening Info Box */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-zinc-950/80 border border-zinc-800 text-center mb-4">
            {!imgError ? (
              <div
                onClick={() => setShowZoom(true)}
                className="cursor-pointer relative inline-block group"
                title="Klik untuk memperbesar QRIS"
              >
                <img
                  src={qrisImg}
                  alt="QRIS DANA"
                  onError={() => setImgError(true)}
                  className="w-44 sm:w-48 h-auto mx-auto rounded-lg bg-white p-1.5 shadow-sm group-hover:scale-102 transition duration-200"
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
              <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-750">
                <span className="font-mono text-xs sm:text-sm font-bold text-zinc-100">
                  {nomorDana}
                </span>
                <button
                  type="button"
                  onClick={handleCopyNomor}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition ${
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

          {/* Quick Nominal Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3.5">
            {[20000, 25000, 50000, 100000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setNominal(String(val))}
                className={`py-2 px-2.5 rounded-xl text-xs font-bold transition border ${
                  Number(nominal) === val
                    ? "bg-orange-600 text-white border-orange-500 shadow-md shadow-orange-950/30"
                    : "bg-zinc-950 text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700"
                }`}
              >
                Rp {formatRupiah(val)}
              </button>
            ))}
          </div>

          <form onSubmit={handleLanjutKonfirmasi} className="space-y-3">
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-sm font-mono font-bold text-white outline-none transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Keterangan / Bulan Kas (Opsional)
              </label>
              <input
                type="text"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Contoh: Kas Bulan November"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Unggah Bukti Transfer
              </label>
              <div className="relative">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-400 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-zinc-800 file:text-zinc-200 hover:file:bg-zinc-700 cursor-pointer"
                />
              </div>
              {previewUrl && (
                <div className="mt-2 flex items-center gap-2 p-2 rounded-lg bg-zinc-950 border border-zinc-800">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="w-10 h-10 object-cover rounded-md"
                  />
                  <span className="text-[11px] text-emerald-400 font-medium truncate flex-1">
                    ✓ Gambar bukti dipilih
                  </span>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-orange-950/40 flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              <span>Lanjut Konfirmasi</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        /* Step 2: Konfirmasi */
        <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
            Periksa Rincian Sebelum Kirim
          </h4>

          {errorMsg && (
            <div className="flex items-center gap-2 p-3 mb-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-2 text-xs divide-y divide-zinc-850">
            <div className="flex justify-between py-1.5">
              <span className="text-zinc-400">Nominal Kas:</span>
              <span className="font-mono font-bold text-emerald-400 text-sm">
                Rp {formatRupiah(nominal)}
              </span>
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
            Pembayaran akan dikirim dengan status <b>Menunggu Verifikasi</b>. Admin
            akan memeriksa bukti sebelum saldo disetujui.
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setStep(1);
              }}
              className="flex-1 py-2.5 px-3 rounded-xl bg-zinc-850 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold transition border border-zinc-700 flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleSimpanTransaksi}
              className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{loading ? "Mengirim..." : "Kirim Sekarang"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
