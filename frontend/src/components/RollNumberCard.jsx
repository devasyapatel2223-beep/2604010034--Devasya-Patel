import { motion } from "framer-motion";
import { BadgeCheck, GraduationCap } from "lucide-react";
import { ROLL_NUMBER } from "@/lib/format";

export const RollNumberCard = ({ compact = false, testId = "roll-number-card" }) => (
  <motion.div
    initial={{ opacity: 0, y: 18, scale: 0.97 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ duration: 0.7, delay: compact ? 0.1 : 0.45, ease: [0.16, 1, 0.3, 1] }}
    data-testid={testId}
    className={`shimmer relative rounded-2xl p-[1px] ${compact ? "" : "shadow-[0_30px_80px_-30px_rgba(99,102,241,0.7)]"}`}
    style={{ background: "linear-gradient(135deg, rgba(96,165,250,0.8), rgba(99,102,241,0.6), rgba(167,139,250,0.85))" }}
  >
    <div className={`relative h-full rounded-[15px] bg-[#0d1224]/95 ${compact ? "p-4" : "p-6 sm:p-7"}`}>
      <div className={`flex justify-between gap-2 ${compact ? "flex-col items-start" : "items-center"}`}>
        <span className="flex items-center gap-2 whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-200">
          <GraduationCap className="h-4 w-4 text-indigo-300" /> STUDENT ROLL NUMBER
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
          <BadgeCheck className="h-3 w-3" /> Verified
        </span>
      </div>
      <p
        data-testid={`${testId}-value`}
        className={`gradient-text tnum font-extrabold tracking-[0.06em] ${compact ? "mt-2 text-2xl" : "mt-3 text-4xl sm:text-5xl"}`}
      >
        {ROLL_NUMBER}
      </p>
      {!compact && (
        <p className="mt-3 text-sm text-slate-400">SkillSwap · Peer Skill Exchange & Time-Credit Platform — exam submission</p>
      )}
    </div>
  </motion.div>
);
