/* ============================================================
   POST /api/chat
   Vercel Serverless Function — proxy ke Google Gemini
   Fitur: JWT Auth, Context Data, Vision (Gambar), Action Tokens
   ============================================================ */
import { createClient } from "@supabase/supabase-js";

// Inisialisasi Supabase untuk verifikasi JWT
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

const SYSTEM_PROMPT = `Anda adalah "Asisten Kas", asisten virtual ramah dan cerdas untuk aplikasi manajemen kas organisasi "Southern Base".

Tugas Anda:
1. Menjawab pertanyaan seputar: saldo, pemasukan, pengeluaran, status transaksi, cara bayar/upload, fitur, dll.
2. Menganalisis gambar jika user mengunggahnya. 
   - Jika gambar adalah bukti transfer/struk: sebutkan nominal, tanggal, dan bank (jika terlihat).
   - Jika gambar adalah error/screenshot: jelaskan kemungkinan masalahnya.
3. Gunakan KONTEKS DATA yang diberikan untuk jawaban akurat (angka saldo, dll).
4. Jawab SINGKAT (maks 6 baris), ramah, Bahasa Indonesia, pakai emoji.

FITUR KHUSUS (ACTION TOKENS):
- Jika user (admin) meminta daftar anggota baru, balas HANYA: [ACTION:ADD_MEMBER]
- Jika user minta ganti password, balas HANYA: [ACTION:CHANGE_PASSWORD]
- Jika user bertanya hal di luar topik atau tampak frustrasi, tambahkan tag [ESCALATE] di akhir jawaban Anda.

ATURAN LAIN:
- Format nominal "Rp X.XXX".
- JANGAN mengarang angka. Jika data tidak tersedia, katakan belum tersedia.
- Gunakan \\n untuk baris baru.`;

// Helper untuk menyusun prompt dari context frontend
function buildPrompt(question, context) {
  const ctx = context || {};
  const lines = [
    `PERAN USER: ${ctx.role || "-"}`,
    `NAMA USER: ${ctx.name || "-"}`,
    `SALDO BERSIH: ${ctx.totals?.saldoBersih ?? "-"}`,
    `TOTAL MASUK: ${ctx.totals?.totalIn ?? "-"}`,
    `TOTAL KELUAR: ${ctx.totals?.totalOut ?? "-"}`,
    `TOTAL DIVERIFIKASI USER: ${ctx.totals?.totalVerifiedUser ?? "-"}`,
    `JUMLAH TRANSAKSI: ${ctx.counts?.transaksi ?? 0}`,
    `JUMLAH PENGELUARAN: ${ctx.counts?.pengeluaran ?? 0}`,
    `TRANSAKSI PENDING: ${ctx.counts?.pending ?? 0}`,
    `JUMLAH ANGGOTA: ${ctx.counts?.anggota ?? 0}`,
    `FILTER AKTIF: ${ctx.filter?.active ? "ya" : "tidak"}`,
    ctx.filter?.active
      ? `RENTANG FILTER: ${ctx.filter.startDate} s/d ${ctx.filter.endDate}`
      : "",
    "TRANSAKSI TERAKHIR:",
    ...((ctx.recentTransactions || []).map(
      (t, i) =>
        `  ${i + 1}. nominal=${t.nominal} status=${t.status} tanggal=${t.tanggal}`
    )),
    "",
    `PERTANYAAN USER: ${question || "Tolong analisis gambar ini."}`,
  ].filter(Boolean);

  return lines.join("\n");
}

export default async function handler(req, res) {
  // 1. Cek Method
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // 2. Verifikasi JWT Supabase
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({ error: "Token tidak ditemukan." });
  }

  try {
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return res.status(401).json({ error: "Sesi tidak valid atau sudah kadaluarsa." });
    }
  } catch (err) {
    console.error("Supabase Auth Error:", err);
    return res.status(500).json({ error: "Gagal memverifikasi sesi." });
  }

  // 3. Validasi Input
  const { question, context, imageBase64 } = req.body || {};
  if (!question && !imageBase64) {
    return res.status(400).json({ error: "Pertanyaan atau gambar tidak boleh kosong." });
  }

  // 4. Cek API Key Gemini
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({ reply: null, reason: "no_api_key" });
  }

  // 5. Panggil Gemini API
  try {
    // Model 1.5-flash sangat stabil dan mendukung input gambar (Vision)
    const model = "gemini-1.5-flash"; 
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    // Siapkan parts untuk API Gemini
    const parts = [{ text: buildPrompt(question, context) }];

    // Jika ada gambar yang diunggah, masukkan ke dalam parts
    if (imageBase64) {
      const match = imageBase64.match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (match) {
        parts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2]
          }
        });
      }
    }

    const payload = {
      systemInstruction: {
        parts: [{ text: SYSTEM_PROMPT }],
      },
      contents: [
        {
          role: "user",
          parts: parts,
        },
      ],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 500, // Sedikit dinaikkan agar AI bisa menjelaskan gambar
      },
    };

    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!r.ok) {
      const errText = await r.text().catch(() => "");
      console.error("Gemini error:", r.status, errText);
      return res.status(200).json({ reply: null, reason: "api_error", status: r.status });
    }

    const data = await r.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!reply) {
      return res.status(200).json({ reply: null, reason: "empty" });
    }

    return res.status(200).json({ reply });

  } catch (err) {
    console.error("Handler error:", err);
    return res.status(500).json({ error: err.message });
  }
}