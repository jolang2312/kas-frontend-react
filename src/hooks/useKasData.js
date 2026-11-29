import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "../supabaseClient";
import { isWithinDateRange, isStatusApproved } from "../utils/formatters";

/**
 * Custom hook for all kas data fetching, filtering, and computations
 * Centralizes state that was previously scattered across App.jsx
 */
export function useKasData(user) {
  const [transaksi, setTransaksi] = useState([]);
  const [kasKeluar, setKasKeluar] = useState([]);
  const [anggotaList, setAnggotaList] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  // Filter state
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [filterMemberName, setFilterMemberName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const isAdmin = user?.role === "admin";

  // --- Data Fetching ---
  const fetchTransaksi = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .order("id", { ascending: false });
      if (error) throw error;
      setTransaksi(data || []);
    } catch (err) {
      console.error("Gagal memuat transaksi:", err.message);
    }
  }, []);

  const fetchKasKeluar = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .order("id", { ascending: false });
      if (!error && data) setKasKeluar(data);
    } catch (err) {
      console.error("Gagal memuat pengeluaran:", err.message);
    }
  }, []);

  const fetchAnggota = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("users")
        .select("*")
        .order("id", { ascending: true });
      if (error) throw error;
      setAnggotaList(data || []);
    } catch (err) {
      console.error("Gagal memuat daftar anggota:", err.message);
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      fetchTransaksi(),
      fetchKasKeluar(),
      isAdmin ? fetchAnggota() : Promise.resolve(),
    ]);
    setTimeout(() => setRefreshing(false), 400);
  }, [fetchTransaksi, fetchKasKeluar, fetchAnggota, isAdmin]);

  // Load data when user changes
  useEffect(() => {
    if (user) {
      fetchTransaksi();
      fetchKasKeluar();
      if (isAdmin) fetchAnggota();
    }
  }, [user, isAdmin, fetchTransaksi, fetchKasKeluar, fetchAnggota]);

  // --- Filter Helpers ---
  const matchesStatus = useCallback(
    (itemStatus) => {
      if (statusFilter === "all") return true;
      const st = (itemStatus || "").toLowerCase();
      if (statusFilter === "settlement") return st === "settlement" || st === "lunas";
      return st === statusFilter;
    },
    [statusFilter]
  );

  const matchesSearch = useCallback(
    (item) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        (item.payer_name || item.keterangan || item.title || "").toLowerCase().includes(q) ||
        String(item.amount || item.jumlah || "").includes(searchQuery.trim())
      );
    },
    [searchQuery]
  );

  const resetFilters = useCallback(() => {
    setFilterStartDate("");
    setFilterEndDate("");
    setFilterMemberName("");
    setSearchQuery("");
    setStatusFilter("all");
  }, []);

  // --- Member-specific filtered data ---
  const myTransaksiAll = useMemo(() => {
    return transaksi.filter((item) => {
      if (!user?.name) return false;
      const currentUserName = user.name.toLowerCase().trim();
      const rawPayer = (item.payer_name || item.keterangan || "").toLowerCase();
      const cleanPayer = rawPayer.split("-")[0].trim();
      if (!cleanPayer) return false;
      return cleanPayer.includes(currentUserName) || currentUserName.includes(cleanPayer);
    });
  }, [transaksi, user]);

  const myTransaksiFiltered = useMemo(() => {
    return myTransaksiAll.filter(
      (item) =>
        isWithinDateRange(item.transaction_date, filterStartDate, filterEndDate) &&
        matchesSearch(item) &&
        matchesStatus(item.status)
    );
  }, [myTransaksiAll, filterStartDate, filterEndDate, matchesSearch, matchesStatus]);

  // --- Global totals ---
  const totalIn = useMemo(() => {
    return transaksi
      .filter((t) => isStatusApproved(t.status))
      .reduce((acc, c) => acc + (parseInt(c.amount || c.jumlah || 0) || 0), 0);
  }, [transaksi]);

  const totalOut = useMemo(() => {
    return kasKeluar.reduce((acc, c) => acc + (parseInt(c.amount || 0) || 0), 0);
  }, [kasKeluar]);

  const saldoBersih = totalIn - totalOut;

  // --- User totals ---
  const totalVerifiedUser = useMemo(() => {
    return myTransaksiAll
      .filter((t) => isStatusApproved(t.status))
      .reduce((acc, c) => acc + (parseInt(c.amount || c.jumlah || 0) || 0), 0);
  }, [myTransaksiAll]);

  const myFilteredVerifiedUser = useMemo(() => {
    return myTransaksiFiltered
      .filter((t) => isStatusApproved(t.status))
      .reduce((acc, c) => acc + (parseInt(c.amount || c.jumlah || 0) || 0), 0);
  }, [myTransaksiFiltered]);

  // --- Admin filtered data ---
  const filteredTransaksiAdmin = useMemo(() => {
    return transaksi.filter(
      (item) =>
        isWithinDateRange(item.transaction_date, filterStartDate, filterEndDate) &&
        (filterMemberName
          ? (item.payer_name || item.keterangan || "").toLowerCase().includes(filterMemberName.toLowerCase().trim())
          : true) &&
        matchesSearch(item) &&
        matchesStatus(item.status)
    );
  }, [transaksi, filterStartDate, filterEndDate, filterMemberName, matchesSearch, matchesStatus]);

  const filteredKasKeluarAdmin = useMemo(() => {
    return kasKeluar.filter(
      (item) =>
        isWithinDateRange(item.expense_date, filterStartDate, filterEndDate) &&
        matchesSearch(item)
    );
  }, [kasKeluar, filterStartDate, filterEndDate, matchesSearch]);

  const filteredTotalIn = useMemo(() => {
    return filteredTransaksiAdmin
      .filter((t) => isStatusApproved(t.status))
      .reduce((acc, c) => acc + (parseInt(c.amount || c.jumlah || 0) || 0), 0);
  }, [filteredTransaksiAdmin]);

  const filteredTotalOut = useMemo(() => {
    return filteredKasKeluarAdmin.reduce((acc, c) => acc + (parseInt(c.amount || 0) || 0), 0);
  }, [filteredKasKeluarAdmin]);

  const filteredSaldoBersih = filteredTotalIn - filteredTotalOut;

  const hasActiveFilter = Boolean(
    filterStartDate || filterEndDate || filterMemberName || searchQuery || statusFilter !== "all"
  );

  const pendingCount = useMemo(() => {
    return transaksi.filter((t) => !t.status || t.status.toLowerCase() === "pending").length;
  }, [transaksi]);

  const kasHealthRatio = useMemo(() => {
    if (totalIn <= 0) return 100;
    return Math.max(0, Math.min(100, Math.round(((totalIn - totalOut) / totalIn) * 100)));
  }, [totalIn, totalOut]);

  return {
    // Data
    transaksi, kasKeluar, anggotaList,
    // Fetchers
    fetchTransaksi, fetchKasKeluar, fetchAnggota, refreshAllData,
    refreshing,
    // Filter state & setters
    filterStartDate, setFilterStartDate,
    filterEndDate, setFilterEndDate,
    filterMemberName, setFilterMemberName,
    searchQuery, setSearchQuery,
    statusFilter, setStatusFilter,
    resetFilters,
    // Computed
    isAdmin, myTransaksiAll, myTransaksiFiltered,
    totalIn, totalOut, saldoBersih,
    totalVerifiedUser, myFilteredVerifiedUser,
    filteredTransaksiAdmin, filteredKasKeluarAdmin,
    filteredTotalIn, filteredTotalOut, filteredSaldoBersih,
    hasActiveFilter, pendingCount, kasHealthRatio,
  };
}
