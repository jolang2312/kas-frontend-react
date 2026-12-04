import React from "react";
import { Sparkles, CheckCircle2, AlertCircle, X } from "lucide-react";

export default function Toast({ toast, onClose }) {
  if (!toast || !toast.message) return null;

  const type = toast.type || "info";

  const getIcon = () => {
    switch (type) {
      case "success":
        return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
      case "error":
        return <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />;
      default:
        return <Sparkles className="w-4 h-4 text-orange-400 shrink-0" />;
    }
  };

  const getBorderColor = () => {
    switch (type) {
      case "success":
        return "border-emerald-500/40 bg-zinc-950/95 text-emerald-200";
      case "error":
        return "border-rose-500/40 bg-zinc-950/95 text-rose-200";
      default:
        return "border-orange-500/40 bg-zinc-950/95 text-zinc-200";
    }
  };

  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:max-w-md z-[99999] animate-fade-up pointer-events-none">
      <div
        className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 border rounded-2xl shadow-2xl md:backdrop-blur-md ${getBorderColor()}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {getIcon()}
          <span className="text-xs font-semibold tracking-wide break-words">
            {toast.message}
          </span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1 transition rounded-lg hover:bg-white/10 shrink-0"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
