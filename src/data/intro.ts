/**
 * Synopsis montré au début de chaque nouvelle partie. NOUVELLE HISTOIRE (Thomas, 2026-12-14, brief
 * `claude/BRIEF_HISTOIRE_POULETS.md`) : quelque chose gratte sous les caves, les poules y descendent, le héros est le
 * volontaire malgré lui. Une ligne par paragraphe ; elles apparaissent l'une après l'autre. La ligne 3 a un trou :
 * la raison pour laquelle on n'a pas reculé, tirée au hasard à chaque nouvelle partie.
 */
export const INTRO_LINES: string[] = [
  "Il y a quelque chose sous les caves de Leutenheim. Ça gratte, la nuit.",
  "Les poules du village y descendent, une par une. Aucune n'est remontée.",
  "On a demandé un volontaire. Tout le monde a reculé d'un pas, sauf vous, {0}.",
  "On vous a donné une épée, dix flèches et une tape dans le dos.",
  "La cave est par là.",
];

/** Pourquoi vous n'avez pas reculé (une au hasard par nouvelle partie, jamais deux fois de suite la même). */
export const VOLUNTEER_REASONS: string[] = [
  "qui n'écoutiez pas",
  "qui laciez votre chaussure",
  "qui dormiez debout",
  "qui regardiez un oiseau",
  "qui aviez la bouche pleine",
  "qui pensiez qu'on distribuait du pain",
  "qui étiez arrivé en retard",
  "qui avez éternué au mauvais moment",
  "qui cherchiez vos clefs",
  "qui croyiez que c'était pour une tombola",
  "qui comptiez les poules",
  "qui teniez encore un œuf à la main",
];

/** Le synopsis selon la race (l'Elfe part avec vingt flèches, Thomas 2026-11-16) et la raison tirée. */
export function introLines(raceId: string, reason = VOLUNTEER_REASONS[0]): string[] {
  const lines = INTRO_LINES.map((l) => l.replace("{0}", reason));
  // Le Halfelin part avec une serpe, un lance-pierre et des pierres (Thomas, 2026-11-16).
  if (raceId === "halfelin") return lines.map((l, i) => (i === 3 ? "On vous a donné une serpe, un lance-pierre, une poche de cailloux et une tape dans le dos." : l));
  if (raceId !== "elfe") return lines;
  return lines.map((l, i) => (i === 3 ? "On vous a donné une épée, vingt flèches et une tape dans le dos." : l));
}

/** Texte d'arrivée de chaque section, à la première arrivée à son premier étage (Thomas, 2026-11-15). */
export const SECTION_LINES: Record<number, string[]> = {
  2: [
    "La Tisseuse ne tissera plus. Dans ses cocons : des Kobolds, des rats, et pas une seule poule. Juste des plumes.",
    "Derrière elle, l'escalier sent la terre mouillée.",
    "Ici les murs luisent, et des champignons poussent dans tous les sens.",
    "Vous avez gagné des cicatrices, perdu des flèches, et il n'y a plus personne pour la tape dans le dos.",
    "Ça gratte plus bas.",
  ],
  // Thomas, 2026-11-21 : « ouvre le 10 » (après le Carillon, l'Ossuaire).
  3: [
    "Le Carillon s'est tu. Ce n'était qu'un champignon qui se prenait pour une cloche. Il sonnait ; il ne grattait pas.",
    "Derrière lui, les marches deviennent blanches : de la craie, et des os.",
    "Ici, pas une torche. Seule la lune tombe par des puits, et les morts aiment sa lumière.",
    "Si vous les abattez dans l'ombre, ils restent couchés. Dans la lune, ils se relèvent.",
    "Ça gratte encore plus bas.",
  ],
};
