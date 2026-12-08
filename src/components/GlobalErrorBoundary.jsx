import React, { Component } from "react";
import { AlertTriangle, RefreshCw, Trash2 } from "lucide-react";

export default class GlobalErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Terjadi kesalahan rendering yang tidak terduga.",
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error("GlobalErrorBoundary caught error:", error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetLocalCacheAndReload = async () => {
    try {
      sessionStorage.clear();
      // Hapus cache pengaturan lokal sb_* jika korup (tidak menyentuh database server)
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith("sb_")) keysToRemove.push(key);
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));

      if ("caches" in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
    } catch {
      // ignore cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#030306] text-zinc-100 flex items-center justify-center p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="w-full max-w-md rounded-2xl bg-zinc-900 border border-rose-500/40 shadow-2xl p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base font-extrabold text-white">
                Aplikasi Mengalami Gangguan
              </h1>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Jangan khawatir, data kas Anda di server tetap aman. Muat ulang aplikasi untuk
                memulihkan tampilan.
              </p>
              {this.state.errorMessage && (
                <div className="mt-2 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-rose-300 break-words">
                  {this.state.errorMessage}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 active:scale-[0.98] text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Muat Ulang Aplikasi</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetLocalCacheAndReload}
                className="w-full py-2 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 active:scale-[0.98] text-zinc-300 border border-zinc-800 font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-zinc-400" />
                <span>Reset Cache Lokal & Muat Ulang</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
