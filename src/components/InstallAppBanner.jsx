import React, { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

const DISMISS_STORAGE_KEY = "sb_pwa_install_dismissed_at";
const DISMISS_DURATION_MS = 3 * 24 * 60 * 60 * 1000; // Sembunyikan sementara selama 3 hari

function isRunningStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator?.standalone === true ||
    document.referrer?.startsWith("android-app://")
  );
}

function isTemporarilyDismissed() {
  try {
    const raw = localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    if (Date.now() - ts < DISMISS_DURATION_MS) return true;
    localStorage.removeItem(DISMISS_STORAGE_KEY);
    return false;
  } catch {
    return false;
  }
}

export default function InstallAppBanner({ hasFloatingChat = false, onInstalled }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(() => isRunningStandalone());
  const [isDismissed, setIsDismissed] = useState(() => isTemporarilyDismissed());
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const mediaQuery = window.matchMedia?.("(display-mode: standalone)");
    const handleDisplayModeChange = (e) => {
      if (e.matches) {
        setIsStandalone(true);
        setDeferredPrompt(null);
      }
    };

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      if (!isRunningStandalone()) {
        setDeferredPrompt(e);
      }
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      try {
        localStorage.removeItem(DISMISS_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      onInstalled?.();
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    mediaQuery?.addEventListener?.("change", handleDisplayModeChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      mediaQuery?.removeEventListener?.("change", handleDisplayModeChange);
    };
  }, [onInstalled]);

  if (isStandalone || isDismissed || !deferredPrompt) {
    return null;
  }

  const handleInstallClick = async () => {
    if (!deferredPrompt || installing) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult?.outcome === "accepted") {
        setDeferredPrompt(null);
      } else {
        // User membatalkan dialog sistem; reset prompt yang sudah terpakai
        setDeferredPrompt(null);
      }
    } catch (err) {
      console.error("Gagal memicu dialog instalasi PWA:", err);
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  };

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
    setIsDismissed(true);
  };

  const positionClass = hasFloatingChat
    ? "bottom-4 left-3 right-24 sm:right-auto sm:left-5 sm:max-w-sm"
    : "bottom-4 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-md";

  return (
    <aside
      aria-label="Pasang Aplikasi Southern Kas"
      className={`fixed ${positionClass} z-[55] animate-fade-up`}
    >
      <div className="relative overflow-hidden rounded-2xl bg-zinc-900/95 backdrop-blur-md border border-orange-500/35 shadow-2xl shadow-black/70 p-3 sm:p-3.5">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-orange-500 to-transparent opacity-80" />

        <div className="flex items-center gap-3">
          <img
            src="/pwa-192x192.png"
            alt="Ikon Southern Kas"
            width={40}
            height={40}
            className="w-10 h-10 rounded-xl border border-zinc-700/80 shadow-md shrink-0"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-xs sm:text-sm font-bold text-white truncate">
                Install Aplikasi Kas
              </p>
              <span className="hidden xs:inline-flex px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-mono font-bold text-emerald-400 uppercase">
                PWA
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 leading-snug line-clamp-1">
              Akses layar penuh lebih cepat dari layar utama HP
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              disabled={installing}
              className="px-3 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 active:scale-[0.98] text-white font-bold text-xs transition shadow-md shadow-orange-950/50 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{installing ? "Memasang..." : "Install"}</span>
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Tutup ajakan install sementara"
              title="Nanti saja"
              className="p-2 rounded-xl bg-zinc-800/80 hover:bg-zinc-700 text-zinc-400 hover:text-white border border-zinc-700/70 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
