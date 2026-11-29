import React, { useState } from "react";
import FilterBar from "./FilterBar";
import TransactionTable from "./TransactionTable";
import ExpenseSection from "./ExpenseSection";
import MemberManagement from "./MemberManagement";
import { ArrowUpRight, ArrowDownRight, Users, ListFilter } from "lucide-react";
import { formatRupiah, getLabelPeriode } from "../utils/formatters";

export default function AdminDashboard({
  // Filter props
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
  onResetFilters,
  onSetBulanIni,
  onExportCSV,
  onPrintPDF,
  hasActiveFilter,

  // Data
  filteredTransaksi = [],
  filteredKasKeluar = [],
  members = [],
  filteredTotalIn,
  filteredTotalOut,
  filteredSaldoBersih,

  // Handlers
  onApprove,
  onReject,
  onViewProof,
  onAddExpense,
  onAddMember,
  onEditMember,
  onDeleteMember,
  loadingAction = false,
}) {
  const [activeTab, setActiveTab] = useState("transaksi"); // "transaksi" | "pengeluaran" | "anggota" | "semua"

  const periodeLabel = getLabelPeriode(filterStartDate, filterEndDate);
  const summaryText = hasActiveFilter
    ? `Periode: ${periodeLabel} • Masuk: +Rp ${formatRupiah(
        filteredTotalIn
      )} • Keluar: -Rp ${formatRupiah(
        filteredTotalOut
      )} • Selisih: Rp ${formatRupiah(filteredSaldoBersih)}`
    : "";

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
        onReset={onResetFilters}
        onSetBulanIni={onSetBulanIni}
        onExportCSV={onExportCSV}
        onPrintPDF={onPrintPDF}
        hasActiveFilter={hasActiveFilter}
        summaryText={summaryText}
      />

      {/* Navigation Tabs (Easier navigation for mobile & laptop) */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("transaksi")}
          className={`flex-1 min-w-[120px] py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "transaksi"
              ? "bg-orange-600 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
          <span>Kas Masuk ({filteredTransaksi.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pengeluaran")}
          className={`flex-1 min-w-[120px] py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "pengeluaran"
              ? "bg-rose-600 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
          <span>Pengeluaran ({filteredKasKeluar.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("anggota")}
          className={`flex-1 min-w-[120px] py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "anggota"
              ? "bg-cyan-600 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <Users className="w-3.5 h-3.5 text-cyan-400" />
          <span>Anggota ({members.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("semua")}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "semua"
              ? "bg-zinc-800 text-white shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <ListFilter className="w-3.5 h-3.5 text-zinc-300" />
          <span>Tampilkan Semua</span>
        </button>
      </div>

      {/* Tab 1: Kas Masuk / Transaksi */}
      {(activeTab === "transaksi" || activeTab === "semua") && (
        <div className="p-4 sm:p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                <ArrowUpRight className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
                  Daftar Pembayaran Kas Masuk
                </h3>
                <span className="text-[11px] text-zinc-400">
                  Total pemasukan disetujui: +Rp {formatRupiah(filteredTotalIn)}
                </span>
              </div>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              {filteredTransaksi.length} transaksi ditampilkan
            </span>
          </div>

          <TransactionTable
            transaksi={filteredTransaksi}
            isAdmin={true}
            onApprove={onApprove}
            onReject={onReject}
            onViewProof={onViewProof}
            itemsPerPage={15}
          />
        </div>
      )}

      {/* Tab 2: Pengeluaran Kas */}
      {(activeTab === "pengeluaran" || activeTab === "semua") && (
        <ExpenseSection
          expenses={filteredKasKeluar}
          onAddExpense={onAddExpense}
          loading={loadingAction}
          itemsPerPage={10}
        />
      )}

      {/* Tab 3: Kelola Anggota */}
      {(activeTab === "anggota" || activeTab === "semua") && (
        <MemberManagement
          members={members}
          onAddMember={onAddMember}
          onEditMember={onEditMember}
          onDeleteMember={onDeleteMember}
          loading={loadingAction}
        />
      )}
    </div>
  );
}
