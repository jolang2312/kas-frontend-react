import React, { useState } from "react";
import { AlertCircle, HelpCircle, Check } from "lucide-react";

/**
 * Universal Dialog for confirmations and prompt inputs
 * Replaces window.confirm() and window.prompt() cleanly
 */
export default function ConfirmModal({
  isOpen,
  title,
  message,
  type = "confirm", // "confirm" | "prompt" | "danger"
  inputPlaceholder = "",
  initialValue = "",
  confirmLabel = "Ya, Lanjutkan",
  cancelLabel = "Batal",
  onConfirm,
  onCancel,
}) {
  const [inputValue, setInputValue] = useState(initialValue);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (type === "prompt") {
      onConfirm(inputValue);
    } else {
      onConfirm();
    }
  };

  const isDanger = type === "danger";

  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[99999] flex items-center justify-center p-4 animate-fade-up"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-2xl p-5 sm:p-6 shadow-2xl relative"
      >
        <div className="flex items-start gap-3 mb-3">
          <div
            className={`p-2.5 rounded-xl shrink-0 ${
              isDanger
                ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                : "bg-orange-500/20 text-orange-400 border border-orange-500/30"
            }`}
          >
            {isDanger ? (
              <AlertCircle className="w-5 h-5" />
            ) : (
              <HelpCircle className="w-5 h-5" />
            )}
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-white tracking-wide">
              {title}
            </h4>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{message}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {type === "prompt" && (
            <div className="mt-3 mb-4">
              <input
                type="text"
                autoFocus
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={inputPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-xs text-white placeholder-zinc-500 outline-none focus:border-orange-500 transition"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 mt-5">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-750 text-zinc-300 text-xs font-semibold transition border border-zinc-700"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              className={`px-4 py-2 rounded-xl text-white text-xs font-bold transition shadow-lg flex items-center gap-1.5 ${
                isDanger
                  ? "bg-rose-600 hover:bg-rose-500 shadow-rose-950/40"
                  : "bg-orange-600 hover:bg-orange-500 shadow-orange-950/40"
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
