"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { sound } from "@/lib/sound";

/**
 * Transition de page : deux volets noirs entrent en biais et se croisent
 * sur la diagonale ; au centre, le monogramme se construit bloc par bloc.
 * La page change dessous, le monogramme est projeté vers la caméra et les
 * volets poursuivent leur course pour dégager la nouvelle page.
 */
let trigger: ((href: string) => void) | null = null;

export function wipeTo(href: string, _e?: { clientX: number; clientY: number }) {
  if (trigger) trigger(href);
  else window.location.href = href;
}

const EASE_IN = "cubic-bezier(0.7, 0, 0.2, 1)";
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Monogramme Y sur une grille de 5 × 5 blocs. */
const Y_BLOCKS: [number, number][] = [
  [0, 0], [4, 0],
  [0, 1], [1, 1], [3, 1], [4, 1],
  [1, 2], [2, 2], [3, 2],
  [2, 3],
  [2, 4],
];

export function TransitionLayer() {
  const root = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const mono = useRef<SVGSVGElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const pending = useRef(false);

  useEffect(() => {
    trigger = (href) => {
      const r = root.current;
      if (!r || pending.current) return;
      const here = location.pathname + location.hash;
      if (here === href) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        router.push(href);
        return;
      }
      pending.current = true;
      sound.whoosh();
      r.style.visibility = "visible";
      const opts = { duration: 720, easing: EASE_IN, fill: "forwards" as const };
      top.current!.animate([{ transform: "translateX(-105%)" }, { transform: "translateX(0)" }], opts);
      bottom.current!.animate([{ transform: "translateX(105%)" }, { transform: "translateX(0)" }], opts);
      // les blocs apparaissent en cascade, dans un ordre légèrement désordonné
      const rects = mono.current!.querySelectorAll("rect");
      mono.current!.animate([{ transform: "scale(0.7)", opacity: 1 }, { transform: "scale(1)", opacity: 1 }], {
        duration: 900,
        delay: 250,
        easing: EASE_OUT,
        fill: "forwards",
      });
      rects.forEach((el, i) => {
        el.animate([{ opacity: 0, transform: "scale(0.2)" }, { opacity: 1, transform: "scale(1)" }], {
          duration: 380,
          delay: 360 + ((i * 7) % rects.length) * 32,
          easing: EASE_OUT,
          fill: "forwards",
        });
      });
      setTimeout(() => router.push(href), 1000);
    };
    return () => {
      trigger = null;
    };
  }, [router]);

  // la nouvelle page est là : le monogramme fonce vers nous, les volets sortent
  useEffect(() => {
    const r = root.current;
    if (!r || !pending.current) return;
    if (!location.hash) window.scrollTo(0, 0);
    const t = setTimeout(() => {
      const opts = { duration: 900, easing: EASE_IN, fill: "forwards" as const };
      top.current!.animate([{ transform: "translateX(0)" }, { transform: "translateX(105%)" }], opts);
      bottom.current!.animate([{ transform: "translateX(0)" }, { transform: "translateX(-105%)" }], opts);
      mono.current!.animate(
        [
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(9)", opacity: 0 },
        ],
        { duration: 700, easing: EASE_IN, fill: "forwards" },
      );
      setTimeout(() => {
        r.style.visibility = "hidden";
        mono.current!.querySelectorAll("rect").forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
        mono.current!.getAnimations().forEach((a) => a.cancel());
        pending.current = false;
      }, 920);
    }, 220);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <div
      ref={root}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[150] overflow-hidden"
      style={{ visibility: "hidden" }}
    >
      {/* repère tourné : les deux volets glissent le long de la diagonale */}
      <div className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: "rotate(-17deg)" }}>
        <div
          ref={top}
          className="absolute bg-[#0b0b0b]"
          style={{
            left: "-110vmax",
            top: "-130vmax",
            width: "220vmax",
            height: "130vmax",
            transform: "translateX(-105%)",
            boxShadow: "inset 0 -1px 0 rgba(255,255,255,0.35)",
          }}
        />
        <div
          ref={bottom}
          className="absolute bg-[#0b0b0b]"
          style={{
            left: "-110vmax",
            top: "0",
            width: "220vmax",
            height: "130vmax",
            transform: "translateX(105%)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35)",
          }}
        />
      </div>
      <svg
        ref={mono}
        viewBox="0 0 5 5"
        className="absolute left-1/2 top-1/2 -ml-[54px] -mt-[54px] h-[108px] w-[108px]"
        style={{ opacity: 0, transformOrigin: "50% 50%" }}
      >
        {Y_BLOCKS.map(([x, y], i) => (
          <rect
            key={i}
            x={x + 0.04}
            y={y + 0.04}
            width={0.92}
            height={0.92}
            fill="#f1f1ef"
            style={{ opacity: 0, transformBox: "fill-box", transformOrigin: "50% 50%" }}
          />
        ))}
      </svg>
    </div>
  );
}
