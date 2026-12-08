import React, { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "../supabaseClient";
import {
  MessageSquare,
  X,
  Send,
  Paperclip,
  Volume2,
  VolumeX,
  Trash2,
  Sparkles,
  RefreshCw,
  RotateCcw,
  Download,
  Printer,
  Share2,
  ExternalLink,
  CheckCircle2,
  PlusCircle,
  Eye,
  Check,
  FilePlus2,
} from "lucide-react";
import { buildMasYudContext, runMasYudLocal } from "../utils/masYudEngine";
import { compressImage, formatRupiah } from "../utils/formatters";

const getSupabaseToken = async () => {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
};

const speakText = (text) => {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const cleanText = String(text || "")
    .replace(/\[.*?\]/g, "")
    .replace(/[*_`#]/g, "");
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = "id-ID";
  utterance.rate = 1.02;
  window.speechSynthesis.speak(utterance);
};

function parseReceiptDataTag(rawText) {
  const match = String(rawText || "").match(/\[RECEIPT_DATA:(\{[\s\S]*?\})\]/);
  if (!match) return { cleanText: rawText, receiptData: null };
  let parsed = null;
  try {
    parsed = JSON.parse(match[1]);
  } catch {
    parsed = null;
  }
  const cleanText = String(rawText || "").replace(match[0], "").trim();
  return { cleanText, receiptData: parsed };
}

function FormattedText({ text }) {
  const lines = String(text || "").split("\n");
  return (
    <div className="space-y-1">
      {lines.map((line, lineIdx) => {
        const parts = line.split(/(\*\*[^*]+\*\*|_[^_]+_)/g);
        return (
          <p key={lineIdx} className={line.trim() === "" ? "h-1.5" : "leading-relaxed"}>
            {parts.map((part, i) => {
              if (part.startsWith("**") && part.endsWith("**")) {
                return (
                  <strong key={i} className="font-bold text-white">
                    {part.slice(2, -2)}
                  </strong>
                );
              }
              if (part.startsWith("_") && part.endsWith("_")) {
                return (
                  <em key={i} className="italic text-zinc-300">
                    {part.slice(1, -1)}
                  </em>
                );
              }
              return <React.Fragment key={i}>{part}</React.Fragment>;
            })}
          </p>
        );
      })}
    </div>
  );
}

const getCategories = (isAdmin) => [
  {
    key: "umum",
    label: "Umum",
    chips: ["Halo Mas Yud", "Fitur apa saja?", "Cara bayar kas"],
  },
  {
    key: "keuangan",
    label: "Keuangan",
    chips: isAdmin
      ? ["Berapa saldo kas?", "Siapa belum bayar bulan ini?", "Cek pending"]
      : ["Berapa saldo kas?", "Status pembayaran saya", "Total pengeluaran"],
  },
  {
    key: "masalah",
    label: "Masalah",
    chips: ["Data belum muncul", "Kenapa pembayaran ditolak?", "Hubungi Admin"],
  },
  {
    key: "aksi",
    label: "Aksi Cepat",
    chips: isAdmin
      ? ["Tambah anggota baru", "Tambah pengeluaran", "Export laporan", "Ganti password"]
      : ["Export laporan", "Filter bulan ini", "Ganti password"],
  },
];

const ACTION_TOKEN_MAP = [
  { token: "[ACTION:REFRESH_DATA]", type: "REFRESH_DATA", label: "Sinkronkan Data" },
  { token: "[ACTION:RESET_FILTER]", type: "RESET_FILTER", label: "Reset Filter" },
  { token: "[ACTION:FILTER_PENDING]", type: "FILTER_PENDING", label: "Buka Tabel Pending" },
  { token: "[ACTION:FILTER_THIS_MONTH]", type: "FILTER_THIS_MONTH", label: "Filter Bulan Ini" },
  { token: "[ACTION:EXPORT_CSV]", type: "EXPORT_CSV", label: "Download CSV" },
  { token: "[ACTION:PRINT_PDF]", type: "PRINT_PDF", label: "Cetak PDF" },
];

const buildWelcomeMessage = (user, isAdmin, pendingCount, rejectedCount) => {
  const firstName = user?.name?.split(" ")[0] || "Kak";
  const alertLine =
    isAdmin && pendingCount > 0
      ? `\n\nAda **${pendingCount} pembayaran menunggu** verifikasi.`
      : !isAdmin && rejectedCount > 0
      ? `\n\nAda **${rejectedCount} pembayaran ditolak** yang bisa saya bantu cek.`
      : "";

  return {
    from: "bot",
    text: `Halo **${firstName}**! Saya **Mas Yud**, asisten kas Southern Base.\n\nTanyakan saldo, cek status, kirim foto struk transfer (bisa **auto-isi ke formulir**), atau verifikasi setoran langsung dari sini.${alertLine}`,
    showPendingCards: isAdmin && pendingCount > 0,
    actions:
      isAdmin && pendingCount > 0
        ? [{ type: "FILTER_PENDING", label: "Buka Tabel Pending" }]
        : [],
  };
};

export default function ChatBot({
  user,
  kas,
  onRegisterMember,
  onAddExpense,
  onChangePassword,
  onApprovePending,
  onRejectPending,
  onViewProof,
  onPrefillReceipt,
  onTriggerAction,
}) {
  const isAdmin = !!kas?.isAdmin;
  const pendingCount = kas?.pendingCount || 0;
  const rejectedCount = kas?.myRejectedList?.length || 0;

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState(() => [
    buildWelcomeMessage(user, isAdmin, pendingCount, rejectedCount),
  ]);

  const [botMode, setBotMode] = useState("CHAT");
  const [formData, setFormData] = useState({});

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [activeCategory, setActiveCategory] = useState("umum");

  const endRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);

  const categories = getCategories(isAdmin);

  const resetWelcome = () => {
    setMessages([buildWelcomeMessage(user, isAdmin, pendingCount, rejectedCount)]);
    setBotMode("CHAT");
    setFormData({});
  };

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing, open]);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const startFlow = useCallback(
    (flowType) => {
      if (flowType === "ADD_MEMBER") {
        if (!isAdmin) {
          setMessages((m) => [
            ...m,
            { from: "bot", text: "Maaf, hanya **Admin** yang bisa mendaftarkan anggota baru." },
          ]);
          return;
        }
        setBotMode("ADD_MEMBER_NAME");
        setFormData({});
        setMessages((m) => [
          ...m,
          {
            from: "bot",
            text: "Siap, mari daftarkan anggota baru.\nKetik **Nama Lengkap** anggota tersebut:",
          },
        ]);
      } else if (flowType === "CREATE_EXPENSE") {
        if (!isAdmin) {
          setMessages((m) => [
            ...m,
            { from: "bot", text: "Maaf, hanya **Admin** yang bisa mencatat pengeluaran kas." },
          ]);
          return;
        }
        setBotMode("CREATE_EXPENSE_TITLE");
        setFormData({});
        setMessages((m) => [
          ...m,
          {
            from: "bot",
            text: "Baik, mari catat pengeluaran baru.\nKetik **Keterangan Keperluan** (contoh: _Beli Konsumsi Rapat_):",
          },
        ]);
      } else if (flowType === "CHANGE_PASSWORD") {
        setBotMode("CHANGE_PASS");
        setFormData({});
        setMessages((m) => [
          ...m,
          {
            from: "bot",
            text: "Baik, silakan ketik **Password Baru** Anda (minimal 4 karakter):",
          },
        ]);
      }
    },
    [isAdmin]
  );

  const handleActionClick = (action) => {
    if (!action) return;
    if (action.type === "ADD_MEMBER" || action.type === "CREATE_EXPENSE" || action.type === "CHANGE_PASSWORD") {
      startFlow(action.type);
      return;
    }
    if (action.type === "ESCALATE") {
      window.open(
        "https://wa.me/6285736455517?text=Halo%20Admin%20Southern%20Base,%20saya%20butuh%20bantuan%20terkait%20aplikasi%20Kas.",
        "_blank",
        "noopener,noreferrer"
      );
      return;
    }
    if (onTriggerAction) {
      onTriggerAction(action.type);
      if (action.type === "REFRESH_DATA") {
        setMessages((m) => [
          ...m,
          { from: "bot", text: "✅ Data kas sedang disinkronkan ulang dari server." },
        ]);
      } else if (action.type === "RESET_FILTER") {
        setMessages((m) => [
          ...m,
          { from: "bot", text: "✅ Semua filter telah direset. Semua data kini ditampilkan." },
        ]);
      } else if (action.type === "FILTER_PENDING") {
        setOpen(false);
      }
    }
  };

  const handleApplyReceipt = useCallback(
    (receiptData) => {
      if (!onPrefillReceipt || !receiptData) return;
      const now = new Date();
      onPrefillReceipt({
        key: `masyud-${now.getTime()}`,
        source: "mas-yud",
        amount: parseInt(receiptData.amount, 10) || 20000,
        date: receiptData.date || now.toISOString().split("T")[0],
        keterangan: receiptData.sender ? `Transfer ${receiptData.sender}` : "",
        payment_method: receiptData.method || "DANA",
      });
      setOpen(false);
    },
    [onPrefillReceipt]
  );

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessages((m) => [
        ...m,
        { from: "bot", text: "File harus berupa gambar (JPG, PNG, atau WEBP)." },
      ]);
      return;
    }
    try {
      const compressed = await compressImage(file, 900, 0.7);
      setImagePreview(compressed);
      setImageFile(file);
    } catch {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
        setImageFile(file);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const ask = useCallback(
    async (question) => {
      const q = (question ?? input).trim();
      if (!q && !imageFile) return;

      const isPasswordStep = botMode === "CHANGE_PASS" || botMode === "ADD_MEMBER_PASS";
      setInput("");
      setMessages((m) => [
        ...m,
        { from: "user", text: isPasswordStep ? "••••••••" : q, image: imagePreview },
      ]);
      const currentImageBase64 = imagePreview;
      clearImage();

      // Guided flows
      if (botMode === "ADD_MEMBER_NAME") {
        setFormData({ name: q });
        setBotMode("ADD_MEMBER_EMAIL");
        setMessages((m) => [
          ...m,
          { from: "bot", text: `Nama: **${q}**.\nSekarang ketik **Email** anggota baru:` },
        ]);
        return;
      }

      if (botMode === "ADD_MEMBER_EMAIL") {
        if (!q.includes("@") || !q.includes(".")) {
          setMessages((m) => [
            ...m,
            { from: "bot", text: "Format email kurang tepat. Ketik ulang **Email** yang valid:" },
          ]);
          return;
        }
        setFormData((prev) => ({ ...prev, email: q.toLowerCase() }));
        setBotMode("ADD_MEMBER_PASS");
        setMessages((m) => [
          ...m,
          { from: "bot", text: `Email: **${q.toLowerCase()}**.\nTerakhir, ketik **Password** awal:` },
        ]);
        return;
      }

      if (botMode === "ADD_MEMBER_PASS") {
        setTyping(true);
        const payload = {
          name: formData.name,
          email: formData.email,
          password: q,
          role: "anggota",
        };
        try {
          const success = await onRegisterMember(payload);
          const msg = success
            ? `✅ Beres! Anggota **${payload.name}** berhasil didaftarkan dan langsung bisa login.`
            : `❌ Gagal mendaftarkan anggota. Email mungkin sudah terdaftar.`;
          setMessages((m) => [...m, { from: "bot", text: msg }]);
          if (success && autoSpeak) speakText("Anggota baru berhasil didaftarkan.");
        } catch {
          setMessages((m) => [...m, { from: "bot", text: "❌ Terjadi kesalahan sistem saat menyimpan." }]);
        }
        setBotMode("CHAT");
        setFormData({});
        setTyping(false);
        return;
      }

      if (botMode === "CREATE_EXPENSE_TITLE") {
        setFormData({ title: q });
        setBotMode("CREATE_EXPENSE_AMOUNT");
        setMessages((m) => [
          ...m,
          { from: "bot", text: `Keperluan: **${q}**.\nSekarang ketik **Nominal (Rp)** (contoh: _50000_):` },
        ]);
        return;
      }

      if (botMode === "CREATE_EXPENSE_AMOUNT") {
        const numeric = parseInt(q.replace(/[^0-9]/g, ""), 10) || 0;
        if (numeric < 1000) {
          setMessages((m) => [
            ...m,
            { from: "bot", text: "Nominal terlalu kecil atau tidak valid. Masukkan nominal minimal 1000:" },
          ]);
          return;
        }
        setTyping(true);
        try {
          const today = new Date().toISOString().split("T")[0];
          const ok = await onAddExpense({
            title: formData.title,
            amount: numeric,
            expense_date: today,
          });
          const msg = ok
            ? `✅ Pengeluaran **${formData.title}** sebesar **Rp ${numeric.toLocaleString("id-ID")}** berhasil dicatat!`
            : `❌ Gagal mencatat pengeluaran.`;
          setMessages((m) => [...m, { from: "bot", text: msg }]);
        } catch {
          setMessages((m) => [...m, { from: "bot", text: "❌ Terjadi kesalahan saat menyimpan pengeluaran." }]);
        }
        setBotMode("CHAT");
        setFormData({});
        setTyping(false);
        return;
      }

      if (botMode === "CHANGE_PASS") {
        if (q.length < 4) {
          setMessages((m) => [
            ...m,
            { from: "bot", text: "Password minimal **4 karakter**. Silakan ketik ulang:" },
          ]);
          return;
        }
        setTyping(true);
        try {
          const success = await onChangePassword(user.name, q);
          const msg = success
            ? "✅ Password akun Anda berhasil diperbarui!"
            : "❌ Gagal mengubah password.";
          setMessages((m) => [...m, { from: "bot", text: msg }]);
          if (success && autoSpeak) speakText("Password berhasil diubah.");
        } catch {
          setMessages((m) => [...m, { from: "bot", text: "❌ Terjadi kesalahan sistem." }]);
        }
        setBotMode("CHAT");
        setTyping(false);
        return;
      }

      // Normal Chat: Gemini AI + Smart Local Engine
      setTyping(true);
      try {
        let apiReason = null;
        try {
          const token = await getSupabaseToken();
          const res = await fetch("/api/chat", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token && { Authorization: `Bearer ${token}` }),
            },
            body: JSON.stringify({
              question: q || "Tolong analisis gambar struk transfer ini.",
              context: buildMasYudContext(user, kas),
              imageBase64: currentImageBase64,
              history: messages.slice(-6).map((m) => ({ from: m.from, text: m.text })),
              userSession: user ? { id: user.id, email: user.email } : null,
            }),
          });

          if (res.ok) {
            const data = await res.json();
            apiReason = data?.reason || null;

            if (data?.reply) {
              let replyText = data.reply;

              if (replyText.includes("[ACTION:ADD_MEMBER]")) {
                startFlow("ADD_MEMBER");
                return;
              }
              if (replyText.includes("[ACTION:CREATE_EXPENSE]")) {
                startFlow("CREATE_EXPENSE");
                return;
              }
              if (replyText.includes("[ACTION:CHANGE_PASSWORD]")) {
                startFlow("CHANGE_PASSWORD");
                return;
              }

              const showPendingCards =
                isAdmin &&
                (replyText.includes("[ACTION:VERIFY_PENDING]") ||
                  replyText.includes("[ACTION:FILTER_PENDING]"));
              replyText = replyText.replaceAll("[ACTION:VERIFY_PENDING]", "").trim();

              const { cleanText, receiptData } = parseReceiptDataTag(replyText);
              replyText = cleanText;

              const detectedActions = [];
              ACTION_TOKEN_MAP.forEach((item) => {
                if (replyText.includes(item.token)) {
                  replyText = replyText.replaceAll(item.token, "").trim();
                  detectedActions.push({ type: item.type, label: item.label });
                }
              });

              if (replyText.includes("[ESCALATE]")) {
                replyText = replyText.replaceAll("[ESCALATE]", "").trim();
                detectedActions.push({ type: "ESCALATE", label: "Hubungi Admin (WA)" });
              }

              setMessages((m) => [
                ...m,
                {
                  from: "bot",
                  text: replyText,
                  receiptData,
                  showPendingCards,
                  actions: detectedActions,
                },
              ]);
              if (autoSpeak) speakText(replyText);
              return;
            }
          }
        } catch {
          // fallback cleanly
        }

        // Image sent without active GEMINI_API_KEY
        if (currentImageBase64) {
          const hint =
            apiReason === "missing_gemini_api_key"
              ? "Layanan Vision AI belum aktif karena `GEMINI_API_KEY` belum dipasang di Vercel."
              : "Layanan Vision AI sedang tidak tersedia.";
          setMessages((m) => [
            ...m,
            {
              from: "bot",
              text: `${hint}\n\nAnda tetap bisa langsung mengunggah bukti transfer di **Formulir Pembayaran Kas** agar diverifikasi Admin, atau isi nominal secara manual.`,
              actions: [{ type: "ESCALATE", label: "Kirim ke Admin (WA)" }],
            },
          ]);
          return;
        }

        // Smart local reasoning engine
        await new Promise((r) => setTimeout(r, 180));
        const localRes = runMasYudLocal(q, user, kas);

        if (localRes.triggerFlow) {
          startFlow(localRes.triggerFlow);
          return;
        }

        setMessages((m) => [
          ...m,
          {
            from: "bot",
            text: localRes.text,
            showPendingCards: !!localRes.showPendingCards,
            actions: localRes.actions || [],
          },
        ]);
        if (autoSpeak) speakText(localRes.text);
      } finally {
        setTyping(false);
      }
    },
    [
      input,
      imageFile,
      imagePreview,
      botMode,
      formData,
      user,
      kas,
      isAdmin,
      messages,
      autoSpeak,
      onRegisterMember,
      onAddExpense,
      onChangePassword,
      startFlow,
    ]
  );

  const currentChips = categories.find((c) => c.key === activeCategory)?.chips || [];
  const livePendingList = (kas?.pendingTransactions || []).slice(0, 4);

  const renderActionIcon = (type) => {
    switch (type) {
      case "REFRESH_DATA":
        return <RefreshCw className="w-3 h-3" />;
      case "RESET_FILTER":
        return <RotateCcw className="w-3 h-3" />;
      case "EXPORT_CSV":
        return <Download className="w-3 h-3" />;
      case "PRINT_PDF":
        return <Printer className="w-3 h-3" />;
      case "COPY_WA":
        return <Share2 className="w-3 h-3" />;
      case "FILTER_PENDING":
        return <CheckCircle2 className="w-3 h-3" />;
      case "CREATE_EXPENSE":
        return <PlusCircle className="w-3 h-3" />;
      case "ESCALATE":
        return <ExternalLink className="w-3 h-3" />;
      default:
        return <Sparkles className="w-3 h-3" />;
    }
  };

  return (
    <>
      {/* Floating Mas Yud Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Tutup chat Mas Yud" : "Buka chat Mas Yud"}
        className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 sm:bottom-5 sm:right-5 z-[60] h-13 px-4 py-3 rounded-full bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white shadow-2xl shadow-orange-950/50 flex items-center gap-2 transition-transform active:scale-95 cursor-pointer border border-orange-400/40"
      >
        {open ? (
          <X className="w-5 h-5" />
        ) : (
          <>
            <div className="relative">
              <MessageSquare className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-orange-600" />
            </div>
            <span className="text-xs font-extrabold tracking-wide">Mas Yud</span>
          </>
        )}
      </button>

      {/* Mas Yud Chat Panel */}
      {open && (
        <div className="fixed inset-x-3 bottom-20 sm:inset-x-auto sm:right-5 sm:bottom-24 z-[60] sm:w-[400px] h-[75dvh] max-h-[640px] bg-[#0a0a10] border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-up">
          {/* Header */}
          <div className="px-3.5 py-3 bg-gradient-to-r from-orange-600 to-amber-600 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-xs font-black text-white tracking-tight">
                MY
              </div>
              <div>
                <div className="text-sm font-extrabold text-white leading-tight flex items-center gap-1.5">
                  <span>Mas Yud</span>
                  <span className="px-1.5 py-0.2 rounded bg-black/25 text-[9px] font-mono uppercase">
                    Asisten Kas
                  </span>
                </div>
                <div className="text-[10px] text-orange-100 flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                  <span>Online • Siap Bantu & Atasi Kendala</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={resetWelcome}
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition cursor-pointer"
                title="Bersihkan percakapan"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAutoSpeak((v) => !v)}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  autoSpeak ? "bg-white/25 text-white" : "text-white/75 hover:bg-white/15"
                }`}
                title={autoSpeak ? "Matikan suara Mas Yud" : "Nyalakan suara Mas Yud"}
              >
                {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-white/85 hover:text-white hover:bg-white/15 transition cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Chat Area */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs bg-[#07070b]">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex flex-col ${m.from === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[90%] px-3.5 py-2.5 rounded-2xl ${
                    m.from === "user"
                      ? "bg-orange-600 text-white rounded-br-sm shadow-sm"
                      : "bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-bl-sm"
                  }`}
                >
                  {m.image && (
                    <img
                      src={m.image}
                      alt="Lampiran"
                      decoding="async"
                      className="w-full h-auto rounded-lg mb-2 max-h-40 object-cover border border-white/15"
                    />
                  )}
                  <FormattedText text={m.text} />

                  {/* Auto-fill Form from Receipt Button (Anggota) */}
                  {m.receiptData && !isAdmin && onPrefillReceipt && (
                    <div className="mt-2.5 pt-2.5 border-t border-zinc-800">
                      <button
                        type="button"
                        onClick={() => handleApplyReceipt(m.receiptData)}
                        className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        <span>
                          Isi ke Formulir (Rp {formatRupiah(m.receiptData.amount || 20000)})
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Interactive Pending Verification Cards inside Chat (Admin Only) */}
                  {m.showPendingCards && isAdmin && (
                    <div className="mt-2.5 pt-2.5 border-t border-zinc-800 space-y-2">
                      {livePendingList.length === 0 ? (
                        <div className="text-[11px] text-emerald-400 font-semibold">
                          ✓ Semua antrean pending sudah selesai diverifikasi!
                        </div>
                      ) : (
                        livePendingList.map((p) => (
                          <div
                            key={p.id}
                            className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-bold text-white text-[11px] truncate">
                                  {p.payer_name || "-"}
                                </div>
                                <div className="text-[10px] text-zinc-400 font-mono">
                                  {p.transaction_date || "-"} • {p.payment_method || "DANA"}
                                </div>
                              </div>
                              <div className="font-mono font-bold text-emerald-400 text-[11px] shrink-0">
                                +Rp {formatRupiah(p.amount || p.jumlah)}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {onViewProof && (
                                <button
                                  type="button"
                                  onClick={() => onViewProof(p)}
                                  className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" /> Bukti
                                </button>
                              )}
                              {onApprovePending && (
                                <button
                                  type="button"
                                  onClick={() => onApprovePending(p.id)}
                                  className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3 h-3" /> Setujui
                                </button>
                              )}
                              {onRejectPending && (
                                <button
                                  type="button"
                                  onClick={() => onRejectPending(p.id)}
                                  className="flex-1 py-1 px-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <X className="w-3 h-3" /> Tolak
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Action Buttons from Mas Yud */}
                {Array.isArray(m.actions) && m.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5 max-w-[90%]">
                    {m.actions.map((act, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleActionClick(act)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer border ${
                          act.type === "ESCALATE"
                            ? "bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500/40"
                            : "bg-zinc-900 hover:bg-zinc-800 text-orange-300 border-orange-500/30"
                        }`}
                      >
                        {renderActionIcon(act.type)}
                        <span>{act.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {typing && (
              <div className="flex justify-start">
                <div className="bg-zinc-900 border border-zinc-800 text-zinc-400 px-3.5 py-2 rounded-2xl text-[11px] italic">
                  Mas Yud sedang menyiapkan jawaban...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Cancel Guided Flow Bar */}
          {botMode !== "CHAT" && (
            <div className="px-3 py-1.5 bg-orange-950/50 border-t border-orange-500/30 flex items-center justify-between text-[11px] text-orange-200 shrink-0">
              <span>Mode input aktif — ketik data atau batalkan</span>
              <button
                type="button"
                onClick={() => {
                  setBotMode("CHAT");
                  setFormData({});
                  setMessages((m) => [
                    ...m,
                    { from: "bot", text: "Oke, proses dibatalkan. Ada lagi yang bisa Mas Yud bantu?" },
                  ]);
                }}
                className="text-orange-400 hover:text-white font-bold px-2 py-0.5 cursor-pointer"
              >
                Batalkan
              </button>
            </div>
          )}

          {/* Category Quick Menu & Chips */}
          {botMode === "CHAT" && (
            <div className="border-t border-zinc-800/90 bg-zinc-950/90 px-2.5 py-2 space-y-1.5 shrink-0">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {categories.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setActiveCategory(cat.key)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${
                      activeCategory === cat.key
                        ? "bg-orange-600 text-white"
                        : "bg-zinc-900 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {currentChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => ask(chip)}
                    className="text-[11px] bg-zinc-900 text-zinc-300 border border-zinc-800 rounded-full px-3 py-1 hover:bg-zinc-800 hover:text-white whitespace-nowrap shrink-0 cursor-pointer transition"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Preview Gambar */}
          {imagePreview && (
            <div className="px-3 py-2 bg-zinc-900 border-t border-zinc-800 flex items-center gap-2 shrink-0">
              <img
                src={imagePreview}
                alt="Preview"
                decoding="async"
                className="w-11 h-11 object-cover rounded-lg border border-zinc-700"
              />
              <div className="flex-1 text-[11px] text-zinc-300 truncate">
                Gambar siap dianalisis Mas Yud
              </div>
              <button
                type="button"
                onClick={clearImage}
                className="text-rose-400 hover:text-rose-300 text-xs font-bold px-2 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Input Area */}
          <div className="p-2.5 border-t border-zinc-800 bg-zinc-950 flex gap-2 items-center shrink-0">
            <input
              type="file"
              accept="image/*"
              hidden
              ref={fileInputRef}
              onChange={handleImageChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white hover:bg-zinc-800 transition shrink-0 cursor-pointer"
              title="Unggah Gambar / Bukti Transfer"
            >
              <Paperclip className="w-4 h-4" />
            </button>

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
              placeholder={
                botMode !== "CHAT"
                  ? "Ketik data yang diminta..."
                  : imageFile
                  ? "Tanya atau klik kirim untuk baca struk..."
                  : "Tanya Mas Yud..."
              }
              type={
                botMode === "CHANGE_PASS" || botMode === "ADD_MEMBER_PASS"
                  ? "password"
                  : "text"
              }
              className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500 transition"
            />

            <button
              type="button"
              onClick={() => ask()}
              disabled={!input.trim() && !imageFile}
              className="bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 transition shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
