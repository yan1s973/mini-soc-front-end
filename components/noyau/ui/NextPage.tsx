"use client";

import { useEffect, useRef } from "react";
import { Crosshairs } from "./Crosshairs";
import { wipeTo } from "./Transition";

/**
 * Fin de page : une barre « continuer à défiler ». La jauge se remplit
 * pendant qu'on continue à descendre ; pleine, elle enchaîne seule sur la
 * page suivante. Un clic y mène directement.
 */
export function NextPage({ href, title, kicker = "Continuer à défiler" }: { href: string; title: string; kicker?: string }) {
  const sec = useRef<HTMLElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  const fired = useRef(false);

  useEffect(() => {
    let raf = 0;
    let shown = 0;
    let fullSince = 0;
    const loop = (now: number) => {
      const el = sec.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const range = Math.max(1, r.height - window.innerHeight);
        const p = Math.min(1, Math.max(0, -r.top / range));
        shown += (p - shown) * 0.18;
        if (fill.current) fill.current.style.transform = `scaleX(${shown})`;
        if (pct.current) pct.current.textContent = String(Math.round(shown * 100)).padStart(3, "0");
        // pleine et tenue un instant : on part
        if (p > 0.995) {
          if (!fullSince) fullSince = now;
          if (!fired.current && now - fullSince > 350) {
            fired.current = true;
            wipeTo(href);
          }
        } else fullSince = 0;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [href]);

  return (
    <section ref={sec} className="relative z-10 h-[175svh]" aria-label={`Page suivante : ${title}`}>
      <div className="sticky top-0 flex h-svh flex-col justify-end">
        <a
          href={href}
          onClick={(e) => {
            e.preventDefault();
            fired.current = true;
            wipeTo(href, e);
          }}
          data-cursor="Suivant"
          className="roll-root group block bg-[#0b0b0b] px-[var(--gutter)] pb-6 pt-8 text-[#ececec]"
          style={{ ["--roll-stroke" as string]: "#ececec" }}
        >
          <span className="t-mono block max-w-[14ch] opacity-60">{kicker}</span>
          <span className="mt-4 flex items-end justify-between gap-6">
            <span className="text-[clamp(28px,3.4vw,52px)] uppercase leading-none tracking-[-0.01em]">
              {title}
            </span>
            <span className="t-mono flex items-center gap-4 pb-1">
              <span className="hidden sm:inline">Page suivante</span>
              <span ref={pct} className="tabular-nums opacity-60">
                000
              </span>
              <span className="relative block h-[2px] w-[clamp(70px,9vw,140px)] overflow-hidden bg-white/20">
                <span
                  ref={fill}
                  className="absolute inset-0 origin-left bg-[#c8ff2e]"
                  style={{ transform: "scaleX(0)" }}
                />
              </span>
              <span className="transition-transform duration-500 group-hover:translate-x-1">→</span>
            </span>
          </span>
          <span className="mt-7 block">
            <Crosshairs count={5} />
          </span>
        </a>
      </div>
    </section>
  );
}
