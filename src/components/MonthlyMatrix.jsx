import React, { useState, memo } from "react";
import { CalendarDays, MessageCircle, CheckCircle2, AlertCircle } from "lucide-react";
import { formatRupiah, formatWaPhone, MONTHLY_KAS_TARGET } from "../utils/formatters";

const MONTH_HEADERS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1];

/**
 * Matriks Iuran 12 Bulan (Jan–Des) + Tombol Tagih via WA (auto-format 08 -> 628)
 */
function MonthlyMatrix({
  monthlyMatrix = [],
  matrixYear,
  setMatrixYear,
  onSaveMemberPhone,
  onShowToast,
}) {
  const [phonePromptMember, setPhonePromptMember] = useState(null);
  const [phoneInput, setPhoneInput] = useState("");

  const yearOptions = YEAR_OPTIONS;

  const openWhatsAppReminder = (row, overridePhone) => {
    const rawPhone = overridePhone ?? row.member.phone;
    const formattedPhone = formatWaPhone(rawPhone);

    if (!formattedPhone) {
      setPhonePromptMember(row);
      setPhoneInput("");
      return;
    }

    const bulanList = row.overdueMonths.join(", ");
    const msg =
      `Halo ${row.member.name}, salam hangat dari Southern Base.\n\n` +
      `Pengingat ramah untuk iuran kas tahun ${matrixYear}:\n` +
      `• Bulan tertunggak/kurang: ${bulanList}\n` +
      `• Total kekurangan: Rp ${formatRupiah(row.totalArrears)} (Target Rp ${formatRupiah(MONTHLY_KAS_TARGET)}/bln)\n\n` +
      `Pembayaran bisa melalui DANA 083153755970 a.n. Santio Aril atau QRIS di aplikasi Kas Southern Base. Terima kasih!`;

    const waUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleConfirmPhone = async (e) => {
    e.preventDefault();
    if (!phonePromptMember) return;
    const formatted = formatWaPhone(phoneInput);
    if (formatted.length < 10) {
      if (onShowToast) onShowToast("Nomor WhatsApp tidak valid (minimal 10 digit).", "error");
      return;
    }

    if (onSaveMemberPhone) {
      await onSaveMemberPhone(phonePromptMember.member.id, phoneInput.trim());
    }
    const targetRow = phonePromptMember;
    setPhonePromptMember(null);
    openWhatsAppReminder(targetRow, phoneInput.trim());
  };

  const totalTunggakanGlobal = monthlyMatrix.reduce((acc, r) => acc + (r.totalArrears || 0), 0);

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-4">
      {/* Quick Phone Modal if member has no phone saved */}
      {phonePromptMember && (
        <div
          onClick={() => setPhonePromptMember(null)}
          className="fixed inset-0 bg-black/80 z-[99999] flex items-center justify-center p-4 animate-fade-up"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmPhone}
            className="w-full max-w-sm bg-zinc-900 border border-zinc-700 rounded-2xl p-5 space-y-3 shadow-2xl"
          >
            <h4 className="text-sm font-bold text-white">
              Masukkan Nomor WhatsApp {phonePromptMember.member.name}
            </h4>
            <p className="text-xs text-zinc-400">
              Nomor akan disimpan ke profil anggota agar pengingat berikutnya tinggal 1x klik.
            </p>
            <input
              type="tel"
              autoFocus
              required
              placeholder="Contoh: 081234567890"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 focus:border-emerald-500 text-xs text-white outline-none"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPhonePromptMember(null)}
                className="px-3.5 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
              >
                Simpan & Kirim WA
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-400">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Matriks Iuran 12 Bulan ({matrixYear})
            </h3>
            <span className="text-[11px] text-zinc-400">
              Target wajib: Rp {formatRupiah(MONTHLY_KAS_TARGET)}/bulan • Total tunggakan: Rp{" "}
              {formatRupiah(totalTunggakanGlobal)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={matrixYear}
            onChange={(e) => setMatrixYear(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-bold text-white outline-none focus:border-orange-500"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                Tahun {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-500/80 inline-block" /> Lunas (&ge; Rp{" "}
          {formatRupiah(MONTHLY_KAS_TARGET)})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-400/80 inline-block" /> Kurang Bayar
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-rose-500/75 inline-block" /> Menunggak
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-zinc-800 border border-zinc-700 inline-block" /> Belum Jatuh Tempo
        </span>
      </div>

      {/* Desktop Matrix Table */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-800 text-[10px] font-mono font-bold text-zinc-400 uppercase bg-zinc-950/40">
              <th className="py-2.5 px-3 min-w-[150px]">Anggota</th>
              {MONTH_HEADERS.map((m) => (
                <th key={m} className="py-2.5 px-1.5 text-center">
                  {m}
                </th>
              ))}
              <th className="py-2.5 px-3 text-right">Tunggakan</th>
              <th className="py-2.5 px-3 text-right">Pengingat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60 text-xs">
            {monthlyMatrix.map((row) => (
              <tr key={row.member.id} className="hover:bg-zinc-800/30 transition-colors">
                <td className="py-2.5 px-3 font-semibold text-white">
                  <div className="truncate max-w-[160px]">{row.member.name}</div>
                  {row.member.phone && (
                    <div className="text-[10px] text-zinc-500 font-mono">{row.member.phone}</div>
                  )}
                </td>
                {row.months.map((cell) => {
                  const badgeClass =
                    cell.status === "lunas"
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : cell.status === "kurang"
                      ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                      : cell.status === "pending"
                      ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                      : cell.status === "belum"
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                      : "bg-zinc-900 text-zinc-600 border-zinc-800";

                  const symbol =
                    cell.status === "lunas"
                      ? "✓"
                      : cell.status === "kurang"
                      ? "½"
                      : cell.status === "pending"
                      ? "⏳"
                      : cell.status === "belum"
                      ? "✕"
                      : "·";

                  return (
                    <td key={cell.ym} className="py-2 px-1 text-center">
                      <span
                        title={`${cell.fullLabel}: Terbayar Rp ${formatRupiah(cell.paid)}`}
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-[10px] font-bold border ${badgeClass}`}
                      >
                        {symbol}
                      </span>
                    </td>
                  );
                })}
                <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                  {row.totalArrears > 0 ? (
                    <span className="text-rose-400">Rp {formatRupiah(row.totalArrears)}</span>
                  ) : (
                    <span className="text-emerald-400">Lunas</span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                  {row.totalArrears > 0 ? (
                    <button
                      type="button"
                      onClick={() => openWhatsAppReminder(row)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Ingatkan WA</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-zinc-500 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Aman
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile & Tablet Card Matrix (Zero Horizontal Squishing!) */}
      <div className="lg:hidden space-y-3">
        {monthlyMatrix.map((row) => (
          <div
            key={row.member.id}
            className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2.5 cv-auto"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{row.member.name}</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  {row.totalArrears > 0 ? (
                    <span className="text-rose-400 font-semibold flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      Tunggakan: Rp {formatRupiah(row.totalArrears)} ({row.overdueMonths.length} bln)
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      Semua bulan berjalan lunas
                    </span>
                  )}
                </div>
              </div>

              {row.totalArrears > 0 && (
                <button
                  type="button"
                  onClick={() => openWhatsAppReminder(row)}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Ingatkan WA</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {row.months.map((cell) => {
                const badgeClass =
                  cell.status === "lunas"
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                    : cell.status === "kurang"
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : cell.status === "pending"
                    ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                    : cell.status === "belum"
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                    : "bg-zinc-900 text-zinc-500 border-zinc-800";

                return (
                  <div
                    key={cell.ym}
                    title={`${cell.fullLabel}: Rp ${formatRupiah(cell.paid)}`}
                    className={`py-1 rounded-lg border text-center text-[10px] font-bold ${badgeClass}`}
                  >
                    {cell.shortLabel}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default memo(MonthlyMatrix);
