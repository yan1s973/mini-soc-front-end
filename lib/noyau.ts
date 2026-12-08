/**
 * NOYAU — storyboard et état partagé DOM ↔ moteur.
 * Le scroll produit un index de scène continu ; le moteur interpole ces
 * états (forme du noyau, inversion noir/blanc, cadrage, mot réfracté).
 */

/** mots imprimés sur le mur du studio, révélés à travers le verre */
export const WORDS = ["YANIS", "PROJETS", "CERTIFIÉ", "PARCOURS", "SIGNAUX"] as const;

export interface NScene {
  id: string;
  /** 0 repos · 1 cristal · 2 coque · 3 archipel · 4 fonte */
  state: number;
  /** 0 studio blanc · 1 studio noir */
  invert: number;
  /** décalage de l'objet à l'écran (unités de hauteur d'écran) */
  shift: [number, number];
  /** 1 = cadrage nominal, > 1 = plus loin */
  zoom: number;
  word: number;
  /** faisceau de lumière volumétrique (0-1) */
  beam?: number;
  /** poussière en suspension (0-1) */
  dust?: number;
}

export const NSCENES: NScene[] = [
  // ouverture : studio noir, un faisceau tombe sur le galet, la poussière flotte
  { id: "hero", state: 0, invert: 0, shift: [0, 0.14], zoom: 1.8, word: 0, beam: 0.6, dust: 0.22 },
  // le galet s'éloigne : la sculpture de particules prend la scène
  { id: "profil", state: 0, invert: 1, shift: [0.42, -0.75], zoom: 7, word: 0, beam: 0.55, dust: 0.4 },
  { id: "projets", state: 1, invert: 1, shift: [0.34, 0.3], zoom: 2.9, word: 1, beam: 0.5, dust: 0.6 },
  { id: "certifications", state: 1, invert: 0, shift: [0.38, 0], zoom: 1.05, word: 2, beam: 0.2, dust: 0.3 },
  { id: "experiences", state: 3, invert: 1, shift: [0.42, -0.75], zoom: 7, word: 3, beam: 0.3, dust: 0.4 },
  { id: "autres", state: 4, invert: 1, shift: [-0.6, 0.04], zoom: 1.55, word: 4, beam: 0.7, dust: 0.7 },
  { id: "contact", state: 0, invert: 1, shift: [0, 0.18], zoom: 1.9, word: 0, beam: 1, dust: 0.9 },
];

export const NSCENE_INDEX = Object.fromEntries(NSCENES.map((s, i) => [s.id, i])) as Record<string, number>;

export const nlive = {
  /** index de scène visé (scroll) */
  target: 0,
  /** vitesse de scroll normalisée (0-1) — agite la matière */
  velocity: 0,
  /** impulsion : clic, survol d'un projet */
  pulse: 0,
  /** fiche projet ouverte : l'objet se range dans un coin */
  focus: null as null | { state: number; invert: number },
  /** inversion affichée (amortie) — lue par le DOM pour ses couleurs */
  invert: 0,
  ready: false,
  /** poussière visible (amortie, écrite par le moteur) */
  dust: 0,
  /** page qui a sa propre scène 3D : le noyau se met en veille */
  suspend: false,
  /** progression du chargement (0-1) */
  progress: 0,
};
