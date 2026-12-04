"use client";

import { useEffect, useRef } from "react";

/**
 * Rangée de repères « + ». À l'approche du curseur, chaque repère pivote
 * d'un quart de tour et grossit, comme une mire qui accroche la cible.
 */
export function Crosshairs({ count = 5 }: { count?: number }) {
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const m = { x: -9999, y: -9999 };
    const st = refs.current.map(() => ({ k: 0 }));
    const move = (e: PointerEvent) => {
      m.x = e.clientX;
      m.y = e.clientY;
    };
    let raf = 0;
    const loop = () => {
      refs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.hypot(r.left + r.width / 2 - m.x, r.top + r.height / 2 - m.y);
        const target = Math.max(0, 1 - d / 220);
        st[i].k += (target - st[i].k) * 0.12;
        const k = st[i].k;
        el.style.transform = `rotate(${k * 90}deg) scale(${1 + k * 0.9})`;
        el.style.opacity = String(0.45 + k * 0.55);
      });
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", move, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
    };
  }, []);
  return (
    <div aria-hidden="true" className="pointer-events-none flex justify-between">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className="relative block h-[18px] w-[18px] opacity-45"
        >
          <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-current" />
          <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-current" />
        </span>
      ))}
    </div>
  );
}
