/**
 * ÉPREUVES DES PNJ, LE MÊME GABARIT POUR TOUS (Thomas, 2026-12-15 : « fais un audit de toutes les quêtes, uniformise
 * l'expérience, il faut un maximum d'épreuves » ; audit : `claude/AUDIT_QUETES.md`).
 *
 * 1. Prendre une quête se joue toujours aux dés, avec deux façons de l'aborder (deux caractéristiques). Réussie : une
 *    prime au rendu. Ratée : la quête quand même, sans prime.
 * 2. Les PNJ à qui il manquait des caractéristiques reçoivent de petites épreuves (un service, une bêtise) : chacun
 *    teste ainsi les quatre (Force, Agilité, Intelligence, Charisme).
 * 3. Au rendu : « Négocier la récompense » (Charisme) ou « Exiger plus » (Force, difficile).
 */
import type { StatId } from "./skills";

export type Dc = "easy" | "medium" | "hard";

/** Les deux façons de prendre une quête offerte jusqu'ici sans épreuve : clef « pnj:choix ». */
export const QUEST_APPROACHES: Record<string, { stat: StatId; label: string }[]> = {
  "grum:hat": [
    { stat: "agilite", label: "« Je grimpe le récupérer, votre chapeau »" },
    { stat: "intelligence", label: "« Je devine où le vent l'a emporté »" },
  ],
  "vernis:poulet": [
    { stat: "force", label: "« Je vous le rapporte sur mon dos, votre poulet »" },
    { stat: "intelligence", label: "« Je suis la piste du voleur »" },
  ],
  "maestro:partition": [
    { stat: "force", label: "« Je la reprends à qui l'a prise »" },
    { stat: "agilite", label: "« Je fouille les coulisses sans un bruit »" },
  ],
  "fossoyeur:ossements": [
    { stat: "charisme", label: "« Comptez sur moi, l'ami : je vous rapporte vos os »" },
    { stat: "agilite", label: "« Je ramasse vos os avant les rats »" },
  ],
  "bandelette:vases": [
    { stat: "force", label: "« Je porterai vos vases, même pleins »" },
    { stat: "agilite", label: "« Je rapporte vos vases sans en casser un »" },
  ],
  "boletus:champis": [
    { stat: "charisme", label: "« Pour votre soupe, chef ! Je cueille vos lueurs »" },
    { stat: "intelligence", label: "« Je sais reconnaître les bonnes lueurs »" },
  ],
  "osselet:corne": [
    { stat: "force", label: "« Je reprends votre corne au voleur »" },
    { stat: "charisme", label: "« Votre musée mérite sa corne »" },
  ],
  "clavicule:cranes": [
    { stat: "force", label: "« Je leur brise le crâne »" },
    { stat: "agilite", label: "« Je les prends de vitesse, vos squelettes »" },
  ],
  "clavicule:cierges": [
    { stat: "intelligence", label: "« Je sais où l'on range les cierges »" },
    { stat: "charisme", label: "« Pour vous, ma sœur, je trouve vos cierges »" },
  ],
  "plumeau:clef": [
    { stat: "charisme", label: "« Je trouve la clef, promis »" },
    { stat: "agilite", label: "« Je trouve la clef, même sous la poussière »" },
  ],
};

/** Difficulté pour prendre une quête. */
export const APPROACH_DC: Dc = "medium";

export const APPROACH_WIN = "(Épreuve réussie : on vous fait confiance. Une prime vous attend au retour.)";
export const APPROACH_LOSE = "(Épreuve ratée : la tâche est à vous quand même, mais sans prime.)";

/** La prime d'une quête bien prise, et celle d'une récompense bien négociée : de l'or, selon la section (1, 2, 3). */
export function questPrime(section: number): number {
  return 4 + 4 * section;
}

export interface NpcTrial {
  id: string;
  label: string;
  stat: StatId;
  dc: Dc;
  win: string[];
  lose: string[];
  reward: { gold?: number; heal?: number; loot?: boolean; item?: "morille"; luck?: boolean };
  penalty?: { hurt?: number; alarm?: number };
}

/** Les petites épreuves ajoutées aux PNJ à qui il manquait des caractéristiques (une fois par rencontre chacune). */
export const NPC_TRIALS: Partial<Record<string, NpcTrial[]>> = {
  fifrelin: [
    {
      id: "ep_fif_muscles",
      label: "Faire peur à Grosse-Dent avant le combat",
      stat: "force",
      dc: "medium",
      win: ["(Vous gonflez les bras. Grosse-Dent recule d'un pas ; la foule hurle.)", "« Ha ! Tiens, pour le spectacle. » (+10 or)"],
      lose: ["(Grosse-Dent vous renifle, puis vous pousse d'un doigt. Vous tombez.)", "« Le public a aimé. Pas vous. » (-2 PV)"],
      reward: { gold: 10 },
      penalty: { hurt: 2 },
    },
    {
      id: "ep_fif_cotes",
      label: "Calculer les cotes à sa place",
      stat: "intelligence",
      dc: "medium",
      win: ["(Vous alignez les chiffres plus vite que lui.)", "« Tu as raison, j'allais me ruiner. Ta part. » (+8 or)"],
      lose: ["(Vous vous perdez entre les dents et les fils.)", "« Laisse. C'est mon métier. »"],
      reward: { gold: 8 },
    },
    {
      id: "ep_fif_foule",
      label: "Chauffer la foule",
      stat: "charisme",
      dc: "easy",
      win: ["(Vous levez les bras : toute l'arène scande votre nom, ou presque.)", "(La chance vous sourit.)"],
      lose: ["(Vous criez. Personne ne suit. Sauf les monstres de l'étage, qui ont entendu.)"],
      reward: { luck: true },
      penalty: { alarm: 6 },
    },
  ],
  morillon: [
    {
      id: "ep_mor_sacs",
      label: "Porter ses sacs de terreau",
      stat: "force",
      dc: "medium",
      win: ["(Trois sacs d'un coup. Morillon siffle.)", "« Des bras comme ça, ça se paie. » (+8 or)"],
      lose: ["(Le sac vous glisse sur le pied.)", "« Doucement, c'est du terreau de premier choix. » (-1 PV)"],
      reward: { gold: 8 },
      penalty: { hurt: 1 },
    },
    {
      id: "ep_mor_cueillir",
      label: "Cueillir une morille sans l'abîmer",
      stat: "agilite",
      dc: "hard",
      win: ["(Pied, chapeau, tout y est. Pas une miette.)", "« Garde-la. Tu l'as méritée. »"],
      lose: ["(Elle s'effrite entre vos doigts.)", "« … Assassin. »"],
      reward: { item: "morille" },
    },
    {
      id: "ep_mor_comestible",
      label: "Reconnaître les champignons comestibles",
      stat: "intelligence",
      dc: "easy",
      win: ["(Vous en goûtez un. Le bon.)", "« Bien vu. Ça requinque. » (+4 PV)"],
      lose: ["(Vous en goûtez un. Le mauvais.)", "« Celui-là, on l'appelle le Regret. » (-2 PV)"],
      reward: { heal: 4 },
      penalty: { hurt: 2 },
    },
  ],
  vernis: [
    {
      id: "ep_ver_pinceau",
      label: "Lui chiper un pinceau pendant qu'il peint",
      stat: "agilite",
      dc: "hard",
      win: ["(Il ne remarque rien : il peint un poulet.)", "(Vous repartez avec quelque chose dans la poche.)"],
      lose: ["« AU VOLEUR ! »", "(Tout l'étage l'a entendu.)"],
      reward: { loot: true },
      penalty: { alarm: 8 },
    },
  ],
};

/** Au rendu d'une quête. */
export const TURNIN_NEGOTIATE = { label: "Négocier la récompense", stat: "charisme" as StatId, dc: "medium" as Dc };
export const TURNIN_DEMAND = { label: "Exiger plus", stat: "force" as StatId, dc: "hard" as Dc };
export const TURNIN_WIN = ["« … Bon. D'accord. Un peu plus. »"];
export const TURNIN_NEGOTIATE_LOSE = ["« C'est déjà généreux, non ? »"];
export const TURNIN_DEMAND_LOSE = ["« Ne me pousse pas. Et oublie la prime. »"];
