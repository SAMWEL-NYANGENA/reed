import { useState, type ReactNode } from "react";
import { Outlet, NavLink, Navigate } from "react-router-dom";
import { Menu, X, Bell } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

const MOBILE_NAV: Record<Exclude<UserRole, null>, { label: string; path: string }[]> = {
  worker: [
    { label: "Home", path: "/worker" },
    { label: "My Profile", path: "/worker/profile" },
    { label: "Documents", path: "/worker/documents" },
    { label: "Marketplace", path: "/worker/marketplace" },
    { label: "Messages", path: "/worker/messages" },
  ],
  employer: [
    { label: "Browse Workers", path: "/employer" },
    { label: "Saved", path: "/employer/saved" },
    { label: "Messages", path: "/employer/messages" },
    { label: "Account & Verification", path: "/employer/account" },
  ],
  admin: [
    { label: "Overview", path: "/admin" },
    { label: "Verifications", path: "/admin/verifications" },
    { label: "All Workers", path: "/admin/workers" },
    { label: "Payouts", path: "/admin/payouts" },
    { label: "Settings", path: "/admin/settings" },
  ],
};

interface DashboardLayoutProps {
  allowedRoles: Exclude<UserRole, null>[];
}

export function DashboardLayout({ allowedRoles }: DashboardLayoutProps) {
  const { session, userRole, isLoading } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
      </div>
    );
  }

  if (!session || !userRole) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(userRole)) {
    return <Navigate to={`/${userRole}`} replace />;
  }

  const navItems = MOBILE_NAV[userRole];

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-slate-100 bg-white px-4 py-3 sm:px-5 sm:py-4 lg:px-8">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden flex items-center justify-center h-10 w-10 rounded-xl text-slate-600 hover:bg-slate-50"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden lg:block" />
          <button className="relative flex items-center justify-center h-10 w-10 rounded-xl text-slate-500 hover:bg-slate-50">
            <Bell className="h-5 w-5" />
            <span className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
          </button>
        </header>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
            <div className="absolute left-0 top-0 h-full w-72 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500 flex items-center justify-center text-white font-bold text-sm">
                    R
                  </div>
                  <span className="font-display font-semibold text-slate-900">ReedSay</span>
                </div>
                <button onClick={() => setMobileOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex flex-col gap-1">
                {navItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "rounded-2xl px-4 py-3 text-sm font-medium",
                        isActive ? "bg-emerald-50 text-emerald-700" : "text-slate-500 hover:bg-slate-50"
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-5 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        {description && <p className="text-sm text-slate-500 mt-1">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </div>
  );
}
