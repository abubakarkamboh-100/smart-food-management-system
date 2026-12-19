import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import { useAuth } from '../../contexts/AuthContext';

const roleLinks = [
  { label: 'Food Provider', path: '/dashboard/provider' },
  { label: 'NGO / Charity', path: '/dashboard/ngo' },
  { label: 'Volunteer', path: '/dashboard/volunteer' },
  { label: 'Admin', path: '/dashboard/admin' },
];

export default function DashboardLayout({
  roleTitle,
  roleSubtitle,
  navItems,
  currentRolePath,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const { user, logout, isAuthenticated } = useAuth();

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-white border-r border-dark-green/10">
      <div>
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-dark-green/10 px-5">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <BrandLogo variant="icon" className="h-9 w-9 shrink-0" />
            <div className="leading-tight min-w-0">
              <span className="block truncate font-heading text-sm font-bold text-dark-green">
                Smart Food
              </span>
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-primary">
                {roleTitle}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-dark-green/60 hover:bg-light-green lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="p-4 space-y-1" aria-label={`${roleTitle} navigation`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-dark-green/80 hover:bg-light-green/70 hover:text-primary'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Back to Site */}
      <div className="border-t border-dark-green/10 p-4">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-xl border border-dark-green/15 bg-cream/60 px-3.5 py-2.5 text-xs font-semibold text-dark-green hover:bg-light-green hover:text-primary transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Public Website
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-cream text-dark-green">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-dark-green/40 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full shadow-card">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-dark-green/10 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-dark-green hover:bg-light-green lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-heading text-base font-bold text-dark-green sm:text-lg">
                {roleTitle} Dashboard
              </h1>
              {roleSubtitle && (
                <p className="hidden text-xs text-dark-green/65 sm:block">{roleSubtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full bg-light-green px-3 py-1 text-xs font-semibold text-primary md:inline-flex">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Account workspace
            </span>
            {isAuthenticated && user ? (
              <div className="flex items-center gap-2.5">
                <span className="hidden text-xs font-medium text-dark-green/80 sm:inline">
                  {user.full_name}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-dark-green/15 bg-cream/60 px-3 py-1.5 text-xs font-semibold text-dark-green hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            ) : (
              <>
                <label htmlFor="role-switcher" className="sr-only">
                  Switch Dashboard Role
                </label>
                <select
                  id="role-switcher"
                  value={currentRolePath}
                  onChange={(e) => navigate(e.target.value)}
                  className="rounded-xl border border-dark-green/15 bg-cream/60 px-3 py-1.5 text-xs sm:text-sm font-medium text-dark-green focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {roleLinks.map((r) => (
                    <option key={r.path} value={r.path}>
                      Role: {r.label}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Link className="inline-block mb-4 text-primary font-bold" to="/insights">Insights · Forecasting, storage and tracking →</Link>
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
