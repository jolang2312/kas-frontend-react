import React, { useState, useRef, useEffect } from "react";

/* ============================================================
   ChatBot — Asisten virtual seputar web Kas Organisasi
   Rule-based, tanpa API, langsung baca data dari hook useKasData
   ============================================================ */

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
  (s || "")
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const has = (t, ...pats) => pats.some((p) => p.test(t));

const buildReply = (rawQ, user, kas) => {
  const t = normalize(rawQ);
  const isAdmin = !!kas?.isAdmin;
  const mine = kas?.myTransaksiFiltered || [];
  const adminTx = kas?.filteredTransaksiAdmin || [];
  const adminOut = kas?.filteredKasKeluarAdmin || [];
  const filterActive = !!kas?.hasActiveFilter;

  // --- SAPAAN ---
  if (has(t, /\b(halo|hai|hi|hello|hey|assalam|pagi|siang|sore|malam|selamat)\b/))
    return `Halo ${user?.name || "kak"}! 👋\nAda yang bisa saya bantu seputar kas organisasi?`;

  // --- HELP ---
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

  // --- APA ITU KAS ---
  if (has(t, /\b(apa itu kas|pengertian kas|kas adalah|definisi kas)\b/))
    return (
      "📚 Kas adalah dana bersama organisasi — berasal dari iuran/pemasukan anggota " +
      "dan dipakai untuk pengeluaran operasional. Semua tercatat di dashboard ini."
    );

  // --- SALDO ---
  if (has(t, /\b(saldo|sisa kas|kas bersih|sisa dana|total kas)\b/)) {
    if (isAdmin) {
      let msg =
        "💰 Ringkasan kas (total keseluruhan):\n" +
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

  // --- PEMASUKAN ---
  if (has(t, /\b(pemasukan|total masuk|uang masuk|pendapatan|income)\b/)) {
    if (isAdmin) return `📥 Total pemasukan tercatat: ${rp(kas.totalIn)}`;
    return `📥 Total pembayaran Anda yang terverifikasi: ${rp(kas.totalVerifiedUser)}`;
  }

  // --- PENGELUARAN ---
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

  // --- PENDING ---
  if (
    has(
      t,
      /\b(pending|menunggu|belum verifikasi|belum diverifikasi|belum di approve|belum disetujui)\b/
    )
  ) {
    if (isAdmin)
      return `⏳ Ada ${kas.pendingCount} transaksi menunggu verifikasi.\nBuka panel admin → tab Verifikasi untuk memproses.`;
    const p = mine.filter((x) => x.status === "pending").length;
    return `⏳ Anda punya ${p} transaksi yang menunggu verifikasi admin.`;
  }

  // --- JUMLAH TRANSAKSI ---
  if (has(t, /\b(berapa transaksi|jumlah transaksi|total transaksi)\b/)) {
    if (isAdmin) {
      if (filterActive)
        return `📄 Total transaksi: ${kas.transaksi?.length || 0}\n📅 Setelah filter: ${adminTx.length}`;
      return `📄 Total transaksi tercatat: ${kas.transaksi?.length || 0}`;
    }
    return `📄 Anda memiliki ${mine.length} transaksi.`;
  }

  // --- TRANSAKSI TERAKHIR ---
  if (
    has(
      t,
      /\b(transaksi terakhir|transaksi terbaru|riwayat|history|recent|terakhir)\b/
    )
  ) {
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

  // --- ARTI STATUS ---
  if (
    has(
      t,
      /\b(settlement|lunas|ditolak|pending artinya|arti status|status transaksi)\b/
    )
  )
    return (
      "ℹ️ Arti status transaksi:\n" +
      "• pending → menunggu verifikasi admin\n" +
      "• settlement → sudah disetujui / lunas\n" +
      "• ditolak → tidak memenuhi kriteria (lihat alasan penolakan)"
    );

  // --- CARA BAYAR ---
  if (
    has(
      t,
      /\b(cara bayar|bayar|upload|unggah|bukti|transfer|setor|kirim bukti|upload bukti)\b/
    )
  )
    return (
      "💳 Cara membayar:\n" +
      "1. Buka form pembayaran di dashboard\n" +
      "2. Isi nominal sesuai tagihan\n" +
      "3. Upload foto bukti transfer\n" +
      "4. Tunggu verifikasi admin"
    );

  // --- VERIFIKASI ---
  if (has(t, /\b(verifikasi|approve|setujui|validasi|acc)\b/)) {
    if (isAdmin)
      return "✅ Sebagai admin: buka panel admin → tab Verifikasi → cek bukti → klik Setujui atau Tolak (isi alasan).";
    return "✅ Verifikasi dilakukan oleh admin. Pastikan bukti transfer jelas agar cepat disetujui.";
  }

  // --- EXPORT / PRINT ---
  if (has(t, /\b(export|csv|pdf|cetak|laporan|download|unduh|print)\b/))
    return "📊 Klik 'Export CSV' untuk data mentah, atau 'Print PDF' untuk laporan siap cetak.\nPastikan pop-up diizinkan di browser Anda.";

  // --- FILTER ---
  if (has(t, /\b(filter|periode|bulan ini|rentang|tanggal)\b/)) {
    const info = filterActive
      ? `Filter aktif: ${fmtDate(kas.filterStartDate)} — ${fmtDate(kas.filterEndDate)}`
      : "Belum ada filter aktif (menampilkan semua data).";
    return `🔎 ${info}\nGunakan panel filter untuk memilih tanggal / anggota / status. Klik 'Bulan Ini' untuk filter cepat.`;
  }

  // --- PROFIL ---
  if (
    has(
      t,
      /\b(profil|ganti nama|ganti password|kata sandi|ubah akun|ganti sandi)\b/
    )
  )
    return "⚙️ Buka panel 'Profil' di dashboard untuk mengubah nama atau kata sandi.";

  // --- ADMIN INFO ---
  if (has(t, /\b(siapa admin|admin itu|role|peran)\b/)) {
    if (isAdmin)
      return "👑 Anda admin: bisa verifikasi pembayaran, catat pengeluaran, kelola anggota, dan lihat semua transaksi.";
    return "👑 Admin adalah pengelola kas yang memverifikasi pembayaran dan mencatat pengeluaran organisasi.";
  }

  // --- ANGGOTA (ADMIN) ---
  if (isAdmin && has(t, /\b(anggota|member|jumlah user|berapa user)\b/))
    return `👥 Jumlah anggota terdaftar: ${(kas.anggotaList || []).length}`;

  // --- FALLBACK ---
  return (
    "Maaf, saya belum paham 🤔\n" +
    "Coba tanya misalnya:\n" +
    "• 'berapa saldo?'\n" +
    "• 'transaksi terakhir'\n" +
    "• 'berapa pending?'\n" +
    "• 'cara upload bukti'\n" +
    "• 'export laporan'\n" +
    "• 'fitur apa saja?'"
  );
};

/* ============================================================
   Komponen UI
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
  const endRef = useRef(null);
  const inputRef = useRef(null);

  // Reset greeting kalau user berganti
  useEffect(() => {
    setMessages([
      {
        from: "bot",
        text: `Halo ${user?.name || "kak"} 👋\nSaya asisten virtual Kas Organisasi.\nTanya saya soal saldo, transaksi, cara bayar, verifikasi, atau laporan.`,
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Auto-scroll ke bawah
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing, open]);

  // Auto-focus input saat panel dibuka
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 60);
  }, [open]);

  const ask = (question) => {
    const q = (question ?? input).trim();
    if (!q) return;
    if (question == null) setInput("");
    setMessages((m) => [...m, { from: "user", text: q }]);
    setTyping(true);
    setTimeout(() => {
      const reply = buildReply(q, user, kas);
      setMessages((m) => [...m, { from: "bot", text: reply }]);
      setTyping(false);
    }, 380);
  };

  const quickChips = kas?.isAdmin
    ? [
        "Berapa saldo?",
        "Berapa pending?",
        "Transaksi terakhir",
        "Pengeluaran terbaru",
        "Cara verifikasi",
        "Jumlah anggota",
      ]
    : [
        "Berapa saldo saya?",
        "Transaksi terakhir",
        "Berapa pending?",
        "Cara upload bukti",
        "Export laporan",
      ];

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
        <div
          className="fixed bottom-24 right-5 z-[60] w-[92vw] max-w-[360px] h-[70vh] max-h-[520px] bg-[#0a0a12] border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-[fadeIn_0.15s_ease-out]"
          style={{ fontFamily: "inherit" }}
        >
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-orange-500 to-orange-600 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-base">
                🤖
              </div>
              <div>
                <div className="text-sm font-bold text-white leading-tight">
                  Asisten Kas
                </div>
                <div className="text-[10px] text-orange-100 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-300 animate-pulse" />
                  Online • siap membantu
                </div>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="text-white/80 hover:text-white text-lg leading-none px-1"
              aria-label="Tutup"
            >
              ✕
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${
                  m.from === "user" ? "justify-end" : "justify-start"
                }`}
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

          {/* Quick Chips */}
          {showChips && (
            <div className="px-2 pb-1 flex flex-wrap gap-1 shrink-0">
              {quickChips.map((c) => (
                <button
                  key={c}
                  onClick={() => ask(c)}
                  className="text-[10px] bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded-full px-2.5 py-1 transition-colors"
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="p-2 border-t border-zinc-800 flex gap-2 shrink-0">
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
              placeholder="Tanya sesuatu…"
              className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500"
            />
            <button
              onClick={() => ask()}
              disabled={!input.trim()}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white px-3 rounded-lg text-xs font-bold"
            >
              Kirim
            </button>
          </div>
        </div>
      )}
    </>
  );
}