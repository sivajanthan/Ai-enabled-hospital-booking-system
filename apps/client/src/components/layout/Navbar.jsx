import { useState } from 'react';
import {
  Activity,
  CalendarCheck,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  ShieldAlert,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Navbar({ activePage, setActivePage, onOpenAuth, onOpenChat }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { id: 'home', label: 'Find Doctors', icon: Activity },
    ...(isAuthenticated && !isAdmin
      ? [{ id: 'appointments', label: 'My Bookings', icon: CalendarCheck }]
      : []),
    ...(isAdmin ? [{ id: 'admin', label: 'Admin Console', icon: LayoutDashboard }] : []),
  ];

  const handleNav = (id) => {
    setActivePage(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/70 bg-white/75 backdrop-blur-xl">
      {/* Subtle clinical emergency notice strip */}
      <div className="bg-slate-900 px-4 py-1.5 text-center text-[11px] sm:text-xs text-slate-200">
        <span className="inline-flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 text-rose-400 shrink-0" />
          <span>
            Medical emergency? Call <strong className="text-white">911 / 1990</strong> immediately.
            Online booking &amp; AI Concierge are for non-emergency appointments.
          </span>
        </span>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-left group cursor-pointer"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-sky-600 text-white shadow-md shadow-teal-500/25 transition-transform group-hover:scale-105">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-lg font-extrabold tracking-tight text-slate-900 leading-none">
              Aura<span className="text-teal-600">Care</span>
            </div>
            <div className="text-[11px] font-medium text-slate-500">AI Smart Hospital Portal</div>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-700 ring-1 ring-teal-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          <button
            onClick={onOpenChat}
            className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/80 px-3.5 py-2 text-sm font-semibold text-teal-700 transition hover:bg-teal-100 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            AI Concierge
          </button>

          {isAuthenticated ? (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="flex items-center gap-2 rounded-xl bg-slate-100/90 px-3 py-1.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                  {user.fullName?.charAt(0)?.toUpperCase() || <User className="h-3.5 w-3.5" />}
                </div>
                <div className="leading-tight">
                  <div className="text-xs font-semibold text-slate-800 max-w-[120px] truncate">
                    {user.fullName}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                    {user.role}
                  </div>
                </div>
              </div>
              <button
                onClick={async () => {
                  await logout();
                  setActivePage('home');
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          ) : (
            <button
              onClick={() => onOpenAuth('login')}
              className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              Sign In / Admin
            </button>
          )}
        </div>

        {/* Mobile Hamburger */}
        <button
          onClick={() => setMobileOpen((prev) => !prev)}
          className="flex md:hidden h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium ${
                  activePage === item.id ? 'bg-teal-50 text-teal-700' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
          <button
            onClick={() => {
              setMobileOpen(false);
              onOpenChat();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-700"
          >
            <Sparkles className="h-4 w-4" />
            Open AI Concierge
          </button>
          <div className="pt-2 border-t border-slate-100">
            {isAuthenticated ? (
              <button
                onClick={async () => {
                  await logout();
                  setMobileOpen(false);
                  setActivePage('home');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-600"
              >
                <LogOut className="h-4 w-4" />
                Sign Out ({user.fullName})
              </button>
            ) : (
              <button
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('login');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
              >
                <LogIn className="h-4 w-4" />
                Sign In / Admin Login
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
