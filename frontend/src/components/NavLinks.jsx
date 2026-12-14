import { NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Home, Store, Wallet, CalendarClock, Presentation, ClipboardCheck } from "lucide-react";

export const NAV = [
  { to: "/", label: "Home", icon: Home, id: "home" },
  { to: "/marketplace", label: "Marketplace", icon: Store, id: "marketplace" },
  { to: "/wallet", label: "Wallet", icon: Wallet, id: "wallet" },
  { to: "/sessions", label: "My Sessions", icon: CalendarClock, id: "sessions" },
  { to: "/mentor", label: "Mentor Desk", icon: Presentation, id: "mentor" },
  { to: "/exam", label: "Exam Progress", icon: ClipboardCheck, id: "exam" },
];

export const NavLinks = ({ vertical = false, onNavigate, group = "top" }) => {
  const { pathname } = useLocation();
  return (
    <nav className={vertical ? "flex flex-col gap-1" : "flex items-center gap-1"} aria-label="Main">
      {NAV.map(({ to, label, icon: Icon, id }) => {
        const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
        return (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            data-testid={`nav-${group}-${id}`}
            className={`relative flex items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium transition-colors ${
              vertical ? "h-11" : "h-9"
            } ${active ? "text-white" : "text-slate-400 hover:text-slate-100"}`}
          >
            {active && (
              <motion.span
                layoutId={`nav-active-${group}`}
                className="absolute inset-0 rounded-[10px] border border-indigo-400/25 bg-gradient-to-r from-indigo-500/20 to-violet-500/10"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
              />
            )}
            <Icon className={`relative h-4 w-4 ${active ? "text-indigo-300" : ""}`} />
            <span className="relative whitespace-nowrap">{label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
};
