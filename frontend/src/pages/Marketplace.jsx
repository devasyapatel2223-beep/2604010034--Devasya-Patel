import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, SearchX, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Page, EmptyState, Skeletons } from "@/components/Page";
import { SkillCard } from "@/components/SkillCard";
import { BookingModal } from "@/components/BookingModal";
import { api } from "@/lib/api";
import { useMember } from "@/context/MemberContext";

const SORTS = [["default", "Recommended"], ["cost_asc", "Cost: low to high"], ["cost_desc", "Cost: high to low"], ["rating_desc", "Rating: high to low"], ["rating_asc", "Rating: low to high"]];
const SORT_FN = {
  cost_asc: (a, b) => a.cost - b.cost || b.rating_avg - a.rating_avg,
  cost_desc: (a, b) => b.cost - a.cost || b.rating_avg - a.rating_avg,
  rating_desc: (a, b) => b.rating_avg - a.rating_avg || a.cost - b.cost,
  rating_asc: (a, b) => a.rating_avg - b.rating_avg || a.cost - b.cost,
};

const FilterSelect = ({ id, label, value, onChange, options }) => (
  <div className="min-w-0">
    <label className="label" htmlFor={id}>{label}</label>
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} data-testid={id} className="h-10 rounded-[10px] border-white/10 bg-[#0d1322] text-slate-100"><SelectValue /></SelectTrigger>
      <SelectContent className="border-white/10 bg-[#111827] text-slate-100">
        {options.map(([v, l]) => <SelectItem key={v} value={v} data-testid={`${id}-option-${v}`}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  </div>
);

export default function Marketplace() {
  const { current, meta, version } = useMember();
  const [offers, setOffers] = useState(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [level, setLevel] = useState("all");
  const [sort, setSort] = useState("default");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    api.get("/offers").then((r) => setOffers(r.data));
  }, [version]);

  const shown = useMemo(() => {
    if (!offers) return [];
    const term = q.trim().toLowerCase();
    const list = offers.filter((o) => (!term || o.title.toLowerCase().includes(term) || o.mentor_name.toLowerCase().includes(term))
      && (category === "all" || o.category === category) && (level === "all" || o.level === level));
    return SORT_FN[sort] ? [...list].sort(SORT_FN[sort]) : list;
  }, [offers, q, category, level, sort]);

  const filtered = q || category !== "all" || level !== "all" || sort !== "default";
  const reset = () => { setQ(""); setCategory("all"); setLevel("all"); setSort("default"); };
  const cats = [["all", "All categories"], ...(meta?.categories || []).map((c) => [c, c])];
  const levels = [["all", "All levels"], ...(meta?.levels || []).map((c) => [c, c])];

  return (
    <Page testId="marketplace-page" eyebrow="Skill Marketplace" title="Find your next mentor" subtitle="Book a peer-led session with your time credits. Slots are open for the next 7 days.">
      <div className="panel mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_auto] lg:items-end">
        <div className="sm:col-span-2 lg:col-span-1">
          <label className="label" htmlFor="market-search">Search by title or mentor</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input id="market-search" data-testid="market-search-input" className="field pl-9" placeholder="e.g. Python or Priya" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <FilterSelect id="market-category" label="Category" value={category} onChange={setCategory} options={cats} />
        <FilterSelect id="market-level" label="Level" value={level} onChange={setLevel} options={levels} />
        <FilterSelect id="market-sort" label="Sort" value={sort} onChange={setSort} options={SORTS} />
        <button type="button" className="btn-ghost" onClick={reset} disabled={!filtered} data-testid="market-reset-filters"><X className="h-4 w-4" /> Reset</button>
      </div>
      <p className="mb-4 text-sm text-slate-400" data-testid="market-result-count">
        {offers ? <>Showing <b className="tnum text-slate-200">{shown.length}</b> of <span className="tnum">{offers.length}</span> skill offers</> : "Loading offers…"}
      </p>
      {!offers ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"><Skeletons count={6} className="h-[330px]" /></div>
      ) : shown.length === 0 ? (
        <EmptyState icon={SearchX} testId="market-empty" title="No skills match those filters" text="Try another search term or clear the filters to see every offer." action={<button type="button" className="btn-primary" onClick={reset} data-testid="market-empty-reset">Reset filters</button>} />
      ) : (
        <motion.div layout className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" data-testid="skill-grid">
          <AnimatePresence mode="popLayout">
            {shown.map((o, i) => <SkillCard key={o.id} offer={o} index={i} isOwn={o.mentor_id === current?.id} onBook={setSelected} />)}
          </AnimatePresence>
        </motion.div>
      )}
      <BookingModal offer={selected} onClose={() => setSelected(null)} />
    </Page>
  );
}
