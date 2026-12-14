import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errMsg } from "@/lib/api";
import { fmtDateTime, toLocalInput } from "@/lib/format";
import { useMember } from "@/context/MemberContext";

const EMPTY = { title: "", description: "", category: "", level: "", cost: 2, duration: 60 };

const Pick = ({ id, label, value, onChange, options }) => (
  <div>
    <label className="label" htmlFor={id}>{label}</label>
    <Select value={value ? String(value) : undefined} onValueChange={onChange}>
      <SelectTrigger id={id} data-testid={id} className="h-10 rounded-[10px] border-white/10 bg-[#0d1322] text-slate-100"><SelectValue placeholder="Select" /></SelectTrigger>
      <SelectContent className="border-white/10 bg-[#111827] text-slate-100">
        {options.map((o) => <SelectItem key={o} value={String(o)} data-testid={`${id}-option-${o}`}>{o}</SelectItem>)}
      </SelectContent>
    </Select>
  </div>
);

export const OfferForm = ({ onCreated }) => {
  const { current, meta } = useMember();
  const [form, setForm] = useState(EMPTY);
  const [slotInput, setSlotInput] = useState("");
  const [slots, setSlots] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const now = new Date();
  const max = new Date(now.getTime() + 7 * 86400000);

  const addSlot = () => {
    const d = new Date(slotInput);
    if (!slotInput || Number.isNaN(d.getTime())) return setError("Pick a date and time first");
    if (d <= new Date()) return setError("Slots must be in the future");
    if (d > max) return setError("Slots must be within the next 7 days");
    const iso = d.toISOString();
    if (slots.includes(iso)) return setError("That slot is already added");
    setError("");
    setSlots((s) => [...s, iso].sort());
    setSlotInput("");
    return null;
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/offers", { ...form, cost: Number(form.cost), duration: Number(form.duration), mentor_id: current.id, slots });
      toast.success("Skill offer published", { description: `${data.title} · ${data.slots.length} slot(s)` });
      setForm(EMPTY);
      setSlots([]);
      onCreated();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="panel space-y-4 p-5" data-testid="offer-form" noValidate>
      <p className="font-semibold text-white">Create a skill offer</p>
      <div>
        <label className="label" htmlFor="offer-title">Title</label>
        <input id="offer-title" data-testid="offer-title-input" className="field" maxLength={80} value={form.title} onChange={(e) => set("title")(e.target.value)} placeholder="e.g. Intro to Photoshop" />
      </div>
      <div>
        <label className="label" htmlFor="offer-description">Description</label>
        <textarea id="offer-description" data-testid="offer-description-input" className="field h-24 resize-none py-2" maxLength={500} value={form.description} onChange={(e) => set("description")(e.target.value)} placeholder="What will learners walk away with? (10+ characters)" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Pick id="offer-category" label="Category" value={form.category} onChange={set("category")} options={meta?.categories || []} />
        <Pick id="offer-level" label="Level" value={form.level} onChange={set("level")} options={meta?.levels || []} />
        <div>
          <label className="label" htmlFor="offer-cost">Cost (credits, 1–10)</label>
          <input id="offer-cost" data-testid="offer-cost-input" type="number" min={1} max={10} step={1} className="field tnum" value={form.cost} onChange={(e) => set("cost")(e.target.value)} />
        </div>
        <Pick id="offer-duration" label="Duration (min)" value={form.duration} onChange={(v) => set("duration")(Number(v))} options={meta?.durations || [30, 45, 60, 90, 120]} />
      </div>
      <div>
        <label className="label" htmlFor="offer-slot">Time slots (future, within 7 days)</label>
        <div className="flex gap-2">
          <input id="offer-slot" data-testid="offer-slot-input" type="datetime-local" className="field [color-scheme:dark]" min={toLocalInput(now)} max={toLocalInput(max)} value={slotInput} onChange={(e) => setSlotInput(e.target.value)} />
          <button type="button" className="btn-ghost shrink-0" onClick={addSlot} data-testid="offer-add-slot"><Plus className="h-4 w-4" /> Add</button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2" data-testid="offer-slot-list">
          <AnimatePresence>
            {slots.map((s) => (
              <motion.span key={s} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 text-xs text-indigo-200 ring-1 ring-indigo-400/30">
                {fmtDateTime(s)}
                <button type="button" aria-label="Remove slot" onClick={() => setSlots((x) => x.filter((y) => y !== s))} data-testid="offer-remove-slot"><X className="h-3 w-3" /></button>
              </motion.span>
            ))}
          </AnimatePresence>
          {slots.length === 0 && <span className="text-xs text-slate-500">At least one slot is required.</span>}
        </div>
      </div>
      {error && <p role="alert" data-testid="offer-error" className="flex items-start gap-2 rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
      <button type="submit" className="btn-primary w-full" disabled={busy} data-testid="offer-submit-button">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Publish offer
      </button>
    </form>
  );
};
