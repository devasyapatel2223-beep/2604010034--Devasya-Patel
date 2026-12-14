import { useState } from "react";
import { motion } from "framer-motion";
import { Star } from "lucide-react";

export const RatingStars = ({ value = 0, onChange, size = "h-4 w-4", testId = "rating-stars" }) => {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const interactive = Boolean(onChange);
  return (
    <div className="inline-flex items-center gap-0.5" data-testid={testId} onMouseLeave={() => setHover(0)} role={interactive ? "radiogroup" : undefined} aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= Math.round(shown);
        const star = <Star className={`${size} ${filled ? "fill-amber-400 text-amber-400" : "text-slate-600"} transition-colors`} />;
        if (!interactive) return <span key={n}>{star}</span>;
        return (
          <motion.button
            key={n}
            type="button"
            whileHover={{ scale: 1.25, rotate: -8 }}
            whileTap={{ scale: 0.85 }}
            onMouseEnter={() => setHover(n)}
            onClick={() => onChange(n)}
            data-testid={`${testId}-${n}`}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            aria-checked={value === n}
            role="radio"
            className="rounded p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            {star}
          </motion.button>
        );
      })}
    </div>
  );
};
