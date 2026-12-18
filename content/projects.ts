import type { DisciplineId } from "./disciplines";

/**
 * Registre des relevés (projets).
 *
 * RÈGLE : ne jamais inventer. Tout champ inconnu reste `null` — il s'affiche
 * comme une zone hachurée « non relevé ». Pour publier un projet, remplacez
 * un placeholder (ou ajoutez un objet) et passez `status` à "published".
 * La borne apparaît automatiquement sur le terrain du chapitre, la fiche
 * `/releves/[slug]` est générée statiquement.
 */
/**
 * Schéma d'architecture. Grille : x 0-12, y 0-8 (centre des nœuds).
 * kind : "service" (défaut), "store" (base, file, bucket), "external"
 * (tiers, hors périmètre), "edge" (point d'entrée : passerelle, CDN…).
 */
export interface Diagram {
  nodes: { id: string; label: string; x: number; y: number; kind?: "service" | "store" | "external" | "edge" }[];
  edges: { from: string; to: string; label?: string; async?: boolean }[];
}

export interface Releve {
  slug: string;
  discipline: DisciplineId;
  status: "placeholder" | "published";
  title: string | null;
  /** une phrase — apparaît sur la borne et dans le registre */
  summary: string | null;
  year: string | null;
  role: string | null;

  problem: string | null;
  concept: string | null;
  solution: string | null;
  /** description textuelle ; un schéma pourra être ajouté plus tard */
  architecture: string | null;
  diagram: Diagram | null;
  stack: string[] | null;
  decisions: string[] | null;
  challenges: string[] | null;
  results: string[] | null;
  limitations: string[] | null;
  links: { github: string | null; demo: string | null };
  /** mis en avant dans « Projets » (4 maximum) */
  featured?: boolean;
  /** vignette : chemin dans /public, ex. "/projets/mon-projet.jpg" */
  thumbnail?: string | null;
  /** catégorie affichée (ex. "Dev et IA") ; à défaut, le nom de la discipline */
  category?: string | null;
  /**
   * Fiche « vitrine » : si `trailers` ou `presentation` sont définis, la fiche
   * affiche ces rubriques à la place des sections Problème/Concept/…
   * Une vidéo : `youtube` (identifiant ou lien YouTube, conseillé) ou `file`
   * (chemin d'un .mp4 dans /public). `null` partout = « à venir ».
   */
  trailers?: { title: string; youtube?: string | null; file?: string | null; loop?: boolean }[] | null;
  /** tests / démos : playlist YouTube (lien ou identifiant « PL… ») ou vidéo seule */
  demos?: string | null;
  /** présentation HTML autonome, dans /public (ex. "/projets/aitham/presentation.html") */
  presentation?: string | null;
}

const empty = (slug: string, discipline: DisciplineId): Releve => ({
  slug,
  discipline,
  status: "placeholder",
  title: null,
  summary: null,
  year: null,
  role: null,
  problem: null,
  concept: null,
  solution: null,
  architecture: null,
  diagram: null,
  stack: null,
  decisions: null,
  challenges: null,
  results: null,
  limitations: null,
  links: { github: null, demo: null },
});

export const RELEVES: Releve[] = [
  {
    ...empty("software-01", "software"),
    featured: true,
    title: "Aitham",
    category: "Dev et IA",
    summary: "Une IA qui génère des sites web, tout simplement.",
    thumbnail: "/projets/aitham.webp",
    trailers: [
      { title: "Trailer 1", youtube: "https://youtu.be/stgXpiFV7Iw", loop: true },
      { title: "Trailer 2", youtube: "https://youtu.be/J5Etol6v6cI", loop: true },
    ],
    demos: "PLBjaoHrlkX_c",
    presentation: "/projets/aitham/presentation.html",
  },
  empty("software-02", "software"),
  empty("software-03", "software"),
  {
    ...empty("cyber-01", "cyber"),
    featured: true,
    title: "DataOracle",
    category: "Data",
    summary: "Une plateforme MLOps qui prédit, surveille et réentraîne son modèle en temps réel.",
    thumbnail: "/projets/dataoracle.webp",
    trailers: [{ title: "Trailer", youtube: "https://youtu.be/vJXTuc_6sik", loop: true }],
    demos: "https://youtu.be/f0CqIILZnyI",
    presentation: "/projets/dataoracle/presentation.html",
  },
  empty("cyber-02", "cyber"),
  empty("cyber-03", "cyber"),
  {
    ...empty("cloud-01", "cloud"),
    featured: true,
    title: "MiniSOC",
    category: "Cybersécurité",
    summary: "Un mini centre de sécurité : il collecte les événements des machines, détecte les comportements suspects et fait analyser chaque alerte par une IA locale.",
    thumbnail: "/projets/minisoc.webp",
    trailers: [{ title: "Trailer", youtube: "https://youtu.be/kbJac8WqSbU", loop: true }],
    demos: "https://youtu.be/9oryzVpzXlQ",
    presentation: "/projets/minisoc/presentation.html",
  },
  empty("cloud-02", "cloud"),
  empty("cloud-03", "cloud"),
  { ...empty("lab-01", "lab"), featured: true, category: "OS et IA" },
  empty("lab-02", "lab"),
];

export function relevesOf(d: DisciplineId) {
  return RELEVES.filter((r) => r.discipline === d);
}

export function releveBySlug(slug: string) {
  return RELEVES.find((r) => r.slug === slug) ?? null;
}

/** numéro de relevé : « 02.3 » */
export function codeOf(r: Releve) {
  const order: DisciplineId[] = ["software", "cyber", "cloud", "lab"];
  return `0${order.indexOf(r.discipline) + 1}.${indexOf(r) + 1}`;
}

/** rang dans le chapitre — par slug : les objets traversent la frontière serveur/client */
export function indexOf(r: Releve) {
  return relevesOf(r.discipline).findIndex((x) => x.slug === r.slug);
}

/** Les projets mis en avant (section « Projets » de l'accueil). */
export function featured() {
  return RELEVES.filter((r) => r.featured).slice(0, 4);
}

/** Numéro affiché dans le portfolio : 1, 2, 3, 4 pour les projets mis en avant. */
export function numberOf(r: Releve) {
  const f = featured().findIndex((x) => x.slug === r.slug);
  if (f >= 0) return String(f + 1);
  return String(featured().length + RELEVES.filter((x) => !x.featured).findIndex((x) => x.slug === r.slug) + 1);
}
