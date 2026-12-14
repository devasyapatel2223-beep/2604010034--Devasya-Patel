import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { api, errMsg } from "@/lib/api";
import { fmtDateTime, fmtDay, fmtTime } from "@/lib/format";
import { useMember } from "@/context/MemberContext";
import { toast } from "sonner";

const SuccessView = ({ booking, onClose }) => (
  <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="py-4 text-center" data-testid="booking-success">
    <div className="relative mx-auto h-20 w-20">
      {[...Array(10)].map((_, i) => (
        <motion.span
          key={i}
          className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full"
          style={{ background: ["#60a5fa", "#818cf8", "#a78bfa", "#34d399"][i % 4] }}
          initial={{ x: 0, y: 0, opacity: 1 }}
          animate={{ x: Math.cos((i / 10) * 6.28) * 56, y: Math.sin((i / 10) * 6.28) * 56, opacity: 0 }}
          transition={{ duration: 0.9, delay: 0.25 }}
        />
      ))}
      <svg viewBox="0 0 80 80" className="h-20 w-20">
        <motion.circle cx="40" cy="40" r="34" fill="rgba(16,185,129,0.12)" stroke="#34d399" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />
        <motion.path d="M26 41l9 9 19-20" fill="none" stroke="#34d399" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.45 }} />
      </svg>
    </div>
    <h3 className="mt-4 text-lg font-bold text-white">Session booked!</h3>
    <p className="mt-1 text-sm text-slate-400">{booking.offer_title} · {fmtDateTime(booking.start)}</p>
    <p className="mt-4 inline-block rounded-lg bg-white/[0.05] px-3 py-1.5 text-sm">
      Booking ID <b className="tnum text-indigo-300" data-testid="booking-success-id">{booking.id}</b>
    </p>
    <p className="mt-2 text-sm text-slate-400"><span className="tnum">{booking.cost}</span> credits deducted immediately.</p>
    <div className="mt-6 flex justify-center gap-2">
      <button type="button" className="btn-ghost" onClick={onClose} data-testid="booking-success-close">Keep browsing</button>
      <Link to="/sessions" className="btn-primary" data-testid="booking-success-view-sessions">My Sessions <ArrowRight className="h-4 w-4" /></Link>
    </div>
  </motion.div>
);

const SlotButton = ({ slot, selected, onSelect }) => {
  const disabled = slot.state !== "open";
  const label = slot.state === "booked" ? "Booked" : slot.state === "past" ? "Past" : fmtTime(slot.start);
  return (
    <motion.button
      type="button"
      whileTap={disabled ? undefined : { scale: 0.95 }}
      disabled={disabled}
      onClick={() => onSelect(slot.id)}
      data-testid={`slot-${slot.id}`}
      className={`tnum h-10 rounded-[10px] border px-3 text-sm font-medium transition-colors ${
        selected ? "border-indigo-400 bg-indigo-500/20 text-white" : disabled ? "cursor-not-allowed border-white/5 text-slate-600 line-through" : "border-white/10 text-slate-200 hover:border-indigo-400/50 hover:bg-white/[0.04]"
      }`}
    >
      {disabled ? `${fmtTime(slot.start)} · ${label}` : label}
    </motion.button>
  );
};

export const BookingModal = ({ offer, onClose }) => {
  const { current, refresh } = useMember();
  const [slotId, setSlotId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState(null);

  useEffect(() => {
    setSlotId(null);
    setError("");
    setBooking(null);
  }, [offer]);

  const days = useMemo(() => {
    const groups = {};
    (offer?.slots || []).filter((s) => s.state !== "later").forEach((s) => {
      (groups[fmtDay(s.start)] ||= []).push(s);
    });
    return Object.entries(groups);
  }, [offer]);

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/bookings", { learner_id: current.id, offer_id: offer.id, slot_id: slotId });
      setBooking(data);
      toast.success(`Booked ${data.offer_title}`, { description: `−${data.cost} credits · ${data.id}` });
      refresh();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const balance = current?.balance ?? 0;
  const after = balance - (offer?.cost ?? 0);
  return (
    <Dialog open={Boolean(offer)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-white/10 bg-[#0f1527] text-slate-100 sm:max-w-lg sm:rounded-2xl" data-testid="booking-modal">
        <AnimatePresence mode="wait">
          {booking ? (
            <SuccessView key="ok" booking={booking} onClose={onClose} />
          ) : offer ? (
            <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <DialogTitle className="text-lg font-bold text-white">{offer.title}</DialogTitle>
              <DialogDescription className="mt-1 text-sm text-slate-400">with {offer.mentor_name} · {offer.duration} min · {offer.cost} credits</DialogDescription>
              <p className="label mt-6">Choose a slot (next 7 days)</p>
              <div className="space-y-4">
                {days.length === 0 && <p className="text-sm text-slate-500">No slots in the next 7 days.</p>}
                {days.map(([day, slots]) => (
                  <div key={day}>
                    <p className="mb-2 text-xs font-semibold text-slate-300">{day}</p>
                    <div className="flex flex-wrap gap-2">
                      {slots.map((s) => <SlotButton key={s.id} slot={s} selected={slotId === s.id} onSelect={setSlotId} />)}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 grid grid-cols-3 gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center text-xs text-slate-400">
                <div>Balance<p className="tnum mt-1 text-base font-bold text-white" data-testid="booking-balance-now">{balance}</p></div>
                <div>Cost<p className="tnum mt-1 text-base font-bold text-rose-300">−{offer.cost}</p></div>
                <div>After<p className={`tnum mt-1 text-base font-bold ${after < 0 ? "text-rose-400" : "text-emerald-300"}`} data-testid="booking-balance-after">{after}</p></div>
              </div>
              <AnimatePresence>
                {error && (
                  <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} role="alert" data-testid="booking-error" className="mt-4 flex items-start gap-2 rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300 ring-1 ring-rose-400/25">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
                  </motion.p>
                )}
              </AnimatePresence>
              <div className="mt-6 flex justify-end gap-2">
                <button type="button" className="btn-ghost" onClick={onClose} data-testid="booking-cancel-button">Cancel</button>
                <button type="button" className="btn-primary" disabled={!slotId || busy} onClick={confirm} data-testid="booking-confirm-button">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />} Confirm booking
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
};
