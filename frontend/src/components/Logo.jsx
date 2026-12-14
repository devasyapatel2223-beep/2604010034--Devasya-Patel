import { motion } from "framer-motion";

export const Logo = ({ size = 34 }) => (
  <motion.svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    initial={{ rotate: -90, opacity: 0 }}
    animate={{ rotate: 0, opacity: 1 }}
    whileHover={{ rotate: 180 }}
    transition={{ type: "spring", stiffness: 160, damping: 16 }}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="lg-ss" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#60a5fa" />
        <stop offset="0.5" stopColor="#6366f1" />
        <stop offset="1" stopColor="#a78bfa" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="38" height="38" rx="11" fill="url(#lg-ss)" />
    <motion.path
      d="M12 16h13l-4-4M28 24H15l4 4"
      fill="none"
      stroke="#fff"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.9, delay: 0.2 }}
    />
  </motion.svg>
);

export const Wordmark = () => (
  <span className="flex items-center gap-2.5">
    <Logo />
    <span className="text-[17px] font-bold tracking-tight text-white">
      Skill<span className="gradient-text">Swap</span>
    </span>
  </span>
);
