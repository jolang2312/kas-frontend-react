// === Utility functions for formatting, CSV export, and PDF print ===

/**
 * Format date string to Indonesian locale
 */
export const formatTanggalIndo = (dateStr) => {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

/**
 * Format currency to Indonesian Rupiah
 */
export const formatRupiah = (amount) => {
  return (parseInt(amount) || 0).toLocaleString("id-ID");
};

/**
 * Map status codes to display labels
 */
export const formatStatusLabel = (status) => {
  const st = (status || "").toLowerCase();
  if (st === "settlement" || st === "lunas") return "Disetujui";
  if (st === "ditolak") return "Ditolak";
  return "Menunggu";
};

/**
 * Check if a status is approved
 */
export const isStatusApproved = (status) => {
  const st = (status || "").toLowerCase();
  return st === "settlement" || st === "lunas";
};

/**
 * Check if a status is rejected
 */
export const isStatusRejected = (status) => {
  return (status || "").toLowerCase() === "ditolak";
};

/**
 * Check if a date falls within range
 */
export const isWithinDateRange = (rawDate, start, end) => {
  if (!start && !end) return true;
  if (!rawDate) return false;
  const cleanDate = String(rawDate).slice(0, 10);
  if (start && cleanDate < start) return false;
  if (end && cleanDate > end) return false;
  return true;
};

/**
 * Get current month's date range
 */
export const getCurrentMonthRange = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return {
    start: `${year}-${month}-01`,
    end: `${year}-${month}-${day}`,
  };
};

/**
 * Generate period label for printing
 */
export const getLabelPeriode = (startDate, endDate) => {
  if (startDate && endDate) {
    return `${formatTanggalIndo(startDate)} s/d ${formatTanggalIndo(endDate)}`;
  }
  if (startDate) return `Mulai ${formatTanggalIndo(startDate)}`;
  if (endDate) return `Sampai ${formatTanggalIndo(endDate)}`;
  return "Semua Periode";
};

/**
 * Compress image file to reduce size (for mobile performance)
 * Returns a base64 string of the compressed image
 */
export const compressImage = (file, maxWidth = 800, quality = 0.6) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target.result;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;

        // Scale down if wider than maxWidth
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to JPEG with quality compression
        const compressed = canvas.toDataURL("image/jpeg", quality);
        resolve(compressed);
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
};

/**
 * Escape HTML entities for safe rendering
 */
export const escapeHtml = (str) =>
  String(str ?? "-")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * Escape CSV field
 */
export const escapeCsv = (str) => `"${String(str ?? "").replace(/"/g, '""')}"`;
