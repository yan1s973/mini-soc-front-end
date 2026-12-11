/**
 * Profil. Tout champ `null` s'affiche « non relevé ». Rien n'est inventé.
 */
export const PROFILE = {
  name: "Yanis",
  role: "Étudiant en cybersécurité",
  domains: ["Software Engineering", "Cybersecurity", "Cloud & Infrastructure"],
  /** paragraphe de présentation */
  bio: null as string | null,
  location: null as string | null,
  contact: [
    { label: "GitHub", href: "https://github.com/yan1s973" as string | null, value: "github.com/yan1s973" as string | null },
    { label: "Courriel", href: "mailto:yanis.kacha@ynov.com" as string | null, value: "yanis.kacha@ynov.com" as string | null },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/yanis-kacha-22036b331/" as string | null, value: "in/yanis-kacha" as string | null },
    /** CV : déposer le PDF dans /public (ex. "/cv-yanis-kacha.pdf") et renseigner href */
    { label: "CV", href: "/cv-yanis-kacha.pdf" as string | null, value: "PDF · 1 page" as string | null },
  ],
};
