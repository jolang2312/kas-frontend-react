import React, { useState, useRef, useEffect } from "react";
import InputForm from "./InputForm";
import TransactionTable from "./TransactionTable";
import ExpenseSection from "./ExpenseSection";
import FilterBar from "./FilterBar";
import MonthlyCashflowSummary from "./MonthlyCashflowSummary";
import KasAuditCard from "./KasAuditCard";
import { Wallet, History, AlertTriangle, ArrowUpRight } from "lucide-react";
import { getLabelPeriode, formatRupiah } from "../utils/formatters";

export default function MemberDashboard({
  user,
  transaksi = [],
  allTransaksi = [],
  allKasKeluar = [],
  filteredKasKeluar = [],
  filteredTotalIn = 0,
  filteredTotalOut = 0,
  filteredSaldoBersih = 0,
  weeklyRate = 20000,
  elapsedWeeks = 4,
  loadingData = false,
  myRejectedList = [],
  externalPrefill = null,
  onClearExternalPrefill,
  filterStartDate,
  setFilterStartDate,
  filterEndDate,
  setFilterEndDate,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  typeFilter = "all",
  setTypeFilter,
  onResetFilters,
  onSetBulanIni,
  onRefresh,
  onViewProof,
  onViewReceipt,
  onExportCSV,
  onPrintPDF,
  onCopySummary,
  onShowToast,
  hasActiveFilter,
}) {
  const [localPrefill, setLocalPrefill] = useState(null);
  const formRef = useRef(null);
  const periodeLabel = getLabelPeriode(filterStartDate, filterEndDate);

  const activePrefill = externalPrefill || localPrefill;

  useEffect(() => {
    if (externalPrefill) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [externalPrefill]);

  const handleResubmit = (item) => {
    const rawName = item.payer_name || "";
    const parts = rawName.split(" - ");
    const ket = parts.length > 1 ? parts.slice(1).join(" - ") : "";
    setLocalPrefill({
      key: `${item.id}-${Date.now()}`,
      amount: item.amount || item.jumlah || 20000,
      keterangan: ket,
      payment_method: item.payment_method || "DANA",
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleClearPrefill = () => {
    setLocalPrefill(null);
    if (onClearExternalPrefill) onClearExternalPrefill();
  };

  return (
    <div className="space-y-5">
      {/* Alert Banner if Member has Rejected Transactions */}
      {myRejectedList.length > 0 && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-950/40 border border-rose-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <div className="font-bold text-rose-200">
                Ada {myRejectedList.length} pembayaran yang ditolak
              </div>
              <div className="text-rose-300/90 mt-0.5 tabular-nums">
                Terakhir: Rp {formatRupiah(myRejectedList[0]?.amount)} —{" "}
                {myRejectedList[0]?.rejection_reason || "Periksa kembali bukti transfer Anda."}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleResubmit(myRejectedList[0])}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white text-xs font-bold shrink-0 self-start sm:self-auto transition duration-150 cursor-pointer"
          >
            Ajukan Ulang
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Column (5 cols on lg): Form Setor Pembayaran */}
        <div
          ref={formRef}
          className="lg:col-span-5 p-4 sm:p-6 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm"
        >
          <div className="flex items-center gap-2 pb-3 mb-4 border-b border-zinc-800">
            <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-400">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-wide">
                Formulir Pembayaran Kas
              </h3>
              <p className="text-[11px] text-zinc-400">
                Unggah bukti transfer ke Storage aman untuk verifikasi admin
              </p>
            </div>
          </div>
          <InputForm
            key={activePrefill ? activePrefill.key : "default"}
            weeklyRate={weeklyRate}
            onSuccess={onRefresh}
            onShowToast={onShowToast}
            prefillData={activePrefill}
            onClearPrefill={handleClearPrefill}
          />
        </div>

        {/* Right Column (7 cols on lg): Filter, Ringkasan Arus Kas & Riwayat */}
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
            typeFilter={typeFilter}
            setTypeFilter={setTypeFilter}
            onReset={onResetFilters}
            onSetBulanIni={onSetBulanIni}
            onExportCSV={onExportCSV}
            onPrintPDF={onPrintPDF}
            onCopySummary={onCopySummary}
            hasActiveFilter={hasActiveFilter}
            summaryText={`Filter: ${periodeLabel} • ${transaksi.length} setoran • ${filteredKasKeluar.length} pengeluaran`}
          />

          {/* Ringkasan Arus Kas Bulanan / Periode */}
          <MonthlyCashflowSummary
            periodeLabel={periodeLabel}
            totalIn={filteredTotalIn}
            totalOut={filteredTotalOut}
            saldoBersih={filteredSaldoBersih}
            incomeCount={transaksi.length}
            expenseCount={filteredKasKeluar.length}
            loading={loadingData}
          />

          {/* Audit Kas & Unduh PDF SHA-256 / Cek Kode Kwitansi */}
          <KasAuditCard
            isAdmin={false}
            user={user}
            transaksi={allTransaksi}
            filteredTransaksi={transaksi}
            filteredKasKeluar={filteredKasKeluar}
            kasKeluar={allKasKeluar}
            weeklyRate={weeklyRate}
            elapsedWeeks={elapsedWeeks}
            periodeLabel={periodeLabel}
            filteredTotalIn={filteredTotalIn}
            filteredTotalOut={filteredTotalOut}
            filteredSaldoBersih={filteredSaldoBersih}
            onShowToast={onShowToast}
          />

          {/* Transactions List Card (Pemasukan Saya) */}
          {typeFilter !== "expense" && (
            <div className="p-4 sm:p-6 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm animate-fade-up">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-wide flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Riwayat Setoran Kas Saya</span>
                    </h3>
                    <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
                      Menampilkan {transaksi.length} data transaksi masuk
                    </span>
                  </div>
                </div>
              </div>

              <TransactionTable
                transaksi={transaksi}
                isAdmin={false}
                loading={loadingData}
                hasActiveFilter={hasActiveFilter}
                onResetFilters={onResetFilters}
                onViewProof={onViewProof}
                onViewReceipt={onViewReceipt}
                onResubmit={handleResubmit}
                itemsPerPage={10}
              />
            </div>
          )}

          {/* Read-only Org Expenses when viewing Semua or Pengeluaran */}
          {typeFilter !== "income" && (
            <ExpenseSection
              expenses={filteredKasKeluar}
              onShowToast={onShowToast}
              dataLoading={loadingData}
              hasActiveFilter={hasActiveFilter}
              onResetFilters={onResetFilters}
              itemsPerPage={8}
            />
          )}
        </div>
      </div>
    </div>
  );
}
