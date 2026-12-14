import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarX, Clock, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Page, EmptyState, Skeletons } from "@/components/Page";
import { StatusPill } from "@/components/StatusPill";
import { RatingStars } from "@/components/RatingStars";
import { CancelModal } from "@/components/CancelModal";
import { api, errMsg } from "@/lib/api";
import { fmtDateTime, hasStarted } from "@/lib/format";
import { useMember } from "@/context/MemberContext";

const TABS = [["ALL", "All"], ["BOOKED", "Booked"], ["COMPLETED", "Completed"], ["CANCELLED", "Cancelled"]];

const RateBox = ({ booking, onRated }) => {
  const [stars, setStars] = useState(0);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/bookings/${booking.id}/rate`, { member_id: booking.learner_id, stars });
      toast.success(`Thanks! You rated ${stars}★`, { description: `New average for this skill: ${data.offer_rating_avg.toFixed(2)}` });
      onRated();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <RatingStars value={stars} onChange={setStars} size="h-6 w-6" testId={`rate-stars-${booking.id}`} />
      <button type="button" className="btn-primary h-9" disabled={!stars || busy} onClick={submit} data-testid={`rate-submit-${booking.id}`}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Submit rating
      </button>
    </div>
  );
};

const SessionCard = ({ b, onCancel, onRated }) => (
  <motion.div layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} className="panel p-5" data-testid={`session-card-${b.id}`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs text-slate-500">Booking ID <span className="tnum font-semibold text-indigo-300" data-testid={`session-booking-id-${b.id}`}>{b.id}</span></p>
        <p className="mt-1 text-base font-semibold text-white">{b.offer_title}</p>
        <p className="mt-0.5 text-sm text-slate-400">with {b.mentor_name} · {b.category}</p>
      </div>
      <StatusPill status={b.status} testId={`session-status-${b.id}`} />
    </div>
    <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
      <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-slate-500" />{fmtDateTime(b.start)} · {b.duration} min</span>
      <span><span className="tnum font-semibold">{b.cost}</span> credits</span>
      {b.status === "CANCELLED" && <span className="text-sky-300" data-testid={`session-refund-${b.id}`}>Refunded <span className="tnum font-semibold">{b.refund}</span> credits</span>}
    </div>
    <div className="mt-4 border-t border-white/[0.06] pt-4">
      {b.status === "BOOKED" && !hasStarted(b.start) && (
        <button type="button" className="btn-ghost h-9 text-rose-300 hover:!border-rose-400/40" onClick={() => onCancel(b)} data-testid={`session-cancel-${b.id}`}>Cancel session</button>
      )}
      {b.status === "BOOKED" && hasStarted(b.start) && <p className="text-sm text-slate-400">In progress — waiting for the mentor to mark it complete.</p>}
      {b.status === "COMPLETED" && (b.rating ? (
        <div className="flex items-center gap-2 text-sm text-slate-400" data-testid={`session-rated-${b.id}`}>Your rating <RatingStars value={b.rating} /></div>
      ) : <RateBox booking={b} onRated={onRated} />)}
      {b.status === "CANCELLED" && <p className="text-sm text-slate-500">Slot released back to the marketplace.</p>}
    </div>
  </motion.div>
);

export default function Sessions() {
  const { current, version, refresh } = useMember();
  const [rows, setRows] = useState(null);
  const [tab, setTab] = useState("ALL");
  const [cancelling, setCancelling] = useState(null);

  useEffect(() => {
    if (!current) return;
    api.get(`/members/${current.id}/bookings`).then((r) => setRows(r.data));
  }, [current?.id, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirmCancel = async (b) => {
    try {
      const { data } = await api.post(`/bookings/${b.id}/cancel`, { member_id: current.id });
      toast.success(`Refund +${data.refund} credits`, { description: `${data.offer_title} cancelled · slot released` });
      setCancelling(null);
      refresh();
      return null;
    } catch (e) {
      return errMsg(e);
    }
  };

  const shown = (rows || []).filter((b) => tab === "ALL" || b.status === tab);
  return (
    <Page testId="sessions-page" eyebrow="My Sessions" title="Sessions you're learning" subtitle="Cancel 2+ hours before start for a full refund; later cancellations refund 50%, rounded down.">
      <div className="mb-6 inline-flex rounded-[12px] border border-white/10 bg-white/[0.03] p-1" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`sessions-tab-${k.toLowerCase()}`} className={`relative h-9 rounded-[9px] px-3 text-sm font-medium sm:px-4 ${tab === k ? "text-white" : "text-slate-400 hover:text-slate-200"}`}>
            {tab === k && <motion.span layoutId="sessions-tab" className="absolute inset-0 rounded-[9px] bg-indigo-500/25 ring-1 ring-indigo-400/30" />}
            <span className="relative">{l}</span>
          </button>
        ))}
      </div>
      {!rows ? <div className="grid gap-4"><Skeletons count={3} className="h-40" /></div> : shown.length === 0 ? (
        <EmptyState icon={CalendarX} testId="sessions-empty" title="No sessions here yet" text="Sessions you book in the marketplace show up here with their booking ID." action={<Link to="/marketplace" className="btn-primary" data-testid="sessions-empty-marketplace">Find a session</Link>} />
      ) : (
        <motion.div layout className="grid gap-4 lg:grid-cols-2">
          <AnimatePresence mode="popLayout">{shown.map((b) => <SessionCard key={b.id} b={b} onCancel={setCancelling} onRated={refresh} />)}</AnimatePresence>
        </motion.div>
      )}
      {cancelling && <CancelModal booking={cancelling} onClose={() => setCancelling(null)} onConfirm={confirmCancel} />}
    </Page>
  );
}
