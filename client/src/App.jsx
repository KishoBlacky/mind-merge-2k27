import { Outlet, Route, Routes, useLocation, Link } from 'react-router-dom';
import { useEffect } from 'react';
import Background from './components/Background';
import CinematicIntro from './components/CinematicIntro';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import About from './pages/About';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import Register from './pages/Register';
import PaymentStatus from './pages/PaymentStatus';
import Contact from './pages/Contact';
import AdminLayout from './pages/admin/AdminLayout';
import Login from './pages/admin/Login';
import ResetPassword from './pages/admin/ResetPassword';
import Overview from './pages/admin/Overview';
import Registrations from './pages/admin/Registrations';
import Payments from './pages/admin/Payments';
import EventsAdmin from './pages/admin/EventsAdmin';
import CertificateManagement from './pages/admin/CertificateManagement';
import EmailManagement from './pages/admin/EmailManagement';
import Reports from './pages/admin/Reports';
import Account from './pages/admin/Account';

function PublicLayout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="relative min-h-screen">
      <CinematicIntro active={pathname === '/'} />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-lime focus:px-4 focus:py-2 focus:text-night">Skip to content</a>
      <Background />
      <Navbar />
      <div id="main" tabIndex={-1}><Outlet /></div>
      <Footer />
    </div>
  );
}

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-4xl font-extrabold">Page not found</h1>
      <p className="mt-2 text-white/75">The page you are looking for does not exist.</p>
      <Link to="/" className="btn btn-primary mt-6">Go to the home page</Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:slug" element={<EventDetail />} />
        <Route path="/register" element={<Register />} />
        <Route path="/status" element={<PaymentStatus />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/admin/login" element={<Login />} />
      <Route path="/admin/reset-password" element={<ResetPassword />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Overview />} />
        <Route path="registrations" element={<Registrations />} />
        <Route path="payments" element={<Payments />} />
        <Route
          path="approved"
          element={
            <Payments
              fixedStatus="APPROVED"
              eyebrow="Verified Participants"
              title="Approved Registrations"
            />
          }
        />
        <Route
          path="rejected"
          element={
            <Payments
              fixedStatus="REJECTED"
              eyebrow="Declined & Flagged"
              title="Rejected Registrations"
            />
          }
        />
        <Route path="events" element={<EventsAdmin />} />
        <Route path="certificates" element={<CertificateManagement />} />
        <Route path="emails" element={<EmailManagement />} />
        <Route path="reports" element={<Reports />} />
        <Route path="account" element={<Account />} />
      </Route>
    </Routes>
  );
}
