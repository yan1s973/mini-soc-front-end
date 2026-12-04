"use client";

import { useEffect, useRef } from "react";
import { MediaSlot } from "./Media";

/**
 * Galerie horizontale : la section est épinglée et la piste d'images
 * glisse latéralement pendant qu'on défile vers le bas.
 */
export function HGallery({ images, code, title }: { images: (string | null)[]; code: string; title: string }) {
  const sec = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const s = sec.current;
      const t = track.current;
      if (s && t) {
        const r = s.getBoundingClientRect();
        const range = Math.max(1, r.height - window.innerHeight);
        const p = Math.min(1, Math.max(0, -r.top / range));
        const max = Math.max(0, t.scrollWidth - window.innerWidth);
        t.style.transform = `translate3d(${(-p * max).toFixed(1)}px,0,0)`;
        if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section ref={sec} className="relative" style={{ height: `${100 + images.length * 45}svh` }} aria-label="Galerie">
      <div className="sticky top-0 flex h-svh flex-col justify-center overflow-hidden">
        <div className="t-mono mb-6 flex items-center justify-between px-[var(--gutter)]">
          <span className="opacity-60">Galerie — {String(images.length).padStart(2, "0")} vues</span>
          <span className="relative block h-px w-[min(240px,30vw)] bg-[color-mix(in_srgb,var(--fg)_25%,transparent)]">
            <span ref={bar} className="absolute inset-0 origin-left bg-[var(--fg)]" style={{ transform: "scaleX(0)" }} />
          </span>
        </div>
        <div ref={track} className="flex w-max gap-[3vw] px-[var(--gutter)] will-change-transform">
          {images.map((src, i) => (
            <figure key={i} className="media-root w-[min(72vw,1100px)] shrink-0" data-cursor="Explorer">
              <MediaSlot src={src} label={`${title} — vue ${i + 1}`} code={`${code}.${i + 1}`} className="aspect-[16/9] w-full" />
              <figcaption className="t-mono mt-4 flex justify-between opacity-60">
                <span>{String(i + 1).padStart(2, "0")}</span>
                <span>{src ? "" : "Capture à venir"}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
