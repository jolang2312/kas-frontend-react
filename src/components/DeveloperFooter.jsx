import React, { useEffect, useState } from "react";
import { Code2, ExternalLink, Info, Layers, User, X } from "lucide-react";

function GitHubSmallIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

function AboutAppModal({ onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-app-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-up"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl"
      >
        {/* Top Accent Line */}
        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-orange-500 to-transparent opacity-80" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/15 text-orange-400">
              <Info className="h-4 w-4" />
            </div>
            <div>
              <h3
                id="about-app-modal-title"
                className="text-sm font-extrabold uppercase tracking-wide text-white"
              >
                About Application
              </h3>
              <p className="font-mono text-[11px] text-zinc-400">
                Kas Management System (React + Vite)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close about application modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-400 transition hover:border-zinc-700 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Details */}
        <div className="space-y-3 px-5 py-4 text-xs">
          <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/75 p-3.5">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-orange-400">
              <Layers className="h-3.5 w-3.5" />
              <span>Application Info</span>
            </div>
            <p className="mt-1 font-semibold text-white">
              Kas Management System (React + Vite)
            </p>
            <p className="mt-0.5 text-zinc-400">
              Real-time cash flow tracking, monthly dues matrix, digital receipts, and AI assistant integration.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/75 p-3.5">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-amber-400">
              <User className="h-3.5 w-3.5" />
              <span>Developer</span>
            </div>
            <p className="mt-1 font-semibold text-white">
              Jolaangg (<span className="font-mono text-orange-300">jolang2312</span>)
            </p>
            <p className="mt-0.5 text-zinc-400">
              Software Engineering Student at SMKN 1 Kepanjen (2025–2028)
            </p>
            <p className="mt-1.5 inline-flex items-center rounded-md border border-orange-500/25 bg-orange-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-orange-300">
              Specialty: IT Software Solutions for Business
            </p>
          </div>
        </div>

        {/* Action Links */}
        <div className="border-t border-zinc-800 bg-zinc-950/60 px-5 py-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <a
              href="https://jolaangg-portfolio.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-3 py-2 text-xs font-bold text-white shadow-md shadow-orange-950/40 transition hover:from-orange-500 hover:to-amber-400"
            >
              <span>Visit Portfolio</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <a
              href="https://github.com/jolang2312"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-orange-500/40 hover:text-orange-300"
            >
              <GitHubSmallIcon className="h-3.5 w-3.5" />
              <span>GitHub Profile</span>
            </a>

            <a
              href="https://github.com/jolang2312/kas-frontend-react"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-orange-500/40 hover:text-orange-300"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Source Code</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DeveloperFooter({ compact = false }) {
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <>
      <footer
        className={
          compact
            ? "mt-6 pb-4 text-center"
            : "max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 mt-8 pt-5 pb-20 sm:pb-10 border-t border-zinc-800/80"
        }
      >
        <div
          className={`flex flex-col sm:flex-row items-center justify-between gap-2.5 text-[11px] text-zinc-500 ${
            compact ? "sm:justify-center sm:gap-3" : "sm:pr-28"
          }`}
        >
          {!compact && (
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Southern Base • Sistem Informasi Kas Organisasi
            </span>
          )}

          <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              title="About App & Developer Portfolio"
              className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900/85 border border-zinc-800 hover:border-orange-500/45 text-zinc-300 hover:text-white transition cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
              <span>
                Built by <strong className="font-semibold text-orange-400">Jolaangg</strong> •{" "}
                <span className="text-zinc-400 group-hover:text-zinc-200">Portfolio</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              aria-label="Open application and developer info"
              title="App & Developer Info"
              className="inline-flex items-center justify-center p-1.5 rounded-xl bg-zinc-900/85 border border-zinc-800 hover:border-orange-500/45 text-zinc-400 hover:text-orange-400 transition cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
            </button>

            <a
              href="https://github.com/jolang2312"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub profile Jolaangg (jolang2312)"
              title="GitHub: jolang2312"
              className="inline-flex items-center justify-center p-1.5 rounded-xl bg-zinc-900/85 border border-zinc-800 hover:border-orange-500/45 text-zinc-400 hover:text-orange-400 transition"
            >
              <GitHubSmallIcon />
            </a>
          </div>
        </div>
      </footer>

      {aboutOpen && <AboutAppModal onClose={() => setAboutOpen(false)} />}
    </>
  );
}
