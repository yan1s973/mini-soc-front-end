"use client";

import Lenis from "lenis";
import { useEffect, useRef } from "react";
import { CERTIFICATIONS, CERTS_READY } from "@/content/certifications";
import { FREELANCE } from "@/content/freelance";
import { EXTRAS } from "@/content/extras";
import { CHAPTERS, MANIFESTE } from "@/content/noyau";
import { PROFILE } from "@/content/profile";
import { featured, numberOf } from "@/content/projects";
import { NSCENES, nlive } from "@/lib/noyau";
import { OutlineBand } from "./OutlineBand";
import { PhoneViewer } from "./PhoneViewer";
import { Key3D } from "./Key3D";
import { goSection } from "./Nav";
import { ShapesField } from "./ShapesField";
import { MediaSlot, SculptureSlot } from "./Media";
import { Roll } from "./Roll";
import { Scramble } from "./Scramble";
import { wipeTo } from "./Transition";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

let returnY = 0;

/** Titre cinétique : chaque lettre monte de son masque, en cascade. */
function Split({ text, className = "" }: { text: string; className?: string }) {
  let k = 0;
  return (
    <span className={`split ${className}`} aria-label={text}>
      {text.split(" ").map((w, wi) => (
        <span key={wi} className="split-w" aria-hidden="true">
          {w.split("").map((c, ci) => (
            <span key={ci} className="split-c" style={{ transitionDelay: `${(k++) * 28}ms` }}>
              {c}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

export function NoyauHome() {
  const secs = useRef<(HTMLElement | null)[]>([]);
  const manif = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lenis = reduced ? null : new Lenis({ lerp: 0.085, wheelMultiplier: 0.95 });
    let raf = 0;
    const loop = (t: number) => {
      lenis?.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    lenis?.on("scroll", (l: Lenis) => {
      const v = Math.min(1, Math.abs(l.velocity) / 45);
      nlive.velocity = Math.max(nlive.velocity, v);
      document.documentElement.style.setProperty("--skew", String(Math.max(-6, Math.min(6, l.velocity * 0.12))));
    });

    const holds: Record<string, number> = { hero: 0, profil: 0.3, projets: 0.8, experiences: 0.7, contact: 0 };
    const update = () => {
      const y = window.scrollY;
      let s = 0;
      secs.current.forEach((el, i) => {
        if (!el) return;
        const top = el.offsetTop;
        const h = Math.max(1, el.offsetHeight - (i === NSCENES.length - 1 ? window.innerHeight : 0));
        if (y >= top - 1) s = i + smooth(holds[NSCENES[i].id] ?? 0.55, 1, (y - top) / h);
      });
      nlive.target = Math.min(s, NSCENES.length - 1);

      // glissements latéraux : « exit » part sur le côté quand on quitte le
      // héro ; sinon le bloc entre de côté puis se pose au centre de l'écran
      if (!reduced) {
        const vh = window.innerHeight;
        document.querySelectorAll<HTMLElement>("[data-slide]").forEach((el) => {
          const dir = el.dataset.slide === "left" ? -1 : 1;
          let x: number;
          if (el.dataset.slideMode === "exit") x = dir * Math.min(1.2, y / vh) * 45;
          else {
            const r = el.getBoundingClientRect();
            const t = Math.min(1, Math.max(0, (r.top - vh * 0.35) / vh));
            x = -dir * t * t * 38;
          }
          el.style.transform = `translate3d(${x.toFixed(2)}vw,0,0)`;
        });
      }

      // manifeste : les mots s'allument au fil du scroll
      const m = manif.current;
      if (m) {
        const r = m.getBoundingClientRect();
        const p = smooth(window.innerHeight * 0.85, -r.height * 0.35, r.top);
        m.style.setProperty("--p", p.toFixed(3));
      }
    };
    const onGoto = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const el = document.getElementById(id);
      if (!el) return;
      const top = id === "hero" ? 0 : el.offsetTop;
      if (lenis) lenis.scrollTo(top, { duration: 2.2, easing: (t) => 1 - Math.pow(1 - t, 4) });
      else window.scrollTo({ top });
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("noyau:goto", onGoto);

    // titres : on déclenche la cascade quand ils entrent à l'écran
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting || e.target.hasAttribute("data-in")) return;
          e.target.setAttribute("data-in", "");
          // compteurs : de 0 à la valeur, une seule fois
          const el = e.target as HTMLElement;
          const v = Number(el.dataset.value);
          if (el.classList.contains("count") && el.dataset.value && Number.isFinite(v)) {
            const t0 = performance.now();
            const tick = (now: number) => {
              const k = Math.min(1, (now - t0) / 1600);
              el.textContent = Math.round(v * (1 - Math.pow(1 - k, 4))).toLocaleString("fr-FR");
              if (k < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }
        }),
      { threshold: 0.25 },
    );
    document.querySelectorAll(".split, .rise, .count").forEach((el) => io.observe(el));

    const hash = location.hash.slice(1);
    // une ancre explicite (#experiences) prime sur la position mémorisée
    if (returnY > 0 && !hash) {
      window.scrollTo(0, returnY);
      lenis?.scrollTo(returnY, { immediate: true });
    } else if (hash) {
      const el = document.getElementById(hash);
      if (el) {
        window.scrollTo(0, el.offsetTop);
        lenis?.scrollTo(el.offsetTop, { immediate: true });
      }
    }
    update();

    return () => {
      returnY = window.scrollY;
      cancelAnimationFrame(raf);
      lenis?.destroy();
      io.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("noyau:goto", onGoto);
    };
  }, []);

  const reg = (i: number) => (el: HTMLElement | null) => {
    secs.current[i] = el;
  };
  const words = MANIFESTE.split(" ");

  return (
    <main id="contenu" className="relative z-10 text-[var(--fg)]">
      {/* ------------------------------------------------ héro */}
      <section ref={reg(0)} id="hero" className="relative h-svh overflow-hidden">
        <h1 className="sr-only">
          Yanis — {PROFILE.role} : {PROFILE.domains.join(", ")}
        </h1>
        <div className="pointer-events-none absolute inset-x-[var(--gutter)] top-[calc(var(--gutter)*2.6)] flex justify-between t-mono opacity-60 max-md:hidden">
          <span className="hero-fade [--o:1]">Portfolio — {new Date().getFullYear()}</span>
        </div>
        <div className="pointer-events-none absolute inset-x-[var(--gutter)] bottom-[calc(var(--gutter)*1.1)] flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div data-slide="left" data-slide-mode="exit">
            <p className="hero-hello" aria-hidden="true">
              <span className="hero-line"><span>L&apos;excellence</span></span>
              <span className="hero-line"><span>comme <span className="hero-name">destination.</span></span></span>
            </p>
            <p className="hero-fade hero-fade-2 mt-6 max-w-[34rem] text-[clamp(15px,1.15vw,19px)] leading-[1.45] [--o:0.75]">
              {PROFILE.role}
            </p>
          </div>
          <div className="hero-fade hero-fade-3 flex items-end gap-4 t-mono [--o:0.7] max-md:hidden" data-slide="right" data-slide-mode="exit">
            <span className="text-right leading-[1.6]">Défiler<br />pour découvrir</span>
            <span className="relative block h-14 w-px overflow-hidden bg-current/20">
              <span className="scroll-cue absolute inset-0 bg-current" />
            </span>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ 01 profil */}
      <section ref={reg(1)} id="profil" className="relative min-h-[200svh]">
        <div className="sticky top-0 flex h-svh items-center px-[var(--gutter)]">
          <SculptureSlot className="pointer-events-none absolute right-0 top-[8svh] h-[84svh] w-[46vw] max-md:inset-x-0 max-md:top-[6svh] max-md:h-[44svh] max-md:w-full" />
          <div ref={manif} className="max-w-[min(56rem,58vw)] max-md:max-w-none" style={{ ["--n" as string]: words.length }}>
            <p className="t-mono mb-8 flex gap-6 opacity-60">
              <span>01 — Étudiant en cyber</span>
            </p>
            <p className="text-[clamp(30px,4.4vw,76px)] font-[300] leading-[1.04] tracking-[-0.015em]">
              {words.map((w, i) => (
                <span key={i} className="manif-w" style={{ ["--i" as string]: i }}>
                  {w}{" "}
                </span>
              ))}
            </p>
          </div>
        </div>
      </section>


      {/* ------------------------------------------------ 02 projets */}
      <section ref={reg(2)} id="projets" className="relative px-[var(--gutter)] pb-[30svh] pt-[22svh]">
        <header className="mb-[10svh] flex items-start justify-between gap-6">
          <h2 className="skewy text-[clamp(44px,8.6vw,165px)] font-[300] uppercase leading-[0.82] tracking-[-0.03em] [font-stretch:125%]">
            <Split text="Mes projets" />
          </h2>
          <span className="arrow-loop t-mono pt-3 text-[28px] leading-none">↘</span>
        </header>
        <div className="grid grid-cols-1 gap-x-[3vw] gap-y-[12svh] md:grid-cols-2">
          {featured().map((r, k) => {
            const ch = CHAPTERS.find((c) => c.id === r.discipline)!;
            return (
              <a
                key={r.slug}
                href={`/projets/${r.slug}`}
                data-cursor="Ouvrir"
                onMouseEnter={() => (nlive.pulse = Math.max(nlive.pulse, 0.5))}
                onClick={(e) => {
                  e.preventDefault();
                  wipeTo(`/projets/${r.slug}`, e);
                }}
                className={`media-root roll-root group block ${k % 2 === 1 ? "md:mt-[18svh]" : ""}`}
              >
                <MediaSlot src={r.thumbnail} label={r.title ?? "Projet à venir"} code={numberOf(r)} className="aspect-[16/10] w-full" />
                <div className="mt-5 flex items-start justify-between gap-6">
                  <div>
                    <p className="t-mono opacity-60">{r.category ?? ch.title}{r.year ? ` • ${r.year}` : ""}</p>
                    <p className="mt-2 flex items-center text-[clamp(24px,2.6vw,44px)] uppercase leading-none tracking-[-0.01em] [font-stretch:120%]">
                      <span className="arrow-in" aria-hidden="true">→</span>
                      <Roll text={r.title ?? "Projet à venir"} className="wavy" />
                    </p>
                  </div>
                  <span className="t-mono mt-1 shrink-0 transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1">
                    {numberOf(r)} ↗
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------ 03 certifications */}
      <section ref={reg(3)} id="certifications" className="relative min-h-[170svh]">
        <div className="sticky top-0 flex min-h-svh flex-col justify-end px-[var(--gutter)] pb-10 pt-28 md:justify-center">
          <div className="max-w-[40rem]">
            <div className="flex items-baseline gap-5">
              <span className="outline-num text-[clamp(90px,15vw,240px)]">03</span>
            </div>
            <h2 className="skewy mt-2 text-[clamp(28px,4.1vw,72px)] font-[300] uppercase leading-[0.95] tracking-[-0.015em] [font-stretch:125%]">
              <Split text="Certifications" />
            </h2>
            {CERTS_READY ? (
              <>
                <ul className="mt-10 border-t border-[color-mix(in_srgb,var(--fg)_35%,transparent)]">
                  {CERTIFICATIONS.filter((c) => c.name).slice(0, 3).map((c, i) => (
                    <li key={c.slug} className="t-mono flex justify-between border-b border-[color-mix(in_srgb,var(--fg)_35%,transparent)] py-3">
                      <span>{String(i + 1).padStart(2, "0")} — {c.name}</span>
                      <span className="opacity-60">{c.issuer ?? "—"}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href="/certifications"
                  data-cursor="Manipuler"
                  data-scramble-root
                  onClick={(e) => {
                    e.preventDefault();
                    wipeTo("/certifications", e);
                  }}
                  className="btn-fill mt-10 inline-flex items-center gap-4 rounded-full border border-current px-6 py-4 t-mono"
                >
                  <Scramble text="Manipuler les certificats" />
                  <span>→</span>
                </a>
              </>
            ) : (
              <>
                <div className="lock-card mt-10 grid max-w-[30rem] place-items-center" aria-hidden="true">
                  <svg width="54" height="64" viewBox="0 0 54 64" fill="none" stroke="currentColor" strokeWidth="2" className="opacity-80">
                    <path d="M13 28V18a14 14 0 0 1 28 0v10" />
                    <rect x="5" y="28" width="44" height="32" rx="5" />
                    <path d="M27 40v8" strokeLinecap="round" />
                  </svg>
                  <div className="lock-tape t-mono text-[12px] font-[600] uppercase tracking-[0.12em]">
                    <span>{"En préparation — accès verrouillé — ".repeat(8)}</span>
                  </div>
                </div>
                <p className="t-mono mt-10 max-w-[34rem] leading-[1.7] opacity-70">
                  Aucune certification pour l&apos;instant. Cette section s&apos;ouvrira avec la première.
                </p>
                <span className="mt-8 inline-flex cursor-not-allowed items-center gap-4 rounded-full border border-dashed border-current px-6 py-4 t-mono opacity-50" data-cursor="Bientôt">
                  Verrouillé
                  <span aria-hidden="true">●</span>
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ 04 expériences : freelance */}
      <section ref={reg(4)} id="experiences" className="relative overflow-hidden px-[var(--gutter)] py-[18svh]">
        <OutlineBand rows={["Freelance", "Web", "Lille"]} />
        <div className="relative z-[1] grid grid-cols-1 items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,38vw)]">
          <div data-slide="left">
            <div className="flex items-baseline gap-5">
              <span className="outline-num text-[clamp(90px,15vw,240px)]">04</span>
              <span className="t-mono opacity-60">Expérience professionnelle</span>
            </div>
            <h2 className="skewy mt-2 text-[clamp(28px,4.1vw,72px)] font-[300] uppercase leading-[0.95] tracking-[-0.015em] [font-stretch:125%]">
              <Split text="Freelance" />
            </h2>
            <div className="mt-12 border-t border-[color-mix(in_srgb,var(--fg)_35%,transparent)] pt-7">
              <p className="t-mono flex flex-wrap gap-x-6 gap-y-2 opacity-60">
                <span>{FREELANCE.period}</span>
                <span>{FREELANCE.location}</span>
                <span className="flex items-center gap-2">
                  <span className="inline-block h-[7px] w-[7px] rounded-full bg-[#c8ff2e]" />
                  {FREELANCE.status}
                </span>
              </p>
              <p className="mt-5 text-[clamp(22px,2.3vw,38px)] uppercase leading-[1] [font-stretch:115%]">{FREELANCE.title}</p>
              <p className="mt-6 max-w-[52ch] text-[16px] leading-[1.65] opacity-85">{FREELANCE.summary}</p>
              <a
                href={FREELANCE.instagram.url}
                target="_blank"
                rel="noreferrer"
                data-cursor="Instagram"
                className="pill-btn roll-root mt-8 inline-flex items-center gap-3 rounded-full bg-[var(--fg)] px-6 py-3 text-[var(--bg)]"
              >
                <Roll text={`@${FREELANCE.instagram.handle}`} />
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
          <div className="relative h-[84svh] max-md:h-[70svh]" data-slide="right">
            <PhoneViewer src={FREELANCE.screenshot} />
            <p className="t-mono pointer-events-none absolute inset-x-0 bottom-0 text-center opacity-50">Glisser pour tourner</p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ 05 autres */}
      <section ref={reg(5)} id="autres" className="relative overflow-hidden px-[var(--gutter)] py-[24svh]">
        <OutlineBand rows={["Compétitions", "Langues", "Recherche"]} />
        <div className="relative z-[1] md:ml-auto md:max-w-[min(76rem,70vw)]" data-slide="right">
          <div className="flex items-baseline gap-5 md:flex-row-reverse">
            <span className="outline-num text-[clamp(90px,15vw,240px)]">05</span>
            <span className="t-mono opacity-60">Signaux</span>
          </div>
          <h2 className="skewy mt-2 text-[clamp(28px,4.1vw,72px)] font-[300] uppercase leading-[0.95] tracking-[-0.015em] [font-stretch:125%] md:text-right">
            <Split text="Autres" />
          </h2>
          <div className="mt-14 grid grid-cols-1 border-l border-t border-[color-mix(in_srgb,var(--fg)_35%,transparent)] sm:grid-cols-2">
            {EXTRAS.map((x) => (
              <div
                key={x.title}
                className={`flex min-h-[16rem] flex-col gap-8 border-b border-r border-[color-mix(in_srgb,var(--fg)_35%,transparent)] p-6 ${x.wide ? "sm:col-span-2" : ""}`}
              >
                <p className="t-mono flex items-center justify-between gap-4">
                  <span className="opacity-60">{x.title}</span>
                  {x.status ? (
                    <span className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                      <span className="inline-block h-[7px] w-[7px] rounded-full bg-[#c8ff2e]" />
                      {x.status}
                    </span>
                  ) : null}
                </p>
                {x.entries ? (
                  <div className={`grid flex-1 grid-cols-1 gap-8 ${x.wide ? (x.entries.length > 2 ? "md:grid-cols-3" : "md:grid-cols-2") : ""}`}>
                    {x.entries.map((e) => (
                      <div key={e.label} className="flex flex-col">
                        {e.figure ? (
                          <p className="mb-3 flex items-baseline text-[clamp(52px,5.4vw,100px)] font-[200] leading-none tabular-nums [font-stretch:125%]">
                            {e.figure.prefix}
                            <span className="count" data-value={e.figure.value}>
                              0
                            </span>
                            <span className="ml-1 text-[0.42em] opacity-70">{e.figure.suffix}</span>
                          </p>
                        ) : null}
                        <p className="text-[clamp(18px,1.6vw,26px)] uppercase leading-[1.05] [font-stretch:115%]">{e.label}</p>
                        {e.text ? <p className="mt-3 max-w-[46ch] text-[15px] leading-[1.6] opacity-80">{e.text}</p> : null}
                        {e.href !== undefined ? (
                          e.href ? (
                            <a href={e.href} target="_blank" rel="noreferrer" data-cursor="GitHub" className="t-mono mt-4 self-start hover:opacity-60">
                              Voir sur GitHub ↗
                            </a>
                          ) : (
                            <p className="placeholder mt-4 self-start">Lien à venir</p>
                          )
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="placeholder mt-auto self-start">À compléter</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ contact */}
      <section ref={reg(6)} id="contact" className="relative min-h-[130svh]">
        <div className="sticky top-0 flex min-h-svh flex-col justify-end px-[var(--gutter)] pb-[var(--gutter)] pt-28">
          <div className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--gutter)+3.2rem)] h-[24svh]">
            <ShapesField />
          </div>
          <div className="relative mb-[22svh] max-md:mb-[12svh]">
            <p className="t-mono mb-5 opacity-60">Contact</p>
            <h2 className="skewy mb-10 text-[clamp(36px,6vw,104px)] font-[200] uppercase leading-[0.9] tracking-[-0.03em] [font-stretch:125%]">
              <Split text="Me contacter" />
            </h2>
            <div className="key-grid grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-6">
              {PROFILE.contact.map((c, i) => (
                <Key3D
                  key={c.label}
                  index={i}
                  label={c.label}
                  sub={c.value ?? (c.label === "CV" ? "Bientôt disponible" : "À renseigner")}
                  href={c.href}
                  download={c.label === "CV"}
                />
              ))}
            </div>
          </div>
          <div className="t-mono relative flex flex-wrap justify-between gap-6 border-t border-[color-mix(in_srgb,var(--fg)_35%,transparent)] pt-5">
            <span className="opacity-60">© {new Date().getFullYear()} Yanis Kacha</span>
            <button type="button" onClick={() => goSection("hero")} className="opacity-60 hover:opacity-100" data-cursor="Haut">
              Retour en haut ↑
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
