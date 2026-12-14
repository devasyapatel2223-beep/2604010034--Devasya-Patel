import { motion } from "framer-motion";

export const Page = ({ title, subtitle, eyebrow, action, children, testId }) => (
  <motion.main
    data-testid={testId}
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -8 }}
    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
    className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10"
  >
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">{subtitle}</p>}
      </div>
      {action}
    </div>
    {children}
  </motion.main>
);

export const EmptyState = ({ icon: Icon, title, text, action, testId }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.98 }}
    animate={{ opacity: 1, scale: 1 }}
    data-testid={testId}
    className="panel flex flex-col items-center px-6 py-14 text-center"
  >
    <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 ring-1 ring-indigo-400/25">
      <Icon className="h-5 w-5 text-indigo-300" />
    </span>
    <p className="font-semibold text-white">{title}</p>
    <p className="mt-1 max-w-sm text-sm text-slate-400">{text}</p>
    {action && <div className="mt-5">{action}</div>}
  </motion.div>
);

export const StatTile = ({ label, children, hint, testId, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.45 }}
    data-testid={testId}
    className="panel p-4"
  >
    <p className="text-xs font-medium text-slate-400">{label}</p>
    <p className="mt-1.5 text-2xl font-bold text-white">{children}</p>
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </motion.div>
);

export const Skeletons = ({ count = 6, className = "h-56" }) => (
  <>
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className={`skeleton rounded-[14px] ${className}`} />
    ))}
  </>
);
