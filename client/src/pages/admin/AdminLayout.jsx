import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { admin as adminApi, auth } from '../../lib/api';
import { LogoMark } from '../../components/Logo';
import { AdminBackdrop, AdminIcon } from './adminTheme';

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

const NAV_ITEMS = [
  { to: '/admin', end: true, label: 'Dashboard', icon: 'dashboard' },
  { to: '/admin/registrations', label: 'Registrations', icon: 'registrations' },
  { to: '/admin/payments', label: 'Payment Verification', icon: 'payments' },
  { to: '/admin/approved', label: 'Approved Registrations', icon: 'approved' },
  { to: '/admin/rejected', label: 'Rejected Registrations', icon: 'rejected' },
  { to: '/admin/events', label: 'Event Management', icon: 'events' },
  { to: '/admin/certificates', label: 'Certificate Management', icon: 'certificates' },
  { to: '/admin/emails', label: 'Email Management', icon: 'emails' },
  { to: '/admin/reports', label: 'Reports', icon: 'reports' },
  { to: '/admin/account', label: 'Admin Settings', icon: 'settings' },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [me, setMe] = useState(null);
  const [checking, setChecking] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    adminApi
      .me()
      .then((r) => {
        if (active) setMe(r.admin);
      })
      .catch(() => {
        auth.clear();
        if (active) setMe(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const out = () => {
      setMe(null);
      navigate('/admin/login', { replace: true });
    };
    window.addEventListener('mm:signed-out', out);
    return () => window.removeEventListener('mm:signed-out', out);
  }, [navigate]);

  if (checking) {
    return (
      <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-midnight text-softwhite" role="status">
        <AdminBackdrop />
        <div className="relative z-10 h-11 w-11">
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-electric/25 border-t-cyan" />
          <span className="absolute inset-2 animate-spin rounded-full border-2 border-neon/25 border-b-vibrant" style={{ animationDirection: 'reverse' }} />
        </div>
        <span className="relative z-10 font-mono text-xs uppercase tracking-[0.25em] text-cyan/80">
          Verifying admin session…
        </span>
      </div>
    );
  }
  if (!me) return <Navigate to="/admin/login" replace />;

  const signOut = async () => {
    await adminApi.logout().catch(() => {});
    auth.clear();
    setMe(null);
    navigate('/admin/login', { replace: true });
  };

  const navLinkClass = ({ isActive }) =>
    `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
      isActive
        ? 'border border-cyan/35 bg-gradient-to-r from-electric/25 via-electric/15 to-neon/15 text-white shadow-[0_0_24px_rgba(32,217,255,0.16)]'
        : 'border border-transparent text-softwhite/75 hover:border-white/10 hover:bg-white/[0.06] hover:text-white'
    } ${collapsed ? 'justify-center px-2.5' : ''}`;

  const SidebarContent = ({ isMobile = false }) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className={`flex items-center border-b border-white/10 px-4 py-4 ${collapsed && !isMobile ? 'justify-center px-2' : 'justify-between'}`}>
        <NavLink to="/admin" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan/30 bg-midnight/90 shadow-[0_0_16px_rgba(57,123,255,0.28)]">
            <LogoMark size={24} />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-extrabold tracking-wide text-white">
                MIND MERGE{' '}
                <span className="bg-gradient-to-r from-[#FF8A00] to-[#F2DCA8] bg-clip-text text-transparent">
                  2K27
                </span>
              </p>
              <p className="truncate font-mono text-[10px] uppercase tracking-[0.22em] text-cyan/85">
                Executive Suite
              </p>
            </div>
          )}
        </NavLink>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar menu"
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-softwhite hover:border-cyan/40 hover:text-white"
          >
            <AdminIcon name="close" className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg border border-white/10 bg-white/5 p-1.5 text-mutedgrey transition hover:border-cyan/40 hover:text-white lg:inline-flex"
          >
            <AdminIcon name={collapsed ? 'expand' : 'collapse'} className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation list */}
      <nav aria-label="Admin sidebar navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            title={collapsed && !isMobile ? item.label : undefined}
            className={navLinkClass}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-gradient-to-b from-cyan to-electric shadow-[0_0_10px_#20D9FF]"
                  />
                )}
                <AdminIcon
                  name={item.icon}
                  className={`h-[18px] w-[18px] transition ${
                    isActive ? 'text-cyan' : 'text-mutedgrey group-hover:text-cyan'
                  }`}
                />
                {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Sidebar footer profile + quick actions */}
      <div className="border-t border-white/10 p-3 space-y-2">
        {(!collapsed || isMobile) && (
          <div className="rounded-xl border border-white/10 bg-midnight/75 px-3 py-2.5">
            <p className="truncate text-xs font-semibold text-white">{me.name}</p>
            <p className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-mutedgrey">
              <span className="truncate">{me.email}</span>
              <span className="shrink-0 rounded-full border border-cyan/30 bg-cyan/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-cyan">
                {me.role}
              </span>
            </p>
          </div>
        )}
        <div className={`flex gap-2 ${collapsed && !isMobile ? 'flex-col items-center' : ''}`}>
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            title="View public website"
            className={`btn-admin-ghost ${collapsed && !isMobile ? 'w-10 px-0' : 'flex-1'}`}
          >
            <AdminIcon name="external" className="h-4 w-4 text-cyan" />
            {(!collapsed || isMobile) && <span>Live Site</span>}
          </a>
          <button
            type="button"
            onClick={signOut}
            title="Sign out"
            className={`btn-admin-ghost hover:!border-rose-400/50 hover:!bg-rose-500/15 hover:!text-rose-200 ${
              collapsed && !isMobile ? 'w-10 px-0' : ''
            }`}
          >
            <AdminIcon name="logout" className="h-4 w-4 text-rose-300" />
            {(!collapsed || isMobile) && <span>Sign out</span>}
          </button>
        </div>
      </div>
    </div>
  );

  const currentNav = NAV_ITEMS.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));

  return (
    <Ctx.Provider value={{ me }}>
      <div className="fixed inset-0 z-[60] flex overflow-hidden bg-midnight text-white">
        <AdminBackdrop />

        {/* Desktop collapsible sidebar */}
        <aside
          aria-label="Sidebar"
          className={`relative z-10 hidden shrink-0 flex-col border-r border-white/10 bg-[#0A0F24]/90 backdrop-blur-2xl transition-all duration-300 lg:flex ${
            collapsed ? 'w-[76px]' : 'w-[268px]'
          }`}
        >
          <SidebarContent />
        </aside>

        {/* Mobile slide-over drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside
              aria-label="Mobile navigation drawer"
              className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-white/15 bg-[#0A0F24]/95 shadow-2xl backdrop-blur-2xl"
            >
              <SidebarContent isMobile />
            </aside>
          </div>
        )}

        {/* Main workspace column */}
        <div className="relative z-20 flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0A0F24]/75 px-4 py-3 backdrop-blur-xl sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-softwhite hover:border-cyan/45 hover:text-white lg:hidden"
              >
                <AdminIcon name="menu" className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan/80">
                  Mind Merge 2K27 · Admin Portal
                </p>
                <p className="truncate font-display text-sm font-bold text-white sm:text-base">
                  {currentNav?.label || 'Admin Control'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-softwhite sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                <span className="font-medium text-white">{me.name}</span>
                <span className="font-mono text-[10px] uppercase text-cyan">({me.role})</span>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="btn-admin-ghost lg:hidden"
              >
                Sign out
              </button>
            </div>
          </header>

          <main className="admin-scroll flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1440px]">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </Ctx.Provider>
  );
}
