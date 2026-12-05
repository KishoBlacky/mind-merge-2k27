import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { admin as adminApi, auth } from '../../lib/api';
import { LogoMark } from '../../components/Logo';

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

export default function AdminLayout() {
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  const [checking, setChecking] = useState(true);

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
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-paper text-slate-600" role="status">
        Checking your session…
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
  const tab = ({ isActive }) =>
    `rounded-lg px-3.5 py-2 text-sm font-semibold transition ${isActive ? 'bg-royal text-white' : 'text-slate-600 hover:bg-slate-200'}`;

  return (
    <Ctx.Provider value={{ me }}>
      <div className="fixed inset-0 z-[60] overflow-auto bg-paper text-slate-900">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3">
            <span className="flex items-center gap-2 font-extrabold text-royal">
              <LogoMark size={28} /> Mind Merge 2K27 admin
            </span>
            <nav aria-label="Admin" className="flex flex-1 flex-wrap gap-1 sm:ml-4">
              <NavLink to="/admin" end className={tab}>Overview</NavLink>
              <NavLink to="/admin/registrations" className={tab}>Registrations</NavLink>
              <NavLink to="/admin/payments" className={tab}>Payments</NavLink>
              <NavLink to="/admin/events" className={tab}>Events</NavLink>
              <NavLink to="/admin/account" className={tab}>Account</NavLink>
            </nav>
            <a href="/" className="text-sm text-slate-500 hover:text-slate-900" target="_blank" rel="noreferrer">View site</a>
            <span className="text-sm text-slate-500">{me.name} ({me.role})</span>
            <button type="button" onClick={signOut} className="btn btn-outline-dark btn-sm">Sign out</button>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6">
          <Outlet />
        </main>
      </div>
    </Ctx.Provider>
  );
}
