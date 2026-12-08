import React, { Component, useState, useCallback, Suspense, lazy } from "react";
import { supabase } from "./supabaseClient";
import logoImg from "./assets/logo.jpeg";
import { useKasData } from "./hooks/useKasData";
import { exportToCSV, printReport, buildWhatsAppSummary } from "./utils/exportUtils";
import { getCurrentMonthRange, getLabelPeriode, getGreetingByTime } from "./utils/formatters";
import {
  clearPinConfig,
  computeElapsedWeeks,
  loadKasRateSettings,
  loadPinConfig,
  saveKasRateSettings,
} from "./utils/kasSettings";

// Core Components
import LightBackground from "./components/LightBackground";
import Navbar from "./components/Navbar";
import StatsCards from "./components/StatsCards";
import HealthMeter from "./components/HealthMeter";
import ProfileSettings from "./components/ProfileSettings";
import LoginPage from "./components/LoginPage";
import ProofModal from "./components/ProofModal";
import ConfirmModal from "./components/ConfirmModal";
import EditTransactionModal from "./components/EditTransactionModal";
import DigitalReceiptModal from "./components/DigitalReceiptModal";
import AppLockScreen from "./components/AppLockScreen";
import Toast from "./components/Toast";
import DeveloperFooter from "./components/DeveloperFooter";
import InstallAppBanner from "./components/InstallAppBanner";
import OfflineBanner from "./components/OfflineBanner";

// Lazy-loaded Heavy Dashboards & Assistant
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));
const MemberDashboard = lazy(() => import("./components/MemberDashboard"));
const ChatBot = lazy(() => import("./components/ChatBot"));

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
        <div className="p-6 bg-red-900/20 text-red-400 rounded-2xl border border-red-500/30 text-center text-sm">
          <p className="font-bold mb-2">Komponen gagal dimuat.</p>
          <p className="text-xs mb-4">{this.state.error?.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-red-500 text-white px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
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
  const [adminTab, setAdminTab] = useState("transaksi");
  const [statsActiveCard, setStatsActiveCard] = useState("all");
  const [editingTx, setEditingTx] = useState(null);
  const [savingEditTx, setSavingEditTx] = useState(false);
  const [receiptPrefill, setReceiptPrefill] = useState(null);
  const [selectedReceiptTx, setSelectedReceiptTx] = useState(null);
  const [rateSettings, setRateSettings] = useState(() => loadKasRateSettings());
  const [pinConfig, setPinConfig] = useState(() => loadPinConfig());
  const [isPinLocked, setIsPinLocked] = useState(() => Boolean(loadPinConfig()));

  // Toast Notification State
  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const handlePwaInstalled = useCallback(() => {
    showToast("Aplikasi Southern Kas berhasil dipasang!", "success");
  }, [showToast]);

  // Proof Modal State (accepts transaction object or URL string)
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

  const closeModal = useCallback(
    () => setModalConfig((prev) => ({ ...prev, isOpen: false })),
    []
  );

  const rawKas = useKasData(user);
  const kas = rawKas || {};

  // --- SECURE RPC AUTHENTICATION (No plaintext password comparison on client) ---
  const handleLogin = async (email, password) => {
    setLoginError("");
    setLoadingLogin(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanPassword = password.trim();

      const { data, error } = await supabase.rpc("verify_user_login", {
        p_email: cleanEmail,
        p_password: cleanPassword,
      });

      if (error) {
        if (String(error.message || "").includes("verify_user_login")) {
          throw new Error(
            "Fungsi keamanan database belum aktif. Jalankan file supabase_security_migration.sql di Supabase SQL Editor."
          );
        }
        throw error;
      }

      if (!data) {
        throw new Error("Kombinasi email dan kata sandi tidak cocok.");
      }

      sessionStorage.setItem("user", JSON.stringify(data));
      setUser(data);
      showToast(`Selamat datang kembali, ${data.name}!`, "success");
    } catch (err) {
      setLoginError(err.message || "Gagal masuk ke sistem.");
    } finally {
      setLoadingLogin(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("user");
    setUser(null);
    setAdminTab("transaksi");
    setStatsActiveCard("all");
    setReceiptPrefill(null);
    setIsPinLocked(false);
    showToast("Anda telah keluar dari akun.", "info");
  };

  const handleForgotPinLogout = () => {
    clearPinConfig();
    setPinConfig(null);
    setIsPinLocked(false);
    sessionStorage.removeItem("user");
    setUser(null);
    setAdminTab("transaksi");
    setStatsActiveCard("all");
    setReceiptPrefill(null);
    showToast("PIN dihapus. Silakan login ulang dan buat PIN baru.", "info");
  };

  const handleUpdateRateSettings = (nextSettings) => {
    const saved = saveKasRateSettings(nextSettings);
    setRateSettings(saved);
  };

  // --- SECURE PROFILE UPDATE VIA RPC ---
  const handleUpdateProfile = async (newName, newPass) => {
    try {
      const { data, error } = await supabase.rpc("update_user_profile_rpc", {
        p_user_id: String(user.id),
        p_name: newName.trim(),
        p_new_password: newPass.trim() ? newPass.trim() : null,
      });

      if (error) throw error;

      const updated = data || { ...user, name: newName.trim() };
      setUser(updated);
      sessionStorage.setItem("user", JSON.stringify(updated));
      showToast("Profil berhasil diperbarui!", "success");
      kas?.fetchTransaksi?.();
      return true;
    } catch (err) {
      showToast("Gagal memperbarui profil: " + err.message, "error");
      return false;
    }
  };

  const handleVerifikasi = async (id) => {
    try {
      const { error } = await supabase
        .from("transactions")
        .update({ status: "settlement", rejection_reason: null })
        .eq("id", id);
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
          const { error } = await supabase
            .from("transactions")
            .update({
              status: "ditolak",
              rejection_reason: reason?.trim() || "Tidak memenuhi kriteria.",
            })
            .eq("id", id);
          if (error) throw error;
          showToast("Pembayaran telah ditolak.", "info");
          kas?.fetchTransaksi?.();
        } catch (err) {
          showToast("Gagal menolak: " + err.message, "error");
        }
      },
    });
  };

  // --- BATCH APPROVE (ADMIN) ---
  const handleBatchApprove = (ids = []) => {
    if (!ids.length) return;
    setModalConfig({
      isOpen: true,
      title: "Setujui Pembayaran Massal",
      message: `Setujui ${ids.length} transaksi pending sekaligus? Total saldo kas akan langsung bertambah.`,
      type: "confirm",
      confirmLabel: `Ya, Setujui (${ids.length})`,
      onConfirm: async () => {
        closeModal();
        try {
          const { error } = await supabase
            .from("transactions")
            .update({ status: "settlement", rejection_reason: null })
            .in("id", ids);
          if (error) throw error;
          showToast(`${ids.length} pembayaran berhasil disetujui!`, "success");
          kas?.fetchTransaksi?.();
        } catch (err) {
          showToast("Gagal verifikasi massal: " + err.message, "error");
        }
      },
    });
  };

  // --- EDIT & DELETE TRANSACTION (ADMIN) ---
  const handleSaveEditTransaction = async (txId, payload) => {
    setSavingEditTx(true);
    try {
      const { error } = await supabase
        .from("transactions")
        .update(payload)
        .eq("id", txId);
      if (error) throw error;
      showToast("Data transaksi berhasil diperbarui!", "success");
      setEditingTx(null);
      kas?.fetchTransaksi?.();
    } catch (err) {
      showToast("Gagal memperbarui transaksi: " + err.message, "error");
    } finally {
      setSavingEditTx(false);
    }
  };

  const handleDeleteTransaction = (tx) => {
    setModalConfig({
      isOpen: true,
      title: "Hapus Transaksi",
      message: `Hapus transaksi "${tx.payer_name || "-"}" sebesar Rp ${(parseInt(tx.amount || 0, 10)).toLocaleString("id-ID")}? Tindakan ini tidak dapat dibatalkan.`,
      type: "danger",
      confirmLabel: "Ya, Hapus",
      onConfirm: async () => {
        closeModal();
        try {
          const { error } = await supabase
            .from("transactions")
            .delete()
            .eq("id", tx.id);
          if (error) throw error;
          showToast("Transaksi berhasil dihapus.", "success");
          kas?.fetchTransaksi?.();
        } catch (err) {
          showToast("Gagal menghapus transaksi: " + err.message, "error");
        }
      },
    });
  };

  const handleTambahKasKeluar = async (data) => {
    try {
      let { error } = await supabase.from("expenses").insert([data]);
      if (error && /receipt_url/i.test(String(error.message || ""))) {
        const { receipt_url: _omit, ...fallbackData } = data;
        const fb = await supabase.from("expenses").insert([fallbackData]);
        error = fb.error;
        if (!error) {
          showToast(
            "Pengeluaran disimpan. Jalankan migrasi SQL agar kolom receipt_url aktif di DB.",
            "info"
          );
          kas?.fetchKasKeluar?.();
          return true;
        }
      }
      if (error) throw error;
      showToast("Pengeluaran berhasil dicatat!", "success");
      kas?.fetchKasKeluar?.();
      return true;
    } catch (err) {
      showToast("Gagal mencatat pengeluaran: " + err.message, "error");
      return false;
    }
  };

  const handleHapusKasKeluar = (expenseId, title) => {
    setModalConfig({
      isOpen: true,
      title: "Hapus Catatan Pengeluaran",
      message: `Hapus catatan pengeluaran "${title}"? Saldo kas akan dihitung ulang otomatis.`,
      type: "danger",
      confirmLabel: "Ya, Hapus",
      onConfirm: async () => {
        closeModal();
        try {
          const { error } = await supabase.from("expenses").delete().eq("id", expenseId);
          if (error) throw error;
          showToast("Pengeluaran berhasil dihapus.", "success");
          kas?.fetchKasKeluar?.();
        } catch (err) {
          showToast("Gagal menghapus pengeluaran: " + err.message, "error");
        }
      },
    });
  };

  const handleTambahAnggota = async (data) => {
    try {
      let { error } = await supabase.from("users").insert([data]);
      if (error && /avatar_url|division|phone/i.test(String(error.message || ""))) {
        const { avatar_url: _a, division: _d, ...fallbackData } = data;
        const fb = await supabase.from("users").insert([fallbackData]);
        error = fb.error;
      }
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
      let { error } = await supabase.from("users").update(payload).eq("id", userId);
      if (error && /avatar_url|division|phone/i.test(String(error.message || ""))) {
        const { avatar_url: _a, division: _d, phone: _p, ...fallbackPayload } = payload;
        const fb = await supabase.from("users").update(fallbackPayload).eq("id", userId);
        error = fb.error;
      }
      if (error) throw error;
      showToast("Data anggota berhasil diperbarui!", "success");
      kas?.fetchAnggota?.();
      return true;
    } catch (err) {
      showToast("Gagal memperbarui anggota: " + err.message, "error");
      return false;
    }
  };

  const handleSaveMemberPhone = async (userId, phone) => {
    try {
      const { error } = await supabase
        .from("users")
        .update({ phone })
        .eq("id", userId);
      if (error) throw error;
      showToast("Nomor WhatsApp anggota disimpan.", "success");
      kas?.fetchAnggota?.();
    } catch (err) {
      showToast("Info: Nomor belum tersimpan ke DB (" + err.message + ")", "info");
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
      isAdmin: kas.isAdmin,
      user,
      filteredTransaksi: kas.filteredTransaksiAdmin,
      filteredKasKeluar: kas.filteredKasKeluarAdmin,
      filteredTotalIn: kas.filteredTotalIn,
      filteredTotalOut: kas.filteredTotalOut,
      filteredSaldoBersih: kas.filteredSaldoBersih,
      myTransaksiFiltered: kas.myTransaksiFiltered,
      myFilteredVerified: kas.myFilteredVerifiedUser,
      typeFilter: kas.typeFilter || "all",
      labelPeriode: label,
      tanggalCetak: getTanggalCetak(),
    });
    showToast("File CSV berhasil diunduh!", "success");
  };

  const handlePrintPDF = () => {
    const label = getLabelPeriode(kas.filterStartDate, kas.filterEndDate);
    const ok = printReport({
      isAdmin: kas.isAdmin,
      user,
      filteredTransaksi: kas.filteredTransaksiAdmin,
      filteredKasKeluar: kas.filteredKasKeluarAdmin,
      filteredTotalIn: kas.filteredTotalIn,
      filteredTotalOut: kas.filteredTotalOut,
      filteredSaldoBersih: kas.filteredSaldoBersih,
      myTransaksiFiltered: kas.myTransaksiFiltered,
      myFilteredVerified: kas.myFilteredVerifiedUser,
      labelPeriode: label,
      tanggalCetak: getTanggalCetak(),
      hasActiveFilter: kas.hasActiveFilter,
      filterMemberName: kas.filterMemberName,
      logoImg,
    });
    if (!ok) showToast("Pop-up diblokir. Izinkan pop-up untuk mencetak PDF.", "error");
  };

  const handleCopySummary = async () => {
    const label = getLabelPeriode(kas.filterStartDate, kas.filterEndDate);
    const summary = buildWhatsAppSummary({
      isAdmin: kas.isAdmin,
      user,
      filteredTransaksi: kas.filteredTransaksiAdmin,
      filteredKasKeluar: kas.filteredKasKeluarAdmin,
      filteredTotalIn: kas.filteredTotalIn,
      filteredTotalOut: kas.filteredTotalOut,
      filteredSaldoBersih: kas.filteredSaldoBersih,
      pendingCount: kas.pendingCount || 0,
      myFilteredVerified: kas.myFilteredVerifiedUser,
      myTransaksiFiltered: kas.myTransaksiFiltered,
      unpaidMembers: kas.unpaidMembersThisMonth || [],
      typeFilter: kas.typeFilter || "all",
      labelPeriode: label,
      tanggalCetak: getTanggalCetak(),
    });

    try {
      await navigator.clipboard.writeText(summary);
      showToast("Rekap tersalin, siap tempel di WhatsApp", "success");
    } catch {
      showToast("Gagal menyalin otomatis. Cek izin clipboard browser.", "error");
    }
  };

  const handleJumpToPending = () => {
    kas?.setStatusFilter?.("pending");
    if (kas?.isAdmin) setAdminTab("transaksi");
    showToast("Menampilkan transaksi menunggu verifikasi", "info");
  };

  const handleStatsCardSelect = (cardType) => {
    setStatsActiveCard(cardType);
    if (kas?.isAdmin) {
      if (cardType === "out") {
        setAdminTab("pengeluaran");
      } else if (cardType === "in") {
        setAdminTab("transaksi");
        kas?.setStatusFilter?.("settlement");
      } else {
        setAdminTab("transaksi");
        kas?.setStatusFilter?.("all");
      }
    } else {
      if (cardType === "all") {
        kas?.setStatusFilter?.("settlement");
      } else {
        kas?.setStatusFilter?.("all");
      }
    }
  };

  const handleMasYudAction = (actionType) => {
    switch (actionType) {
      case "REFRESH_DATA":
        kas?.refreshAllData?.();
        showToast("Menyinkronkan data kas...", "info");
        break;
      case "RESET_FILTER":
        kas?.resetFilters?.();
        setStatsActiveCard("all");
        showToast("Semua filter telah direset", "info");
        break;
      case "FILTER_PENDING":
        handleJumpToPending();
        break;
      case "FILTER_THIS_MONTH":
        handleSetBulanIni();
        break;
      case "EXPORT_CSV":
        handleExportCSV();
        break;
      case "PRINT_PDF":
        handlePrintPDF();
        break;
      case "COPY_WA":
        handleCopySummary();
        break;
      default:
        break;
    }
  };

  const greeting = getGreetingByTime();
  const elapsedWeeks = computeElapsedWeeks(rateSettings.startDate);

  return (
    <div className="min-h-screen bg-[#030306] text-zinc-100 font-sans antialiased selection:bg-orange-500/30 selection:text-white relative">
      <OfflineBanner />
      <LightBackground />
      <Toast toast={toast} onClose={() => setToast(null)} />
      <InstallAppBanner hasFloatingChat={Boolean(user)} onInstalled={handlePwaInstalled} />
      {user && pinConfig && isPinLocked && (
        <AppLockScreen
          userName={user.name}
          pinConfig={pinConfig}
          onUnlock={() => setIsPinLocked(false)}
          onForgotPinLogout={handleForgotPinLogout}
        />
      )}

      {/* MAS YUD CHATBOT */}
      {user && (
        <Suspense fallback={null}>
          <ChatBot
            key={user.id}
            user={user}
            kas={kas}
            onRegisterMember={handleTambahAnggota}
            onAddExpense={handleTambahKasKeluar}
            onChangePassword={handleUpdateProfile}
            onApprovePending={handleVerifikasi}
            onRejectPending={handleTolak}
            onViewProof={setSelectedProof}
            onPrefillReceipt={(data) => {
              setReceiptPrefill(data);
              showToast("Data struk berhasil diisi ke formulir!", "success");
            }}
            onTriggerAction={handleMasYudAction}
          />
        </Suspense>
      )}

      <ProofModal proof={selectedProof} onClose={() => setSelectedProof(null)} />
      <DigitalReceiptModal
        transaction={selectedReceiptTx}
        onClose={() => setSelectedReceiptTx(null)}
        onShowToast={showToast}
      />
      <EditTransactionModal
        key={editingTx?.id || "closed"}
        transaction={editingTx}
        onSave={handleSaveEditTransaction}
        onClose={() => setEditingTx(null)}
        loading={savingEditTx}
      />
      <ConfirmModal
        key={`${modalConfig.isOpen}-${modalConfig.title}`}
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        inputPlaceholder={modalConfig.inputPlaceholder}
        confirmLabel={modalConfig.confirmLabel}
        onConfirm={modalConfig.onConfirm}
        onCancel={closeModal}
      />

      {/* VIEW: LOGIN PORTAL */}
      {!user ? (
        <LoginPage onLogin={handleLogin} loading={loadingLogin} error={loginError} />
      ) : (
        <div className="relative z-10 pb-24 sm:pb-16">
          <Navbar
            user={user}
            isAdmin={kas.isAdmin || false}
            refreshing={kas.refreshing || false}
            pendingCount={kas.pendingCount || 0}
            onPendingClick={handleJumpToPending}
            onRefresh={kas.refreshAllData || (() => {})}
            onLogout={handleLogout}
          />

          <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 mt-4 sm:mt-6 space-y-4 sm:space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono text-orange-400 uppercase tracking-widest block mb-0.5">
                  SOUTHERN BASE // {greeting.toUpperCase()}, {user.name}
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {kas.isAdmin ? "Status Perbendaharaan Utama" : `Dashboard Kas • ${user.name}`}
                </h2>
              </div>

              {kas.isAdmin && (kas.pendingCount || 0) > 0 && (
                <button
                  type="button"
                  onClick={handleJumpToPending}
                  className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold transition cursor-pointer"
                >
                  {kas.pendingCount} pembayaran menunggu verifikasi →
                </button>
              )}
            </div>

            <StatsCards
              isAdmin={kas.isAdmin || false}
              userName={user.name}
              saldoBersih={kas.saldoBersih || 0}
              totalIn={kas.totalIn || 0}
              totalOut={kas.totalOut || 0}
              totalVerifiedUser={kas.totalVerifiedUser || 0}
              transaksiCount={kas.transaksi?.length || 0}
              pengeluaranCount={kas.kasKeluar?.length || 0}
              pendingCount={kas.pendingCount || 0}
              activeFilter={statsActiveCard}
              onSelectFilter={handleStatsCardSelect}
            />

            {kas.isAdmin && (
              <HealthMeter
                kasHealthRatio={kas.kasHealthRatio ?? 100}
                totalIn={kas.totalIn || 0}
                totalOut={kas.totalOut || 0}
                saldoBersih={kas.saldoBersih || 0}
              />
            )}

            <ProfileSettings
              key={user.name}
              user={user}
              isAdmin={kas.isAdmin || false}
              rateSettings={rateSettings}
              onUpdateRateSettings={handleUpdateRateSettings}
              onUpdateProfile={handleUpdateProfile}
              onPinChanged={(cfg) => setPinConfig(cfg)}
              onShowToast={showToast}
            />

            {/* Role-Specific Dashboard */}
            {kas.isAdmin ? (
              <ErrorBoundary>
                <Suspense
                  fallback={
                    <div className="p-8 text-center text-zinc-400 text-xs font-mono animate-pulse">
                      Memuat panel admin...
                    </div>
                  }
                >
                  <AdminDashboard
                    activeTab={adminTab}
                    setActiveTab={setAdminTab}
                    filterStartDate={kas.filterStartDate}
                    setFilterStartDate={kas.setFilterStartDate}
                    filterEndDate={kas.filterEndDate}
                    setFilterEndDate={kas.setFilterEndDate}
                    filterMemberName={kas.filterMemberName}
                    setFilterMemberName={kas.setFilterMemberName}
                    searchQuery={kas.searchQuery}
                    setSearchQuery={kas.setSearchQuery}
                    statusFilter={kas.statusFilter}
                    setStatusFilter={kas.setStatusFilter}
                    typeFilter={kas.typeFilter}
                    setTypeFilter={kas.setTypeFilter}
                    onResetFilters={kas.resetFilters || (() => {})}
                    onSetBulanIni={handleSetBulanIni}
                    onExportCSV={handleExportCSV}
                    onPrintPDF={handlePrintPDF}
                    onCopySummary={handleCopySummary}
                    hasActiveFilter={kas.hasActiveFilter || false}
                    filteredTransaksi={kas.filteredTransaksiAdmin || []}
                    filteredKasKeluar={kas.filteredKasKeluarAdmin || []}
                    allTransaksi={kas.transaksi || []}
                    allKasKeluar={kas.kasKeluar || []}
                    user={user}
                    weeklyRate={rateSettings.weeklyRate}
                    elapsedWeeks={elapsedWeeks}
                    members={kas.anggotaList || []}
                    memberStats={kas.memberStats || []}
                    monthlyMatrix={kas.monthlyMatrix || []}
                    matrixYear={kas.matrixYear}
                    setMatrixYear={kas.setMatrixYear}
                    monthlyStats={kas.monthlyStats || []}
                    filteredTotalIn={kas.filteredTotalIn || 0}
                    filteredTotalOut={kas.filteredTotalOut || 0}
                    filteredSaldoBersih={kas.filteredSaldoBersih || 0}
                    loadingData={kas.loadingData || false}
                    onApprove={handleVerifikasi}
                    onReject={handleTolak}
                    onBatchApprove={handleBatchApprove}
                    onEditTransaction={setEditingTx}
                    onDeleteTransaction={handleDeleteTransaction}
                    onViewProof={setSelectedProof}
                    onViewReceipt={setSelectedReceiptTx}
                    onAddExpense={handleTambahKasKeluar}
                    onDeleteExpense={handleHapusKasKeluar}
                    onAddMember={handleTambahAnggota}
                    onEditMember={handleSaveEditAnggota}
                    onDeleteMember={handleHapusAnggota}
                    onSaveMemberPhone={handleSaveMemberPhone}
                    onShowToast={showToast}
                  />
                </Suspense>
              </ErrorBoundary>
            ) : (
              <ErrorBoundary>
                <Suspense
                  fallback={
                    <div className="p-8 text-center text-zinc-400 text-xs font-mono animate-pulse">
                      Memuat dashboard anggota...
                    </div>
                  }
                >
                  <MemberDashboard
                    user={user}
                    transaksi={kas.myTransaksiFiltered || []}
                    allTransaksi={kas.transaksi || []}
                    allKasKeluar={kas.kasKeluar || []}
                    filteredKasKeluar={kas.filteredKasKeluarAdmin || []}
                    filteredTotalIn={kas.filteredTotalIn || 0}
                    filteredTotalOut={kas.filteredTotalOut || 0}
                    filteredSaldoBersih={kas.filteredSaldoBersih || 0}
                    weeklyRate={rateSettings.weeklyRate}
                    elapsedWeeks={elapsedWeeks}
                    loadingData={kas.loadingData || false}
                    myRejectedList={kas.myRejectedList || []}
                    externalPrefill={receiptPrefill}
                    onClearExternalPrefill={() => setReceiptPrefill(null)}
                    filterStartDate={kas.filterStartDate}
                    setFilterStartDate={kas.setFilterStartDate}
                    filterEndDate={kas.filterEndDate}
                    setFilterEndDate={kas.setFilterEndDate}
                    searchQuery={kas.searchQuery}
                    setSearchQuery={kas.setSearchQuery}
                    statusFilter={kas.statusFilter}
                    setStatusFilter={kas.setStatusFilter}
                    typeFilter={kas.typeFilter}
                    setTypeFilter={kas.setTypeFilter}
                    onResetFilters={kas.resetFilters || (() => {})}
                    onSetBulanIni={handleSetBulanIni}
                    onRefresh={kas.refreshAllData || (() => {})}
                    onViewProof={setSelectedProof}
                    onViewReceipt={setSelectedReceiptTx}
                    onExportCSV={handleExportCSV}
                    onPrintPDF={handlePrintPDF}
                    onCopySummary={handleCopySummary}
                    onShowToast={showToast}
                    hasActiveFilter={kas.hasActiveFilter || false}
                  />
                </Suspense>
              </ErrorBoundary>
            )}
          </main>

          <DeveloperFooter />
        </div>
      )}
    </div>
  );
}
