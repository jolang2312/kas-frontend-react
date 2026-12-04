import React, { useState, useMemo, memo } from "react";
import { Users, UserPlus, Edit2, Trash2, Search, CheckCircle2, Clock } from "lucide-react";
import { formatRupiah } from "../utils/formatters";

function MemberManagement({
  members = [],
  memberStats = [],
  onAddMember,
  onEditMember,
  onDeleteMember,
  loading = false,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("anggota");

  // Editing state
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editPass, setEditPass] = useState("");
  const [editRole, setEditRole] = useState("anggota");

  const enrichedMembers = useMemo(() => {
    const statsMap = new Map(memberStats.map((s) => [s.id, s]));
    const q = memberSearch.toLowerCase().trim();
    return members
      .map((m) => ({
        ...m,
        ...(statsMap.get(m.id) || { totalPaid: 0, hasPaidThisMonth: false, pendingThisMonth: false }),
      }))
      .filter((m) =>
        !q ||
        (m.name || "").toLowerCase().includes(q) ||
        (m.email || "").toLowerCase().includes(q) ||
        (m.phone || "").toLowerCase().includes(q)
      );
  }, [members, memberStats, memberSearch]);

  const paidThisMonthCount = useMemo(
    () => memberStats.filter((m) => m.hasPaidThisMonth).length,
    [memberStats]
  );

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    const payload = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: password.trim(),
      role,
    };
    if (phone.trim()) payload.phone = phone.trim();

    const ok = await onAddMember(payload);
    if (ok) {
      setName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setRole("anggota");
      setShowAddForm(false);
    }
  };

  const handleStartEdit = (m) => {
    setEditingId(m.id);
    setEditName(m.name || "");
    setEditEmail(m.email || "");
    setEditPhone(m.phone || "");
    setEditPass("");
    setEditRole(m.role || "anggota");
  };

  const handleSaveEdit = async (userId) => {
    const payload = {
      name: editName.trim(),
      email: editEmail.trim().toLowerCase(),
      role: editRole,
    };
    if (editPhone.trim()) payload.phone = editPhone.trim();
    if (editPass.trim()) payload.password = editPass.trim();

    const ok = await onEditMember(userId, payload);
    if (ok) setEditingId(null);
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Kelola Anggota & Rekap Iuran
            </h3>
            <span className="text-[11px] text-zinc-400">
              {members.length} anggota • {paidThisMonthCount} lunas bulan ini
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm self-start sm:self-auto cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>{showAddForm ? "Tutup Form" : "Tambah Anggota"}</span>
        </button>
      </div>

      {/* Add Member Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 animate-fade-up space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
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
              disabled={loading}
              className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition shadow-sm disabled:opacity-50 cursor-pointer"
            >
              Simpan Anggota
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
          placeholder="Cari nama, email, atau nomor WA anggota..."
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none transition"
        />
      </div>

      {/* Desktop Members Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-800 text-[11px] font-mono font-bold text-zinc-400 uppercase tracking-wider bg-zinc-950/40">
              <th className="py-2.5 px-3">Nama</th>
              <th className="py-2.5 px-3">Email & WA</th>
              <th className="py-2.5 px-3">Bulan Ini</th>
              <th className="py-2.5 px-3">Total Setoran</th>
              <th className="py-2.5 px-3">Role</th>
              <th className="py-2.5 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60 text-xs">
            {enrichedMembers.map((m) => {
              const isEditing = editingId === m.id;
              const isAdminRole = (m.role || "").toLowerCase() === "admin";

              return (
                <tr key={m.id} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="py-2.5 px-3 font-semibold text-white">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-xs text-white w-full max-w-[140px]"
                      />
                    ) : (
                      m.name
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-zinc-400 font-mono text-[11px]">
                    {isEditing ? (
                      <div className="space-y-1">
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-xs text-white w-full max-w-[170px] block"
                        />
                        <input
                          type="tel"
                          placeholder="No. WA (08...)"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-xs text-white w-full max-w-[170px] block"
                        />
                      </div>
                    ) : (
                      <div>
                        <div>{m.email}</div>
                        {m.phone && <div className="text-[10px] text-zinc-500">{m.phone}</div>}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    {m.hasPaidThisMonth ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> Lunas
                      </span>
                    ) : m.isPartialThisMonth ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                        Kurang Bayar
                      </span>
                    ) : m.pendingThisMonth ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[10px] font-bold">
                        <Clock className="w-3 h-3" /> Menunggu
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700 text-[10px] font-semibold">
                        Belum Bayar
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-bold text-emerald-400 whitespace-nowrap">
                    Rp {formatRupiah(m.totalPaid)}
                  </td>
                  <td className="py-2.5 px-3">
                    {isEditing ? (
                      <select
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-xs text-white"
                      >
                        <option value="anggota">Anggota</option>
                        <option value="admin">Admin</option>
                      </select>
                    ) : (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider border ${
                          isAdminRole
                            ? "bg-blue-500/15 text-blue-400 border-blue-500/30"
                            : "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                        }`}
                      >
                        {m.role || "anggota"}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    {isEditing ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(m.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2 py-1 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white text-[11px] cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(m)}
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition cursor-pointer"
                          title="Ubah Anggota"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMember(m.id, m.name)}
                          className="p-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white transition cursor-pointer"
                          title="Hapus Anggota"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards View */}
      <div className="md:hidden divide-y divide-zinc-800/80">
        {enrichedMembers.map((m) => {
          const isEditing = editingId === m.id;
          const isAdminRole = (m.role || "").toLowerCase() === "admin";

          return (
            <div key={m.id} className="py-3 space-y-2 cv-auto">
              {isEditing ? (
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Nama"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                  />
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Email"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                  />
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="No. WhatsApp (08...)"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="password"
                      value={editPass}
                      onChange={(e) => setEditPass(e.target.value)}
                      placeholder="Sandi baru (opsional)"
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                    />
                    <select
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                    >
                      <option value="anggota">Anggota</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 text-xs"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(m.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-white text-xs truncate flex items-center gap-1.5">
                        <span>{m.name}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-mono uppercase border ${
                            isAdminRole
                              ? "bg-blue-500/15 text-blue-400 border-blue-500/30"
                              : "bg-zinc-800 text-zinc-400 border-zinc-700"
                          }`}
                        >
                          {m.role || "anggota"}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 font-mono truncate mt-0.5">
                        {m.email} {m.phone ? `• ${m.phone}` : ""}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-emerald-400 text-xs">
                        Rp {formatRupiah(m.totalPaid)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {m.hasPaidThisMonth ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> Lunas Bulan Ini
                      </span>
                    ) : m.isPartialThisMonth ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                        Kurang Bayar
                      </span>
                    ) : m.pendingThisMonth ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[10px] font-bold">
                        <Clock className="w-3 h-3" /> Menunggu Verifikasi
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700 text-[10px]">
                        Belum Bayar Bulan Ini
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(m)}
                        className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 border border-zinc-700 text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Edit2 className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMember(m.id, m.name)}
                        className="p-1.5 rounded-lg bg-rose-600/15 text-rose-300 border border-rose-500/30"
                        aria-label="Hapus Anggota"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default memo(MemberManagement);
