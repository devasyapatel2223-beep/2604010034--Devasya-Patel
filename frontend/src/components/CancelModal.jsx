import { useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { fmtDateTime, previewRefund } from "@/lib/format";

export const CancelModal = ({ booking, onClose, onConfirm }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!booking) return null;
  const refund = previewRefund(booking.cost, booking.start);
  const full = refund === booking.cost;
  const go = async () => {
    setBusy(true);
    setError("");
    const err = await onConfirm(booking);
    setBusy(false);
    if (err) setError(err);
  };
  return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent className="border-white/10 bg-[#0f1527] text-slate-100 sm:rounded-2xl" data-testid="cancel-modal">
        <AlertDialogTitle className="text-lg font-bold text-white">Cancel this session?</AlertDialogTitle>
        <AlertDialogDescription className="text-sm text-slate-400">
          {booking.offer_title} with {booking.mentor_name} · {fmtDateTime(booking.start)} · Booking {booking.id}
        </AlertDialogDescription>
        <div className={`rounded-xl p-4 ring-1 ${full ? "bg-emerald-500/10 ring-emerald-400/25" : "bg-amber-500/10 ring-amber-400/25"}`}>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">{full ? "Full refund" : "50% refund (rounded down)"}</p>
          <p className="mt-1 text-2xl font-bold text-white">
            +<span className="tnum" data-testid="cancel-refund-preview">{refund}</span> <span className="text-sm font-medium text-slate-400">of {booking.cost} credits</span>
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {full ? "Cancelled at least 2 hours before start." : "Less than 2 hours before start: half the cost, rounded down."} The slot is released for others.
          </p>
        </div>
        {error && (
          <p role="alert" data-testid="cancel-error" className="flex items-start gap-2 rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
          </p>
        )}
        <AlertDialogFooter className="gap-2">
          <button type="button" className="btn-ghost" onClick={onClose} data-testid="cancel-modal-keep">Keep session</button>
          <button type="button" onClick={go} disabled={busy} data-testid="cancel-modal-confirm" className="btn-primary !bg-none !bg-rose-600 hover:!bg-rose-500">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Cancel session
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
