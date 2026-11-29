import React, { useState } from "react";
import { Users, UserPlus, Edit2, Trash2 } from "lucide-react";

export default function MemberManagement({
  members = [],
  onAddMember,
  onEditMember,
  onDeleteMember,
  loading = false,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("anggota");

  // Editing state
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPass, setEditPass] = useState("");
  const [editRole, setEditRole] = useState("anggota");

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    const ok = await onAddMember({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: password.trim(),
      role,
    });
    if (ok) {
      setName("");
      setEmail("");
      setPassword("");
      setRole("anggota");
      setShowAddForm(false);
    }
  };

  const handleStartEdit = (m) => {
    setEditingId(m.id);
    setEditName(m.name || "");
    setEditEmail(m.email || "");
    setEditPass("");
    setEditRole(m.role || "anggota");
  };

  const handleSaveEdit = async (userId) => {
    const payload = {
      name: editName.trim(),
      email: editEmail.trim().toLowerCase(),
      role: editRole,
    };
    if (editPass.trim()) payload.password = editPass.trim();

    const ok = await onEditMember(userId, payload);
    if (ok) setEditingId(null);
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/80 border border-zinc-800 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Kelola Anggota Organisasi
            </h3>
            <span className="text-[11px] text-zinc-400">
              Total {members.length} anggota terdaftar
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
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
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-750 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none transition"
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
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-750 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none transition"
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
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-750 focus:border-cyan-500 text-xs text-white placeholder-zinc-500 outline-none transition"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 uppercase mb-1">
                Hak Akses (Role):
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-750 focus:border-cyan-500 text-xs text-white outline-none transition"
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
              className="px-3 py-1.5 rounded-xl bg-zinc-850 text-zinc-400 hover:text-white text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition shadow-sm disabled:opacity-50"
            >
              Simpan Anggota
            </button>
          </div>
        </form>
      )}

      {/* Members Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-800 text-[11px] font-mono font-bold text-zinc-400 uppercase tracking-wider bg-zinc-950/40">
              <th className="py-2.5 px-3">Nama</th>
              <th className="py-2.5 px-3">Email</th>
              <th className="py-2.5 px-3">Role</th>
              <th className="py-2.5 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-850/60 text-xs">
            {members.map((m) => {
              const isEditing = editingId === m.id;
              const isAdminRole = (m.role || "").toLowerCase() === "admin";

              return (
                <tr key={m.id} className="hover:bg-zinc-850/40 transition-colors">
                  <td className="py-2.5 px-3 font-semibold text-white">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-xs text-white w-full max-w-[150px]"
                      />
                    ) : (
                      m.name
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-zinc-400 font-mono text-[11px]">
                    {isEditing ? (
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-xs text-white w-full max-w-[180px]"
                      />
                    ) : (
                      m.email
                    )}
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
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2 py-1 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white text-[11px]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(m)}
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-zinc-300 hover:text-white transition"
                          title="Ubah Anggota"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMember(m.id, m.name)}
                          className="p-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white transition"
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
    </div>
  );
}
