"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CERTS_READY } from "@/content/certifications";
import { PROFILE } from "@/content/profile";
import { sound } from "@/lib/sound";
import { Roll } from "./Roll";
import { Scramble } from "./Scramble";
import { wipeTo } from "./Transition";

const LINKS: [id: string, label: string, page?: string][] = [
  ["profil", "Profil"],
  ["projets", "Projets"],
  ["certifications", "Certifications", CERTS_READY ? "/certifications" : undefined],
  ["experiences", "Expériences"],
  ["autres", "Autres"],
  ["contact", "Contact"],
];

export function goSection(id: string) {
  window.dispatchEvent(new CustomEvent("noyau:goto", { detail: id }));
}

export function Nav() {
  const pathname = usePathname();
  const home = pathname === "/";
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  const go = (id: string, page?: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    sound.click();
    if (page) return wipeTo(page, e);
    if (home) goSection(id);
    else wipeTo(`/#${id}`, e);
  };

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex items-center justify-between [&>*]:pointer-events-auto px-[var(--gutter)] py-[calc(var(--gutter)*0.7)] text-[var(--fg)]">
        <a href="/" onClick={go("hero")} data-scramble-root className="t-wide text-[15px] font-[600] tracking-[0.36em]">
          <Scramble text="Yanis Kacha" />
        </a>
        <div className="flex items-center gap-2.5">
          <a
            href="/#contact"
            onClick={go("contact")}
            data-cursor="Écrire"
            className="pill-btn roll-root hidden h-11 items-center gap-3 rounded-full bg-[color-mix(in_srgb,var(--fg)_14%,transparent)] px-6 text-[13px] font-[500] uppercase tracking-[0.04em] backdrop-blur-md sm:flex"
          >
            <Roll text="Me contacter" />
            <span className="pill-dot h-[5px] w-[5px] rounded-full bg-current" />
          </a>
          <button
            type="button"
            onClick={() => {
              sound.click();
              setOpen((o) => !o);
            }}
            aria-expanded={open}
            aria-controls="menu-panel"
            data-cursor={open ? "Fermer" : "Menu"}
            className="pill-btn roll-root flex h-11 items-center gap-3 rounded-full bg-[var(--fg)] px-6 text-[13px] font-[500] uppercase tracking-[0.04em] text-[var(--bg)]"
          >
            <Roll text={open ? "Fermer" : "Menu"} />
            <span className={`pill-dots flex gap-[3px] ${open ? "is-open" : ""}`}>
              <span className="h-[5px] w-[5px] rounded-full bg-current" />
              <span className="h-[5px] w-[5px] rounded-full bg-current" />
            </span>
          </button>
        </div>
      </header>

      {/* ------------------------------------------------ panneau de menu */}
      <div
        id="menu-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        aria-hidden={!open}
        className={`menu-panel fixed inset-0 z-[65] ${open ? "is-open" : ""}`}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
      >
        <div className="menu-card absolute right-[var(--gutter)] top-[calc(var(--gutter)*0.7+3.4rem)] flex max-h-[calc(100svh-7rem)] w-[min(560px,calc(100vw-2*var(--gutter)))] flex-col overflow-auto rounded-[24px] bg-[var(--fg)] p-8 text-[var(--bg)]">
          <p className="t-mono flex justify-between opacity-60">
            <span>Navigation</span>
            <span>Échap pour fermer</span>
          </p>
          <ul className="mt-6">
            {LINKS.map(([id, label, page], i) => (
              <li key={id} className="menu-item" style={{ transitionDelay: open ? `${120 + i * 45}ms` : "0ms" }}>
                <a
                  href={page ?? `/#${id}`}
                  onClick={go(id, page)}
                  tabIndex={open ? 0 : -1}
                  data-cursor="Aller"
                  className="roll-root group flex items-baseline justify-between border-b border-[color-mix(in_srgb,var(--bg)_18%,transparent)] py-3"
                >
                  <span className="text-[clamp(30px,3.6vw,52px)] font-[400] uppercase leading-[1.05] tracking-[-0.01em]">
                    <Roll text={label} />
                  </span>
                  <span className="t-mono opacity-50 transition-opacity group-hover:opacity-100">
                    {i < 5 ? String(i + 1).padStart(2, "0") : "→"}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <div className="t-mono mt-8 grid grid-cols-2 gap-3 opacity-70">
            {PROFILE.contact.map((c) =>
              c.href ? (
                <a key={c.label} href={c.href} tabIndex={open ? 0 : -1} className="hover:opacity-60">
                  {c.label} ↗
                </a>
              ) : (
                <span key={c.label} className="opacity-60">
                  {c.label} — à renseigner
                </span>
              ),
            )}
          </div>
        </div>
      </div>
    </>
  );
}
