/**
 * Section « Autres » : compétitions, langues, recherches, collaborations.
 * Rien n'est inventé : uniquement ce que Yanis a indiqué.
 * - `status` : petite pastille (ex. « En cours »), ou null.
 * - `entries` : null = « À compléter ». Un lien `href: null` s'affiche « Lien à venir ».
 * - `wide` : la carte prend toute la largeur.
 */
export interface ExtraEntry {
  /** grand chiffre animé : value (compté de 0 à value) + suffixe */
  figure?: { value: number; prefix?: string; suffix?: string } | null;
  label: string;
  text?: string | null;
  href?: string | null;
}

export interface Extra {
  title: string;
  status?: string | null;
  wide?: boolean;
  entries: ExtraEntry[] | null;
}

export const EXTRAS: Extra[] = [
  {
    title: "Compétitions",
    wide: true,
    entries: [
      {
        figure: { value: 19, suffix: "/20" },
        label: "Ydays — 2025",
        text: "Meilleure note de groupe obtenue dans le cadre des projets entrepreneuriaux du campus (2025/2026).",
      },
      {
        figure: { value: 61, suffix: "e / 220" },
        label: "Capture The Flag",
        text: "Classement obtenu lors d'une compétition Capture The Flag (CTF) réunissant des étudiants de plusieurs campus Ynov à travers la France.",
      },
    ],
  },
  {
    title: "Langues",
    status: "En cours",
    entries: [{ label: "TOEIC", text: "Objectif : 900+. Pas encore passé." }],
  },
  {
    title: "Collaborations professionnelles",
    status: "En cours",
    entries: null,
  },
  {
    title: "Recherches documentaires",
    wide: true,
    entries: [
      { label: "Architecture AWS sécurisée et scalable", href: "https://github.com/yan1s973/aws-secure-scalable-architecture" },
      { label: "Détection d'intrusion par ML (UNSW-NB15)", href: "https://github.com/yan1s973/ml-intrusion-detection-unsw-nb15" },
      { label: "Étude RAG & LLM", href: "https://github.com/yan1s973/rag-llm-study" },
    ],
  },
];
