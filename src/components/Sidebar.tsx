import { NavLink } from "react-router-dom";
import {
  Home,
  UserCircle,
  FileText,
  Search,
  Heart,
  MessageSquare,
  Users,
  ShieldCheck,
  Settings,
  HandCoins,
  Briefcase,
  Handshake,
  Store,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

const WORKER_NAV: NavItem[] = [
  { label: "Home", path: "/worker", icon: Home },
  { label: "My Profile", path: "/worker/profile", icon: UserCircle },
  { label: "Documents", path: "/worker/documents", icon: FileText },
  { label: "Marketplace", path: "/worker/marketplace", icon: Store },
  { label: "Messages", path: "/worker/messages", icon: MessageSquare },
];

const EMPLOYER_NAV: NavItem[] = [
  { label: "Browse Workers", path: "/employer", icon: Search },
  { label: "Saved", path: "/employer/saved", icon: Heart },
  { label: "Messages", path: "/employer/messages", icon: MessageSquare },
  { label: "Account & Verification", path: "/employer/account", icon: ShieldCheck },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Overview", path: "/admin", icon: Home },
  { label: "Hires", path: "/admin/hires", icon: Handshake },
  { label: "Verifications", path: "/admin/verifications", icon: ShieldCheck },
  { label: "Workers", path: "/admin/workers", icon: Users },
  { label: "Employers", path: "/admin/employers", icon: Briefcase },
  { label: "Payments", path: "/admin/payouts", icon: HandCoins },
  { label: "Settings", path: "/admin/settings", icon: Settings },
];


export function Sidebar() {
  const { userRole, profile, signOut } = useAuth();

  const items = userRole === "worker" ? WORKER_NAV : userRole === "employer" ? EMPLOYER_NAV : ADMIN_NAV;

  return (
    <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 border-r border-slate-100 bg-white px-5 py-8">
      <div className="flex items-center gap-2 px-2 mb-10">
        <div className="h-9 w-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white font-bold text-sm">
          R
        </div>
        <span className="font-display font-semibold text-slate-900 text-lg">ReedSay</span>
      </div>

      <nav className="flex-1 flex flex-col gap-1">
        {items.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/worker" || path === "/employer" || path === "/admin"}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-colors",
                isActive ? "bg-emerald-50 text-emerald-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              )
            }
          >
            <Icon className="h-4.5 w-4.5" />
            {label}
          </NavLink>
        ))}
      </nav>

      {profile && (
        <button
          onClick={() => void signOut()}
          className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3.5 py-3 mt-4 text-left hover:bg-slate-100 transition-colors"
          title="Sign out"
        >
          <div className="h-9 w-9 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-semibold shrink-0">
            {profile.full_name
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-800 truncate">{profile.full_name}</p>
            <p className="text-xs text-slate-400 capitalize">{profile.role} · Sign out</p>
          </div>
        </button>
      )}
    </aside>
  );
}
