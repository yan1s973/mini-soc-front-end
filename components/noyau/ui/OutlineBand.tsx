"use client";

import { useEffect, useRef } from "react";
import { nlive } from "@/lib/noyau";

/**
 * Mots géants en contour qui défilent derrière une section, une rangée sur
 * deux en sens inverse. Sous le curseur (l'éclat de prisme), les lettres se
 * remplissent avec un léger dédoublement chromatique, comme réfractées.
 */
export function OutlineBand({ rows }: { rows: string[] }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
    const section = el.parentElement!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const m = { x: -9999, y: -9999, r: 0 };
    const move = (e: PointerEvent) => {
      m.x = e.clientX;
      m.y = e.clientY;
    };
    window.addEventListener("pointermove", move, { passive: true });
    let raf = 0;
    const loop = () => {
      const r = section.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.bottom > 0 && r.top < vh) {
        const p = (vh - r.top) / (vh + r.height); // 0 -> 1 pendant la traversée
        rows.forEach((_, i) => {
          const dir = i % 2 ? 1 : -1;
          const x = reduced ? 0 : dir * (p - 0.5) * 55;
          el.style.setProperty(`--x${i}`, `${x.toFixed(2)}vw`);
        });
        const inside = m.x >= r.left && m.x <= r.right && m.y >= r.top && m.y <= r.bottom;
        const target = inside && nlive.invert > 0.5 ? 1 : 0;
        m.r += (target - m.r) * 0.12;
        el.style.setProperty("--mx", `${(m.x - r.left).toFixed(1)}px`);
        el.style.setProperty("--my", `${(m.y - r.top).toFixed(1)}px`);
        el.style.setProperty("--mr", `${(m.r * 130).toFixed(1)}px`);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
    };
  }, [rows]);

  const layer = (fill: boolean) => (
    <div className={`band-layer ${fill ? "band-fill" : ""}`} aria-hidden="true">
      {rows.map((w, i) => (
        <div key={i} className="band-row" style={{ transform: `translate3d(var(--x${i}, 0), 0, 0)` }}>
          {w} {w}
        </div>
      ))}
    </div>
  );

  return (
    <div ref={host} className="band pointer-events-none absolute inset-0 overflow-hidden" data-prism>
      {layer(false)}
      {layer(true)}
    </div>
  );
}
