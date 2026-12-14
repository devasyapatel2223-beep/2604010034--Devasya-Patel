import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, CircleDashed, FlaskConical, Loader2, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Page, Skeletons, StatTile } from "@/components/Page";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { RollNumberCard } from "@/components/RollNumberCard";
import { api, errMsg } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useMember } from "@/context/MemberContext";

const ICON = {
  completed: [CheckCircle2, "text-emerald-400"], passed: [CheckCircle2, "text-emerald-400"],
  pending: [CircleDashed, "text-amber-300"], failed: [XCircle, "text-rose-400"],
};
const StatusIcon = ({ status }) => {
  const [Icon, cls] = ICON[status];
  return <Icon className={`h-4 w-4 shrink-0 ${cls}`} aria-label={status} />;
};

const Section = ({ s, i }) => {
  const done = s.items.filter((x) => x.status === "completed").length;
  const slug = s.name.toLowerCase().replace(/\s+/g, "-");
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="panel p-5" data-testid={`exam-section-${slug}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold text-white">{s.name} <span className="ml-1 text-xs font-medium text-slate-400">{s.marks} marks</span></p>
        <span className="tnum text-sm text-slate-300">{done}/{s.items.length}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500" initial={{ width: 0 }} animate={{ width: `${(done / s.items.length) * 100}%` }} transition={{ duration: 1, delay: 0.2 + i * 0.06 }} />
      </div>
      <ul className="mt-4 space-y-3">
        {s.items.map((it, j) => (
          <li key={it.label} className="flex gap-3" data-testid={`exam-req-${slug}-${j}`}>
            <StatusIcon status={it.status} />
            <div className="min-w-0">
              <p className="text-sm text-slate-100">{it.label} <span className="sr-only">{it.status}</span></p>
              {it.evidence.map((e) => <p key={e.source} className="text-xs text-slate-500">{e.source}: {e.detail}</p>)}
            </div>
          </li>
        ))}
      </ul>
    </motion.div>
  );
};

const SelfTestTable = ({ run }) => (
  <div className="panel overflow-hidden" data-testid="selftest-results">
    <div className="border-b border-white/[0.06] px-4 py-3">
      <p className="font-semibold text-white">Rule self-test (isolated sandbox)</p>
      <p className="text-xs text-slate-400">Last run {fmtDate(run.ran_at)} · your demo data is never touched</p>
    </div>
    <ul>
      {run.results.map((r) => (
        <li key={r.id} className="flex items-start gap-3 border-b border-white/[0.05] px-4 py-2.5 last:border-0" data-testid={`selftest-${r.id}`}>
          <StatusIcon status={r.status} />
          <span className="tnum w-9 shrink-0 text-xs font-semibold text-slate-400">{r.id}</span>
          <div className="min-w-0"><p className="text-sm text-slate-100">{r.name}</p><p className="text-xs text-slate-500">{r.detail}</p></div>
        </li>
      ))}
    </ul>
  </div>
);

export default function ExamProgress() {
  const { refresh } = useMember();
  const [data, setData] = useState(null);
  const [running, setRunning] = useState(false);

  const load = () => api.get("/exam/progress").then((r) => setData(r.data));
  useEffect(() => {
    load();
  }, []);

  const runTests = async () => {
    setRunning(true);
    try {
      const { data: d } = await api.post("/exam/self-test");
      setData(d);
      const failed = d.selftest.results.filter((r) => r.status === "failed").length;
      failed ? toast.error(`${failed} self-test(s) failed`) : toast.success(`All ${d.selftest.results.length} rule tests passed`);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setRunning(false);
    }
  };

  const reset = async () => {
    try {
      await api.post("/demo/reset");
      toast.success("Demo data reset", { description: "Fresh members, offers and bookings created relative to now" });
      refresh();
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const s = data?.summary;
  const pct = s ? Math.round((s.completed / s.total) * 100) : 0;
  return (
    <Page
      testId="exam-page"
      eyebrow="Exam Progress"
      title="Requirement tracker"
      subtitle="Live status from a read-only audit of the real data plus an automated rule self-test."
      action={
        <div className="flex flex-wrap gap-2">
          <AlertDialog>
            <AlertDialogTrigger className="btn-ghost" data-testid="exam-reset-button"><RotateCcw className="h-4 w-4" /> Reset demo data</AlertDialogTrigger>
            <AlertDialogContent className="border-white/10 bg-[#0f1527] text-slate-100">
              <AlertDialogTitle>Reset all demo data?</AlertDialogTitle>
              <AlertDialogDescription className="text-slate-400">Every booking, transaction and new offer is replaced with the original demo set, re-timed to the next 7 days.</AlertDialogDescription>
              <AlertDialogFooter>
                <AlertDialogCancel className="border-white/10 bg-transparent text-slate-200 hover:bg-white/5" data-testid="exam-reset-cancel">Keep data</AlertDialogCancel>
                <AlertDialogAction className="bg-rose-600 hover:bg-rose-500" onClick={reset} data-testid="exam-reset-confirm">Reset</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <button type="button" className="btn-primary" onClick={runTests} disabled={running} data-testid="exam-run-selftest">
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />} Run rule self-test
          </button>
        </div>
      }
    >
      {!data ? <div className="grid gap-4 md:grid-cols-2"><Skeletons count={4} className="h-64" /></div> : (
        <div className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
            <div className="panel p-6" data-testid="exam-summary">
              <p className="text-xs text-slate-400">Overall progress</p>
              <p className="mt-1 text-4xl font-extrabold text-white"><AnimatedNumber value={pct} testId="exam-percent" />%</p>
              <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }} />
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3">
                <StatTile label="Completed" testId="exam-count-completed"><span className="text-emerald-300"><AnimatedNumber value={s.completed} /></span></StatTile>
                <StatTile label="Pending" testId="exam-count-pending"><span className="text-amber-300"><AnimatedNumber value={s.pending} /></span></StatTile>
                <StatTile label="Failed" testId="exam-count-failed"><span className="text-rose-300"><AnimatedNumber value={s.failed} /></span></StatTile>
              </div>
              {!data.selftest && <p className="mt-4 text-sm text-amber-300/90">Run the rule self-test to verify the pending booking, refund and mentor rules.</p>}
            </div>
            <div className="flex flex-col gap-4">
              <RollNumberCard compact testId="exam-roll-number" />
              <div className="panel p-4 text-sm text-slate-400">
                <p className="font-semibold text-white">How this is measured</p>
                <p className="mt-1">Live audit re-checks balances, slots, refunds and ratings in the real data. The self-test replays all 14 exam test cases (plus extras) in a separate sandbox.</p>
              </div>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">{data.sections.map((sec, i) => <Section key={sec.name} s={sec} i={i} />)}</div>
          {data.selftest && <SelfTestTable run={data.selftest} />}
        </div>
      )}
    </Page>
  );
}
