import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarClock, CheckCircle2, Loader2, Presentation } from "lucide-react";
import { toast } from "sonner";
import { Page, EmptyState, Skeletons } from "@/components/Page";
import { StatusPill } from "@/components/StatusPill";
import { OfferForm } from "@/components/OfferForm";
import { Avatar } from "@/components/MemberSwitcher";
import { api, errMsg } from "@/lib/api";
import { fmtDateTime, hasStarted } from "@/lib/format";
import { useMember } from "@/context/MemberContext";

const BookingRow = ({ b, onComplete, busy, justDone }) => {
  const started = hasStarted(b.start);
  return (
    <motion.div layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, backgroundColor: justDone ? "rgba(16,185,129,0.12)" : "rgba(0,0,0,0)" }} transition={{ duration: 0.4 }} className="relative flex flex-wrap items-center gap-4 border-b border-white/[0.05] px-4 py-3.5 last:border-0" data-testid={`mentor-booking-${b.id}`}>
      <div className="w-full min-w-0 sm:w-auto sm:flex-1">
        <p className="text-sm font-semibold text-white">{b.offer_title}</p>
        <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-400"><Avatar name={b.learner_name} size="h-5 w-5 text-[9px]" />{b.learner_name} · <span className="tnum">{b.id}</span></p>
      </div>
      <p className="tnum whitespace-nowrap text-sm text-slate-300" data-testid={`mentor-booking-start-${b.id}`}>{fmtDateTime(b.start)}</p>
      <p className="tnum w-14 text-right text-sm font-semibold text-slate-200">{b.cost} cr</p>
      <StatusPill status={b.status} testId={`mentor-booking-status-${b.id}`} />
      <div className="w-full sm:w-[150px] sm:text-right">
        {b.status === "BOOKED" && (
          <button type="button" className="btn-primary h-9 w-full sm:w-auto" disabled={!started || busy} onClick={() => onComplete(b)} data-testid={`mentor-complete-${b.id}`} title={started ? "Mark as completed" : "Available once the session starts"}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} {started ? "Complete" : "Not started"}
          </button>
        )}
      </div>
      <AnimatePresence>
        {justDone && (
          <motion.span initial={{ opacity: 0, y: 0 }} animate={{ opacity: 1, y: -18 }} exit={{ opacity: 0 }} className="tnum absolute right-6 top-1 text-sm font-bold text-emerald-300">+{b.cost} credits</motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const MyOffers = ({ offers }) => (
  <div className="panel p-5" data-testid="mentor-offers">
    <p className="mb-3 font-semibold text-white">Your offers</p>
    {offers.length === 0 ? <p className="text-sm text-slate-500">You haven't published an offer yet.</p> : (
      <ul className="space-y-2">
        {offers.map((o) => (
          <li key={o.id} className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.03] px-3 py-2 text-sm" data-testid={`mentor-offer-${o.id}`}>
            <span className="min-w-0 truncate text-slate-200">{o.title}</span>
            {o.fully_booked ? <StatusPill status="FULL" /> : <span className="tnum shrink-0 text-xs text-slate-400">{o.open_slots} open</span>}
          </li>
        ))}
      </ul>
    )}
  </div>
);

export default function MentorDesk() {
  const { current, version, refresh } = useMember();
  const [rows, setRows] = useState(null);
  const [offers, setOffers] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [doneId, setDoneId] = useState(null);

  useEffect(() => {
    if (!current) return;
    api.get(`/members/${current.id}/mentor-bookings`).then((r) => setRows(r.data));
    api.get(`/members/${current.id}/offers`).then((r) => setOffers(r.data));
  }, [current?.id, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const complete = async (b) => {
    setBusyId(b.id);
    try {
      await api.post(`/bookings/${b.id}/complete`, { member_id: current.id });
      setDoneId(b.id);
      setTimeout(() => setDoneId(null), 1800);
      toast.success(`Earned +${b.cost} credits`, { description: `${b.offer_title} with ${b.learner_name} completed` });
      refresh();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Page testId="mentor-page" eyebrow="Mentor Desk" title="Teach and earn credits" subtitle="Publish offers with future slots. Complete sessions after they start — credits arrive only on completion.">
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <div className="space-y-6">
          <OfferForm onCreated={refresh} />
          <MyOffers offers={offers} />
        </div>
        <div className="panel min-w-0 self-start overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
            <p className="flex items-center gap-2 font-semibold text-white"><CalendarClock className="h-4 w-4 text-indigo-300" /> Bookings of your offers</p>
            <span className="text-xs text-slate-400">Sorted by start time</span>
          </div>
          {!rows ? <div className="space-y-2 p-4"><Skeletons count={3} className="h-14" /></div> : rows.length === 0 ? (
            <div className="p-4"><EmptyState icon={Presentation} testId="mentor-empty" title="No bookings yet" text="When learners book your slots they appear here, earliest first." /></div>
          ) : (
            <div data-testid="mentor-bookings-list">{rows.map((b) => <BookingRow key={b.id} b={b} onComplete={complete} busy={busyId === b.id} justDone={doneId === b.id} />)}</div>
          )}
        </div>
      </div>
    </Page>
  );
}
