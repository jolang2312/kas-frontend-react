import React, { useState } from "react";
import {
  Shield,
  Check,
  Lock,
  User,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  KeyRound,
  CalendarClock,
  Trash2,
} from "lucide-react";
import { formatRupiah } from "../utils/formatters";
import { hashPinSha256 } from "../utils/rustEngine";
import { clearPinConfig, loadPinConfig, savePinConfig } from "../utils/kasSettings";

export default function ProfileSettings({
  user,
  isAdmin = false,
  rateSettings = { weeklyRate: 20000, startDate: "" },
  onUpdateRateSettings,
  onUpdateProfile,
  onPinChanged,
  onShowToast,
  loading = false,
}) {
  const [username, setUsername] = useState(user?.name || "");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [activePanel, setActivePanel] = useState(null); // null | "profile" | "rate" | "pin"

  // Weekly Rate Settings state
  const [weeklyRateInput, setWeeklyRateInput] = useState(String(rateSettings.weeklyRate || 20000));
  const [startDateInput, setStartDateInput] = useState(rateSettings.startDate || "");

  // PIN Lock state
  const [pinEnabled, setPinEnabled] = useState(() => Boolean(loadPinConfig()));
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [savingPin, setSavingPin] = useState(false);

  const togglePanel = (panel) => {
    setActivePanel((cur) => (cur === panel ? null : panel));
  };

  const handleSubmitProfile = async (e) => {
    e.preventDefault();
    if (!username.trim()) return;
    const ok = await onUpdateProfile(username, password);
    if (ok) {
      setPassword("");
      setActivePanel(null);
    }
  };

  const handleSaveRate = (e) => {
    e.preventDefault();
    const numeric = Math.max(1000, parseInt(weeklyRateInput, 10) || 20000);
    onUpdateRateSettings?.({
      weeklyRate: numeric,
      startDate: startDateInput,
    });
    onShowToast?.(
      `Tarif kas mingguan disimpan: Rp ${formatRupiah(numeric)}/minggu`,
      "success"
    );
    setActivePanel(null);
  };

  const handleSavePin = async (e) => {
    e.preventDefault();
    const cleanPin = newPin.replace(/[^0-9]/g, "");
    if (cleanPin.length < 4 || cleanPin.length > 6) {
      onShowToast?.("PIN harus terdiri dari 4 hingga 6 angka.", "error");
      return;
    }
    if (cleanPin !== confirmPin.replace(/[^0-9]/g, "")) {
      onShowToast?.("Konfirmasi PIN tidak cocok.", "error");
      return;
    }
    setSavingPin(true);
    try {
      const salt = `sb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const hash = await hashPinSha256(cleanPin, salt);
      const cfg = { salt, hash, length: cleanPin.length };
      savePinConfig(cfg);
      setPinEnabled(true);
      setNewPin("");
      setConfirmPin("");
      onPinChanged?.(cfg);
      onShowToast?.(`Kunci PIN ${cleanPin.length} digit aktif & diamankan (SHA-256)!`, "success");
      setActivePanel(null);
    } finally {
      setSavingPin(false);
    }
  };

  const handleDisablePin = () => {
    clearPinConfig();
    setPinEnabled(false);
    setNewPin("");
    setConfirmPin("");
    onPinChanged?.(null);
    onShowToast?.("Kunci PIN aplikasi dinonaktifkan.", "info");
    setActivePanel(null);
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-400 shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide truncate">
              Pengaturan Akun, Tarif Kas & Kunci PIN
            </h3>
            <p className="text-[11px] text-zinc-400 truncate font-mono tabular-nums">
              Tarif aktif: Rp {formatRupiah(rateSettings.weeklyRate)}/mgg • PIN:{" "}
              {pinEnabled ? "Aktif" : "Nonaktif"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => togglePanel("rate")}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition duration-150 active:scale-[0.98] flex items-center gap-1.5 cursor-pointer ${
                activePanel === "rate"
                  ? "bg-orange-600 text-white border-orange-500"
                  : "bg-zinc-950 hover:bg-zinc-800 border-zinc-800 text-zinc-300 hover:text-white"
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Tarif Kas</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => togglePanel("pin")}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition duration-150 active:scale-[0.98] flex items-center gap-1.5 cursor-pointer ${
              activePanel === "pin"
                ? "bg-emerald-600 text-white border-emerald-500"
                : "bg-zinc-950 hover:bg-zinc-800 border-zinc-800 text-zinc-300 hover:text-white"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{pinEnabled ? "Ubah PIN" : "Kunci PIN"}</span>
          </button>

          <button
            type="button"
            onClick={() => togglePanel("profile")}
            className="px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white transition duration-150 active:scale-[0.98] flex items-center gap-1.5 cursor-pointer"
          >
            <span>Edit Profil</span>
            {activePanel === "profile" ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Panel 1: Edit Profil */}
      {activePanel === "profile" && (
        <form
          onSubmit={handleSubmitProfile}
          className="pt-4 border-t border-zinc-800/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 animate-fade-up"
        >
          <div className="relative flex-1">
            <User className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Nama Akun"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
            />
          </div>

          <div className="relative flex-1">
            <Lock className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type={showPass ? "text" : "password"}
              placeholder="Sandi Baru (Kosongkan jika tetap)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-9 pr-9 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
            />
            <button
              type="button"
              onClick={() => setShowPass((s) => !s)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 p-1"
              aria-label="Lihat sandi"
            >
              {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 active:scale-[0.98] text-white font-bold text-xs transition shadow-md shadow-orange-950/30 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Simpan Perubahan</span>
          </button>
        </form>
      )}

      {/* Panel 2: Pengaturan Tarif Kas Mingguan (Admin) */}
      {isAdmin && activePanel === "rate" && (
        <form
          onSubmit={handleSaveRate}
          className="pt-4 border-t border-zinc-800/80 space-y-3 animate-fade-up"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase text-zinc-400 mr-1">
              Pilihan Cepat Tarif:
            </span>
            {[20000, 25000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setWeeklyRateInput(String(val))}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono tabular-nums border transition active:scale-[0.98] cursor-pointer ${
                  Number(weeklyRateInput) === val
                    ? "bg-orange-600 text-white border-orange-500"
                    : "bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700"
                }`}
              >
                Rp {formatRupiah(val)} / minggu
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Tarif Kustom (Rp / Minggu):
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="1000"
                step="1000"
                value={weeklyRateInput}
                onChange={(e) => setWeeklyRateInput(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs font-mono tabular-nums text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Tanggal Mulai Periode Kas:
              </label>
              <input
                type="date"
                value={startDateInput}
                onChange={(e) => setStartDateInput(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white outline-none"
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 active:scale-[0.98] text-white font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Simpan Tarif Kas</span>
            </button>
          </div>
          <p className="text-[11px] text-zinc-500">
            Pengaman aktif: transaksi lama menyimpan <em>weeks_covered</em> & tarif historis saat dibuat sehingga tidak terhitung ulang jika tarif diubah.
          </p>
        </form>
      )}

      {/* Panel 3: Kunci PIN Aplikasi Lokal (Hash SHA-256 via Rust) */}
      {activePanel === "pin" && (
        <form
          onSubmit={handleSavePin}
          className="pt-4 border-t border-zinc-800/80 space-y-3 animate-fade-up"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                PIN Baru (4–6 Angka):
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="Contoh: 123456"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/[^0-9]/g, ""))}
                required
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-emerald-500 text-xs font-mono text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Ulangi PIN:
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="Konfirmasi PIN"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/[^0-9]/g, ""))}
                required
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-emerald-500 text-xs font-mono text-white outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingPin}
                className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-bold text-xs transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{savingPin ? "Menyimpan..." : "Aktifkan PIN"}</span>
              </button>

              {pinEnabled && (
                <button
                  type="button"
                  onClick={handleDisablePin}
                  className="px-3 py-2 rounded-xl bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                  title="Matikan Kunci PIN"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Matikan</span>
                </button>
              )}
            </div>
          </div>
          <p className="text-[11px] text-zinc-500">
            PIN diamankan sebagai hash SHA-256 bersalt dari Rust WASM dan tidak pernah disimpan dalam bentuk teks biasa.
          </p>
        </form>
      )}
    </div>
  );
}
