import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Wordmark } from "@/components/Logo";
import { NavLinks } from "@/components/NavLinks";
import { MemberSwitcher, Avatar } from "@/components/MemberSwitcher";
import { CreditPill } from "@/components/CreditPill";
import { RollNumberCard } from "@/components/RollNumberCard";
import { useMember } from "@/context/MemberContext";

const MobileMenu = () => {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger data-testid="mobile-menu-button" className="btn-ghost h-10 w-10 px-0 lg:hidden" aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </SheetTrigger>
      <SheetContent side="left" className="w-[290px] border-white/10 bg-[#0d1322] p-5 text-slate-100">
        <SheetTitle className="mb-6"><Wordmark /></SheetTitle>
        <NavLinks vertical group="mobile" onNavigate={() => setOpen(false)} />
        <div className="mt-6"><RollNumberCard compact testId="mobile-roll-number" /></div>
      </SheetContent>
    </Sheet>
  );
};

export const TopBar = () => {
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  return (
    <header className="glass sticky top-0 z-40 border-b border-white/[0.06]">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6">
        <MobileMenu />
        <Link to="/" data-testid="brand-home-link" className={isHome ? "" : "lg:hidden"}><Wordmark /></Link>
        {isHome && <div className="ml-6 hidden lg:block"><NavLinks group="top" /></div>}
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <CreditPill />
          <MemberSwitcher />
        </div>
      </div>
    </header>
  );
};

export const Sidebar = () => {
  const { current } = useMember();
  return (
    <motion.aside
      initial={{ x: -24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      data-testid="dashboard-sidebar"
      className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-white/[0.06] bg-[#0d1322]/80 p-5 lg:flex"
    >
      <Link to="/" className="mb-8 px-1" data-testid="sidebar-brand-link"><Wordmark /></Link>
      <NavLinks vertical group="side" />
      <div className="mt-auto space-y-3">
        {current && (
          <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] p-3" data-testid="sidebar-profile">
            <Avatar name={current.name} size="h-9 w-9 text-xs" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{current.name}</p>
              <p className="truncate text-xs text-slate-400">{current.headline}</p>
            </div>
          </div>
        )}
        <RollNumberCard compact testId="sidebar-roll-number" />
      </div>
    </motion.aside>
  );
};
