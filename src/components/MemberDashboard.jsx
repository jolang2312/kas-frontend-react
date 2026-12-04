import React, { useState, useRef, useEffect } from "react";
import InputForm from "./InputForm";
import TransactionTable from "./TransactionTable";
import FilterBar from "./FilterBar";
import { Wallet, History, AlertTriangle } from "lucide-react";
import { getLabelPeriode, formatRupiah } from "../utils/formatters";

export default function MemberDashboard({
  transaksi = [],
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
  onResetFilters,
  onSetBulanIni,
  onRefresh,
  onViewProof,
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
              <div className="text-rose-300/90 mt-0.5">
                Terakhir: Rp {formatRupiah(myRejectedList[0]?.amount)} —{" "}
                {myRejectedList[0]?.rejection_reason || "Periksa kembali bukti transfer Anda."}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleResubmit(myRejectedList[0])}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shrink-0 self-start sm:self-auto cursor-pointer"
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
            onSuccess={onRefresh}
            onShowToast={onShowToast}
            prefillData={activePrefill}
            onClearPrefill={handleClearPrefill}
          />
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
            onSetBulanIni={onSetBulanIni}
            onExportCSV={onExportCSV}
            onPrintPDF={onPrintPDF}
            onCopySummary={onCopySummary}
            hasActiveFilter={hasActiveFilter}
            summaryText={`Filter: ${periodeLabel} • ${transaksi.length} transaksi`}
          />

          {/* Transactions List Card */}
          <div className="p-4 sm:p-6 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-sm">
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
              onResubmit={handleResubmit}
              itemsPerPage={10}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
