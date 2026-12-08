// Lazy-loaded Rust WebAssembly engine wrapper with graceful JS/Canvas/WebCrypto fallbacks.
// The WASM binary is NOT loaded during initial page render; it is imported on demand.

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
  const enc = new TextEncoder().encode(text);
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Simple deterministic fallback hash for non-HTTPS local contexts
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

async function compressWithCanvasFallback(fileOrBlob, maxSize, quality, centerCrop) {
  const blobInput =
    fileOrBlob instanceof Blob ? fileOrBlob : new Blob([await toUint8Array(fileOrBlob)]);
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(blobInput);
  });

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = dataUrl;
  });

  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (centerCrop && sw > 0 && sh > 0) {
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

  let dw = sw;
  let dh = sh;
  if (dw > maxSize || dh > maxSize) {
    if (dw >= dh) {
      dh = Math.round((dh * maxSize) / dw);
      dw = maxSize;
    } else {
      dw = Math.round((dw * maxSize) / dh);
      dh = maxSize;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, dw);
  canvas.height = Math.max(1, dh);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

  const outBlob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Gagal mengompres gambar."))),
      "image/jpeg",
      Math.min(0.95, Math.max(0.35, quality / 100))
    );
  });
  const outBytes = new Uint8Array(await outBlob.arrayBuffer());
  return { blob: outBlob, bytes: outBytes };
}

/**
 * Kompres foto profil anggota dengan center-crop proporsional via Rust WASM (fallback Canvas).
 */
export async function compressMemberPhoto(fileOrBytes, maxSize = 400, quality = 78) {
  const rawBytes = await toUint8Array(fileOrBytes);
  const originalSize = rawBytes.byteLength;
  const wasm = await getWasm();

  if (wasm?.compress_member_photo) {
    try {
      const compressed = wasm.compress_member_photo(rawBytes, maxSize, quality);
      const outBytes = compressed instanceof Uint8Array ? compressed : new Uint8Array(compressed);
      const blob = new Blob([outBytes], { type: "image/jpeg" });
      return {
        blob,
        bytes: outBytes,
        originalSize,
        compressedSize: outBytes.byteLength,
        engine: "rust-wasm",
      };
    } catch (err) {
      console.warn("Rust compress_member_photo fallback:", err);
    }
  }

  const fb = await compressWithCanvasFallback(fileOrBytes, maxSize, quality, true);
  return {
    ...fb,
    originalSize,
    compressedSize: fb.bytes.byteLength,
    engine: "canvas-fallback",
  };
}

/**
 * Kompres foto nota pengeluaran tanpa crop via Rust WASM (800px, quality 80).
 */
export async function compressReceiptPhoto(fileOrBytes, maxSize = 800, quality = 80) {
  const rawBytes = await toUint8Array(fileOrBytes);
  const originalSize = rawBytes.byteLength;
  const wasm = await getWasm();

  if (wasm?.compress_receipt_photo) {
    try {
      const compressed = wasm.compress_receipt_photo(rawBytes, maxSize, quality);
      const outBytes = compressed instanceof Uint8Array ? compressed : new Uint8Array(compressed);
      const blob = new Blob([outBytes], { type: "image/jpeg" });
      return {
        blob,
        bytes: outBytes,
        originalSize,
        compressedSize: outBytes.byteLength,
        engine: "rust-wasm",
      };
    } catch (err) {
      console.warn("Rust compress_receipt_photo fallback:", err);
    }
  }

  const fb = await compressWithCanvasFallback(fileOrBytes, maxSize, quality, false);
  return {
    ...fb,
    originalSize,
    compressedSize: fb.bytes.byteLength,
    engine: "canvas-fallback",
  };
}

/**
 * Menghasilkan file PDF laporan/kwitansi kas + segel SHA-256 melalui Rust WASM.
 */
export async function generateKasPdfAndHash(payload) {
  const payloadJson = JSON.stringify(payload);
  const wasm = await getWasm();

  if (wasm?.generate_kas_pdf_and_hash) {
    const res = wasm.generate_kas_pdf_and_hash(payloadJson);
    const pdfBytes =
      res.pdf_bytes instanceof Uint8Array ? res.pdf_bytes : new Uint8Array(res.pdf_bytes);
    return {
      pdfBytes,
      sha256: String(res.sha256 || ""),
      engine: "rust-wasm",
    };
  }

  const hash = await sha256HexFallback(payloadJson);
  throw new Error(`Mesin PDF WASM tidak tersedia pada perangkat ini (SHA-256: ${hash.slice(0, 16)}).`);
}

/**
 * Menghasilkan string SVG QR Code tajam untuk kwitansi digital.
 */
export async function generateReceiptQrSvg(receiptText) {
  const wasm = await getWasm();
  if (wasm?.generate_receipt_qr_svg) {
    try {
      const svg = wasm.generate_receipt_qr_svg(receiptText);
      return { svg, engine: "rust-wasm" };
    } catch (err) {
      console.warn("Rust generate_receipt_qr_svg fallback:", err);
    }
  }

  const safeText = String(receiptText || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220"><rect width="220" height="220" rx="12" fill="#fff"/><rect x="16" y="16" width="188" height="188" rx="8" fill="none" stroke="#18181b" stroke-width="4"/><text x="110" y="102" text-anchor="middle" font-family="monospace" font-size="11" fill="#18181b" font-weight="bold">KWITANSI DIGITAL</text><text x="110" y="124" text-anchor="middle" font-family="monospace" font-size="9" fill="#52525b">${safeText.slice(0, 24)}</text></svg>`,
    engine: "svg-fallback",
  };
}

/**
 * Menghitung status iuran mingguan presisi (pembagian bulat & modulo deposit).
 */
export async function calculateWeeklyDuesStatus({
  totalPaid = 0,
  lockedWeeks = 0,
  unlockedAmount = null,
  weeklyRate = 20000,
  elapsedWeeks = 4,
}) {
  const payload = {
    total_paid: Math.round(Number(totalPaid) || 0),
    locked_weeks: Math.max(0, Math.floor(Number(lockedWeeks) || 0)),
    unlocked_amount:
      unlockedAmount !== null && unlockedAmount !== undefined
        ? Math.round(Number(unlockedAmount) || 0)
        : undefined,
    weekly_rate: Math.max(1000, Math.round(Number(weeklyRate) || 20000)),
    elapsed_weeks: Math.max(0, Math.floor(Number(elapsedWeeks) || 0)),
  };

  const wasm = await getWasm();
  if (wasm?.calculate_weekly_dues_status) {
    try {
      const jsonStr = wasm.calculate_weekly_dues_status(JSON.stringify(payload));
      return JSON.parse(jsonStr);
    } catch (err) {
      console.warn("Rust calculate_weekly_dues_status fallback:", err);
    }
  }

  const rate = payload.weekly_rate;
  const rawUnlocked = payload.unlocked_amount ?? payload.total_paid;
  const unlockedWeeks = Math.floor(Math.max(0, rawUnlocked) / rate);
  const remainder = Math.max(0, rawUnlocked) % rate;
  const weeksCovered = payload.locked_weeks + unlockedWeeks;
  const arrearsWeeks = weeksCovered < payload.elapsed_weeks ? payload.elapsed_weeks - weeksCovered : 0;
  const arrearsAmount = arrearsWeeks > 0 ? Math.max(0, arrearsWeeks * rate - remainder) : 0;
  const advanceWeeks = weeksCovered > payload.elapsed_weeks ? weeksCovered - payload.elapsed_weeks : 0;
  const compliance =
    payload.elapsed_weeks === 0
      ? 100
      : Math.min(100, Math.round((weeksCovered / payload.elapsed_weeks) * 100));

  let status = "Belum Bayar";
  if (advanceWeeks > 0) status = `Deposit +${advanceWeeks} Minggu`;
  else if (arrearsWeeks === 0) status = "Lunas";
  else if (payload.total_paid > 0) status = `Tunggakan ${arrearsWeeks} Minggu`;

  return {
    total_paid: payload.total_paid,
    weekly_rate: rate,
    elapsed_weeks: payload.elapsed_weeks,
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
  const wasm = await getWasm();
  if (wasm?.audit_kas_analytics) {
    try {
      const jsonStr = wasm.audit_kas_analytics(
        JSON.stringify(transactions),
        JSON.stringify(membersEnvelope)
      );
      return { ...JSON.parse(jsonStr), engine: "rust-wasm" };
    } catch (err) {
      console.warn("Rust audit_kas_analytics fallback:", err);
    }
  }

  // Graceful JS fallback
  const envelope = Array.isArray(membersEnvelope)
    ? { members: membersEnvelope, expenses: [], weekly_rate: 20000, elapsed_weeks: 4 }
    : membersEnvelope || {};
  const members = envelope.members || [];
  const expenses = envelope.expenses || [];
  const rate = Math.max(1000, Number(envelope.weekly_rate) || 20000);
  const elapsedWeeks = Math.max(0, Number(envelope.elapsed_weeks) || 0);

  let totalIncome = 0;
  const dupMap = new Map();

  transactions.forEach((tx) => {
    const amt = parseInt(tx.amount || tx.jumlah || 0, 10) || 0;
    const st = String(tx.status || "").toLowerCase();
    const cleanName = String(tx.payer_name || tx.keterangan || "").trim().toLowerCase();
    const dateStr = String(tx.transaction_date || "").slice(0, 10);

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
    totalExpenses += Math.max(0, parseInt(e.amount || 0, 10) || 0);
    const ym = String(e.expense_date || "").slice(0, 7);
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
    const mName = String(m.name || "").trim().toLowerCase();
    let paid = 0;
    let lockedWeeks = 0;
    let unlockedAmount = 0;

    transactions.forEach((tx) => {
      const st = String(tx.status || "").toLowerCase();
      if (st !== "settlement" && st !== "lunas") return;
      const rawPayer = String(tx.payer_name || tx.keterangan || "").toLowerCase();
      const cleanPayer = rawPayer.split("-")[0].trim();
      if (cleanPayer && mName && (cleanPayer.includes(mName) || mName.includes(cleanPayer))) {
        const amt = Math.max(0, parseInt(tx.amount || tx.jumlah || 0, 10) || 0);
        paid += amt;
        if (tx.weeks_covered != null) {
          const wc = Number(tx.weeks_covered) || 0;
          const ar = Math.max(1000, Number(tx.applied_rate) || rate);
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
    member_reports.push({ id: m.id, name: m.name, ...dues });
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
 * Membuat file backup JSON bertanda tangan SHA-256 melalui Rust WASM.
 */
export async function createSignedBackup(data) {
  const payloadJson = JSON.stringify(data);
  const wasm = await getWasm();

  if (wasm?.create_signed_backup) {
    try {
      const jsonStr = wasm.create_signed_backup(payloadJson);
      return { json: jsonStr, engine: "rust-wasm" };
    } catch (err) {
      console.warn("Rust create_signed_backup fallback:", err);
    }
  }

  const canonical = JSON.stringify(data);
  const sha256 = await sha256HexFallback(canonical);
  return {
    json: JSON.stringify(
      {
        schema_version: "1.0",
        app: "Southern Kas",
        sha256,
        data,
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
  const wasm = await getWasm();
  if (wasm?.verify_signed_backup) {
    try {
      return Boolean(wasm.verify_signed_backup(backupJsonText));
    } catch (err) {
      console.warn("Rust verify_signed_backup fallback:", err);
    }
  }

  try {
    const parsed = JSON.parse(backupJsonText);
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
  const wasm = await getWasm();
  if (wasm?.hash_pin_sha256) {
    try {
      return wasm.hash_pin_sha256(String(pin || ""), String(salt || ""));
    } catch (err) {
      console.warn("Rust hash_pin_sha256 fallback:", err);
    }
  }
  return sha256HexFallback(`${String(salt || "").trim()}:${String(pin || "").trim()}`);
}
