import React, { useState, useEffect, memo } from "react";
import { X, ZoomIn, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { getInitials } from "../utils/kasSettings";
import { formatRupiah } from "../utils/formatters";

/**
 * Bingkai pasfoto anggota bergaya kartu identitas (4:5 portrait) dengan fallback inisial
 * dan pratinjau lightbox.
 */
export function MemberPhotoFrame({
  src,
  name,
  sizeClass = "w-16 h-20 sm:w-20 sm:h-24",
  onClick,
  clickable = true,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [prevSrc, setPrevSrc] = useState(src);
  if (prevSrc !== src) {
    setPrevSrc(src);
    setImgFailed(false);
  }

  const initials = getInitials(name);
  const showImage = Boolean(src) && !imgFailed;

  const content = (
    <div
      className={`relative ${sizeClass} rounded-lg overflow-hidden border border-zinc-700/80 bg-zinc-950 shadow-inner shrink-0 group`}
    >
      {showImage ? (
        <img
          src={src}
          alt={`Foto ${name || "Anggota"}`}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-orange-600/25 via-zinc-900 to-amber-500/20 flex flex-col items-center justify-center border border-orange-500/20">
          <span className="text-base sm:text-lg font-black tracking-wider text-orange-300 select-none">
            {initials}
          </span>
          <span className="text-[8px] font-mono uppercase tracking-widest text-zinc-500 mt-0.5">
            PASFOTO
          </span>
        </div>
      )}

      {clickable && (
        <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center">
          <ZoomIn className="w-4 h-4 text-white" />
        </div>
      )}
    </div>
  );

  if (!clickable) return content;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Perbesar foto ${name || "anggota"}`}
      className="text-left focus:outline-none focus:ring-2 focus:ring-orange-500/60 rounded-lg active:scale-[0.98] transition duration-150 cursor-pointer shrink-0"
    >
      {content}
    </button>
  );
}

/**
 * Lightbox preview ukuran penuh saat pasfoto anggota diklik.
 */
export function MemberPhotoLightbox({ member, onClose }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [prevSrc, setPrevSrc] = useState(member?.avatar_url);
  if (prevSrc !== member?.avatar_url) {
    setPrevSrc(member?.avatar_url);
    setImgFailed(false);
  }

  useEffect(() => {
    if (!member) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [member, onClose]);

  if (!member) return null;

  const showImage = Boolean(member.avatar_url) && !imgFailed;
  const initials = getInitials(member.name);
  const statusLabel = member.weeklyStatus || (member.hasPaidThisMonth ? "Lunas" : "Belum Bayar");
  const isGood =
    member.hasPaidThisMonth ||
    (member.arrears_weeks !== undefined && member.arrears_weeks === 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Profil ${member.name}`}
      onClick={onClose}
      className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-fade-up"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-700/80 shadow-2xl overflow-hidden"
      >
        <div className="h-[2px] bg-gradient-to-r from-transparent via-orange-500 to-transparent" />
        <div className="p-4 flex items-center justify-between border-b border-zinc-800">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-orange-400 block">
              KARTU IDENTITAS ANGGOTA
            </span>
            <h4 className="text-sm font-extrabold text-white truncate">{member.name}</h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white active:scale-[0.98] transition duration-150 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center space-y-4">
          <div className="w-48 h-60 rounded-xl overflow-hidden border-2 border-zinc-700 bg-zinc-950 shadow-xl">
            {showImage ? (
              <img
                src={member.avatar_url}
                alt={member.name}
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-orange-600/25 via-zinc-900 to-amber-500/20 flex flex-col items-center justify-center">
                <span className="text-4xl font-black text-orange-300">{initials}</span>
                <span className="text-[10px] font-mono text-zinc-400 mt-1 uppercase tracking-widest">
                  Belum Ada Foto
                </span>
              </div>
            )}
          </div>

          <div className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Jabatan / Divisi</span>
              <span className="font-semibold text-white uppercase font-mono text-[11px]">
                {member.division || member.role || "Anggota"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Status Kas</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  isGood
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    : member.pendingThisMonth
                      ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
                      : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                }`}
              >
                {isGood ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : member.pendingThisMonth ? (
                  <Clock className="w-3 h-3" />
                ) : (
                  <AlertCircle className="w-3 h-3" />
                )}
                <span>{statusLabel}</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Total Setoran</span>
              <span className="font-mono tabular-nums font-bold text-emerald-400">
                Rp {formatRupiah(member.totalPaid || 0)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(MemberPhotoFrame);
