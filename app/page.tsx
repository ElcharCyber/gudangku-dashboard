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
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

type Role = "admin" | "staff";
type User = { name: string; email: string; role: Role };
type Item = {
  id: number;
  name: string;
  category: string;
  sku: string;
  quantity: number;
  unit: string;
  updatedAt: string;
};
type Employee = { id: number; name: string; email: string; joined: string };

const initialItems: Item[] = [
  { id: 1, name: "Kursi Kantor Ergonomis", category: "Furniture", sku: "FRN-001", quantity: 24, unit: "unit", updatedAt: "12 Jun 2025" },
  { id: 2, name: "Monitor LED 24 inci", category: "Elektronik", sku: "ELK-042", quantity: 18, unit: "unit", updatedAt: "12 Jun 2025" },
  { id: 3, name: "Kertas A4 80gsm", category: "Alat Tulis", sku: "ATK-108", quantity: 156, unit: "rim", updatedAt: "11 Jun 2025" },
  { id: 4, name: "Keyboard Mechanical", category: "Elektronik", sku: "ELK-056", quantity: 9, unit: "unit", updatedAt: "10 Jun 2025" },
  { id: 5, name: "Meja Kerja Minimalis", category: "Furniture", sku: "FRN-014", quantity: 32, unit: "unit", updatedAt: "09 Jun 2025" },
];

const initialEmployees: Employee[] = [
  { id: 1, name: "Ayu Lestari", email: "ayu@gudangku.id", joined: "12 Jan 2025" },
  { id: 2, name: "Bima Saputra", email: "bima@gudangku.id", joined: "03 Mar 2025" },
  { id: 3, name: "Citra Maharani", email: "citra@gudangku.id", joined: "18 Apr 2025" },
];

const demoUsers: Record<string, { password: string; name: string; role: Role }> = {
  "admin@gudangku.id": { password: "admin123", name: "Raka Pratama", role: "admin" },
  "staff@gudangku.id": { password: "staff123", name: "Ayu Lestari", role: "staff" },
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [items, setItems] = useState<Item[]>(initialItems);
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees);
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<"inventory" | "employees">("inventory");
  const [search, setSearch] = useState("");
  const [showItemForm, setShowItemForm] = useState(false);
  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [toast, setToast] = useState("");
  const [loginError, setLoginError] = useState("");
  const [employeeError, setEmployeeError] = useState("");
  const [today, setToday] = useState("");

  useEffect(() => {
    const savedUser = readStorage<User | null>("gudangku-user", null);
    const savedItems = readStorage<Item[]>("gudangku-items", initialItems);
    const savedEmployees = readStorage<Employee[]>("gudangku-employees", initialEmployees);
    setUser(savedUser);
    setItems(savedItems);
    setEmployees(savedEmployees);
    setToday(new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem("gudangku-items", JSON.stringify(items));
    window.localStorage.setItem("gudangku-employees", JSON.stringify(employees));
    if (user) window.localStorage.setItem("gudangku-user", JSON.stringify(user));
    else window.localStorage.removeItem("gudangku-user");
  }, [ready, items, employees, user]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) =>
      [item.name, item.category, item.sku].some((value) => value.toLowerCase().includes(query)),
    );
  }, [items, search]);

  const totalUnits = items.reduce((total, item) => total + item.quantity, 0);
  const lowStock = items.filter((item) => item.quantity < 10).length;

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");
    const demo = demoUsers[email];
    if (demo && demo.password === password) {
      setUser({ name: demo.name, email, role: demo.role });
      setActiveTab("inventory");
      setLoginError("");
      return;
    }

    const employee = employees.find((entry) => entry.email.toLowerCase() === email);
    if (employee && password === "staff123") {
      setUser({ name: employee.name, email, role: "staff" });
      setActiveTab("inventory");
      setLoginError("");
      return;
    }
    setLoginError("Email atau kata sandi tidak sesuai. Silakan coba lagi.");
  }

  function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const sku = String(data.get("sku") ?? "").trim().toUpperCase();
    const quantity = Number(data.get("quantity"));
    if (!name || !sku || !Number.isFinite(quantity) || quantity < 0) return;
    setItems((current) => [
      {
        id: Date.now(),
        name,
        sku,
        category: String(data.get("category") ?? "Lainnya"),
        quantity,
        unit: String(data.get("unit") ?? "unit"),
        updatedAt: new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date()),
      },
      ...current,
    ]);
    setShowItemForm(false);
    setToast("Barang berhasil ditambahkan.");
  }

  function addEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    if (!name || !email) return;
    if (employees.some((entry) => entry.email.toLowerCase() === email)) {
      setEmployeeError("Email ini sudah terdaftar sebagai karyawan.");
      return;
    }
    setEmployees((current) => [
      ...current,
      {
        id: Date.now(),
        name,
        email,
        joined: new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date()),
      },
    ]);
    setShowEmployeeForm(false);
    setEmployeeError("");
    setToast("Karyawan berhasil ditambahkan.");
  }

  if (!ready) return <div className="loading-screen"><span className="brand-mark"><Boxes size={22} /></span></div>;
  if (!user) return <LoginScreen onSubmit={signIn} error={loginError} />;

  const isAdmin = user.role === "admin";

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Gudangku beranda">
          <span className="brand-mark"><Boxes size={21} strokeWidth={2.2} /></span>
          <span>gudang<span className="brand-light">ku</span></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-switch">
          <span className="workspace-avatar">G</span>
          <span className="workspace-copy"><strong>Gudang Utama</strong><small>Workspace</small></span>
          <ChevronDown size={15} />
        </div>
        <div className="nav-label">MENU UTAMA</div>
        <nav className="side-nav" aria-label="Menu utama">
          <button className={`nav-item ${activeTab === "inventory" ? "active" : ""}`} type="button" aria-label="Dashboard" onClick={() => setActiveTab("inventory")}>
            <LayoutDashboard size={18} /><span>Dashboard</span>{activeTab === "inventory" && <span className="active-dot" />}
          </button>
          {isAdmin && (
            <button className={`nav-item ${activeTab === "employees" ? "nav-selected" : ""}`} type="button" aria-label="Karyawan" onClick={() => setActiveTab("employees")}>
              <Users size={18} /><span>Karyawan</span>
            </button>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <span className="help-icon"><CircleHelp size={17} /></span>
            <strong>Butuh bantuan?</strong>
            <p>Tim kami siap membantu kamu.</p>
            <button type="button" onClick={() => setToast("Hubungi tim support di support@gudangku.id.")}>Hubungi support <ArrowRight size={14} /></button>
          </div>
          <button className="nav-item sidebar-settings" type="button" onClick={() => setToast("Pengaturan akan segera tersedia.")}>
            <Settings size={18} /><span>Pengaturan</span>
          </button>
          <div className="sidebar-user">
            <div className="user-avatar">{user.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div>
            <div className="user-copy"><strong>{user.name}</strong><small>{isAdmin ? "Administrator" : "Staff"}</small></div>
            <button type="button" aria-label="Keluar" title="Keluar" onClick={() => setUser(null)}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{activeTab === "employees" ? "Karyawan" : "Dashboard"}</strong></div>
          <div className="topbar-right">
            <span className="today-label">{today}</span>
            <button className="icon-button notification-button" type="button" aria-label="Notifikasi" onClick={() => setToast("Kamu sudah melihat semua notifikasi.")}><Bell size={18} /><i /></button>
            <div className="topbar-divider" />
            <div className="topbar-profile"><span className="profile-avatar">{user.name.slice(0, 1)}</span><ChevronDown size={15} /></div>
          </div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> RINGKASAN INVENTARIS</div>
              <h1>{activeTab === "employees" ? "Kelola karyawan" : "Selamat pagi, " + user.name.split(" ")[0] + "!"}</h1>
              <p>{activeTab === "employees" ? "Atur akses dan data karyawan workspace kamu." : "Ini yang terjadi di gudangmu hari ini."}</p>
            </div>
            <div className="header-actions">
              <button className="button button-outline" type="button" onClick={() => setToast("Laporan inventaris berhasil disiapkan.")}><ArrowDownToLine size={16} /> Ekspor laporan</button>
              <button className="button button-primary" type="button" onClick={() => activeTab === "employees" ? setShowEmployeeForm(true) : setShowItemForm(true)}><Plus size={17} /> {activeTab === "employees" ? "Tambah karyawan" : "Tambah barang"}</button>
            </div>
          </div>

          {activeTab === "employees" && isAdmin ? (
            <EmployeePanel employees={employees} onDelete={(id) => { setEmployees((current) => current.filter((entry) => entry.id !== id)); setToast("Karyawan berhasil dihapus."); }} onAdd={() => setShowEmployeeForm(true)} />
          ) : (
            <>
              <div className="stats-grid">
                <StatCard label="Total jenis barang" value={formatNumber(items.length)} detail="SKU terdaftar" icon={<Package size={19} />} tone="blue" trend="+12%" />
                <StatCard label="Total stok tersedia" value={formatNumber(totalUnits)} detail="unit di gudang" icon={<Boxes size={19} />} tone="violet" trend="+8.2%" />
                <StatCard label="Stok menipis" value={formatNumber(lowStock)} detail="perlu diperhatikan" icon={<ArrowDownUp size={19} />} tone="amber" alert />
                <StatCard label="Total karyawan" value={formatNumber(employees.length)} detail="anggota workspace" icon={<Users size={19} />} tone="green" />
              </div>

              <div className="overview-grid">
                <section className="panel activity-panel">
                  <div className="panel-heading">
                    <div><h2>Aktivitas stok</h2><p>Ringkasan pergerakan barang minggu ini</p></div>
                    <button className="select-button" type="button" onClick={() => setToast("Menampilkan data 7 hari terakhir.")}>7 hari terakhir <ChevronDown size={14} /></button>
                  </div>
                  <div className="chart-summary"><strong>+128</strong><span>barang masuk</span><span className="chart-change"><TrendingUp size={13} /> 8.4%</span><span className="chart-vs">vs. minggu lalu</span></div>
                  <div className="chart" aria-label="Grafik aktivitas barang masuk dan keluar selama satu minggu">
                    <div className="chart-gridline line-one"><span>150</span></div><div className="chart-gridline line-two"><span>100</span></div><div className="chart-gridline line-three"><span>50</span></div><div className="chart-gridline line-four"><span>0</span></div>
                    <div className="chart-bars">
                      {[["Sen", 47, 28], ["Sel", 67, 39], ["Rab", 52, 33], ["Kam", 82, 47], ["Jum", 61, 36], ["Sab", 43, 25], ["Min", 71, 41]].map(([day, incoming, outgoing]) => (
                        <div className="chart-day" key={day}>
                          <div className="bar-pair"><span className="bar incoming" style={{ height: `${incoming}%` }} /><span className="bar outgoing" style={{ height: `${outgoing}%` }} /></div>
                          <span className="day-label">{day}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="chart-legend"><span><i className="legend-dot incoming-dot" /> Barang masuk</span><span><i className="legend-dot outgoing-dot" /> Barang keluar</span></div>
                </section>

                <section className="panel category-panel">
                  <div className="panel-heading"><div><h2>Kategori barang</h2><p>Komposisi inventaris saat ini</p></div><button className="more-button" type="button" aria-label="Pilihan kategori" onClick={() => setToast("Ringkasan kategori inventaris.")}><MoreHorizontal size={19} /></button></div>
                  <div className="category-chart-wrap">
                    <div className="donut-chart"><div className="donut-hole"><strong>{formatNumber(items.length)}</strong><span>jenis barang</span></div></div>
                    <div className="category-legend">
                      <CategoryLegend color="cat-blue" name="Elektronik" value="38%" />
                      <CategoryLegend color="cat-lilac" name="Furniture" value="27%" />
                      <CategoryLegend color="cat-orange" name="Alat tulis" value="21%" />
                      <CategoryLegend color="cat-mint" name="Lainnya" value="14%" />
                    </div>
                  </div>
                  <button className="text-link" type="button" onClick={() => { setActiveTab("inventory"); document.getElementById("inventory-table")?.scrollIntoView({ behavior: "smooth" }); }}>Lihat semua kategori <ArrowRight size={15} /></button>
                </section>
              </div>

              <section className="panel inventory-panel" id="inventory-table">
                <div className="panel-heading inventory-heading">
                  <div><div className="heading-with-count"><h2>Barang tersimpan</h2><span className="count-pill">{items.length}</span></div><p>Daftar barang yang ada di gudangmu</p></div>
                  <div className="table-actions">
                    <label className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari barang..." aria-label="Cari barang" /><kbd>⌘ K</kbd></label>
                    <button className="filter-button" type="button" onClick={() => setToast("Filter kategori akan segera tersedia.")}><ArrowDownUp size={15} /> Filter</button>
                  </div>
                </div>
                <InventoryTable items={filteredItems} onDelete={(id) => { setItems((current) => current.filter((item) => item.id !== id)); setToast("Barang berhasil dihapus."); }} />
                <div className="table-footer"><span>Menampilkan <strong>{filteredItems.length ? 1 : 0}–{filteredItems.length}</strong> dari <strong>{items.length}</strong> barang</span><div className="pagination"><button type="button" aria-label="Halaman sebelumnya" disabled><ChevronLeft size={16} /></button><button type="button" className="page-active">1</button><button type="button" aria-label="Halaman selanjutnya" disabled><ChevronRight size={16} /></button></div></div>
              </section>
            </>
          )}
        </div>
        <footer className="footer"><span>© 2025 Gudangku</span><span>Dibuat dengan <span className="footer-heart">♥</span> untuk pengelolaan gudang yang lebih baik</span></footer>
      </section>

      {showItemForm && <Modal title="Tambah barang" subtitle="Lengkapi detail barang untuk menyimpannya ke inventaris." onClose={() => setShowItemForm(false)}><ItemForm onSubmit={addItem} onCancel={() => setShowItemForm(false)} /></Modal>}
      {showEmployeeForm && isAdmin && <Modal title="Tambah karyawan" subtitle="Tambahkan anggota baru ke workspace Gudang Utama." onClose={() => { setShowEmployeeForm(false); setEmployeeError(""); }}><EmployeeForm onSubmit={addEmployee} onCancel={() => { setShowEmployeeForm(false); setEmployeeError(""); }} onClearError={() => setEmployeeError("")} error={employeeError} /></Modal>}
      {toast && <div className="toast"><span><Check size={15} /></span>{toast}<button type="button" aria-label="Tutup notifikasi" onClick={() => setToast("")}><X size={15} /></button></div>}
    </main>
  );
}

function LoginScreen({ onSubmit, error }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void; error: string }) {
  return (
    <main className="login-screen">
      <div className="login-decoration decoration-one" /><div className="login-decoration decoration-two" />
      <section className="login-card">
        <a className="brand login-brand" href="#"><span className="brand-mark"><Boxes size={21} strokeWidth={2.2} /></span><span>gudang<span className="brand-light">ku</span></span></a>
        <div className="login-icon"><ShieldCheck size={23} /></div>
        <div className="login-heading"><span className="eyebrow">SELAMAT DATANG KEMBALI</span><h1>Masuk ke akunmu</h1><p>Kelola inventaris dengan lebih mudah dan teratur.</p></div>
        <form className="login-form" onSubmit={onSubmit}>
          <label>Email<input type="email" name="email" placeholder="nama@perusahaan.com" autoComplete="username" required /></label>
          <label>Kata sandi<input type="password" name="password" placeholder="Masukkan kata sandi" autoComplete="current-password" required /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="button button-primary login-submit" type="submit">Masuk ke dashboard <ArrowRight size={16} /></button>
        </form>
        <div className="demo-box"><span className="demo-title"><span className="demo-dot" /> AKUN DEMO</span><div><span>Admin</span><code>admin@gudangku.id</code><code>admin123</code></div><div><span>Staff</span><code>staff@gudangku.id</code><code>staff123</code></div></div>
        <p className="login-terms">Dengan masuk, kamu menyetujui <a href="#" onClick={(event) => event.preventDefault()}>Syarat &amp; Ketentuan</a> kami.</p>
      </section>
      <div className="login-caption"><span>INVENTARIS JADI LEBIH MUDAH</span><span>© 2025 Gudangku</span></div>
    </main>
  );
}

function StatCard({ label, value, detail, icon, tone, trend, alert }: { label: string; value: string; detail: string; icon: React.ReactNode; tone: string; trend?: string; alert?: boolean }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-title">{label}</div><div className="stat-value">{value}<span>{detail}</span></div><div className="stat-bottom">{alert ? <span className="alert-label"><span /> Perlu restok</span> : <span className="trend-label"><TrendingUp size={13} /> {trend}</span>}<span className="stat-period">dari bulan lalu</span></div></article>;
}

function CategoryLegend({ color, name, value }: { color: string; name: string; value: string }) {
  return <div className="category-legend-item"><i className={color} /><span>{name}</span><strong>{value}</strong></div>;
}

function InventoryTable({ items, onDelete }: { items: Item[]; onDelete: (id: number) => void }) {
  return (
    <div className="table-scroll"><table className="inventory-table"><thead><tr><th><span>BARANG</span></th><th><span>KATEGORI</span></th><th><span>SKU</span></th><th><span>JUMLAH STOK</span></th><th><span>TERAKHIR DIPERBARUI</span></th><th><span /></th></tr></thead>
      <tbody>{items.length ? items.map((item, index) => <tr key={item.id}>
        <td><div className="product-cell"><span className={`product-icon product-${index % 4}`}><Package size={17} /></span><strong>{item.name}</strong></div></td>
        <td><span className={`category-tag category-${item.category.toLowerCase().replace(/\s/g, "")}`}>{item.category}</span></td>
        <td><span className="sku">{item.sku}</span></td>
        <td><span className={`stock-value ${item.quantity < 10 ? "stock-low" : ""}`}><span className="stock-dot" />{formatNumber(item.quantity)} <span className="unit">{item.unit}</span></span></td>
        <td className="date-cell">{item.updatedAt}</td>
        <td><button className="row-action" type="button" aria-label={`Hapus ${item.name}`} title="Hapus barang" onClick={() => onDelete(item.id)}><Trash2 size={16} /></button></td>
      </tr>) : <tr><td className="empty-state" colSpan={6}><Search size={20} /><strong>Barang tidak ditemukan</strong><span>Coba kata kunci pencarian lain.</span></td></tr>}</tbody>
    </table></div>
  );
}

function EmployeePanel({ employees, onDelete, onAdd }: { employees: Employee[]; onDelete: (id: number) => void; onAdd: () => void }) {
  return (
    <section className="panel employee-panel">
      <div className="panel-heading inventory-heading"><div><div className="heading-with-count"><h2>Daftar karyawan</h2><span className="count-pill">{employees.length}</span></div><p>Anggota yang memiliki akses ke workspace</p></div><button className="button button-primary" type="button" onClick={onAdd}><Plus size={17} /> Tambah karyawan</button></div>
      <div className="table-scroll"><table className="inventory-table employee-table"><thead><tr><th><span>NAMA KARYAWAN</span></th><th><span>EMAIL</span></th><th><span>ROLE</span></th><th><span>BERGABUNG</span></th><th><span /></th></tr></thead><tbody>
        {employees.map((employee) => <tr key={employee.id}><td><div className="employee-name"><span>{employee.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><strong>{employee.name}</strong></div></td><td className="date-cell">{employee.email}</td><td><span className="category-tag category-elektronik">Staff</span></td><td className="date-cell">{employee.joined}</td><td><button className="row-action" type="button" title="Hapus karyawan" aria-label={`Hapus ${employee.name}`} onClick={() => onDelete(employee.id)}><Trash2 size={16} /></button></td></tr>)}
      </tbody></table></div>
      <div className="employee-note"><UserRound size={15} /> Karyawan baru dapat masuk menggunakan email mereka dan kata sandi awal <strong>staff123</strong>.</div>
    </section>
  );
}

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button type="button" className="modal-close" aria-label="Tutup" onClick={onClose}><X size={18} /></button></div>{children}</section></div>;
}

function ItemForm({ onSubmit, onCancel }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) {
  return <form className="modal-form" onSubmit={onSubmit}><label>Nama barang<input name="name" placeholder="Contoh: Laptop Lenovo ThinkPad" required autoFocus /></label><div className="form-row"><label>SKU<input name="sku" placeholder="ELK-001" required /></label><label>Kategori<select name="category" defaultValue="Elektronik"><option>Elektronik</option><option>Furniture</option><option>Alat Tulis</option><option>Lainnya</option></select></label></div><div className="form-row"><label>Jumlah stok<input name="quantity" type="number" min="0" placeholder="0" required /></label><label>Satuan<select name="unit" defaultValue="unit"><option>unit</option><option>pcs</option><option>rim</option><option>box</option><option>set</option></select></label></div><div className="modal-actions"><button className="button button-outline" type="button" onClick={onCancel}>Batal</button><button className="button button-primary" type="submit"><Plus size={16} /> Simpan barang</button></div></form>;
}

function EmployeeForm({ onSubmit, onCancel, onClearError, error }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void; onClearError: () => void; error: string }) {
  return <form className="modal-form" onSubmit={onSubmit}><label>Nama lengkap<input name="name" placeholder="Contoh: Dinda Putri" required autoFocus /></label><label>Email karyawan<input name="email" type="email" placeholder="nama@perusahaan.com" required onChange={() => { if (error) onClearError(); }} /></label>{error && <p className="form-error">{error}</p>}<p className="form-hint"><ShieldCheck size={15} /> Role karyawan baru adalah <strong>Staff</strong>. Kata sandi awal: <strong>staff123</strong>.</p><div className="modal-actions"><button className="button button-outline" type="button" onClick={onCancel}>Batal</button><button className="button button-primary" type="submit"><Plus size={16} /> Tambah karyawan</button></div></form>;
}
