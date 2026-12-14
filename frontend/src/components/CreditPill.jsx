import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Coins } from "lucide-react";
import { useMember } from "@/context/MemberContext";
import { AnimatedNumber } from "@/components/AnimatedNumber";

export const CreditPill = () => {
  const { current } = useMember();
  const balance = current?.balance ?? 0;
  const prev = useRef(null);
  const [delta, setDelta] = useState(null);

  useEffect(() => {
    if (prev.current !== null && current && prev.current.id === current.id && prev.current.balance !== balance) {
      setDelta(balance - prev.current.balance);
      const t = setTimeout(() => setDelta(null), 1600);
      prev.current = { id: current.id, balance };
      return () => clearTimeout(t);
    }
    prev.current = current ? { id: current.id, balance } : null;
    return undefined;
  }, [balance, current]);

  return (
    <div className="relative" data-testid="credit-pill">
      <div className="flex h-10 items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 text-sm font-semibold text-indigo-100">
        <Coins className="h-4 w-4 text-indigo-300" />
        <AnimatedNumber value={balance} testId="credit-pill-balance" />
        <span className="hidden text-xs font-medium text-indigo-300/80 sm:inline">credits</span>
      </div>
      <AnimatePresence>
        {delta !== null && (
          <motion.span
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 22 }}
            exit={{ opacity: 0 }}
            className={`tnum absolute left-1/2 top-full -translate-x-1/2 text-xs font-bold ${delta > 0 ? "text-emerald-300" : "text-rose-300"}`}
          >
            {delta > 0 ? `+${delta}` : delta}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
};
