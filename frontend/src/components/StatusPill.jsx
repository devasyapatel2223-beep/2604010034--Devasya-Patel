import { motion } from "framer-motion";

const MAP = {
  BOOKED: ["Booked", "bg-sky-500/10 text-sky-300 ring-sky-400/30", "bg-sky-400"],
  COMPLETED: ["Completed", "bg-emerald-500/10 text-emerald-300 ring-emerald-400/30", "bg-emerald-400"],
  CANCELLED: ["Cancelled", "bg-rose-500/10 text-rose-300 ring-rose-400/30", "bg-rose-400"],
  OPEN: ["Available", "bg-emerald-500/10 text-emerald-300 ring-emerald-400/30", "bg-emerald-400"],
  FULL: ["Fully Booked", "bg-amber-500/10 text-amber-300 ring-amber-400/30", "bg-amber-400"],
  BOOKING: ["Booking", "bg-indigo-500/10 text-indigo-300 ring-indigo-400/30", "bg-indigo-400"],
  REFUND: ["Refund", "bg-sky-500/10 text-sky-300 ring-sky-400/30", "bg-sky-400"],
  EARNING: ["Earning", "bg-emerald-500/10 text-emerald-300 ring-emerald-400/30", "bg-emerald-400"],
};

export const StatusPill = ({ status, testId }) => {
  const [label, cls, dot] = MAP[status] || [status, "bg-white/5 text-slate-300 ring-white/10", "bg-slate-400"];
  return (
    <motion.span
      key={status}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 26 }}
      data-testid={testId}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </motion.span>
  );
};
