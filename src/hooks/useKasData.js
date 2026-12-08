import { useState, useEffect, useMemo, useCallback, useDeferredValue } from "react";
import { supabase } from "../supabaseClient";
import {
  isWithinDateRange,
  isStatusApproved,
  isStatusRejected,
  MONTHLY_KAS_TARGET,
} from "../utils/formatters";
import {
  buildTxLockKey,
  getMemberExtrasMap,
  getTxRateLockMap,
} from "../utils/kasSettings";

const MONTH_SHORT_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTH_FULL_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/**
 * Custom hook for all kas data fetching, Supabase Realtime sync,
 * filtering, analytics, and 12-month member arrears matrix.
 */
export function useKasData(user) {
  const [transaksi, setTransaksi] = useState([]);
  const [kasKeluar, setKasKeluar] = useState([]);
  const [anggotaList, setAnggotaList] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState(null);

  const [anchorDate] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [matrixYear, setMatrixYear] = useState(() => new Date().getFullYear());

  // Filter state
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [filterMemberName, setFilterMemberName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all"); // "all" | "income" | "expense"

  const deferredSearch = useDeferredValue(searchQuery);
  const deferredMemberName = useDeferredValue(filterMemberName);

  const isAdmin = (user?.role || "").toLowerCase() === "admin";

  // --- Lightweight Data Fetching (NO heavy Base64 description column on list fetch!) ---
  const fetchTransaksi = useCallback(async () => {
    try {
      let { data, error } = await supabase
        .from("transactions")
        .select(
          "id, payer_name, amount, payment_method, transaction_type, transaction_date, officer_name, status, rejection_reason, weeks_covered, applied_rate"
        )
        .order("id", { ascending: false });

      if (
        error &&
        /weeks_covered|applied_rate/i.test(String(error.message || ""))
      ) {
        const fb = await supabase
          .from("transactions")
          .select(
            "id, payer_name, amount, payment_method, transaction_type, transaction_date, officer_name, status, rejection_reason"
          )
          .order("id", { ascending: false });
        data = fb.data;
        error = fb.error;
      }

      if (error) throw error;

      const lockMap = getTxRateLockMap();
      const enriched = (data || []).map((tx) => {
        if (tx.weeks_covered != null) return tx;
        const localLock = lockMap[tx.id] || lockMap[buildTxLockKey(tx)];
        return localLock
          ? {
              ...tx,
              weeks_covered: localLock.weeks_covered,
              applied_rate: localLock.applied_rate,
            }
          : tx;
      });
      setTransaksi(enriched);
    } catch (err) {
      console.error("Gagal memuat transaksi:", err.message);
    }
  }, []);

  const fetchKasKeluar = useCallback(async () => {
    try {
      let { data, error } = await supabase
        .from("expenses")
        .select("id, title, amount, expense_date, receipt_url")
        .order("id", { ascending: false });

      if (error && /receipt_url/i.test(String(error.message || ""))) {
        const fb = await supabase
          .from("expenses")
          .select("id, title, amount, expense_date")
          .order("id", { ascending: false });
        data = fb.data;
        error = fb.error;
      }

      if (!error && data) setKasKeluar(data);
    } catch (err) {
      console.error("Gagal memuat pengeluaran:", err.message);
    }
  }, []);

  const fetchAnggota = useCallback(async () => {
    try {
      // Never select `password` column; gracefully fallback if optional columns aren't migrated yet
      let { data, error } = await supabase
        .from("users")
        .select("id, name, email, role, phone, avatar_url, division")
        .order("id", { ascending: true });

      if (
        error &&
        /avatar_url|division|phone/i.test(String(error.message || ""))
      ) {
        let fb = await supabase
          .from("users")
          .select("id, name, email, role, phone")
          .order("id", { ascending: true });
        if (fb.error && /phone/i.test(String(fb.error.message || ""))) {
          fb = await supabase
            .from("users")
            .select("id, name, email, role")
            .order("id", { ascending: true });
        }
        data = fb.data;
        error = fb.error;
      }

      if (error) throw error;
      const extrasMap = getMemberExtrasMap();
      const enriched = (data || []).map((m) => {
        const localExtra = extrasMap[String(m.id)] || extrasMap[String(m.email || "").toLowerCase()];
        if (!localExtra) return m;
        return {
          ...m,
          avatar_url: m.avatar_url || localExtra.avatar_url || "",
          division: m.division || localExtra.division || "",
        };
      });
      setAnggotaList(enriched);
    } catch (err) {
      console.error("Gagal memuat daftar anggota:", err.message);
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchTransaksi(),
        fetchKasKeluar(),
        isAdmin ? fetchAnggota() : Promise.resolve(),
      ]);
    } finally {
      setTimeout(() => setRefreshing(false), 300);
    }
  }, [fetchTransaksi, fetchKasKeluar, fetchAnggota, isAdmin]);

  // Initial load when user changes
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (user?.id) {
        Promise.all([
          fetchTransaksi(),
          fetchKasKeluar(),
          isAdmin ? fetchAnggota() : Promise.resolve(),
        ]).finally(() => {
          if (!cancelled) setLoadedUserId(user.id);
        });
      } else {
        setTransaksi([]);
        setKasKeluar([]);
        setAnggotaList([]);
        setLoadedUserId(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, isAdmin, fetchTransaksi, fetchKasKeluar, fetchAnggota]);

  const loadingData = Boolean(user?.id) && loadedUserId !== user?.id;

  // --- Supabase Realtime Subscriptions (Auto-sync without manual refresh) ---
  useEffect(() => {
    if (!user?.id) return;

    let debounceTimer = null;
    const triggerDebounced = (fn) => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        fn();
      }, 250);
    };

    const channel = supabase
      .channel(`sb-kas-realtime-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transactions" },
        () => triggerDebounced(fetchTransaksi)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "expenses" },
        () => triggerDebounced(fetchKasKeluar)
      )
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, [user?.id, fetchTransaksi, fetchKasKeluar]);

  // --- Filter Helpers ---
  const matchesStatus = useCallback(
    (itemStatus) => {
      if (statusFilter === "all") return true;
      const st = (itemStatus || "").toLowerCase();
      if (statusFilter === "settlement") return st === "settlement" || st === "lunas";
      if (statusFilter === "pending") return !st || st === "pending";
      return st === statusFilter;
    },
    [statusFilter]
  );

  const matchesSearch = useCallback(
    (item) => {
      if (!deferredSearch) return true;
      const q = deferredSearch.toLowerCase().trim();
      return (
        (item.payer_name || item.keterangan || item.title || "").toLowerCase().includes(q) ||
        String(item.amount || item.jumlah || "").includes(deferredSearch.trim())
      );
    },
    [deferredSearch]
  );

  const resetFilters = useCallback(() => {
    setFilterStartDate("");
    setFilterEndDate("");
    setFilterMemberName("");
    setSearchQuery("");
    setStatusFilter("all");
    setTypeFilter("all");
  }, []);

  // --- Member-specific filtered data ---
  const myTransaksiAll = useMemo(() => {
    if (!user?.name) return [];
    const currentUserName = user.name.toLowerCase().trim();
    return transaksi.filter((item) => {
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
      .reduce((acc, c) => acc + (parseInt(c.amount || c.jumlah || 0, 10) || 0), 0);
  }, [transaksi]);

  const totalOut = useMemo(() => {
    return kasKeluar.reduce((acc, c) => acc + (parseInt(c.amount || 0, 10) || 0), 0);
  }, [kasKeluar]);

  const saldoBersih = totalIn - totalOut;

  // --- User totals & personal statuses ---
  const totalVerifiedUser = useMemo(() => {
    return myTransaksiAll
      .filter((t) => isStatusApproved(t.status))
      .reduce((acc, c) => acc + (parseInt(c.amount || c.jumlah || 0, 10) || 0), 0);
  }, [myTransaksiAll]);

  const myFilteredVerifiedUser = useMemo(() => {
    return myTransaksiFiltered
      .filter((t) => isStatusApproved(t.status))
      .reduce((acc, c) => acc + (parseInt(c.amount || c.jumlah || 0, 10) || 0), 0);
  }, [myTransaksiFiltered]);

  const myPendingCount = useMemo(() => {
    return myTransaksiAll.filter((t) => !t.status || t.status.toLowerCase() === "pending").length;
  }, [myTransaksiAll]);

  const myRejectedList = useMemo(() => {
    return myTransaksiAll.filter((t) => isStatusRejected(t.status));
  }, [myTransaksiAll]);

  // --- Admin filtered data ---
  const filteredTransaksiAdmin = useMemo(() => {
    const memberQ = deferredMemberName.toLowerCase().trim();
    return transaksi.filter(
      (item) =>
        isWithinDateRange(item.transaction_date, filterStartDate, filterEndDate) &&
        (memberQ
          ? (item.payer_name || item.keterangan || "").toLowerCase().includes(memberQ)
          : true) &&
        matchesSearch(item) &&
        matchesStatus(item.status)
    );
  }, [transaksi, filterStartDate, filterEndDate, deferredMemberName, matchesSearch, matchesStatus]);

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
      .reduce((acc, c) => acc + (parseInt(c.amount || c.jumlah || 0, 10) || 0), 0);
  }, [filteredTransaksiAdmin]);

  const filteredTotalOut = useMemo(() => {
    return filteredKasKeluarAdmin.reduce((acc, c) => acc + (parseInt(c.amount || 0, 10) || 0), 0);
  }, [filteredKasKeluarAdmin]);

  const filteredSaldoBersih = filteredTotalIn - filteredTotalOut;

  const hasActiveFilter = Boolean(
    filterStartDate ||
      filterEndDate ||
      filterMemberName ||
      searchQuery ||
      statusFilter !== "all" ||
      typeFilter !== "all"
  );

  const pendingTransactions = useMemo(() => {
    return transaksi.filter((t) => !t.status || t.status.toLowerCase() === "pending");
  }, [transaksi]);

  const pendingCount = pendingTransactions.length;

  const kasHealthRatio = useMemo(() => {
    if (totalIn <= 0) return totalOut > 0 ? 0 : 100;
    return Math.max(0, Math.min(100, Math.round(((totalIn - totalOut) / totalIn) * 100)));
  }, [totalIn, totalOut]);

  // --- Monthly Cashflow Analytics (Last 6 Months) ---
  const monthlyStats = useMemo(() => {
    const buckets = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(anchorDate.year, anchorDate.month - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      buckets.push({
        ym,
        label: MONTH_SHORT_ID[d.getMonth()],
        year: d.getFullYear(),
        income: 0,
        expense: 0,
      });
    }

    const map = new Map(buckets.map((b) => [b.ym, b]));

    transaksi.forEach((t) => {
      if (!isStatusApproved(t.status)) return;
      const ym = String(t.transaction_date || "").slice(0, 7);
      const b = map.get(ym);
      if (b) b.income += parseInt(t.amount || t.jumlah || 0, 10) || 0;
    });

    kasKeluar.forEach((k) => {
      const ym = String(k.expense_date || "").slice(0, 7);
      const b = map.get(ym);
      if (b) b.expense += parseInt(k.amount || 0, 10) || 0;
    });

    return buckets;
  }, [transaksi, kasKeluar, anchorDate]);

  // --- Member Payment Status (Current Month & Lifetime Total) ---
  const memberStats = useMemo(() => {
    const currentYm = `${anchorDate.year}-${String(anchorDate.month + 1).padStart(2, "0")}`;

    return anggotaList.map((member) => {
      const mName = (member.name || "").toLowerCase().trim();
      let totalPaid = 0;
      let paidThisMonth = 0;
      let pendingThisMonth = false;

      if (mName) {
        transaksi.forEach((t) => {
          const rawPayer = (t.payer_name || t.keterangan || "").toLowerCase();
          const cleanPayer = rawPayer.split("-")[0].trim();
          if (!cleanPayer) return;
          if (cleanPayer.includes(mName) || mName.includes(cleanPayer)) {
            const amt = parseInt(t.amount || t.jumlah || 0, 10) || 0;
            const tYm = String(t.transaction_date || "").slice(0, 7);
            if (isStatusApproved(t.status)) {
              totalPaid += amt;
              if (tYm === currentYm) paidThisMonth += amt;
            } else if ((!t.status || t.status.toLowerCase() === "pending") && tYm === currentYm) {
              pendingThisMonth = true;
            }
          }
        });
      }

      return {
        ...member,
        totalPaid,
        paidThisMonth,
        hasPaidThisMonth: paidThisMonth >= MONTHLY_KAS_TARGET,
        isPartialThisMonth: paidThisMonth > 0 && paidThisMonth < MONTHLY_KAS_TARGET,
        pendingThisMonth,
      };
    });
  }, [anggotaList, transaksi, anchorDate]);

  const unpaidMembersThisMonth = useMemo(() => {
    return memberStats.filter(
      (m) => !m.hasPaidThisMonth && !m.pendingThisMonth
    );
  }, [memberStats]);

  // --- 12-Month Matrix (Jan–Des) for Selected Year ---
  const monthlyMatrix = useMemo(() => {
    const targetYear = matrixYear;
    const maxElapsedMonth =
      targetYear < anchorDate.year
        ? 11
        : targetYear > anchorDate.year
        ? -1
        : anchorDate.month;

    return anggotaList.map((member) => {
      const mName = (member.name || "").toLowerCase().trim();
      const months = MONTH_SHORT_ID.map((shortLabel, idx) => ({
        index: idx,
        shortLabel,
        fullLabel: MONTH_FULL_ID[idx],
        ym: `${targetYear}-${String(idx + 1).padStart(2, "0")}`,
        paid: 0,
        pending: 0,
        status: idx <= maxElapsedMonth ? "belum" : "upcoming",
      }));

      if (mName) {
        transaksi.forEach((t) => {
          const tDate = String(t.transaction_date || "");
          if (!tDate.startsWith(`${targetYear}-`)) return;
          const rawPayer = (t.payer_name || t.keterangan || "").toLowerCase();
          const cleanPayer = rawPayer.split("-")[0].trim();
          if (!cleanPayer) return;
          if (!cleanPayer.includes(mName) && !mName.includes(cleanPayer)) return;

          const monthIdx = parseInt(tDate.slice(5, 7), 10) - 1;
          if (monthIdx < 0 || monthIdx > 11) return;

          const amt = parseInt(t.amount || t.jumlah || 0, 10) || 0;
          if (isStatusApproved(t.status)) {
            months[monthIdx].paid += amt;
          } else if (!t.status || t.status.toLowerCase() === "pending") {
            months[monthIdx].pending += amt;
          }
        });
      }

      const overdueMonths = [];
      let totalArrears = 0;

      months.forEach((cell) => {
        if (cell.paid >= MONTHLY_KAS_TARGET) {
          cell.status = "lunas";
        } else if (cell.paid > 0) {
          cell.status = "kurang";
        } else if (cell.pending > 0) {
          cell.status = "pending";
        } else {
          cell.status = cell.index <= maxElapsedMonth ? "belum" : "upcoming";
        }

        if (cell.index <= maxElapsedMonth && cell.paid < MONTHLY_KAS_TARGET) {
          overdueMonths.push(cell.fullLabel);
          totalArrears += MONTHLY_KAS_TARGET - cell.paid;
        }
      });

      return {
        member,
        months,
        overdueMonths,
        totalArrears,
      };
    });
  }, [anggotaList, transaksi, matrixYear, anchorDate]);

  return {
    transaksi,
    kasKeluar,
    anggotaList,
    fetchTransaksi,
    fetchKasKeluar,
    fetchAnggota,
    refreshAllData,
    refreshing,
    loadingData,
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
    typeFilter,
    setTypeFilter,
    resetFilters,
    isAdmin,
    myTransaksiAll,
    myTransaksiFiltered,
    totalIn,
    totalOut,
    saldoBersih,
    totalVerifiedUser,
    myFilteredVerifiedUser,
    myPendingCount,
    myRejectedList,
    filteredTransaksiAdmin,
    filteredKasKeluarAdmin,
    filteredTotalIn,
    filteredTotalOut,
    filteredSaldoBersih,
    hasActiveFilter,
    pendingTransactions,
    pendingCount,
    kasHealthRatio,
    monthlyStats,
    memberStats,
    unpaidMembersThisMonth,
    monthlyMatrix,
    matrixYear,
    setMatrixYear,
  };
}
