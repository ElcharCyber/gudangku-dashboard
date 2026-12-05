"use client";

import {
  ArrowDownToLine,
  ArrowDownUp,
  ArrowRight,
  Bell,
  Boxes,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";
import type { Database } from "@/utils/supabase/database.types";

type Role = Database["public"]["Enums"]["user_role"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Item = Database["public"]["Tables"]["items"]["Row"];
type Category = Database["public"]["Tables"]["categories"]["Row"];
type Transaction = Database["public"]["Tables"]["stock_transactions"]["Row"];
type WorkspaceData = { items: Item[]; categories: Category[]; transactions: Transaction[]; employees: Profile[] };

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

function formatError(error: unknown) {
  return error instanceof Error ? error.message : "Terjadi kesalahan yang tidak diketahui.";
}

async function loadWorkspace(supabase: SupabaseClient<Database>, role: Role): Promise<WorkspaceData> {
  const [categoriesResult, itemsResult, transactionsResult] = await Promise.all([
    supabase.from("categories").select("*").order("name"),
    supabase.from("items").select("*").order("created_at", { ascending: false }),
    supabase.from("stock_transactions").select("*").order("created_at", { ascending: false }).limit(30),
  ]);
  if (categoriesResult.error) throw categoriesResult.error;
  if (itemsResult.error) throw itemsResult.error;
  if (transactionsResult.error) throw transactionsResult.error;

  let employees: Profile[] = [];
  if (role === "admin") {
    const employeesResult = await supabase
      .from("profiles")
      .select("*")
      .eq("role", "staff")
      .eq("is_active", true)
      .order("full_name");
    if (employeesResult.error) throw employeesResult.error;
    employees = employeesResult.data;
  }

  return {
    categories: categoriesResult.data,
    items: itemsResult.data,
    transactions: transactionsResult.data,
    employees,
  };
}

export default function Home() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [activeTab, setActiveTab] = useState<"inventory" | "employees">("inventory");
  const [search, setSearch] = useState("");
  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [movingItem, setMovingItem] = useState<Item | null>(null);
  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [toast, setToast] = useState("");
  const [today, setToday] = useState("");
  const isAdmin = profile?.role === "admin";

  const refreshData = useCallback(async (role: Role) => {
    const data = await loadWorkspace(supabase, role);
    setItems(data.items);
    setCategories(data.categories);
    setTransactions(data.transactions);
    setEmployees(data.employees);
  }, [supabase]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) {
        if (active) {
          setPageError(`Sesi Supabase gagal diperiksa: ${authError.message}`);
          setLoading(false);
        }
        return;
      }
      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: currentProfile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (profileError) {
        if (active) {
          setPageError(`Profil pengguna gagal dimuat: ${profileError.message}`);
          setLoading(false);
        }
        return;
      }
      if (!currentProfile?.is_active) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      try {
        const data = await loadWorkspace(supabase, currentProfile.role);
        if (!active) return;
        setProfile(currentProfile);
        setItems(data.items);
        setCategories(data.categories);
        setTransactions(data.transactions);
        setEmployees(data.employees);
        setToday(new Intl.DateTimeFormat("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(new Date()));
      } catch (error) {
        if (active) setPageError(`Data dashboard gagal dimuat: ${formatError(error)}`);
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => { active = false; };
  }, [router, supabase]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) => {
      const categoryName = categories.find((category) => category.id === item.category_id)?.name ?? "";
      return [item.name, item.sku, categoryName].some((value) => value.toLowerCase().includes(query));
    });
  }, [categories, items, search]);

  const totalUnits = items.reduce((total, item) => total + item.stock, 0);
  const lowStock = items.filter((item) => item.stock <= item.min_stock).length;
  const categoryCounts = categories
    .map((category) => ({ ...category, count: items.filter((item) => item.category_id === category.id).length }))
    .filter((category) => category.count > 0)
    .sort((a, b) => b.count - a.count);
  const categoryTotal = items.length;
  const chartDays = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      const dateKey = date.toISOString().slice(0, 10);
      const dayTransactions = transactions.filter((transaction) => transaction.created_at.slice(0, 10) === dateKey);
      const incoming = dayTransactions.reduce((sum, transaction) => {
        if (transaction.type === "IN") return sum + transaction.quantity;
        if (transaction.type === "ADJUSTMENT" && transaction.quantity > 0) return sum + transaction.quantity;
        return sum;
      }, 0);
      const outgoing = dayTransactions.reduce((sum, transaction) => {
        if (transaction.type === "OUT") return sum + transaction.quantity;
        if (transaction.type === "ADJUSTMENT" && transaction.quantity < 0) return sum + Math.abs(transaction.quantity);
        return sum;
      }, 0);
      return { label: new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(date), incoming, outgoing };
    });
    const max = Math.max(1, ...days.flatMap((day) => [day.incoming, day.outgoing]));
    return days.map((day) => ({
      ...day,
      incomingHeight: day.incoming ? Math.max(8, (day.incoming / max) * 100) : 0,
      outgoingHeight: day.outgoing ? Math.max(8, (day.outgoing / max) * 100) : 0,
    }));
  }, [transactions]);

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setPageError(`Gagal keluar: ${error.message}`);
      return;
    }
    router.replace("/login");
  }

  async function handleItemSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const sku = String(data.get("sku") ?? "").trim().toUpperCase();
    const categoryId = String(data.get("category_id") ?? "");
    const quantity = Number(data.get("stock"));
    const minStock = Number(data.get("min_stock"));
    const price = Number(data.get("price") || 0);
    const unit = String(data.get("unit") ?? "").trim();
    const location = String(data.get("location") ?? "").trim();
    if (!name || !sku || !categoryId || !unit || !Number.isInteger(quantity) || quantity < 0 || !Number.isInteger(minStock) || minStock < 0 || !Number.isFinite(price) || price < 0) {
      setPageError("Lengkapi detail barang dengan nilai yang valid.");
      return;
    }

    setPageError("");
    if (editingItem) {
      const { error } = await supabase.from("items").update({
        name, sku, category_id: categoryId, min_stock: minStock, unit, price, location: location || null,
      }).eq("id", editingItem.id);
      if (error) {
        setPageError(`Barang gagal diperbarui: ${error.message}`);
        return;
      }
    } else {
      const { data: newItem, error } = await supabase.from("items").insert({
        name, sku, category_id: categoryId, stock: 0, min_stock: minStock, unit, price, location: location || null,
      }).select("*").single();
      if (error) {
        setPageError(`Barang gagal disimpan: ${error.message}`);
        return;
      }
      if (quantity > 0) {
        const { error: transactionError } = await supabase.from("stock_transactions").insert({
          item_id: newItem.id,
          user_id: profile.id,
          type: "IN",
          quantity,
          notes: "Stok awal",
        });
        if (transactionError) {
          setShowItemForm(false);
          setPageError(`Barang tersimpan, tetapi transaksi stok awal gagal; stok masih 0. ${transactionError.message}`);
          try { await refreshData(profile.role); } catch (refreshError) { setPageError(`Stok awal gagal dan data tidak dapat dimuat ulang: ${formatError(refreshError)}`); }
          return;
        }
      }
    }

    setShowItemForm(false);
    setEditingItem(null);
    try {
      await refreshData(profile.role);
      setToast(editingItem ? "Detail barang berhasil diperbarui." : "Barang berhasil ditambahkan.");
    } catch (error) {
      setPageError(`Data tersimpan, tetapi daftar gagal diperbarui: ${formatError(error)}`);
    }
  }

  async function deleteItem(item: Item) {
    if (!isAdmin || !window.confirm(`Hapus barang "${item.name}"?`)) return;
    const { error } = await supabase.from("items").delete().eq("id", item.id);
    if (error) {
      setPageError(`Barang gagal dihapus: ${error.message}`);
      return;
    }
    try {
      await refreshData(profile!.role);
      setToast("Barang berhasil dihapus.");
    } catch (error) {
      setPageError(`Barang terhapus, tetapi daftar gagal dimuat ulang: ${formatError(error)}`);
    }
  }

  async function handleStockMovement(event: FormEvent<HTMLFormElement>, item: Item) {
    event.preventDefault();
    if (!profile) return;
    const data = new FormData(event.currentTarget);
    const type = String(data.get("type")) as "IN" | "OUT" | "ADJUSTMENT";
    const quantity = Number(data.get("quantity"));
    const notes = String(data.get("notes") ?? "").trim();
    if (!Number.isInteger(quantity) || quantity === 0 || (type !== "ADJUSTMENT" && quantity < 0)) {
      setPageError(type === "ADJUSTMENT" ? "Masukkan selisih stok bertanda (+/-) selain 0." : "Jumlah transaksi harus berupa bilangan bulat positif.");
      return;
    }
    const change = type === "OUT" ? -quantity : quantity;
    if (item.stock + change < 0) {
      setPageError("Stok tidak mencukupi untuk transaksi keluar atau penyesuaian ini.");
      return;
    }

    const { error } = await supabase.from("stock_transactions").insert({
      item_id: item.id,
      user_id: profile.id,
      type,
      quantity,
      notes: notes || null,
    });
    if (error) {
      setPageError(`Transaksi stok gagal disimpan: ${error.message}`);
      return;
    }
    setMovingItem(null);
    setPageError("");
    try {
      await refreshData(profile.role);
      setToast("Transaksi stok berhasil dicatat.");
    } catch (refreshError) {
      setPageError(`Transaksi tersimpan, tetapi data gagal diperbarui: ${formatError(refreshError)}`);
    }
  }

  async function handleAddCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const description = String(data.get("description") ?? "").trim();
    if (!name) return;
    const { error } = await supabase.from("categories").insert({ name, description: description || null });
    if (error) {
      setPageError(`Kategori gagal ditambahkan: ${error.message}`);
      return;
    }
    if (profile) {
      try {
        await refreshData(profile.role);
        setPageError("");
        setToast("Kategori berhasil ditambahkan.");
      } catch (refreshError) {
        setPageError(`Kategori tersimpan, tetapi daftar gagal dimuat ulang: ${formatError(refreshError)}`);
      }
    }
  }

  async function handleUpdateCategory(id: string, name: string, description: string) {
    const { error } = await supabase.from("categories").update({ name, description: description || null }).eq("id", id);
    if (error) {
      setPageError(`Kategori gagal diperbarui: ${error.message}`);
      return false;
    }
    if (profile) {
      try {
        await refreshData(profile.role);
      } catch (refreshError) {
        setPageError(`Kategori diperbarui, tetapi daftar gagal dimuat ulang: ${formatError(refreshError)}`);
        return false;
      }
    }
    setPageError("");
    setToast("Kategori berhasil diperbarui.");
    return true;
  }

  async function deleteCategory(category: Category) {
    if (!window.confirm(`Hapus kategori "${category.name}"?`)) return;
    const { error } = await supabase.from("categories").delete().eq("id", category.id);
    if (error) {
      setPageError(`Kategori gagal dihapus. Pastikan kategori tidak sedang dipakai barang: ${error.message}`);
      return;
    }
    if (profile) {
      try {
        await refreshData(profile.role);
        setToast("Kategori berhasil dihapus.");
      } catch (refreshError) {
        setPageError(`Kategori terhapus, tetapi daftar gagal dimuat ulang: ${formatError(refreshError)}`);
      }
    }
  }

  async function handleAddEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const fullName = String(data.get("full_name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const department = String(data.get("department") ?? "").trim();
    const response = await fetch("/api/admin/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ full_name: fullName, email, department }),
    });
    const result = await response.json() as { error?: string };
    if (!response.ok) {
      setPageError(`Undangan karyawan gagal: ${result.error ?? response.statusText}`);
      return;
    }
    setShowEmployeeForm(false);
    setPageError("");
    if (profile) {
      try {
        await refreshData(profile.role);
        setToast(`Undangan dikirim ke ${email}.`);
      } catch (error) {
        setPageError(`Undangan dikirim, tetapi daftar gagal dimuat ulang: ${formatError(error)}`);
      }
    }
  }

  async function deactivateEmployee(employee: Profile) {
    if (!window.confirm(`Nonaktifkan akses ${employee.full_name}? Riwayat transaksi akan tetap tersimpan.`)) return;
    const response = await fetch(`/api/admin/employees/${employee.id}`, { method: "DELETE" });
    const result = await response.json() as { error?: string };
    if (!response.ok) {
      setPageError(`Karyawan gagal dinonaktifkan: ${result.error ?? response.statusText}`);
      return;
    }
    if (profile) {
      try {
        await refreshData(profile.role);
        setToast("Akses karyawan berhasil dinonaktifkan.");
      } catch (error) {
        setPageError(`Akun dinonaktifkan, tetapi daftar gagal dimuat ulang: ${formatError(error)}`);
      }
    }
  }

  if (loading) return <div className="loading-screen"><span className="brand-mark"><Boxes size={22} /></span></div>;
  if (!profile) return <div className="loading-screen"><p className="form-error">{pageError || "Profil tidak ditemukan. Hubungi administrator."}</p></div>;

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="Gudangku beranda">
          <span className="brand-mark"><Boxes size={21} strokeWidth={2.2} /></span>
          <span>gudang<span className="brand-light">ku</span></span>
        </Link>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-switch"><span className="workspace-avatar">G</span><span className="workspace-copy"><strong>Gudang Utama</strong><small>Workspace</small></span><ChevronDown size={15} /></div>
        <div className="nav-label">MENU UTAMA</div>
        <nav className="side-nav" aria-label="Menu utama">
          <button className={`nav-item ${activeTab === "inventory" ? "active" : ""}`} type="button" onClick={() => setActiveTab("inventory")}>
            <LayoutDashboard size={18} /><span>Dashboard</span>{activeTab === "inventory" && <span className="active-dot" />}
          </button>
          {isAdmin && <button className={`nav-item ${activeTab === "employees" ? "nav-selected" : ""}`} type="button" onClick={() => setActiveTab("employees")}><Users size={18} /><span>Karyawan</span></button>}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><span className="help-icon"><CircleHelp size={17} /></span><strong>Butuh bantuan?</strong><p>Tim kami siap membantu kamu.</p><a href="mailto:support@gudangku.id">Hubungi support <ArrowRight size={14} /></a></div>
          <button className="nav-item sidebar-settings" type="button" onClick={() => setToast("Pengaturan akan segera tersedia.")}><Settings size={18} /><span>Pengaturan</span></button>
          <div className="sidebar-user">
            <div className="user-avatar">{profile.full_name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div>
            <div className="user-copy"><strong>{profile.full_name}</strong><small>{isAdmin ? "Administrator" : "Staff"}</small></div>
            <button type="button" aria-label="Keluar" title="Keluar" onClick={handleSignOut}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{activeTab === "employees" ? "Karyawan" : "Dashboard"}</strong></div>
          <div className="topbar-right"><span className="today-label">{today}</span><button className="icon-button notification-button" type="button" aria-label="Transaksi terbaru" onClick={() => document.getElementById("transaction-history")?.scrollIntoView({ behavior: "smooth" })}><Bell size={18} /></button><div className="topbar-divider" /><div className="topbar-profile"><span className="profile-avatar">{profile.full_name.slice(0, 1)}</span><ChevronDown size={15} /></div></div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div><div className="eyebrow"><span className="eyebrow-dot" /> DATA INVENTARIS SUPABASE</div><h1>{activeTab === "employees" ? "Kelola karyawan" : `Selamat datang, ${profile.full_name.split(" ")[0]}!`}</h1><p>{activeTab === "employees" ? "Undang dan atur akses karyawan workspace." : "Ringkasan stok dan aktivitas gudangmu."}</p></div>
            <div className="header-actions">
              <button className="button button-outline" type="button" onClick={() => setToast("Ekspor laporan belum dikonfigurasi.")}><ArrowDownToLine size={16} /> Ekspor laporan</button>
              {activeTab === "employees" ? isAdmin && <button className="button button-primary" type="button" onClick={() => setShowEmployeeForm(true)}><Plus size={17} /> Undang karyawan</button> : <button className="button button-primary" type="button" onClick={() => { setEditingItem(null); setShowItemForm(true); }}><Plus size={17} /> Tambah barang</button>}
            </div>
          </div>
          {pageError && <div className="error-banner" role="alert"><span>{pageError}</span><button type="button" aria-label="Tutup pesan" onClick={() => setPageError("")}><X size={15} /></button></div>}

          {activeTab === "employees" && isAdmin ? (
            <EmployeePanel employees={employees} onDelete={deactivateEmployee} onAdd={() => setShowEmployeeForm(true)} />
          ) : (
            <>
              <div className="stats-grid">
                <StatCard label="Total jenis barang" value={formatNumber(items.length)} detail="SKU terdaftar" icon={<Package size={19} />} tone="blue" />
                <StatCard label="Total stok tersedia" value={formatNumber(totalUnits)} detail="unit di gudang" icon={<Boxes size={19} />} tone="violet" />
                <StatCard label="Stok menipis" value={formatNumber(lowStock)} detail="stok ≤ minimum" icon={<ArrowDownUp size={19} />} tone="amber" alert />
                <StatCard label="Total karyawan aktif" value={isAdmin ? formatNumber(employees.length) : "—"} detail={isAdmin ? "anggota staff" : "khusus admin"} icon={<Users size={19} />} tone="green" />
              </div>

              <div className="overview-grid">
                <section className="panel activity-panel">
                  <div className="panel-heading"><div><h2>Aktivitas stok</h2><p>Pergerakan berdasarkan transaksi tersimpan, 7 hari terakhir</p></div></div>
                  <div className="chart-summary"><strong>{formatNumber(chartDays.reduce((sum, day) => sum + day.incoming, 0))}</strong><span>unit masuk</span><span className="chart-change"><TrendingUp size={13} /> {formatNumber(chartDays.reduce((sum, day) => sum + day.outgoing, 0))} unit keluar</span></div>
                  <div className="chart" aria-label="Grafik transaksi stok tujuh hari terakhir">
                    <div className="chart-gridline line-one"><span>maks</span></div><div className="chart-gridline line-two"><span /></div><div className="chart-gridline line-three"><span /></div><div className="chart-gridline line-four"><span>0</span></div>
                    <div className="chart-bars">{chartDays.map((day, index) => <div className="chart-day" key={`${day.label}-${index}`}><div className="bar-pair"><span className="bar incoming" style={{ height: `${day.incomingHeight}%` }} /><span className="bar outgoing" style={{ height: `${day.outgoingHeight}%` }} /></div><span className="day-label">{day.label}</span></div>)}</div>
                  </div>
                  <div className="chart-legend"><span><i className="legend-dot incoming-dot" /> Barang masuk / penyesuaian +</span><span><i className="legend-dot outgoing-dot" /> Barang keluar / penyesuaian −</span></div>
                </section>

                <section className="panel category-panel">
                  <div className="panel-heading"><div><h2>Kategori barang</h2><p>Komposisi dari barang yang tersimpan</p></div>{isAdmin && <button className="more-button" type="button" aria-label="Kelola kategori" title="Kelola kategori" onClick={() => setShowCategoryManager(true)}><MoreHorizontal size={19} /></button>}</div>
                  <div className="category-chart-wrap">
                    <div className="donut-chart" style={{ background: categoryGradient(categoryCounts, categoryTotal) }}><div className="donut-hole"><strong>{formatNumber(items.length)}</strong><span>jenis barang</span></div></div>
                    <div className="category-legend">{categoryCounts.length ? categoryCounts.slice(0, 4).map((category, index) => <CategoryLegend key={category.id} color={`cat-color-${index}`} name={category.name} value={`${Math.round((category.count / categoryTotal) * 100)}%`} />) : <span className="empty-caption">Belum ada barang berkategori.</span>}</div>
                  </div>
                  {isAdmin && <button className="text-link" type="button" onClick={() => setShowCategoryManager(true)}>Kelola kategori <ArrowRight size={15} /></button>}
                </section>
              </div>

              <section className="panel inventory-panel" id="inventory-table">
                <div className="panel-heading inventory-heading">
                  <div><div className="heading-with-count"><h2>Barang tersimpan</h2><span className="count-pill">{items.length}</span></div><p>Data barang dari tabel items</p></div>
                  <div className="table-actions"><label className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari barang..." aria-label="Cari barang" /></label><button className="filter-button" type="button" onClick={() => setSearch("")}><X size={14} /> Reset</button></div>
                </div>
                <InventoryTable items={filteredItems} categories={categories} isAdmin={isAdmin} onEdit={(item) => { setEditingItem(item); setShowItemForm(true); }} onMove={setMovingItem} onDelete={deleteItem} />
                <div className="table-footer"><span>Menampilkan <strong>{filteredItems.length ? 1 : 0}–{filteredItems.length}</strong> dari <strong>{items.length}</strong> barang</span><div className="pagination"><button type="button" aria-label="Halaman sebelumnya" disabled><ChevronLeft size={16} /></button><button type="button" className="page-active">1</button><button type="button" aria-label="Halaman selanjutnya" disabled><ChevronRight size={16} /></button></div></div>
              </section>

              <TransactionPanel transactions={transactions} items={items} employees={employees} profile={profile} />
            </>
          )}
        </div>
        <footer className="footer"><span>© 2026 Gudangku</span><span>Data tersimpan di Supabase</span></footer>
      </section>

      {showItemForm && <Modal title={editingItem ? "Edit detail barang" : "Tambah barang"} subtitle={editingItem ? "Perbarui informasi barang. Perubahan stok dicatat melalui transaksi." : "Stok awal akan dicatat sebagai transaksi barang masuk."} onClose={() => { setShowItemForm(false); setEditingItem(null); }}><ItemForm item={editingItem} categories={categories} onSubmit={handleItemSubmit} onCancel={() => { setShowItemForm(false); setEditingItem(null); }} /></Modal>}
      {movingItem && <Modal title="Catat transaksi stok" subtitle={`${movingItem.name} · stok saat ini ${formatNumber(movingItem.stock)} ${movingItem.unit}`} onClose={() => setMovingItem(null)}><StockForm onSubmit={(event) => handleStockMovement(event, movingItem)} onCancel={() => setMovingItem(null)} /></Modal>}
      {showEmployeeForm && isAdmin && <Modal title="Undang karyawan" subtitle="Supabase akan mengirim email undangan. Akun baru mendapat role staff." onClose={() => setShowEmployeeForm(false)}><EmployeeForm onSubmit={handleAddEmployee} onCancel={() => setShowEmployeeForm(false)} /></Modal>}
      {showCategoryManager && isAdmin && <Modal title="Kelola kategori" subtitle="Kategori yang sedang dipakai barang tidak dapat dihapus." onClose={() => setShowCategoryManager(false)}><CategoryManager categories={categories} onAdd={handleAddCategory} onUpdate={handleUpdateCategory} onDelete={deleteCategory} /></Modal>}
      {toast && <div className="toast"><span><Check size={15} /></span>{toast}<button type="button" aria-label="Tutup notifikasi" onClick={() => setToast("")}><X size={15} /></button></div>}
    </main>
  );
}

function categoryGradient(categories: Array<Category & { count: number }>, total: number) {
  if (!categories.length || !total) return "conic-gradient(#e9edf4 0 100%)";
  const colors = ["#6175ed", "#a28ce8", "#f0ae65", "#64c5a0"];
  let position = 0;
  const segments = categories.map((category, index) => {
    const start = position;
    position += (category.count / total) * 100;
    return `${colors[index % colors.length]} ${start}% ${position}%`;
  });
  return `conic-gradient(${segments.join(", ")})`;
}

function StatCard({ label, value, detail, icon, tone, alert }: { label: string; value: string; detail: string; icon: React.ReactNode; tone: string; alert?: boolean }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-title">{label}</div><div className="stat-value">{value}<span>{detail}</span></div><div className="stat-bottom">{alert ? <span className="alert-label"><span /> Perlu diperhatikan</span> : <span className="trend-label"><Check size={13} /> Data terbaru</span>}<span className="stat-period">dari database</span></div></article>;
}

function CategoryLegend({ color, name, value }: { color: string; name: string; value: string }) {
  return <div className="category-legend-item"><i className={color} /><span>{name}</span><strong>{value}</strong></div>;
}

function InventoryTable({ items, categories, isAdmin, onEdit, onMove, onDelete }: { items: Item[]; categories: Category[]; isAdmin: boolean; onEdit: (item: Item) => void; onMove: (item: Item) => void; onDelete: (item: Item) => void }) {
  return (
    <div className="table-scroll"><table className="inventory-table"><thead><tr><th>BARANG</th><th>KATEGORI</th><th>SKU</th><th>STOK</th><th>HARGA</th><th>LOKASI</th><th>TERAKHIR DIPERBARUI</th><th /></tr></thead>
      <tbody>{items.length ? items.map((item, index) => {
        const categoryName = categories.find((category) => category.id === item.category_id)?.name ?? "Tanpa kategori";
        return <tr key={item.id}>
          <td><div className="product-cell"><span className={`product-icon product-${index % 4}`}><Package size={17} /></span><strong>{item.name}</strong></div></td>
          <td><span className={`category-tag category-${categoryName.toLowerCase().replace(/\s/g, "")}`}>{categoryName}</span></td>
          <td><span className="sku">{item.sku}</span></td>
          <td><span className={`stock-value ${item.stock <= item.min_stock ? "stock-low" : ""}`}><span className="stock-dot" />{formatNumber(item.stock)} <span className="unit">{item.unit}</span></span></td>
          <td className="date-cell">{new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(item.price)}</td>
          <td className="date-cell">{item.location ?? "—"}</td><td className="date-cell">{formatDate(item.updated_at)}</td>
          <td><div className="row-actions"><button className="row-action" type="button" title="Edit detail" aria-label={`Edit ${item.name}`} onClick={() => onEdit(item)}><Pencil size={15} /></button><button className="row-action" type="button" title="Catat transaksi stok" aria-label={`Transaksi stok ${item.name}`} onClick={() => onMove(item)}><ArrowDownUp size={15} /></button>{isAdmin && <button className="row-action" type="button" title="Hapus barang" aria-label={`Hapus ${item.name}`} onClick={() => onDelete(item)}><Trash2 size={16} /></button>}</div></td>
        </tr>;
      }) : <tr><td className="empty-state" colSpan={8}><Search size={20} /><strong>{items.length ? "Barang tidak ditemukan" : "Belum ada barang"}</strong><span>Tambah barang atau sesuaikan kata kunci pencarian.</span></td></tr>}</tbody>
    </table></div>
  );
}

function EmployeePanel({ employees, onDelete, onAdd }: { employees: Profile[]; onDelete: (employee: Profile) => void; onAdd: () => void }) {
  return (
    <section className="panel employee-panel">
      <div className="panel-heading inventory-heading"><div><div className="heading-with-count"><h2>Daftar karyawan aktif</h2><span className="count-pill">{employees.length}</span></div><p>Staff dengan akses ke workspace</p></div><button className="button button-primary" type="button" onClick={onAdd}><Plus size={17} /> Undang karyawan</button></div>
      <div className="table-scroll"><table className="inventory-table employee-table"><thead><tr><th>NAMA KARYAWAN</th><th>EMAIL</th><th>DEPARTEMEN</th><th>ROLE</th><th>BERGABUNG</th><th /></tr></thead><tbody>
        {employees.length ? employees.map((employee) => <tr key={employee.id}><td><div className="employee-name"><span>{employee.full_name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><strong>{employee.full_name}</strong></div></td><td className="date-cell">{employee.email}</td><td className="date-cell">{employee.department ?? "—"}</td><td><span className="category-tag">Staff</span></td><td className="date-cell">{formatDate(employee.created_at)}</td><td><button className="row-action" type="button" title="Nonaktifkan karyawan" aria-label={`Nonaktifkan ${employee.full_name}`} onClick={() => onDelete(employee)}><Trash2 size={16} /></button></td></tr>) : <tr><td className="empty-state" colSpan={6}><Users size={20} /><strong>Belum ada staff aktif</strong><span>Undang karyawan untuk memberi akses.</span></td></tr>}
      </tbody></table></div>
      <div className="employee-note"><ShieldCheck size={15} /> Undangan dikirim melalui Supabase Auth. Akun yang dinonaktifkan tidak dapat masuk lagi.</div>
    </section>
  );
}

function TransactionPanel({ transactions, items, employees, profile }: { transactions: Transaction[]; items: Item[]; employees: Profile[]; profile: Profile }) {
  const itemById = new Map(items.map((item) => [item.id, item]));
  const profileById = new Map(employees.map((employee) => [employee.id, employee]));
  return (
    <section className="panel transactions-panel" id="transaction-history">
      <div className="panel-heading inventory-heading"><div><div className="heading-with-count"><h2>Riwayat transaksi stok</h2><span className="count-pill">{transactions.length}</span></div><p>30 transaksi terakhir dari stock_transactions</p></div></div>
      <div className="table-scroll"><table className="inventory-table"><thead><tr><th>WAKTU</th><th>BARANG</th><th>TIPE</th><th>JUMLAH</th><th>CATATAN</th><th>PENGGUNA</th></tr></thead><tbody>
        {transactions.length ? transactions.map((transaction) => {
          const item = itemById.get(transaction.item_id);
          const actor = transaction.user_id === profile.id ? profile.full_name : profileById.get(transaction.user_id)?.full_name ?? `${transaction.user_id.slice(0, 8)}…`;
          const sign = transaction.type === "OUT" ? "−" : transaction.type === "ADJUSTMENT" && transaction.quantity > 0 ? "+" : "";
          return <tr key={transaction.id}><td className="date-cell">{formatDate(transaction.created_at)} {new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(transaction.created_at))}</td><td className="product-cell"><strong>{item?.name ?? `Barang ${transaction.item_id.slice(0, 8)}`}</strong></td><td><span className={`category-tag transaction-${transaction.type.toLowerCase()}`}>{transaction.type}</span></td><td className="stock-value">{sign}{formatNumber(transaction.quantity)} <span className="unit">{item?.unit ?? ""}</span></td><td className="date-cell">{transaction.notes ?? "—"}</td><td className="date-cell">{actor}</td></tr>;
        }) : <tr><td className="empty-state" colSpan={6}><ArrowDownUp size={20} /><strong>Belum ada transaksi</strong><span>Catat barang masuk, keluar, atau penyesuaian.</span></td></tr>}
      </tbody></table></div>
    </section>
  );
}

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button type="button" className="modal-close" aria-label="Tutup" onClick={onClose}><X size={18} /></button></div>{children}</section></div>;
}

function ItemForm({ item, categories, onSubmit, onCancel }: { item: Item | null; categories: Category[]; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) {
  return <form className="modal-form" onSubmit={onSubmit}>
    <label>Nama barang<input name="name" defaultValue={item?.name} placeholder="Contoh: Laptop Lenovo ThinkPad" required autoFocus /></label>
    <div className="form-row"><label>SKU<input name="sku" defaultValue={item?.sku} placeholder="ELK-001" required /></label><label>Kategori<select name="category_id" defaultValue={item?.category_id ?? ""} required><option value="" disabled>Pilih kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label></div>
    <div className="form-row">{!item && <label>Stok awal<input name="stock" type="number" min="0" step="1" defaultValue="0" required /></label>}<label>Stok minimum<input name="min_stock" type="number" min="0" step="1" defaultValue={item?.min_stock ?? 0} required /></label><label>Satuan<input name="unit" defaultValue={item?.unit ?? "unit"} placeholder="unit" required /></label></div>
    <div className="form-row"><label>Harga (IDR)<input name="price" type="number" min="0" step="0.01" defaultValue={item?.price ?? 0} /></label><label>Lokasi<input name="location" defaultValue={item?.location ?? ""} placeholder="Contoh: Rak A-01" /></label></div>
    {!categories.length && <p className="form-error">Belum ada kategori. Minta admin menambahkan kategori terlebih dahulu.</p>}
    <div className="modal-actions"><button className="button button-outline" type="button" onClick={onCancel}>Batal</button><button className="button button-primary" type="submit" disabled={!categories.length}>{item ? "Simpan perubahan" : "Simpan barang"}</button></div>
  </form>;
}

function StockForm({ onSubmit, onCancel }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) {
  return <form className="modal-form" onSubmit={onSubmit}>
    <label>Jenis transaksi<select name="type" defaultValue="IN"><option value="IN">Barang masuk</option><option value="OUT">Barang keluar</option><option value="ADJUSTMENT">Penyesuaian (selisih)</option></select></label>
    <label>Jumlah<input name="quantity" type="number" step="1" placeholder="Jumlah positif; penyesuaian gunakan +/-" required /></label>
    <label>Catatan<input name="notes" placeholder="Contoh: penerimaan PO-2026-01" /></label>
    <p className="form-hint"><ArrowDownUp size={15} /> Penyesuaian disimpan sebagai selisih bertanda (+/-), sesuai trigger database.</p>
    <div className="modal-actions"><button className="button button-outline" type="button" onClick={onCancel}>Batal</button><button className="button button-primary" type="submit">Simpan transaksi</button></div>
  </form>;
}

function EmployeeForm({ onSubmit, onCancel }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) {
  return <form className="modal-form" onSubmit={onSubmit}><label>Nama lengkap<input name="full_name" placeholder="Contoh: Dinda Putri" required autoFocus /></label><label>Email karyawan<input name="email" type="email" placeholder="nama@perusahaan.com" required /></label><label>Departemen<input name="department" placeholder="Opsional" /></label><p className="form-hint"><ShieldCheck size={15} /> Staff akan menerima email undangan untuk mengatur akses akun.</p><div className="modal-actions"><button className="button button-outline" type="button" onClick={onCancel}>Batal</button><button className="button button-primary" type="submit"><Plus size={16} /> Kirim undangan</button></div></form>;
}

function CategoryManager({ categories, onAdd, onUpdate, onDelete }: { categories: Category[]; onAdd: (event: FormEvent<HTMLFormElement>) => void; onUpdate: (id: string, name: string, description: string) => Promise<boolean>; onDelete: (category: Category) => void }) {
  const [editingId, setEditingId] = useState<string | null>(null);

  async function submitUpdate(event: FormEvent<HTMLFormElement>, category: Category) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const description = String(data.get("description") ?? "").trim();
    if (name && await onUpdate(category.id, name, description)) setEditingId(null);
  }

  return <div className="category-manager">
    <form className="modal-form category-create-form" onSubmit={onAdd}><label>Nama kategori<input name="name" placeholder="Contoh: Peralatan" required /></label><label>Deskripsi<input name="description" placeholder="Opsional" /></label><button className="button button-primary" type="submit"><Plus size={16} /> Tambah kategori</button></form>
    <div className="category-manager-list">{categories.map((category) => <div className="category-manager-row" key={category.id}>{editingId === category.id ? <form className="category-inline-edit" onSubmit={(event) => submitUpdate(event, category)}><input name="name" defaultValue={category.name} aria-label="Nama kategori" required /><input name="description" defaultValue={category.description ?? ""} aria-label="Deskripsi kategori" placeholder="Deskripsi" /><button className="button button-primary" type="submit">Simpan</button><button className="button button-outline" type="button" onClick={() => setEditingId(null)}>Batal</button></form> : <><div><strong>{category.name}</strong><span>{category.description || "Tanpa deskripsi"}</span></div><div className="row-actions"><button className="row-action" type="button" aria-label={`Edit kategori ${category.name}`} onClick={() => setEditingId(category.id)}><Pencil size={15} /></button><button className="row-action" type="button" aria-label={`Hapus kategori ${category.name}`} onClick={() => onDelete(category)}><Trash2 size={16} /></button></div></>}</div>)}{!categories.length && <p className="empty-caption">Belum ada kategori.</p>}</div>
  </div>;
}
