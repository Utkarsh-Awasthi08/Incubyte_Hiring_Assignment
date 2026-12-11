import { CalendarDays, LogOut, Menu, ShieldCheck, Ticket, X } from 'lucide-react';
import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Navbar: React.FC = () => {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <NavLink
            to="/events"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
              <Ticket className="h-5 w-5" />
            </span>
            <span>StagePass</span>
          </NavLink>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary Navigation">
            <NavLink to="/events" className={navLinkClass}>
              <CalendarDays className="h-4 w-4" />
              Upcoming Events
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              <Ticket className="h-4 w-4" />
              My Bookings
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                <ShieldCheck className="h-4 w-4" />
                Admin Panel
              </NavLink>
            )}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user && (
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
              <span className="font-semibold text-slate-900">{user.name}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase ${
                  isAdmin
                    ? 'bg-violet-100 text-violet-700'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {user.role}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
            <NavLink
              to="/events"
              className={navLinkClass}
              onClick={() => setMobileMenuOpen(false)}
            >
              <CalendarDays className="h-4 w-4" />
              Upcoming Events
            </NavLink>
            <NavLink
              to="/bookings"
              className={navLinkClass}
              onClick={() => setMobileMenuOpen(false)}
            >
              <Ticket className="h-4 w-4" />
              My Bookings
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/admin"
                className={navLinkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Panel
              </NavLink>
            )}
          </nav>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
            {user && (
              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-900">{user.name}</span> ({user.role})
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
