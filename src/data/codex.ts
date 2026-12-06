/**
 * Contenu de l'encyclopédie (Thomas, 2026-11-13 : « l'encyclopédie n'est pas complète ; vérifie-la à chaque
 * publication »). Le test « encyclopédie complète » (tests/sim.test.ts) échoue si un objet, un monstre, un personnage,
 * un piège ou un état du jeu n'y figure pas. Tout nouveau contenu doit donc avoir sa fiche ici (et sa traduction).
 */
import type { ItemDef } from "./items";
import type { TrapKind } from "./traps";

/** Rubriques des objets : chaque genre d'objet doit être rangé dans une rubrique. */
export const CODEX_ITEM_GROUPS: [string, ItemDef["kind"][]][] = [
  ["Armes de corps à corps", ["melee"]],
  ["Armes à distance et munitions", ["ranged", "ammo"]],
  ["Armures", ["armor"]],
  ["Heaumes", ["hat"]],
  ["Amulettes", ["amulet"]],
  ["Artefacts et bibelots", ["artifact"]],
  ["Sacs", ["bag"]],
  ["Potions et vivres", ["use"]],
  ["Pierres précieuses et or", ["gem", "gold"]],
  ["Divers", ["key", "quest"]],
];

/** Personnages (non hostiles) : découverts quand on les voit. `id` : celui de la partie (PNJ de quête) ou un nom à part. */
export const CODEX_PEOPLE: { id: string; name: string; color: string; description: string }[] = [
  { id: "gluck", name: "Gluck", color: "#e6dcc0", description: "Un Kobold déserteur, pâle et peureux, qui ne pense qu'aux pommes. Selon ce qu'on lui dit, il vend, il donne, il investit, ou il confie une tâche." },
  { id: "soeur", name: "Sœur Osseuse", color: "#f4f7ff", description: "Une nonne squelette très digne, qui ne sait pas qu'elle est morte. Les Kobolds lui ont volé sa cloche, celle qui réveillait Leutenheim. Elle bénit, ou elle maudit." },
  { id: "krik", name: "Krik", color: "#b48ce0", description: "Un Kobold qui ne peut plus mentir depuis une expérience ratée. Il a trahi les siens et revend leur butin." },
  { id: "grum", name: "Grum", color: "#f0d678", description: "Le Kobold fermier, chapeau de paille et salopette. Il ne parle qu'à ceux qui ne marchent pas dans son pré. Sa poule pond de l'or." },
  { id: "morillon", name: "Morillon", color: "#6a8698", description: "Un vieux Kobold cueilleur, masque de toile et hotte d'osier. Il fait pousser des morilles dans les caves de la section 2 et n'aime pas qu'on marche sur ses rangs." },
  { id: "vernis", name: "Vernis", color: "#6e4696", description: "Le Kobold conservateur du hall d'exposition, gilet violet et lorgnon. On lui a volé le Grand Poulet d'Or. Il récompense qui le retrouve, ou qui accepte de poser sur le socle. Il garde un œil sur ses pommes dorées." },
  { id: "maestro", name: "Le Maestro", color: "#2a2630", description: "Le chef d'orchestre de la salle de concert, en queue-de-pie. Sa partition a disparu et l'orchestre ne sait plus jouer. Il ne savait pas très bien avant non plus." },
  { id: "osselet", name: "Maître Osselet", color: "#e8e0c8", description: "Le conservateur du musée de l'ossuaire, un squelette à monocle et nœud papillon qui veille sur son tricératops. Le culte a volé la corne du nez. Rapportez-la et il vous donne une massue taillée dans un fémur." },
  { id: "fossoyeur", name: "Pelle-Creuse", color: "#6a4a2a", description: "Le vieux fossoyeur du cimetière de l'ossuaire, chapeau cabossé, pelle sur l'épaule. Le culte a volé trois os dans ses tombes. Rapportez-les et il vous donne sa pelle. On peut creuser ses tombes fraîches, à ses risques." },
  { id: "bandelette", name: "Dame Bandelette", color: "#e8dcb4", description: "Une momie embaumeuse, polie et très lente. Rapportez ses quatre vases canopes et elle vous embaume : le prochain coup mortel vous laisse à 1 PV. Elle connaît aussi un remède." },
  { id: "boletus", name: "Boletus", color: "#f4f0e4", description: "Un Myconide cuisinier en toque, dans sa cuisine de la champignonnière. Il lui manque trois lueurs rares pour sa soupe de la lune. On peut goûter sa soupe, à ses risques." },
  { id: "clavicule", name: "Sœur Clavicule", color: "#c8d4e8", description: "La sœur aînée de Sœur Osseuse, en voile blanc. Elle garde la vieille chapelle de l'ossuaire. Elle demande qu'on brise le crâne des morts ou qu'on rallume ses cierges d'argent. À qui connaît sa sœur, elle donne son chapelet." },
  { id: "plumeau", name: "Plumeau", color: "#bedcf0", description: "Un vieux greffier enchaîné dans la prison, lunettes au bout du nez. Libérez-le, avec la clef du geôlier ou par la force, et il vous montre le plan de l'étage." },
  { id: "fifrelin", name: "Fifrelin", color: "#c84a3a", description: "Un Kobold en gilet rouge et chapeau haut de forme cabossé. Il organise des combats : Grosse-Dent, le champion, contre Fil-de-Fer, le petit. On peut parier, tricher, ou monter soi-même dans l'arène." },
  { id: "colporteur", name: "Le Colporteur", color: "#7a5aa0", description: "Un marchand voûté, un par section. Il achète, il vend, et il s'en va quand le donjon s'agite trop." },
  { id: "compteur", name: "Le Kobold qui compte", color: "#9cb63e", description: "Derrière une porte percée d'un trou, il répète son nombre. Ne regardez pas par le trou." },
  { id: "poulet", name: "Le poulet", color: "#f6f2e6", description: "Un poulet, tout seul dans le donjon. Ne lui parlez pas : il panique, détale et fonce vers la porte qu'aucune clef ni aucun coup n'ouvre." },
  { id: "bain", name: "Le Kobold du bain", color: "#a8c8ec", description: "Il dort dans sa baignoire, en musique. Réveillé, il se bat à coups de serviette, puis s'enfuit en criant." },
];

/** Pièges : chacun a sa fiche (toujours visible). */
export const CODEX_TRAPS: Record<TrapKind, string> = {
  spikes: "Des pointes jaillissent de la dalle. Un saut d'Agilité permet parfois de les éviter. Plus on descend, plus il y a de pièges cachés. Fouiller la salle avec succès les révèle.",
  pit: "La dalle cède. On tombe, on se blesse, et il faut un tour pour remonter.",
  needle: "Une aiguille empoisonnée. Une piqûre, puis le poison pendant quelques tours.",
  gas: "Un nuage vert sort de la grille. Qui reste dedans est empoisonné.",
  snare: "Un anneau de fils pâles entre les pavés. Qui marche dessus est ligoté par le mycélium et met deux tours à s'en défaire.",
  hooks: "Une fente dans la terre, d'où pointent des crocs de racine. Ils jaillissent, blessent et retiennent un tour.",
  spores: "Des vesses-de-loup à moitié enterrées. Écrasées, elles crèvent en un nuage de spores qui empoisonne la case et ses voisines.",
  tombSlab: "Une dalle de tombe fêlée, marquée d'une croix. Elle bascule et l'on tombe dans le caveau. On se blesse, et il faut un tour pour remonter.",
  boneHands: "Des doigts d'os dépassent entre les dalles. Ils agrippent les chevilles de qui marche dessus : une blessure, et deux tours pour se dégager.",
  censer: "Un brûle-parfum en fer, posé au sol. Il lâche un nuage d'encens violet. Qui reste dedans est engourdi et perd un tour sur deux.",
  moonMirror: "Une dalle ronde en argent poli. Elle renvoie la lune : la lumière tombe autour pendant quelques tours, les morts proches se relèvent, et tout le monde vous voit.",
  pendulum: "Dans les couloirs de l'ossuaire, une lame qui passe un tour sur deux. On la voit venir. Attendez qu'elle remonte pour passer.",
};

/** États (pictos en haut à gauche, bulles au-dessus des monstres) : chaque picto d'état a sa fiche. */
export const CODEX_STATES: { id: string; name: string; description: string }[] = [
  { id: "poison", name: "Empoisonné", description: "On perd des PV à chaque tour, pendant quelques tours." },
  { id: "feu", name: "En feu", description: "1d4 dégâts par tour. Sortez des flammes ou marchez dans l'eau." },
  { id: "ralenti", name: "Englué ou ralenti", description: "Englué, pris dans une toile ou ligoté, on perd le prochain tour à se dégager : ni frapper, ni bouger, ni manger. Un monstre ralenti ne joue qu'un tour sur deux." },
  { id: "tache", name: "Taché", description: "L'encre du Carillon dans les yeux. Votre prochain tir (arc, lance-pierre, javeline) a le désavantage." },
  { id: "sonne", name: "Sonné", description: "Le monstre perd son prochain tour." },
  { id: "cache", name: "Caché", description: "Les monstres ne vous remarquent qu'au contact. Votre première attaque a l'avantage." },
  { id: "torche", name: "Torche allumée", description: "Vous éclairez autour de vous, mais les monstres vous voient venir." },
  { id: "arme_poison", name: "Arme empoisonnée", description: "Vos coups qui portent empoisonnent." },
  { id: "beni", name: "Béni", description: "La pomme dorée de l'autel. +1 à l'attaque et +1 classe d'armure." },
  { id: "protection", name: "Protection", description: "La bénédiction de Sœur Osseuse. +1 classe d'armure." },
  { id: "clarte", name: "Clarté", description: "Le poison dure moitié moins longtemps, sur tout l'étage." },
  { id: "malediction", name: "Malédiction des Kobolds", description: "+2 dégâts contre les Kobolds, sur tout l'étage." },
  { id: "chance", name: "Chance", description: "Vos prochains 1 au dé sont relancés." },
  { id: "oursin", name: "Oursin", description: "Une partie des dégâts reçus au contact revient à l'attaquant." },
  { id: "a_terre", name: "À terre", description: "Renversé par une poussée. Il perd son tour à se relever, et on le frappe avec l'avantage." },
  { id: "geant", name: "Géant", description: "Potion de géant. Deux fois plus grand pendant quelques tours, et deux fois plus fort, mais on ne passe plus les portes. Marche aussi sur les monstres, boss compris." },
  { id: "glissant", name: "Glissant", description: "Potion glissante, pour de bon. Chaque coup reçu fait glisser jusqu'au mur, où l'on se cogne." },
  { id: "accelere", name: "Accéléré", description: "Chaque attaque au contact frappe deux fois." },
  { id: "pierre", name: "Statue ou pétrifié", description: "Potion de pierre. Bue, rien ne vous blesse mais vous ne pouvez rien faire. Lancée, le monstre ne bouge plus et sert d'abri." },
  { id: "rempart", name: "Dernier rempart", description: "Un coup qui devait vous tuer vous laisse debout." },
];
