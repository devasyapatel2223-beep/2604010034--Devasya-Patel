import { motion } from "framer-motion";
import { Clock, Coins, CalendarDays } from "lucide-react";
import { StatusPill } from "@/components/StatusPill";
import { RatingStars } from "@/components/RatingStars";
import { Avatar } from "@/components/MemberSwitcher";

const CAT_TINT = {
  Programming: "from-blue-500/25", Design: "from-violet-500/25", "Data Science": "from-cyan-500/25",
  Languages: "from-sky-500/25", Music: "from-fuchsia-500/20", Business: "from-indigo-500/25",
};

export const SkillCard = ({ offer, isOwn, onBook, index }) => {
  const blocked = isOwn || offer.fully_booked;
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.18 } }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.035, 0.3), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -6 }}
      data-testid={`skill-card-${offer.id}`}
      className="panel group relative flex flex-col overflow-hidden p-5 transition-shadow duration-300 hover:shadow-[0_24px_60px_-28px_rgba(99,102,241,0.75)]"
    >
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${CAT_TINT[offer.category] || "from-indigo-500/20"} to-transparent opacity-60 transition-opacity group-hover:opacity-100`} />
      <div className="relative flex items-center justify-between gap-2">
        <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-xs font-medium text-slate-200">{offer.category}</span>
        {offer.fully_booked ? <StatusPill status="FULL" testId={`fully-booked-${offer.id}`} /> : <span className="text-xs font-medium text-slate-400">{offer.level}</span>}
      </div>
      <h3 className="relative mt-4 text-[17px] font-semibold leading-snug text-white" data-testid={`skill-title-${offer.id}`}>{offer.title}</h3>
      <p className="relative mt-1.5 line-clamp-2 text-sm text-slate-400">{offer.description}</p>
      <div className="relative mt-4 flex items-center gap-2.5">
        <Avatar name={offer.mentor_name} size="h-7 w-7 text-[10px]" />
        <span className="text-sm text-slate-200" data-testid={`skill-mentor-${offer.id}`}>{offer.mentor_name}</span>
        {isOwn && <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-300">Your offer</span>}
      </div>
      <div className="relative mt-3 flex items-center gap-2 text-xs text-slate-400">
        <RatingStars value={offer.rating_avg} size="h-3.5 w-3.5" testId={`skill-rating-${offer.id}`} />
        <span className="tnum font-semibold text-slate-200">{offer.rating_avg ? offer.rating_avg.toFixed(1) : "New"}</span>
        <span>({offer.rating_count})</span>
        {offer.fully_booked && <span className="ml-auto">{offer.level}</span>}
      </div>
      <div className="relative mt-5 flex items-center gap-4 border-t border-white/[0.06] pt-4 text-xs text-slate-400">
        <span className="flex items-center gap-1"><Coins className="h-3.5 w-3.5 text-indigo-300" /><b className="tnum text-sm text-white" data-testid={`skill-cost-${offer.id}`}>{offer.cost}</b> cr</span>
        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{offer.duration} min</span>
        <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /><span className="tnum">{offer.open_slots}</span> open</span>
      </div>
      <button
        type="button"
        onClick={() => onBook(offer)}
        disabled={blocked}
        data-testid={`book-button-${offer.id}`}
        className="btn-primary relative mt-4 w-full"
      >
        {isOwn ? "You can't book your own offer" : offer.fully_booked ? "Fully Booked" : "Book a session"}
      </button>
    </motion.article>
  );
};
