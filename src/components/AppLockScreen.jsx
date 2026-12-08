import React, { useState } from "react";
import { Delete, Lock, LogOut, ShieldAlert } from "lucide-react";
import { hashPinSha256 } from "../utils/rustEngine";

export default function AppLockScreen({ userName, pinConfig, onUnlock, onForgotPinLogout }) {
  const [enteredPin, setEnteredPin] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [confirmForgot, setConfirmForgot] = useState(false);

  const maxLen = pinConfig?.length || 6;

  const verifyPin = async (candidate) => {
    if (!pinConfig?.salt || !pinConfig?.hash) {
      onUnlock?.();
      return;
    }
    setVerifying(true);
    setErrorMsg("");
    try {
      const digest = await hashPinSha256(candidate, pinConfig.salt);
      if (digest === pinConfig.hash) {
        onUnlock?.();
      } else {
        setErrorMsg("PIN salah. Silakan coba lagi.");
        setEnteredPin("");
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleDigit = (digit) => {
    if (verifying || enteredPin.length >= maxLen) return;
    const next = `${enteredPin}${digit}`;
    setEnteredPin(next);
    setErrorMsg("");
    if (next.length >= (pinConfig?.length || 4) && next.length === (pinConfig?.length || 6)) {
      verifyPin(next);
    }
  };

  const handleBackspace = () => {
    if (verifying || !enteredPin) return;
    setEnteredPin((p) => p.slice(0, -1));
    setErrorMsg("");
  };

  return (
    <div className="fixed inset-0 z-[99990] bg-[#030306] text-zinc-100 flex flex-col items-center justify-center p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-xs space-y-6 text-center">
        <div className="space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-orange-500/15 border border-orange-500/35 text-orange-400 flex items-center justify-center mx-auto shadow-lg shadow-orange-950/30">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-white tracking-wide">
            Southern Kas Terkunci
          </h2>
          <p className="text-xs text-zinc-400">
            Masukkan PIN {pinConfig?.length || "4–6"} digit untuk membuka sesi{" "}
            <strong className="text-zinc-200">{userName || "Pengguna"}</strong>
          </p>
        </div>

        {/* PIN Dots */}
        <div className="flex items-center justify-center gap-3 py-1">
          {Array.from({ length: pinConfig?.length || 6 }).map((_, idx) => {
            const filled = idx < enteredPin.length;
            return (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border transition-all duration-150 ${
                  filled
                    ? "bg-orange-500 border-orange-400 scale-110 shadow-sm shadow-orange-500/50"
                    : "bg-zinc-900 border-zinc-700"
                }`}
              />
            );
          })}
        </div>

        {errorMsg && (
          <div className="text-xs text-rose-400 font-semibold animate-fade-up">
            {errorMsg}
          </div>
        )}

        {/* Large Touch-Friendly Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button
              key={d}
              type="button"
              disabled={verifying}
              onClick={() => handleDigit(d)}
              className="h-14 rounded-2xl bg-zinc-900/90 hover:bg-zinc-800 active:scale-[0.96] border border-zinc-800 text-lg font-extrabold font-mono text-white transition duration-150 cursor-pointer disabled:opacity-50"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            disabled={verifying || !enteredPin}
            onClick={() => {
              setEnteredPin("");
              setErrorMsg("");
            }}
            className="h-14 rounded-2xl bg-zinc-950 hover:bg-zinc-900 active:scale-[0.96] border border-zinc-800 text-[11px] font-bold text-zinc-400 transition duration-150 cursor-pointer disabled:opacity-40"
          >
            Hapus
          </button>
          <button
            type="button"
            disabled={verifying}
            onClick={() => handleDigit("0")}
            className="h-14 rounded-2xl bg-zinc-900/90 hover:bg-zinc-800 active:scale-[0.96] border border-zinc-800 text-lg font-extrabold font-mono text-white transition duration-150 cursor-pointer disabled:opacity-50"
          >
            0
          </button>
          <button
            type="button"
            disabled={verifying || !enteredPin}
            onClick={handleBackspace}
            aria-label="Hapus satu angka"
            className="h-14 rounded-2xl bg-zinc-950 hover:bg-zinc-900 active:scale-[0.96] border border-zinc-800 text-zinc-300 flex items-center justify-center transition duration-150 cursor-pointer disabled:opacity-40"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {/* Manual Submit if PIN length < 6 or fallback */}
        {enteredPin.length >= 4 && enteredPin.length < (pinConfig?.length || 4) && (
          <button
            type="button"
            disabled={verifying}
            onClick={() => verifyPin(enteredPin)}
            className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition duration-150 cursor-pointer"
          >
            {verifying ? "Memeriksa..." : "Buka Kunci"}
          </button>
        )}

        {/* Pengaman Lupa PIN */}
        <div className="pt-2">
          {!confirmForgot ? (
            <button
              type="button"
              onClick={() => setConfirmForgot(true)}
              className="text-xs text-zinc-400 hover:text-orange-400 underline underline-offset-4 cursor-pointer transition"
            >
              Lupa PIN? Login Ulang
            </button>
          ) : (
            <div className="p-3.5 rounded-2xl bg-zinc-900 border border-rose-500/35 space-y-2.5 text-left animate-fade-up">
              <div className="flex items-start gap-2 text-xs text-rose-200">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  Menghapus PIN akan mengeluarkan akun dari perangkat ini. Anda bisa masuk kembali
                  dengan email & kata sandi lalu membuat PIN baru.
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmForgot(false)}
                  className="flex-1 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={onForgotPinLogout}
                  className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Reset & Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
