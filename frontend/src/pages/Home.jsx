import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, CalendarCheck, Coins, RotateCcw, ShieldCheck, Sparkles, Star, Users } from "lucide-react";
import { RollNumberCard } from "@/components/RollNumberCard";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { api } from "@/lib/api";
import { ROLL_NUMBER } from "@/lib/format";
import { useMember } from "@/context/MemberContext";

const WORDS = ["Trade", "skills,", "not", "money."];

const Orb = ({ className, delay = 0 }) => (
  <motion.div
    aria-hidden="true"
    className={`pointer-events-none absolute rounded-full blur-2xl ${className}`}
    animate={{ y: [0, -22, 0], x: [0, 10, 0] }}
    transition={{ duration: 9, repeat: Infinity, ease: "easeInOut", delay }}
  />
);

const FloatChip = ({ icon: Icon, text, className, delay }) => (
  <motion.div
    aria-hidden="true"
    initial={{ opacity: 0, scale: 0.8 }}
    animate={{ opacity: 1, scale: 1, y: [0, -10, 0] }}
    transition={{ opacity: { delay }, scale: { delay }, y: { duration: 6, repeat: Infinity, ease: "easeInOut", delay } }}
    className={`glass absolute hidden items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 xl:flex ${className}`}
  >
    <Icon className="h-3.5 w-3.5 text-indigo-300" /> {text}
  </motion.div>
);

const Hero = () => (
  <section className="hero-gradient grain relative overflow-hidden" data-testid="home-hero">
    <div className="grid-lines absolute inset-0" />
    <Orb className="left-[8%] top-24 h-40 w-40 bg-blue-500/30" />
    <Orb className="right-[10%] top-40 h-56 w-56 bg-violet-500/25" delay={2} />
    <Orb className="bottom-10 left-[45%] h-32 w-32 bg-indigo-500/30" delay={4} />
    <div className="relative mx-auto grid max-w-[1200px] items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:pb-28 lg:pt-20">
      <div>
        <motion.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-200">
          <Sparkles className="h-3.5 w-3.5" /> Peer skill exchange · time-credit economy
        </motion.span>
        <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl" data-testid="home-hero-title">
          {WORDS.map((w, i) => (
            <motion.span key={w} className={`mr-3 inline-block ${i >= 2 ? "gradient-text" : ""}`} initial={{ opacity: 0, y: 28, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ delay: 0.1 + i * 0.12, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
              {w}
            </motion.span>
          ))}
        </h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.65 }} className="mt-6 max-w-xl text-base text-slate-300 sm:text-lg">
          SkillSwap lets students teach what they know and learn what they don't. Every member starts with 10 time credits — book a mentor, earn credits by teaching, and keep the community learning.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }} className="mt-8 flex flex-wrap gap-3">
          <Link to="/marketplace" className="btn-primary group h-12 px-6 text-[15px]" data-testid="hero-cta-marketplace">
            Explore Marketplace <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
          <Link to="/exam" className="btn-ghost h-12 px-6 text-[15px]" data-testid="hero-cta-exam">View Exam Progress</Link>
        </motion.div>
        <p className="mt-5 text-xs text-slate-500">No login needed — switch between demo members from the top-right menu.</p>
      </div>
      <div className="relative">
        <RollNumberCard testId="home-roll-number-card" />
        <FloatChip icon={Coins} text="−3 credits · booked" className="-left-10 -top-10" delay={1.1} />
        <FloatChip icon={Star} text="Rated 5.0 by a learner" className="-bottom-8 -right-4" delay={1.4} />
      </div>
    </div>
  </section>
);

const STEPS = [
  { icon: Coins, title: "Start with 10 credits", text: "Every new member gets 10 time credits on day one — no money involved." },
  { icon: CalendarCheck, title: "Book a slot", text: "Pick a mentor's slot in the next 7 days. Credits are deducted instantly." },
  { icon: Users, title: "Learn & teach", text: "Mentors mark sessions complete after they start and earn the credits." },
  { icon: RotateCcw, title: "Fair refunds", text: "Cancel 2+ hours ahead for a full refund, otherwise 50% (rounded down)." },
];

const Stats = () => {
  const { members, version } = useMember();
  const [offers, setOffers] = useState([]);
  useEffect(() => {
    api.get("/offers").then((r) => setOffers(r.data));
  }, [version]);
  const open = offers.reduce((s, o) => s + o.open_slots, 0);
  const items = [["Skill offers", offers.length], ["Demo members", members.length], ["Open slots this week", open]];
  return (
    <div className="grid grid-cols-3 divide-x divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-white/[0.02]" data-testid="home-stats">
      {items.map(([label, val]) => (
        <div key={label} className="p-5 sm:p-7">
          <p className="text-3xl font-bold text-white sm:text-4xl"><AnimatedNumber value={val} duration={1.4} /></p>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">{label}</p>
        </div>
      ))}
    </div>
  );
};

export default function Home() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="home-page">
      <Hero />
      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
        <Stats />
        <div className="mt-20 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">How it works</p>
            <h2 className="mt-3 text-2xl font-bold text-white sm:text-3xl">Your time is your currency.</h2>
            <p className="mt-3 text-sm text-slate-400 sm:text-base">Every rule is enforced on the server and visible in your wallet ledger — bookings, refunds and earnings, each linked to its session.</p>
            <div className="mt-6 flex items-center gap-2 text-sm text-emerald-300"><ShieldCheck className="h-4 w-4" /> Max 3 active bookings · no overlaps · no self-booking</div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <motion.div key={title} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ delay: i * 0.08 }} whileHover={{ y: -4 }} className={`panel p-6 ${i % 2 ? "sm:translate-y-6" : ""}`}>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/30 to-violet-500/20 ring-1 ring-indigo-400/30"><Icon className="h-5 w-5 text-indigo-200" /></span>
                <p className="mt-4 font-semibold text-white">{title}</p>
                <p className="mt-1 text-sm text-slate-400">{text}</p>
              </motion.div>
            ))}
          </div>
        </div>
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="relative mt-24 overflow-hidden rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-indigo-600/30 via-blue-600/10 to-violet-600/30 p-8 sm:p-12">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">Ready to swap your first skill?</h2>
          <p className="mt-2 max-w-lg text-sm text-slate-300 sm:text-base">14 offers across programming, design, data, languages, music and business are waiting.</p>
          <Link to="/marketplace" className="btn-primary mt-6 h-12 px-6" data-testid="footer-cta-marketplace">Browse the marketplace <ArrowRight className="h-4 w-4" /></Link>
        </motion.div>
      </section>
      <footer className="border-t border-white/[0.06] py-8 text-center text-xs text-slate-500">
        SkillSwap · STUDENT ROLL NUMBER <span className="gradient-text tnum font-bold">{ROLL_NUMBER}</span>
      </footer>
    </motion.div>
  );
}
