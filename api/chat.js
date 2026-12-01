/* ============================================================
   POST /api/chat
   Vercel Serverless Function — proxy ke Google Gemini
   Fitur: JWT Auth, Context Data, Vision (Gambar), Action Tokens
   ============================================================ */
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

const SYSTEM_PROMPT = `Anda adalah "Asisten Kas", asisten virtual cerdas untuk aplikasi manajemen kas organisasi "Southern Base".

DAFTAR FITUR APLIKASI (Hafalkan ini!):
1. Cek Saldo & Ringkasan Kas (Total masuk, keluar, saldo bersih).
2. Cek Status Transaksi (Pending, Settlement, Ditolak).
3. Analisis Bukti Transfer (Gambar/Struk).
4. Ganti Password / Reset Password.
5. Tambah Anggota Baru (Hanya untuk Admin).
6. Export Laporan (CSV / PDF).
7. Filter Transaksi (Berdasarkan tanggal / anggota).

Tugas Anda:
- Menjawab pertanyaan user berdasarkan DAFTAR FITUR di atas atau konteks data yang diberikan.
- Jika user bertanya "fitur apa saja", sebutkan fitur-fitur di atas dengan format poin-poin yang rapi.
- Jika user mengunggah gambar (bukti transfer/struk), analisis nominal dan banknya.
- Jawab SINGKAT (maks 6 baris), ramah, Bahasa Indonesia, pakai emoji.

FITUR KHUSUS (ACTION TOKENS - WAJIB DIPATUHI):
- Jika user (admin) minta daftar anggota baru, balas HANYA dengan teks: [ACTION:ADD_MEMBER]
- Jika user minta ganti password, balas HANYA dengan teks: [ACTION:CHANGE_PASSWORD]
- Jika user bertanya hal di luar konteks kas/aplikasi, atau tampak frustrasi, tambahkan tag [ESCALATE] di akhir jawaban Anda.

ATURAN LAIN:
- Format nominal "Rp X.XXX".
- JANGAN mengarang angka saldo. Gunakan konteks data.
- Gunakan \\n untuk baris baru.`;

function buildPrompt(question, context) {
  const ctx = context || {};
  return `
PERAN: ${ctx.role || "-"}
NAMA: ${ctx.name || "-"}
SALDO: ${ctx.totals?.saldoBersih ?? "-"}
TOTAL MASUK: ${ctx.totals?.totalIn ?? "-"}
TOTAL KELUAR: ${ctx.totals?.totalOut ?? "-"}
PENDING: ${ctx.counts?.pending ?? 0}

PERTANYAAN USER: ${question || "Tolong analisis gambar ini."}
  `.trim();
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  // Verifikasi JWT Supabase
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "Token tidak ditemukan." });

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) return res.status(401).json({ error: "Sesi tidak valid." });
  } catch {
    return res.status(500).json({ error: "Gagal verifikasi sesi." });
  }

  const { question, context, imageBase64 } = req.body || {};
  if (!question && !imageBase64) return res.status(400).json({ error: "Pertanyaan/gambar kosong." });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(200).json({ reply: null, reason: "no_api_key" });

  try {
    const model = "gemini-1.5-flash"; 
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const parts = [{ text: buildPrompt(question, context) }];

    if (imageBase64) {
      const match = imageBase64.match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (match) {
        parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
      }
    }

    const payload = {
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: parts }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 500 },
    };

    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!r.ok) {
      const errText = await r.text().catch(() => "");
      console.error("Gemini error:", r.status, errText);
      return res.status(200).json({ reply: null, reason: "api_error" });
    }

    const data = await r.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!reply) return res.status(200).json({ reply: null, reason: "empty" });

    return res.status(200).json({ reply });
  } catch (err) {
    console.error("Handler error:", err);
    return res.status(500).json({ error: err.message });
  }
}