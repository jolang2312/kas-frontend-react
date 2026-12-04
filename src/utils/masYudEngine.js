import { formatRupiah, formatStatusLabel, isStatusRejected } from "./formatters";

const normalize = (s) =>
  (s || "")
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const has = (t, ...pats) => pats.some((p) => p.test(t));

/**
 * Build rich realtime context payload for Mas Yud AI (/api/chat)
 */
export function buildMasYudContext(user, kas) {
  const isAdmin = !!kas?.isAdmin;
  const recentExpenses = (kas?.kasKeluar || []).slice(0, 5).map((e) => ({
    date: e.expense_date || "-",
    title: e.title || "-",
    amount: parseInt(e.amount || 0, 10),
  }));

  const ctx = {
    role: isAdmin ? "admin" : "member",
    name: user?.name || "-",
    hasActiveFilter: !!kas?.hasActiveFilter,
    totals: {
      saldoBersih: kas?.saldoBersih || 0,
      totalIn: kas?.totalIn || 0,
      totalOut: kas?.totalOut || 0,
      healthRatio: kas?.kasHealthRatio ?? 100,
    },
    counts: {
      pending: kas?.pendingCount || 0,
      transaksi: kas?.transaksi?.length || 0,
      expenses: kas?.kasKeluar?.length || 0,
      members: kas?.anggotaList?.length || 0,
    },
    recentExpenses,
  };

  if (isAdmin) {
    ctx.pendingList = (kas?.pendingTransactions || []).slice(0, 6).map((p) => ({
      id: p.id,
      name: p.payer_name || p.keterangan || "-",
      amount: parseInt(p.amount || p.jumlah || 0, 10),
      date: p.transaction_date || "-",
    }));
    ctx.unpaidMembers = (kas?.unpaidMembersThisMonth || []).map((m) => m.name);
  } else {
    ctx.userSummary = {
      totalVerified: kas?.totalVerifiedUser || 0,
      pendingCount: kas?.myPendingCount || 0,
      rejectedCount: kas?.myRejectedList?.length || 0,
      recent: (kas?.myTransaksiAll || []).slice(0, 5).map((r) => ({
        date: r.transaction_date || "-",
        amount: parseInt(r.amount || r.jumlah || 0, 10),
        status: formatStatusLabel(r.status),
        reason: isStatusRejected(r.status) ? r.rejection_reason || "" : "",
      })),
    };
  }

  return ctx;
}

/**
 * Smart deterministic problem-solving engine for Mas Yud.
 * Handles real diagnostics, troubleshooting, financial queries, and actionable shortcuts
 * even when running locally or offline from Gemini API.
 */
export function runMasYudLocal(rawQ, user, kas) {
  const t = normalize(rawQ);
  const isAdmin = !!kas?.isAdmin;
  const nama = user?.name || "Kak";

  // 1. Direct Action Intents
  if (has(t, /\b(daftar anggota|tambah anggota|tambah user|registrasi|buat akun)\b/)) {
    if (!isAdmin) {
      return {
        text: "Maaf, hanya **Admin** yang bisa mendaftarkan anggota baru. Jika ada anggota baru yang perlu dibuatkan akun, silakan hubungi Admin.",
        actions: [{ type: "ESCALATE", label: "Hubungi Admin (WA)" }],
      };
    }
    return { triggerFlow: "ADD_MEMBER" };
  }

  if (has(t, /\b(tambah pengeluaran|catat pengeluaran|input pengeluaran|buat pengeluaran)\b/)) {
    if (!isAdmin) {
      return {
        text: "Pencatatan pengeluaran kas hanya dapat dilakukan oleh **Admin / Bendahara**.",
      };
    }
    return { triggerFlow: "CREATE_EXPENSE" };
  }

  if (has(t, /\b(ganti password|ubah password|reset password|ubah sandi|ganti sandi)\b/)) {
    return { triggerFlow: "CHANGE_PASSWORD" };
  }

  // 2. Greetings & Identity
  if (has(t, /^(halo|hai|hi|hello|assalam|pagi|siang|sore|malam|p|permisi|mas yud|yud)\b/)) {
    const pendingInfo = isAdmin && (kas?.pendingCount || 0) > 0
      ? `\n\nCatatan: Saat ini ada **${kas.pendingCount} transaksi menunggu** verifikasi Anda.`
      : !isAdmin && (kas?.myRejectedList?.length || 0) > 0
      ? `\n\nInfo penting: Ada **${kas.myRejectedList.length} pembayaran Anda yang ditolak** dan perlu dicek.`
      : "";

    return {
      text: `Halo **${nama}**! Saya **Mas Yud**, asisten kas Southern Base.${pendingInfo}\n\nAda kendala atau informasi kas yang ingin dicek hari ini?`,
      actions:
        isAdmin && (kas?.pendingCount || 0) > 0
          ? [{ type: "FILTER_PENDING", label: `Tinjau ${kas.pendingCount} Pending` }]
          : [],
    };
  }

  // 3. Features / Help
  if (has(t, /\b(fitur|bisa apa|menu|help|bantuan|kemampuan|panduan)\b/)) {
    return {
      text:
        `**Kemampuan Mas Yud:**\n` +
        `• Cek **saldo bersih**, pemasukan, pengeluaran & kesehatan kas\n` +
        `• Cek **status pembayaran**, transaksi pending, atau alasan ditolak\n` +
        `• Bantu **atasi masalah** (data belum muncul, filter nyangkut, gagal upload)\n` +
        `• Analisis foto **bukti transfer** (kirim gambar lewat ikon klip)\n` +
        `• Export **CSV**, cetak **PDF**, atau salin ringkasan ke **WhatsApp**\n` +
        `• Ganti **password** langsung dari chat` +
        (isAdmin ? `\n• **Tambah anggota**, **catat pengeluaran**, & cek siapa yang belum bayar` : ""),
      actions: [
        { type: "REFRESH_DATA", label: "Sinkronkan Data" },
        { type: "EXPORT_CSV", label: "Download CSV" },
      ],
    };
  }

  // 4. Troubleshooting: Data tidak muncul / saldo belum update / filter nyangkut / error
  if (
    has(
      t,
      /\b(tidak muncul|ga muncul|gak muncul|belum masuk|belum berubah|belum update|error|kendala|masalah|bug|loading|lama|hilang|kosong|ngelag)\b/
    )
  ) {
    const tips = [];
    const actions = [{ type: "REFRESH_DATA", label: "Sinkronkan Data Sekarang" }];

    if (kas?.hasActiveFilter) {
      tips.push(
        "• Saat ini ada **filter aktif** (tanggal/status/pencarian) yang mungkin menyembunyikan sebagian transaksi."
      );
      actions.push({ type: "RESET_FILTER", label: "Reset Semua Filter" });
    }

    if ((kas?.pendingCount || 0) > 0 && !isAdmin && (kas?.myPendingCount || 0) > 0) {
      tips.push(
        `• Anda memiliki **${kas.myPendingCount} pembayaran berstatus Menunggu**. Saldo baru bertambah setelah disetujui Admin.`
      );
    } else if (isAdmin && (kas?.pendingCount || 0) > 0) {
      tips.push(
        `• Ada **${kas.pendingCount} transaksi masih Menunggu** verifikasi sehingga belum masuk ke Saldo Bersih.`
      );
      actions.push({ type: "FILTER_PENDING", label: "Lihat Transaksi Pending" });
    }

    if (!isAdmin && (kas?.myRejectedList?.length || 0) > 0) {
      const latest = kas.myRejectedList[0];
      tips.push(
        `• Transaksi terakhir Anda tanggal **${latest.transaction_date}** berstatus **Ditolak** (${
          latest.rejection_reason || "tanpa keterangan"
        }).`
      );
    }

    if (tips.length === 0) {
      tips.push(
        "• Coba klik **Sinkronkan Data** di bawah untuk mengambil data terbaru dari server.",
        "• Jika upload bukti gagal, pastikan file berupa gambar JPG/PNG/WEBP di bawah 10MB."
      );
    }

    return {
      text: `Baik **${nama}**, Mas Yud sudah periksa kondisi akun Anda:\n\n${tips.join("\n")}\n\nSilakan coba tombol tindakan di bawah ini:`,
      actions: [...actions, { type: "ESCALATE", label: "Hubungi Admin WA" }],
    };
  }

  // 5. Rejected transactions check
  if (has(t, /\b(ditolak|tolak|reject|alasan)\b/)) {
    if (isAdmin) {
      const rejected = (kas?.transaksi || []).filter((x) => isStatusRejected(x.status));
      if (rejected.length === 0) {
        return { text: "Saat ini tidak ada transaksi berstatus **Ditolak**." };
      }
      const list = rejected
        .slice(0, 4)
        .map(
          (r) =>
            `• **${r.payer_name || "-"}** (Rp ${formatRupiah(r.amount)}): ${
              r.rejection_reason || "-"
            }`
        )
        .join("\n");
      return { text: `Terdapat **${rejected.length} transaksi ditolak**:\n${list}` };
    }

    const myRej = kas?.myRejectedList || [];
    if (myRej.length === 0) {
      return { text: "Bagus! Tidak ada pembayaran Anda yang ditolak saat ini." };
    }
    const list = myRej
      .slice(0, 3)
      .map(
        (r) =>
          `• **${r.transaction_date}** — Rp ${formatRupiah(r.amount)}\n  Alasan: _${
            r.rejection_reason || "Tidak disebutkan"
          }_`
      )
      .join("\n");
    return {
      text: `Pembayaran Anda yang ditolak:\n${list}\n\nAnda bisa langsung klik tombol **Ajukan Ulang** di tabel riwayat untuk mengirim bukti transfer yang baru.`,
    };
  }

  // 6. Payment instructions / DANA / QRIS
  if (has(t, /\b(cara bayar|bayar kas|setor|transfer|dana|qris|rekening|nomor|minimal)\b/)) {
    return {
      text:
        `**Panduan Setor Kas Southern Base:**\n` +
        `1. Transfer ke **DANA 083153755970** a.n. **Santio Aril** atau scan **QRIS DANA** di formulir.\n` +
        `2. Nominal minimal **Rp 10.000** (kelipatan Rp 1.000).\n` +
        `3. Screenshot/foto bukti transfer, unggah di Formulir Pembayaran, lalu klik **Kirim Sekarang**.\n` +
        `4. Tunggu Admin menyetujui agar saldo Anda terverifikasi.`,
    };
  }

  // 7. Unpaid members this month (Admin)
  if (has(t, /\b(belum bayar|belum setor|nunggak|siapa saja|rekap bulan ini|iuran)\b/)) {
    if (!isAdmin) {
      const myCount = (kas?.myTransaksiAll || []).length;
      return {
        text: `Total kas Anda yang sudah disetujui: **Rp ${formatRupiah(
          kas?.totalVerifiedUser
        )}** dari **${myCount}** catatan transaksi.`,
      };
    }
    const unpaid = kas?.unpaidMembersThisMonth || [];
    if (unpaid.length === 0) {
      return {
        text: "Keren! Semua anggota terdaftar sudah membayar atau sedang dalam proses verifikasi untuk bulan ini.",
      };
    }
    const names = unpaid.map((m) => m.name).join(", ");
    return {
      text: `Ada **${unpaid.length} anggota** yang belum setor bulan ini:\n**${names}**\n\nAnda bisa salin daftar ini untuk pengingat di grup WhatsApp.`,
      actions: [{ type: "COPY_WA", label: "Salin Laporan WA" }],
    };
  }

  // 8. Pending transactions check & direct solve (Interactive cards inside chat for Admin!)
  if (has(t, /\b(pending|menunggu|verifikasi|belum disetujui|setujui)\b/)) {
    if (!isAdmin) {
      return {
        text:
          (kas?.myPendingCount || 0) > 0
            ? `Anda memiliki **${kas.myPendingCount} pembayaran** yang sedang menunggu verifikasi Admin.`
            : `Semua pembayaran Anda sudah diproses (tidak ada yang menunggu verifikasi).`,
        actions: [{ type: "REFRESH_DATA", label: "Cek Status Terbaru" }],
      };
    }

    const pendingList = kas?.pendingTransactions || [];
    if (pendingList.length === 0) {
      return { text: "Semua pembayaran sudah diverifikasi! Tidak ada antrean pending saat ini." };
    }
    return {
      text: `Ada **${pendingList.length} pembayaran menunggu verifikasi**. Anda bisa langsung periksa, setujui, atau tolak di bawah ini:`,
      showPendingCards: true,
      actions: [{ type: "FILTER_PENDING", label: "Buka Tabel Pending" }],
    };
  }

  // 9. Saldo & Ringkasan Keuangan
  if (has(t, /\b(saldo|kas bersih|total kas|uang kas|keuangan|ringkasan|pemasukan|kas masuk)\b/)) {
    const ratio = kas?.kasHealthRatio ?? 100;
    const statusText = ratio >= 60 ? "Sehat" : ratio >= 30 ? "Waspada" : "Menipis";
    const personalLine = !isAdmin
      ? `\n• Kas Terverifikasi Anda: **Rp ${formatRupiah(kas?.totalVerifiedUser)}**`
      : "";

    return {
      text:
        `**Ringkasan Kas Southern Base:**\n` +
        `• Saldo Bersih: **Rp ${formatRupiah(kas?.saldoBersih)}**\n` +
        `• Total Pemasukan: **+Rp ${formatRupiah(kas?.totalIn)}**\n` +
        `• Total Pengeluaran: **-Rp ${formatRupiah(kas?.totalOut)}**\n` +
        `• Kesehatan Kas: **${ratio}% (${statusText})**` +
        personalLine,
      actions: [{ type: "COPY_WA", label: "Salin Ringkasan WA" }],
    };
  }

  // 10. Pengeluaran
  if (has(t, /\b(pengeluaran|kas keluar|biaya|belanja|keluar)\b/)) {
    const recent = (kas?.kasKeluar || []).slice(0, 4);
    const list =
      recent.length > 0
        ? recent
            .map(
              (e) =>
                `• ${e.expense_date || "-"}: **${e.title}** (-Rp ${formatRupiah(e.amount)})`
            )
            .join("\n")
        : "Belum ada catatan pengeluaran.";
    return {
      text: `Total pengeluaran kas tercatat: **-Rp ${formatRupiah(
        kas?.totalOut
      )}**\n\n**Pengeluaran Terbaru:**\n${list}`,
      actions: isAdmin ? [{ type: "CREATE_EXPENSE", label: "+ Catat Pengeluaran" }] : [],
    };
  }

  // 11. Export / Print / Report / Filter Bulan Ini
  if (has(t, /\b(export|ekspor|csv|pdf|cetak|print|laporan|whatsapp|wa)\b/)) {
    return {
      text: "Silakan pilih format laporan yang ingin Anda buat langsung dari sini:",
      actions: [
        { type: "COPY_WA", label: "Salin Ringkasan WA" },
        { type: "EXPORT_CSV", label: "Download CSV" },
        { type: "PRINT_PDF", label: "Cetak PDF" },
      ],
    };
  }

  if (has(t, /\b(bulan ini|filter bulan)\b/)) {
    return {
      text: "Siap! Filter **Bulan Ini** bisa langsung diterapkan dengan tombol di bawah.",
      actions: [{ type: "FILTER_THIS_MONTH", label: "Terapkan Filter Bulan Ini" }],
    };
  }

  // 12. Escalation / Contact Admin
  if (has(t, /\b(admin|hubungi|kontak|wa admin|cs|bantuan manusia)\b/)) {
    return {
      text: "Jika Anda butuh bantuan langsung dari Bendahara/Admin Southern Base, silakan klik tombol WhatsApp di bawah ini:",
      actions: [{ type: "ESCALATE", label: "Chat Admin via WhatsApp" }],
    };
  }

  // 13. Fallback helpful guidance
  return {
    text:
      `Saya **Mas Yud**. Agar saya bisa membantu lebih tepat, coba tanyakan hal seperti:\n` +
      `• _"Berapa saldo kas sekarang?"_\n` +
      `• _"Kenapa pembayaran saya belum masuk?"_\n` +
      `• _"Cara bayar kas lewat DANA"_\n` +
      (isAdmin ? `• _"Siapa yang belum bayar bulan ini?"_\n` : "") +
      `\nAtau pilih bantuan cepat di bawah ini:`,
    actions: [
      { type: "REFRESH_DATA", label: "Sinkronkan Data" },
      { type: "ESCALATE", label: "Hubungi Admin WA" },
    ],
  };
}
