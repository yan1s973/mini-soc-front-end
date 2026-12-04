"use client";

import { useEffect } from "react";
import { nlive } from "@/lib/noyau";
import { sound } from "@/lib/sound";

/**
 * Relie l'interface au son : tic au survol des éléments interactifs, nappe
 * ouverte par la vitesse du scroll, préférence mémorisée (réactivée au
 * premier geste, les navigateurs interdisant le son automatique).
 */
export function SoundBridge() {
  useEffect(() => {
    let wanted = false;
    try {
      wanted = localStorage.getItem("noyau-sound") === "1";
    } catch {}
    const firstGesture = () => {
      if (wanted && !sound.enabled) sound.set(true);
      window.removeEventListener("pointerdown", firstGesture);
    };
    window.addEventListener("pointerdown", firstGesture);

    let lastEl: Element | null = null;
    const over = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest("a, button, [data-cursor]");
      if (el && el !== lastEl) sound.tick();
      lastEl = el;
    };
    window.addEventListener("pointerover", over, { passive: true });

    let raf = 0;
    const loop = () => {
      sound.velocity(nlive.velocity);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointerover", over);
      window.removeEventListener("pointerdown", firstGesture);
    };
  }, []);
  return null;
}
