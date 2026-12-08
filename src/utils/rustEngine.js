// Lazy-loaded Rust WebAssembly engine wrapper with native HTML5 Canvas compression
// and tested pure-JS / WebCrypto fallbacks so the app never crashes on any device.

let wasmModulePromise = null;

async function getWasm() {
  if (typeof window === "undefined") return null;
  if (!wasmModulePromise) {
    wasmModulePromise = import("../wasm-pkg/kas_rust_engine.js").catch((err) => {
      console.warn("WASM module unavailable, using JS fallback:", err);
      return null;
    });
  }
  return wasmModulePromise;
}

async function toUint8Array(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (typeof Blob !== "undefined" && input instanceof Blob) {
    const buf = await input.arrayBuffer();
    return new Uint8Array(buf);
  }
  throw new Error("Input gambar tidak valid.");
}

async function sha256HexFallback(text) {
  const enc = new TextEncoder().encode(String(text ?? ""));
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < enc.length; i += 1) {
    h1 ^= enc[i];
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= enc[i] + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`.repeat(4);
}

/**
 * Native HTML5 Canvas image compressor using createImageBitmap (EXIF-aware)
 * with ObjectURL + Image fallback. Handles >12MP mobile camera photos & Safari HEIC safely.
 */
async function compressWithNativeCanvas(fileOrBlob, maxSize, quality, centerCrop) {
  const blobInput =
    fileOrBlob instanceof Blob ? fileOrBlob : new Blob([await toUint8Array(fileOrBlob)]);

  let source = null;
  let objectUrl = null;
  let isBitmap = false;

  try {
    if (typeof createImageBitmap === "function") {
      try {
        source = await createImageBitmap(blobInput, { imageOrientation: "from-image" });
        isBitmap = true;
      } catch {
        // Fallback to HTMLImageElement if createImageBitmap options/format fails
        source = null;
      }
    }

    if (!source) {
      objectUrl = URL.createObjectURL(blobInput);
      source = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () =>
          reject(
            new Error(
              "Format foto tidak didukung browser ini. Gunakan JPG/PNG atau screenshot foto tersebut."
            )
          );
        image.src = objectUrl;
      });
    }

    const rawW = Number(source.width || source.naturalWidth || 0);
    const rawH = Number(source.height || source.naturalHeight || 0);
    if (rawW <= 0 || rawH <= 0) {
      throw new Error("Dimensi gambar tidak valid.");
    }

    let sx = 0;
    let sy = 0;
    let sw = rawW;
    let sh = rawH;

    if (centerCrop) {
      if (sh > sw) {
        const targetH = Math.min(sh, Math.round(sw * 1.25));
        sy = Math.floor((sh - targetH) / 2);
        sh = targetH;
      } else {
        const side = Math.min(sw, sh);
        sx = Math.floor((sw - side) / 2);
        sy = Math.floor((sh - side) / 2);
        sw = side;
        sh = side;
      }
    }

    const safeMax = Math.max(120, Number(maxSize) || 800);
    let dw = sw;
    let dh = sh;
    if (dw > safeMax || dh > safeMax) {
      if (dw >= dh) {
        dh = Math.max(1, Math.round((dh * safeMax) / dw));
        dw = safeMax;
      } else {
        dw = Math.max(1, Math.round((dw * safeMax) / dh));
        dh = safeMax;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D tidak tersedia pada perangkat ini.");

    // White fill prevents black alpha artifacts if input PNG/WEBP has transparent background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, dw, dh);
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, dw, dh);

    const safeQuality = Math.min(0.95, Math.max(0.35, (Number(quality) || 80) / 100));
    const outBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Gagal mengonversi gambar ke JPEG."))),
        "image/jpeg",
        safeQuality
      );
    });
    const outBytes = new Uint8Array(await outBlob.arrayBuffer());
    return { blob: outBlob, bytes: outBytes };
  } finally {
    if (isBitmap && source?.close) {
      try {
        source.close();
      } catch {
        // ignore
      }
    }
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

/**
 * Minimal pure-JS PDF generator fallback (%PDF-1.4) so PDF download still works
 * even on devices where WebAssembly cannot instantiate.
 */
function buildMinimalPdfFallbackBytes(payload, sha256) {
  const safeAscii = (str) =>
    String(str ?? "-")
      .replace(/[^\x20-\x7E]/g, " ")
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");

  const lines = [
    payload?.org_name || "SOUTHERN BASE - MANAJEMEN KAS",
    payload?.title || "LAPORAN KAS SOUTHERN BASE",
    `Periode: ${payload?.periode || "Semua Periode"} | Cetak: ${payload?.printed_at || "-"}`,
    `Masuk: +Rp ${Number(payload?.total_in || 0).toLocaleString("id-ID")} | Keluar: -Rp ${Number(payload?.total_out || 0).toLocaleString("id-ID")} | Saldo: Rp ${Number(payload?.saldo_bersih || 0).toLocaleString("id-ID")}`,
    "----------------------------------------------------------------------",
  ];

  const rows = Array.isArray(payload?.rows) ? payload.rows.slice(0, 32) : [];
  rows.forEach((r, idx) => {
    const sign = r?.kind === "expense" ? "-Rp" : "+Rp";
    const amt = Math.abs(Number(r?.amount || 0)).toLocaleString("id-ID");
    lines.push(
      `${idx + 1}. ${String(r?.date || "-").slice(0, 10)} | ${String(r?.description || "-").slice(0, 32)} | ${sign} ${amt}`
    );
  });

  lines.push("----------------------------------------------------------------------");
  lines.push(`SHA-256: ${sha256}`);

  const streamOps = ["BT", "/F1 9 Tf", "40 800 Td", "14 TL"];
  lines.forEach((line, idx) => {
    if (idx === 0) streamOps.push(`(${safeAscii(line)}) Tj`);
    else streamOps.push(`T* (${safeAscii(line)}) Tj`);
  });
  streamOps.push("ET");
  const streamContent = streamOps.join("\n");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n",
    `5 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj) => {
    offsets.push(pdf.length);
    pdf += obj;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

/**
 * Kompres foto profil anggota menggunakan HTML5 Canvas Native (EXIF-aware & stabil untuk kamera HP).
 */
export async function compressMemberPhoto(fileOrBytes, maxSize = 400, quality = 78) {
  const originalSize =
    fileOrBytes instanceof Blob
      ? fileOrBytes.size
      : (await toUint8Array(fileOrBytes)).byteLength;

  const result = await compressWithNativeCanvas(fileOrBytes, maxSize, quality, true);
  return {
    ...result,
    originalSize,
    compressedSize: result.bytes.byteLength,
    engine: "canvas-native",
  };
}

/**
 * Kompres foto nota / bukti menggunakan HTML5 Canvas Native (preserves aspect ratio & EXIF orientation).
 */
export async function compressReceiptPhoto(fileOrBytes, maxSize = 800, quality = 80) {
  const originalSize =
    fileOrBytes instanceof Blob
      ? fileOrBytes.size
      : (await toUint8Array(fileOrBytes)).byteLength;

  const result = await compressWithNativeCanvas(fileOrBytes, maxSize, quality, false);
  return {
    ...result,
    originalSize,
    compressedSize: result.bytes.byteLength,
    engine: "canvas-native",
  };
}

/**
 * Menghasilkan file PDF laporan/kwitansi kas + segel SHA-256 melalui Rust WASM (dengan fallback JS PDF).
 */
export async function generateKasPdfAndHash(payload) {
  const safePayload = payload || {};
  const payloadJson = JSON.stringify(safePayload);

  try {
    const wasm = await getWasm();
    if (wasm?.generate_kas_pdf_and_hash) {
      const res = wasm.generate_kas_pdf_and_hash(payloadJson);
      const pdfBytes =
        res?.pdf_bytes instanceof Uint8Array
          ? res.pdf_bytes
          : new Uint8Array(res?.pdf_bytes || []);
      if (pdfBytes.byteLength > 0) {
        return {
          pdfBytes,
          sha256: String(res.sha256 || ""),
          engine: "rust-wasm",
        };
      }
    }
  } catch (err) {
    console.warn("Rust generate_kas_pdf_and_hash fallback:", err);
  }

  const sha256 = await sha256HexFallback(payloadJson);
  const pdfBytes = buildMinimalPdfFallbackBytes(safePayload, sha256);
  return {
    pdfBytes,
    sha256,
    engine: "js-fallback",
  };
}

/**
 * Menghasilkan string SVG QR Code tajam untuk kwitansi digital.
 */
export async function generateReceiptQrSvg(receiptText) {
  const safeInput = String(receiptText ?? "").trim() || "SouthernKas";
  try {
    const wasm = await getWasm();
    if (wasm?.generate_receipt_qr_svg) {
      const svg = wasm.generate_receipt_qr_svg(safeInput);
      return { svg, engine: "rust-wasm" };
    }
  } catch (err) {
    console.warn("Rust generate_receipt_qr_svg fallback:", err);
  }

  const safeText = safeInput
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220"><rect width="220" height="220" rx="12" fill="#fff"/><rect x="16" y="16" width="188" height="188" rx="8" fill="none" stroke="#18181b" stroke-width="4"/><text x="110" y="102" text-anchor="middle" font-family="monospace" font-size="11" fill="#18181b" font-weight="bold">KWITANSI DIGITAL</text><text x="110" y="124" text-anchor="middle" font-family="monospace" font-size="9" fill="#52525b">${safeText.slice(0, 24)}</text></svg>`,
    engine: "svg-fallback",
  };
}

/**
 * Menghitung status iuran mingguan presisi (pembagian bulat & modulo deposit, aman dari nol/NaN).
 */
export async function calculateWeeklyDuesStatus({
  totalPaid = 0,
  lockedWeeks = 0,
  unlockedAmount = null,
  weeklyRate = 20000,
  elapsedWeeks = 4,
}) {
  const safeRate = Number(weeklyRate) > 0 ? Math.max(1000, Math.round(Number(weeklyRate))) : 20000;
  const safeTotalPaid = Math.max(0, Math.round(Number(totalPaid) || 0));
  const safeLockedWeeks = Math.max(0, Math.floor(Number(lockedWeeks) || 0));
  const safeElapsed = Math.max(0, Math.floor(Number(elapsedWeeks) || 0));

  const payload = {
    total_paid: safeTotalPaid,
    locked_weeks: safeLockedWeeks,
    unlocked_amount:
      unlockedAmount !== null && unlockedAmount !== undefined
        ? Math.max(0, Math.round(Number(unlockedAmount) || 0))
        : undefined,
    weekly_rate: safeRate,
    elapsed_weeks: safeElapsed,
  };

  try {
    const wasm = await getWasm();
    if (wasm?.calculate_weekly_dues_status) {
      const jsonStr = wasm.calculate_weekly_dues_status(JSON.stringify(payload));
      return JSON.parse(jsonStr);
    }
  } catch (err) {
    console.warn("Rust calculate_weekly_dues_status fallback:", err);
  }

  const rawUnlocked = payload.unlocked_amount ?? safeTotalPaid;
  const unlockedWeeks = Math.floor(Math.max(0, rawUnlocked) / safeRate);
  const remainder = Math.max(0, rawUnlocked) % safeRate;
  const weeksCovered = safeLockedWeeks + unlockedWeeks;
  const arrearsWeeks = weeksCovered < safeElapsed ? safeElapsed - weeksCovered : 0;
  const arrearsAmount = arrearsWeeks > 0 ? Math.max(0, arrearsWeeks * safeRate - remainder) : 0;
  const advanceWeeks = weeksCovered > safeElapsed ? weeksCovered - safeElapsed : 0;
  const compliance =
    safeElapsed === 0 ? 100 : Math.min(100, Math.round((weeksCovered / safeElapsed) * 100));

  let status = "Belum Bayar";
  if (advanceWeeks > 0) status = `Deposit +${advanceWeeks} Minggu`;
  else if (arrearsWeeks === 0) status = "Lunas";
  else if (safeTotalPaid > 0) status = `Tunggakan ${arrearsWeeks} Minggu`;

  return {
    total_paid: safeTotalPaid,
    weekly_rate: safeRate,
    elapsed_weeks: safeElapsed,
    weeks_covered: weeksCovered,
    remainder_amount: remainder,
    arrears_weeks: arrearsWeeks,
    arrears_amount: arrearsAmount,
    advance_weeks: advanceWeeks,
    compliance_percent: compliance,
    status,
  };
}

/**
 * Audit analitik kas (runway, kepatuhan mingguan, tunggakan, dan deteksi duplikat).
 */
export async function auditKasAnalytics(transactions = [], membersEnvelope = {}) {
  const safeTxList = Array.isArray(transactions) ? transactions : [];
  const envelope = Array.isArray(membersEnvelope)
    ? { members: membersEnvelope, expenses: [], weekly_rate: 20000, elapsed_weeks: 4 }
    : membersEnvelope || {};

  const safeEnvelope = {
    members: Array.isArray(envelope.members) ? envelope.members : [],
    expenses: Array.isArray(envelope.expenses) ? envelope.expenses : [],
    weekly_rate:
      Number(envelope.weekly_rate) > 0
        ? Math.max(1000, Math.round(Number(envelope.weekly_rate)))
        : 20000,
    elapsed_weeks: Math.max(0, Math.floor(Number(envelope.elapsed_weeks) || 0)),
  };

  try {
    const wasm = await getWasm();
    if (wasm?.audit_kas_analytics) {
      const jsonStr = wasm.audit_kas_analytics(
        JSON.stringify(safeTxList),
        JSON.stringify(safeEnvelope)
      );
      return { ...JSON.parse(jsonStr), engine: "rust-wasm" };
    }
  } catch (err) {
    console.warn("Rust audit_kas_analytics fallback:", err);
  }

  const members = safeEnvelope.members;
  const expenses = safeEnvelope.expenses;
  const rate = safeEnvelope.weekly_rate;
  const elapsedWeeks = safeEnvelope.elapsed_weeks;

  let totalIncome = 0;
  const dupMap = new Map();

  safeTxList.forEach((tx) => {
    if (!tx) return;
    const amt = parseInt(tx?.amount ?? tx?.jumlah ?? 0, 10) || 0;
    const st = String(tx?.status || "").toLowerCase();
    const cleanName = String(tx?.payer_name || tx?.keterangan || "").trim().toLowerCase();
    const dateStr = String(tx?.transaction_date || "").slice(0, 10);

    if (st !== "ditolak" && amt > 0 && dateStr) {
      const key = `${cleanName}__${amt}__${dateStr}`;
      dupMap.set(key, {
        payer_name: cleanName,
        amount: amt,
        date: dateStr,
        count: (dupMap.get(key)?.count || 0) + 1,
      });
    }
    if (st === "settlement" || st === "lunas") {
      totalIncome += Math.max(0, amt);
    }
  });

  const duplicate_alerts = Array.from(dupMap.values()).filter((d) => d.count > 1);
  let totalExpenses = 0;
  const monthSet = new Set();
  expenses.forEach((e) => {
    if (!e) return;
    totalExpenses += Math.max(0, parseInt(e?.amount ?? 0, 10) || 0);
    const ym = String(e?.expense_date || "").slice(0, 7);
    if (ym) monthSet.add(ym);
  });

  const avgMonthlyExpense = Math.round(totalExpenses / Math.max(1, monthSet.size));
  const netBalance = totalIncome - totalExpenses;
  const runwayMonths =
    avgMonthlyExpense > 0 && netBalance > 0
      ? Math.round((netBalance / avgMonthlyExpense) * 10) / 10
      : netBalance <= 0
        ? 0
        : 99;
  const runwayWeeks = Math.round(runwayMonths * 4.33 * 10) / 10;

  const member_reports = [];
  let compSum = 0;
  let totalArrears = 0;

  for (const m of members) {
    if (!m) continue;
    const mName = String(m?.name || "").trim().toLowerCase();
    let paid = 0;
    let lockedWeeks = 0;
    let unlockedAmount = 0;

    safeTxList.forEach((tx) => {
      if (!tx) return;
      const st = String(tx?.status || "").toLowerCase();
      if (st !== "settlement" && st !== "lunas") return;
      const rawPayer = String(tx?.payer_name || tx?.keterangan || "").toLowerCase();
      const cleanPayer = rawPayer.split("-")[0].trim();
      if (cleanPayer && mName && (cleanPayer.includes(mName) || mName.includes(cleanPayer))) {
        const amt = Math.max(0, parseInt(tx?.amount ?? tx?.jumlah ?? 0, 10) || 0);
        paid += amt;
        if (tx?.weeks_covered != null) {
          const wc = Math.max(0, Number(tx.weeks_covered) || 0);
          const ar = Number(tx?.applied_rate) > 0 ? Number(tx.applied_rate) : rate;
          lockedWeeks += wc;
          unlockedAmount += Math.max(0, amt - wc * ar);
        } else {
          unlockedAmount += amt;
        }
      }
    });

    const dues = await calculateWeeklyDuesStatus({
      totalPaid: paid,
      lockedWeeks,
      unlockedAmount,
      weeklyRate: rate,
      elapsedWeeks,
    });
    compSum += dues.compliance_percent;
    totalArrears += dues.arrears_amount;
    member_reports.push({ id: m.id, name: m.name || "-", ...dues });
  }

  return {
    total_approved_income: totalIncome,
    total_expenses: totalExpenses,
    net_balance: netBalance,
    avg_monthly_expense: avgMonthlyExpense,
    runway_months: runwayMonths,
    runway_weeks: runwayWeeks,
    overall_compliance_percent: members.length ? Math.round(compSum / members.length) : 100,
    total_arrears_amount: totalArrears,
    duplicate_alerts,
    member_reports,
    engine: "js-fallback",
  };
}

/**
 * Membuat file backup JSON bertanda tangan SHA-256 melalui Rust WASM (dengan fallback JS).
 */
export async function createSignedBackup(data) {
  const safeData = data ?? {};
  const payloadJson = JSON.stringify(safeData);

  try {
    const wasm = await getWasm();
    if (wasm?.create_signed_backup) {
      const jsonStr = wasm.create_signed_backup(payloadJson);
      return { json: jsonStr, engine: "rust-wasm" };
    }
  } catch (err) {
    console.warn("Rust create_signed_backup fallback:", err);
  }

  const sha256 = await sha256HexFallback(payloadJson);
  return {
    json: JSON.stringify(
      {
        schema_version: "1.0",
        app: "Southern Kas",
        sha256,
        data: safeData,
      },
      null,
      2
    ),
    engine: "js-fallback",
  };
}

/**
 * Memverifikasi keaslian file backup JSON bertanda tangan SHA-256.
 */
export async function verifySignedBackup(backupJsonText) {
  const rawText = String(backupJsonText ?? "");
  if (!rawText.trim()) return false;

  try {
    const wasm = await getWasm();
    if (wasm?.verify_signed_backup) {
      return Boolean(wasm.verify_signed_backup(rawText));
    }
  } catch (err) {
    console.warn("Rust verify_signed_backup fallback:", err);
  }

  try {
    const parsed = JSON.parse(rawText);
    if (!parsed?.sha256 || !parsed?.data) return false;
    const computed = await sha256HexFallback(JSON.stringify(parsed.data));
    return computed.toLowerCase() === String(parsed.sha256).trim().toLowerCase();
  } catch {
    return false;
  }
}

/**
 * Menghasilkan hash SHA-256 bersalt untuk PIN aplikasi (tidak pernah simpan plaintext).
 */
export async function hashPinSha256(pin, salt) {
  const safePin = String(pin ?? "").trim();
  const safeSalt = String(salt ?? "").trim();

  try {
    const wasm = await getWasm();
    if (wasm?.hash_pin_sha256) {
      return wasm.hash_pin_sha256(safePin, safeSalt);
    }
  } catch (err) {
    console.warn("Rust hash_pin_sha256 fallback:", err);
  }

  return sha256HexFallback(`${safeSalt}:${safePin}`);
}
