import React, { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "../supabaseClient"; // ⬅️ Sesuaikan path jika perlu

/* ============================================================
   ChatBot — Asisten Kas
   Fitur: rule-based fallback + AI (JWT protected) + voice + chips
   ============================================================ */

/* -------------------- Helper -------------------- */
const rp = (n) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);

const fmtDate = (d) => {
  if (!d) return "-";
  try {
    return new Date(d).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(d);
  }
};

const normalize = (s) =>
  (s || "").toLowerCase().replace(/[^\w\s]/g, " ").replace(/\s+/g, " ").trim();

const has = (t, ...pats) => pats.some((p) => p.test(t));

// ⬇️ Fungsi untuk mengambil JWT Supabase
const getSupabaseToken = async () => {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
};

/* -------------------- Rule-based fallback -------------------- */
const buildReply = (rawQ, user, kas) => {
  const t = normalize(rawQ);
  const isAdmin = !!kas?.isAdmin;
  const mine = kas?.myTransaksiFiltered || [];
  const adminTx = kas?.filteredTransaksiAdmin || [];
  const adminOut = kas?.filteredKasKeluarAdmin || [];
  const filterActive = !!kas?.hasActiveFilter;

  if (has(t, /\b(halo|hai|hi|hello|hey|assalam|pagi|siang|sore|malam|selamat)\b/))
    return `Halo ${user?.name || "kak"}! 👋\nAda yang bisa saya bantu seputar kas organisasi?`;

  if (has(t, /\b(help|bantu|fitur|bisa apa|apa yang bisa|menu|panduan)\b/))
    return (
      "🤖 Saya bisa bantu:\n" +
      "• 💰 Saldo & total masuk/keluar\n" +
      "• 📄 Transaksi terbaru & status pending\n" +
      "• 💳 Cara bayar & upload bukti\n" +
      (isAdmin ? "• ✅ Cara verifikasi & kelola anggota\n" : "") +
      "• 📊 Export CSV / print PDF\n" +
      "• ⚙️ Ubah profil & filter periode\n" +
      "• ℹ️ Arti status (pending/settlement/ditolak)"
    );

  if (has(t, /\b(apa itu kas|pengertian kas|kas adalah|definisi kas)\b/))
    return (
      "📚 Kas adalah dana bersama organisasi — berasal dari iuran/pemasukan anggota " +
      "dan dipakai untuk pengeluaran operasional."
    );

  if (has(t, /\b(saldo|sisa kas|kas bersih|sisa dana|total kas)\b/)) {
    if (isAdmin) {
      let msg =
        "💰 Ringkasan kas:\n" +
        `• Saldo bersih: ${rp(kas.saldoBersih)}\n` +
        `• Total masuk: ${rp(kas.totalIn)}\n` +
        `• Total keluar: ${rp(kas.totalOut)}`;
      if (filterActive)
        msg +=
          `\n\n📅 Dalam filter ${fmtDate(kas.filterStartDate)} – ${fmtDate(kas.filterEndDate)}:\n` +
          `• Masuk: ${rp(kas.filteredTotalIn)}\n` +
          `• Keluar: ${rp(kas.filteredTotalOut)}\n` +
          `• Bersih: ${rp(kas.filteredSaldoBersih)}`;
      return msg;
    }
    let msg = `💰 Total pembayaran Anda yang sudah diverifikasi: ${rp(kas.totalVerifiedUser)}`;
    if (filterActive)
      msg += `\n📅 Dalam filter periode ini: ${rp(kas.myFilteredVerifiedUser)}`;
    return msg;
  }

  if (has(t, /\b(pemasukan|total masuk|uang masuk|pendapatan|income)\b/))
    return isAdmin
      ? `📥 Total pemasukan tercatat: ${rp(kas.totalIn)}`
      : `📥 Total pembayaran Anda yang terverifikasi: ${rp(kas.totalVerifiedUser)}`;

  if (has(t, /\b(pengeluaran|total keluar|uang keluar|belanja|expense)\b/)) {
    if (isAdmin && adminOut.length) {
      const last = adminOut.slice(0, 3);
      return (
        `📤 Total pengeluaran: ${rp(kas.totalOut)}\n` +
        "3 pengeluaran terbaru:\n" +
        last
          .map(
            (x) =>
              `• ${rp(x.nominal)} — ${
                x.deskripsi || x.keterangan || x.note || "pengeluaran"
              } (${fmtDate(x.tanggal || x.created_at)})`
          )
          .join("\n")
      );
    }
    return `📤 Total pengeluaran tercatat: ${rp(kas.totalOut)}`;
  }

  if (has(t, /\b(pending|menunggu|belum verifikasi|belum diverifikasi|belum di approve|belum disetujui)\b/)) {
    if (isAdmin)
      return `⏳ Ada ${kas.pendingCount} transaksi menunggu verifikasi.\nBuka panel admin → tab Verifikasi.`;
    const p = mine.filter((x) => x.status === "pending").length;
    return `⏳ Anda punya ${p} transaksi menunggu verifikasi admin.`;
  }

  if (has(t, /\b(berapa transaksi|jumlah transaksi|total transaksi)\b/)) {
    if (isAdmin) {
      if (filterActive)
        return `📄 Total transaksi: ${kas.transaksi?.length || 0}\n📅 Setelah filter: ${adminTx.length}`;
      return `📄 Total transaksi tercatat: ${kas.transaksi?.length || 0}`;
    }
    return `📄 Anda memiliki ${mine.length} transaksi.`;
  }

  if (has(t, /\b(transaksi terakhir|transaksi terbaru|riwayat|history|recent|terakhir)\b/)) {
    const src = isAdmin ? adminTx : mine;
    const last = (src || []).slice(0, 3);
    if (!last.length) return "Belum ada transaksi yang tercatat.";
    return (
      "🧾 3 transaksi terakhir:\n" +
      last
        .map(
          (x) =>
            `• ${rp(x.nominal)} — ${fmtDate(
              x.created_at || x.tanggal
            )} — status: ${x.status || "-"}`
        )
        .join("\n")
    );
  }

  if (has(t, /\b(settlement|lunas|ditolak|pending artinya|arti status|status transaksi)\b/))
    return (
      "ℹ️ Arti status transaksi:\n" +
      "• pending → menunggu verifikasi admin\n" +
      "• settlement → sudah disetujui / lunas\n" +
      "• ditolak → tidak memenuhi kriteria (lihat alasan penolakan)"
    );

  if (has(t, /\b(cara bayar|bayar|upload|unggah|bukti|transfer|setor|kirim bukti|upload bukti)\b/))
    return (
      "💳 Cara membayar:\n" +
      "1. Buka form pembayaran di dashboard\n" +
      "2. Isi nominal sesuai tagihan\n" +
      "3. Upload foto bukti transfer\n" +
      "4. Tunggu verifikasi admin"
    );

  if (has(t, /\b(verifikasi|approve|setujui|validasi|acc)\b/)) {
    if (isAdmin)
      return "✅ Sebagai admin: buka panel admin → tab Verifikasi → cek bukti → klik Setujui atau Tolak (isi alasan).";
    return "✅ Verifikasi dilakukan oleh admin. Pastikan bukti transfer jelas agar cepat disetujui.";
  }

  if (has(t, /\b(export|csv|pdf|cetak|laporan|download|unduh|print)\b/))
    return "📊 Klik 'Export CSV' untuk data mentah, atau 'Print PDF' untuk laporan siap cetak.\nPastikan pop-up diizinkan di browser Anda.";

  if (has(t, /\b(filter|periode|bulan ini|rentang|tanggal)\b/)) {
    const info = filterActive
      ? `Filter aktif: ${fmtDate(kas.filterStartDate)} — ${fmtDate(kas.filterEndDate)}`
      : "Belum ada filter aktif (menampilkan semua data).";
    return `🔎 ${info}\nGunakan panel filter untuk memilih tanggal / anggota / status.`;
  }

  if (has(t, /\b(profil|ganti nama|ganti password|kata sandi|ubah akun|ganti sandi)\b/))
    return "⚙️ Buka panel 'Profil' di dashboard untuk mengubah nama atau kata sandi.";

  if (has(t, /\b(siapa admin|admin itu|role|peran)\b/)) {
    if (isAdmin)
      return "👑 Anda admin: bisa verifikasi pembayaran, catat pengeluaran, kelola anggota, dan lihat semua transaksi.";
    return "👑 Admin adalah pengelola kas yang memverifikasi pembayaran dan mencatat pengeluaran organisasi.";
  }

  if (isAdmin && has(t, /\b(anggota|member|jumlah user|berapa user)\b/))
    return `👥 Jumlah anggota terdaftar: ${(kas.anggotaList || []).length}`;

  return (
    "Maaf, saya belum paham 🤔\n" +
    "Coba tanya misalnya:\n" +
    "• 'berapa saldo?'\n" +
    "• 'transaksi terakhir'\n" +
    "• 'berapa pending?'\n" +
    "• 'cara upload bukti'\n" +
    "• 'fitur apa saja?'"
  );
};

/* -------------------- Build AI context -------------------- */
const buildContext = (user, kas) => ({
  role: kas?.isAdmin ? "admin" : "member",
  name: user?.name || "-",
  totals: {
    saldoBersih: kas?.saldoBersih || 0,
    totalIn: kas?.totalIn || 0,
    totalOut: kas?.totalOut || 0,
    totalVerifiedUser: kas?.totalVerifiedUser || 0,
  },
  counts: {
    transaksi: kas?.transaksi?.length || 0,
    pengeluaran: kas?.kasKeluar?.length || 0,
    pending: kas?.pendingCount || 0,
    anggota: kas?.anggotaList?.length || 0,
  },
  filter: {
    active: !!kas?.hasActiveFilter,
    startDate: kas?.filterStartDate || null,
    endDate: kas?.filterEndDate || null,
  },
  recentTransactions: (kas?.isAdmin
    ? kas?.filteredTransaksiAdmin
    : kas?.myTransaksiFiltered
  )
    ?.slice(0, 5)
    .map((t) => ({
      nominal: t.nominal,
      status: t.status,
      tanggal: t.created_at || t.tanggal,
    })),
});

/* -------------------- Kategori & chips -------------------- */
const CATEGORIES = [
  {
    key: "umum",
    label: "💬 Umum",
    chips: ["Halo", "Fitur apa saja?", "Apa itu kas?", "Panduan singkat"],
  },
  {
    key: "keuangan",
    label: "💰 Keuangan",
    chips: ["Berapa saldo?", "Total pemasukan", "Total pengeluaran", "Pengeluaran terbaru"],
  },
  {
    key: "transaksi",
    label: "📄 Transaksi",
    chips: ["Transaksi terakhir", "Berapa pending?", "Total transaksi", "Arti status"],
  },
  {
    key: "panduan",
    label: "💳 Panduan",
    chips: ["Cara bayar", "Cara upload bukti", "Cara verifikasi", "Export laporan", "Filter periode"],
  },
  {
    key: "akun",
    label: "⚙️ Akun",
    chips: ["Ganti password", "Info profil", "Siapa admin?", "Jumlah anggota"],
  },
];

const filterChipsByRole = (chips, isAdmin) => {
  if (isAdmin) return chips;
  return chips.filter(
    (c) => !/verifikasi|jumlah anggota|pengeluaran terbaru/i.test(c)
  );
};

/* ============================================================
   Main component
   ============================================================ */
export default function ChatBot({ user, kas }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState(() => [
    {
      from: "bot",
      text: `Halo ${user?.name || "kak"} 👋\nSaya asisten virtual Kas Organisasi.\nTanya saya soal saldo, transaksi, cara bayar, verifikasi, atau laporan.`,
    },
  ]);

  // Fitur: AI toggle & voice
  const [aiMode, setAiMode] = useState(true);
  const [aiAvailable, setAiAvailable] = useState(true); // false jika API tidak ada
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceError, setVoiceError] = useState("");

  // Fitur: kategori
  const [activeCategory, setActiveCategory] = useState("umum");

  const endRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);

  /* Reset greeting on user change */
  useEffect(() => {
    setMessages([
      {
        from: "bot",
        text: `Halo ${user?.name || "kak"} 👋\nSaya asisten virtual Kas Organisasi.\nTanya saya soal saldo, transaksi, cara bayar, verifikasi, atau laporan.`,
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  /* Auto-scroll */
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing, open]);

  /* Auto-focus */
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 60);
  }, [open]);

  /* Deteksi Web Speech API */
  useEffect(() => {
    const SR =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    setVoiceSupported(!!SR);
  }, []);

  /* Cleanup recognition */
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {}
    };
  }, []);

  /* -------------------- Ask handler -------------------- */
  const ask = useCallback(
    async (question) => {
      const q = (question ?? input).trim();
      if (!q) return;
      setInput("");
      setMessages((m) => [...m, { from: "user", text: q }]);
      setTyping(true);

      try {
        // 1. Coba AI (jika mode AI & tersedia)
        if (aiMode && aiAvailable) {
          try {
            // ⬇️ Ambil JWT dari Supabase
            const token = await getSupabaseToken();

            const res = await fetch("/api/chat", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                // ⬇️ Sisipkan JWT ke header Authorization
                ...(token && { Authorization: `Bearer ${token}` }),
              },
              body: JSON.stringify({
                question: q,
                context: buildContext(user, kas),
              }),
            });

            if (res.ok) {
              const data = await res.json();
              if (data?.reply) {
                setMessages((m) => [...m, { from: "bot", text: data.reply }]);
                setTyping(false);
                return;
              }
              if (data?.reason === "no_api_key") {
                // API key belum diset → disable AI permanen di sesi ini
                setAiAvailable(false);
                setAiMode(false);
              }
            } else if (res.status === 401) {
              // Token kadaluarsa / tidak valid
              console.warn("Sesi tidak valid, fallback ke rule-based.");
              setAiAvailable(false);
              setAiMode(false);
            }
          } catch (err) {
            console.warn("AI request failed, fallback ke rule-based:", err);
          }
        }

        // 2. Fallback rule-based
        await new Promise((r) => setTimeout(r, 250));
        const reply = buildReply(q, user, kas);
        setMessages((m) => [...m, { from: "bot", text: reply }]);
      } finally {
        setTyping(false);
      }
    },
    [input, aiMode, aiAvailable, user, kas]
  );

  /* -------------------- Voice input -------------------- */
  const toggleVoice = useCallback(() => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      return;
    }

    const SR =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) {
      setVoiceError("Browser tidak mendukung input suara.");
      setTimeout(() => setVoiceError(""), 3000);
      return;
    }

    setVoiceError("");
    const rec = new SR();
    rec.lang = "id-ID";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = (e) => {
      setListening(false);
      if (e.error !== "aborted" && e.error !== "no-speech") {
        setVoiceError(
          e.error === "not-allowed"
            ? "Izin mikrofon ditolak."
            : "Gagal mendengar suara."
        );
        setTimeout(() => setVoiceError(""), 3000);
      }
    };
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript?.trim();
      if (text) {
        setInput(text);
        // auto-kirim setelah 200ms supaya state update dulu
        setTimeout(() => ask(text), 200);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }, [listening, ask]);

  /* -------------------- UI data -------------------- */
  const currentChips = filterChipsByRole(
    CATEGORIES.find((c) => c.key === activeCategory)?.chips || [],
    kas?.isAdmin
  );

  const showChips = messages.length <= 2;

  return (
    <>
      {/* Floating Button */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Tutup chat" : "Buka chat"}
        className="fixed bottom-5 right-5 z-[60] w-14 h-14 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow-2xl shadow-orange-500/40 flex items-center justify-center text-2xl transition-transform active:scale-95"
      >
        {open ? "✕" : "💬"}
      </button>

      {/* Panel */}
      {open && (
        <div className="fixed bottom-24 right-5 z-[60] w-[94vw] max-w-[380px] h-[72vh] max-h-[560px] bg-[#0a0a12] border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-3 py-3 bg-gradient-to-r from-orange-500 to-orange-600 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-base shrink-0">
                🤖
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white leading-tight truncate">
                  Asisten Kas
                </div>
                <div className="text-[10px] text-orange-100 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-300 animate-pulse" />
                  {aiMode && aiAvailable ? "AI mode" : "Quick mode"} • siap membantu
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {/* AI Toggle */}
              <button
                onClick={() => setAiMode((v) => !v)}
                disabled={!aiAvailable}
                title={
                  !aiAvailable
                    ? "AI tidak tersedia (API key belum diset)"
                    : aiMode
                    ? "AI aktif — klik untuk mode cepat"
                    : "Mode cepat — klik untuk AI"
                }
                className={`text-[10px] font-bold px-2 py-1 rounded-md transition-colors ${
                  !aiAvailable
                    ? "bg-zinc-700/50 text-zinc-400 cursor-not-allowed"
                    : aiMode
                    ? "bg-white text-orange-600"
                    : "bg-white/20 text-white hover:bg-white/30"
                }`}
              >
                {aiMode && aiAvailable ? "🤖 AI" : "⚡ Cepat"}
              </button>
              <button
                onClick={() => setOpen(false)}
                className="text-white/80 hover:text-white text-lg leading-none px-1"
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-2xl whitespace-pre-line leading-relaxed ${
                    m.from === "user"
                      ? "bg-orange-500 text-white rounded-br-sm"
                      : "bg-zinc-800 text-zinc-100 rounded-bl-sm"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex justify-start">
                <div className="bg-zinc-800 text-zinc-400 px-3 py-2 rounded-2xl italic">
                  mengetik…
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Kategori + Chips */}
          {showChips && (
            <div className="border-t border-zinc-800 shrink-0">
              {/* Category pills */}
              <div className="flex gap-1 px-2 pt-2 overflow-x-auto scrollbar-none">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.key}
                    onClick={() => setActiveCategory(c.key)}
                    className={`text-[10px] whitespace-nowrap px-2.5 py-1 rounded-full transition-colors ${
                      activeCategory === c.key
                        ? "bg-orange-500 text-white"
                        : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800 border border-zinc-800"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              {/* Chips for active category */}
              <div className="flex flex-wrap gap-1 px-2 py-2">
                {currentChips.map((c) => (
                  <button
                    key={c}
                    onClick={() => ask(c)}
                    className="text-[10px] bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded-full px-2.5 py-1 transition-colors"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Voice error */}
          {voiceError && (
            <div className="px-3 py-1 text-[10px] text-red-400 bg-red-500/10 shrink-0">
              {voiceError}
            </div>
          )}

          {/* Input */}
          <div className="p-2 border-t border-zinc-800 flex gap-2 items-center shrink-0">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  ask();
                }
              }}
              placeholder={listening ? "Mendengarkan…" : "Tanya sesuatu…"}
              className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500"
            />
            {voiceSupported && (
              <button
                onClick={toggleVoice}
                title={listening ? "Berhenti" : "Input suara"}
                aria-label={listening ? "Berhenti" : "Input suara"}
                className={`w-9 h-9 rounded-lg flex items-center justify-center text-base transition-colors ${
                  listening
                    ? "bg-red-500 text-white animate-pulse"
                    : "bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800"
                }`}
              >
                {listening ? "⏹" : "🎤"}
              </button>
            )}
            <button
              onClick={() => ask()}
              disabled={!input.trim()}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white px-3 py-2 rounded-lg text-xs font-bold"
            >
              Kirim
            </button>
          </div>
        </div>
      )}
    </>
  );
}