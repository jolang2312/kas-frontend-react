import React, { useState } from "react";
import { Shield, Check, Lock, User, Eye, EyeOff, ChevronDown, ChevronUp } from "lucide-react";

export default function ProfileSettings({
  user,
  onUpdateProfile,
  loading = false,
}) {
  const [username, setUsername] = useState(user?.name || "");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim()) return;
    const ok = await onUpdateProfile(username, password);
    if (ok) {
      setPassword("");
      setExpanded(false);
    }
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-400 shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide truncate">
              Pengaturan Akun & Keamanan
            </h3>
            <p className="text-[11px] text-zinc-400 truncate">
              Ubah nama tampilan atau perbarui kata sandi Anda
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white transition flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <span>{expanded ? "Tutup" : "Edit Profil"}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 pt-4 border-t border-zinc-800/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 animate-fade-up"
        >
          <div className="relative flex-1">
            <User className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Nama Akun"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
            />
          </div>

          <div className="relative flex-1">
            <Lock className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type={showPass ? "text" : "password"}
              placeholder="Sandi Baru (Kosongkan jika tetap)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-9 pr-9 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-orange-500 text-xs text-white placeholder-zinc-500 outline-none transition"
            />
            <button
              type="button"
              onClick={() => setShowPass((s) => !s)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 p-1"
              aria-label="Lihat sandi"
            >
              {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs transition shadow-md shadow-orange-950/30 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Simpan Perubahan</span>
          </button>
        </form>
      )}
    </div>
  );
}
