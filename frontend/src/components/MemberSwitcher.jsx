import { motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMember } from "@/context/MemberContext";
import { initials, ROLL_NUMBER } from "@/lib/format";
import { toast } from "sonner";

export const Avatar = ({ name, size = "h-8 w-8 text-xs" }) => (
  <span className={`${size} inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-500 font-bold text-white`}>
    {initials(name)}
  </span>
);

export const MemberSwitcher = () => {
  const { members, current, setCurrentId } = useMember();
  if (!current) return <div className="skeleton h-10 w-40 rounded-[10px]" />;
  const pick = (m) => {
    setCurrentId(m.id);
    toast(`Now acting as ${m.name}`, { description: `${m.balance} credits available` });
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-testid="member-switcher-trigger"
        className="flex h-10 items-center gap-2 rounded-[10px] border border-white/10 bg-white/[0.04] pl-1.5 pr-2.5 text-sm text-slate-100 outline-none transition-colors hover:bg-white/[0.08] focus-visible:ring-2 focus-visible:ring-indigo-400"
        aria-label="Switch demo member"
      >
        <Avatar name={current.name} />
        <span className="hidden max-w-[120px] truncate font-medium sm:block" data-testid="current-member-name">{current.name}</span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 border-white/10 bg-[#111827] text-slate-100">
        <DropdownMenuLabel className="text-xs font-medium text-slate-400">Demo members · no login needed</DropdownMenuLabel>
        {members.map((m, i) => (
          <DropdownMenuItem key={m.id} onSelect={() => pick(m)} data-testid={`member-option-${m.id}`} className="cursor-pointer gap-3 py-2 focus:bg-white/[0.06]">
            <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex w-full items-center gap-3">
              <Avatar name={m.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{m.name}</span>
                <span className="block truncate text-xs text-slate-400">{m.headline}</span>
              </span>
              <span className="tnum text-xs font-semibold text-indigo-300">{m.balance} cr</span>
              {m.id === current.id && <Check className="h-4 w-4 text-indigo-300" />}
            </motion.span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator className="bg-white/10" />
        <div className="px-2 py-1.5 text-[11px] text-slate-400">
          STUDENT ROLL NUMBER <span className="gradient-text tnum font-bold">{ROLL_NUMBER}</span>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
