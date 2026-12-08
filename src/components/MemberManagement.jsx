import React, { useState, useMemo, useEffect, memo } from "react";
import {
  Users,
  UserPlus,
  Edit2,
  Trash2,
  Search,
  CheckCircle2,
  Clock,
  Camera,
  MessageCircle,
  AlertCircle,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import { formatRupiah, formatWaPhone } from "../utils/formatters";
import { compressMemberPhoto, calculateWeeklyDuesStatus } from "../utils/rustEngine";
import { saveMemberExtra } from "../utils/kasSettings";
import { MemberPhotoFrame, MemberPhotoLightbox } from "./MemberPhotoFrame";

const RECEIPTS_BUCKET = "receipts";

function MemberManagement({
  members = [],
  memberStats = [],
  transaksi = [],
  weeklyRate = 20000,
  elapsedWeeks = 4,
  onAddMember,
  onEditMember,
  onDeleteMember,
  onShowToast,
  loading = false,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [division, setDivision] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("anggota");
  const [savingAdd, setSavingAdd] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Editing state
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editDivision, setEditDivision] = useState("");
  const [editAvatarUrl, setEditAvatarUrl] = useState("");
  const [editPass, setEditPass] = useState("");
  const [editRole, setEditRole] = useState("anggota");
  const [savingEdit, setSavingEdit] = useState(false);

  // Lightbox preview state
  const [previewMember, setPreviewMember] = useState(null);
  const [weeklyDuesMap, setWeeklyDuesMap] = useState({});

  const safeRate = Number(weeklyRate) > 0 ? Math.max(1000, Number(weeklyRate)) : 20000;

  // Hitung rincian minggu terbayar & tunggakan per anggota secara akurat (termasuk Historical Rate Lock)
  useEffect(() => {
    let cancelled = false;
    const safeMembers = Array.isArray(members) ? members : [];
    const safeTx = Array.isArray(transaksi) ? transaksi : [];

    const computeAll = async () => {
      const nextMap = {};
      for (const m of safeMembers) {
        if (!m) continue;
        const mName = String(m?.name || "").trim().toLowerCase();
        let paid = 0;
        let lockedWeeks = 0;
        let unlockedAmount = 0;

        safeTx.forEach((tx) => {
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
              const ar = Number(tx?.applied_rate) > 0 ? Math.max(1000, Number(tx.applied_rate)) : safeRate;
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
          weeklyRate: safeRate,
          elapsedWeeks,
        });
        nextMap[m.id] = dues;
      }
      if (!cancelled) setWeeklyDuesMap(nextMap);
    };
    computeAll();
    return () => {
      cancelled = true;
    };
  }, [members, transaksi, safeRate, elapsedWeeks]);

  const enrichedMembers = useMemo(() => {
    const safeMembers = Array.isArray(members) ? members : [];
    const safeStats = Array.isArray(memberStats) ? memberStats : [];
    const statsMap = new Map(safeStats.filter(Boolean).map((s) => [s.id, s]));
    const q = memberSearch.toLowerCase().trim();
    return safeMembers
      .filter(Boolean)
      .map((m) => {
        const stat = statsMap.get(m.id) || {
          totalPaid: 0,
          hasPaidThisMonth: false,
          pendingThisMonth: false,
        };
        const dues = weeklyDuesMap[m.id] || {
          weeks_covered: Math.floor((stat.totalPaid || 0) / safeRate),
          remainder_amount: (stat.totalPaid || 0) % safeRate,
          arrears_weeks: 0,
          arrears_amount: 0,
          advance_weeks: 0,
          status: stat.hasPaidThisMonth ? "Lunas" : "Belum Bayar",
        };
        return {
          ...m,
          ...stat,
          ...dues,
          weeklyStatus: dues.status,
        };
      })
      .filter(
        (m) =>
          !q ||
          (m.name || "").toLowerCase().includes(q) ||
          (m.email || "").toLowerCase().includes(q) ||
          (m.phone || "").toLowerCase().includes(q) ||
          (m.division || "").toLowerCase().includes(q)
      );
  }, [members, memberStats, weeklyDuesMap, memberSearch, safeRate]);

  const lunasCount = useMemo(
    () => enrichedMembers.filter((m) => m.arrears_weeks === 0).length,
    [enrichedMembers]
  );

  const handleCompressAndUploadPhoto = async (file, labelName, onDoneUrl) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onShowToast?.("File foto harus berupa gambar (JPG, PNG, atau WEBP).", "error");
      return;
    }

    setUploadingPhoto(true);
    try {
      const compressed = await compressMemberPhoto(file, 400, 78);
      const origKb = Math.max(1, Math.round(compressed.originalSize / 1024));
      const newKb = Math.max(1, Math.round(compressed.compressedSize / 1024));

      const slug =
        String(labelName || "anggota")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "anggota";
      const storagePath = `avatars/${Date.now()}-${slug}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from(RECEIPTS_BUCKET)
        .upload(storagePath, compressed.blob, {
          contentType: "image/jpeg",
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabase.storage
        .from(RECEIPTS_BUCKET)
        .getPublicUrl(storagePath);

      const finalUrl = publicData?.publicUrl || "";
      onDoneUrl(finalUrl);
      onShowToast?.(
        `Foto dikompresi (${origKb} KB → ${newKb} KB) & siap disimpan!`,
        "success"
      );
    } catch (err) {
      onShowToast?.("Gagal mengunggah foto anggota: " + (err.message || err), "error");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || savingAdd || uploadingPhoto) return;
    setSavingAdd(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: password.trim(),
        role,
      };
      if (phone.trim()) payload.phone = phone.trim();
      if (division.trim()) payload.division = division.trim();
      if (avatarUrl.trim()) payload.avatar_url = avatarUrl.trim();

      const ok = await onAddMember(payload);
      if (ok) {
        if (avatarUrl.trim() || division.trim()) {
          saveMemberExtra(payload.email, {
            avatar_url: avatarUrl.trim(),
            division: division.trim(),
          });
        }
        setName("");
        setEmail("");
        setPhone("");
        setDivision("");
        setAvatarUrl("");
        setPassword("");
        setRole("anggota");
        setShowAddForm(false);
      }
    } finally {
      setSavingAdd(false);
    }
  };

  const handleStartEdit = (m) => {
    setEditingId(m.id);
    setEditName(m.name || "");
    setEditEmail(m.email || "");
    setEditPhone(m.phone || "");
    setEditDivision(m.division || "");
    setEditAvatarUrl(m.avatar_url || "");
    setEditPass("");
    setEditRole(m.role || "anggota");
  };

  const handleSaveEdit = async (userId) => {
    if (savingEdit || uploadingPhoto) return;
    setSavingEdit(true);
    try {
      const payload = {
        name: editName.trim(),
        email: editEmail.trim().toLowerCase(),
        role: editRole,
        phone: editPhone.trim() || null,
        division: editDivision.trim() || null,
        avatar_url: editAvatarUrl.trim() || null,
      };
      if (editPass.trim()) payload.password = editPass.trim();

      const ok = await onEditMember(userId, payload);
      if (ok) {
        saveMemberExtra(userId, {
          avatar_url: editAvatarUrl.trim(),
          division: editDivision.trim(),
        });
        setEditingId(null);
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRemindWa = async (m) => {
    const formattedPhone = formatWaPhone(m.phone);
    const msg =
      `Halo ${m.name}, salam hangat dari Southern Base.\n\n` +
      `Pengingat ramah iuran kas mingguan Southern Kas:\n` +
      `• Terbayar saat ini: ${m.weeks_covered} minggu (Rp ${formatRupiah(m.totalPaid)})\n` +
      `• Tunggakan: ${m.arrears_weeks} minggu (Rp ${formatRupiah(m.arrears_amount)} • tarif Rp ${formatRupiah(weeklyRate)}/minggu)\n\n` +
      `Pembayaran bisa melalui DANA 083153755970 a.n. Santio Aril atau QRIS di aplikasi Southern Kas. Terima kasih!`;

    if (formattedPhone) {
      const waUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");
      return;
    }

    try {
      await navigator.clipboard.writeText(msg);
      onShowToast?.(
        `Nomor WA ${m.name} belum diisi — teks pengingat disalin ke clipboard!`,
        "info"
      );
    } catch {
      onShowToast?.(`Nomor WA ${m.name} belum diisi. Tambahkan di menu Edit.`, "info");
    }
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-4">
      <MemberPhotoLightbox member={previewMember} onClose={() => setPreviewMember(null)} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Kartu Identitas Anggota & Status Kas
            </h3>
            <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
              {members.length} anggota • {lunasCount} lunas/aman • klik pasfoto untuk perbesar
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 active:scale-[0.98] text-white text-xs font-bold transition duration-150 flex items-center justify-center gap-1.5 shadow-sm self-start sm:self-auto cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>{showAddForm ? "Tutup Form" : "Tambah Anggota"}</span>
        </button>
      </div>

      {/* Add Member Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="p-3.5 sm:p-4 rounded-xl bg-zinc-950 border border-zinc-800 animate-fade-up space-y-3"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pb-3 border-b border-zinc-800/80">
            <MemberPhotoFrame
              src={avatarUrl}
              name={name || "Baru"}
              sizeClass="w-16 h-20"
              clickable={false}
            />
            <div className="flex-1 space-y-2 w-full">
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 active:scale-[0.98] text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>{uploadingPhoto ? "Mengompresi..." : "Pilih / Foto Profil"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingPhoto}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      handleCompressAndUploadPhoto(f, name || email, setAvatarUrl);
                    }}
                    className="hidden"
                  />
                </label>
                <span className="text-[11px] text-zinc-400">
                  Otomatis crop & kompresi (&lt; 100 KB)
                </span>
              </div>
              <input
                type="url"
                placeholder="Atau tempel URL foto profil (opsional)"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Nama Lengkap:
              </label>
              <input
                type="text"
                placeholder="Nama anggota"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none transition"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Jabatan / Divisi:
              </label>
              <input
                type="text"
                placeholder="Contoh: Anggota / Bendahara / Media"
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none transition"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Alamat Email:
              </label>
              <input
                type="email"
                placeholder="email@southernbase.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none transition"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                No. WhatsApp:
              </label>
              <input
                type="tel"
                placeholder="081234567890"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none transition"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Kata Sandi:
              </label>
              <input
                type="password"
                placeholder="Kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none transition"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Hak Akses (Role):
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 focus:border-cyan-500 text-xs text-white outline-none transition"
              >
                <option value="anggota">Anggota</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white text-xs font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || savingAdd || uploadingPhoto}
              className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 active:scale-[0.98] text-white text-xs font-bold transition shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {savingAdd ? "Menyimpan..." : "Simpan Anggota"}
            </button>
          </div>
        </form>
      )}

      {/* Search Members */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={memberSearch}
          onChange={(e) => setMemberSearch(e.target.value)}
          placeholder="Cari nama, divisi, email, atau nomor WA anggota..."
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none transition"
        />
      </div>

      {/* Responsive Kemensos-Style Dark ID Cards Grid (1 col mobile, 2 cols tablet, 3 cols desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {enrichedMembers.map((m) => {
          const isEditing = editingId === m.id;
          const isAdminRole = (m.role || "").toLowerCase() === "admin";
          const isLunas = m.arrears_weeks === 0;
          const hasArrears = m.arrears_weeks > 0;

          if (isEditing) {
            return (
              <div
                key={m.id}
                className="p-3.5 rounded-2xl bg-zinc-950 border border-cyan-500/40 space-y-2.5 animate-fade-up"
              >
                <div className="flex items-center gap-3">
                  <MemberPhotoFrame
                    src={editAvatarUrl}
                    name={editName || m.name}
                    sizeClass="w-16 h-20"
                    clickable={false}
                  />
                  <div className="flex-1 space-y-1.5 min-w-0">
                    <label className="px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <Camera className="w-3.5 h-3.5" />
                      <span>{uploadingPhoto ? "Mengompresi..." : "Ganti Foto"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingPhoto}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          handleCompressAndUploadPhoto(f, editName || m.name, setEditAvatarUrl);
                        }}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="url"
                      value={editAvatarUrl}
                      onChange={(e) => setEditAvatarUrl(e.target.value)}
                      placeholder="URL foto (opsional)"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-white"
                    />
                  </div>
                </div>

                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Nama lengkap"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={editDivision}
                    onChange={(e) => setEditDivision(e.target.value)}
                    placeholder="Divisi / Jabatan"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                  />
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="No. WA (08...)"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                  />
                </div>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="password"
                    value={editPass}
                    onChange={(e) => setEditPass(e.target.value)}
                    placeholder="Sandi baru (opsional)"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                  />
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                  >
                    <option value="anggota">Anggota</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 text-xs cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={savingEdit || uploadingPhoto}
                    onClick={() => handleSaveEdit(m.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {savingEdit ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </div>
            );
          }

          return (
            <article
              key={m.id}
              className="p-3.5 rounded-2xl bg-zinc-950/90 border border-zinc-800 hover:border-zinc-700 transition duration-150 flex flex-col justify-between gap-3 cv-auto relative overflow-hidden"
            >
              <div
                className={`absolute inset-x-0 top-0 h-[2px] ${
                  isLunas
                    ? "bg-gradient-to-r from-emerald-500/70 via-teal-400/40 to-transparent"
                    : "bg-gradient-to-r from-orange-500/70 via-rose-500/40 to-transparent"
                }`}
              />

              {/* Top Section: Left Pasfoto + Right Identity */}
              <div className="flex items-start gap-3">
                <MemberPhotoFrame
                  src={m.avatar_url}
                  name={m.name}
                  sizeClass="w-16 h-20 sm:w-20 sm:h-24"
                  onClick={() => setPreviewMember(m)}
                />

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <h4 className="font-extrabold text-white text-xs sm:text-sm truncate">
                        {m.name}
                      </h4>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase border shrink-0 ${
                          isAdminRole
                            ? "bg-blue-500/15 text-blue-400 border-blue-500/30"
                            : "bg-zinc-800 text-zinc-300 border-zinc-700"
                        }`}
                      >
                        {m.division || m.role || "anggota"}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 font-mono truncate">
                      {m.email}
                    </p>
                    {m.phone && (
                      <p className="text-[10px] text-zinc-500 font-mono truncate">
                        WA: {m.phone}
                      </p>
                    )}
                  </div>

                  {/* Status Badge + Weekly Breakdown */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        isLunas
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                          : m.pendingThisMonth
                            ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
                            : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                      }`}
                    >
                      {isLunas ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : m.pendingThisMonth ? (
                        <Clock className="w-3 h-3" />
                      ) : (
                        <AlertCircle className="w-3 h-3" />
                      )}
                      <span>{m.weeklyStatus}</span>
                    </span>

                    <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-mono tabular-nums text-zinc-300">
                      Terbayar {m.weeks_covered} Mgg
                    </span>
                  </div>

                  {/* Total Paid */}
                  <div className="pt-0.5 flex items-baseline justify-between gap-2">
                    <span className="text-[10px] text-zinc-500 uppercase font-mono">
                      Total Setoran
                    </span>
                    <span className="font-mono tabular-nums font-extrabold text-emerald-400 text-xs sm:text-sm">
                      Rp {formatRupiah(m.totalPaid)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Arrears Info + Footer Action Buttons */}
              <div className="pt-2.5 border-t border-zinc-800/80 flex items-center justify-between gap-2 flex-wrap">
                {hasArrears ? (
                  <div className="text-[11px] font-mono tabular-nums text-rose-300">
                    Tunggakan:{" "}
                    <strong className="text-rose-400">
                      Rp {formatRupiah(m.arrears_amount)}
                    </strong>
                  </div>
                ) : m.remainder_amount > 0 ? (
                  <div className="text-[10px] font-mono tabular-nums text-emerald-300/90">
                    Saldo deposit: Rp {formatRupiah(m.remainder_amount)}
                  </div>
                ) : (
                  <div className="text-[10px] font-mono text-zinc-500">Iuran aman</div>
                )}

                <div className="flex items-center gap-1.5 ml-auto">
                  {hasArrears && (
                    <button
                      type="button"
                      onClick={() => handleRemindWa(m)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/35 text-[11px] font-bold flex items-center gap-1 active:scale-[0.98] transition duration-150 cursor-pointer"
                      title="Kirim pengingat iuran lewat WhatsApp"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>Ingatkan WA</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleStartEdit(m)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white active:scale-[0.98] transition duration-150 cursor-pointer"
                    title="Ubah Anggota & Foto"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteMember(m.id, m.name)}
                    className="p-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white active:scale-[0.98] transition duration-150 cursor-pointer"
                    title="Hapus Anggota"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default memo(MemberManagement);
