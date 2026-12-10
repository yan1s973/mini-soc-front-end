"use client";

import { useEffect, useRef, useState } from "react";

/** Extrait l'identifiant d'une vidéo YouTube (lien complet, youtu.be ou identifiant seul). */
function youtubeId(v: string) {
  const m = v.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : /^[\w-]{11}$/.test(v) ? v : null;
}

function Pending({ label, sub, ratio = "aspect-video" }: { label: string; sub: string; ratio?: string }) {
  return (
    <div className={`placeholder relative flex ${ratio} w-full flex-col justify-between p-5`}>
      <span className="t-mono opacity-60">{sub}</span>
      <span className="flex items-end justify-between gap-4">
        <span className="t-serif text-[clamp(20px,1.8vw,28px)] normal-case">{label}</span>
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-current opacity-50" aria-hidden="true">
          ▶
        </span>
      </span>
    </div>
  );
}

/**
 * Vidéo de projet. YouTube : on n'affiche que l'image et un bouton lecture ;
 * le lecteur (lourd) ne se charge qu'au clic. Fichier local : <video> sans
 * préchargement.
 */
export function VideoSlot({
  title,
  youtube,
  file,
  loop = false,
}: {
  title: string;
  youtube?: string | null;
  file?: string | null;
  /** vidéo muette : lecture automatique en boucle, comme un visuel animé */
  loop?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const id = youtube ? youtubeId(youtube) : null;

  if (id && loop) return <LoopVideo id={id} title={title} />;

  if (id)
    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-[14px] bg-black">
        {playing ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} data-cursor="Lire" className="group absolute inset-0 h-full w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover grayscale transition duration-700 group-hover:scale-[1.03] group-hover:grayscale-0"
            />
            <span className="absolute inset-0 bg-black/25 transition-opacity duration-500 group-hover:opacity-0" />
            <span className="absolute left-5 top-5 t-mono text-white">{title}</span>
            <span className="absolute bottom-5 right-5 grid h-16 w-16 place-items-center rounded-full bg-white text-black transition-transform duration-500 group-hover:scale-110">
              ▶
            </span>
          </button>
        )}
      </div>
    );

  if (file)
    return (
      <video className="aspect-video w-full rounded-[14px] bg-black" src={file} controls preload="none" playsInline aria-label={title} />
    );

  return <Pending label="Vidéo à venir" sub={title} />;
}

/** Présentation HTML autonome, intégrée et ouvrable en plein écran. */
export function Presentation({ src, title }: { src: string | null | undefined; title: string }) {
  if (!src) return <Pending label="Présentation à venir" sub="Présentation interactive" ratio="aspect-[16/10]" />;
  return (
    <div>
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[14px] border border-[color-mix(in_srgb,var(--fg)_25%,transparent)] bg-white">
        <iframe src={src} title={`Présentation — ${title}`} loading="lazy" className="absolute inset-0 h-full w-full" />
      </div>
      <a
        href={src}
        target="_blank"
        rel="noreferrer"
        data-cursor="Ouvrir"
        className="t-mono mt-4 inline-flex items-center gap-3 border border-current px-4 py-3 hover:bg-[var(--fg)] hover:text-[var(--bg)]"
      >
        Ouvrir en plein écran ↗
      </a>
    </div>
  );
}

/**
 * Boucle muette : le lecteur ne se charge que quand la vidéo approche de
 * l'écran, puis tourne seul, sans commandes. Un lien ouvre la vidéo sur
 * YouTube pour la voir en grand.
 */
function LoopVideo({ id, title }: { id: string; title: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "300px" });
    if (host.current) io.observe(host.current);
    return () => io.disconnect();
  }, []);
  const params = `autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1`;
  return (
    <div>
      <div ref={host} className="relative aspect-video w-full overflow-hidden rounded-[14px] bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        {near && (
          <iframe
            className="pointer-events-none absolute left-1/2 top-1/2 h-[112%] w-[112%] -translate-x-1/2 -translate-y-1/2"
            src={`https://www.youtube-nocookie.com/embed/${id}?${params}`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture"
            tabIndex={-1}
          />
        )}
      </div>
      <div className="t-mono mt-3 flex items-center justify-between opacity-70">
        <span>{title}</span>
        <a href={`https://youtu.be/${id}`} target="_blank" rel="noreferrer" data-cursor="YouTube" className="hover:opacity-60">
          Voir en grand ↗
        </a>
      </div>
    </div>
  );
}

/** Playlist YouTube (tests, démos) : un lecteur unique, chargé au clic. */
export function PlaylistSlot({ list, title }: { list: string | null | undefined; title: string }) {
  const [on, setOn] = useState(false);
  // une vidéo seule (youtu.be/…) plutôt qu'une playlist
  if (list && !/list=|^PL/.test(list) && youtubeId(list)) return <VideoSlot title={title} youtube={list} />;
  const id = list ? (list.match(/[?&]list=([\w-]+)/)?.[1] ?? list) : null;
  if (!id) return <Pending label="Playlist à venir" sub={title} />;
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[14px] bg-black">
      {on ? (
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/videoseries?list=${id}&autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setOn(true)} data-cursor="Lire" className="group placeholder absolute inset-0 !mt-0 flex h-full w-full flex-col justify-between p-5 text-left">
          <span className="t-mono opacity-60">{title}</span>
          <span className="flex items-end justify-between gap-4">
            <span className="t-serif text-[clamp(20px,1.8vw,28px)] normal-case">Lancer la playlist</span>
            <span className="grid h-16 w-16 place-items-center rounded-full bg-[var(--fg)] text-[var(--bg)] transition-transform duration-500 group-hover:scale-110">▶</span>
          </span>
        </button>
      )}
    </div>
  );
}
