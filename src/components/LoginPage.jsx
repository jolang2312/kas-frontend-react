import React, { useState } from "react";
import { Mail, Lock, Eye, EyeOff, ChevronRight, AlertCircle, RefreshCw, Shield, Sparkles } from "lucide-react";
import logoImg from "../assets/logo.jpeg";
import DeveloperFooter from "./DeveloperFooter";

export default function LoginPage({ onLogin, loading = false, error = "" }) {
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem("sb_saved_email") || "";
    } catch {
      return "";
    }
  });
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(true);

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      if (rememberEmail && email.trim()) {
        localStorage.setItem("sb_saved_email", email.trim().toLowerCase());
      } else {
        localStorage.removeItem("sb_saved_email");
      }
    } catch {
      // ignore
    }
    onLogin(email, password);
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] sm:py-12 z-10">
      <div className="max-w-4xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Column: Branding */}
        <div className="lg:col-span-6 space-y-4 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/25 text-[11px] font-mono tracking-widest text-orange-400 uppercase">
            <span className="w-2 h-2 rounded-full bg-orange-500" />
            SOUTHERN BASE // VAULT
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white uppercase leading-none">
            ONE BASE.<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-amber-300 to-orange-500">
              ONE SOLIDARITY.
            </span>
          </h1>

          <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto lg:mx-0 leading-relaxed">
            Platform transparansi dan pembukuan kas terpusat Southern Base. Ringan di HP, akurat secara real-time, lengkap dengan asisten pintar Mas Yud.
          </p>

          <div className="hidden lg:flex items-center gap-4 pt-2 text-zinc-500 font-mono text-xs">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              SINKRONISASI REALTIME
            </span>
            <span>•</span>
            <span className="flex items-center gap-1.5 text-orange-400/90">
              <Sparkles className="w-3.5 h-3.5" />
              ASISTEN MAS YUD
            </span>
          </div>
        </div>

        {/* Right Column: Login Card */}
        <div className="lg:col-span-6 max-w-md w-full mx-auto">
          <div className="p-6 sm:p-8 rounded-2xl bg-zinc-900/95 border border-zinc-800 shadow-2xl relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-orange-500 to-transparent opacity-70" />

            <div className="flex items-center gap-3 pb-4 mb-5 border-b border-zinc-800">
              <img
                src={logoImg}
                alt="Logo Southern Base"
                decoding="async"
                className="w-11 h-11 rounded-xl object-contain bg-white p-1 border border-white/20 shadow-md shrink-0"
              />
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white tracking-wide uppercase">
                  Masuk ke Portal Kas
                </h3>
                <p className="text-xs text-zinc-400">
                  Gunakan email dan kata sandi akun Anda
                </p>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 mb-4 p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs animate-fade-up">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  <span>Alamat Email</span>
                  <Mail className="w-3.5 h-3.5 text-zinc-500" />
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="nama@southernbase.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  <span>Kata Sandi</span>
                  <Lock className="w-3.5 h-3.5 text-zinc-500" />
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition p-1"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(e) => setRememberEmail(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950 text-orange-500 focus:ring-0"
                />
                <span>Ingat alamat email saya di perangkat ini</span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 px-4 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-orange-950/40 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Memverifikasi Akun...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk ke Akun</span>
                    <ChevronRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-zinc-800 flex items-center justify-between text-[10px] text-zinc-500 font-mono">
              <span className="flex items-center gap-1.5">
                <Shield className="w-3 h-3 text-emerald-500" />
                PORTAL RESMI
              </span>
              <span>VERSI 3.5 • SMOOTH MOBILE</span>
            </div>
          </div>
        </div>
      </div>

      <DeveloperFooter compact />
    </div>
  );
}
