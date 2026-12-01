import React, { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "../supabaseClient";

/* -------------------- Helper -------------------- */
const rp = (n) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(n) || 0);
const fmtDate = (d) => { if (!d) return "-"; try { return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }); } catch { return String(d); } };
const normalize = (s) => (s || "").toLowerCase().replace(/[^\w\s]/g, " ").replace(/\s+/g, " ").trim();
const has = (t, ...pats) => pats.some((p) => p.test(t));

const getSupabaseToken = async () => {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch { return null; }
};

// Text-to-Speech (Suara Bot)
const speakText = (text) => {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel(); // Hentikan suara sebelumnya
  const cleanText = text.replace(/\[.*?\]/g, "").replace(/[*#]/g, ""); // Hapus format markdown
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = "id-ID";
  utterance.rate = 1.0;
  window.speechSynthesis.speak(utterance);
};

/* -------------------- Rule-based fallback -------------------- */
const buildReply = (rawQ, user, kas) => {
  const t = normalize(rawQ);
  const isAdmin = !!kas?.isAdmin;

  if (has(t, /\b(halo|hai|hi|hello|assalam)\b/)) return `Halo ${user?.name || "kak"}! 👋\nAda yang bisa saya bantu?`;
  if (has(t, /\b(daftar anggota|tambah anggota|tambah user|registrasi)\b/)) return isAdmin ? "[ACTION:ADD_MEMBER]" : "Maaf, hanya Admin yang bisa mendaftarkan anggota baru.";
  if (has(t, /\b(ganti password|lupa password|reset password|ubah sandi)\b/)) return "[ACTION:CHANGE_PASSWORD]";
  if (has(t, /\b(saldo|kas bersih)\b/)) return `💰 Saldo bersih saat ini: ${rp(kas?.saldoBersih)}`;
  
  return "Maaf, saya belum paham. Coba tanya 'berapa saldo' atau 'ganti password'. [ESCALATE]";
};

/* -------------------- Build AI context -------------------- */
const buildContext = (user, kas) => ({
  role: kas?.isAdmin ? "admin" : "member",
  name: user?.name || "-",
  totals: { saldoBersih: kas?.saldoBersih || 0, totalIn: kas?.totalIn || 0, totalOut: kas?.totalOut || 0 },
  counts: { pending: kas?.pendingCount || 0 },
});

const CATEGORIES = [
  { key: "umum", label: "💬 Umum", chips: ["Halo", "Fitur apa saja?"] },
  { key: "keuangan", label: "💰 Keuangan", chips: ["Berapa saldo?", "Total pengeluaran"] },
  { key: "aksi", label: "⚡ Aksi", chips: ["Ganti password", "Tambah anggota baru"] },
];

/* ============================================================
   Main Component
   ============================================================ */
export default function ChatBot({ user, kas, onRegisterMember, onChangePassword }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState([]);
  
  // State Machine untuk Aksi
  const [botMode, setBotMode] = useState("CHAT");
  const [formData, setFormData] = useState({});

  // State untuk Gambar & Voice
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(false);

  const [aiMode, setAiMode] = useState(true);
  const [aiAvailable, setAiAvailable] = useState(true);
  const [activeCategory, setActiveCategory] = useState("umum");

  const endRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);

  // Greeting Awal
  useEffect(() => {
    setMessages([{
      from: "bot",
      text: `Halo ${user?.name || "kak"} 👋\nSaya asisten virtual Kas Organisasi.\n\nSaya bisa bantu cek saldo, ganti password, atau analisis **Bukti Transfer** (kirim gambar).`,
    }]);
  }, [user?.id]);

  useEffect(() => { if (open) endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typing, open]);
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 60); }, [open]);

  // Fungsi memproses aksi (Action Tokens)
  const handleAction = (actionType) => {
    if (actionType === "ADD_MEMBER") {
      if (!kas?.isAdmin) {
        setMessages((m) => [...m, { from: "bot", text: "⚠️ Maaf, hanya Admin yang bisa mendaftarkan anggota baru." }]);
        return;
      }
      setBotMode("ADD_MEMBER_NAME");
      setMessages((m) => [...m, { from: "bot", text: "Baik, mari daftarkan anggota baru.\nSiapa **Nama Lengkap** anggota baru?" }]);
    } 
    else if (actionType === "CHANGE_PASSWORD") {
      setBotMode("CHANGE_PASS");
      setMessages((m) => [...m, { from: "bot", text: "Baik, mari ganti password Anda.\nSilakan ketik **Password Baru** Anda:" }]);
    }
  };

  // Konversi File Gambar ke Base64
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Batas ukuran 2MB
    if (file.size > 2 * 1024 * 1024) {
      alert("Ukuran gambar maksimal 2MB");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result);
      setImageFile(file);
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /* -------------------- Core Logic: Ask -------------------- */
  const ask = useCallback(
    async (question) => {
      const q = (question ?? input).trim();
      if (!q && !imageFile) return;
      
      setInput("");
      
      // Tampilkan pesan user (dengan gambar jika ada)
      setMessages((m) => [...m, { from: "user", text: q, image: imagePreview }]);
      
      const currentImageBase64 = imagePreview;
      clearImage(); // Reset preview setelah dikirim

      // ==========================================
      // STATE MACHINE: Formulir Aksi
      // ==========================================
      if (botMode === "ADD_MEMBER_NAME") {
        setFormData({ ...formData, name: q });
        setBotMode("ADD_MEMBER_EMAIL");
        setMessages((m) => [...m, { from: "bot", text: `Nama: ${q}.\nSekarang, ketik **Email** anggota baru:` }]);
        return;
      }
      if (botMode === "ADD_MEMBER_EMAIL") {
        if (!q.includes("@")) {
          setMessages((m) => [...m, { from: "bot", text: "Format email tidak valid. Silakan ketik ulang Email:" }]);
          return;
        }
        setFormData({ ...formData, email: q });
        setBotMode("ADD_MEMBER_PASS");
        setMessages((m) => [...m, { from: "bot", text: `Email: ${q}.\nTerakhir, tentukan **Password** awal:` }]);
        return;
      }
      if (botMode === "ADD_MEMBER_PASS") {
        setTyping(true);
        const payload = { name: formData.name, email: formData.email, password: q, role: "member" };
        try {
          const success = await onRegisterMember(payload);
          const msg = success ? `✅ Berhasil! Anggota **${payload.name}** didaftarkan.` : `❌ Gagal. Email mungkin sudah dipakai.`;
          setMessages((m) => [...m, { from: "bot", text: msg }]);
          if (success && autoSpeak) speakText("Anggota berhasil didaftarkan.");
        } catch {
           setMessages((m) => [...m, { from: "bot", text: `❌ Terjadi kesalahan sistem.` }]);
        }
        setBotMode("CHAT"); setFormData({}); setTyping(false);
        return;
      }
      if (botMode === "CHANGE_PASS") {
        setTyping(true);
        try {
          const success = await onChangePassword(user.name, q);
          const msg = success ? `✅ Password berhasil diubah!` : `❌ Gagal mengubah password.`;
          setMessages((m) => [...m, { from: "bot", text: msg }]);
          if (success && autoSpeak) speakText("Password berhasil diubah.");
        } catch {
          setMessages((m) => [...m, { from: "bot", text: `❌ Terjadi kesalahan sistem.` }]);
        }
        setBotMode("CHAT"); setTyping(false);
        return;
      }

      // ==========================================
      // MODE CHAT BIASA (AI / RULE-BASED)
      // ==========================================
      setTyping(true);
      try {
        if (aiMode && aiAvailable) {
          try {
            const token = await getSupabaseToken();
            const res = await fetch("/api/chat", {
              method: "POST",
              headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
              body: JSON.stringify({ 
                question: q || "Tolong analisis gambar ini.",
                context: buildContext(user, kas),
                imageBase64: currentImageBase64 // Kirim gambar ke backend
              }),
            });

            if (res.ok) {
              const data = await res.json();
              if (data?.reply) {
                let replyText = data.reply;
                
                // Cek Action Token
                if (replyText.includes("[ACTION:ADD_MEMBER]")) { handleAction("ADD_MEMBER"); setTyping(false); return; }
                if (replyText.includes("[ACTION:CHANGE_PASSWORD]")) { handleAction("CHANGE_PASSWORD"); setTyping(false); return; }
                
                // Cek Eskalasi
                const needEscalation = replyText.includes("[ESCALATE]");
                replyText = replyText.replace("[ESCALATE]", "").trim();

                setMessages((m) => [...m, { from: "bot", text: replyText, escalate: needEscalation }]);
                if (autoSpeak) speakText(replyText);
                setTyping(false);
                return;
              }
            }
          } catch (err) { console.warn("AI failed, fallback."); }
        }

        // Fallback Rule-based
        await new Promise((r) => setTimeout(r, 300));
        const reply = buildReply(q, user, kas);
        
        if (reply === "[ACTION:ADD_MEMBER]") { handleAction("ADD_MEMBER"); }
        else if (reply === "[ACTION:CHANGE_PASSWORD]") { handleAction("CHANGE_PASSWORD"); }
        else {
          const needEscalation = reply.includes("[ESCALATE]");
          const cleanReply = reply.replace("[ESCALATE]", "").trim();
          setMessages((m) => [...m, { from: "bot", text: cleanReply, escalate: needEscalation }]);
          if (autoSpeak) speakText(cleanReply);
        }
      } finally {
        setTyping(false);
      }
    },
    [input, imageFile, imagePreview, aiMode, aiAvailable, user, kas, botMode, formData, onRegisterMember, onChangePassword, autoSpeak]
  );

  const currentChips = CATEGORIES.find((c) => c.key === activeCategory)?.chips || [];
  const showChips = messages.length <= 2 && botMode === "CHAT";

  return (
    <>
      <button onClick={() => setOpen((o) => !o)} className="fixed bottom-5 right-5 z-[60] w-14 h-14 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow-2xl flex items-center justify-center text-2xl transition-transform active:scale-95">
        {open ? "✕" : "💬"}
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-[60] w-[94vw] max-w-[380px] h-[80vh] max-h-[650px] bg-[#0a0a12] border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          
          {/* Header */}
          <div className="px-3 py-3 bg-gradient-to-r from-orange-500 to-orange-600 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-base">🤖</div>
              <div>
                <div className="text-sm font-bold text-white leading-tight">Asisten Kas AI</div>
                <div className="text-[10px] text-orange-100 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-300 animate-pulse" />
                  {aiMode && aiAvailable ? "Vision AI Active" : "Quick mode"}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {/* Toggle Suara Bot */}
              <button onClick={() => setAutoSpeak(!autoSpeak)} className={`text-sm px-1.5 py-1 rounded ${autoSpeak ? "bg-white/20 text-white" : "text-white/50"}`} title="Suara Bot">
                {autoSpeak ? "🔊" : "🔇"}
              </button>
              <button onClick={() => setOpen(false)} className="text-white/80 hover:text-white text-lg px-1">✕</button>
            </div>
          </div>

          {/* Chat Area */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col ${m.from === "user" ? "items-end" : "items-start"}`}>
                <div className={`max-w-[85%] px-3 py-2 rounded-2xl whitespace-pre-line leading-relaxed ${m.from === "user" ? "bg-orange-500 text-white rounded-br-sm" : "bg-zinc-800 text-zinc-100 rounded-bl-sm"}`}>
                  {/* Render Gambar di Bubble */}
                  {m.image && <img src={m.image} alt="Upload" className="w-full h-auto rounded-lg mb-2 max-h-40 object-cover border border-white/20" />}
                  {m.text}
                </div>
                
                {/* Tombol Eskalasi Admin jika AI menyerah */}
                {m.escalate && (
                  <a href="https://wa.me/6281234567890?text=Halo%20Admin,%20saya%20butuh%20bantuan%20di%20aplikasi%20Kas" target="_blank" rel="noreferrer" className="mt-1 bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1">
                    💬 Hubungi Admin (WhatsApp)
                  </a>
                )}
              </div>
            ))}
            {typing && <div className="flex justify-start"><div className="bg-zinc-800 text-zinc-400 px-3 py-2 rounded-2xl italic">AI sedang berpikir…</div></div>}
            <div ref={endRef} />
          </div>

          {/* Chips */}
          {showChips && (
            <div className="border-t border-zinc-800 shrink-0 px-2 py-2 flex flex-wrap gap-1">
              {currentChips.map((c) => (
                <button key={c} onClick={() => ask(c)} className="text-[10px] bg-zinc-900 text-zinc-300 border border-zinc-800 rounded-full px-2.5 py-1 hover:bg-zinc-800">
                  {c}
                </button>
              ))}
            </div>
          )}

          {/* Preview Gambar sebelum kirim */}
          {imagePreview && (
            <div className="px-3 py-2 bg-zinc-900 border-t border-zinc-800 flex items-center gap-2 shrink-0">
              <img src={imagePreview} alt="Preview" className="w-12 h-12 object-cover rounded-md border border-zinc-700" />
              <div className="flex-1 text-[10px] text-zinc-400">Gambar siap dianalisis AI</div>
              <button onClick={clearImage} className="text-red-400 text-xs font-bold px-2">✕</button>
            </div>
          )}

          {/* Input Area */}
          <div className="p-2 border-t border-zinc-800 flex gap-2 items-center shrink-0">
            {/* Tombol Upload Gambar */}
            <input type="file" accept="image/*" hidden ref={fileInputRef} onChange={handleImageChange} />
            <button onClick={() => fileInputRef.current?.click()} className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-lg hover:bg-zinc-800" title="Unggah Gambar">
              📎
            </button>

            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); } }}
              placeholder={botMode !== "CHAT" ? "Ketik data..." : (imageFile ? "Tanya tentang gambar ini..." : "Tanya sesuatu…")}
              type={botMode === "CHANGE_PASS" || botMode === "ADD_MEMBER_PASS" ? "password" : "text"}
              className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-orange-500"
            />
            
            <button onClick={() => ask()} disabled={!input.trim() && !imageFile} className="bg-orange-500 disabled:opacity-40 text-white px-3 py-2 rounded-lg text-xs font-bold">
              Kirim
            </button>
          </div>
        </div>
      )}
    </>
  );
}