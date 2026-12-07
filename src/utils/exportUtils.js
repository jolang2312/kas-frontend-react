// === CSV Export, WhatsApp Summary & PDF Print utilities ===
import { formatStatusLabel, formatRupiah, escapeHtml, escapeCsv } from "./formatters";

/**
 * Build WhatsApp-ready formatted summary text
 */
export const buildWhatsAppSummary = ({
  isAdmin,
  user,
  filteredTransaksi = [],
  filteredKasKeluar = [],
  filteredTotalIn = 0,
  filteredTotalOut = 0,
  filteredSaldoBersih = 0,
  pendingCount = 0,
  myFilteredVerified = 0,
  myTransaksiFiltered = [],
  unpaidMembers = [],
  typeFilter = "all",
  labelPeriode,
  tanggalCetak,
}) => {
  const incomeList = isAdmin ? filteredTransaksi : myTransaksiFiltered;
  const combinedItems = [];

  if (typeFilter !== "expense") {
    incomeList.forEach((t) => {
      combinedItems.push({
        date: String(t.transaction_date || "-").slice(0, 10),
        label: t.payer_name || t.keterangan || "-",
        amount: parseInt(t.amount || t.jumlah || 0, 10) || 0,
        kind: "in",
        status: formatStatusLabel(t.status),
      });
    });
  }

  if (typeFilter !== "income") {
    filteredKasKeluar.forEach((k) => {
      combinedItems.push({
        date: String(k.expense_date || "-").slice(0, 10),
        label: k.title || "Pengeluaran",
        amount: parseInt(k.amount || 0, 10) || 0,
        kind: "out",
        status: "Keluar",
      });
    });
  }

  combinedItems.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
  const previewItems = combinedItems.slice(0, 10);

  const lines = isAdmin
    ? [
        `*REKAP KAS SOUTHERN BASE*`,
        `Periode: ${labelPeriode}`,
        `Tanggal Update: ${tanggalCetak}`,
        ``,
        `• Total Pemasukan: +Rp ${formatRupiah(filteredTotalIn)}`,
        `• Total Pengeluaran: -Rp ${formatRupiah(filteredTotalOut)}`,
        `• *Saldo Akhir / Bersih: Rp ${formatRupiah(filteredSaldoBersih)}*`,
        `• Menunggu Verifikasi: ${pendingCount} transaksi`,
      ]
    : [
        `*REKAP KAS — ${user?.name || "ANGGOTA"} (SOUTHERN BASE)*`,
        `Periode: ${labelPeriode}`,
        `Tanggal Update: ${tanggalCetak}`,
        ``,
        `• Setoran Saya Disetujui: *Rp ${formatRupiah(myFilteredVerified)}*`,
        `• Total Kas Masuk Org: +Rp ${formatRupiah(filteredTotalIn)}`,
        `• Total Pengeluaran Org: -Rp ${formatRupiah(filteredTotalOut)}`,
        `• *Saldo Akhir Org: Rp ${formatRupiah(filteredSaldoBersih)}*`,
      ];

  if (previewItems.length > 0) {
    lines.push(``, `*Daftar Transaksi Ringkas (${combinedItems.length} data):*`);
    previewItems.forEach((item, idx) => {
      const sign = item.kind === "in" ? "+Rp" : "-Rp";
      lines.push(
        `${idx + 1}. ${item.date} | ${item.label} | ${sign} ${formatRupiah(item.amount)} (${item.status})`
      );
    });
    if (combinedItems.length > previewItems.length) {
      lines.push(`...dan ${combinedItems.length - previewItems.length} transaksi lainnya.`);
    }
  }

  if (isAdmin && unpaidMembers.length > 0) {
    lines.push(
      ``,
      `*Belum Setor Bulan Ini (${unpaidMembers.length} orang):*`,
      unpaidMembers.map((m) => `- ${m.name}`).join("\n")
    );
  }

  return lines.join("\n");
};

/**
 * Export transaction data to CSV file
 */
export const exportToCSV = ({
  isAdmin,
  user,
  filteredTransaksi = [],
  filteredKasKeluar = [],
  filteredTotalIn,
  filteredTotalOut,
  filteredSaldoBersih,
  myTransaksiFiltered = [],
  myFilteredVerified,
  typeFilter = "all",
  labelPeriode,
  tanggalCetak,
}) => {
  let rows = [];

  if (isAdmin) {
    rows.push(["LAPORAN KAS SOUTHERN BASE", `Periode: ${labelPeriode}`]);
    rows.push(["Dicetak Oleh:", user?.name || "Admin", "Tanggal:", tanggalCetak]);

    if (typeFilter !== "expense") {
      rows.push([]);
      rows.push(["RINCIAN PEMBAYARAN KAS MASUK"]);
      rows.push(["No", "Tanggal", "Pembayar / Anggota", "Nominal (Rp)", "Status", "Metode"]);

      filteredTransaksi.forEach((t, i) => {
        rows.push([
          i + 1,
          t.transaction_date || "-",
          t.payer_name || t.keterangan || "-",
          parseInt(t.amount || t.jumlah || 0, 10),
          formatStatusLabel(t.status),
          t.payment_method || "DANA",
        ]);
      });
    }

    if (typeFilter !== "income") {
      rows.push([]);
      rows.push(["RINCIAN PENGELUARAN KAS"]);
      rows.push(["No", "Tanggal", "Keterangan Pengeluaran", "Nominal (Rp)"]);

      filteredKasKeluar.forEach((k, i) => {
        rows.push([i + 1, k.expense_date || "-", k.title || "-", parseInt(k.amount || 0, 10)]);
      });
    }

    rows.push([]);
    rows.push(["REKAPITULASI"]);
    rows.push(["Total Pemasukan Disetujui", filteredTotalIn]);
    rows.push(["Total Pengeluaran Kas", filteredTotalOut]);
    rows.push(["Saldo Bersih", filteredSaldoBersih]);
  } else {
    rows.push([`RIWAYAT PEMBAYARAN KAS — ${user?.name || "ANGGOTA"}`]);
    rows.push(["Periode:", labelPeriode]);

    if (typeFilter !== "expense") {
      rows.push([]);
      rows.push(["SETORAN KAS SAYA"]);
      rows.push(["No", "Tanggal", "Keterangan", "Nominal (Rp)", "Status"]);

      myTransaksiFiltered.forEach((t, i) => {
        rows.push([
          i + 1,
          t.transaction_date || "-",
          t.payer_name || t.keterangan || "-",
          parseInt(t.amount || t.jumlah || 0, 10),
          formatStatusLabel(t.status),
        ]);
      });
    }

    if (typeFilter !== "income" && filteredKasKeluar.length > 0) {
      rows.push([]);
      rows.push(["PENGELUARAN KAS ORGANISASI"]);
      rows.push(["No", "Tanggal", "Keterangan Pengeluaran", "Nominal (Rp)"]);

      filteredKasKeluar.forEach((k, i) => {
        rows.push([i + 1, k.expense_date || "-", k.title || "-", parseInt(k.amount || 0, 10)]);
      });
    }

    rows.push([]);
    rows.push(["Total Setoran Saya Disetujui", myFilteredVerified]);
    rows.push(["Total Pemasukan Organisasi", filteredTotalIn]);
    rows.push(["Total Pengeluaran Organisasi", filteredTotalOut]);
    rows.push(["Saldo Bersih Organisasi", filteredSaldoBersih]);
  }

  const csvContent =
    "\uFEFF" + rows.map((r) => r.map(escapeCsv).join(",")).join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `Laporan_Kas_SouthernBase_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Open print window for PDF report
 */
export const printReport = ({
  isAdmin,
  user,
  filteredTransaksi,
  filteredKasKeluar,
  filteredTotalIn,
  filteredTotalOut,
  filteredSaldoBersih,
  myTransaksiFiltered,
  myFilteredVerified,
  labelPeriode,
  tanggalCetak,
  hasActiveFilter,
  filterMemberName,
  logoImg,
}) => {
  const printWindow = window.open("", "_blank", "width=950,height=750");
  if (!printWindow) return false;

  const periodeText = escapeHtml(labelPeriode);
  const cetakDateText = escapeHtml(tanggalCetak);
  const userNameText = escapeHtml(user?.name);
  const memberFilterText = filterMemberName
    ? `<div style="margin-top:4px;"><strong>Filter Anggota:</strong> ${escapeHtml(filterMemberName)}</div>`
    : "";

  let bodyContent = "";

  if (isAdmin) {
    const pemasukanRows =
      filteredTransaksi.length === 0
        ? `<tr><td colspan="5" style="text-align:center;color:#6b7280;padding:16px;">Tidak ada data pembayaran pada periode ini.</td></tr>`
        : filteredTransaksi
            .map(
              (item, idx) => `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td>${escapeHtml(item.transaction_date || "-")}</td>
              <td>${escapeHtml(item.payer_name || item.keterangan || "-")}</td>
              <td style="text-align:right;font-weight:600;color:#15803d;">+Rp ${formatRupiah(item.amount || item.jumlah)}</td>
              <td style="text-align:center;font-weight:600;">${escapeHtml(formatStatusLabel(item.status))}</td>
            </tr>`
            )
            .join("");

    const pengeluaranRows =
      filteredKasKeluar.length === 0
        ? `<tr><td colspan="4" style="text-align:center;color:#6b7280;padding:16px;">Tidak ada data pengeluaran pada periode ini.</td></tr>`
        : filteredKasKeluar
            .map(
              (item, idx) => `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td>${escapeHtml(item.expense_date || "-")}</td>
              <td>${escapeHtml(item.title || "-")}</td>
              <td style="text-align:right;font-weight:600;color:#b91c1c;">-Rp ${formatRupiah(item.amount)}</td>
            </tr>`
            )
            .join("");

    bodyContent = `
      <div class="summary-grid">
        <div class="summary-box">
          <div class="summary-label">PEMASUKAN DISETUJUI (${hasActiveFilter ? "PERIODE FILTER" : "TOTAL"})</div>
          <div class="summary-value" style="color:#15803d;">+Rp ${filteredTotalIn.toLocaleString("id-ID")}</div>
        </div>
        <div class="summary-box">
          <div class="summary-label">PENGELUARAN KAS (${hasActiveFilter ? "PERIODE FILTER" : "TOTAL"})</div>
          <div class="summary-value" style="color:#b91c1c;">-Rp ${filteredTotalOut.toLocaleString("id-ID")}</div>
        </div>
        <div class="summary-box">
          <div class="summary-label">SELISIH / SALDO BERSIH</div>
          <div class="summary-value" style="color:#111827;">Rp ${filteredSaldoBersih.toLocaleString("id-ID")}</div>
        </div>
      </div>

      <div class="section-title">Rincian Pembayaran Masuk <span>(${periodeText})</span></div>
      <table>
        <thead><tr>
          <th style="width:40px;text-align:center;">NO</th>
          <th style="width:120px;">TANGGAL</th>
          <th>PEMBAYAR</th>
          <th style="width:140px;text-align:right;">NOMINAL</th>
          <th style="width:110px;text-align:center;">STATUS</th>
        </tr></thead>
        <tbody>${pemasukanRows}</tbody>
      </table>

      <div class="section-title">Rincian Pengeluaran Kas <span>(${periodeText})</span></div>
      <table>
        <thead><tr>
          <th style="width:40px;text-align:center;">NO</th>
          <th style="width:120px;">TANGGAL</th>
          <th>KETERANGAN PENGELUARAN</th>
          <th style="width:140px;text-align:right;">NOMINAL</th>
        </tr></thead>
        <tbody>${pengeluaranRows}</tbody>
      </table>

      <div class="signature-wrap">
        <div class="signature-box">
          <div>Mengetahui,</div>
          <div style="font-weight:700;margin-top:4px;">Bendahara / Admin Southern Base</div>
          <div style="height:65px;"></div>
          <div style="border-top:1px solid #111827;padding-top:6px;font-weight:700;">${userNameText}</div>
        </div>
      </div>
    `;
  } else {
    const anggotaRows =
      myTransaksiFiltered.length === 0
        ? `<tr><td colspan="5" style="text-align:center;color:#6b7280;padding:16px;">Belum ada riwayat transaksi pada periode ini.</td></tr>`
        : myTransaksiFiltered
            .map(
              (item, idx) => `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td>${escapeHtml(item.transaction_date || "-")}</td>
              <td>${escapeHtml(item.payer_name || item.keterangan || "-")}</td>
              <td style="text-align:right;font-weight:600;color:#15803d;">+Rp ${formatRupiah(item.amount || item.jumlah)}</td>
              <td style="text-align:center;font-weight:600;">${escapeHtml(formatStatusLabel(item.status))}</td>
            </tr>`
            )
            .join("");

    bodyContent = `
      <div class="summary-box" style="margin-bottom:22px;">
        <div class="summary-label">TOTAL KAS DISETUJUI (${periodeText.toUpperCase()})</div>
        <div class="summary-value" style="color:#15803d;font-size:18px;">Rp ${(myFilteredVerified || 0).toLocaleString("id-ID")}</div>
      </div>

      <div class="section-title">Riwayat Pembayaran Kas — ${userNameText} <span>(${periodeText})</span></div>
      <table>
        <thead><tr>
          <th style="width:40px;text-align:center;">NO</th>
          <th style="width:120px;">TANGGAL</th>
          <th>KETERANGAN</th>
          <th style="width:140px;text-align:right;">NOMINAL</th>
          <th style="width:110px;text-align:center;">STATUS</th>
        </tr></thead>
        <tbody>${anggotaRows}</tbody>
      </table>
    `;
  }

  const htmlDoc = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8" />
      <title>Laporan Kas Southern Base - ${periodeText}</title>
      <style>
        @page { size: A4 portrait; margin: 12mm 15mm; }
        * { box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color: #111827; background: #ffffff;
          margin: 0; padding: 0; font-size: 11.5px; line-height: 1.5;
        }
        .header {
          display: flex; justify-content: space-between; align-items: flex-start;
          border-bottom: 2.5px solid #111827; padding-bottom: 16px; margin-bottom: 20px;
        }
        .header-left { display: flex; align-items: center; gap: 14px; }
        .header-left img { width: 60px; height: 60px; border-radius: 6px; object-fit: contain; background: #fff; }
        .header-title { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 0.5px; }
        .header-sub { margin: 4px 0 0 0; font-size: 12px; color: #4b5563; }
        .header-meta { text-align: right; font-size: 11px; line-height: 1.6; color: #374151; }
        .summary-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
        .summary-box {
          border: 1px solid #9ca3af; border-radius: 6px; padding: 12px 14px;
          background: #f9fafb; -webkit-print-color-adjust: exact; print-color-adjust: exact;
        }
        .summary-label { font-size: 10px; font-weight: 700; color: #4b5563; }
        .summary-value { font-size: 16px; font-weight: 800; margin-top: 6px; }
        .section-title {
          font-size: 12.5px; font-weight: 700; text-transform: uppercase;
          border-left: 4px solid #111827; padding-left: 10px; margin: 24px 0 10px 0;
        }
        .section-title span { font-size: 11px; color: #4b5563; font-weight: 500; text-transform: none; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; break-inside: avoid; }
        th {
          background: #f3f4f6; border: 1px solid #6b7280; padding: 8px 10px;
          font-weight: 700; text-align: left; text-transform: uppercase; font-size: 10.5px;
          -webkit-print-color-adjust: exact; print-color-adjust: exact;
        }
        td { border: 1px solid #d1d5db; padding: 8px 10px; }
        tbody tr:nth-child(even) td {
          background: #fcfcfc; -webkit-print-color-adjust: exact; print-color-adjust: exact;
        }
        .signature-wrap { display: flex; justify-content: flex-end; margin-top: 40px; page-break-inside: avoid; }
        .signature-box { width: 240px; text-align: center; }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <img src="${logoImg}" alt="Logo" />
          <div>
            <h1 class="header-title">SOUTHERN BASE</h1>
            <p class="header-sub">Laporan Rekapitulasi Keuangan & Kas Organisasi</p>
          </div>
        </div>
        <div class="header-meta">
          <div><strong>Periode Laporan:</strong> ${periodeText}</div>
          ${memberFilterText}
          <div style="margin-top:4px;"><strong>Tanggal Cetak:</strong> ${cetakDateText} (Oleh: ${userNameText})</div>
        </div>
      </div>
      ${bodyContent}
      <script>
        window.onload = function() {
          setTimeout(function() { window.focus(); window.print(); }, 300);
        };
      </script>
    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(htmlDoc);
  printWindow.document.close();
  return true;
};
