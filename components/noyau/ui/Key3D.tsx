"use client";

import { useRef } from "react";
import { Roll } from "./Roll";

/**
 * Bouton en volume : une touche épaisse qui s'incline vers le curseur, porte
 * un reflet qui suit la main et s'enfonce au clic. Désactivé, elle devient
 * une empreinte en pointillés (ex. CV pas encore déposé).
 */
export function Key3D({
  label,
  sub,
  href,
  download,
  index,
}: {
  label: string;
  sub: string;
  href: string | null;
  download?: boolean;
  index: number;
}) {
  const ref = useRef<HTMLAnchorElement>(null);

  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--tx", (x * 2 - 1).toFixed(3));
    el.style.setProperty("--ty", (y * 2 - 1).toFixed(3));
    el.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
  };
  const leave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--tx", "0");
    el.style.setProperty("--ty", "0");
  };

  const inner = (
    <>
      <span className="flex items-start justify-between">
        <span className="t-mono opacity-60">{String(index + 1).padStart(2, "0")}</span>
        <span className="key3d-arrow text-[clamp(22px,2vw,32px)] leading-none" aria-hidden="true">
          {href ? (download ? "↓" : "↗") : "◌"}
        </span>
      </span>
      <span className="mt-auto block">
        <span className="block text-[clamp(19px,3vw,50px)] font-[400] uppercase leading-[0.95] tracking-[-0.01em] [font-stretch:110%] lg:[font-stretch:120%]">
          <Roll text={label} />
        </span>
        <span className="t-mono mt-3 block truncate opacity-60">{sub}</span>
      </span>
    </>
  );

  if (!href)
    return (
      <span className="key3d is-off" aria-disabled="true" data-cursor="Bientôt">
        {inner}
      </span>
    );

  const external = href.startsWith("http");
  return (
    <a
      ref={ref}
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      download={download || undefined}
      onPointerMove={move}
      onPointerLeave={leave}
      data-cursor={label}
      className="key3d roll-root"
    >
      {inner}
    </a>
  );
}
