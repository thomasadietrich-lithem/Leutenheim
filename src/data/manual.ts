/**
 * Le manuel du menu (Thomas, 2026-11-12 : « un onglet manuel, avec pour l'instant l'explication des caractéristiques,
 * et des avantages / désavantages »). Chaque entrée : un titre et quelques lignes courtes. Traduit par `en.ts`.
 */
import { RACES } from "./races";

export interface ManualEntry {
  title: string;
  lines: string[];
}

export interface ManualSection {
  title: string;
  intro?: string;
  entries: ManualEntry[];
}

export const MANUAL: ManualSection[] = [
  {
    title: "Races",
    intro: "La race se choisit au début de la partie, avec la classe.",
    entries: Object.values(RACES).filter((r) => r.available).map((r) => ({ title: r.name, lines: [r.tagline, ...r.traits] })),
  },
  {
    title: "Caractéristiques",
    intro: "À chaque niveau, un point, hors combat : Vie ou Attaque. Les autres caractéristiques viennent de votre race et de vos objets ; elles servent surtout aux épreuves des dialogues.",
    entries: [
      { title: "Vie", lines: ["+4 points de vie maximum par point."] },
      { title: "Attaque", lines: ["Monte la caractéristique de votre classe : la Force pour le Guerrier."] },
      {
        title: "Force",
        lines: ["+1 dégât au corps à corps par point.", "Sert aussi à pousser, à enfoncer une porte et à déchirer une toile."],
      },
      {
        title: "Agilité",
        lines: [
          "+1 au tir par point.",
          "+1 classe d'armure tous les 2 points.",
          "Sert aussi à se dégager, à crocheter une serrure et à éviter un piège.",
        ],
      },
      { title: "Intelligence", lines: ["Sert dans les épreuves des dialogues (déchiffrer, comprendre, convaincre par la raison)."] },
      { title: "Charisme", lines: ["Sert dans les dialogues.", "Chaque point baisse les prix du Colporteur de 2 %, jusqu'à 30 %."] },
    ],
  },
  {
    title: "Avantage et désavantage",
    intro: "Une action se joue au d20. Le dé, plus votre bonus, doit atteindre un seuil.",
    entries: [
      {
        title: "Avantage",
        lines: [
          "On lance deux d20 et on garde le meilleur.",
          "Surprise : le monstre ne vous a pas remarqué.",
          "À terre : l'ennemi a été renversé par une poussée.",
          "Embrasure : l'ennemi se tient dans une porte, et pas vous.",
          "Embuscade : vous attendez sans bouger, et l'ennemi débouche d'un angle, d'une porte ou d'une colonne sans vous avoir vu.",
        ],
      },
      {
        title: "Les monstres aussi",
        lines: [
          "Les mêmes règles valent pour eux. Ne vous arrêtez pas dans une porte, et ne foncez pas à l'aveugle derrière un angle.",
          "Un anneau doré sous un monstre veut dire que vous avez l'avantage. Un anneau rouge autour de vous, c'est lui qui l'a.",
          "Jamais les deux à la fois. Si chacun a une raison de l'avoir, il vous revient.",
        ],
      },
      {
        title: "Désavantage",
        lines: [
          "On lance deux d20 et on garde le pire.",
          "Tirer avec un ennemi collé à vous, ou sur une cible que vous ne voyez pas.",
          "Les frondeurs, quand vous êtes abrité derrière une colonne ou un meuble.",
        ],
      },
      { title: "Les deux à la fois", lines: ["Ils s'annulent. On lance un seul d20."] },
    ],
  },
  {
    title: "Attaque d'opportunité",
    intro: "Si vous vous éloignez d'un monstre qui vous a repéré, il vous frappe gratuitement et votre déplacement s'arrête.",
    entries: [
      { title: "Passer une porte", lines: ["Fuir par une porte, en y entrant ou en sortant, ne donne pas de coup gratuit."] },
      { title: "Passer un angle de mur", lines: ["Se glisser derrière un coin de mur ne donne pas de coup non plus. Attendez-le là : il arrivera sans vous voir, et vous aurez l'avantage."] },
      { title: "Se dégager", lines: ["Dans la barre d'actions. Un saut de deux cases, sans coup gratuit, si vous réussissez un jet d'Agilité. Vous gagnez aussi un tour."] },
    ],
  },
  {
    title: "Cloches et alerte",
    intro: "Chaque étage a son niveau d'alerte, la cloche en haut de l'écran. Il monte avec le temps et le bruit.",
    entries: [
      { title: "Le bruit", lines: ["Une porte enfoncée, le gravier, l'eau, les combats."] },
      { title: "Les paliers", lines: ["La cloche sonne à chaque palier.", "À Agité puis Alerte, des renforts arrivent, de plus en plus vite.", "À Traque, tout l'étage sait où vous êtes."] },
      { title: "La cloche d'alarme", lines: ["Sur certains étages, une cloche à vache sur son support. Si vous la sonnez, l'alerte monte d'un palier et les monstres des environs accourent."] },
      { title: "Toucher la cloche du haut", lines: ["Elle explique ce que fait le palier en cours."] },
    ],
  },
];
