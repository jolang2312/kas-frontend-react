// Persistent settings & resilient local overlay helpers for Southern Kas.

const RATE_SETTINGS_KEY = "sb_kas_rate_settings";
const PRIVACY_MODE_KEY = "sb_privacy_hide_balance";
const PIN_LOCK_KEY = "sb_app_pin_hash";
const TX_RATE_LOCK_KEY = "sb_tx_rate_locks";
const MEMBER_EXTRA_KEY = "sb_member_profile_extras";

export function getDefaultStartDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

export function loadKasRateSettings() {
  try {
    const raw = localStorage.getItem(RATE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        weeklyRate: Math.max(1000, parseInt(parsed.weeklyRate, 10) || 20000),
        startDate: parsed.startDate || getDefaultStartDate(),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    weeklyRate: 20000,
    startDate: getDefaultStartDate(),
  };
}

export function saveKasRateSettings(settings) {
  const clean = {
    weeklyRate: Math.max(1000, parseInt(settings?.weeklyRate, 10) || 20000),
    startDate: settings?.startDate || getDefaultStartDate(),
  };
  try {
    localStorage.setItem(RATE_SETTINGS_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  return clean;
}

export function computeElapsedWeeks(startDateStr) {
  const clean = String(startDateStr || "").slice(0, 10);
  const parts = clean.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return 1;
  const start = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const diffMs = now.getTime() - start.getTime();
  if (diffMs < 0) return 1;
  return Math.max(1, Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000)) + 1);
}

export function loadPrivacyMode() {
  try {
    return localStorage.getItem(PRIVACY_MODE_KEY) === "1";
  } catch {
    return false;
  }
}

export function savePrivacyMode(hidden) {
  try {
    localStorage.setItem(PRIVACY_MODE_KEY, hidden ? "1" : "0");
  } catch {
    // ignore
  }
}

export function loadPinConfig() {
  try {
    const raw = localStorage.getItem(PIN_LOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.salt && parsed?.hash) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function savePinConfig(config) {
  try {
    if (!config) {
      localStorage.removeItem(PIN_LOCK_KEY);
    } else {
      localStorage.setItem(PIN_LOCK_KEY, JSON.stringify(config));
    }
  } catch {
    // ignore
  }
}

export function clearPinConfig() {
  try {
    localStorage.removeItem(PIN_LOCK_KEY);
  } catch {
    // ignore
  }
}

export function getTxRateLockMap() {
  try {
    const raw = localStorage.getItem(TX_RATE_LOCK_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveTxRateLock(signatureKey, lockInfo) {
  try {
    const map = getTxRateLockMap();
    map[signatureKey] = lockInfo;
    localStorage.setItem(TX_RATE_LOCK_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function buildTxLockKey(tx) {
  const payer = String(tx?.payer_name || tx?.keterangan || "").trim().toLowerCase();
  const date = String(tx?.transaction_date || "").slice(0, 10);
  const amt = parseInt(tx?.amount || tx?.jumlah || 0, 10) || 0;
  return `${payer}__${date}__${amt}`;
}

export function getMemberExtrasMap() {
  try {
    const raw = localStorage.getItem(MEMBER_EXTRA_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveMemberExtra(key, extra) {
  try {
    const map = getMemberExtrasMap();
    map[String(key)] = { ...(map[String(key)] || {}), ...extra };
    localStorage.setItem(MEMBER_EXTRA_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getInitials(name) {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "SB";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
