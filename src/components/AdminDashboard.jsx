import React from "react";
import FilterBar from "./FilterBar";
import MonthlyCashflowSummary from "./MonthlyCashflowSummary";
import KasAuditCard from "./KasAuditCard";
import TransactionTable from "./TransactionTable";
import ExpenseSection from "./ExpenseSection";
import MemberManagement from "./MemberManagement";
import CashflowChart from "./CashflowChart";
import MonthlyMatrix from "./MonthlyMatrix";
import { ArrowUpRight, ArrowDownRight, Users, BarChart3, CalendarDays, ListFilter } from "lucide-react";
import { formatRupiah, getLabelPeriode } from "../utils/formatters";

export default function AdminDashboard({
  activeTab = "transaksi",
  setActiveTab,

  filterStartDate,
  setFilterStartDate,
  filterEndDate,
  setFilterEndDate,
  filterMemberName,
  setFilterMemberName,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  typeFilter = "all",
  setTypeFilter,
  onResetFilters,
  onSetBulanIni,
  onExportCSV,
  onPrintPDF,
  onCopySummary,
  hasActiveFilter,

  filteredTransaksi = [],
  filteredKasKeluar = [],
  allTransaksi = [],
  allKasKeluar = [],
  user,
  weeklyRate = 20000,
  elapsedWeeks = 4,
  members = [],
  memberStats = [],
  monthlyMatrix = [],
  matrixYear,
  setMatrixYear,
  monthlyStats = [],
  filteredTotalIn = 0,
  filteredTotalOut = 0,
  filteredSaldoBersih = 0,
  loadingData = false,

  onApprove,
  onReject,
  onBatchApprove,
  onEditTransaction,
  onDeleteTransaction,
  onViewProof,
  onViewReceipt,
  onAddExpense,
  onDeleteExpense,
  onAddMember,
  onEditMember,
  onDeleteMember,
  onSaveMemberPhone,
  onShowToast,
  loadingAction = false,
}) {
  const periodeLabel = getLabelPeriode(filterStartDate, filterEndDate);
  const summaryText = hasActiveFilter
    ? `Periode: ${periodeLabel} • Masuk: +Rp ${formatRupiah(
        filteredTotalIn
      )} • Keluar: -Rp ${formatRupiah(
        filteredTotalOut
      )} • Selisih: Rp ${formatRupiah(filteredSaldoBersih)}`
    : "";

  const handleTypeFilterChange = (nextType) => {
    setTypeFilter?.(nextType);
    if (nextType === "income" && activeTab === "pengeluaran") {
      setActiveTab?.("transaksi");
    } else if (nextType === "expense" && activeTab === "transaksi") {
      setActiveTab?.("pengeluaran");
    } else if (nextType === "all" && (activeTab === "transaksi" || activeTab === "pengeluaran")) {
      setActiveTab?.("semua");
    }
  };

  const showIncomeSection =
    typeFilter !== "expense" && (activeTab === "transaksi" || activeTab === "semua");
  const showExpenseSection =
    typeFilter !== "income" && (activeTab === "pengeluaran" || activeTab === "semua");

  return (
    <div className="space-y-5">
      {/* Universal Filter Controller */}
      <FilterBar
        isAdmin={true}
        filterStartDate={filterStartDate}
        setFilterStartDate={setFilterStartDate}
        filterEndDate={filterEndDate}
        setFilterEndDate={setFilterEndDate}
        filterMemberName={filterMemberName}
        setFilterMemberName={setFilterMemberName}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        typeFilter={typeFilter}
        setTypeFilter={handleTypeFilterChange}
        onReset={onResetFilters}
        onSetBulanIni={onSetBulanIni}
        onExportCSV={onExportCSV}
        onPrintPDF={onPrintPDF}
        onCopySummary={onCopySummary}
        hasActiveFilter={hasActiveFilter}
        summaryText={summaryText}
      />

      {/* Ringkasan Arus Kas Bulanan / Periode */}
      <MonthlyCashflowSummary
        periodeLabel={periodeLabel}
        totalIn={filteredTotalIn}
        totalOut={filteredTotalOut}
        saldoBersih={filteredSaldoBersih}
        incomeCount={filteredTransaksi.length}
        expenseCount={filteredKasKeluar.length}
        loading={loadingData}
      />

      {/* Audit Kas Rust WASM, Unduh Laporan PDF SHA-256, Cek Kwitansi & Backup JSON */}
      <KasAuditCard
        isAdmin={true}
        user={user}
        transaksi={allTransaksi}
        filteredTransaksi={filteredTransaksi}
        filteredKasKeluar={filteredKasKeluar}
        kasKeluar={allKasKeluar}
        members={members}
        weeklyRate={weeklyRate}
        elapsedWeeks={elapsedWeeks}
        periodeLabel={periodeLabel}
        filteredTotalIn={filteredTotalIn}
        filteredTotalOut={filteredTotalOut}
        filteredSaldoBersih={filteredSaldoBersih}
        onShowToast={onShowToast}
      />

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900/95 border border-zinc-800 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => {
            setActiveTab("transaksi");
            if (typeFilter === "expense") setTypeFilter?.("all");
          }}
          className={`flex-1 min-w-[115px] py-2 px-3 rounded-lg text-xs font-bold transition duration-150 active:scale-[0.98] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "transaksi"
              ? "bg-orange-600 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
          <span className="tabular-nums">Kas Masuk ({filteredTransaksi.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("matriks")}
          className={`flex-1 min-w-[125px] py-2 px-3 rounded-lg text-xs font-bold transition duration-150 active:scale-[0.98] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "matriks"
              ? "bg-amber-600 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5 text-amber-300" />
          <span>Matriks Iuran</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("pengeluaran");
            if (typeFilter === "income") setTypeFilter?.("all");
          }}
          className={`flex-1 min-w-[110px] py-2 px-3 rounded-lg text-xs font-bold transition duration-150 active:scale-[0.98] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "pengeluaran"
              ? "bg-rose-600 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
          <span className="tabular-nums">Keluar ({filteredKasKeluar.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("anggota")}
          className={`flex-1 min-w-[110px] py-2 px-3 rounded-lg text-xs font-bold transition duration-150 active:scale-[0.98] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "anggota"
              ? "bg-cyan-600 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <Users className="w-3.5 h-3.5 text-cyan-400" />
          <span className="tabular-nums">Anggota ({members.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("analitik")}
          className={`flex-1 min-w-[100px] py-2 px-3 rounded-lg text-xs font-bold transition duration-150 active:scale-[0.98] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "analitik"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 text-indigo-300" />
          <span>Analitik</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("semua");
            setTypeFilter?.("all");
          }}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition duration-150 active:scale-[0.98] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "semua"
              ? "bg-zinc-800 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <ListFilter className="w-3.5 h-3.5 text-zinc-300" />
          <span>Semua</span>
        </button>
      </div>

      {/* Tab 1: Kas Masuk / Transaksi */}
      {showIncomeSection && (
        <div className="p-4 sm:p-6 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm space-y-4 animate-fade-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                <ArrowUpRight className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
                  Daftar Pembayaran Kas Masuk
                </h3>
                <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
                  Total pemasukan disetujui: +Rp {formatRupiah(filteredTotalIn)}
                </span>
              </div>
            </div>
            <span className="text-xs font-mono tabular-nums text-zinc-400">
              {filteredTransaksi.length} transaksi ditampilkan
            </span>
          </div>

          <TransactionTable
            transaksi={filteredTransaksi}
            isAdmin={true}
            loading={loadingData}
            hasActiveFilter={hasActiveFilter}
            onResetFilters={onResetFilters}
            onApprove={onApprove}
            onReject={onReject}
            onBatchApprove={onBatchApprove}
            onEditTransaction={onEditTransaction}
            onDeleteTransaction={onDeleteTransaction}
            onViewProof={onViewProof}
            onViewReceipt={onViewReceipt}
            itemsPerPage={15}
          />
        </div>
      )}

      {/* Tab 2: Matriks Iuran 12 Bulan + Tagih WA */}
      {(activeTab === "matriks" || activeTab === "semua") && (
        <MonthlyMatrix
          monthlyMatrix={monthlyMatrix}
          matrixYear={matrixYear}
          setMatrixYear={setMatrixYear}
          onSaveMemberPhone={onSaveMemberPhone}
          onShowToast={onShowToast}
        />
      )}

      {/* Tab 3: Pengeluaran Kas */}
      {showExpenseSection && (
        <ExpenseSection
          expenses={filteredKasKeluar}
          onAddExpense={onAddExpense}
          onDeleteExpense={onDeleteExpense}
          onShowToast={onShowToast}
          loading={loadingAction}
          dataLoading={loadingData}
          hasActiveFilter={hasActiveFilter}
          onResetFilters={onResetFilters}
          itemsPerPage={10}
        />
      )}

      {/* Tab 4: Kelola Anggota */}
      {(activeTab === "anggota" || activeTab === "semua") && (
        <MemberManagement
          members={members}
          memberStats={memberStats}
          transaksi={allTransaksi}
          weeklyRate={weeklyRate}
          elapsedWeeks={elapsedWeeks}
          onAddMember={onAddMember}
          onEditMember={onEditMember}
          onDeleteMember={onDeleteMember}
          onShowToast={onShowToast}
          loading={loadingAction}
        />
      )}

      {/* Tab 5: Analitik Tren 6 Bulan */}
      {(activeTab === "analitik" || activeTab === "semua") && (
        <CashflowChart monthlyStats={monthlyStats} />
      )}
    </div>
  );
}
