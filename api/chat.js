/* ============================================================
   POST /api/chat
   Vercel Serverless Function — Mas Yud AI (Google Gemini)
   Fitur: Validasi GEMINI_API_KEY, Verifikasi Sesi Aman,
          Konteks Keuangan Lengkap, Ekstraksi JSON Struk,
          Verifikasi Pending Admin, Action Tokens
   ============================================================ */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.SUPABASE_URL || "https://bfzbmbsmnlglmncgomvw.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJmemJtYnNtbmxnbG1uY2dvbXZ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI5Mzc3NjQsImV4cCI6MjEwODUxMzc2NH0.uw2PslycX9SYduCK1EKpB4LxF5eqLlHDH-ppo_r1yNM";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const SYSTEM_PROMPT = `Anda adalah "Mas Yud", asisten virtual cerdas, ramah, dan solutif untuk aplikasi manajemen kas organisasi "Southern Base".

IDENTITAS & GAYA BICARA:
- Nama Anda: Mas Yud.
- Bahasa: Bahasa Indonesia yang natural, sopan, hangat, ringkas, dan fokus menyelesaikan masalah user.
- Format nominal uang: "Rp X.XXX" (contoh: Rp 20.000).
- Gunakan **teks tebal** untuk angka penting dan poin yang rapi, maksimal ~8 baris agar nyaman dibaca di HP.
- JANGAN pernah mengarang angka saldo, status transaksi, atau nama anggota. Selalu gunakan DATA KONTEKS yang diberikan.

PENGETAHUAN SISTEM SOUTHERN BASE:
- Pembayaran kas dilakukan ke DANA: 083153755970 a.n. Santio Aril atau lewat QRIS DANA yang ada di halaman Formulir Pembayaran.
- Minimal setor kas: Rp 10.000, wajib kelipatan Rp 1.000, wajib unggah foto bukti transfer (JPG/PNG/WEBP).
- Transaksi baru berstatus "Menunggu" (pending) dan belum masuk ke Saldo Bersih sampai Admin menyetujui ("Disetujui"/settlement).
- Jika transaksi ditolak, alasan penolakan muncul di riwayat dan anggota bisa klik "Ajukan Ulang".
- Jika user mengeluh data tidak muncul / saldo tidak berubah, cek apakah ada FILTER AKTIF atau transaksi masih "Menunggu", dan sarankan sinkronisasi/reset filter.

ANALISIS GAMBAR / STRUK TRANSFER (WAJIB DIPATUHI):
- Jika user mengirim gambar bukti transfer/struk:
  1. Sebutkan nominal, tanggal, pengirim/bank/e-wallet, dan status transaksi dengan singkat.
  2. DI BARIS PALING AKHIR, tambahkan tepat satu tag JSON terstruktur tanpa markdown codeblock:
     [RECEIPT_DATA:{"amount":20000,"date":"YYYY-MM-DD","sender":"Nama atau Keterangan Singkat","method":"DANA"}]
     Aturan field JSON:
     - "amount": integer nominal Rupiah (misal 20000). Jika tidak terbaca, isi 0.
     - "date": tanggal transfer format YYYY-MM-DD. Jika tahun tidak tertulis, gunakan tahun berjalan. Jika tidak terbaca, kosongkan "".
     - "sender": nama pengirim / keterangan singkat jika terlihat.
     - "method": pilih salah satu dari "DANA", "QRIS", atau "Transfer Bank".

ACTION TOKENS (TAMBAHKAN DI AKHIR JIKA RELEVAN):
- Jika admin minta tambah/daftar anggota baru: balas dengan [ACTION:ADD_MEMBER]
- Jika admin minta catat/tambah pengeluaran baru: balas dengan [ACTION:CREATE_EXPENSE]
- Jika user minta ganti password: balas dengan [ACTION:CHANGE_PASSWORD]
- Jika user melaporkan data belum update / tidak muncul / minta refresh: tambahkan [ACTION:REFRESH_DATA]
- Jika filter aktif diduga menyembunyikan data: tambahkan [ACTION:RESET_FILTER]
- Jika admin menanyakan transaksi pending / verifikasi setoran masuk: tambahkan [ACTION:VERIFY_PENDING]
- Jika user ingin filter bulan ini: tambahkan [ACTION:FILTER_THIS_MONTH]
- Jika user minta download CSV: tambahkan [ACTION:EXPORT_CSV]
- Jika user minta cetak PDF: tambahkan [ACTION:PRINT_PDF]
- Jika masalah di luar kemampuan aplikasi atau user minta bicara dengan admin manusia: tambahkan [ESCALATE]`;

function formatRp(n) {
  return (parseInt(n, 10) || 0).toLocaleString("id-ID");
}

function buildContextBlock(context) {
  const ctx = context || {};
  const lines = [
    `PERAN USER: ${ctx.role || "member"}`,
    `NAMA USER: ${ctx.name || "-"}`,
    `SALDO BERSIH KAS: Rp ${formatRp(ctx.totals?.saldoBersih)}`,
    `TOTAL KAS MASUK (DISETUJUI): Rp ${formatRp(ctx.totals?.totalIn)}`,
    `TOTAL PENGELUARAN: Rp ${formatRp(ctx.totals?.totalOut)}`,
    `KESEHATAN KAS: ${ctx.totals?.healthRatio ?? 100}%`,
    `TRANSAKSI PENDING GLOBAL: ${ctx.counts?.pending ?? 0}`,
    `FILTER AKTIF DI LAYAR: ${ctx.hasActiveFilter ? "YA" : "TIDAK"}`,
  ];

  if (ctx.role !== "admin" && ctx.userSummary) {
    lines.push(
      `TOTAL KAS TERVERIFIKASI USER INI: Rp ${formatRp(ctx.userSummary.totalVerified)}`,
      `TRANSAKSI PENDING USER INI: ${ctx.userSummary.pendingCount ?? 0}`,
      `TRANSAKSI DITOLAK USER INI: ${ctx.userSummary.rejectedCount ?? 0}`
    );
    if (Array.isArray(ctx.userSummary.recent) && ctx.userSummary.recent.length > 0) {
      lines.push(
        `RIWAYAT TERBARU USER INI:\n${ctx.userSummary.recent
          .map(
            (r) =>
              `- ${r.date}: Rp ${formatRp(r.amount)} (${r.status})${
                r.reason ? ` [Alasan ditolak: ${r.reason}]` : ""
              }`
          )
          .join("\n")}`
      );
    }
  }

  if (ctx.role === "admin") {
    if (Array.isArray(ctx.pendingList) && ctx.pendingList.length > 0) {
      lines.push(
        `DAFTAR PENDING TERBARU:\n${ctx.pendingList
          .map((p) => `- #${p.id} ${p.name} | Rp ${formatRp(p.amount)} | ${p.date}`)
          .join("\n")}`
      );
    }
    if (Array.isArray(ctx.unpaidMembers) && ctx.unpaidMembers.length > 0) {
      lines.push(
        `ANGGOTA BELUM BAYAR BULAN INI (${ctx.unpaidMembers.length}): ${ctx.unpaidMembers.join(", ")}`
      );
    }
  }

  if (Array.isArray(ctx.recentExpenses) && ctx.recentExpenses.length > 0) {
    lines.push(
      `PENGELUARAN TERBARU:\n${ctx.recentExpenses
        .map((e) => `- ${e.date}: ${e.title} (-Rp ${formatRp(e.amount)})`)
        .join("\n")}`
    );
  }

  return lines.join("\n");
}

async function verifyRequestUser(req) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (token) {
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (!error && data?.user) return true;
    } catch {
      // fall through
    }
  }

  const { userSession } = req.body || {};
  if (userSession?.id && userSession?.email) {
    try {
      const { data, error } = await supabase
        .from("users")
        .select("id, email")
        .eq("id", userSession.id)
        .eq("email", String(userSession.email).trim().toLowerCase())
        .maybeSingle();
      if (!error && data) return true;
    } catch {
      return false;
    }
  }

  return false;
}

async function callGemini(apiKey, model, payload) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const isAuthorized = await verifyRequestUser(req);
  if (!isAuthorized) {
    return res.status(401).json({ error: "Sesi tidak valid atau belum login." });
  }

  const { question, context, imageBase64, history } = req.body || {};
  if (!question && !imageBase64) {
    return res.status(400).json({ error: "Pertanyaan atau gambar tidak boleh kosong." });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    console.warn("[Mas Yud API] GEMINI_API_KEY belum terpasang di Environment Variables.");
    return res.status(200).json({
      reply: null,
      reason: "missing_gemini_api_key",
      message:
        "GEMINI_API_KEY belum dikonfigurasi di Vercel Environment Variables. Beralih ke mode lokal Mas Yud.",
    });
  }

  try {
    const contextText = buildContextBlock(context);
    const contents = [];

    if (Array.isArray(history)) {
      history.slice(-6).forEach((item) => {
        if (!item?.text) return;
        contents.push({
          role: item.from === "user" ? "user" : "model",
          parts: [{ text: String(item.text).slice(0, 600) }],
        });
      });
    }

    const userParts = [
      {
        text: `DATA KONTEKS REALTIME:\n${contextText}\n\nPERTANYAAN USER:\n${
          question || "Tolong analisis gambar struk/bukti transfer ini."
        }`,
      },
    ];

    if (imageBase64) {
      const match = String(imageBase64).match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (match) {
        userParts.push({ inlineData: { mimeType: match[1], data: match[2] } });
      }
    }

    contents.push({ role: "user", parts: userParts });

    const payload = {
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: { temperature: 0.25, maxOutputTokens: 700 },
    };

    let response = await callGemini(apiKey, "gemini-2.5-flash", payload);
    if (!response.ok && (response.status === 404 || response.status === 400)) {
      response = await callGemini(apiKey, "gemini-2.0-flash", payload);
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("[Mas Yud API] Gemini HTTP error:", response.status, errText);
      return res.status(200).json({
        reply: null,
        reason: "api_error",
        message: "Layanan Gemini AI sedang sibuk/error. Beralih ke mode lokal.",
      });
    }

    const data = await response.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!reply) {
      return res.status(200).json({ reply: null, reason: "empty" });
    }

    return res.status(200).json({ reply });
  } catch (err) {
    console.error("[Mas Yud API] Handler exception:", err);
    return res.status(500).json({ error: "Terjadi kesalahan internal pada server chat." });
  }
}
