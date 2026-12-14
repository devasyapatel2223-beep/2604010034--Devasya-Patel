import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Receipt } from "lucide-react";
import { Link } from "react-router-dom";
import { Page, EmptyState, StatTile, Skeletons } from "@/components/Page";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { StatusPill } from "@/components/StatusPill";
import { RollNumberCard } from "@/components/RollNumberCard";
import { Avatar } from "@/components/MemberSwitcher";
import { api } from "@/lib/api";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { useMember } from "@/context/MemberContext";

const ProfileCard = ({ member }) => (
  <div className="panel relative overflow-hidden p-6" data-testid="wallet-profile-card">
    <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-indigo-500/20 blur-3xl" />
    <div className="relative flex items-center gap-4">
      <Avatar name={member.name} size="h-14 w-14 text-base" />
      <div className="min-w-0">
        <p className="text-lg font-bold text-white" data-testid="wallet-member-name">{member.name}</p>
        <p className="text-sm text-slate-400">{member.headline}</p>
      </div>
    </div>
    <p className="relative mt-6 text-xs font-medium text-slate-400">Current balance</p>
    <p className="relative mt-1 text-5xl font-extrabold text-white">
      <AnimatedNumber value={member.balance} testId="wallet-balance" /> <span className="text-base font-semibold text-indigo-300">credits</span>
    </p>
    <div className="relative mt-6">
      <div className="mb-1.5 flex justify-between text-xs text-slate-400"><span>Active bookings</span><span className="tnum" data-testid="wallet-active-count">{member.active_bookings} / 3</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500" initial={{ width: 0 }} animate={{ width: `${(member.active_bookings / 3) * 100}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
      </div>
    </div>
    <div className="relative mt-6"><RollNumberCard compact testId="wallet-roll-number" /></div>
  </div>
);

const LedgerRow = ({ e, i }) => (
  <motion.tr layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className="border-b border-white/[0.05] last:border-0" data-testid={`ledger-row-${e.id}`}>
    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-300">{fmtDate(e.created_at)}</td>
    <td className="px-4 py-3"><StatusPill status={e.type} testId={`ledger-type-${e.id}`} /></td>
    <td className="px-4 py-3 text-sm">
      <p className="font-medium text-slate-100">{e.offer_title}</p>
      <p className="text-xs text-slate-500"><span className="tnum">{e.booking_id}</span> · session {fmtDateTime(e.session_start)}</p>
    </td>
    <td className={`tnum whitespace-nowrap px-4 py-3 text-right text-sm font-bold ${e.amount > 0 ? "text-emerald-300" : "text-rose-300"}`} data-testid={`ledger-amount-${e.id}`}>{e.amount > 0 ? `+${e.amount}` : e.amount}</td>
    <td className="tnum px-4 py-3 text-right text-sm text-slate-300">{e.balance_after}</td>
  </motion.tr>
);

export default function Wallet() {
  const { current, version } = useMember();
  const [ledger, setLedger] = useState(null);

  useEffect(() => {
    if (!current) return;
    setLedger(null);
    api.get(`/members/${current.id}/ledger`).then((r) => setLedger(r.data));
  }, [current?.id, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = (t) => (ledger || []).filter((e) => e.type === t).reduce((s, e) => s + Math.abs(e.amount), 0);
  return (
    <Page testId="wallet-page" eyebrow="Credit Wallet" title="Your time-credit wallet" subtitle="Balance = 10 starting credits − bookings + refunds + earnings.">
      {!current ? <Skeletons count={1} className="h-80" /> : (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <ProfileCard member={current} />
          <div className="min-w-0 space-y-6">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatTile label="Starting credits" testId="wallet-stat-start"><AnimatedNumber value={current.starting_credits} /></StatTile>
              <StatTile label="Spent on bookings" testId="wallet-stat-spent" delay={0.05}><AnimatedNumber value={total("BOOKING")} /></StatTile>
              <StatTile label="Refunded" testId="wallet-stat-refunded" delay={0.1}><AnimatedNumber value={total("REFUND")} /></StatTile>
              <StatTile label="Earned teaching" testId="wallet-stat-earned" delay={0.15}><AnimatedNumber value={total("EARNING")} /></StatTile>
            </div>
            <div className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                <p className="font-semibold text-white">Transaction ledger</p>
                <span className="text-xs text-slate-400"><span className="tnum">{ledger?.length ?? 0}</span> entries</span>
              </div>
              {!ledger ? <div className="space-y-2 p-4"><Skeletons count={4} className="h-12" /></div> : ledger.length === 0 ? (
                <div className="p-4"><EmptyState icon={Receipt} testId="wallet-empty" title="No transactions yet" text="Book a session and the debit appears here instantly." action={<Link to="/marketplace" className="btn-primary" data-testid="wallet-empty-marketplace">Open Marketplace</Link>} /></div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px]" data-testid="ledger-table">
                    <thead className="bg-white/[0.03] text-left text-xs text-slate-400">
                      <tr><th className="px-4 py-2.5 font-medium">Date</th><th className="px-4 py-2.5 font-medium">Type</th><th className="px-4 py-2.5 font-medium">Related session</th><th className="px-4 py-2.5 text-right font-medium">Amount</th><th className="px-4 py-2.5 text-right font-medium">Balance</th></tr>
                    </thead>
                    <tbody><AnimatePresence>{ledger.map((e, i) => <LedgerRow key={e.id} e={e} i={i} />)}</AnimatePresence></tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
