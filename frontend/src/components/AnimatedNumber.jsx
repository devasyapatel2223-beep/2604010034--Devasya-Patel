import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";

export const AnimatedNumber = ({ value = 0, duration = 0.9, className = "", testId }) => {
  const [display, setDisplay] = useState(value);
  const prev = useRef(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) {
      setDisplay(value);
      prev.current = value;
      return undefined;
    }
    const controls = animate(prev.current, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    prev.current = value;
    return () => controls.stop();
  }, [value, duration, reduce]);

  return (
    <span className={`tnum ${className}`} data-testid={testId}>
      {display}
    </span>
  );
};
