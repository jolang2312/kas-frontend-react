import React, { Component, useState, Suspense, lazy } from "react";
import { supabase } from "./supabaseClient";
import logoImg from "./assets/logo.jpeg";
import { useKasData } from "./hooks/useKasData";
import { exportToCSV, printReport } from "./utils/exportUtils";
import ChatBot from "./components/ChatBot";
import { getCurrentMonthRange, getLabelPeriode } from "./utils/formatters";

// Components
import LightBackground from "./components/LightBackground";
import Navbar from "./components/Navbar";
import StatsCards from "./components/StatsCards";
import HealthMeter from "./components/HealthMeter";
import ProfileSettings from "./components/ProfileSettings";
import MemberDashboard from "./components/MemberDashboard";
import LoginPage from "./components/LoginPage";
import ProofModal from "./components/ProofModal";
import ConfirmModal from "./components/ConfirmModal";
import Toast from "./components/Toast";

// Lazy-loaded Admin Dashboard
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));

// ⬇️ ERROR BOUNDARY (Mencegah layar hitam jika ada error di dalam komponen)
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("React Error Boundary caught:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-900/20 text-red-400 rounded-lg text-center text-sm">
          <p className="font-bold mb-2">Komponen gagal dimuat.</p>
          <p className="text-xs mb-4">{this.state.error?.message}</p>
          <button 
            onClick={() => window.location.reload()} 
            className="bg-red-500 text-white px-3 py-1 rounded text-xs"
          >
            Muat Ulang
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  // Session User State
  const [user, setUser] = useState(() => {
    try {
      const savedUser = sessionStorage.getItem("user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [loadingLogin, setLoadingLogin] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Toast Notification State
  const [toast, setToast] = useState(null);
  const showToast = (message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // Proof Modal State
  const [selectedProof, setSelectedProof] = useState(null);

  // Confirm/Prompt Modal State
  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: "",
    message: "",
    type: "confirm",
    inputPlaceholder: "",
    onConfirm: () => {},
  });

  const closeModal = () => setModalConfig((prev) => ({ ...prev, isOpen: false }));

  // ⬇️ FIX PALING PENTING: Paksa kas menjadi objek kosong jika hook belum siap
  const rawKas = useKasData(user);
  const kas = rawKas || {}; 

  // --- AUTHENTICATION ---
  const handleLogin = async (email, password) => {
    setLoginError("");
    setLoadingLogin(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanPassword = password.trim();

      const { data, error } = await supabase
        .from("users")
        .select("*")
        .eq("email", cleanEmail)
        .eq("password", cleanPassword);

      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("Kombinasi email dan kata sandi tidak cocok.");
      }

      const userData = data[0];
      sessionStorage.setItem("user", JSON.stringify(userData));
      setUser(userData);
      showToast(`Selamat datang kembali, ${userData.name}!`, "success");
    } catch (err) {
      setLoginError(err.message || "Gagal masuk ke sistem.");
    } finally {
      setLoadingLogin(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("user");
    setUser(null);
    showToast("Anda telah keluar dari akun.", "info");
  };

  // --- ACTIONS (Tambahkan ?. agar tidak crash jika hook belum siap) ---
  const handleUpdateProfile = async (newName, newPass) => {
    try {
      const updates = { name: newName.trim() };
      if (newPass.trim()) updates.password = newPass.trim();

      const { error } = await supabase.from("users").update(updates).eq("id", user.id);
      if (error) throw error;

      const updated = { ...user, name: newName.trim() };
      setUser(updated);
      sessionStorage.setItem("user", JSON.stringify(updated));
      showToast("Profil berhasil diperbarui!", "success");
      kas?.fetchTransaksi?.(); // Gunakan ?. 
      return true;
    } catch (err) {
      showToast("Gagal memperbarui profil: " + err.message, "error");
      return false;
    }
  };

  const handleVerifikasi = async (id) => {
    try {
      const { error } = await supabase.from("transactions").update({ status: "settlement", rejection_reason: null }).eq("id", id);
      if (error) throw error;
      showToast("Pembayaran berhasil disetujui!", "success");
      kas?.fetchTransaksi?.();
    } catch (err) {
      showToast("Gagal memverifikasi: " + err.message, "error");
    }
  };

  const handleTolak = (id) => {
    setModalConfig({
      isOpen: true,
      title: "Tolak Pembayaran",
      message: "Masukkan alasan penolakan pembayaran ini:",
      type: "prompt",
      inputPlaceholder: "Contoh: Bukti tidak jelas / nominal kurang",
      confirmLabel: "Tolak Pembayaran",
      onConfirm: async (reason) => {
        closeModal();
        try {
          const { error } = await supabase.from("transactions").update({
              status: "ditolak",
              rejection_reason: reason?.trim() || "Tidak memenuhi kriteria.",
            }).eq("id", id);
          if (error) throw error;
          showToast("Pembayaran telah ditolak.", "info");
          kas?.fetchTransaksi?.();
        } catch (err) {
          showToast("Gagal menolak: " + err.message, "error");
        }
      },
    });
  };

  const handleTambahKasKeluar = async (data) => {
    try {
      const { error } = await supabase.from("expenses").insert([data]);
      if (error) throw error;
      showToast("Pengeluaran berhasil dicatat!", "success");
      kas?.fetchKasKeluar?.();
      return true;
    } catch (err) {
      showToast("Gagal mencatat pengeluaran: " + err.message, "error");
      return false;
    }
  };

  const handleTambahAnggota = async (data) => {
    try {
      const { error } = await supabase.from("users").insert([data]);
      if (error) throw error;
      showToast(`Anggota "${data.name}" berhasil ditambahkan!`, "success");
      kas?.fetchAnggota?.();
      return true;
    } catch (err) {
      showToast("Gagal menambahkan anggota: " + err.message, "error");
      return false;
    }
  };

  const handleSaveEditAnggota = async (userId, payload) => {
    try {
      const { error } = await supabase.from("users").update(payload).eq("id", userId);
      if (error) throw error;
      showToast("Data anggota berhasil diperbarui!", "success");
      kas?.fetchAnggota?.();
      return true;
    } catch (err) {
      showToast("Gagal memperbarui anggota: " + err.message, "error");
      return false;
    }
  };

  const handleHapusAnggota = (userId, userName) => {
    setModalConfig({
      isOpen: true,
      title: "Hapus Anggota",
      message: `Apakah Anda yakin ingin menghapus "${userName}" dari sistem? Tindakan ini tidak dapat dibatalkan.`,
      type: "danger",
      confirmLabel: "Ya, Hapus Anggota",
      onConfirm: async () => {
        closeModal();
        try {
          const { error } = await supabase.from("users").delete().eq("id", userId);
          if (error) throw error;
          showToast(`Anggota "${userName}" telah dihapus.`, "success");
          kas?.fetchAnggota?.();
        } catch (err) {
          showToast("Gagal menghapus anggota: " + err.message, "error");
        }
      },
    });
  };

  const handleSetBulanIni = () => {
    const range = getCurrentMonthRange();
    kas?.setFilterStartDate?.(range.start);
    kas?.setFilterEndDate?.(range.end);
    showToast("Filter diterapkan: Bulan Ini", "info");
  };

  const getTanggalCetak = () =>
    new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

  const handleExportCSV = () => {
    const label = getLabelPeriode(kas.filterStartDate, kas.filterEndDate);
    exportToCSV({
      isAdmin: kas.isAdmin, user,
      filteredTransaksi: kas.filteredTransaksiAdmin,
      filteredKasKeluar: kas.filteredKasKeluarAdmin,
      filteredTotalIn: kas.filteredTotalIn,
      filteredTotalOut: kas.filteredTotalOut,
      filteredSaldoBersih: kas.filteredSaldoBersih,
      myTransaksiFiltered: kas.myTransaksiFiltered,
      myFilteredVerified: kas.myFilteredVerifiedUser,
      labelPeriode: label, tanggalCetak: getTanggalCetak(),
    });
    showToast("File CSV berhasil diunduh!", "success");
  };

  const handlePrintPDF = () => {
    const label = getLabelPeriode(kas.filterStartDate, kas.filterEndDate);
    const ok = printReport({
      isAdmin: kas.isAdmin, user,
      filteredTransaksi: kas.filteredTransaksiAdmin,
      filteredKasKeluar: kas.filteredKasKeluarAdmin,
      filteredTotalIn: kas.filteredTotalIn,
      filteredTotalOut: kas.filteredTotalOut,
      filteredSaldoBersih: kas.filteredSaldoBersih,
      myTransaksiFiltered: kas.myTransaksiFiltered,
      myFilteredVerified: kas.myFilteredVerifiedUser,
      labelPeriode: label, tanggalCetak: getTanggalCetak(),
      hasActiveFilter: kas.hasActiveFilter,
      filterMemberName: kas.filterMemberName, logoImg,
    });
    if (!ok) showToast("Pop-up diblokir. Izinkan pop-up untuk mencetak PDF.", "error");
  };

  return (
    <div className="min-h-screen bg-[#030306] text-zinc-100 font-sans antialiased selection:bg-orange-500/30 selection:text-white relative">
      <LightBackground />
      <Toast toast={toast} onClose={() => setToast(null)} />

      {/* CHATBOT */}
      {user && (
        <ChatBot 
          user={user} 
          kas={kas} 
          onRegisterMember={handleTambahAnggota} 
          onChangePassword={handleUpdateProfile} 
        />
      )}

      <ProofModal proof={selectedProof} onClose={() => setSelectedProof(null)} />
      <ConfirmModal
        isOpen={modalConfig.isOpen} title={modalConfig.title} message={modalConfig.message}
        type={modalConfig.type} inputPlaceholder={modalConfig.inputPlaceholder}
        confirmLabel={modalConfig.confirmLabel} onConfirm={modalConfig.onConfirm} onCancel={closeModal}
      />

      {/* VIEW: LOGIN PORTAL */}
      {!user ? (
        <LoginPage onLogin={handleLogin} loading={loadingLogin} error={loginError} />
      ) : (
        <div className="relative z-10 pb-16">
          <Navbar
            user={user} isAdmin={kas.isAdmin || false} refreshing={kas.refreshing || false}
            onRefresh={kas.refreshAllData || (() => {})} onLogout={handleLogout}
          />

          <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 mt-5 sm:mt-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono text-orange-400 uppercase tracking-widest block mb-0.5">
                  SOUTHERN BASE // MANAJEMEN KAS ORGANISASI
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {kas.isAdmin ? "Status Perbendaharaan Utama" : `Dashboard Kas • ${user.name}`}
                </h2>
              </div>
            </div>

            <StatsCards
              isAdmin={kas.isAdmin || false} userName={user.name}
              saldoBersih={kas.saldoBersih || 0} totalIn={kas.totalIn || 0} totalOut={kas.totalOut || 0}
              totalVerifiedUser={kas.totalVerifiedUser || 0} transaksiCount={kas.transaksi?.length || 0}
              pengeluaranCount={kas.kasKeluar?.length || 0} pendingCount={kas.pendingCount || 0}
            />

            {kas.isAdmin && (
              <HealthMeter
                kasHealthRatio={kas.kasHealthRatio || 0} totalIn={kas.totalIn || 0}
                totalOut={kas.totalOut || 0} saldoBersih={kas.saldoBersih || 0}
              />
            )}

            <ProfileSettings user={user} onUpdateProfile={handleUpdateProfile} />

            {/* Role-Specific Dashboard dengan jaring pengaman ganda */}
            {kas.isAdmin ? (
              <ErrorBoundary>
                <Suspense fallback={<div className="p-8 text-center text-zinc-400 text-xs font-mono animate-pulse">Memuat panel admin...</div>}>
                  <AdminDashboard
                    filterStartDate={kas.filterStartDate} setFilterStartDate={kas.setFilterStartDate}
                    filterEndDate={kas.filterEndDate} setFilterEndDate={kas.setFilterEndDate}
                    filterMemberName={kas.filterMemberName} setFilterMemberName={kas.setFilterMemberName}
                    searchQuery={kas.searchQuery} setSearchQuery={kas.setSearchQuery}
                    statusFilter={kas.statusFilter} setStatusFilter={kas.setStatusFilter}
                    onResetFilters={kas.resetFilters || (() => {})} onSetBulanIni={handleSetBulanIni}
                    onExportCSV={handleExportCSV} onPrintPDF={handlePrintPDF}
                    hasActiveFilter={kas.hasActiveFilter || false}
                    filteredTransaksi={kas.filteredTransaksiAdmin || []} filteredKasKeluar={kas.filteredKasKeluarAdmin || []}
                    members={kas.anggotaList || []} filteredTotalIn={kas.filteredTotalIn || 0}
                    filteredTotalOut={kas.filteredTotalOut || 0} filteredSaldoBersih={kas.filteredSaldoBersih || 0}
                    onApprove={handleVerifikasi} onReject={handleTolak} onViewProof={setSelectedProof}
                    onAddExpense={handleTambahKasKeluar} onAddMember={handleTambahAnggota}
                    onEditMember={handleSaveEditAnggota} onDeleteMember={handleHapusAnggota}
                  />
                </Suspense>
              </ErrorBoundary>
            ) : (
              <ErrorBoundary>
                <MemberDashboard
                  user={user} transaksi={kas.myTransaksiFiltered || []}
                  filterStartDate={kas.filterStartDate} setFilterStartDate={kas.setFilterStartDate}
                  filterEndDate={kas.filterEndDate} setFilterEndDate={kas.setFilterEndDate}
                  searchQuery={kas.searchQuery} setSearchQuery={kas.setSearchQuery}
                  statusFilter={kas.statusFilter} setStatusFilter={kas.setStatusFilter}
                  onResetFilters={kas.resetFilters || (() => {})} onRefresh={kas.refreshAllData || (() => {})}
                  onViewProof={setSelectedProof} onExportCSV={handleExportCSV}
                  onPrintPDF={handlePrintPDF} onShowToast={showToast}
                  hasActiveFilter={kas.hasActiveFilter || false}
                />
              </ErrorBoundary>
            )}
          </main>
        </div>
      )}
    </div>
  );
}