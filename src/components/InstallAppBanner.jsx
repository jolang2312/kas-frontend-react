import React, { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, PlusSquare, Share, Smartphone, X } from "lucide-react";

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

function getIOSBrowserInfo() {
  if (typeof navigator === "undefined") {
    return { isIOS: false, isSafari: false, isInApp: false };
  }
  const ua = navigator.userAgent || "";
  const isIOSDevice =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (!isIOSDevice) {
    return { isIOS: false, isSafari: false, isInApp: false };
  }

  const isInApp =
    /WhatsApp|Instagram|FBAN|FBAV|FB_IAB|Line|TikTok|BytedanceWebview|Musical_ly|Twitter|MicroMessenger/i.test(
      ua
    );
  const isOtherIOSBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo/i.test(ua);
  const isSafari = /Safari/i.test(ua) && /Version\//i.test(ua) && !isInApp && !isOtherIOSBrowser;

  return { isIOS: true, isSafari, isInApp };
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
  const [iosInfo] = useState(() => getIOSBrowserInfo());
  const [installing, setInstalling] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const mediaQuery = window.matchMedia?.("(display-mode: standalone)");
    const handleDisplayModeChange = (e) => {
      if (e.matches) {
        setIsStandalone(true);
        setDeferredPrompt(null);
        setShowIOSGuide(false);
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
      setShowIOSGuide(false);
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

  const canPromptAndroid = Boolean(deferredPrompt);
  const isIOSSafari = iosInfo.isIOS && iosInfo.isSafari;
  const isIOSOtherBrowser = iosInfo.isIOS && !iosInfo.isSafari;

  if (isStandalone || isDismissed || (!canPromptAndroid && !iosInfo.isIOS)) {
    return null;
  }

  const handleInstallClick = async () => {
    if (!deferredPrompt || installing) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } catch (err) {
      console.error("Gagal memicu dialog instalasi PWA:", err);
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  };

  const handleCopyLinkForSafari = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "https://kas-frontend-react.vercel.app";
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 3000);
    } catch {
      // Fallback bila clipboard dibatasi di in-app browser: buka sheet panduan dengan URL manual
      setShowIOSGuide(true);
    }
  };

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
    setShowIOSGuide(false);
    setIsDismissed(true);
  };

  const positionClass = hasFloatingChat
    ? "bottom-[calc(1rem+env(safe-area-inset-bottom))] left-3 right-24 sm:right-auto sm:left-5 sm:max-w-sm"
    : "bottom-[calc(1rem+env(safe-area-inset-bottom))] inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-md";

  const bannerTitle = isIOSSafari
    ? "Install di iPhone"
    : isIOSOtherBrowser
      ? "Buka di Safari"
      : "Install Aplikasi Kas";

  const bannerSubtitle = isIOSSafari
    ? "Pasang ke Layar Utama untuk tampilan full-screen"
    : isIOSOtherBrowser
      ? copiedUrl
        ? "Link tersalin! Buka Safari lalu tempel link ini."
        : iosInfo.isInApp
          ? "Salin link & buka di Safari (bukan browser dalam app)"
          : "iPhone mewajibkan Safari untuk install ke Layar Utama"
      : "Akses layar penuh lebih cepat dari layar utama HP";

  return (
    <>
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
                  {bannerTitle}
                </p>
                <span className="hidden xs:inline-flex px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-mono font-bold text-emerald-400 uppercase">
                  {iosInfo.isIOS ? "iOS" : "PWA"}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 leading-snug line-clamp-2">
                {bannerSubtitle}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {canPromptAndroid ? (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  disabled={installing}
                  className="px-3 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 active:scale-[0.98] text-white font-bold text-xs transition shadow-md shadow-orange-950/50 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{installing ? "Memasang..." : "Install"}</span>
                </button>
              ) : isIOSSafari ? (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(true)}
                  className="px-3 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 active:scale-[0.98] text-white font-bold text-xs transition shadow-md shadow-orange-950/50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Install di iPhone</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCopyLinkForSafari}
                  className="px-3 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 active:scale-[0.98] text-white font-bold text-xs transition shadow-md shadow-orange-950/50 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? "Tersalin!" : "Salin Link"}</span>
                </button>
              )}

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

      {/* Modal Panduan Visual Instalasi iPhone / Safari */}
      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-guide-title"
          className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[2px] bg-gradient-to-r from-transparent via-orange-500 to-transparent" />
            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/apple-touch-icon.png"
                    alt="Southern Kas"
                    width={44}
                    height={44}
                    className="w-11 h-11 rounded-xl border border-zinc-700 shadow"
                  />
                  <div>
                    <h3
                      id="ios-install-guide-title"
                      className="text-sm sm:text-base font-extrabold text-white"
                    >
                      {isIOSSafari ? "Pasang Southern Kas di iPhone" : "Buka Lewat Safari iPhone"}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {isIOSSafari
                        ? "Ikuti 3 langkah singkat berikut di Safari:"
                        : "Instalasi aplikasi di iOS wajib dilakukan dari Safari:"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan"
                  className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isIOSSafari ? (
                <ol className="space-y-3 text-xs text-zinc-200">
                  <li className="flex items-start gap-3 p-3 rounded-xl bg-zinc-950/90 border border-zinc-800">
                    <span className="w-6 h-6 rounded-lg bg-orange-500/20 border border-orange-500/40 text-orange-400 font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div className="flex-1 leading-relaxed">
                      Ketuk ikon{" "}
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-semibold">
                        <Share className="w-3.5 h-3.5" /> Share
                      </span>{" "}
                      (kotak dengan panah ke atas) di bilah menu bawah Safari.
                    </div>
                  </li>

                  <li className="flex items-start gap-3 p-3 rounded-xl bg-zinc-950/90 border border-zinc-800">
                    <span className="w-6 h-6 rounded-lg bg-orange-500/20 border border-orange-500/40 text-orange-400 font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div className="flex-1 leading-relaxed">
                      Gulir menu ke bawah lalu pilih{" "}
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-white font-semibold">
                        <PlusSquare className="w-3.5 h-3.5 text-orange-400" /> Add to Home Screen
                      </span>{" "}
                      (<em>Tambah ke Layar Utama</em>).
                    </div>
                  </li>

                  <li className="flex items-start gap-3 p-3 rounded-xl bg-zinc-950/90 border border-zinc-800">
                    <span className="w-6 h-6 rounded-lg bg-orange-500/20 border border-orange-500/40 text-orange-400 font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div className="flex-1 leading-relaxed">
                      Ketuk <strong className="text-orange-400">Add</strong> (<em>Tambah</em>) di
                      pojok kanan atas. Ikon <strong>Southern Kas</strong> siap dibuka layar penuh!
                    </div>
                  </li>
                </ol>
              ) : (
                <div className="space-y-3 text-xs text-zinc-300">
                  <div className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2">
                    <p className="leading-relaxed">
                      Anda sedang membuka halaman ini lewat{" "}
                      <strong>{iosInfo.isInApp ? "browser dalam aplikasi (WhatsApp/IG)" : "browser selain Safari"}</strong>.
                      Salin tautan berikut lalu tempel di aplikasi <strong>Safari</strong>:
                    </p>
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-zinc-900 border border-zinc-800 font-mono text-[11px] text-orange-300 break-all">
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 text-zinc-500" />
                      <span>{typeof window !== "undefined" ? window.location.href : "https://kas-frontend-react.vercel.app"}</span>
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-xs uppercase tracking-wider transition cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
