import React, { useState } from "react";
import { Shield, Check, Lock, User } from "lucide-react";

export default function ProfileSettings({
  user,
  onUpdateProfile,
  loading = false,
}) {
  const [username, setUsername] = useState(user?.name || "");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim()) return;
    const ok = await onUpdateProfile(username, password);
    if (ok) {
      setPassword("");
    }
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/80 border border-zinc-800">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-400">
              <Shield className="w-4 h-4" />
            </div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Pengaturan Akun & Profil
            </h3>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">
            Ganti nama tampilan akun atau perbarui kata sandi Anda.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <div className="relative flex-1 sm:w-48">
            <User className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Nama Akun"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-750 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
            />
          </div>

          <div className="relative flex-1 sm:w-48">
            <Lock className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="password"
              placeholder="Sandi Baru (Opsional)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-750 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs transition shadow-md shadow-orange-950/30 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Simpan</span>
          </button>
        </form>
      </div>
    </div>
  );
}
