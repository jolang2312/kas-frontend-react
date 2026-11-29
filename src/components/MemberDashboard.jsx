import React from "react";
import InputForm from "./InputForm";
import TransactionTable from "./TransactionTable";
import FilterBar from "./FilterBar";
import { Wallet, History } from "lucide-react";
import { getLabelPeriode } from "../utils/formatters";

export default function MemberDashboard({
  transaksi = [],
  filterStartDate,
  setFilterStartDate,
  filterEndDate,
  setFilterEndDate,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  onResetFilters,
  onRefresh,
  onViewProof,
  onExportCSV,
  onPrintPDF,
  onShowToast,
  hasActiveFilter,
}) {
  const periodeLabel = getLabelPeriode(filterStartDate, filterEndDate);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Column (5 cols on lg): Form Setor Pembayaran */}
        <div className="lg:col-span-5 p-4 sm:p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 shadow-sm">
          <div className="flex items-center gap-2 pb-3 mb-4 border-b border-zinc-800">
            <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-400">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-wide">
                Formulir Pembayaran Kas
              </h3>
              <p className="text-[11px] text-zinc-400">
                Kirim bukti transfer untuk verifikasi admin
              </p>
            </div>
          </div>
          <InputForm onSuccess={onRefresh} onShowToast={onShowToast} />
        </div>

        {/* Right Column (7 cols on lg): Riwayat Pembayaran Anggota */}
        <div className="lg:col-span-7 space-y-4">
          {/* Filter Bar for Member */}
          <FilterBar
            isAdmin={false}
            filterStartDate={filterStartDate}
            setFilterStartDate={setFilterStartDate}
            filterEndDate={filterEndDate}
            setFilterEndDate={setFilterEndDate}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            onReset={onResetFilters}
            onExportCSV={onExportCSV}
            onPrintPDF={onPrintPDF}
            hasActiveFilter={hasActiveFilter}
            summaryText={`Filter: ${periodeLabel} • ${transaksi.length} transaksi`}
          />

          {/* Transactions List Card */}
          <div className="p-4 sm:p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 shadow-sm">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white tracking-wide">
                    Riwayat Pembayaran Kas Saya
                  </h3>
                  <span className="text-[11px] text-zinc-400">
                    Menampilkan {transaksi.length} data transaksi
                  </span>
                </div>
              </div>
            </div>

            <TransactionTable
              transaksi={transaksi}
              isAdmin={false}
              onViewProof={onViewProof}
              itemsPerPage={10}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
