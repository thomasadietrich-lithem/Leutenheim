import type { StainColor } from "../core/floor";
import { SOEUR_BUBBLE_ICON, SOEUR_PALETTE, SOEUR_SPRITE } from "./sprites/soeur";
import { POULET, POULET_PALETTE } from "./sprites/poulet";
import { ASSIETTE } from "./sprites/assiette";
import { FERME, FERMIER } from "./sprites/ferme";
import { LightSource } from "../world/fov";
import { Game } from "../core/game";
import { MONSTERS } from "../data/monsters";
import { RULES } from "../data/rules";
import { Actor } from "../entities/actor";
import { Point, Tile } from "../world/map";
import { GUERRIER_PALETTE } from "./sprites/guerrier";
import { heroLook, heroSprites } from "./heroLook";
import { CLOCHE } from "./sprites/cloche";
import { STATUES } from "./sprites/statue";
import { SCHRAT, SCHRAT_PALETTE } from "./sprites/schrat";

/** Kobold frondeur (planche art/frondeur_v2.png) : le dessin du Kobold en orange (Thomas), œil jaune, jaque de cuir sombre
 * et fronde à la place de la maille et de la dague. */
/** Gluck, le Kobold déserteur (quête 01) : le Kobold, mais plus pâle, presque crème, l'œil rond et jaune. */
/** Les bulles au-dessus des PNJ sont remplacées par un « ! » (Thomas, 2026-12-14). */
const NPC_MARK_ONLY = true;
/** Le « ! » des PNJ, 5 × 12 pixels : K contour, Y or, y or sombre, W reflet. */
const NPC_MARK = [
  ".KKK.",
  "KWYyK",
  "KYYyK",
  "KYYyK",
  "KYYyK",
  ".KYK.",
  ".KYK.",
  "..K..",
  ".KKK.",
  "KWYyK",
  "KYyyK",
  ".KKK.",
];
const NPC_MARK_PALETTE: Record<string, string> = { K: "#1a1410", Y: "#ffd75e", y: "#c8942a", W: "#fff6c8" };
/** La bulle de Gluck, 14 × 12 pixels : K contour, # crème, o ombre douce. La pointe descend vers sa tête. */
const GLUCK_BUBBLE = [
  "...KKKKKKKK...",
  ".KK########KK.",
  "K############K",
  "K############K",
  "K############K",
  "K############K",
  "K############K",
  "Ko##########oK",
  ".KKo######oKK.",
  "...KKK##KKK...",
  "......K#K.....",
  ".......K......",
];
const GLUCK_BUBBLE_PALETTE: Record<string, string> = { K: "#1a1410", "#": "#f4ecd2", o: "#d8ccae" };
/**
 * Krik (quête 03) : le dessin du Kobold, recoloré (C, à valider) : écailles mauves, œil vert qui luit (l'expérience ratée
 * du laboratoire), cotte rouillée.
 */
export const KRIK_PALETTE: Record<string, string> = { ...SCHRAT_PALETTE, A: "#9a86c8", a: "#5e4a8e", Y: "#7affa0", L: "#d8cce8", C: "#a0785a", c: "#6a4a32", M: "#8e9a54", m: "#b8c070" };
/** La poule aux œufs d'or (quêtes v3) : le blanc du poulet devient or. */
const GOLD_HEN_PALETTE: Record<string, string> = { ...POULET_PALETTE, W: "#f0c850", S: "#c89a14" };
/** Fifrelin (quête 04) : écailles rouges, œil doré, gilet rouge. */
export const FIFRELIN_PALETTE: Record<string, string> = { ...SCHRAT_PALETTE, A: "#d8664e", a: "#8e2e22", Y: "#ffd84a", L: "#f2c8a8", C: "#c84a3a", c: "#7a1e1a", M: "#e0c070", m: "#a07830" };
/** Le Maestro (salle de concert) : un Kobold en queue-de-pie noire, la dague devenue baguette blanche. */
export const MAESTRO_PALETTE: Record<string, string> = { ...SCHRAT_PALETTE, A: "#a8b48a", a: "#6e7a54", C: "#2a2630", c: "#141018", M: "#f4f0e6", m: "#c8c2b6", L: "#e8e4c8" };
export const GLUCK_PALETTE: Record<string, string> = { ...SCHRAT_PALETTE, A: "#c8d48a", a: "#8e9a54", Y: "#ffe27a", L: "#f2ecc0", C: "#8a6a44", c: "#5a4228", M: "#a07848", m: "#c49a64" };
/** Morillon (section 2) : le Kobold cueilleur, masque et hotte, en blouse bleu-gris (les cueilleurs hostiles sont en brun). */
export const MORILLON_PALETTE: Record<string, string> = { ...MOBS_CHAMPI.cueilleur.palette, C: "#6a8698", c: "#3e5666" };
export const MORILLON_FRAMES = MOBS_CHAMPI.cueilleur.frames;
export const FRONDEUR_PALETTE: Record<string, string> = { ...SCHRAT_PALETTE, A: "#e08a3a", a: "#9c5420", Y: "#f4e04a", C: "#6e4c2e", c: "#40291a", M: "#7a5230", m: "#a4abc8", T: "#cbbf98" };
import { FIRE_PALETTE, FIRE_STAGES } from "./sprites/feu";
import { tr } from "../i18n/i18n";
import { BLOOD, GOLD_PILES, PALETTE as ICON_PALETTE, STATUS_ICONS, itemIconRows, uiIconRows } from "../ui/icons";
import { goldRange } from "../data/loot";
import { DORTOIR } from "./sprites/dortoir";
import { TRAINARDS } from "./sprites/trainards";
import { ARAIGNEE } from "./sprites/araignee";
import { PIEGES } from "./sprites/pieges";
import { PIEGES_CHAMPI } from "./sprites/piegesChampi";
import { PIEGES_OSS } from "./sprites/piegesOss";
import { CHAMPI_SALLES } from "./sprites/champiSalles";
import { ALAMBIC } from "./sprites/alambic";
import { NEIGE } from "./sprites/neige";
import { CULTE } from "./sprites/culte";
import { AFFICHES as AFFICHE_ART } from "./sprites/affiches";
import { ARENE } from "./sprites/arene";
import { TOMBE } from "./sprites/tombe";
import { SPECIALES } from "./sprites/speciales";
import { NUIT } from "./sprites/nuit";
/** Le héros tombé reste couché ce temps-là avant de devenir une tombe. */
const HERO_TOMB_MS = 1400;
import { CONCERT } from "./sprites/concert";
import { EXPO } from "./sprites/expo";
import { TRAINARDS2 } from "./sprites/trainards2";
import { VESSES } from "./sprites/vesses";
import { OSSUAIRE } from "./sprites/ossuaire";
import { CHAPELLE } from "./sprites/chapelle";
import { PRETRESSE } from "./sprites/pretresse";
import { MUSEE } from "./sprites/musee";
import { ENIGME } from "./sprites/enigme";
import { MOBS_CHAMPI } from "./sprites/mobsChampi";
import { MOBS_OSS } from "./sprites/mobsOss";

/** Monstres dessinés en lignes de lettres à états nommés : section 2 (champignons) et section 3 (ossuaire). */
const MOBS_SET: Record<string, { palette: Record<string, string>; frames: Record<string, readonly string[]> }> = { ...MOBS_CHAMPI, ...MOBS_OSS };
import { SALLES as SALLES_V1 } from "./sprites/salles";
import { ATELIERS } from "./sprites/atelier";
import { BOSS } from "./sprites/boss";
import { MARCHAND, MARCHAND_PALETTE } from "./sprites/marchand";
import { MERCHANT } from "../data/merchant";
import type { ItemId } from "../data/items";

/** Le Colporteur caché (planche art/marchand_v1.png) : seuls quelques points de son contour frémissent et ses yeux
 * luisent ; 7 images qui défilent. Calculées une fois (le cache des dessins se repère à la liste de lignes). */
const MERCHANT_GHOST_PALETTE: Record<string, string> = { g: "rgba(190,210,255,0.75)", Y: "rgba(244,224,74,0.55)" };
const MERCHANT_GHOSTS: Record<string, string[][]> = Object.fromEntries(
  (["front", "side", "back"] as const).map((view) => [
    view,
    [...Array(7).keys()].map((t) => MARCHAND[view].map((row, y) => [...row].map((c, x) => (c === "K" && (x * 3 + y * 5 + t) % 7 === 0 ? "g" : c === "Y" ? "Y" : ".")).join(""))),
  ]),
);

/** Dessins des salles à thème récentes (cuisine, prière, torture, forge, alchimiste). */
const SALLES: Record<string, { rows: string[]; palette: Record<string, string> }> = { ...SALLES_V1, ...ATELIERS, ...BOSS };
import { FURNITURE_KINDS, isFlat } from "../data/themedRooms";
import { BAIN } from "./sprites/bain";
import { ZONES } from "./sprites/zones";
import { SECRET } from "./sprites/secret";
import { CHAMPI } from "./sprites/champi";
import { A_TERRE } from "./sprites/aterre";
import { HEROS_V9_TWO } from "./sprites/heros_v9";
import { furnitureCells, type Furniture } from "../world/furnish";
import { cellsOf } from "../core/boss";
import { COLORS, noise, TilePainter } from "./tiles";
import { ESCALIERS_CHAMPI, ESCALIERS_CHAMPI_PALETTE } from "./sprites/escaliersChampi";
import { CARILLON, CARILLON_PALETTE } from "./sprites/carillon";

/** Pincement : la taille des cases est prise quand les doigts ne bougent plus depuis ce temps (ms). */
const ZOOM_SETTLE_MS = 180;
/** Cases redessinées au plus par image après un changement de taille (zoom) : le reste suit aux images suivantes. */
const CELL_BUDGET = 32;

/** Nombre de cases visibles en largeur (écran portrait) : valeur de départ et limites du zoom. */
const COLUMNS = 11;
const MIN_COLUMNS = 6;
/** Taille d'une case dans les dessins (pixels) : le décor est peint à cette taille, puis agrandi d'un nombre entier. */
const NATIVE = 16;
const MAX_COLUMNS = 28;

/** Durée de vie d'un texte flottant (dégâts, « Raté »), en ms. */
const FLOAT_MS = 900;



/** Durée d'un coup (élan de l'attaquant + trace de la lame), en ms. */
const SLASH_MS = 220;
/** Durée du geste de tir à l'arc, et de la grimace quand le héros est blessé. */
const BOW_MS = 320;
const HURT_MS = 260;
/** Le feu d'une fiole ou d'une torche gagne une case de plus toutes les 160 ms. */
const SPREAD_MS = 160;
/** Durée de l'image « se relève », quand le héros n'est plus retenu au sol. */
const GET_UP_MS = 320;
const CORPSE_MS = 1400;
const SHAKE_MS = 320;
type Facing = "down" | "up" | "left" | "right";

/** Un coup porté de (fromX, fromY) vers (x, y). */
interface Slash {
  attackerId: number;
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  color: string;
  age: number;
  /** Faux : simple élan sans trace de lame (rebond contre une porte). */
  arc: boolean;
}

/** Une flèche en vol. */
interface Projectile {
  /** Crachat d'encre du Carillon. */
  ink?: boolean;
  /** Flèche spéciale (empoisonnée, ricochante, de recul) : même dessin qu'au sol. */
  kind?: "poison" | "ricochet" | "recul" | "obsidienne" | "feu";
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  age: number;
  /** Vrai : la flèche tournoie (après un rebond). */
  tumble: boolean;
  /** Une pierre de fronde au lieu d'une flèche. */
  stone?: boolean;
  /** Une javeline (plus épaisse, sans plumes). */
  javelin?: boolean;
}
const PROJECTILE_MS = 170;

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  /** Rang dans la pile (Thomas : les textes d'une même case se superposaient) : 0 en bas, puis au-dessus. */
  slot: number;
}

/**
 * Pixels réels par pixel de page, plafonnés à 2 (Thomas, 2026-11-12 : « une fois installé, le jeu est très lent ») :
 * installé en plein écran sur un téléphone à densité 3, le canevas faisait plus de 3 millions de pixels à redessiner à
 * chaque image ; à 2, c'est 2,25 fois moins, sans différence visible pour du pixel art.
 */
export function screenScale(): number {
  return frameScale ?? crispScale(Math.min(maxScale, zoomCap));
}

/**
 * PIXELS NETS (Thomas, 2026-11-27 : « chute d'images au dézoom, flou, hésitation sur la rangée de pixels en bord de
 * case ; on a déjà rencontré ces bugs, il faut cimenter durablement ») : le canevas est agrandi par le navigateur
 * (`image-rendering: pixelated`) du rapport densité de l'écran ÷ finesse. Si ce rapport n'est pas un NOMBRE ENTIER
 * (densité 3 et finesse 2 → ×1,5 ; densité 2 et finesse 1,25 → ×1,6), certaines rangées de pixels sont doublées et pas
 * d'autres : la carte paraît floue et ses bords de case hésitent d'un pixel quand la vue glisse. La finesse est donc
 * toujours la densité divisée par un entier, la plus grande qui ne dépasse pas `limit` (densité 3 → 1,5 ; 2 → 2 ou 1).
 * Vérifié par `scripts/perf.mjs` (contrôle « pixels nets ») à chaque publication.
 */
export function crispScale(limit: number): number {
  const d = window.devicePixelRatio || 1;
  if (d <= limit) return d;
  return d / Math.ceil(d / limit - 1e-6);
}
/**
 * Vue dézoomée (Thomas, 2026-11-24 : « au dézoom, sur un étage chargé, chutes d'images ») : les cases sont petites, on
 * dessine moins fin (1,25 pixel réel par pixel de page au lieu de 2) ; à l'œil, rien ne change à cette taille.
 */
let zoomCap = Infinity;
/** La finesse lue une fois par image (lire `devicePixelRatio` des milliers de fois par image coûtait cher). */
let frameScale: number | null = null;
/** Plafond de finesse : 2 au départ, baissé tout seul si le téléphone peine (voir `Renderer.lowerQuality`). */
let maxScale = 2;

/** Les tons d'un nuage en pixels : ombre, corps, reflet, et leur opacité. */
interface CloudTones {
  shadow: string;
  body: string;
  light: string;
  shadowAlpha: number;
  bodyAlpha: number;
  lightAlpha: number;
  bubbles?: boolean;
}
const GAS_TONES: CloudTones = { shadow: "#2e5a1e", body: "#7ab84a", light: "#d0f088", shadowAlpha: 0.22, bodyAlpha: 0.3, lightAlpha: 0.3, bubbles: true };
const DISCORD_TONES: CloudTones = { shadow: "#5a1438", body: "#b03a78", light: "#e88ab8", shadowAlpha: 0.4, bodyAlpha: 0.45, lightAlpha: 0.35 };
const INCENSE_TONES: CloudTones = { shadow: "#3a2050", body: "#8a5ab8", light: "#c8a6ec", shadowAlpha: 0.35, bodyAlpha: 0.42, lightAlpha: 0.3 };
const FROST_TONES: CloudTones = { shadow: "#4a7aa8", body: "#bfe6ff", light: "#ffffff", shadowAlpha: 0.35, bodyAlpha: 0.45, lightAlpha: 0.5 };
const FOG_TONES: CloudTones = { shadow: "#000000", body: "#1c1924", light: "#4a4656", shadowAlpha: 0.72, bodyAlpha: 0.78, lightAlpha: 0.38 };
/** Œil de chauve-souris : une ombre voûtée, pas le monstre lui-même. */
const SHADOW_ROWS = [
  "................",
  "................",
  "......oooo......",
  ".....oXXXXo.....",
  "....oXXXXXXo....",
  "....oXoXXoXo....",
  "....oXXXXXXo....",
  "...ooXXXXXXoo...",
  "..oXXXXXXXXXXo..",
  "..oXXXXXXXXXXo..",
  "...oXXXXXXXXo...",
  "...oXXXXXXXXo...",
  "....oXXooXXo....",
  "....oXo..oXo....",
  ".....o....o.....",
  "................",
];
const SHADOW_PALETTE: Record<string, string> = { X: "#0a0612", o: "#4a2e66" };
/** Côté d'un bloc de cases dessiné d'une pièce (performances, Thomas 2026-11-13 : « ralentissements quand la carte est chargée »). */
const CHUNK = 8;
/** Blocs refaits au plus par image juste après un zoom. */
const CHUNK_BUDGET = 4;
/** Une case vide, posée en attendant d'être peinte. */
let blank: HTMLCanvasElement | null = null;
function blankCell(): HTMLCanvasElement {
  if (!blank) {
    blank = document.createElement("canvas");
    blank.width = blank.height = 1;
  }
  return blank;
}
const NEW_CHUNK_BUDGET = 3;

/** Dessine l'état du jeu sur le Canvas. */
/** Les taches qui sont du sang (le réglage « Sang : non » les cache ; suie et flaques de potion restent). */
const BLOOD_COLORS = new Set<StainColor>(["red", "green", "yellow", "black"]);

/** De quel côté se voit un décor accroché au mur : mur du haut (salle dessous), du bas, de gauche, de droite ; les
 *  décors qui vont sur tous les murs (chaînes, alcôves, tonneau creux…) se voient de n'importe quel côté. */
function wallFaces(kind: string): readonly (readonly [number, number])[] {
  if (/Low/.test(kind)) return [[0, -1]];
  if (/SideL/.test(kind)) return [[1, 0]];
  if (/SideR/.test(kind)) return [[-1, 0]];
  if (/^(tapestry|curtain|tapisserieCulte|vitrail|tableau|affiche)/.test(kind)) return [[0, 1]];
  return [[0, 1], [0, -1], [1, 0], [-1, 0]];
}

type StainShown = { color: StainColor; shape: 0 | 1 | 2; turn?: number; spray?: number; dir?: number; ang?: number; size?: number; pool?: boolean };

/** Les trois tons (sombre, moyen, clair) de chaque sang, dans la palette des icônes. */
const SPRAY_TONES: Partial<Record<StainColor, [string, string, string]>> = {
  red: ["1", "2", "3"],
  green: ["4", "5", "6"],
  yellow: ["m", "N", "y"],
  black: ["0", "9", "k"],
};
const SPRAY_DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const sprayMemo = new Map<string, string[]>();

/**
 * GICLURE EN GOUTTES FINES (Thomas, 2026-12-14) : le dessin 16 × 16 d'une tache de sang, toujours le même pour une même
 * graine. Sous la victime (`pool`) : une petite flaque, bord sombre et reflet clair, d'où partent des gouttes dans le
 * sens du coup. Derrière elle : une traînée de gouttes qui entre par le côté du coup et s'évase. `size` (1 à 3) : plus
 * de gouttes, une flaque plus large.
 */
function sprayRows(color: StainColor, seed: number, dir: number, size: number, pool: boolean, ang?: number): string[] | null {
  const tones = SPRAY_TONES[color];
  if (!tones) return null;
  const key = `${color}|${seed}|${dir}|${size}|${pool ? 1 : 0}|${ang ?? ""}`;
  const hit = sprayMemo.get(key);
  if (hit) return hit;
  let s = (seed * 2654435761 + dir * 97 + size * 13) >>> 0 || 1;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const g: string[][] = Array.from({ length: 16 }, () => Array<string>(16).fill("."));
  // Le sens exact (64es de tour) s'il est connu ; sinon les 8 sens des vieilles parties.
  const [ddx, ddy] = ang !== undefined ? [Math.cos((ang / 64) * Math.PI * 2), Math.sin((ang / 64) * Math.PI * 2)] : SPRAY_DIRS[dir % 8];
  const len = Math.hypot(ddx, ddy) || 1;
  const ux = ddx / len;
  const uy = ddy / len;
  const set = (x: number, y: number, c: string) => {
    const X = Math.round(x);
    const Y = Math.round(y);
    if (X >= 0 && X < 16 && Y >= 0 && Y < 16) g[Y][X] = c;
  };
  if (pool) {
    // La flaque, un peu décalée dans le sens du coup.
    const cx = 7.5 + ux * 1.5 + (rnd() - 0.5);
    const cy = 8.5 + uy * 1.5 + (rnd() - 0.5);
    const r = 1.4 + size * 0.7;
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot((x - cx) / (1 + 0.25 * Math.abs(ux)), (y - cy) / (1 + 0.25 * Math.abs(uy))) + (rnd() - 0.5) * 0.9;
        if (d < r - 0.8) g[y][x] = tones[1];
        else if (d < r) g[y][x] = tones[0];
      }
    set(cx - 0.5, cy - 0.8, tones[2]);
  }
  // Les gouttes : elles partent du centre (flaque) ou du bord d'où vient le coup (traînée), et s'évasent.
  const n = (pool ? 5 : 9) + size * (pool ? 4 : 5);
  const ox = pool ? 7.5 : 7.5 - ux * 7;
  const oy = pool ? 8.5 : 8.5 - uy * 7;
  for (let i = 0; i < n; i++) {
    const t = (pool ? 2 + size : 0) + rnd() * (pool ? 6 : 15);
    const spread = (rnd() - 0.5) * (1 + t * 0.55);
    const x = ox + ux * t - uy * spread;
    const y = oy + uy * t + ux * spread;
    const c = rnd() < 0.55 ? tones[1] : rnd() < 0.6 ? tones[0] : tones[2];
    set(x, y, c);
    // Quelques gouttes plus grosses, et des traits étirés dans le sens du coup.
    const r = rnd();
    if (r < 0.25) set(x + ux, y + uy, tones[0]);
    else if (r < 0.4) {
      set(x + 1, y, c);
      set(x, y + 1, tones[0]);
    }
  }
  const rows = g.map((r) => r.join(""));
  sprayMemo.set(key, rows);
  return rows;
}

/** Un nombre entre 0 et 1, toujours le même pour un même entier (le dessin ne tire pas au hasard). */
function hash01(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Les yeux fermés : chaque pixel d'œil (« O ») pris entre deux pixels de peau (« S ») devient un trait de peau sombre. */
const closedCache = new WeakMap<readonly string[], readonly string[]>();
function closedEyes(rows: readonly string[]): readonly string[] {
  const hit = closedCache.get(rows);
  if (hit) return hit;
  const out = rows.map((r) => r.replace(/(?<=S)O(?=S)/g, "s"));
  closedCache.set(rows, out);
  return out;
}

export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  /**
   * Dessin de chaque case (sol, mur, porte, coffre…) gardé en mémoire : il ne dépend que de la carte autour de la case,
   * on ne le refait que si elle change (porte ouverte, coffre vidé) ou si le zoom change. Les ombres, la lumière et
   * les flammes, elles, sont dessinées à chaque image par-dessus.
   */
  private readonly cellCache = new Map<number, { key: string; stamp: number; canvas: HTMLCanvasElement }>();
  /**
   * Les cases déjà vues, regroupées par blocs de 8 × 8 dessinés d'une pièce : une image par bloc au lieu d'une par case
   * (mesuré : des centaines d'appels de dessin en moins par image). Un bloc n'est refait que si une de ses cases change.
   */
  private chunkBudget = 0;
  private furnitureOrder: { source: readonly unknown[]; sig: number; sorted: Furniture[] } | null = null;
  private readonly chunkCache = new Map<number, { key: number; sig: number; canvas: HTMLCanvasElement; complete: boolean }>();
  /** Nombre de cases redessinées depuis le début (pour mesurer l'effet du cache). */
  cellRedraws = 0;
  private width = 0;
  private height = 0;
  private tile = 32;
  private columns = COLUMNS;
  private camX = 0;
  private camY = 0;
  /** Décalage de la vue par rapport au héros, en cases (quand le joueur a fait glisser la carte). */
  private panX = 0;
  private panY = 0;
  /** Position du héros à l'image précédente (pour que la vue décalée reste posée sur le décor). */
  private lastHeroX: number | null = null;
  private lastHeroY: number | null = null;
  private time = 0;
  /** La course du poulet (Thomas, 2026-11-13) : son trajet, le moment du départ, la case de la porte, et ce qu'il faut
   *  faire en défonçant la porte et en touchant le mur. */
  private chickenRun: { path: { x: number; y: number }[]; start: number; door: number; onDoor: () => void; onCrash: () => void; doorDone: boolean; onCell?: (p: { x: number; y: number }) => void; cell: number } | null = null;
  /** Plumes qui retombent après le choc. */
  private feathers: { x: number; y: number; vx: number; vy: number; age: number; spin: number; venom?: boolean }[] = [];
  /** Petites croix de santé qui montent (la Tisseuse qui se soigne, Thomas 2026-11-14). */
  private crosses: { x: number; y: number; age: number; delay: number; sway: number }[] = [];
  /** Statue (potion de pierre) : l'instant où l'animation du héros s'est figée. */
  private heroStoneAt: number | undefined;
  /** Monstres pétrifiés : l'instant où leur animation s'est figée. */
  private stoneAt = new Map<number, number>();
  private floats: FloatingText[] = [];
  /** Gouttes qui jaillissent d'un personnage touché (micro-animation), et ondes du bruit. */
  private drops: { x: number; y: number; vx: number; vy: number; color: string; age: number; life: number }[] = [];

  // ---------- Sensation des coups (Thomas, 2026-12-14 : latence, éclair blanc, recul, vraies giclures) ----------
  /** Force des effets de coup : 0,6 léger, 1 normal, 1,5 fort (réglage « Impact »). */
  private impactScale = 1;
  /** Qui vient d'encaisser : sens du coup (de l'attaquant vers lui), âge (ms) et force. */
  private impacts = new Map<number, { dx: number; dy: number; age: number; power: number }>();
  /** Éclats au point d'impact. */
  private bursts: { x: number; y: number; age: number; color: string; power: number }[] = [];
  /** Réglage « Sang » (Thomas, 2026-11-14) : sans lui, ni taches de sang ni gouttes (les flaques de potion restent). */
  private showBlood = true;

  setBlood(on: boolean): void {
    if (on === this.showBlood) return;
    this.showBlood = on;
    this.cellCache.clear();
    this.chunkCache.clear();
  }
  private ripples: { x: number; y: number; strength: number; age: number }[] = [];
  private slashes: Slash[] = [];
  private projectiles: Projectile[] = [];
  /** Animation du héros : de quel côté il regarde, et depuis combien de temps il tire ou encaisse. */
  private heroFacing: Facing = "down";
  private bowAge = Infinity;
  private hurtAge = Infinity;
  /** Monstres : où chacun regarde, et depuis quand il a été touché (en ms). */
  private monsterFacing = new Map<number, Facing>();
  private monsterHurtAge = new Map<number, number>();
  /** Monstres vaincus : leur corps reste un instant au sol avant de s'effacer. */
  private corpses: { actor: Actor; age: number; facing: Facing; dx: number; dy: number }[] = [];
  /**
   * IMMERSION (Thomas, 2026-11-26) : l'écran tremble sous un gros coup (`shake`), et la flamme vacille quand quelque chose approche dans le noir (`unease`, 0 à 1, posé par main.ts).
   */
  private shakeAmp = 0;
  private shakeAge = 0;
  unease = 0;
  private heroDown = false;
  /** Le héros était retenu au sol à l'image précédente ; jusqu'à quand il montre l'image « se relève ». */
  private heroWasStuck = false;
  private getUpUntil = 0;
  /** Dessins déjà peints, par palette puis par liste de lignes : le Kobold et le frondeur partagent les mêmes lignes avec
   * des couleurs différentes (Thomas : « un Kobold tireur vert » — le cache ne regardait que les lignes). */
  private readonly spriteCache = new WeakMap<Record<string, string>, Map<readonly string[], HTMLCanvasElement>>();

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.resize();
  }

  /** Nombre de fois où le canevas a été recréé (contrôle « pixels nets » de scripts/perf.mjs). */
  resizes = 0;

  /** Pour le contrôle « pixels nets » : densité de l'écran, finesse du canevas, taille d'une case, colonnes. */
  displayInfo(): { dpr: number; scale: number; tile: number; columns: number; resizes: number } {
    const rect = { width: this.canvas.clientWidth };
    return { dpr: window.devicePixelRatio || 1, scale: this.canvas.width / rect.width, tile: this.tile, columns: this.columns, resizes: this.resizes };
  }

  resize(): void {
    this.resizes++;
    // Taille sans l'agrandissement du zoom fluide (une transformation CSS change le rectangle mesuré).
    const rect = { width: this.canvas.clientWidth, height: this.canvas.clientHeight };
    const dpr = screenScale();
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.tile = this.snapTile();
  }

  /** Pixels réels de l'écran par pixel de page (2 ou 3 sur un téléphone). */
  private dpr(): number {
    return screenScale();
  }

  /**
   * Taille d'une case, arrondie à un nombre entier de pixels de l'écran : toutes les cases ont alors exactement la même
   * taille. Sinon, quand la vue glisse, chaque case grandit et rétrécit d'un pixel tour à tour : la carte « gigote » et
   * les cases gardées en mémoire doivent être redessinées sans cesse.
   */
  /**
   * ZOOM PAR PALIERS (Thomas, 2026-12-14 : « le zoom / dézoom bug encore ») : une case fait toujours un nombre ENTIER de
   * fois 16 pixels réels (16 × k), donc chaque pixel du dessin fait k × k pixels de l'écran, au zoom comme au repos. Le
   * décor est peint une seule fois, à la taille du dessin (16 pixels par case), et simplement agrandi ×k : changer de
   * zoom ne repeint plus rien, et rien ne peut gigoter. Le geste fait passer d'un palier à l'autre.
   */
  private snapTile(): number {
    return (NATIVE * this.zoomStep(this.columns, "floor")) / this.dpr();
  }

  /**
   * Le palier (16 × k pixels réels par case) pour un nombre de colonnes. « floor » : le palier juste en dessous, qu'on
   * dessine pendant le geste puis qu'on agrandit en douceur ; « round » : le plus proche, où le zoom vient se poser.
   */
  private zoomStep(columns: number, mode: "floor" | "round"): number {
    const full = this.width * this.dpr();
    const kMin = Math.max(1, Math.ceil(full / (NATIVE * MAX_COLUMNS) - 1e-6));
    const kMax = Math.max(kMin, Math.floor(full / (NATIVE * MIN_COLUMNS) + 1e-6));
    const want = full / columns / NATIVE;
    const k = mode === "floor" ? Math.floor(want + 1e-6) : Math.round(want);
    return Math.min(kMax, Math.max(kMin, k));
  }

  /**
   * ZOOM FLUIDE (Thomas, 2026-12-15 : « pas fan du zoom / dézoom, ça saute par crans ») : on dessine toujours au palier
   * net juste en dessous, et l'écart jusqu'au zoom voulu est fait par le navigateur (agrandissement du canevas, sans
   * rien redessiner). Le geste fini, le zoom glisse jusqu'au palier le plus proche ; là, plus d'agrandissement : les
   * pixels redeviennent parfaitement nets.
   */
  private glideZoom(dt: number): void {
    const settled = performance.now() - this.zoomAt > ZOOM_SETTLE_MS;
    if (settled) {
      const full = this.width * this.dpr();
      const target = full / (NATIVE * this.zoomStep(this.columns, "round"));
      const gap = target - this.columns;
      this.columns = Math.abs(gap) < 0.02 ? target : this.columns + gap * Math.min(1, dt / 70);
    }
    const full = this.width * this.dpr();
    const k = this.zoomStep(this.columns, "floor");
    const scale = Math.max(1, full / this.columns / (NATIVE * k));
    const css = scale > 1.0005 ? `scale(${scale.toFixed(4)})` : "";
    if (css !== this.zoomCss) {
      this.zoomCss = css;
      this.canvas.style.transform = css;
    }
  }
  private zoomCss = "";

  /** Arrondit une position au pixel réel de l'écran le plus proche. */
  private snap(v: number): number {
    const dpr = this.dpr();
    // Un rien en dessous (Thomas, 2026-11-17 : « toute la carte vibre quand je dézoome ») : avec des cases d'un nombre
    // IMPAIR de pixels, la vue centrée tombe pile entre deux pixels ; la moindre poussière de calcul la faisait sauter
    // d'un pixel à l'autre à chaque image. Ce petit biais la range toujours du même côté.
    return Math.round(v * dpr - 1e-3) / dpr;
  }

  /**
   * Le téléphone peine (images trop lentes) : on dessine un peu moins fin (2 → 1,5 → 1). Le pixel art n'en souffre
   * presque pas ; le texte flottant devient un peu moins net. Renvoie faux si on est déjà au plus bas.
   */
  lowerQuality(): boolean {
    const now = crispScale(maxScale);
    if (now <= 1) return false;
    // Un cran plus bas qui reste net (densité ÷ entier).
    maxScale = Math.max(1, now - 0.01);
    if (crispScale(maxScale) === now) return false;
    this.resize();
    return true;
  }

  /** Zoom : facteur > 1 pour agrandir les cases, < 1 pour en voir davantage. */
  zoomBy(factor: number): void {
    this.columns = Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, this.columns / factor));
    // La vraie taille des cases attend la fin du geste (voir `draw`).
    this.zoomAt = performance.now();
  }
  private zoomAt = 0;
  private cellBudget = CELL_BUDGET;

  /** Fait glisser la vue de quelques pixels ; elle reste décalée jusqu'au recentrage. */
  panBy(dxPixels: number, dyPixels: number): void {
    const limit = 24;
    const nx = Math.max(-limit, Math.min(limit, this.panX - dxPixels / this.tile));
    const ny = Math.max(-limit, Math.min(limit, this.panY - dyPixels / this.tile));
    // On déplace aussi la caméra tout de suite, pour que la carte suive le doigt sans retard.
    this.camX += nx - this.panX;
    this.camY += ny - this.panY;
    this.panX = nx;
    this.panY = ny;
  }

  /** Ramène la vue sur le héros (en douceur). */
  recenter(): void {
    this.panX = 0;
    this.panY = 0;
  }

  isPanned(): boolean {
    return Math.abs(this.panX) > 0.5 || Math.abs(this.panY) > 0.5;
  }

  /** Ramène la vue sur le héros tout de suite, sans rien effacer (ouverture de la roue). */
  recenterNow(game: Game): void {
    this.panX = 0;
    this.panY = 0;
    this.camX = game.hero.x;
    this.camY = game.hero.y;
  }

  /** Recentre immédiatement la vue (nouvel étage). */
  snapTo(game: Game): void {
    this.panX = 0;
    this.panY = 0;
    this.lastHeroX = null;
    this.lastHeroY = null;
    this.camX = game.hero.x;
    this.camY = game.hero.y;
    this.floats = [];
    this.shakeAmp = 0;
    this.cellCache.clear();
    this.chunkCache.clear();
    this.slashes = [];
    this.projectiles = [];
    this.bowAge = Infinity;
    this.hurtAge = Infinity;
    this.heroDown = game.over && game.hero.hp <= 0;
  }

  /** Le héros tire à l'arc dans cette direction : il se tourne et tend son arc. */
  heroShoots(dx: number, dy: number): void {
    this.face(dx, dy);
    this.bowAge = 0;
  }

  /** Le héros vient d'être blessé. */
  /** Moment où chaque piège (par case « x,y ») s'est déclenché : il se montre « déclenché » un instant. */
  private trapFlash = new Map<string, number>();

  trapSprung(x: number, y: number): void {
    this.trapFlash.set(`${x},${y}`, performance.now());
  }

  heroHurt(): void {
    this.hurtAge = 0;
  }

  setImpact(level: 0 | 1 | 2): void {
    this.impactScale = [0.6, 1, 1.5][level];
  }

  /**
   * UN COUP PORTE : la cible part un peu en arrière (à l'opposé du coup) puis revient, sa silhouette passe au blanc
   * deux ou trois images, et un éclat jaillit au point de contact. `power` : 1 un coup normal, 1,4 une arme lourde,
   * 1,8 un critique, 0,6 une flèche. Purement visuel : la case ne change pas.
   */
  addImpact(id: number, fromX: number, fromY: number, x: number, y: number, power: number, color = "#ffffff"): void {
    const len = Math.hypot(x - fromX, y - fromY) || 1;
    const dx = (x - fromX) / len;
    const dy = (y - fromY) / len;
    const k = power * this.impactScale;
    this.impacts.set(id, { dx, dy, age: 0, power: k });
    this.bursts.push({ x: x + 0.5 - dx * 0.32, y: y + 0.42 - dy * 0.32, age: 0, color, power: k });
  }

  /** Décalage du recul (en cases) : il part vite (45 ms), puis revient en douceur. */
  private recoil(id: number): Point {
    const im = this.impacts.get(id);
    if (!im) return { x: 0, y: 0 };
    const OUT = 45;
    const BACK = 200;
    const t = im.age;
    const a = t < OUT ? t / OUT : t < BACK ? Math.pow(1 - (t - OUT) / (BACK - OUT), 2) : 0;
    const d = Math.min(0.3, 0.15 * im.power) * a;
    return { x: im.dx * d, y: im.dy * d };
  }

  /** La silhouette est blanche (filtre) pendant l'éclair : 50 à 90 ms selon la force. */
  private flashing(id: number): boolean {
    const im = this.impacts.get(id);
    return !!im && im.age < Math.min(95, 45 + 22 * im.power);
  }
  /** Pendant l'éclair, les dessins (héros, monstres) sortent en blanc pur, à la forme exacte de la silhouette. */
  private whiteOut = false;
  private whites = new WeakMap<Record<string, string>, Record<string, string>>();
  private whiteOf(palette: Record<string, string>): Record<string, string> {
    let w = this.whites.get(palette);
    if (!w) {
      // Blanc pur, sauf le contour très sombre (la forme reste lisible) et les pixels translucides (ombre, lueur), gardés.
      w = Object.fromEntries(
        Object.entries(palette).map(([k, c]) => {
          if (!c.startsWith("#") || c.length > 7) return [k, c];
          const n = parseInt(c.slice(1).padEnd(6, "0"), 16);
          const lum = (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
          return [k, lum < 0.14 ? c : "#ffffff"];
        }),
      );
      this.whites.set(palette, w);
    }
    return w;
  }

  /** L'écran tremble (1 = un gros coup encaissé ; il retombe en un tiers de seconde). */
  shake(power: number): void {
    if (power > this.shakeAmp * (1 - this.shakeAge / SHAKE_MS)) {
      this.shakeAmp = power;
      this.shakeAge = 0;
    }
  }

  /**
   * PORTES (Thomas, 2026-12-14) : la porte qui vole en éclats (morceaux de planches, ou bouts de barreaux pour une grille)
   * et le cadenas qui saute quand on déverrouille (éclats dorés vers le haut).
   */
  /** Bénédictions en cours d'animation (Thomas, 2026-12-14 : « une animation sur toutes les bénédictions »). */
  private blessFx: { x: number; y: number; color: string; age: number }[] = [];

  /** Une bénédiction tombe sur cette case : colonne de lumière, anneau au sol, poussière qui monte (1,1 s). */
  addBlessing(x: number, y: number, color: string): void {
    this.blessFx.push({ x, y, color, age: 0 });
  }

  private drawBlessings(ox: number, oy: number, dt: number): void {
    if (this.blessFx.length === 0) return;
    const { ctx, tile } = this;
    const LIFE = 1100;
    ctx.save();
    for (const b of this.blessFx) {
      b.age += dt;
      const t = Math.min(1, b.age / LIFE);
      const fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      const cx = ox + (b.x + 0.5) * tile;
      const feet = oy + (b.y + 0.85) * tile;
      // La colonne : elle descend d'en haut puis s'efface.
      const top = feet - tile * 2.6 * Math.min(1, t * 3);
      const w = tile * (0.55 - 0.25 * t);
      const g = ctx.createLinearGradient(0, top, 0, feet);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.6, hexA(b.color, 0.35 * fade));
      g.addColorStop(1, hexA(b.color, 0.6 * fade));
      ctx.fillStyle = g;
      ctx.fillRect(Math.round(cx - w / 2), Math.round(top), Math.round(w), Math.round(feet - top));
      // L'anneau au sol qui s'élargit.
      ctx.strokeStyle = hexA(b.color, 0.8 * fade);
      ctx.lineWidth = Math.max(2, tile * 0.07);
      ctx.beginPath();
      ctx.ellipse(cx, feet, tile * (0.2 + 0.55 * t), tile * (0.08 + 0.2 * t), 0, 0, Math.PI * 2);
      ctx.stroke();
      // Des grains de lumière qui montent en tournant autour du héros.
      const px = Math.max(2, Math.round(tile / 12));
      for (let i = 0; i < 10; i++) {
        const a = i * 0.63 + t * 6;
        const rise = ((t * 1.4 + i / 10) % 1) * tile * 1.6;
        const gx = cx + Math.cos(a) * tile * 0.36;
        const gy = feet - rise + Math.sin(a) * tile * 0.08;
        ctx.fillStyle = i % 3 === 0 ? hexA("#ffffff", fade) : hexA(b.color, fade);
        ctx.fillRect(Math.round(gx), Math.round(gy), px, px);
      }
    }
    ctx.restore();
    this.blessFx = this.blessFx.filter((b) => b.age < LIFE);
  }

  addDoorBurst(x: number, y: number, kind: "wood" | "iron" | "lock"): void {
    const shades = kind === "wood" ? ["#9a6a34", "#b9824a", "#5a3817", "#7a5230"] : kind === "iron" ? ["#a4abc8", "#7f88a6", "#3a4058", "#c03a1a"] : ["#f0c050", "#ffd84a", "#a87c1c", "#fff3b0"];
    const n = kind === "lock" ? 12 : 18;
    for (let i = 0; i < n; i++) {
      const a = kind === "lock" ? -Math.PI / 2 + (Math.random() - 0.5) * 2.2 : Math.random() * Math.PI * 2;
      const v = (kind === "lock" ? 2.2 : 1.6) + Math.random() * 2.4;
      this.drops.push({
        x: x + 0.5, y: y + (kind === "lock" ? 0.5 : 0.45),
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.4,
        color: shades[i % shades.length], age: 0, life: 280 + Math.random() * 260,
      });
    }
    this.addSparks(x, y, x, y);
  }

  /** Coup qui ricoche sur une armure : des étincelles jaillissent, côté attaquant. */
  addSparks(x: number, y: number, fromX: number, fromY: number): void {
    const bx = Math.sign(fromX - x) * 0.3;
    const by = Math.sign(fromY - y) * 0.3;
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 1.6 + Math.random() * 2;
      this.drops.push({
        x: x + 0.5 + bx, y: y + 0.35 + by,
        vx: Math.cos(a) * v + bx * 3, vy: Math.sin(a) * v - 2,
        color: ["#fff6d0", "#ffd75e", "#ff9a30"][i % 3], age: 0, life: 160 + Math.random() * 120,
      });
    }
  }

  /** Un monstre vient d'être blessé : il s'éclaire un instant. */
  monsterHurt(id: number): void {
    this.monsterHurtAge.set(id, 0);
  }

  /** Un monstre est vaincu : son corps reste étendu une seconde, puis s'efface. */
  monsterDies(actor: Actor, from?: Point): void {
    // Morts du boss de la section 3 (Thomas, 2026-11-24 : « une animation quand le grand squelette meurt » ; « quand la
    // Prêtresse est morte, une animation, et j'ai eu l'araignée KO à la place ») : le Colosse s'écroule en pluie d'os,
    // la Prêtresse se défait en lumière qui monte. Leurs morceaux (bras, crâne) tombent en poussière ; la cloche du
    // Carillon reste à terre (dessinée à part).
    if (actor.defId === "colosse") {
      this.crumbles.push({ art: PRETRESSE.co_000, x: actor.x + 1.5, bottom: actor.y + 3, scale: 1, mode: "fall", age: 0, life: 2600 });
      return;
    }
    if (actor.defId === "pretresse") {
      this.crumbles.push({ art: PRETRESSE.pr_dead, x: actor.x + 0.5, bottom: actor.y + 1, scale: 0.7, mode: "rise", age: 0, life: 3000 });
      return;
    }
    if (actor.defId === "brasColosse" || actor.defId === "craneColosse") {
      this.addPuff(actor.x, actor.y);
      return;
    }
    if (actor.defId === "carillon") return;
    // Il tombe dans le sens du coup (Thomas, 2026-11-26 : « des morts qui comptent ») : repoussé d'un quart de case.
    const dx = from ? Math.sign(actor.x - from.x) : 0;
    const dy = from ? Math.sign(actor.y - from.y) : 0;
    const n = Math.hypot(dx, dy) || 1;
    this.corpses.push({ actor, age: 0, facing: dx < 0 ? "left" : dx > 0 ? "right" : (this.monsterFacing.get(actor.id) ?? "down"), dx: dx / n, dy: dy / n });
  }

  /** Un grand sprite qui se défait pixel par pixel : `fall` (les os s'écroulent et rebondissent), `rise` (la lumière monte). */
  private crumbles: { art: { rows: readonly string[]; palette: Record<string, string> }; x: number; bottom: number; scale: number; mode: "fall" | "rise"; age: number; life: number }[] = [];

  private drawCrumbles(ox: number, oy: number, dt: number): void {
    const { ctx, tile } = this;
    this.crumbles = this.crumbles.filter((c) => (c.age += dt) < c.life);
    for (const c of this.crumbles) {
      const rows = c.art.rows;
      const u = (tile / 16) * c.scale;
      const w = rows[0].length * u;
      const h = rows.length * u;
      const left = ox + c.x * tile - w / 2;
      const top = oy + c.bottom * tile - h;
      const ground = oy + c.bottom * tile;
      const t = c.age / 1000;
      const k = c.age / c.life;
      const fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      if (c.mode === "rise" && c.age < 500) {
        // L'éclair de lune, au moment où elle tombe.
        const g = ctx.createRadialGradient(left + w / 2, top + h / 2, tile * 0.1, left + w / 2, top + h / 2, tile * 2);
        g.addColorStop(0, `rgba(210,180,255,${(0.7 * (1 - c.age / 500)).toFixed(2)})`);
        g.addColorStop(1, "rgba(210,180,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(left - tile * 2, top - tile * 2, w + tile * 4, h + tile * 4);
      }
      for (let j = 0; j < rows.length; j++) {
        const row = rows[j];
        for (let i = 0; i < row.length; i++) {
          const ch = row[i];
          if (ch === "." || ch === " ") continue;
          const color = c.art.palette[ch];
          if (!color) continue;
          const r1 = hash01(i * 31 + j * 17 + 7);
          const r2 = hash01(i * 13 + j * 29 + 11);
          let x = left + i * u;
          let y = top + j * u;
          if (c.mode === "fall") {
            // Les rangées du haut partent un peu après ; chute avec la pesanteur, petit rebond au sol, un peu d'écart.
            const start = 0.15 + 0.35 * (1 - j / rows.length) + 0.15 * r1;
            const s = Math.max(0, t - start);
            const drop = 0.5 * 9 * s * s * tile;
            const floorY = ground - u - r2 * tile * 0.35;
            y = Math.min(y + drop, floorY);
            x += (r1 - 0.5) * s * tile * 1.2;
            ctx.globalAlpha = fade;
          } else {
            // Chaque pixel s'élève en ondulant et pâlit.
            const start = 0.2 + 0.6 * r1;
            const s = Math.max(0, t - start);
            y -= s * tile * (0.8 + 0.8 * r2);
            x += Math.sin(s * 4 + r2 * 6) * tile * 0.12 * s;
            ctx.globalAlpha = s > 0 ? Math.max(0, fade * (1 - s / 2.2)) : fade;
          }
          ctx.fillStyle = c.mode === "rise" && t > 0.2 + 0.6 * r1 ? "#d8c4ff" : color;
          ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(u), Math.ceil(u));
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  /** Le héros est tombé : il reste étendu au sol. */
  /**
   * POTION DE GÉANT ANIMÉE (Thomas, 2026-11-26 : « une animation au moment de la boire, à la sortie de l'inventaire, et
   * quand l'effet se termine ») : le héros grandit par à-coups (trois secousses, il dépasse un peu, se pose) dans un
   * éclat violet ; à la fin, il rapetisse d'un coup, avec un petit nuage. `heroGrows(false)` : la fin.
   */
  heroGrows(up: boolean): void {
    this.growAnim = { up, start: this.time };
    const h = this.lastHeroCell;
    if (h) {
      for (const [dx, dy] of [[0, 0], [0.4, -0.3], [-0.4, -0.3], [0, -0.6]]) this.addPuff(h.x + dx, h.y + dy);
    }
  }
  private growAnim: { up: boolean; start: number } | null = null;
  private lastHeroCell: { x: number; y: number } | null = null;
  /** Le dessin du héros (calques compris), pour son reflet. */
  private lastHeroLook: { frames: Record<string, readonly (readonly string[])[]>; palette: Record<string, string> } | null = null;
  /** La taille du héros (1 ou 1,5), pendant l'animation aussi. */
  private heroGiantScale(grown: boolean): number {
    const a = this.growAnim;
    if (!a) return grown ? 1.5 : 1;
    const t = (this.time - a.start) / 900;
    if (t >= 1) {
      this.growAnim = null;
      return grown ? 1.5 : 1;
    }
    if (a.up) {
      // Trois paliers qui tremblent, puis un dépassement qui se pose.
      const steps = t < 0.6 ? Math.floor(t / 0.2) + 1 : 3;
      const base = 1 + (0.5 * steps) / 3;
      const shake = t < 0.6 ? 0.04 * Math.sin(t * 90) : 0.12 * Math.sin((t - 0.6) * Math.PI * 2.5) * (1 - t);
      return base + shake;
    }
    // Il rapetisse d'un coup, rebondit un peu.
    return 1 + 0.5 * Math.max(0, 1 - t * 3) + 0.06 * Math.sin(t * 20) * (1 - t);
  }

  heroFalls(): void {
    this.heroDown = true;
    this.heroDownAt = this.time;
  }
  /** Quand le héros est tombé : un instant couché, puis il devient une tombe (Thomas, 2026-11-24). */
  private heroDownAt = 0;

  /** Le héros se relève (partie d'essai : bouton « Revivre »). */
  heroRises(): void {
    this.heroDown = false;
  }

  private face(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    this.heroFacing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
  }

  /** Nombre de petites images créées (pour les mesures : il doit rester stable une fois l'étage affiché). */
  spriteMisses = 0;

  /** Une image de sprite (rangées de lettres) peinte une fois pour toutes sur un petit canevas 16×16. */
  private sprite(rows: readonly string[], palette: Record<string, string> = GUERRIER_PALETTE): HTMLCanvasElement {
    if (this.whiteOut) palette = this.whiteOf(palette);
    let byRows = this.spriteCache.get(palette);
    if (!byRows) {
      byRows = new Map();
      this.spriteCache.set(palette, byRows);
    }
    let c = byRows.get(rows);
    if (!c) {
      this.spriteMisses++;
      c = document.createElement("canvas");
      c.width = rows[0].length;
      c.height = rows.length;
      const g = c.getContext("2d")!;
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const color = palette[row[x]];
          if (!color) continue;
          g.fillStyle = color;
          g.fillRect(x, y, 1, 1);
        }
      });
      byRows.set(rows, c);
    }
    return c;
  }

  /** Le héros : son sprite selon ce qu'il fait (repos, marche, coup d'épée, tir, blessure, mort) et où il regarde. */
  private drawHero(game: Game, at: Point, ox: number, oy: number, progress: number): void {
    const { ctx, tile } = this;
    const h = game.hero;
    this.lastHeroCell = { x: h.x, y: h.y };
    const mdx = h.x - h.fromX;
    const mdy = h.y - h.fromY;
    const moving = progress < 1 && (mdx !== 0 || mdy !== 0);
    const slash = this.slashes.find((sl) => sl.attackerId === h.id);
    if (slash) this.face(slash.x - slash.fromX, slash.y - slash.fromY);
    else if (moving && this.bowAge >= BOW_MS) this.face(mdx, mdy);
    const dir = this.heroFacing === "down" ? "Down" : this.heroFacing === "up" ? "Up" : "Side";
    // Le héros en calques (Thomas, 2026-11-16) : sa race, et ce qu'il porte (armure, casque, arme, arc).
    const gear = game.equipment;
    const look = heroSprites(heroLook(game.race.id, { armor: gear.armor?.defId, hat: gear.hat?.defId, melee: gear.melee?.defId, ranged: gear.ranged?.defId }));
    const F = look.frames;
    this.lastHeroLook = look;
    // À TERRE : retenu (fosse, toile, lacet, racines), il est couché et se débat ; libéré, il se relève un instant.
    // …et renversé par l'onde du Carillon (Thomas, 2026-11-17 : « implémente les sprites couchés à terre »).
    const stuck = !this.heroDown && ((h.stuck ?? 0) > 0 || ((h.prone ?? 0) > 0 && !this.proneHold));
    if (this.heroWasStuck && !stuck) this.getUpUntil = this.time + GET_UP_MS;
    this.heroWasStuck = stuck;
    let rows: readonly string[];
    if (this.heroDown) rows = F.dead[0];
    else if (this.hurtAge < HURT_MS) rows = F.hurt[0];
    else if (slash) rows = F[`sword${dir}`][Math.min(2, Math.floor((3 * slash.age) / SLASH_MS))];
    else if (this.bowAge < BOW_MS) rows = F[`bow${dir}`][this.bowAge < BOW_MS * 0.5 ? 0 : 1];
    else if (stuck) rows = F[`prone${Math.floor(Math.abs(this.time) / 260) % 2}`][0];
    else if (this.time < this.getUpUntil) rows = F.getUp[0];
    else if (moving) rows = F[`walk${dir}`][(((h.x + h.y) & 1) * 2 + (progress < 0.5 ? 0 : 1)) % 4];
    else {
      const idle = F[`idle${dir}`];
      // Le temps peut être très légèrement négatif à la toute première image : on prend sa valeur absolue.
      rows = idle[Math.floor(Math.abs(this.time) / 520) % idle.length];
      // Au repos (Thomas, 2026-11-24) : les yeux se ferment (un pixel d'œil, entouré de peau, devient un trait de peau sombre).
      if (game.isResting()) rows = closedEyes(rows);
    }
    const cx = ox + (at.x + 0.5) * tile;
    const cy = oy + (at.y + 0.5) * tile;
    // « Le PJ devient une tombe » (Thomas, 2026-11-24) : après sa chute, une pierre tombale à sa place.
    if (this.heroDown && this.time - this.heroDownAt > HERO_TOMB_MS) {
      const art = TOMBE.tombeHerosVide;
      const size = Math.round(tile);
      const smooth0 = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.sprite(art.rows, art.palette), Math.round(cx - size / 2), Math.round(cy + tile * 0.5 - size), size, size);
      ctx.imageSmoothingEnabled = smooth0;
      return;
    }
    // Ombre au sol.
    ctx.fillStyle = "rgba(10,8,16,0.45)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + tile * 0.4, tile * 0.3, tile * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    // Le sprite dépasse un peu de sa case pour que le personnage ait la taille d'un occupant, armes comprises.
    // Potion de géant : une fois et demie plus grand, pieds au même niveau.
    const giant = this.heroGiantScale((game.hero.grown ?? 0) > 0);
    const size = Math.round(tile * 1.3 * giant);
    const top = Math.round(cy + tile * 0.53 - size);
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(Math.round(cx), 0);
    if (this.heroFacing === "left") ctx.scale(-1, 1);
    // Caché : le héros devient gris et à demi effacé.
    if (game.hidden) {
      ctx.globalAlpha = 0.55;
      ctx.filter = "grayscale(1) brightness(0.8)";
    }
    ctx.drawImage(this.sprite(rows, look.palette), -size / 2, top, size, size);
    ctx.restore();
    ctx.imageSmoothingEnabled = smooth;
    // …et de petits « z » montent lentement, de plus en plus grands, puis s'effacent.
    if (game.isResting() && !moving) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let k = 0; k < 3; k++) {
        const life = ((Math.abs(this.time) / 2400 + k / 3) % 1);
        const sz = Math.round(tile * (0.38 + 0.3 * life));
        ctx.font = `${sz}px "VT323", "Courier New", monospace`;
        ctx.globalAlpha = life < 0.15 ? life / 0.15 : 1 - (life - 0.15) / 0.85;
        const zx = cx + tile * (0.5 + 0.35 * life + 0.08 * Math.sin(life * 6));
        const zy = top + tile * (0.35 - 0.8 * life);
        ctx.lineWidth = Math.max(2, tile * 0.08);
        ctx.strokeStyle = "#120d08";
        ctx.strokeText("z", zx, zy);
        ctx.fillStyle = "#e8f0ff";
        ctx.fillText("z", zx, zy);
      }
      ctx.restore();
    }
  }

  private smoke: { x: number; y: number; age: number; life: number; drift: number; size: number }[] = [];
  /** Petits nuages « Pouf ! » (Gluck qui disparaît) : une case, environ 0,6 s. */
  private puffs: { x: number; y: number; age: number; poison?: boolean; arcane?: boolean }[] = [];
  /** Après un lancer, les monstres ne bougent qu'une fois l'objet tombé : leur avancée dans le pas (null : comme le héros). */
  monsterProgress: number | null = null;
  /** Cases dont le feu ou le gaz ne doit apparaître qu'à l'éclatement de la fiole (clé « x,y » → instant). */
  private held = new Map<string, number>();

  /** La fiole vole encore : son feu ou son gaz n'apparaît qu'à l'éclatement (Thomas, 2026-11-12). */
  /** Les taches déjà montrées une fois (les autres attendent leur coup). */
  private bloodKnown = new WeakMap<object, StainShown>();
  /** Coups pas encore montrés : leurs cases gardent leur sang neuf caché (au plus 3 s, par sécurité). */
  private bloodHolds = new Map<object, { cells: Set<number>; until: number }>();

  /** Le sang neuf autour de cette case attend `releaseBlood(clef)` : le moment où le coup se voit. */
  holdBlood(key: object, game: Game, x: number, y: number): void {
    const cells = new Set<number>();
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (game.map.inBounds(x + dx, y + dy)) cells.add(game.map.index(x + dx, y + dy));
    this.bloodHolds.set(key, { cells, until: performance.now() + 3000 });
  }

  releaseBlood(key: object): void {
    this.bloodHolds.delete(key);
  }

  holdEffects(cells: { x: number; y: number }[], ms: number, from?: { x: number; y: number }): void {
    // LE FEU PART DE L'IMPACT (Thomas, 2026-12-14, « je te l'ai demandé dix fois ») : chaque case attend en plus un
    // instant par case de distance au point d'impact ; les flammes (et le gaz) gagnent de proche en proche.
    for (const c of cells) {
      const ring = from ? Math.abs(c.x - from.x) + Math.abs(c.y - from.y) : 0;
      const until = this.time + ms + ring * SPREAD_MS;
      const k = `${c.x},${c.y}`;
      this.held.set(k, Math.max(until, this.held.get(k) ?? 0));
    }
  }

  private isHeld(x: number, y: number): boolean {
    const until = this.held.get(`${x},${y}`);
    if (until === undefined) return false;
    if (this.time >= until) {
      this.held.delete(`${x},${y}`);
      return false;
    }
    return true;
  }

  /** Le poulet détale le long de ce trajet (cases), à toute allure ; `door` : la case de la porte qu'il défonce. */
  runChicken(path: { x: number; y: number }[], door: { x: number; y: number } | undefined, onDoor: () => void, onCrash: () => void, onCell?: (p: { x: number; y: number }) => void): void {
    const di = door ? path.findIndex((p) => p.x === door.x && p.y === door.y) : -1;
    this.chickenRun = { path, start: performance.now(), door: di < 0 ? path.length - 1 : di, onDoor, onCrash, doorDone: false, onCell, cell: -1 };
  }

  /** Les poulets du trou tombent : instant de début de la chute (Thomas, 2026-11-24). */
  chickenRingFall(): void {
    this.ringFallAt = this.time;
  }
  private ringFallAt: number | null = null;

  /**
   * LE TROU AUX POULETS (Thomas, 2026-11-24) : un trou de terre au milieu de la salle ; trois poulets se courent après en
   * cercle tout autour ; à la chute, chacun à son tour glisse en spirale vers le trou et disparaît dedans.
   */
  private drawChickenRing(game: Game, ox: number, oy: number): void {
    const r = game.chickenRing();
    if (!r || !game.isExplored(r.x, r.y)) return;
    const { ctx, tile } = this;
    const hx = ox + (r.x + 0.5) * tile;
    const hy = oy + (r.y + 0.55) * tile;
    // Le trou : bord de terre, fond noir.
    ctx.fillStyle = "#4a3828";
    ctx.beginPath();
    ctx.ellipse(hx, hy, tile * 0.46, tile * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#08060a";
    ctx.beginPath();
    ctx.ellipse(hx, hy + tile * 0.03, tile * 0.36, tile * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    if (r.fallen && r.searched) return;
    // Après la chute : deux plumes au bord du trou.
    const since = this.ringFallAt === null ? Infinity : this.time - this.ringFallAt;
    if (r.fallen && since > 1600) {
      ctx.fillStyle = "#f6f2e6";
      ctx.fillRect(Math.round(hx - tile * 0.25), Math.round(hy - tile * 0.2), Math.ceil(tile / 8), Math.ceil(tile / 16));
      ctx.fillRect(Math.round(hx + tile * 0.18), Math.round(hy + tile * 0.12), Math.ceil(tile / 8), Math.ceil(tile / 16));
      return;
    }
    if (!game.isVisible(r.x, r.y) && !(r.fallen && since < 1600)) return;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let k = 0; k < 3; k++) {
      const a = (this.time / 1600) * Math.PI * 2 + (k * Math.PI * 2) / 3;
      let rad = 1;
      let scale = 1;
      if (r.fallen) {
        const s = Math.max(0, Math.min(1, (since - k * 350) / 600));
        rad = 1 - s;
        scale = 1 - 0.7 * s;
        if (s >= 1) continue;
      }
      const px = hx + Math.cos(a) * tile * rad;
      const py = hy + Math.sin(a) * tile * rad * 0.75;
      // Il court vers la gauche ou la droite selon son sens sur le cercle.
      const mirror = -Math.sin(a) < 0;
      const size = Math.round(tile * 0.8 * scale);
      const rows = Math.floor(this.time / 90 + k) % 2 === 0 ? POULET.run : POULET.idle;
      ctx.save();
      ctx.translate(Math.round(px), 0);
      if (mirror) ctx.scale(-1, 1);
      ctx.drawImage(this.sprite(rows, POULET_PALETTE), -size / 2, Math.round(py - size * 0.85), size, size);
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = smooth;
  }

  /** Les poules du pré (ferme) : elles trottinent d'une case à l'autre et picorent. */
  private drawHens(game: Game, ox: number, oy: number, progress: number): void {
    const farm = game.farm();
    if (!farm) return;
    const { ctx, tile } = this;
    for (const [i, h] of farm.hens.entries()) {
      const x = h.fromX + (h.x - h.fromX) * progress;
      const y = h.fromY + (h.y - h.fromY) * progress;
      if (!game.isVisible(h.x, h.y)) continue;
      const moving = progress < 1 && (h.x !== h.fromX || h.y !== h.fromY);
      const peck = !moving && Math.floor((this.time + i * 700) / 380) % 5 === 0;
      const rows = moving && Math.floor(this.time / 90) % 2 === 0 ? POULET.run : POULET.idle;
      const size = Math.round(tile * 0.66);
      const cx = Math.round(ox + (x + 0.5) * tile);
      const top = Math.round(oy + (y + 1) * tile - size - tile * 0.08 + (peck ? tile * 0.04 : 0));
      ctx.fillStyle = "rgba(10,8,16,0.35)";
      ctx.beginPath();
      ctx.ellipse(cx, oy + (y + 0.86) * tile, tile * 0.18, tile * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      ctx.translate(cx, 0);
      // Elles regardent là où elles vont (le dessin regarde à gauche).
      if (h.x > h.fromX || (h.x === h.fromX && (i + Math.floor(this.time / 3000)) % 2 === 1)) ctx.scale(-1, 1);
      ctx.drawImage(this.sprite(rows, POULET_PALETTE), -size / 2, top, size, size);
      ctx.restore();
      ctx.imageSmoothingEnabled = smooth;
    }
  }

  /**
   * Le poison glisse sur la Tisseuse (Thomas, 2026-11-13 : « exprime sa résistance autrement » qu'un picto) : des
   * gouttes vertes rebondissent sur sa carapace et tombent, avec un petit « ting » (son au choix de l'appelant).
   */
  poisonShrug(x: number, y: number, size = 1): void {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + ((i - 4.5) / 4.5) * 1.2;
      this.feathers.push({ x: x + size / 2, y: y + size * 0.35, vx: Math.cos(a) * (0.9 + (i % 3) * 0.3), vy: Math.sin(a) * 1.4, age: 0, spin: i, venom: true });
    }
  }

  /**
   * Soin d'un monstre (Thomas, 2026-11-14 : « des petites croix de santé quand le boss se soigne ») : une dizaine de
   * croix vertes en pixels montent de lui en se balançant et s'effacent.
   */
  addHealCrosses(x: number, y: number, size = 1): void {
    for (let i = 0; i < 10; i++) {
      this.crosses.push({ x: x + 0.15 + ((i * 0.37) % 1) * (size - 0.3), y: y + size * 0.6, age: 0, delay: i * 90, sway: i * 1.7 });
    }
  }

  /** Un nuage de plumes sur cette case. */
  addFeathers(x: number, y: number): void {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.feathers.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * (0.6 + (i % 3) * 0.35), vy: Math.sin(a) * (0.5 + (i % 4) * 0.25) - 0.9, age: 0, spin: i });
    }
    this.addPuff(x, y);
  }

  // Plus lent (Thomas, 2026-11-16 : « ça doit rester compréhensible, lisible ») : 55 ms avant.
  private static readonly CHICKEN_CELL_MS = 100;

  /** Le poulet : immobile (il picore) avant d'être dérangé ; puis sa course, puis ses plumes. */
  private drawChicken(game: Game, ox: number, oy: number, dt: number): void {
    const { ctx, tile } = this;
    const draw = (rows: readonly string[], px: number, py: number, mirror: boolean) => {
      const size = Math.round(tile * 0.72);
      const cx = Math.round(ox + (px + 0.5) * tile);
      const top = Math.round(oy + (py + 1) * tile - size - tile * 0.06);
      ctx.fillStyle = "rgba(10,8,16,0.4)";
      ctx.beginPath();
      ctx.ellipse(cx, oy + (py + 0.86) * tile, tile * 0.2, tile * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      ctx.translate(cx, 0);
      if (mirror) ctx.scale(-1, 1);
      ctx.drawImage(this.sprite(rows, POULET_PALETTE), -size / 2, top, size, size);
      ctx.restore();
      ctx.imageSmoothingEnabled = smooth;
    };
    for (const c of game.chickens()) {
      if (c.done || !game.isVisible(c.x, c.y)) continue;
      // Il picore : la tête plonge de temps en temps.
      const peck = Math.floor((this.time + c.x * 97) / 380) % 5 === 0;
      draw(POULET.idle, c.x, c.y + (peck ? 0.04 : 0), Math.floor(this.time / 2600) % 2 === 1);
    }
    const run = this.chickenRun;
    if (run) {
      const t = (performance.now() - run.start) / Renderer.CHICKEN_CELL_MS;
      const i = Math.min(run.path.length - 1, Math.floor(t));
      // Chaque nouvelle case : la partie l'éclaire (on le voit courir dans le noir, Thomas 2026-11-14).
      const near = Math.min(run.path.length - 1, Math.round(t));
      if (near !== run.cell) {
        run.cell = near;
        run.onCell?.(run.path[near]);
      }
      // La porte éclate quand il la touche (Thomas, 2026-11-14), pas avant : un quart de case avant d'y entrer.
      if (!run.doorDone && t >= run.door - 0.25) {
        run.doorDone = true;
        run.onDoor();
      }
      if (t >= run.path.length - 1) {
        const end = run.path[run.path.length - 1];
        this.chickenRun = null;
        this.addFeathers(end.x, end.y);
        run.onCrash();
      } else {
        const a = run.path[i];
        const b = run.path[Math.min(run.path.length - 1, i + 1)];
        const f = t - i;
        const px = a.x + (b.x - a.x) * f;
        const py = a.y + (b.y - a.y) * f;
        {
          // Toujours dessiné pendant sa course, même dans le noir : il porte sa propre lueur.
          const rows = Math.floor(this.time / 70) % 2 === 0 ? POULET.run : POULET.idle;
          draw(rows, px, py - Math.abs(Math.sin(t * Math.PI)) * 0.12, b.x > a.x);
        }
      }
    }
    // Croix de santé : chacune part à son tour, monte d'une case et demie en se balançant, et s'efface.
    this.crosses = this.crosses.filter((c) => (c.age += dt) < c.delay + 1100);
    for (const c of this.crosses) {
      const t = (c.age - c.delay) / 1100;
      if (t < 0) continue;
      const x = c.x + Math.sin(t * 7 + c.sway) * 0.08;
      const y = c.y - t * 1.5;
      if (!game.isVisible(Math.floor(x), Math.floor(c.y))) continue;
      const u = Math.max(1, Math.round(tile / 16));
      const px = Math.round(ox + x * tile);
      const py = Math.round(oy + y * tile);
      ctx.globalAlpha = Math.max(0, Math.min(1, (1 - t) * 1.6));
      // Une croix de 5 × 5 pixels du jeu : contour sombre, puis le vert, un pixel clair au centre.
      ctx.fillStyle = "#123018";
      ctx.fillRect(px + u, py, u * 3, u * 5);
      ctx.fillRect(px, py + u, u * 5, u * 3);
      ctx.fillStyle = "#5fe06a";
      ctx.fillRect(px + u * 2, py + u, u, u * 3);
      ctx.fillRect(px + u, py + u * 2, u * 3, u);
      ctx.fillStyle = "#d8ffd8";
      ctx.fillRect(px + u * 2, py + u * 2, u, u);
      ctx.globalAlpha = 1;
    }
    // Plumes : elles jaillissent, puis retombent en se balançant.
    this.feathers = this.feathers.filter((p) => (p.age += dt) < 1400);
    for (const p of this.feathers) {
      const s = p.age / 1000;
      const x = p.x + p.vx * s * 0.9 + Math.sin(s * 6 + p.spin) * 0.08;
      const y = p.y + p.vy * s * 0.9 + s * s * 0.9;
      if (!game.isVisible(Math.floor(x), Math.floor(y))) continue;
      ctx.globalAlpha = Math.max(0, 1 - p.age / 1400);
      ctx.fillStyle = p.venom ? (p.spin % 2 ? "#8ef05a" : "#3e8a24") : p.spin % 3 === 0 ? "#c9c2ae" : "#f6f2e6";
      const u = Math.max(1, Math.round(tile / 16));
      ctx.fillRect(Math.round(ox + x * tile), Math.round(oy + y * tile), u * 2, u);
      ctx.globalAlpha = 1;
    }
  }

  /** Montée de niveau (Thomas, 2026-11-14 : « une animation dorée autour du perso quand il level up »). */
  levelUp(): void {
    this.levelGlow = 0;
  }
  private levelGlow = -1;

  /**
   * L'animation dorée du niveau gagné : un halo doré qui enfle sous le héros, un anneau de lumière qui s'élargit, et des
   * étincelles en pixels qui montent en spirale autour de lui (environ 1,6 s).
   */
  private drawLevelGlow(cx: number, cy: number, dt: number): void {
    if (this.levelGlow < 0) return;
    const D = 2000;
    this.levelGlow += dt;
    const t = this.levelGlow / D;
    if (t >= 1) {
      this.levelGlow = -1;
      return;
    }
    const { ctx, tile } = this;
    const u = Math.max(1, Math.round(tile / 16));
    const fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    // Le halo : une lueur dorée douce, sous ses pieds et autour de lui.
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, tile * (0.7 + 0.5 * t));
    halo.addColorStop(0, `rgba(255,214,110,${(0.8 * fade).toFixed(3)})`);
    halo.addColorStop(1, "rgba(255,190,60,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(cx - tile * 1.3, cy - tile * 1.3, tile * 2.6, tile * 2.6);
    // L'anneau : des pixels dorés sur un cercle aplati (vu en 3/4) qui s'élargit.
    const ring = tile * (0.25 + 1.0 * Math.min(1, t * 1.3));
    const ringFade = Math.max(0, 1 - t * 1.25);
    if (ringFade > 0) {
      ctx.fillStyle = `rgba(255,226,130,${ringFade.toFixed(3)})`;
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2;
        ctx.fillRect(Math.round(cx + Math.cos(a) * ring), Math.round(cy + tile * 0.35 + Math.sin(a) * ring * 0.45), u * 2, u);
      }
    }
    // Les étincelles : elles tournent autour de lui en montant, et clignotent.
    for (let k = 0; k < 22; k++) {
      const start = (k % 11) * 0.045;
      const s = (t - start) / 0.8;
      if (s <= 0 || s >= 1) continue;
      const a = k * 2.4 + s * 5;
      const r = tile * (0.45 + 0.15 * Math.sin(k));
      const x = cx + Math.cos(a) * r;
      const y = cy + tile * 0.4 - s * tile * 1.5 + Math.sin(a) * r * 0.35;
      const on = (Math.floor(this.levelGlow / 90) + k) % 3 !== 0;
      ctx.fillStyle = on ? `rgba(255,236,150,${(1 - s).toFixed(3)})` : `rgba(255,255,255,${(1 - s).toFixed(3)})`;
      const big = k % 4 === 0 ? 2 : 1;
      ctx.fillRect(Math.round(x), Math.round(y), u * big, u * big);
    }
    ctx.restore();
  }

  /** Une pierre qui cogne : éclats de pierre et poussière grise. */
  addDust(x: number, y: number): void {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 1 + Math.random() * 2.2;
      this.drops.push({
        x: x + 0.5, y: y + 0.45, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.6,
        color: ["#b8b0a0", "#8a8478", "#d8d0c0", "#6a6458"][i % 4], age: 0, life: 220 + Math.random() * 200,
      });
    }
  }

  addPuff(x: number, y: number, poison = false): void {
    this.puffs.push({ x, y, age: 0, poison });
  }

  /**
   * Souffle de la BOMBE ARCANIQUE (Thomas, 2026-12-02 : « revoir la fumée des bombes arcaniques ») : au lieu du nuage
   * vert du poison, une onde violette qui part du centre et court le long des bras de la croix (une case après l'autre),
   * cœur blanc-mauve puis fumée violet sombre qui s'effiloche ; quelques étincelles.
   */
  addArcaneBlast(cx: number, cy: number, cells: readonly { x: number; y: number }[]): void {
    for (const c of cells) {
      const d = Math.abs(c.x - cx) + Math.abs(c.y - cy);
      this.puffs.push({ x: c.x, y: c.y, age: -d * 70, arcane: true });
    }
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 2 + Math.random() * 3;
      this.drops.push({ x: cx + 0.5, y: cy + 0.45, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, color: ["#f4e8ff", "#c8a0ff", "#8a52e0"][i % 3], age: 0, life: 220 + Math.random() * 200 });
    }
  }

  /** Un nuage blanc-gris qui gonfle d'un coup, en boules, puis s'effiloche et s'efface. */
  private drawPuffs(ox: number, oy: number, dt: number): void {
    const { ctx, tile } = this;
    const life = (p: { poison?: boolean; arcane?: boolean }) => (p.arcane ? 900 : p.poison ? 1100 : 650);
    this.puffs = this.puffs.filter((p) => (p.age += dt) < life(p));
    for (const p of this.puffs) {
      if (p.age < 0) continue;
      const t = p.age / life(p);
      const k = p.poison ? 1.6 : p.arcane ? 1.25 : 1;
      const grow = 1 - Math.pow(1 - Math.min(1, t * 2.2), 3);
      const alpha = t < 0.35 ? 0.95 : 0.95 * (1 - (t - 0.35) / 0.65);
      const cx = ox + (p.x + 0.5) * tile;
      const cy = oy + (p.y + 0.45) * tile - t * tile * 0.25;
      const blobs = [[0, 0, 0.3], [-0.26, 0.08, 0.2], [0.27, 0.06, 0.21], [-0.13, -0.2, 0.19], [0.15, -0.19, 0.2], [0, 0.2, 0.18]];
      // Arcane : un éclair blanc-mauve au début, puis une fumée violet sombre.
      const flash = p.arcane ? Math.max(0, 1 - t * 4) : 0;
      const colors = p.arcane
        ? ([[1.2, `rgba(40,18,64,${(alpha * 0.75).toFixed(3)})`], [1, `rgba(${Math.round(120 + 120 * flash)},${Math.round(80 + 150 * flash)},${Math.round(170 + 80 * flash)},${(alpha * 0.9).toFixed(3)})`]] as const)
        : p.poison
        ? [[1.18, `rgba(30,70,24,${(alpha * 0.8).toFixed(3)})`], [1, `rgba(150,214,96,${(alpha * 0.92).toFixed(3)})`]] as const
        : [[1.18, `rgba(60,54,70,${(alpha * 0.8).toFixed(3)})`], [1, `rgba(236,232,244,${alpha.toFixed(3)})`]] as const;
      for (const [layer, color] of colors) {
        ctx.fillStyle = color;
        for (const [bx, by, br] of blobs) {
          ctx.beginPath();
          ctx.arc(cx + bx * k * tile * (0.6 + grow * 0.6), cy + by * k * tile * (0.6 + grow * 0.6), br * k * tile * grow * layer, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  private cloudCanvas: HTMLCanvasElement | null = null;

  /**
   * Un nuage en pixels sur ses cases : chaque case porte quelques bouffées rondes (16 pixels par case, comme les
   * dessins), peintes en trois couches à plat (ombre décalée vers le bas, corps, reflet vers le haut), puis agrandies
   * sans lissage. `puffs` : bouffées par case.
   */
  private drawClouds(game: Game, cells: readonly { x: number; y: number; turns: number; thin?: boolean }[], ox: number, oy: number, tones: CloudTones, puffs: number): void {
    const shown = cells.filter((c) => game.isVisible(c.x, c.y) && !this.isHeld(c.x, c.y));
    if (shown.length === 0) return;
    const { ctx, tile } = this;
    const P = 16;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const c of shown) {
      minX = Math.min(minX, c.x - 1); minY = Math.min(minY, c.y - 1);
      maxX = Math.max(maxX, c.x + 1); maxY = Math.max(maxY, c.y + 1);
    }
    const w = (maxX - minX + 1) * P;
    const h = (maxY - minY + 1) * P;
    const cv = (this.cloudCanvas ??= document.createElement("canvas"));
    if (cv.width < w || cv.height < h) {
      cv.width = Math.max(cv.width, w);
      cv.height = Math.max(cv.height, h);
    }
    const lc = cv.getContext("2d")!;
    // Une bouffée : un disque plein, rangée de pixels par rangée (bords nets).
    const disc = (cx: number, cy: number, r: number) => {
      const R = Math.max(1, Math.round(r));
      for (let dy = -R; dy <= R; dy++) {
        const half = Math.floor(Math.sqrt(R * R - dy * dy) + 0.35);
        lc.fillRect(Math.round(cx) - half, Math.round(cy) + dy, half * 2 + 1, 1);
      }
    };
    const layers: [string, number, number, number][] = [
      [tones.shadow, 1.5, 1.0, tones.shadowAlpha],
      [tones.body, 0, 0.86, tones.bodyAlpha],
      [tones.light, -2.2, 0.48, tones.lightAlpha],
    ];
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (const [color, shift, scale, alpha] of layers) {
      lc.clearRect(0, 0, w, h);
      lc.fillStyle = color;
      for (const c of shown) {
        const fade = Math.min(1, c.turns / 2);
        // Fumée légère (halo, dernier tour) : moins de bouffées, plus petites (Thomas, 2026-11-15).
        const n = c.thin ? Math.max(2, Math.round(puffs * 0.4)) : puffs;
        const thinK = c.thin ? 0.6 : 1;
        for (let i = 0; i < n; i++) {
          const seed = (c.x * 73 + c.y * 151 + i * 37) % 997;
          const t = this.time / 1500 + seed;
          const bx = ((seed % 7) / 7 - 0.5) * 0.7 + Math.cos(t) * 0.14;
          const by = (((seed >> 3) % 7) / 7 - 0.5) * 0.6 + Math.sin(t * 1.3) * 0.1;
          const r = P * (0.3 + ((seed >> 5) % 5) * 0.035 + 0.04 * Math.sin(t * 0.9)) * (0.55 + 0.45 * fade) * thinK;
          disc((c.x - minX + 0.5 + bx) * P, (c.y - minY + 0.5 + by) * P + shift, r * scale);
        }
      }
      // Bulles qui montent du gaz (sur le reflet seulement).
      if (scale < 0.5 && tones.bubbles) {
        for (const c of shown) {
          for (let i = 0; i < 2; i++) {
            const seed = (c.x * 31 + c.y * 17 + i * 53) % 211;
            const cycle = ((this.time / 1600 + seed / 23) % 1 + 1) % 1;
            lc.fillRect(Math.round((c.x - minX + 0.25 + (seed % 5) * 0.12) * P), Math.round((c.y - minY + 0.85 - cycle * 0.9) * P), 1 + (seed % 2), 1 + (seed % 2));
          }
        }
      }
      ctx.globalAlpha = alpha;
      ctx.drawImage(cv, 0, 0, w, h, Math.round(ox + minX * tile), Math.round(oy + minY * tile), Math.round((w / P) * tile), Math.round((h / P) * tile));
    }
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = smooth;
  }

  /** Fumée des feux : des volutes grises qui montent, grossissent et s'effacent (en cases, depuis le haut de la flamme). */
  private drawSmoke(game: Game, ox: number, oy: number, dt: number): void {
    const { ctx, tile } = this;
    for (const f of game.fires) {
      // Pas de fumée tant que la fiole (ou la torche) vole encore (Thomas, 2026-11-14 : « le feu après l'impact »).
      if (!game.isVisible(f.x, f.y) || this.isHeld(f.x, f.y)) continue;
      if (Math.random() < dt / 260) {
        this.smoke.push({ x: f.x + 0.3 + Math.random() * 0.4, y: f.y + 0.15, age: 0, life: 1400 + Math.random() * 900, drift: (Math.random() - 0.5) * 0.35, size: 0.16 + Math.random() * 0.1 });
      }
    }
    if (this.smoke.length > 160) this.smoke.splice(0, this.smoke.length - 160);
    this.smoke = this.smoke.filter((p) => (p.age += dt) < p.life);
    for (const p of this.smoke) {
      const t = p.age / p.life;
      const x = ox + (p.x + p.drift * t) * tile;
      const y = oy + (p.y - 1.3 * t) * tile;
      const r = tile * (p.size + 0.28 * t);
      ctx.fillStyle = `rgba(70,66,74,${(0.32 * (1 - t) * Math.min(1, t * 6)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Des flammes sur une case (cases en feu, ou personnage qui brûle). */
  /** `stage` : âge du feu (0 haut et vif, 1 normal, 2 braises, 3 personnage en feu, option B ; Thomas, 2026-11-12 : « feu C et durée de vie »). */
  private drawFlames(gx: number, gy: number, seed: number, alpha: number, stage = 1): void {
    const { ctx, tile } = this;
    const frames = FIRE_STAGES[stage];
    const frame = frames[(Math.floor(this.time / 130) + seed) % frames.length];
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    const rx = this.snap(gx);
    const ry = this.snap(gy);
    ctx.drawImage(this.sprite(frame, FIRE_PALETTE), rx, ry, this.snap(gx + tile) - rx, this.snap(gy + tile) - ry);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = smooth;
  }

  /** Les statuts d'un monstre en petites bulles au-dessus de sa tête (empoisonné, ralenti, sonné, en feu). */
  private drawStatusBubbles(m: Actor, cx: number, cy: number, burning: boolean): void {
    const { ctx, tile } = this;
    const icons: (keyof typeof STATUS_ICONS)[] = [];
    if (m.poison) icons.push("poison");
    if (burning) icons.push("feu");
    if (m.slowed) icons.push("ralenti");
    if (m.stunned) icons.push("sonne");
    if (m.petrified) icons.push("pierre");
    if (m.prone) icons.unshift("a_terre");
    if (m.grown) icons.push("geant");
    if (m.slippery) icons.push("glissant");
    // La Tisseuse insensible au poison : plus de picto barré permanent (Thomas, 2026-11-13 : « exprime sa résistance
    // autrement ») ; le poison qui glisse sur elle se montre au moment où il la touche (voir `poisonShrug`).
    const immune = false;
    if (icons.length === 0) return;
    const s = Math.max(10, Math.round(tile * 0.36));
    const gap = 3;
    const total = icons.length * s + (icons.length - 1) * gap;
    let x = Math.round(cx - total / 2);
    const y = Math.round(cy - tile * 0.98);
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (const id of icons) {
      ctx.fillStyle = "rgba(20,15,10,0.9)";
      ctx.fillRect(x - 2, y - 2, s + 4, s + 4);
      ctx.strokeStyle = "#d6aa54";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 2, y - 2, s + 4, s + 4);
      if (id === "a_terre") {
        // Le tourbillon tourne sur lui-même (Thomas : « une bulle et un petit tourbillon rouge qui tourne »).
        ctx.save();
        ctx.translate(x + s / 2, y + s / 2);
        ctx.rotate(Math.floor(this.time / 120) * (Math.PI / 4));
        ctx.drawImage(this.sprite(STATUS_ICONS[id], ICON_PALETTE), -s / 2, -s / 2, s, s);
        ctx.restore();
      } else ctx.drawImage(this.sprite(STATUS_ICONS[id], ICON_PALETTE), x, y, s, s);
      if (immune && id === "poison" && x === Math.round(cx - total / 2)) {
        ctx.strokeStyle = "#ff3a3a";
        ctx.lineWidth = Math.max(2, s * 0.14);
        ctx.beginPath();
        ctx.moveTo(x - 1, y + s + 1);
        ctx.lineTo(x + s + 1, y - 1);
        ctx.stroke();
      }
      x += s + gap;
    }
    ctx.imageSmoothingEnabled = smooth;
  }

  /** Un objet posé au sol : son icône, réduite pour tenir dans la case (les longues armes en diagonale). */
  private drawGroundIcon(rows: readonly string[], gx: number, gy: number): void {
    const { ctx, tile } = this;
    const w = rows[0].length;
    const h = rows.length;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(this.snap(gx + tile / 2), this.snap(gy + tile / 2));
    const long = h > w;
    if (long) ctx.rotate(Math.PI / 4);
    const scale = (tile * (long ? 1.05 : 0.8)) / Math.max(w, h);
    ctx.drawImage(this.sprite(rows, ICON_PALETTE), (-w * scale) / 2, (-h * scale) / 2, w * scale, h * scale);
    ctx.restore();
    ctx.imageSmoothingEnabled = smooth;
  }

  /** Le Schrat : repos, marche, coup de dague, blessure ou sommeil, tourné vers où il va ou vers sa cible. */
  /**
   * Le Colporteur (Thomas, 2026-11-12) : 1,25 case de haut, il glisse d'une case à l'autre comme les monstres. Caché
   * (un monstre est tout près), on ne le devine qu'à son contour qui frémit et à ses yeux. Sa bulle (une pièce d'or)
   * flotte au-dessus de lui quand il est visible et que le héros est à 6 cases ou moins.
   */
  private drawMerchant(game: Game, ox: number, oy: number, progress: number): void {
    const m = game.merchant();
    if (!m || !game.isVisible(m.x, m.y)) return;
    const { ctx, tile } = this;
    const t = Math.min(1, progress);
    const px = m.fromX + (m.x - m.fromX) * t;
    const py = m.fromY + (m.y - m.fromY) * t;
    const cx = Math.round(ox + (px + 0.5) * tile);
    const feet = oy + (py + 1) * tile;
    const view = m.facing === "up" ? "back" : m.facing === "down" ? "front" : "side";
    const h = Math.round(tile * 1.25);
    const w = Math.round(tile);
    const top = Math.round(feet - h);
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(cx, 0);
    if (m.facing === "left") ctx.scale(-1, 1);
    if (m.hidden) {
      ctx.globalAlpha = 0.1;
      ctx.drawImage(this.sprite(MARCHAND[view], MARCHAND_PALETTE), -w / 2, top, w, h);
      ctx.globalAlpha = 1;
      const ghost = MERCHANT_GHOSTS[view][Math.floor(Math.abs(this.time) / 180) % 7];
      ctx.drawImage(this.sprite(ghost, MERCHANT_GHOST_PALETTE), -w / 2, top, w, h);
    } else {
      ctx.fillStyle = "rgba(10,8,16,0.45)";
      ctx.beginPath();
      ctx.ellipse(0, feet - tile * 0.14, tile * 0.3, tile * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(this.sprite(MARCHAND[view], MARCHAND_PALETTE), -w / 2, top, w, h);
    }
    ctx.restore();
    const hero = game.hero;
    if (!NPC_MARK_ONLY && !m.hidden && Math.max(Math.abs(hero.x - m.x), Math.abs(hero.y - m.y)) <= MERCHANT.bubbleRadius) {
      const bw = Math.round(tile * 0.75);
      const bh = Math.round((bw * 10) / 12);
      const bob = Math.round(Math.sin(this.time / 260) * tile * 0.04);
      ctx.drawImage(this.sprite(MARCHAND.bubble, MARCHAND_PALETTE), Math.round(cx - bw / 2 + tile * 0.2), top - bh + bob, bw, bh);
    }
    ctx.imageSmoothingEnabled = smooth;
  }

  /**
   * Un PNJ qui change de case (il s'écarte pour laisser passer le héros) GLISSE jusqu'à sa nouvelle case au lieu d'y
   * apparaître d'un coup (Thomas, 2026-11-15 : « Sœur Osseuse s'est téléportée quand j'ai marché sur elle »).
   */
  private readonly npcSlides = new Map<string, { x: number; y: number; fx: number; fy: number; t: number }>();
  private npcGlide(key: string, x: number, y: number): { x: number; y: number } {
    const SLIDE_MS = 200;
    let s = this.npcSlides.get(key);
    if (!s) {
      s = { x, y, fx: x, fy: y, t: this.time };
      this.npcSlides.set(key, s);
    }
    const k = Math.min(1, Math.max(0, (this.time - s.t) / SLIDE_MS));
    const shownX = s.fx + (s.x - s.fx) * k;
    const shownY = s.fy + (s.y - s.fy) * k;
    if (s.x !== x || s.y !== y) {
      // Un saut de plus d'une case (nouvel étage, retour après une scène) : pas de glissade.
      const near = Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) <= 1;
      this.npcSlides.set(key, { x, y, fx: near ? shownX : x, fy: near ? shownY : y, t: this.time });
      return near ? { x: shownX, y: shownY } : { x, y };
    }
    return { x: shownX, y: shownY };
  }

  /** Gluck (quête 01) : un Kobold pâle, immobile, avec une pomme dans une bulle quand le héros approche. */
  private drawGluck(game: Game, ox: number, oy: number): void {
    const g = game.gluck();
    if (!g || !game.npcShown(g.x, g.y)) return;
    const { tile } = this;
    const at = this.npcGlide("gluck", g.x, g.y);
    const cx = Math.round(ox + (at.x + 0.5) * tile);
    const cy = Math.round(oy + (at.y + 0.5) * tile);
    const hero = game.hero;
    // Quêtes v3 : il fait la sieste dans son cellier, roulé en boule.
    if (g.asleep) {
      this.drawMonsterSprite(SCHRAT.sleep[0], cx, cy, false, false, GLUCK_PALETTE);
      return;
    }
    const frames = SCHRAT.idleDown;
    const rows = frames[Math.floor(Math.abs(this.time) / 420) % frames.length];
    this.drawMonsterSprite(rows, cx, cy, hero.x < g.x, false, GLUCK_PALETTE);
    if (Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 6) this.drawNpcBubble(cx, cy, itemIconRows("pomme"), ICON_PALETTE);
  }

  /** Morillon, le Kobold cueilleur (section 2) : masque de toile, hotte ; une morille dans sa bulle quand on approche. */
  private drawMorillon(game: Game, ox: number, oy: number): void {
    const g = game.morillon();
    if (!g || !game.npcShown(g.x, g.y)) return;
    const { tile } = this;
    const at = this.npcGlide("morillon", g.x, g.y);
    const cx = Math.round(ox + (at.x + 0.5) * tile);
    const cy = Math.round(oy + (at.y + 0.5) * tile);
    const hero = game.hero;
    const rows = MORILLON_FRAMES[`idleDown${Math.floor(Math.abs(this.time) / 560) % 2}`];
    this.drawMonsterSprite(rows, cx, cy, hero.x < g.x, true, MORILLON_PALETTE);
    if (Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 6) this.drawNpcBubble(cx, cy, itemIconRows("morille"), ICON_PALETTE);
  }

  /** Bulbe pulsant et spores d'un piège de la section 2 (dessin en pixels de 1/16 de case, pour rester dans le style). */
  private drawTrapBulb(x: number, y: number, ox: number, oy: number, kind: string): void {
    const { ctx, tile } = this;
    const u = tile / 16;
    const t = this.time / 1000 + ((x * 7 + y * 13) % 10);
    const beat = 0.5 + 0.5 * Math.sin(t * 2.6);
    const r = 3 + Math.round(beat * 1.6);
    const bx = ox + (x * 16 + 8) * u;
    const by = oy + (y * 16 + 9) * u;
    const colors = kind === "spores" ? ["#3c5a1e", "#7aa63a", "#c8f07a"] : kind === "hooks" ? ["#4a2a1a", "#9a6a3a", "#e6b47a"] : ["#3a1e4a", "#8a52b0", "#e0b4ff"];
    const px = (dx: number, dy: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(bx + dx * u), Math.round(by + dy * u), Math.ceil(u), Math.ceil(u));
    };
    // Le bulbe : contour sombre, corps, reflet qui luit plus fort quand il gonfle.
    for (let dy = -r - 1; dy <= r + 1; dy++) {
      for (let dx = -r - 1; dx <= r + 1; dx++) {
        const d = Math.hypot(dx, dy * 1.25);
        if (d <= r) px(dx, dy, colors[1]);
        else if (d <= r + 1) px(dx, dy, colors[0]);
      }
    }
    ctx.globalAlpha = 0.55 + 0.45 * beat;
    px(-1, -2, colors[2]);
    px(0, -2, colors[2]);
    px(-1, -1, colors[2]);
    ctx.globalAlpha = 1;
    // Quelques spores qui montent et s'éteignent.
    for (let k = 0; k < 3; k++) {
      const life = (t * 0.6 + k / 3) % 1;
      ctx.globalAlpha = 0.9 * (1 - life);
      px(-4 + k * 4 + Math.round(Math.sin(t * 2 + k) * 1.5), -r - 2 - Math.round(life * 8), colors[2]);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Vernis (hall d'exposition), le Maestro (salle de concert), Plumeau (prison) : un PNJ simple, son dessin, et une bulle
   * quand le héros approche (Thomas, 2026-11-18).
   */
  private drawSimpleNpc(game: Game, id: "vernis" | "maestro" | "plumeau" | "clavicule" | "osselet" | "fossoyeur" | "bandelette" | "boletus", ox: number, oy: number): void {
    const g = game.npc(id);
    if (!g || !game.npcShown(g.x, g.y)) return;
    const { tile } = this;
    const at = this.npcGlide(id, g.x, g.y);
    const cx = Math.round(ox + (at.x + 0.5) * tile);
    const cy = Math.round(oy + (at.y + 0.5) * tile);
    const hero = game.hero;
    const flip = hero.x < g.x;
    // Nuit du 27-28/11 : Pelle-Creuse, Dame Bandelette, Boletus (2 images chacun) ; dans leur bulle, ce qu'ils cherchent.
    if (id === "fossoyeur" || id === "bandelette" || id === "boletus") {
      // Chez eux, ils travaillent (Thomas, 2026-11-29 : « de la consistance aux personnages ») : Pelle-Creuse creuse,
      // Boletus touille ; ils s'arrêtent et se tournent vers le héros quand il approche.
      const home = game.themeAt(g.x, g.y) === (id === "fossoyeur" ? "cimetiere" : id === "boletus" ? "cuisineSpores" : "embaumement");
      const busy = home && Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) > 2;
      const key = id === "fossoyeur" ? (busy ? "pelleCreuseCreuse" : "pelleCreuse") : id === "boletus" && busy ? "boletusTouille" : id;
      const art = NUIT[`${key}${Math.floor(Math.abs(this.time) / (busy ? 420 : 650)) % 2}`];
      this.drawMonsterSprite(art.rows, cx, cy, flip, true, art.palette);
      const want = id === "fossoyeur" ? "os_crane" : id === "bandelette" ? "vase_chacal" : "champi_azur";
      if (Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 6) this.drawNpcBubble(cx, cy, itemIconRows(want), ICON_PALETTE);
      return;
    }
    if (id === "vernis") this.drawMonsterSprite(EXPO.vernis.rows, cx, cy, flip, true, EXPO.vernis.palette);
    else if (id === "maestro") {
      const frames = SCHRAT.idleDown;
      this.drawMonsterSprite(frames[Math.floor(Math.abs(this.time) / 380) % frames.length], cx, cy, flip, false, MAESTRO_PALETTE);
    } else if (id === "osselet") {
      const art = MOBS_OSS.conservateur;
      this.drawMonsterSprite(art.frames[`idleDown${Math.floor(Math.abs(this.time) / 650) % 2}`], cx, cy, flip, true, art.palette);
      if (Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 6) this.drawNpcBubble(cx, cy, itemIconRows("corne_triceratops"), ICON_PALETTE);
      return;
    } else if (id === "clavicule") {
      // Sœur Clavicule prie à genoux ; elle se relève quand le héros approche.
      const near = Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 2;
      const art = near ? CHAPELLE[`clavicule${Math.floor(Math.abs(this.time) / 700) % 2}`] : CHAPELLE.claviculePrie;
      this.drawMonsterSprite(art.rows, cx, cy, false, true, art.palette);
      if (Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 6) this.drawNpcBubble(cx, cy, CHAPELLE.claviculeBulle.rows, CHAPELLE.claviculeBulle.palette);
      return;
    } else {
      const art = SECRET[`plumeau${Math.floor(Math.abs(this.time) / 700) % 2}`];
      this.drawMonsterSprite(art.rows, cx, cy, false, true, art.palette);
    }
    const icon = id === "vernis" ? "grand_poulet_or" : id === "maestro" ? "partition" : "cle_geolier";
    if (Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 6) this.drawNpcBubble(cx, cy, itemIconRows(icon), ICON_PALETTE);
  }

  /** Grum, le Kobold fermier (quête 05) : chapeau de paille et salopette ; un œuf d'or dans sa bulle quand on approche. */
  private drawGrum(game: Game, ox: number, oy: number): void {
    const g = game.grum();
    if (!g || !game.npcShown(g.x, g.y)) return;
    const { tile } = this;
    const at = this.npcGlide("grum", g.x, g.y);
    const cx = Math.round(ox + (at.x + 0.5) * tile);
    const cy = Math.round(oy + (at.y + 0.5) * tile + (Math.floor(this.time / 700) % 2 === 0 ? 0 : tile / 32));
    const hero = game.hero;
    this.drawMonsterSprite(FERMIER.rows, cx, cy, hero.x < g.x, true, FERMIER.palette);
    if (Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 6) this.drawNpcBubble(cx, cy, itemIconRows("oeuf_or"), ICON_PALETTE);
  }

  /** Fifrelin (quête 04) : un Kobold rouge au chapeau haut de forme ; un gobelet dans sa bulle quand on approche. */
  private drawFifrelin(game: Game, ox: number, oy: number): void {
    const g = game.fifrelin();
    if (!g || !game.npcShown(g.x, g.y)) return;
    const { ctx, tile } = this;
    const at = this.npcGlide("fifrelin", g.x, g.y);
    const cx = Math.round(ox + (at.x + 0.5) * tile);
    const cy = Math.round(oy + (at.y + 0.5) * tile);
    const hero = game.hero;
    const frames = SCHRAT.idleDown;
    this.drawMonsterSprite(frames[Math.floor(Math.abs(this.time) / 380) % frames.length], cx, cy, hero.x < g.x, false, FIFRELIN_PALETTE);
    // Le chapeau haut de forme, cabossé.
    const u = tile / 16;
    ctx.fillStyle = "#18121e";
    ctx.fillRect(Math.round(cx - 4 * u), Math.round(cy - 11 * u), Math.round(8 * u), Math.round(5 * u));
    ctx.fillRect(Math.round(cx - 6 * u), Math.round(cy - 6 * u), Math.round(12 * u), Math.round(1.5 * u));
    ctx.fillStyle = "#c84a3a";
    ctx.fillRect(Math.round(cx - 4 * u), Math.round(cy - 7.5 * u), Math.round(8 * u), Math.round(1.2 * u));
    if (Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 6) this.drawNpcBubble(cx, cy, itemIconRows("gobelet"), ICON_PALETTE);
  }

  /** Le coursier de Krik : un tout petit Kobold pâle qui serre une bourse. */
  private drawCourier(game: Game, ox: number, oy: number, progress: number): void {
    const c = game.courier();
    if (!c || !game.isVisible(c.x, c.y)) return;
    const { tile } = this;
    const x = c.fromX + (c.x - c.fromX) * progress;
    const y = c.fromY + (c.y - c.fromY) * progress;
    const frames = c.x !== c.fromX || c.y !== c.fromY ? SCHRAT.walkDown : SCHRAT.idleDown;
    this.drawMonsterSprite(frames[Math.floor(Math.abs(this.time) / 200) % frames.length], Math.round(ox + (x + 0.5) * tile), Math.round(oy + (y + 0.5) * tile), false, true, GLUCK_PALETTE, 0.75);
  }

  /** La poule aux œufs d'or de Grum : la poule du jeu, dorée, qui picore ; elle glisse d'une case quand elle se sauve. */
  private drawGoldHen(game: Game, ox: number, oy: number, progress: number): void {
    const h = game.goldHen();
    if (!h || !game.isVisible(h.x, h.y)) return;
    const { tile } = this;
    const x = h.fromX + (h.x - h.fromX) * progress;
    const y = h.fromY + (h.y - h.fromY) * progress;
    const cx = Math.round(ox + (x + 0.5) * tile);
    const cy = Math.round(oy + (y + 0.5) * tile);
    const peck = Math.floor(this.time / 380) % 4 === 0;
    this.drawMonsterSprite(POULET.idle, cx, cy + (peck ? tile * 0.04 : 0), h.x < game.hero.x, true, GOLD_HEN_PALETTE, 0.7);
  }

  /** Sœur Osseuse (quête 02) : le squelette en voile de nonne, une croix d'os dans sa bulle quand le héros approche. */
  private drawSoeur(game: Game, ox: number, oy: number): void {
    const g = game.soeur();
    if (!g || !game.npcShown(g.x, g.y)) return;
    const { tile } = this;
    const at = this.npcGlide("soeur", g.x, g.y);
    const cx = Math.round(ox + (at.x + 0.5) * tile);
    const cy = Math.round(oy + (at.y + 0.5) * tile);
    const hero = game.hero;
    const rows = SOEUR_SPRITE[Math.floor(Math.abs(this.time) / 520) % SOEUR_SPRITE.length];
    this.drawMonsterSprite(rows, cx, cy, false, true, SOEUR_PALETTE);
    if (Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 6) this.drawNpcBubble(cx, cy, SOEUR_BUBBLE_ICON, { K: "#1a1410", W: "#e6dcc0" });
  }

  /** Krik (quête 03) : un Kobold mauve à l'œil vert ; une fiole de fumée dans sa bulle quand le héros approche. */
  private drawKrik(game: Game, ox: number, oy: number): void {
    const g = game.krik();
    if (!g || !game.npcShown(g.x, g.y)) return;
    const { tile } = this;
    const at = this.npcGlide("krik", g.x, g.y);
    const cx = Math.round(ox + (at.x + 0.5) * tile);
    const cy = Math.round(oy + (at.y + 0.5) * tile);
    const hero = game.hero;
    // Nerveux : il piétine (images de marche) en regardant de tous les côtés.
    const frames = SCHRAT.walkDown;
    const rows = frames[Math.floor(Math.abs(this.time) / 300) % frames.length];
    this.drawMonsterSprite(rows, cx, cy, Math.floor(this.time / 900) % 2 === 0, false, KRIK_PALETTE);
    if (Math.max(Math.abs(hero.x - g.x), Math.abs(hero.y - g.y)) <= 6) this.drawNpcBubble(cx, cy, itemIconRows("potion_brouillard"), ICON_PALETTE);
  }

  /** La statue creuse dont Gluck a parlé : un éclat doré scintille dans sa fissure, pour qu'on la repère. */
  private drawStatueGlints(game: Game, ox: number, oy: number): void {
    const { ctx, tile } = this;
    const u = tile / 16;
    const pulse = (Math.sin(this.time / 220) + 1) / 2;
    for (const f of game.furnitureList()) {
      if (f.kind !== "statue" || !f.hinted || !game.isVisible(f.x, f.y)) continue;
      // La fissure est vers le milieu du corps de la statue (dessin de 27 pixels de haut, posé sur sa case).
      const cx = ox + (f.x * 16 + 9.5) * u;
      const cy = oy + (f.y * 16 + 16 - 27 + 16.5) * u;
      const r = u * (1.5 + pulse * 2.5);
      ctx.fillStyle = `rgba(255,226,122,${(0.35 + pulse * 0.6).toFixed(2)})`;
      ctx.fillRect(Math.round(cx - u / 2), Math.round(cy - r), Math.max(1, Math.round(u)), Math.round(r * 2));
      ctx.fillRect(Math.round(cx - r), Math.round(cy - u / 2), Math.round(r * 2), Math.max(1, Math.round(u)));
    }
  }

  /** Bulle de BD au-dessus de la tête d'un PNJ (Thomas, 2026-11-12) : contour sombre, fond crème, pointe vers lui. */
  private drawNpcBubble(cx: number, cy: number, icon: readonly string[], palette: Record<string, string>): void {
    // Remplacée par le « ! » qui gigote (Thomas, 2026-12-14) : voir `drawNpcMarks`, dessiné par-dessus le brouillard.
    if (NPC_MARK_ONLY) return;
    const { ctx, tile } = this;
    const bw = Math.round(tile * 0.95);
    const bh = Math.round((bw * 12) / 14);
    const bob = Math.round(Math.sin(this.time / 260) * tile * 0.04);
    const bx = Math.round(cx - bw / 2 + tile * 0.12);
    const by = Math.round(cy - tile * 0.42 - bh + bob);
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.sprite(GLUCK_BUBBLE, GLUCK_BUBBLE_PALETTE), bx, by, bw, bh);
    const s = Math.round((bw * 8) / 14);
    ctx.drawImage(this.sprite(icon, palette), Math.round(bx + (bw - s) / 2), Math.round(by + bh * (1.2 / 12)), s, s);
    ctx.imageSmoothingEnabled = smooth;
  }

  /**
   * Au-dessus de chaque PNJ, un « ! » doré qui gigote (Thomas, 2026-12-14 : « remplace les bulles par des ! qui
   * gigotent, visibles aussi dans le brouillard de guerre ») : dès que sa case a été vue, même hors de vue.
   */
  private drawNpcMarks(game: Game, ox: number, oy: number): void {
    const { ctx, tile } = this;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const img = this.sprite(NPC_MARK, NPC_MARK_PALETTE);
    const h = Math.round(tile * 0.62);
    const w = Math.round((h * NPC_MARK[0].length) / NPC_MARK.length);
    const merchant = game.merchant();
    const spots: Point[] = game.questBeacons().map((b) => ({ x: b.x, y: b.y }));
    if (merchant && !merchant.hidden) spots.push({ x: merchant.x, y: merchant.y });
    for (const b of spots) {
      if (!game.isExplored(b.x, b.y) && !game.isVisible(b.x, b.y)) continue;
      const k = b.x * 7 + b.y * 13;
      const t = this.time / 1000 + k;
      // Il sautille et se balance, avec un petit coup de nerfs toutes les deux secondes.
      const jolt = (t % 2) < 0.25 ? Math.sin((t % 2) * Math.PI * 16) * 0.25 : 0;
      const tilt = Math.sin(t * 4.2) * 0.16 + jolt;
      const bob = Math.abs(Math.sin(t * 3.1)) * tile * 0.1;
      const cx = ox + (b.x + 0.5) * tile;
      const base = oy + b.y * tile - tile * 0.18 - bob;
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(base));
      ctx.rotate(tilt);
      ctx.drawImage(img, -Math.round(w / 2), -h, w, h);
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = smooth;
  }

  private drawMonster(m: Actor, cx: number, cy: number, progress: number): void {
    const mdx = m.x - m.fromX;
    const mdy = m.y - m.fromY;
    const moving = progress < 1 && (mdx !== 0 || mdy !== 0);
    const slash = this.slashes.find((sl) => sl.attackerId === m.id);
    // Vers où il regarde : c'est la partie qui le décide (son éventail de vue compte pour vous remarquer).
    const facing: Facing = m.facing ?? this.monsterFacing.get(m.id) ?? "down";
    this.monsterFacing.set(m.id, facing);
    const dir = facing === "down" ? "Down" : facing === "up" ? "Up" : "Side";
    // Pendant l'éclair blanc, la pose normale (la pose « touché » a une gerbe autour qui ferait une tache blanche).
    const hurt = (this.monsterHurtAge.get(m.id) ?? Infinity) < HURT_MS && !this.flashing(m.id);
    // Le reflet (salle des miroirs, 2026-11-26) : le héros lui-même, bleuté et un peu transparent.
    if (m.defId === "reflet" && this.lastHeroLook) {
      const F = this.lastHeroLook.frames;
      const rows = slash ? F[`sword${dir}`][Math.min(2, Math.floor((3 * slash.age) / SLASH_MS))] : moving ? F[`walk${dir}`][((m.x + m.y) & 1) * 2 % 4] : F[`idle${dir}`][Math.floor(Math.abs(this.time) / 520) % F[`idle${dir}`].length];
      const { ctx } = this;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.filter = hurt ? "brightness(1.6)" : "grayscale(0.6) sepia(0.4) hue-rotate(170deg) brightness(1.05)";
      this.drawMonsterSprite(rows, cx, cy, facing === "left", true, this.lastHeroLook.palette);
      ctx.restore();
      return;
    }
    // Section 2 (planche art/mobs_champi_v1.png ; Thomas, 2026-11-15) : myconide, sporelin, Kobold cueilleur et envahi.
    const champi = MOBS_SET[m.defId];
    if (champi) {
      const beat = (ms: number, n: number) => Math.floor((Math.abs(this.time) + m.id * 170) / ms) % n;
      const f = champi.frames;
      // Ossuaire : le tas d'os (palpite dans la lune), le gisant couché comme le décor, l'acolyte qui chante.
      const name = m.beam
        ? `charge${beat(120, 2)}`
        : m.pile !== undefined
        ? "prone0"
        : m.effigy
          ? "sleep"
          : m.chanting
            ? `chant${beat(260, 2)}`
            : m.prone && !this.proneHold
        ? m.risen && m.defId === "envahi" ? `rise${beat(380, 2)}` : `prone${beat(200, 2)}`
        : m.asleep
          ? "sleep"
          : slash
            ? `attack${dir}${slash.age < SLASH_MS * 0.45 ? 0 : 1}`
            : hurt
              ? "hurt"
              : moving
                ? `walk${dir}${progress < 0.5 ? 0 : 1}`
                : m.defId === "myconide" && !m.alerted && beat(1400, 3) === 0
                  ? `listen${beat(350, 2)}`
                  : `idle${dir}${beat(560, 2)}`;
      // Le myconide est aveugle : pas d'éventail de regard.
      // Crâne lunaire qui se charge : la ligne du rayon s'allume et palpite (on a un tour pour en sortir).
      if (m.beam) {
        const { ctx, tile } = this;
        const a = 0.22 + 0.16 * Math.sin(this.time / 90);
        for (const c of m.beam) {
          const x = cx + (c.x - m.x) * tile;
          const y = cy + (c.y - m.y) * tile;
          ctx.fillStyle = `rgba(191,224,255,${a.toFixed(2)})`;
          ctx.fillRect(x - tile / 2, y - tile / 2, tile, tile);
          ctx.strokeStyle = `rgba(255,255,255,${(a + 0.3).toFixed(2)})`;
          ctx.lineWidth = Math.max(1, tile * 0.05);
          ctx.strokeRect(x - tile * 0.42, y - tile * 0.42, tile * 0.84, tile * 0.84);
        }
      }
      if (!m.asleep && !m.prone && !m.effigy && m.defId !== "myconide") this.drawGaze(cx, cy, facing, m.alerted, m.vision);
      this.drawMonsterSprite(f[name] ?? f[`idle${dir}0`], cx, cy, facing === "left", !m.prone && !m.asleep, champi.palette, m.grown ? 1.5 : 1);
      return;
    }
    if (m.defId === "araignee") {
      // Araignée v2 (art/araignee_v2.png ; Thomas, 2026-11-14 : « pas assez animée ») : une seule vue de 3/4,
      // retournée quand elle va à gauche. Repos sur 4 images, marche sur 4 (au fil du pas), aux aguets quand elle
      // vous a vu (pattes de devant levées), morsure en deux temps, à terre : sur le dos, les pattes qui gigotent.
      const beat = (ms: number, n: number) => Math.floor((Math.abs(this.time) + m.id * 170) / ms) % n;
      const name = m.prone && !this.proneHold
        ? `prone${beat(160, 2)}`
        : slash
          ? slash.age < SLASH_MS * 0.4 ? "bite0" : "bite1"
          : hurt
            ? "bite0"
            : moving
              ? `walk${Math.min(3, Math.floor(progress * 4))}`
              : m.asleep
                ? "idle0"
                : m.alerted
                  ? `alert${beat(200, 2)}`
                  : `idle${beat(300, 4)}`;
      if (!m.asleep && !m.prone) this.drawGaze(cx, cy, facing, m.alerted, m.vision);
      this.drawMonsterSprite(ARAIGNEE[name].rows, cx, cy, facing === "left", !m.prone, ARAIGNEE[name].palette, m.grown ? 1.5 : 1);
      return;
    }
    let rows: readonly string[];
    // À terre (planche art/a_terre_v1.png) : sur le dos, l'œil ouvert, les pattes qui pédalent (deux images).
    if (m.prone && !this.proneHold) rows = A_TERRE[`prone${Math.floor((Math.abs(this.time) + m.id * 130) / 240) % 2}`];
    else if (m.asleep) rows = SCHRAT.sleep[0];
    else if (hurt) rows = SCHRAT.hurt[0];
    else if (slash) rows = SCHRAT[`stab${dir}`][slash.age < SLASH_MS * 0.45 ? 0 : 1];
    else if (moving) rows = SCHRAT[`walk${dir}`][progress < 0.5 ? 0 : 1];
    else rows = SCHRAT[`idle${dir}`][Math.floor((Math.abs(this.time) + m.id * 170) / 560) % 2];
    // Regard (Thomas : « très discret et très fin ») : un mince éventail clair qui part vers où il regarde,
    // ambré s'il ne vous a pas vu, rouge s'il vous traque. Pas de regard quand il dort.
    if (!m.asleep) this.drawGaze(cx, cy, facing, m.alerted, m.vision);
    // Le profil « touché » regarde à droite : on le retourne s'il regarde à gauche, comme les autres profils.
    this.drawMonsterSprite(rows, cx, cy, facing === "left", true, m.defId === "frondeur" ? FRONDEUR_PALETTE : SCHRAT_PALETTE, m.grown ? 1.5 : 1);
  }

  /** La Tisseuse (planche art/boss_v2.png) : repos, marche, morsure ; renversée sur le dos quand sa grande toile tombe. */
  private drawQueen(m: Actor, cx: number, cy: number, progress: number, advantage: boolean): void {
    const { ctx, tile } = this;
    const moving = progress < 1 && (m.x !== m.fromX || m.y !== m.fromY);
    const slash = this.slashes.find((sl) => sl.attackerId === m.id);
    const fallen = (m.boss?.fallen ?? 0) > 0;
    const name = fallen ? "fallen" : slash ? "bite" : moving ? (progress < 0.5 ? "walk0" : "walk1") : `idle${Math.floor(Math.abs(this.time) / 520) % 2}`;
    if (advantage) {
      ctx.strokeStyle = `rgba(255,215,94,${(0.55 + 0.4 * Math.sin(this.time / 160)).toFixed(2)})`;
      ctx.lineWidth = Math.max(2, tile * 0.08);
      ctx.beginPath();
      ctx.ellipse(cx, cy + tile * 0.75, tile * 0.95, tile * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const art = BOSS[`tisseuse_${name}`];
    const facing = m.facing ?? "down";
    this.drawBig(art.rows, art.palette, cx, cy, facing === "left");
    // Sonnée sur le dos : trois étoiles tournent au-dessus d'elle (on voit qu'elle n'est pas morte).
    if (fallen) {
      for (let k = 0; k < 3; k++) {
        const a = this.time / 260 + (k * Math.PI * 2) / 3;
        const sx = cx + Math.cos(a) * tile * 0.7;
        const sy = cy - tile * 0.95 + Math.sin(a) * tile * 0.18;
        const s = Math.max(2, Math.round(tile * 0.08));
        ctx.fillStyle = "#ffd75e";
        ctx.fillRect(Math.round(sx - s / 2), Math.round(sy - s * 1.5), s, s * 3);
        ctx.fillRect(Math.round(sx - s * 1.5), Math.round(sy - s / 2), s * 3, s);
      }
    }
    // Touchée : un bref voile blanc.
    if ((this.monsterHurtAge.get(m.id) ?? Infinity) < HURT_MS) {
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, tile * 0.9, tile * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Le Carillon (planche art/carillon_v2.png, version A) : repos, avertissement, coup, sonné faux, fêlé, sans battant.
   *  `cx` : milieu de son carré de 3 × 3 ; `top` : haut du carré. */
  private drawCarillon(m: Actor, cx: number, top: number, advantage: boolean): void {
    const { ctx, tile } = this;
    const st = m.boss!;
    const beat = (ms: number, n: number) => Math.floor(Math.abs(this.time) / ms) % n;
    const ringing = this.time - this.carillonRingAt < 700;
    const name = (st.fallen ?? 0) > 0
      ? "false"
      : !st.clapperUp
        ? st.cracked ? "noclapCracked" : `noclap${beat(700, 2)}`
        : ringing
          ? `ring${beat(110, 2)}`
          : st.ring === 1 && st.engaged
            ? `warn${beat(180, 2)}`
            : st.cracked
              ? `cracked${beat(700, 2)}`
              : `idle${[0, 1, 2, 1][beat(500, 4)]}`;
    if (advantage) {
      ctx.strokeStyle = `rgba(255,215,94,${(0.55 + 0.4 * Math.sin(this.time / 160)).toFixed(2)})`;
      ctx.lineWidth = Math.max(2, tile * 0.08);
      ctx.beginPath();
      ctx.ellipse(cx, top + tile * 3.4, tile * 1.2, tile * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    this.drawCarillonSprite(CARILLON[name] ?? CARILLON.idle1, cx, top);
    // Pluie d'encre : une ombre violette qui palpite sous chaque goutte à venir.
    const pulse = 0.35 + 0.15 * Math.sin(this.time / 140);
    for (const c of st.ink ?? []) {
      const x = cx + (c.x + 0.5 - (m.x + 1.5)) * tile;
      const y = top + (c.y + 0.5 - m.y) * tile;
      ctx.fillStyle = `rgba(30,12,48,${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(x, y + tile * 0.15, tile * 0.42, tile * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(20,6,34,${(pulse + 0.2).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(x, y + tile * 0.15, tile * 0.18, tile * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Un cerne mauve qui se voit sur le sol sombre de la grotte.
      ctx.strokeStyle = `rgba(196,150,255,${(pulse + 0.3).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.5, tile * 0.06);
      ctx.beginPath();
      ctx.ellipse(x, y + tile * 0.15, tile * 0.42, tile * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if ((this.monsterHurtAge.get(m.id) ?? Infinity) < HURT_MS) {
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.ellipse(cx, top + tile * 1.6, tile * 1.3, tile * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawCarillonSprite(rows: readonly string[], cx: number, top: number): void {
    const { ctx, tile } = this;
    const u = tile / 16;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.sprite(rows, CARILLON_PALETTE), Math.round(cx - 24 * u), Math.round(top - u), Math.round(48 * u), Math.round(rows.length * u));
    ctx.imageSmoothingEnabled = smooth;
  }

  /** Potion glissante (Thomas, 2026-11-16 : « le mob reste visible, la glissade moins rapide, lisible, sans affecter les
   *  tours ») : le monstre suit sa glissade case par case (110 ms par case, un petit choc contre le mur à chaque rebond),
   *  à l'écran seulement ; puis il reste visible un instant là où il s'arrête. */
  slideActor(actor: Actor, from: Point, path: readonly Point[]): void {
    this.slides = this.slides.filter((s) => s.actor !== actor);
    const pts: Point[] = [{ ...from }];
    let prev = from;
    let dir: Point | null = null;
    for (const c of path) {
      const d = { x: Math.sign(c.x - prev.x), y: Math.sign(c.y - prev.y) };
      // Changement de sens : il a heurté le mur, il s'y cogne (un tiers de case) avant de repartir.
      if (dir && d.x === -dir.x && d.y === -dir.y) pts.push({ x: prev.x + dir.x * 0.35, y: prev.y + dir.y * 0.35 }, { ...prev });
      dir = d;
      pts.push({ ...c });
      prev = c;
    }
    this.slides.push({ actor, pts, start: Infinity, made: this.time });
  }
  /** La glissade annoncée commence (au moment où son événement est montré). */
  startSlide(actor: Actor): void {
    const s = this.slides.find((v) => v.actor === actor && v.start === Infinity);
    if (s) s.start = this.time;
  }
  private slides: { actor: Actor; pts: Point[]; start: number; made: number }[] = [];
  private static readonly SLIDE_CELL_MS = 110;
  private static readonly SLIDE_LINGER_MS = 600;

  /** Où dessiner un monstre qui glisse (null : il ne glisse pas). */
  private slideAt(id: number): Point | null {
    const s = this.slides.find((v) => v.actor.id === id);
    if (!s) return null;
    // Jamais montrée (au bout de 3 s) : on l'oublie, le monstre reprend sa place.
    if (s.start === Infinity && this.time - s.made > 3000) {
      this.slides = this.slides.filter((v) => v !== s);
      return null;
    }
    if (s.start === Infinity) return { ...s.pts[0] };
    const t = (this.time - s.start) / Renderer.SLIDE_CELL_MS;
    const last = s.pts.length - 1;
    if (t >= last + Renderer.SLIDE_LINGER_MS / Renderer.SLIDE_CELL_MS) {
      this.slides = this.slides.filter((v) => v !== s);
      return null;
    }
    // Glissade : un peu d'élan au départ, un peu de freinage à la fin.
    if (t >= last) return { ...s.pts[last] };
    const i = Math.floor(t);
    const f = t - i;
    const a = s.pts[i];
    const b = s.pts[i + 1];
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }

  /** Une torche qu'on allume : la lumière s'étend en un peu moins d'une seconde. */
  torchFlare(): void {
    this.torchFlareAt = this.time;
  }
  private torchFlareAt = -1e9;
  /** Plus longue (Thomas, 2026-11-16 : « rallonge un peu l'animation ») ; les cases gagnées restent soulignées un moment. */
  /** Ossuaire : la lumière de lune par paliers nets (plein, lune, pénombre, noir), on voit où commence l'ombre. */
  static moonStep(lit: number): number {
    return lit > 0.62 ? 1 : lit > 0.36 ? 0.78 : lit > 0.1 ? 0.42 : 0;
  }

  /** Ossuaire : au-dessus de chaque puits de lune vu, une colonne de lumière froide et de la poussière qui flotte. */
  private drawMoonBeams(game: Game, ox: number, oy: number): void {
    const { ctx, tile } = this;
    for (const f of game.furnitureList()) {
      if (f.kind !== "moonWell" || !game.isVisible(f.x, f.y)) continue;
      const cx = ox + (f.x + 0.5) * tile;
      const bottom = oy + (f.y + 0.6) * tile;
      const top = bottom - tile * 2.8;
      const g = ctx.createLinearGradient(0, top, 0, bottom);
      g.addColorStop(0, "rgba(210,226,255,0)");
      g.addColorStop(1, "rgba(210,226,255,0.36)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - tile * 0.7, top);
      ctx.lineTo(cx + tile * 0.7, top);
      ctx.lineTo(cx + tile * 1.05, bottom);
      ctx.lineTo(cx - tile * 1.05, bottom);
      ctx.closePath();
      ctx.fill();
      // poussière : quelques grains qui descendent lentement dans la colonne
      ctx.fillStyle = "rgba(235,240,255,0.85)";
      const u = Math.max(1, Math.round(tile / 16));
      for (let k = 0; k < 7; k++) {
        const t = ((this.time / 9000 + k / 7 + noise(f.x, f.y, k) * 0.5) % 1 + 1) % 1;
        const px = cx + (noise(f.x, k, f.y) - 0.5) * tile * 1.4 + Math.sin(this.time / 1300 + k) * u * 2;
        const py = top + t * (bottom - top);
        ctx.fillRect(Math.round(px), Math.round(py), u, u);
      }
    }
  }

  private static readonly FLARE_MS = 1600;
  private static readonly GAINED_MS = 2800;

  /** Le Carillon vient de sonner : l'onde part de son battant (et le dessin vibre un instant). */
  /** Une onde du Carillon reste à montrer : les renversés restent debout jusque-là. */
  proneHold = false;

  /** L'encre du Carillon tombe (Thomas, 2026-11-17 : « une animation sur les cases attaquées ») : sur chaque case, une
   *  goutte noire violacée chute du haut, puis éclabousse (anneau qui s'élargit, gouttelettes). */
  inkFall(cells: readonly { x: number; y: number }[]): void {
    cells.forEach((c, i) => this.inkDrops.push({ x: c.x, y: c.y, age: -((i * 37) % 160) }));
  }
  private inkDrops: { x: number; y: number; age: number }[] = [];

  /** Grenade sainte : un éclair de lumière jaune qui s'élargit sur ses cases, une croix au centre (0,7 s). */
  holyFlash(x: number, y: number, cells: readonly { x: number; y: number }[]): void {
    this.holies.push({ x, y, cells: [...cells], age: 0 });
  }
  private holies: { x: number; y: number; cells: { x: number; y: number }[]; age: number }[] = [];

  /** La lame pendule : elle se balance dans l'axe du couloir ; basse et cerclée de rouge les tours où elle frappe. */
  private drawPendulum(x: number, y: number, ox: number, oy: number, down: boolean, horizontal: boolean): void {
    const { ctx, tile } = this;
    const cx = ox + (x + 0.5) * tile;
    const cy = oy + (y + 0.5) * tile;
    const swing = Math.sin(this.time / 260) * (down ? 0.35 : 0.9);
    const len = tile * (down ? 0.55 : 0.8);
    ctx.save();
    ctx.translate(cx, cy - tile * (down ? 0.2 : 0.9));
    ctx.rotate(horizontal ? swing : swing + Math.PI / 2);
    ctx.strokeStyle = "#5a5a6a";
    ctx.lineWidth = Math.max(1, tile * 0.05);
    ctx.beginPath();
    ctx.moveTo(0, -tile * 0.8);
    ctx.lineTo(0, len - tile * 0.15);
    ctx.stroke();
    ctx.fillStyle = down ? "#e8ecf4" : "rgba(200,206,220,0.55)";
    ctx.strokeStyle = down ? "#ff6040" : "#202028";
    ctx.beginPath();
    ctx.ellipse(0, len, tile * 0.42, tile * 0.16, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** Rayon du crâne lunaire : un trait de lumière froide de sa case au bout de la ligne (0,45 s). */
  beamFlash(fromX: number, fromY: number, cells: readonly { x: number; y: number }[]): void {
    const end = cells[cells.length - 1] ?? { x: fromX, y: fromY };
    this.beams.push({ x0: fromX, y0: fromY, x1: end.x, y1: end.y, age: 0 });
  }
  private beams: { x0: number; y0: number; x1: number; y1: number; age: number }[] = [];

  carillonRing(x: number, y: number): void {
    this.carillonRingAt = this.time;
    this.waves.push({ x, y, age: 0 });
  }
  private carillonRingAt = -1e9;
  private lastDt = 16;
  /** Les cheminées, dessinées une fois par état (orientation, allumée, flamme haute). */
  private hearthArt = new Map<string, HTMLCanvasElement>();
  private waves: { x: number; y: number; age: number }[] = [];

  private drawWaves(ox: number, oy: number, dt: number): void {
    const { ctx, tile } = this;
    const LIFE = 650;
    for (const w of this.waves) w.age += dt;
    this.waves = this.waves.filter((w) => w.age < LIFE);
    for (const w of this.waves) {
      const t = w.age / LIFE;
      const cx = ox + (w.x + 0.5) * tile;
      const cy = oy + (w.y + 0.5) * tile;
      for (const k of [0, 0.18]) {
        const r = Math.max(0, t - k) * tile * 8;
        if (r <= 0) continue;
        ctx.globalAlpha = Math.max(0, 0.85 * (1 - t));
        ctx.strokeStyle = k === 0 ? "#6eecd2" : "#ffe27a";
        ctx.lineWidth = Math.max(2, tile * 0.12);
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Un grand dessin (40 × 34 : 2 cases et demie de large) centré sur (cx, cy), pieds en bas du carré de 2 × 2. */
  private drawBig(rows: readonly string[], palette: Record<string, string>, cx: number, cy: number, mirror: boolean, scale = 1): void {
    const { ctx, tile } = this;
    const u = (tile / 16) * scale;
    const w = rows[0].length * u;
    const h = rows.length * u;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(Math.round(cx), 0);
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(this.sprite(rows, palette), Math.round(-w / 2), Math.round(cy + tile - h), Math.round(w), Math.round(h));
    ctx.restore();
    ctx.imageSmoothingEnabled = smooth;
  }

  /** Barre de vie du boss, en haut de la carte, tant que le combat est engagé (Thomas). */
  private drawBossBar(game: Game): void {
    const queen = game.bossActor();
    if (!queen?.boss?.engaged) return;
    const { ctx } = this;
    const W = this.width;
    const scale = 1;
    const bw = Math.min(W * 0.7, 300 * scale);
    const bh = Math.round(8 * scale);
    const x = Math.round((W - bw) / 2);
    const y = Math.round(28 * scale);
    ctx.save();
    ctx.font = `${Math.round(16 * scale)}px "VT323", "Courier New", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "#000000";
    // Le Carillon : son nom et le compte avant le prochain coup (« 3 · 2 · 1 »), tant qu'il a son battant.
    const st = queen.boss;
    const title = queen.defId === "carillon" ? (st.clapperUp && !(st.fallen > 0) ? tr(`LE CARILLON · ${st.ring ?? 3}`) : tr("LE CARILLON")) : queen.defId === "pretresse" ? tr("LA GRANDE PRÊTRESSE") : tr("LA TISSEUSE");
    ctx.fillText(title, W / 2 + scale, y - 2 * scale + scale);
    ctx.fillStyle = queen.defId === "carillon" && st.ring === 1 && st.clapperUp ? "#ffd75e" : "#ffe6aa";
    ctx.fillText(title, W / 2, y - 2 * scale);
    ctx.fillStyle = "#1a1210";
    ctx.fillRect(x - scale, y - scale, bw + 2 * scale, bh + 2 * scale);
    ctx.fillStyle = "#4a1a14";
    ctx.fillRect(x, y, bw, bh);
    ctx.fillStyle = "#c8302a";
    ctx.fillRect(x, y, Math.round(bw * Math.max(0, queen.hp / queen.maxHp)), bh);
    ctx.strokeStyle = "#d6aa54";
    ctx.lineWidth = scale;
    ctx.strokeRect(x - scale / 2, y - scale / 2, bw + scale, bh + scale);
    ctx.restore();
  }

  private drawGaze(cx: number, cy: number, facing: Facing, alerted: boolean, vision: number): void {
    const { ctx, tile } = this;
    // Pendant l'éclair blanc d'un coup, seule la silhouette blanchit : pas l'éventail.
    if (this.whiteOut) return;
    const angle = facing === "right" ? 0 : facing === "down" ? Math.PI / 2 : facing === "left" ? Math.PI : -Math.PI / 2;
    // Exactement l'éventail de la partie (Thomas : « l'angle de vue doit correspondre au ? et au ! ») : même ouverture,
    // et il va jusqu'au bout de sa vue, en s'effaçant (très discret).
    const half = RULES.gazeHalfAngle;
    const reach = tile * (vision + 0.5);
    const rgb = alerted ? "255,110,90" : "255,226,170";
    const grad = ctx.createRadialGradient(cx, cy, tile * 0.3, cx, cy, reach);
    grad.addColorStop(0, `rgba(${rgb},0.16)`);
    grad.addColorStop(0.45, `rgba(${rgb},0.07)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, reach, angle - half, angle + half);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    // Les deux bords, en traits très fins qui s'effacent.
    ctx.lineWidth = Math.max(1, tile * 0.025);
    ctx.strokeStyle = grad;
    for (const side of [-half, half]) {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle + side) * tile * 0.35, cy + Math.sin(angle + side) * tile * 0.35);
      ctx.lineTo(cx + Math.cos(angle + side) * reach, cy + Math.sin(angle + side) * reach);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMonsterSprite(
    rows: readonly string[],
    cx: number,
    cy: number,
    mirror: boolean,
    shadow: boolean,
    palette: Record<string, string> = SCHRAT_PALETTE,
    scale = 1,
  ): void {
    const { ctx, tile } = this;
    if (shadow && !this.whiteOut) {
      ctx.fillStyle = "rgba(10,8,16,0.45)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + tile * 0.36, tile * 0.26, tile * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Plus petit que le héros (Thomas : « trop gros, trop grand ») : dessiné à la taille de la case, pieds au même niveau.
    // Un dessin de 16 pixels de haut fait une case ; un plus large (l'araignée, 18) déborde un peu sur les côtés.
    const size = Math.round(tile * 1.0 * scale);
    const width = Math.round((size * rows[0].length) / rows.length);
    const top = Math.round(cy + tile * 0.5 - size);
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(Math.round(cx), 0);
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(this.sprite(rows, palette), -width / 2, top, width, size);
    ctx.restore();
    ctx.imageSmoothingEnabled = smooth;
  }

  /** Un personnage est touché : quelques gouttes jaillissent et retombent (rouge ; jaune pour un Kobold, noir pour une araignée). */
  addBloodBurst(x: number, y: number, fromX: number, fromY: number, color: StainColor, damage = 3, bones = false): void {
    if (!this.showBlood) return;
    void bones;
    const len = Math.hypot(x - fromX, y - fromY);
    const dx = len ? (x - fromX) / len : Math.random() - 0.5;
    const dy = len ? (y - fromY) / len : Math.random() - 0.5;
    // Les gouttes ont exactement les couleurs des taches qu'elles laissent (planche des taches, `BLOOD`).
    const shades = color === "green" ? ["#4f8e1e", "#8ccc3a", "#2a5a12"]
      : color === "yellow" ? ["#c8a818", "#f0d84a", "#8a7210"]
      : color === "black" ? ["#2a2630", "#5a5466", "#0c0a0e"]
      : color === "soot" ? ["#2a2630", "#3a3a50", "#0c0a0e"]
      : ["#b0202a", "#e04048", "#7a0e14"];
    // VRAIES GICLURES (Thomas, 2026-12-14) : une gerbe en cône dans le sens du coup, d'autant plus fournie que le coup
    // est fort. Les taches au sol sont celles de la partie (`bleed`), mêmes dessins et mêmes couleurs, et elles restent.
    // (Un mort saigne noir, comme sa tache ; plus d'éclats d'os à part : une seule couleur par créature.)
    const n = Math.round(Math.min(30, 8 + damage * 2.2) * Math.min(1.4, this.impactScale));
    for (let i = 0; i < n; i++) {
      const spread = (Math.random() - 0.5) * 1.3;
      const speed = 0.6 + Math.random() * (1.2 + damage * 0.12);
      const vx = (dx - dy * spread) * speed;
      const vy = (dy + dx * spread) * speed;
      this.drops.push({
        x: x + 0.5 + (Math.random() - 0.5) * 0.2, y: y + 0.45,
        vx, vy: vy - 1.2 - Math.random() * 0.8,
        color: shades[i % 3], age: 0, life: 240 + Math.random() * 200,
      });
    }
  }



  /** Du bruit à cet endroit : des ondes qui s'élargissent (plus le bruit est fort, plus il y en a). */
  addNoise(x: number, y: number, strength: number): void {
    this.ripples.push({ x, y, strength, age: 0 });
  }

  /** Affiche un petit texte qui s'élève au-dessus d'une case (dégâts, « Raté »). */
  addFloatingText(x: number, y: number, text: string, color: string): void {
    // Plusieurs textes sur la même case en même temps (aiguille + poison, gaz + poison…) : on les empile.
    const busy = this.floats.filter((f) => f.x === x && f.y === y && f.age < FLOAT_MS * 0.6).map((f) => f.slot);
    let slot = 0;
    while (busy.includes(slot)) slot++;
    this.floats.push({ x, y, text, color, age: 0, slot });
  }

  /** Anime une attaque : l'attaquant s'élance vers sa cible et une lame balaie la case visée. */
  addSlash(attackerId: number, fromX: number, fromY: number, x: number, y: number, color: string, arc = true): void {
    this.slashes.push({ attackerId, fromX, fromY, x, y, color, age: 0, arc });
  }

  /** Fait voler une flèche d'une case à une autre. */
  /** Objets qui rebondissent du héros vers le sol (sac plein) : un arc, puis un petit rebond. */
  private hops: { item: ItemId; fromX: number; fromY: number; x: number; y: number; age: number; breaks?: boolean }[] = [];

  addHop(item: ItemId, fromX: number, fromY: number, x: number, y: number, breaks = false): void {
    this.hops.push({ item, fromX, fromY, x, y, age: 0, breaks });
  }

  /** Éclats d'une fiole qui se brise : des gouttes de sa couleur jaillissent et retombent (comme le sang). */
  addSplash(x: number, y: number, shades: string[]): void {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
      const v = 1.2 + Math.random() * 1.4;
      this.drops.push({
        x: x + 0.5, y: y + 0.55,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 1.4,
        color: shades[i % shades.length], age: 0, life: 300 + Math.random() * 200,
      });
    }
  }

  addProjectile(fromX: number, fromY: number, x: number, y: number, delay = 0, tumble = false, stone = false, javelin = false, kind?: "poison" | "ricochet" | "recul" | "obsidienne" | "feu", ink = false): void {
    this.projectiles.push({ fromX, fromY, x, y, age: -delay, tumble, stone, javelin, kind, ink }); // un âge négatif : elle partira après ce délai
  }

  /** Dessine une flèche centrée en (cx, cy), pointe vers `angle`. */
  private drawArrow(cx: number, cy: number, angle: number, length: number, part: "whole" | "front" | "back" = "whole", kind: "plain" | "poison" | "ricochet" | "recul" | "obsidienne" | "feu" = "plain"): void {
    const poisoned = kind === "poison";
    const { ctx } = this;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const w = Math.max(1.5, length * 0.09);
    const L = length;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#120d08";
    ctx.lineWidth = Math.max(1, L * 0.045);
    const shape = (color: string, pts: number[][]): void => {
      ctx.fillStyle = color;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    };
    if (part !== "front") {
      // Empennage : deux pennes bleues couchées vers l'arrière, qui laissent une encoche en V au talon.
      for (const side of [-1, 1]) {
        // Flèche de recul : pennes blanches, pour ressortir sur sa hampe bleue.
        shape(kind === "recul" ? (side < 0 ? "#f4f7ff" : "#c3cbe0") : side < 0 ? "#6aa8e0" : "#3a6fb0", [[-L * 0.2, (side * w) / 2], [-L * 0.34, side * w * 2.4], [-L * 0.56, side * w * 2.4], [-L * 0.44, (side * w) / 2]]);
      }
    }
    // Hampe fine (entière, ou seulement la moitié avant ou arrière pour une flèche brisée).
    const [x0, x1] = part === "whole" ? [-L * 0.46, L * 0.26] : part === "front" ? [-L * 0.05, L * 0.26] : [-L * 0.46, -L * 0.08];
    shape(kind === "recul" ? "#4a8fd0" : "#b9824a", [[x0, -w / 2], [x1, -w / 2], [x1, w / 2], [x0, w / 2]]);
    // Un ruban noué autour de la tige (Thomas, 2026-11-15) : vert pour la flèche empoisonnée, noir pour la ricochante.
    if (kind !== "plain" && kind !== "recul" && part === "whole") {
      const rib = kind === "poison" ? "#4fae3c" : kind === "obsidienne" ? "#b48ce0" : kind === "feu" ? "#e8502a" : "#1a1620";
      // Quelques pixels au milieu de la tige (Thomas, 2026-11-15), sans déborder.
      const rx = -L * 0.12;
      ctx.fillStyle = rib;
      ctx.fillRect(rx - w * 1.1, -w / 2, w * 2.2, w);
    }
    if (part !== "back") {
      // Obsidienne (Thomas, 2026-11-19) : un liseré blanc autour de la pointe noire, pour qu'elle se lise.
      if (kind === "obsidienne") shape("#f4f7ff", [[L * 0.6, 0], [L * 0.18, -w * 2.1], [L * 0.18, w * 2.1]]);
      // Petite pointe d'acier compacte : c'est elle qui dit où va la flèche.
      // Pointe affinée (Thomas, 2026-11-12) : plus longue, plus étroite.
      shape(poisoned ? "#b8e05a" : kind === "ricochet" ? "#9fcfff" : kind === "recul" ? "#6ad0ff" : kind === "obsidienne" ? "#2a2236" : kind === "feu" ? "#ff9a3a" : "#eef2ff", [[L * 0.54, 0], [L * 0.22, -w * 1.5], [L * 0.22, w * 1.5]]);
    }
    ctx.restore();
  }

  /**
   * Une javeline : hampe de bois épaisse, sans plumes, ligature de cuir au milieu, grande pointe d'acier en feuille.
   * Brisée : la moitié avant (pointe) ou arrière (talon, bout cassé en biseau).
   */
  private drawJavelin(cx: number, cy: number, angle: number, length: number, part: "whole" | "front" | "back" = "whole"): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const L = length;
    const w = Math.max(2, L * 0.075);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#120d08";
    ctx.lineWidth = Math.max(1, L * 0.04);
    const shape = (color: string, pts: number[][]): void => {
      ctx.fillStyle = color;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    };
    // Hampe : entière, ou un morceau qui finit en éclats de bois.
    const [x0, x1] = part === "whole" ? [-L * 0.5, L * 0.22] : part === "front" ? [-L * 0.06, L * 0.22] : [-L * 0.5, -L * 0.1];
    const jag = w * 0.9;
    if (part === "front") shape("#8a6238", [[x0, -w / 2], [x1, -w / 2], [x1, w / 2], [x0 - jag, w / 2], [x0 + jag * 0.3, 0]]);
    else if (part === "back") shape("#8a6238", [[x0, -w / 2], [x1 + jag, -w / 2], [x1 - jag * 0.3, 0], [x1, w / 2], [x0, w / 2]]);
    else shape("#8a6238", [[x0, -w / 2], [x1, -w / 2], [x1, w / 2], [x0, w / 2]]);
    // Ligature de cuir (prise en main) sur la partie arrière.
    if (part !== "front") shape("#5a3817", [[-L * 0.3, -w * 0.7], [-L * 0.2, -w * 0.7], [-L * 0.2, w * 0.7], [-L * 0.3, w * 0.7]]);
    // Grande pointe d'acier en feuille.
    if (part !== "back") shape("#d6dce8", [[L * 0.52, 0], [L * 0.34, -w * 1.25], [L * 0.2, -w * 0.6], [L * 0.2, w * 0.6], [L * 0.34, w * 1.25]]);
    ctx.restore();
  }

  // L'origine de la carte tombe toujours sur un pixel réel de l'écran : la grille ne tremble pas quand la vue glisse.
  private originX(): number {
    return this.snap(this.width / 2 - (this.camX + 0.5) * this.tile);
  }

  private originY(): number {
    return this.snap(this.height / 2 - (this.camY + 0.5) * this.tile);
  }

  /** Fouille : une vague dorée balaie les cases de la salle depuis le héros, puis les trouvailles scintillent. */
  private scan: { cells: { x: number; y: number; d: number }[]; age: number; found: Point[]; glow: { x: number; y: number; d: number }[] } | null = null;

  scanRoom(room: { x: number; y: number; w: number; h: number }, from: Point, found: Point[], interactive: Point[] = []): void {
    const cells: { x: number; y: number; d: number }[] = [];
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) cells.push({ x, y, d: Math.hypot(x - from.x, y - from.y) });
    }
    // Les éléments avec lesquels on peut faire quelque chose (coffre, sarcophage, objet au sol, fontaine…) brillent quand
    // la vague les atteint (Thomas, 2026-11-11).
    const glow = interactive.map((p) => ({ ...p, d: Math.hypot(p.x - from.x, p.y - from.y) }));
    this.scan = { cells, age: 0, found, glow };
  }

  /** Cases proposées pour se dégager (roue d'actions) : encadrées en doré tant qu'on n'a pas choisi. */
  jumpCells: Point[] = [];

  /** Centre d'une case de la carte, en pixels dans le canvas. */
  tileCenter(x: number, y: number): Point {
    return { x: this.originX() + (x + 0.5) * this.tile, y: this.originY() + (y + 0.5) * this.tile };
  }

  /** Convertit un point de l'écran (en pixels dans le canvas) en case de la carte. */
  screenToTile(px: number, py: number): Point {
    return {
      x: Math.floor((px - this.originX()) / this.tile),
      y: Math.floor((py - this.originY()) / this.tile),
    };
  }

  /**
   * `progress` (0 à 1) est l'avancement de l'animation du tour en cours : chaque acteur glisse
   * de sa case de début de tour vers sa case actuelle. `dt` est le temps écoulé en ms.
   * `ghosts` : monstres déjà vaincus dans les règles mais dont la mort n'a pas encore été montrée.
   */
  /**
   * Dessine une image. Pendant un pincement (Thomas, 2026-11-12 : « le zoom / dézoom rame »), la taille des cases ne
   * change PAS à chaque mouvement des doigts (sinon toutes les cases gardées en mémoire étaient redessinées à chaque
   * image) : l'image est simplement agrandie ou réduite par la carte graphique ; la vraie taille est prise quand les
   * doigts s'arrêtent (`ZOOM_SETTLE_MS`), et les cases ne sont redessinées qu'une fois.
   */
  draw(game: Game, progress: number, dt: number, ghosts: readonly Actor[] = [], aimRange: number | null = null, aimTarget: Actor | null = null): void {
    this.shakeAge += dt;
    const k = this.shakeAmp > 0 && this.shakeAge < SHAKE_MS ? 1 - this.shakeAge / SHAKE_MS : 0;
    if (k <= 0) {
      this.shakeAmp = 0;
      this.drawZoomed(game, progress, dt, ghosts, aimRange, aimTarget);
      return;
    }
    // Secousse : quelques pixels, de plus en plus faibles ; le fond est repeint d'abord (pas de bord fantôme).
    const amp = this.shakeAmp * k * k * Math.max(3, this.tile * 0.1);
    const sx = Math.round(Math.sin(this.shakeAge * 0.09) * amp);
    const sy = Math.round(Math.cos(this.shakeAge * 0.071) * amp * 0.6);
    const { ctx } = this;
    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.save();
    ctx.translate(sx, sy);
    try {
      this.drawZoomed(game, progress, dt, ghosts, aimRange, aimTarget);
    } finally {
      ctx.restore();
    }
  }

  private drawZoomed(game: Game, progress: number, dt: number, ghosts: readonly Actor[], aimRange: number | null, aimTarget: Actor | null): void {
    // Finesse réduite en vue dézoomée, changée seulement une fois le geste fini (un changement en plein pincement
    // recréait le canevas et vidait les blocs gardés en mémoire : chute d'images), avec une marge pour ne pas
    // basculer sans cesse autour du seuil.
    const settled = performance.now() - this.zoomAt > ZOOM_SETTLE_MS;
    // Plus de finesse réduite au dézoom (2026-12-14) : ce changement refaisait tout le canevas à la fin du geste. Le décor
    // n'est plus repeint au zoom ; dézoomé, une image coûte presque autant qu'au repos.
    const cap = Infinity;
    if (cap !== zoomCap) {
      zoomCap = cap;
      frameScale = null;
      this.resize();
    }
    frameScale = null;
    frameScale = screenScale();
    this.cellBudget = CELL_BUDGET;
    this.chunkBudget = CHUNK_BUDGET;
    this.newChunkBudget = NEW_CHUNK_BUDGET;
    // Les cases prennent TOUT DE SUITE leur nouvelle taille, en pixels réels entiers (Thomas, 2026-12-02 : « chutes
    // d'images au dézoom en fin d'étage lourd, les tuiles gigotent ») : avant, pendant le geste, toute la scène était
    // agrandie d'un coefficient quelconque, et chaque bloc de cases tombait à cheval sur les pixels (les blocs bougeaient
    // l'un contre l'autre). Pendant le geste, rien n'est redessiné : les blocs déjà faits sont posés mis à l'échelle,
    // calés sur les pixels ; une fois le geste fini, ils sont refaits peu à peu.
    this.glideZoom(dt);
    this.tile = this.snapTile();
    if (!settled) {
      this.cellBudget = 24;
      this.chunkBudget = 0;
      this.newChunkBudget = 3;
    }
    this.drawScene(game, progress, dt, ghosts, aimRange, aimTarget);
  }
  /** Blocs jamais dessinés qu'on peut faire dans une image (un dézoom sur un étage tout exploré en découvre des dizaines). */
  private newChunkBudget = NEW_CHUNK_BUDGET;

  private drawScene(game: Game, progress: number, dt: number, ghosts: readonly Actor[], aimRange: number | null, aimTarget: Actor | null): void {
    const { ctx, tile } = this;
    this.time += dt;
    this.lastDt = dt;
    this.slashes = this.slashes.filter((s) => (s.age += dt) < SLASH_MS);
    this.bowAge += dt;
    this.hurtAge += dt;
    for (const [id, age] of this.monsterHurtAge) this.monsterHurtAge.set(id, age + dt);
    for (const [id, im] of this.impacts) if ((im.age += dt) > 260) this.impacts.delete(id);
    this.corpses = this.corpses.filter((c) => (c.age += dt) < CORPSE_MS);
    const shown = (a: Actor): Point => {
      const sl = this.slideAt(a.id);
      if (sl) return sl;
      const k = a.kind === "monster" && this.monsterProgress !== null ? this.monsterProgress : progress;
      const p = { x: a.fromX + (a.x - a.fromX) * k, y: a.fromY + (a.y - a.fromY) * k };
      // Élan : l'attaquant avance d'un tiers de case vers sa cible, puis revient.
      const s = this.slashes.find((sl) => sl.attackerId === a.id);
      if (s) {
        const push = 0.32 * Math.sin((Math.PI * s.age) / SLASH_MS);
        p.x += Math.sign(s.x - s.fromX) * push;
        p.y += Math.sign(s.y - s.fromY) * push;
      }
      // Recul du coup encaissé (pas pour le héros ici : la caméra le suit ; son recul est ajouté au dessin).
      if (a.kind === "monster") {
        const r = this.recoil(a.id);
        p.x += r.x;
        p.y += r.y;
      }
      return p;
    };
    const hero = shown(game.hero);
    // Vue décalée à la main (Thomas : « quand je dézoome pour aller loin, la caméra se recentre toute seule ») : elle
    // reste posée sur le décor pendant que le héros marche, et ne glisse que pour le garder à l'écran (2 cases de marge).
    const heroMoved = this.lastHeroX !== null && this.lastHeroY !== null && (hero.x !== this.lastHeroX || hero.y !== this.lastHeroY);
    if (this.isPanned() && heroMoved) {
      this.panX -= hero.x - this.lastHeroX!;
      this.panY -= hero.y - this.lastHeroY!;
      const halfW = this.width / this.tile / 2 - 2;
      const halfH = this.height / this.tile / 2 - 2;
      this.panX = Math.max(-halfW, Math.min(halfW, this.panX));
      this.panY = Math.max(-halfH, Math.min(halfH, this.panY));
    }
    this.lastHeroX = hero.x;
    this.lastHeroY = hero.y;
    const follow = 1 - Math.exp(-dt / 140);
    this.camX += (hero.x + this.panX - this.camX) * follow;
    this.camY += (hero.y + this.panY - this.camY) * follow;
    const ox = this.originX();
    const oy = this.originY();
    // Vacillement des torches : deux ondes lentes superposées.
    // Section 2 (Thomas, 2026-11-14 : « une lumière plus lente et plus statique, là tout clignote ») : les champignons
    // respirent doucement (une lente onde de 6 secondes, ±3 %) au lieu de vaciller comme des flammes.
    const calm = game.look() === "ossuaire" ? 1 : game.look() === "champi" ? 0.92 + 0.03 * Math.sin(this.time / 950) : 0.85 + 0.1 * Math.sin(this.time / 110) + 0.05 * Math.sin(this.time / 37);
    // Quelque chose approche dans le noir (Thomas, 2026-11-26) : la flamme se trouble, par à-coups.
    const flicker = this.unease > 0.01 ? calm * (1 - this.unease * (0.1 + 0.09 * Math.sin(this.time / 41) * Math.sin(this.time / 173))) : calm;
    // Section 3, l'Ossuaire (Thomas, 2026-11-19) : la lune seule, en paliers nets ; l'ombre presque noire ailleurs.
    const oss = game.look() === "ossuaire";

    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, this.width, this.height);

    // Taches de sang de l'étage, par case (dessinées sur la case, sous l'ombre).
    // Plusieurs taches par case (la suie d'un feu, puis du sang par-dessus : Thomas, 2026-11-24), dans l'ordre où elles sont tombées.
    const stains = new Map<number, StainShown[]>();
    const bloodNow = performance.now();
    for (const [key, h] of this.bloodHolds) if (h.until < bloodNow) this.bloodHolds.delete(key);
    for (const b of game.bloodStains()) {
      if (!this.showBlood && BLOOD_COLORS.has(b.color)) continue;
      const k = game.map.index(b.x, b.y);
      // Une tache toute neuve attend que le coup qui l'a faite soit montré (Thomas, 2026-12-15 : « les giclures de sang
      // du héros apparaissent trop tôt »).
      // Une tache qui grandit (même couleur, même case) garde aussi sa taille d'avant jusqu'au coup.
      const held = this.bloodHolds.size > 0 && [...this.bloodHolds.values()].some((h) => h.cells.has(k));
      let shown: StainShown = b;
      if (held) {
        const before = this.bloodKnown.get(b);
        if (!before) continue;
        shown = before;
      } else {
        const prev = this.bloodKnown.get(b);
        if (!prev || prev.size !== b.size || prev.spray !== b.spray || prev.shape !== b.shape || prev.turn !== b.turn || prev.color !== b.color) this.bloodKnown.set(b, { ...b });
      }
      const list = stains.get(k);
      if (list) list.push(shown);
      else stains.set(k, [shown]);
    }
    const x0 = Math.floor(-ox / tile);
    const y0 = Math.floor(-oy / tile);
    const x1 = Math.ceil((this.width - ox) / tile);
    const y1 = Math.ceil((this.height - oy) / tile);
    // 1) Le décor des cases vues (et les taches), par blocs dessinés d'une pièce.
    const smoothBefore = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let cy = Math.floor(y0 / CHUNK); cy <= Math.floor(y1 / CHUNK); cy++) {
      for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) this.drawChunk(game, cx, cy, ox, oy, stains);
    }
    ctx.imageSmoothingEnabled = smoothBefore;
    // 2) Les voiles d'ombre et de lumière, regroupés par teinte : un seul remplissage par teinte (et non un par case).
    // Les opacités sont arrondies au 1/64 : invisible à l'œil, mais bien moins de teintes différentes.
    const veils = new Map<string, Path2D>();
    const veil = (style: string, x: number, y: number, w: number, h: number) => {
      let path = veils.get(style);
      if (!path) veils.set(style, (path = new Path2D()));
      path.rect(x, y, w, h);
    };
    const q = (a: number) => (Math.round(a * 64) / 64).toFixed(4);
    const flareAge = this.time - this.torchFlareAt;
    const gained = flareAge >= 0 && flareAge < Renderer.GAINED_MS ? game.torchBefore : null;
    const flareR = flareAge >= 0 && flareAge < Renderer.FLARE_MS ? 1 + (RULES.torchRadius + 2) * (1 - Math.pow(1 - flareAge / Renderer.FLARE_MS, 2)) : null;
    // Section 2 : la lumière des champignons est bleu-vert, pas orange.
    const champi = game.look() === "champi";
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!game.map.inBounds(x, y)) continue;
        const sx = ox + x * tile;
        const sy = oy + y * tile;
        if (!game.isExplored(x, y)) {
          // Passage deviné mais jamais vu : une trace très estompée.
          if (game.isSensed(x, y)) veil(COLORS.sensed, sx + tile * 0.12, sy + tile * 0.12, tile * 0.76, tile * 0.76);
          continue;
        }
        const t = game.map.get(x, y);
        const wall = t === Tile.Wall || t === Tile.Pillar;
        // Le vide (section 4) ne prend pas la lumière : il reste noir, seule la brume s'y devine.
        if (t === Tile.Chasm) {
          veil("rgba(4,4,10,0.55)", this.snap(sx), this.snap(sy), this.snap(sx + tile) - this.snap(sx), this.snap(sy + tile) - this.snap(sy));
          continue;
        }
        // Les voiles sont calés sur les pixels entiers : deux cases voisines ne laissent ni jour ni recouvrement.
        const rx = this.snap(sx);
        const ry = this.snap(sy);
        const rw = this.snap(sx + tile) - rx;
        const rh = this.snap(sy + tile) - ry;
        // Les murs restent lisibles même dans l'ombre : on les assombrit moins que le sol.
        const shade = wall ? 0.6 : 1;
        if (game.isVisible(x, y)) {
          // Torche qu'on allume (Thomas, 2026-11-16 : « voir le champ augmenter ») : un cercle de lumière qui
          // s'élargit depuis le héros ; au-delà, les cases restent dans le noir le temps de l'animation.
          if (flareR !== null) {
            const d = Math.hypot(x - hero.x, y - hero.y);
            if (d > flareR) {
              veil(`rgba(8,7,14,${q(Math.min(0.9, (d - flareR) * 0.6))})`, rx, ry, rw, rh);
              continue;
            }
          }
          // Cases gagnées par la torche (Thomas, 2026-11-16 : « met en exergue les cases gagnées ») : une lueur dorée
          // qui pulse puis s'efface.
          if (gained && !gained[game.map.index(x, y)] && !wall) {
            const fade = Math.min(1, (Renderer.GAINED_MS - flareAge) / 900);
            const pulse = 0.5 + 0.5 * Math.sin(flareAge / 140);
            veil(`rgba(255,215,110,${q((0.2 + 0.18 * pulse) * fade)})`, rx, ry, rw, rh);
          }
          // Luminosité : la lueur du héros, qui décroît avec la distance, ou l'éclairage d'une torche.
          // Un mur ne montre que la lumière qui tombe sur la face qu'on regarde : celle des cases dégagées
          // en vue qui le touchent. Le feu d'une salle qu'on ne voit pas ne colore pas l'autre côté du mur.
          const lit0 = wall ? this.wallLight(game, x, y) : game.light[game.map.index(x, y)];
          const lit = oss ? Renderer.moonStep(lit0) : lit0;
          // Ossuaire (Thomas, 2026-11-19 : « les jeux de lumière ne sont pas du tout lisibles ») : la lueur du héros y
          // est faible, pour que la lune tranche nettement sur la pénombre ; la lune est franchement bleutée.
          const glow = Math.max(0, 1 - Math.hypot(x - hero.x, y - hero.y) / (game.race.darkVision + 1.5)) * (oss ? 0.5 : 1);
          const brightness = Math.min(1, Math.max(lit * flicker, glow));
          const dark = (1 - brightness) * (oss ? 0.86 : 0.55) * shade;
          if (dark > 0.004) veil(`rgba(12,11,18,${q(dark)})`, rx, ry, rw, rh);
          if (lit > 0) veil(oss ? `rgba(150,190,255,${q(lit * 0.26)})` : champi ? `rgba(60,220,190,${q(lit * flicker * 0.1)})` : `rgba(255,150,60,${q(lit * flicker * 0.2)})`, rx, ry, rw, rh);
        } else {
          // Déjà visité mais hors de vue : un voile nettement plus sombre que la pénombre de ce qu'on voit,
          // pour distinguer d'un coup d'œil le souvenir du présent (les murs restent devinables).
          // L'escalier, une fois découvert, reste bien visible (Thomas, 2026-11-25).
          const t = game.map.get(x, y);
          veil(t === Tile.StairsDown || t === Tile.StairsUp ? "rgba(8,7,14,0.300)" : wall ? "rgba(8,7,14,0.720)" : "rgba(8,7,14,0.820)", rx, ry, rw, rh);
        }
      }
    }
    // L'ombre d'abord, la lueur orange par-dessus (comme avant, case par case).
    for (const [style, path] of [...veils].sort((a, b) => Number(!a[0].startsWith("rgba(12") && !a[0].startsWith("rgba(8")) - Number(!b[0].startsWith("rgba(12") && !b[0].startsWith("rgba(8")))) {
      ctx.fillStyle = style;
      ctx.fill(path);
    }
    // Ossuaire : la COLONNE DE LUNE qui tombe du plafond sur chaque puits, et la poussière qui y flotte.
    if (oss) this.drawMoonBeams(game, ox, oy);
    // La torche qu'on allume : un anneau de lumière chaude qui s'élargit jusqu'au bout de son rayon.
    if (flareR !== null) {
      const fade = 1 - flareAge / Renderer.FLARE_MS;
      const hx = ox + (hero.x + 0.5) * tile;
      const hy = oy + (hero.y + 0.5) * tile;
      const r = flareR * tile;
      const ring = ctx.createRadialGradient(hx, hy, Math.max(0, r - tile * 1.2), hx, hy, r);
      ring.addColorStop(0, "rgba(255,170,60,0)");
      ring.addColorStop(0.75, `rgba(255,180,70,${(0.35 * fade).toFixed(3)})`);
      ring.addColorStop(1, "rgba(255,170,60,0)");
      ctx.fillStyle = ring;
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawIce(game, ox, oy);
    this.drawAreas(game, ox, oy);
    this.drawFurniture(game, ox, oy, flicker, "early");
    this.drawSigns(game, ox, oy);

    // Torches murales : une flamme qui vacille.
    for (const torch of game.torches) {
      if (!game.isExplored(torch.x, torch.y)) continue;
      if (torch.hearth) {
        // Tant qu'on n'a pas vu la salle qu'elle chauffe, on ne voit que le dos du mur : ni foyer ni flammes.
        if (!game.isExplored(torch.x + torch.faceX, torch.y + torch.faceY)) continue;
        this.drawHearth(game, torch, ox + torch.x * tile, oy + torch.y * tile, flicker);
        continue;
      }
      const fx = torch.faceX;
      const fy = torch.faceY;
      // Une torche est accrochée du côté de sa salle : depuis l'autre côté du mur, on ne voit ni tige ni flamme.
      if (!game.isExplored(torch.x + fx, torch.y + fy)) continue;
      const burning = torch.lit !== false && game.isVisible(torch.x + fx, torch.y + fy);
      // La tige part de la limite du mur (côté salle) et la flamme brûle vers l'intérieur du mur.
      const baseX = ox + (torch.x + 0.5 + fx * 0.47) * tile;
      const baseY = oy + (torch.y + 0.5 + fy * 0.47) * tile;
      const cx = ox + (torch.x + 0.5 + fx * 0.22) * tile;
      const cy = oy + (torch.y + 0.5 + fy * 0.22) * tile;
      ctx.strokeStyle = "#6b4a2a";
      ctx.lineWidth = Math.max(2, tile * 0.09);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(ox + (torch.x + 0.5 + fx * 0.32) * tile, oy + (torch.y + 0.5 + fy * 0.32) * tile);
      ctx.stroke();
      ctx.lineCap = "butt";
      // La flamme ne se voit danser que si l'on a la salle sous les yeux ; dans le brouillard, on en garde la tache ronde,
      // éteinte et immobile (Thomas : « la torche devient un trait, elle devrait rester ronde »).
      if (!burning) {
        ctx.fillStyle = "rgba(150,80,30,0.55)";
        ctx.beginPath();
        ctx.arc(cx, cy, tile * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(200,140,60,0.45)";
        ctx.beginPath();
        ctx.arc(cx, cy + tile * 0.02, tile * 0.07, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.fillStyle = "#ff8a2a";
      ctx.beginPath();
      ctx.arc(cx, cy, tile * 0.16 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffe08a";
      ctx.beginPath();
      ctx.arc(cx, cy + tile * 0.02, tile * 0.08 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }

    // Porte verrouillée en attente de décision : un cadre doré.
    if (game.pendingDoor) {
      ctx.strokeStyle = COLORS.lock;
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + game.pendingDoor.x * tile + 1, oy + game.pendingDoor.y * tile + 1, tile - 2, tile - 2);
    }

    // Chemin prévu : des points, et un rond sur la destination.
    ctx.fillStyle = COLORS.path;
    game.path.forEach((p, i) => {
      const last = i === game.path.length - 1;
      ctx.beginPath();
      ctx.arc(ox + (p.x + 0.5) * tile, oy + (p.y + 0.5) * tile, tile * (last ? 0.22 : 0.08), 0, Math.PI * 2);
      ctx.fill();
    });

    // Flèches brisées : deux morceaux qui s'effacent doucement au fil des tours.
    for (const d of game.debris) {
      if (!game.isExplored(d.x, d.y)) continue;
      const left = d.until - game.turn + (1 - progress);
      ctx.globalAlpha = Math.max(0, Math.min(1, left / RULES.brokenArrowFadeTurns));
      const cx = ox + (d.x + 0.5) * tile;
      const cy = oy + (d.y + 0.5) * tile;
      if (d.javelin) {
        this.drawJavelin(cx + Math.cos(d.angle) * tile * 0.2, cy + Math.sin(d.angle) * tile * 0.2, d.angle + 0.45, tile * 0.95, "front");
        this.drawJavelin(cx - Math.cos(d.angle) * tile * 0.2, cy - Math.sin(d.angle) * tile * 0.2, d.angle - 0.3, tile * 0.95, "back");
        continue;
      }
      if (d.intact) {
        // Entière, plantée dans le sens du tir.
        this.drawArrow(cx, cy, d.angle, tile * 0.85, "whole");
        continue;
      }
      this.drawArrow(cx + Math.cos(d.angle) * tile * 0.16, cy + Math.sin(d.angle) * tile * 0.16, d.angle + 0.5, tile * 0.7, "front");
      this.drawArrow(cx - Math.cos(d.angle) * tile * 0.16, cy - Math.sin(d.angle) * tile * 0.16, d.angle - 0.35, tile * 0.7, "back");
    }
    ctx.globalAlpha = 1;

    // Objets au sol : flèches à ramasser, clef.
    // Pièges : sur les cases déjà vues, estompés hors de vue ; les pièges cachés ne se dessinent pas.
    for (const p of game.traps()) {
      if (p.hidden || !game.isExplored(p.x, p.y)) continue;
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      // Hors de vue, à peine (Thomas, 2026-12-02 : « les toiles de mycélium se voient trop dans le brouillard »).
      const seenNow = game.isVisible(p.x, p.y);
      ctx.globalAlpha = seenNow ? 1 : 0.22;
      // Calé sur les mêmes pixels entiers que la case (sinon le piège « gigote » d'un pixel en glissant, comme les cases avant).
      // Pièges v3 (planche art/pieges_v3.png) : la dalle trahit le piège ; il se montre « déclenché » un instant quand il
      // part (la fosse reste effondrée) ; le gaz bouillonne sous sa grille (3 images).
      const kind = p.kind ?? "spikes";
      const flash = (this.trapFlash.get(`${p.x},${p.y}`) ?? -Infinity) > performance.now() - 700;
      const name =
        kind === "gas"
          ? flash
            ? "gasSprung"
            : `gas${Math.floor(this.time / 260 + p.x) % 3}`
          : kind === "pit" || kind === "tombSlab"
            ? p.sprung
              ? `${kind}Sprung`
              : kind
            : flash
              ? `${kind}Sprung`
              : kind;
      const art = PIEGES[name] ?? PIEGES_CHAMPI[name] ?? PIEGES_OSS[name];
      const u = tile / 16;
      // Un piège connu se repère (Thomas, 2026-11-18 : « quand on fouille une salle avec un piège, il doit apparaître en
      // orange ou rouge ») : une lueur rouge orangé qui palpite sous la dalle, cadre rouge.
      // Plus en permanence (Thomas, 2026-11-21 : « les pièges semblent entourés de rouge en permanence ») : seulement
      // quand le héros en est à 3 cases ou moins, pour prévenir du danger.
      // Seulement un piège TROUVÉ (il était caché) : les dalles visibles d'emblée se repèrent à l'œil (Thomas, 2026-11-21 :
      // « j'ai des pièges entourés que je n'ai pas découverts »).
      const nearHero = !!p.found && Math.max(Math.abs(p.x - game.hero.x), Math.abs(p.y - game.hero.y)) <= 3;
      if (nearHero && !((kind === "pit" || kind === "tombSlab") && p.sprung) && kind !== "pendulum") {
        const pulse = 0.5 + 0.5 * Math.sin(this.time / 300 + p.x + p.y);
        const tx = this.snap(ox + p.x * tile);
        const ty = this.snap(oy + p.y * tile);
        const ts = this.snap(ox + (p.x + 1) * tile) - tx;
        ctx.fillStyle = `rgba(235,80,30,${(0.18 + 0.14 * pulse).toFixed(3)})`;
        ctx.fillRect(tx, ty, ts, ts);
        ctx.strokeStyle = `rgba(255,96,40,${(0.55 + 0.35 * pulse).toFixed(2)})`;
        ctx.lineWidth = Math.max(1.5, tile * 0.06);
        ctx.strokeRect(tx + ctx.lineWidth / 2, ty + ctx.lineWidth / 2, ts - ctx.lineWidth, ts - ctx.lineWidth);
      }
      const w = art.rows[0].length;
      const h = art.rows.length;
      const rx = this.snap(ox + p.x * tile - u);
      const ry = this.snap(oy + (p.y + 1) * tile + u - h * u);
      ctx.drawImage(this.sprite(art.rows, art.palette), rx, ry, this.snap(rx + w * u) - rx, this.snap(ry + h * u) - ry);
      // Pièges de la section 2 (Thomas, 2026-11-18 : « plus visibles, pulsants, globuleux » ; choix « A + un peu de B ») :
      // un BULBE de mycélium violacé qui gonfle et dégonfle au milieu de la dalle, et quelques SPORES lumineuses au-dessus.
      if ((kind === "snare" || kind === "hooks" || kind === "spores") && !flash && seenNow) this.drawTrapBulb(p.x, p.y, ox, oy, kind);
      // Lame pendule (section 3) : une lame en croissant qui se balance au-dessus de la rainure ; elle passe un tour sur
      // deux : en bas (rouge, elle frappe) ou remontée (pâle, on passe).
      if (kind === "pendulum") this.drawPendulum(p.x, p.y, ox, oy, game.bladeDown(), game.map.isWalkable(p.x - 1, p.y) && game.map.isWalkable(p.x + 1, p.y));
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = smooth;
    }
    // Bombes arcaniques posées : la sphère, un halo violet qui palpite, le compte à rebours.
    for (const b of game.bombs()) {
      if (!game.isExplored(b.x, b.y) || this.hops.some((h) => h.x === b.x && h.y === b.y && h.item === "bombe_arcanique")) continue;
      const gx = ox + b.x * tile;
      const gy = oy + b.y * tile;
      const pulse = 0.35 + 0.25 * Math.sin(this.time / (b.turns <= 1 ? 70 : 160));
      ctx.fillStyle = `rgba(170,110,255,${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(gx + tile / 2, gy + tile * 0.6, tile * 0.42, tile * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      this.drawGroundIcon(itemIconRows("bombe_arcanique"), gx, gy);
      ctx.save();
      ctx.font = `${Math.round(tile * 0.42)}px "VT323", "Courier New", monospace`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#f0e0ff";
      ctx.fillText(String(b.turns), gx + tile * 0.8, gy + tile * 0.25);
      ctx.restore();
    }
    for (const g of game.ground) {
      if (!game.isExplored(g.x, g.y)) continue;
      // Les pommes d'un panier sont dessinées dans le panier.
      if (g.item === "pomme" && game.furnitureAt(g.x, g.y)?.kind === "basket") continue;
      if (g.item === "cuisse_poulet" && game.furnitureAt(g.x, g.y)?.kind === "plate") continue;
      // Un objet encore en train de rebondir n'est pas déjà posé.
      if (this.hops.some((h) => h.x === g.x && h.y === g.y && h.item === g.item)) continue;
      const gx = ox + g.x * tile;
      const gy = oy + g.y * tile;
      if (g.item === "clef") {
        ctx.fillStyle = COLORS.lock;
        ctx.beginPath();
        ctx.arc(gx + tile * 0.36, gy + tile * 0.4, tile * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(gx + tile * 0.45, gy + tile * 0.37, tile * 0.3, tile * 0.07);
        ctx.fillRect(gx + tile * 0.66, gy + tile * 0.4, tile * 0.07, tile * 0.13);
        ctx.fillStyle = COLORS.floor;
        ctx.beginPath();
        ctx.arc(gx + tile * 0.36, gy + tile * 0.4, tile * 0.05, 0, Math.PI * 2);
        ctx.fill();
      } else if (g.item === "or") {
        // Or : un tas, petit, moyen ou gros selon la somme comparée à ce qu'on trouve à cet étage.
        const size = g.count >= goldRange(game.depth, "large")[0] ? "large" : g.count >= goldRange(game.depth, "medium")[0] ? "medium" : "small";
        this.drawGroundIcon(GOLD_PILES[size], gx, gy);
      } else if (g.item !== "fleche" && g.item !== "fleche_poison" && g.item !== "fleche_ricochet" && g.item !== "fleche_recul" && g.item !== "fleche_obsidienne" && g.item !== "fleche_feu") {
        this.drawGroundIcon(itemIconRows(g.item), gx, gy);
      } else {
        // Flèche au sol, tournée dans le sens où elle est tombée ou s'est plantée.
        this.drawArrow(gx + tile / 2, gy + tile / 2, g.angle ?? -Math.PI / 4, tile * 0.8, "whole", g.item === "fleche_poison" ? "poison" : g.item === "fleche_ricochet" ? "ricochet" : g.item === "fleche_recul" ? "recul" : g.item === "fleche_obsidienne" ? "obsidienne" : g.item === "fleche_feu" ? "feu" : "plain");
      }
    }

    // Corps des monstres vaincus : étendus, puis effacés.
    this.drawCrumbles(ox, oy, this.lastDt);
    for (const c of this.corpses) {
      if (!game.isVisible(c.actor.x, c.actor.y)) continue;
      ctx.globalAlpha = Math.min(1, 2 * (1 - c.age / CORPSE_MS));
      const fall = 1 - Math.pow(1 - Math.min(1, c.age / 220), 3);
      ctx.save();
      ctx.translate(c.dx * fall * tile * 0.28, c.dy * fall * tile * 0.28);
      this.drawCorpse(c, ox, oy);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    // Monstres en vue : leur sprite (le Schrat), ou un losange de la couleur de leur fiche s'ils n'en ont pas encore.
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Le Carillon vaincu : la cloche tombée reste au sol, à sa place.
    const bl = game.bossLayout();
    if (bl?.kind === "carillon" && !game.bossActor() && game.isExplored(bl.spawn.x + 1, bl.spawn.y + 1)) {
      this.drawCarillonSprite(CARILLON.dead, ox + (bl.spawn.x + 1.5) * tile, oy + bl.spawn.y * tile);
    }
    // Un monstre qui glisse (potion glissante) reste dessiné pendant toute sa glissade, même s'il sort de la vue.
    const seen = [...game.visibleMonsters(), ...ghosts];
    for (const s of this.slides) if (game.monsters.includes(s.actor) && !seen.includes(s.actor)) seen.push(s.actor);
    this.drawTorchShadows(game, seen, shown, ox, oy, flicker);
    for (const m of seen) {
      // Éclair blanc du coup encaissé (Thomas, 2026-12-14) : toute la silhouette passe au blanc deux ou trois images.
      this.whiteOut = this.flashing(m.id) && !m.petrified && !m.frozen;
      try {
        const p = shown(m);
        // Un objet lancé vole encore vers lui : ni gel, ni pierre, ni feu, ni bulles d'état avant l'impact (Thomas, 2026-11-27).
        const held = this.isHeld(m.x, m.y);
        const stone = !!m.petrified && !held;
        const cx = ox + (p.x + 0.5) * tile;
        const cy = oy + (p.y + 0.5) * tile;
        const r = tile * 0.36;
        // Le battant du Carillon est dessiné avec lui.
        if (game.isInert(m)) continue;
        // Boss de la section 3 : les morceaux du Colosse sont dessinés avec lui (le crâne qui se charge allume sa ligne).
        if (m.defId === "brasColosse" || m.defId === "craneColosse") {
          if (m.beam) {
            const a = 0.22 + 0.16 * Math.sin(this.time / 90);
            for (const c of m.beam) {
              ctx.fillStyle = `rgba(191,224,255,${a.toFixed(2)})`;
              ctx.fillRect(ox + c.x * tile, oy + c.y * tile, tile, tile);
              ctx.strokeStyle = `rgba(255,255,255,${(a + 0.3).toFixed(2)})`;
              ctx.lineWidth = Math.max(1, tile * 0.05);
              ctx.strokeRect(ox + (c.x + 0.08) * tile, oy + (c.y + 0.08) * tile, tile * 0.84, tile * 0.84);
            }
          }
          if ((this.monsterHurtAge.get(m.id) ?? Infinity) < HURT_MS) {
            ctx.fillStyle = "rgba(255,255,255,0.3)";
            ctx.fillRect(ox + p.x * tile, oy + p.y * tile, tile, tile);
          }
          continue;
        }
        if (m.defId === "colosse") {
          const parts = game.colossusParts(m);
          const head = game.monsters.find((o) => o.defId === "craneColosse");
          const name = parts.armL && parts.armR && parts.head && head?.beam ? "co_charge" : `co_${+parts.armL}${+parts.armR}${+parts.head}`;
          const art = PRETRESSE[name];
          this.drawBig(art.rows, art.palette, ox + (p.x + 1.5) * tile, oy + (p.y + 2) * tile, false);
          if ((this.monsterHurtAge.get(m.id) ?? Infinity) < HURT_MS) {
            ctx.fillStyle = "rgba(255,255,255,0.18)";
            ctx.fillRect(ox + p.x * tile, oy + p.y * tile, tile * 3, tile * 3);
          }
          if (!held) this.drawStatusBubbles(m, ox + (p.x + 1.5) * tile, oy + (p.y - 0.6) * tile, false);
          continue;
        }
        if (m.defId === "pretresse") {
          const beat = (ms: number, n: number) => Math.floor(Math.abs(this.time) / ms) % n;
          const name = m.hp <= 0 ? "pr_dead" : m.stunned ? "pr_dazed" : m.chanting ? `pr_chant${beat(260, 2)}` : game.bossWellTarget() ? "pr_call" : m.aloft ? `pr_chant${beat(400, 2)}` : `pr_idle${beat(600, 2)}`;
          const art = PRETRESSE[name];
          const lift = m.aloft ? tile * (0.6 + 0.08 * Math.sin(this.time / 300)) : 0;
          if (m.aloft) {
            const g = ctx.createRadialGradient(cx, cy, tile * 0.2, cx, cy, tile * 1.4);
            g.addColorStop(0, "rgba(220,236,255,0.55)");
            g.addColorStop(1, "rgba(220,236,255,0)");
            ctx.fillStyle = g;
            ctx.fillRect(cx - tile * 1.5, cy - tile * 2, tile * 3, tile * 3.5);
          }
          if (game.heroEdgeShown(m)) {
            ctx.strokeStyle = `rgba(255,215,94,${(0.55 + 0.4 * Math.sin(this.time / 160)).toFixed(2)})`;
            ctx.lineWidth = Math.max(2, tile * 0.07);
            ctx.beginPath();
            ctx.ellipse(cx, cy + tile * 0.36, tile * 0.45, tile * 0.16, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (stone) this.ctx.filter = m.frozen ? "grayscale(1) sepia(1) hue-rotate(170deg) saturate(2.5) brightness(1.2)" : "grayscale(1) brightness(1.1)";
          // Plus petite (Thomas, 2026-11-21 : « elle se superpose au mob, le sprite semble trop grand ») : ×0,7, environ une
          // case de large et une case et demie de haut.
          this.drawBig(art.rows, art.palette, cx, oy + p.y * tile - lift, game.hero.x < m.x, 0.7);
          this.ctx.filter = "none";
          if ((this.monsterHurtAge.get(m.id) ?? Infinity) < HURT_MS) {
            ctx.fillStyle = "rgba(255,255,255,0.2)";
            ctx.fillRect(cx - tile * 0.55, oy + (p.y - 0.5) * tile - lift, tile * 1.1, tile * 1.5);
          }
          if (!held) this.drawStatusBubbles(m, cx, oy + (p.y - 0.8) * tile - lift, !!m.burning);
          continue;
        }
        // Un boss gelé ou pétrifié se voit (Thomas, 2026-11-21) : bleu glacé ou gris, comme les autres monstres.
        if (m.boss && stone) this.ctx.filter = m.frozen ? "grayscale(1) sepia(1) hue-rotate(170deg) saturate(2.5) brightness(1.2)" : "grayscale(1) brightness(1.1)";
        if (m.boss && m.defId === "carillon") {
          this.drawCarillon(m, ox + (p.x + 1.5) * tile, oy + p.y * tile, game.heroEdgeShown(m));
          this.ctx.filter = "none";
          const burning = !!m.burning || cellsOf(m).some((c) => game.isBurning(c.x, c.y));
          if (!held) this.drawStatusBubbles(m, ox + (p.x + 1.5) * tile, oy + (p.y + 0.2) * tile, burning);
          continue;
        }
        if (m.boss) {
          // La Tisseuse : 2 × 2 cases ; son dessin est centré sur son carré.
          this.drawQueen(m, ox + (p.x + 1) * tile, oy + (p.y + 1) * tile, progress, game.heroEdgeShown(m));
          this.ctx.filter = "none";
          const burning = !!m.burning || cellsOf(m).some((c) => game.isBurning(c.x, c.y));
          if (m.burning && !burning && !held) this.drawFlames(ox + p.x * tile + tile / 2, oy + p.y * tile + tile / 2, m.id, 1.2);
          if (!held) this.drawStatusBubbles(m, ox + (p.x + 1) * tile, oy + (p.y + 0.6) * tile, burning);
          continue;
        }
        // Section 4 : la Vespère bat des ailes et flotte (une ombre légère au sol, sauf au-dessus du vide).
        if (m.defId === "vespere") {
          const art = NUIT[`vespere${Math.floor(Math.abs(this.time) / 140) % 2}`];
          const bob = Math.sin(this.time / 220 + m.id) * tile * 0.06;
          if (game.map.get(m.x, m.y) !== Tile.Chasm) {
            ctx.fillStyle = "rgba(0,0,0,0.25)";
            ctx.beginPath();
            ctx.ellipse(cx, cy + tile * 0.38, tile * 0.3, tile * 0.08, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          if (stone) this.ctx.filter = m.frozen ? "grayscale(1) sepia(1) hue-rotate(170deg) saturate(2.5) brightness(1.2)" : "grayscale(1) brightness(1.1)";
          this.drawMonsterSprite(art.rows, cx, cy - tile * 0.15 + bob, game.hero.x < m.x, true, art.palette);
          this.ctx.filter = "none";
          if ((this.monsterHurtAge.get(m.id) ?? Infinity) < HURT_MS) {
            ctx.fillStyle = "rgba(255,255,255,0.2)";
            ctx.fillRect(cx - tile * 0.5, cy - tile * 0.6, tile, tile * 0.9);
          }
          if (!held) this.drawStatusBubbles(m, cx, cy - tile * 0.2, !!m.burning);
        } else if (m.defId === "schrat" || m.defId === "araignee" || m.defId === "frondeur" || m.defId === "reflet" || MOBS_SET[m.defId]) {
          const advantage = game.heroEdgeShown(m);
          if (advantage) {
            // Liseré doré qui palpite au sol : le héros aurait l'avantage en l'attaquant maintenant.
            ctx.strokeStyle = `rgba(255,215,94,${(0.55 + 0.4 * Math.sin(this.time / 160)).toFixed(2)})`;
            ctx.lineWidth = Math.max(2, tile * 0.07);
            ctx.beginPath();
            ctx.ellipse(cx, cy + tile * 0.36, tile * 0.38, tile * 0.14, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          // Pétrifié : gris, et figé (l'horloge de son animation s'arrête).
          const now = this.time;
          if (stone) {
            // Gelé (potion de gel) : bleu glacé ; pétrifié : gris.
            this.ctx.filter = m.frozen ? "grayscale(1) sepia(1) hue-rotate(170deg) saturate(2.5) brightness(1.2)" : "grayscale(1) brightness(1.1)";
            if (!this.stoneAt.has(m.id)) this.stoneAt.set(m.id, now);
            this.time = this.stoneAt.get(m.id)!;
          } else this.stoneAt.delete(m.id);
          this.drawMonster(m, cx, cy, progress);
          this.time = now;
          this.ctx.filter = "none";
          const burning = !!m.burning || game.isBurning(m.x, m.y);
          if (m.burning && !game.isBurning(m.x, m.y) && !held) this.drawFlames(cx - tile / 2, cy - tile / 2, m.id, 0.9, 3);
          if (!held) this.drawStatusBubbles(m, cx, cy, burning);
        } else {
        ctx.fillStyle = MONSTERS[m.defId as keyof typeof MONSTERS]?.color ?? "#c04040";
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.fill();
        // Liseré doré qui palpite : le héros aurait l'avantage en l'attaquant maintenant.
        if (game.heroEdgeShown(m)) {
          ctx.strokeStyle = `rgba(255,215,94,${(0.55 + 0.4 * Math.sin(this.time / 160)).toFixed(2)})`;
          ctx.lineWidth = Math.max(2, tile * 0.07);
          ctx.stroke();
        }
        }
        if (!m.alerted) {
          // « z » : il dort. « ? » : il se promène sans avoir remarqué le héros.
          ctx.fillStyle = "#ffffff";
          ctx.font = `${Math.round(tile * 0.55)}px "VT323", "Courier New", monospace`;
          ctx.fillText(m.asleep ? "z" : m.dance !== undefined ? "♪" : "?", cx + tile * 0.3, cy - tile * 0.3);
        }
        if (m.hp < m.maxHp && !held) {
          ctx.fillStyle = COLORS.hpBack;
          ctx.fillRect(cx - tile * 0.35, cy - tile * 0.48, tile * 0.7, tile * 0.08);
          ctx.fillStyle = COLORS.hpFill;
          ctx.fillRect(cx - tile * 0.35, cy - tile * 0.48, tile * 0.7 * Math.max(0, m.hp / m.maxHp), tile * 0.08);
        }
      } finally {
        this.whiteOut = false;
      }
    }

    // Mode arc : un viseur encadre chaque monstre à portée de tir.
    if (aimRange !== null) {
      for (const m of game.visibleMonsters()) {
        if (Math.max(Math.abs(m.x - game.hero.x), Math.abs(m.y - game.hero.y)) > aimRange) continue;
        const p = shown(m);
        // La cible visée d'office (celle que le second appui sur la flèche touchera) : viseur épais, rouge, qui palpite.
        const locked = m === aimTarget;
        ctx.strokeStyle = locked ? "#ff5a4a" : "#ffd75e";
        ctx.lineWidth = Math.max(2, tile * (locked ? 0.12 + 0.03 * Math.sin(this.time / 120) : 0.06));
        const x0 = ox + p.x * tile + 1;
        const y0 = oy + p.y * tile + 1;
        const s = tile - 2;
        const c = tile * 0.28;
        ctx.beginPath();
        for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x0 + s, y0, -1, 1], [x0, y0 + s, 1, -1], [x0 + s, y0 + s, -1, -1]]) {
          ctx.moveTo(cx + dx * c, cy);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx, cy + dy * c);
        }
        ctx.stroke();
      }
    }

    // Se dégager : les cases d'arrivée possibles, encadrées d'un doré qui palpite.
    if (this.jumpCells.length > 0) {
      ctx.fillStyle = `rgba(255,215,94,${(0.16 + 0.1 * Math.sin(this.time / 140)).toFixed(2)})`;
      ctx.strokeStyle = "#ffd75e";
      ctx.lineWidth = Math.max(2, tile * 0.07);
      for (const c of this.jumpCells) {
        const x0 = Math.round(ox + c.x * tile);
        const y0 = Math.round(oy + c.y * tile);
        ctx.fillRect(x0 + 2, y0 + 2, Math.round(tile) - 4, Math.round(tile) - 4);
        ctx.strokeRect(x0 + 3, y0 + 3, Math.round(tile) - 6, Math.round(tile) - 6);
      }
    }

    // Donneurs de quête (Thomas, 2026-11-18 : « ils doivent briller ») : un halo doré qui palpite à leurs pieds.
    for (const b of game.questBeacons()) {
      if (!game.isVisible(b.x, b.y)) continue;
      const pulse = 0.5 + 0.5 * Math.sin(this.time / (b.ret ? 220 : 420));
      const cx = ox + (b.x + 0.5) * tile;
      const cy = oy + (b.y + 0.82) * tile;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, tile * 0.75);
      g.addColorStop(0, `rgba(255,220,110,${(0.45 + 0.3 * pulse).toFixed(2)})`);
      g.addColorStop(1, "rgba(255,220,110,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, tile * 0.75, tile * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    this.drawMerchant(game, ox, oy, progress);
    this.drawGluck(game, ox, oy);
    this.drawSoeur(game, ox, oy);
    this.drawKrik(game, ox, oy);
    this.drawGrum(game, ox, oy);
    this.drawMorillon(game, ox, oy);
    this.drawSimpleNpc(game, "vernis", ox, oy);
    this.drawSimpleNpc(game, "maestro", ox, oy);
    this.drawSimpleNpc(game, "plumeau", ox, oy);
    this.drawSimpleNpc(game, "clavicule", ox, oy);
    this.drawSimpleNpc(game, "osselet", ox, oy);
    this.drawSimpleNpc(game, "fossoyeur", ox, oy);
    this.drawSimpleNpc(game, "bandelette", ox, oy);
    this.drawSimpleNpc(game, "boletus", ox, oy);
    this.drawFifrelin(game, ox, oy);
    this.drawCourier(game, ox, oy, progress);
    this.drawGoldHen(game, ox, oy, progress);
    this.drawChicken(game, ox, oy, dt);
    this.drawHens(game, ox, oy, progress);
    this.drawChickenRing(game, ox, oy);
    this.drawStatueGlints(game, ox, oy);
    // Héros : son sprite animé.
    // Statue (potion de pierre) : le héros est dessiné en pierre grise.
    // Immobile (Thomas) : l'horloge de l'animation est figée à l'instant où il est devenu statue.
    const now = this.time;
    if (game.stoneTurns > 0) {
      this.ctx.filter = "grayscale(1) brightness(1.15) contrast(0.9)";
      this.heroStoneAt ??= now;
      this.time = this.heroStoneAt;
    } else this.heroStoneAt = undefined;
    {
      const r = this.recoil(game.hero.id);
      this.whiteOut = this.flashing(game.hero.id);
      this.drawHero(game, { x: hero.x + r.x, y: hero.y + r.y }, ox, oy, progress);
      this.whiteOut = false;
    }
    this.time = now;
    this.ctx.filter = "none";
    // Le héros qui brûle encore après être sorti des flammes.
    if (game.hero.burning && !game.isBurning(game.hero.x, game.hero.y)) this.drawFlames(ox + hero.x * tile, oy + hero.y * tile, 0, 0.9, 3);
    // Meubles qui cachent un personnage placé derrière eux (sur une rangée au-dessus) : dessinés après lui (Thomas).
    this.drawFurniture(game, ox, oy, flicker, "late");
    // Cases en feu (potion de feu, meubles) : trois images de flammes qui alternent (planche art/objets_v3.png),
    // dessinées DEVANT les personnages (Thomas : le feu ne passe pas derrière), puis la fumée qui monte.
    for (const f of game.fires) {
      if (!game.isVisible(f.x, f.y) || this.isHeld(f.x, f.y)) continue;
      // Haut les deux premiers tours d'un feu de 5, normal ensuite, braises au dernier tour.
      const stage = f.turns <= 1 ? 2 : f.turns >= 4 ? 0 : 1;
      this.drawFlames(ox + f.x * tile, oy + f.y * tile, f.x + f.y, 0.95, stage);
    }
    this.drawSmoke(game, ox, oy, dt);
    this.drawPuffs(ox, oy, dt);
    this.drawLevelGlow(ox + (hero.x + 0.5) * tile, oy + (hero.y + 0.5) * tile, dt);
    // Gaz empoisonné et brouillard noir, en PIXELS comme le reste du jeu (Thomas, 2026-11-12, soir : « l'effet est assez
    // cheap ») : des bouffées rondes qui se touchent d'une case à l'autre, en trois tons (ombre, corps, reflet),
    // qui roulent lentement ; des bulles montent du gaz ; la nappe rétrécit en se dissipant.
    this.drawClouds(game, game.gas, ox, oy, GAS_TONES, 5);
    this.drawClouds(game, game.fog, ox, oy, FOG_TONES, 7);
    this.drawClouds(game, game.discordMist, ox, oy, DISCORD_TONES, 5);
    this.drawClouds(game, game.frost, ox, oy, FROST_TONES, 4);
    this.drawClouds(game, game.incense, ox, oy, INCENSE_TONES, 5);
    // La Grande Prêtresse appelle la lune : un cercle pointillé qui palpite là où le puits va glisser.
    const wellTo = game.bossWellTarget();
    if (wellTo) {
      const r = (game.bossWellRadius() + 0.5) * tile;
      const wx = ox + (wellTo.x + 0.5) * tile;
      const wy = oy + (wellTo.y + 0.5) * tile;
      ctx.save();
      ctx.setLineDash([tile * 0.25, tile * 0.18]);
      ctx.lineDashOffset = -this.time / 40;
      ctx.strokeStyle = `rgba(220,236,255,${(0.6 + 0.3 * Math.sin(this.time / 140)).toFixed(2)})`;
      ctx.lineWidth = Math.max(2, tile * 0.08);
      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Œil de chauve-souris (bibelot) : l'ombre des monstres qu'on ne voit pas.
    const shadows = game.batShadows();
    if (shadows.length > 0) {
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      const img = this.sprite(SHADOW_ROWS, SHADOW_PALETTE);
      for (const p of shadows) {
        ctx.globalAlpha = 0.55 + 0.2 * Math.sin(this.time / 300 + p.x);
        ctx.drawImage(img, Math.round(ox + p.x * tile), Math.round(oy + p.y * tile + Math.sin(this.time / 420 + p.y) * tile * 0.04), Math.round(tile), Math.round(tile));
      }
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = smooth;
    }
    // Repos en cours : petite jauge au-dessus du héros.
    // Fouille en cours : la loupe oscille au-dessus de la tête du héros, comme s'il examinait le sol.
    const searching = game.searchProgress();
    if (searching > 0) {
      const s = Math.round(tile * 0.55);
      const wobble = Math.sin(this.time / 160) * tile * 0.18;
      const lx = Math.round(ox + (hero.x + 0.5) * tile - s / 2 + wobble);
      const ly = Math.round(oy + hero.y * tile - tile * 0.5 - s);
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.sprite(uiIconRows("search"), ICON_PALETTE), lx, ly, s, s);
      ctx.imageSmoothingEnabled = smooth;
    } else if (!game.over && game.disarmTargets().length > 0) {
      // À côté d'un piège connu (Thomas, 2026-11-17 : « mets une loupe au-dessus de ma tête ») : une petite loupe
      // qui flotte doucement : on peut le désamorcer (touche « Désarmer » de la barre d'actions).
      const s = Math.round(tile * 0.45);
      const bob = Math.sin(this.time / 300) * tile * 0.05;
      const lx = Math.round(ox + (hero.x + 0.5) * tile - s / 2);
      const ly = Math.round(oy + hero.y * tile - tile * 0.45 - s + bob);
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(this.sprite(uiIconRows("search"), ICON_PALETTE), lx, ly, s, s);
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = smooth;
    }
    this.drawNpcMarks(game, ox, oy);
    this.drawBlessings(ox, oy, this.lastDt);
    // Le PNJ de la quête en cours reste visible, sans balise ni rayon (Thomas, 2026-11-24) : voir `Game.npcShown`.
    // Les zones de la quête en cours brillent (Thomas, 2026-11-17) : un cadre doré qui palpite, un voile très léger.
    const glow = game.questGlow();
    if (glow.length > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time / 380);
      ctx.save();
      for (const b of glow) {
        const x = Math.round(ox + b.x * tile);
        const y = Math.round(oy + b.y * tile);
        const w = Math.round(b.w * tile);
        const h = Math.round(b.h * tile);
        ctx.fillStyle = `rgba(255,215,110,${(0.05 + 0.05 * pulse).toFixed(3)})`;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = `rgba(255,215,110,${(0.45 + 0.4 * pulse).toFixed(2)})`;
        ctx.lineWidth = Math.max(2, tile * 0.08);
        ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
      }
      ctx.restore();
    }
    // L'encre qui tombe : 220 ms de chute, puis 380 ms d'éclaboussure.
    if (this.holies.length > 0) {
      for (const h of this.holies) h.age += dt;
      this.holies = this.holies.filter((h) => h.age < 700);
      for (const h of this.holies) {
        const f = h.age / 700;
        const a = (1 - f) * 0.7;
        for (const c of h.cells) {
          const d = Math.hypot(c.x - h.x, c.y - h.y);
          if (d > f * 4 + 0.5) continue;
          ctx.fillStyle = `rgba(255,226,122,${(a * (1 - d / 4)).toFixed(3)})`;
          ctx.fillRect(ox + c.x * tile, oy + c.y * tile, tile, tile);
        }
        const cx = ox + (h.x + 0.5) * tile;
        const cy = oy + (h.y + 0.5) * tile;
        ctx.strokeStyle = `rgba(255,248,200,${(1 - f).toFixed(2)})`;
        ctx.lineWidth = tile * 0.12;
        ctx.beginPath();
        ctx.arc(cx, cy, tile * (0.4 + f * 2.4), 0, Math.PI * 2);
        ctx.stroke();
        // la croix de lumière
        ctx.fillStyle = `rgba(255,255,240,${(1 - f).toFixed(2)})`;
        const s = tile * (0.6 + f * 0.8);
        ctx.fillRect(cx - s * 0.12, cy - s * 0.6, s * 0.24, s * 1.2);
        ctx.fillRect(cx - s * 0.42, cy - s * 0.3, s * 0.84, s * 0.22);
      }
    }
    if (this.beams.length > 0) {
      for (const b of this.beams) b.age += dt;
      this.beams = this.beams.filter((b) => b.age < 450);
      for (const b of this.beams) {
        const f = 1 - b.age / 450;
        const x0 = ox + (b.x0 + 0.5) * tile;
        const y0 = oy + (b.y0 + 0.5) * tile;
        const x1 = ox + (b.x1 + 0.5) * tile;
        const y1 = oy + (b.y1 + 0.5) * tile;
        ctx.lineCap = "round";
        ctx.strokeStyle = `rgba(111,143,184,${(0.5 * f).toFixed(2)})`;
        ctx.lineWidth = tile * 0.7 * f;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.strokeStyle = `rgba(220,240,255,${(0.9 * f).toFixed(2)})`;
        ctx.lineWidth = tile * 0.28 * f;
        ctx.stroke();
        ctx.lineCap = "butt";
      }
    }
    if (this.inkDrops.length > 0) {
      for (const d of this.inkDrops) d.age += dt;
      this.inkDrops = this.inkDrops.filter((d) => d.age < 600);
      for (const d of this.inkDrops) {
        if (d.age < 0) continue;
        const cx = ox + (d.x + 0.5) * tile;
        const cy = oy + (d.y + 0.5) * tile;
        if (d.age < 220) {
          const f = d.age / 220;
          const y = cy - tile * 1.6 * (1 - f * f);
          ctx.fillStyle = "#2a1640";
          ctx.strokeStyle = "#c79af0";
          ctx.lineWidth = Math.max(1, tile * 0.04);
          ctx.beginPath();
          ctx.ellipse(cx, y, tile * 0.11, tile * 0.19, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // L'ombre au sol grossit à l'approche.
          ctx.fillStyle = `rgba(40,20,60,${(0.25 + 0.35 * f).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(cx, cy + tile * 0.1, tile * (0.12 + 0.18 * f), tile * (0.06 + 0.08 * f), 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const f = (d.age - 220) / 380;
          ctx.strokeStyle = `rgba(190,130,240,${(0.95 * (1 - f)).toFixed(2)})`;
          ctx.lineWidth = Math.max(1, tile * 0.06);
          ctx.beginPath();
          ctx.ellipse(cx, cy + tile * 0.1, tile * (0.2 + 0.3 * f), tile * (0.1 + 0.15 * f), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = `rgba(150,100,210,${(1 - f).toFixed(2)})`;
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + d.x;
            const r = tile * 0.35 * f;
            ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy - tile * 0.25 * Math.sin(Math.PI * f) + Math.sin(a) * r * 0.5), Math.max(2, Math.round(tile * 0.07)), Math.max(2, Math.round(tile * 0.07)));
          }
        }
      }
    }
    // Balayage de la fouille : chaque case s'illumine quand la vague l'atteint, puis s'éteint.
    if (this.scan) {
      this.scan.age += dt;
      const front = this.scan.age / 70; // cases parcourues par la vague
      for (const c of this.scan.cells) {
        const behind = front - c.d;
        if (behind < 0 || behind > 2.5) continue;
        ctx.fillStyle = `rgba(255,224,130,${(0.35 * (1 - behind / 2.5)).toFixed(2)})`;
        ctx.fillRect(Math.round(ox + c.x * tile), Math.round(oy + c.y * tile), Math.round(tile), Math.round(tile));
      }
      for (const g of this.scan.glow) {
        const t = front - g.d;
        if (t < 0) continue;
        const fade = Math.max(0, 1 - Math.max(0, this.scan.age - (g.d * 70 + 1800)) / 600);
        const pulse = 0.5 + 0.5 * Math.sin(this.scan.age / 140);
        const gx = Math.round(ox + g.x * tile);
        const gy = Math.round(oy + g.y * tile);
        ctx.fillStyle = `rgba(255,224,130,${(fade * (0.12 + 0.14 * pulse)).toFixed(3)})`;
        ctx.fillRect(gx, gy, Math.round(tile), Math.round(tile));
        ctx.strokeStyle = `rgba(255,215,94,${(fade * (0.5 + 0.4 * pulse)).toFixed(3)})`;
        ctx.lineWidth = Math.max(2, tile * 0.06);
        ctx.strokeRect(gx + 2, gy + 2, Math.round(tile) - 4, Math.round(tile) - 4);
      }
      const maxD = Math.max(...this.scan.cells.map((c) => c.d), 0);
      const sparkle = this.scan.age - maxD * 70;
      if (sparkle > 0) {
        // Les trouvailles scintillent : une étoile dorée à quatre branches qui pulse.
        for (const f of this.scan.found) {
          const cx = ox + (f.x + 0.5) * tile;
          const cy = oy + (f.y + 0.5) * tile;
          const r = tile * (0.25 + 0.15 * Math.abs(Math.sin(sparkle / 120)));
          ctx.fillStyle = "#fff3a0";
          ctx.fillRect(Math.round(cx - r), Math.round(cy - tile * 0.05), Math.round(2 * r), Math.max(2, Math.round(tile * 0.1)));
          ctx.fillRect(Math.round(cx - tile * 0.05), Math.round(cy - r), Math.max(2, Math.round(tile * 0.1)), Math.round(2 * r));
        }
      }
      if (sparkle > 2400) this.scan = null;
    }
    const rest = Math.max(game.restProgress(), searching);
    if (rest > 0) {
      const gx = Math.round(ox + hero.x * tile + tile * 0.1);
      const gy = Math.round(oy + hero.y * tile - tile * 0.5);
      const gw = Math.round(tile * 0.8);
      const gh = Math.max(4, Math.round(tile * 0.14));
      ctx.fillStyle = "#120d08";
      ctx.fillRect(gx - 1, gy - 1, gw + 2, gh + 2);
      ctx.fillStyle = "#3b2f20";
      ctx.fillRect(gx, gy, gw, gh);
      ctx.fillStyle = searching > 0 ? "#9fd0f4" : "#f0c050";
      ctx.fillRect(gx, gy, Math.round(gw * rest), gh);
    }
    // Liseré rouge : le héros se tient dans une porte, les ennemis ont l'avantage sur lui.
    if (game.heroExposed()) {
      ctx.strokeStyle = `rgba(255,90,100,${(0.55 + 0.4 * Math.sin(this.time / 160)).toFixed(2)})`;
      ctx.lineWidth = Math.max(2, tile * 0.07);
      ctx.beginPath();
      ctx.arc(ox + (hero.x + 0.5) * tile, oy + (hero.y + 0.5) * tile, tile * 0.44, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Coups d'épée ou de griffe : un arc qui balaie la case visée, perpendiculaire à la direction du coup.
    // Flèches en vol : un trait qui file de l'archer vers sa cible.
    // Sac plein : l'objet part de la main du héros, décrit un arc, touche le sol et rebondit une fois (550 ms).
    this.hops = this.hops.filter((h) => (h.age += dt) < 550);
    for (const h of this.hops) {
      const t = h.age / 550;
      // Une fiole jetée ne rebondit pas : elle se brise en touchant le sol.
      if (h.breaks && t >= 0.75) continue;
      const along = Math.min(1, t / 0.75);
      const lift = t < 0.75 ? Math.sin(Math.PI * along) * 0.9 : Math.sin(Math.PI * ((t - 0.75) / 0.25)) * 0.22;
      const gx = ox + (h.fromX + (h.x - h.fromX) * along) * tile;
      const gy = oy + (h.fromY + (h.y - h.fromY) * along - lift) * tile;
      this.drawGroundIcon(itemIconRows(h.item), gx, gy);
    }
    this.projectiles = this.projectiles.filter((p) => (p.age += dt) < PROJECTILE_MS);
    for (const p of this.projectiles) {
      if (p.age < 0) continue;
      const t = p.age / PROJECTILE_MS;
      const px = ox + (p.fromX + (p.x - p.fromX) * t + 0.5) * tile;
      const py = oy + (p.fromY + (p.y - p.fromY) * t + 0.5) * tile;
      const heading = Math.atan2(p.y - p.fromY, p.x - p.fromX);
      if (p.ink) {
        // Crachat d'encre du Carillon (2026-11-18) : une boule violette qui file en arc, avec deux gouttes derrière.
        const lift = Math.sin(t * Math.PI) * tile * 0.6;
        const r = Math.max(3, tile * 0.16);
        for (const [k, s] of [[0.12, 0.45], [0.06, 0.7]] as const) {
          const bx = ox + (p.fromX + (p.x - p.fromX) * Math.max(0, t - k) + 0.5) * tile;
          const by = oy + (p.fromY + (p.y - p.fromY) * Math.max(0, t - k) + 0.5) * tile - Math.sin(Math.max(0, t - k) * Math.PI) * tile * 0.6;
          ctx.fillStyle = "#5a2a7a";
          ctx.fillRect(Math.round(bx - r * s), Math.round(by - r * s), Math.round(r * s * 2), Math.round(r * s * 2));
        }
        ctx.fillStyle = "#120d08";
        ctx.fillRect(Math.round(px - r - 1), Math.round(py - lift - r - 1), Math.round(r * 2 + 2), Math.round(r * 2 + 2));
        ctx.fillStyle = "#3a1650";
        ctx.fillRect(Math.round(px - r), Math.round(py - lift - r), Math.round(r * 2), Math.round(r * 2));
        ctx.fillStyle = "#c79af0";
        ctx.fillRect(Math.round(px - r * 0.5), Math.round(py - lift - r * 0.6), Math.max(1, Math.round(r * 0.6)), Math.max(1, Math.round(r * 0.6)));
        continue;
      }
      if (p.stone) {
        // Pierre de fronde : un petit caillou gris qui file, en arc léger.
        const lift = Math.sin(t * Math.PI) * tile * 0.35;
        const r = Math.max(2, tile * 0.09);
        ctx.fillStyle = "#120d08";
        ctx.fillRect(Math.round(px - r - 1), Math.round(py - lift - r - 1), Math.round(r * 2 + 2), Math.round(r * 2 + 2));
        ctx.fillStyle = "#a4abc8";
        ctx.fillRect(Math.round(px - r), Math.round(py - lift - r), Math.round(r * 2), Math.round(r * 2));
        continue;
      }
      // En vol, la pointe suit la trajectoire ; après un rebond, la flèche tournoie en retombant.
      if (!p.tumble) {
        // Traînée claire derrière la flèche : on lit d'un coup d'œil d'où elle vient.
        const trail = Math.min(tile * 1.4, Math.hypot(p.x - p.fromX, p.y - p.fromY) * tile * t);
        const grad = ctx.createLinearGradient(px, py, px - Math.cos(heading) * trail, py - Math.sin(heading) * trail);
        grad.addColorStop(0, "rgba(255,244,214,0.55)");
        grad.addColorStop(1, "rgba(255,244,214,0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.5, tile * 0.07);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - Math.cos(heading) * trail, py - Math.sin(heading) * trail);
        ctx.stroke();
      }
      if (p.javelin) this.drawJavelin(px, py, p.tumble ? heading + Math.PI + t * 7 : heading, tile * 1.05);
      else this.drawArrow(px, py, p.tumble ? heading + Math.PI + t * 7 : heading, tile * 0.8, "whole", p.kind ?? "plain");
    }

    for (const s of this.slashes) {
      if (!s.arc) continue;
      const t = s.age / SLASH_MS;
      const cx = ox + (s.x + 0.5) * tile;
      const cy = oy + (s.y + 0.5) * tile;
      const facing = Math.atan2(s.y - s.fromY, s.x - s.fromX);
      const sweep = Math.min(1, t * 1.6); // la lame parcourt l'arc pendant les deux premiers tiers
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = 1 - t * t;
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(2, tile * 0.11 * (1 - t * 0.6));
      ctx.beginPath();
      ctx.arc(cx - Math.cos(facing) * tile * 0.25, cy - Math.sin(facing) * tile * 0.25, tile * 0.42, facing - 1.1, facing - 1.1 + 2.2 * sweep);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = "butt";

    // Textes flottants.
    ctx.font = `${Math.round(Math.max(18, tile * 0.6))}px "VT323", "Courier New", monospace`;
    // Gouttes de sang : elles partent du coup, retombent (gravité) et s'effacent.
    this.drops = this.drops.filter((d) => {
      d.age += dt;
      return d.age < d.life;
    });
    for (const d of this.drops) {
      const t = d.age / 1000;
      const px = ox + (d.x + d.vx * t) * tile;
      const py = oy + (d.y + d.vy * t + 9 * t * t) * tile;
      const size = Math.max(2, Math.round(tile * 0.08));
      ctx.globalAlpha = Math.min(1, 2 * (1 - d.age / d.life));
      ctx.fillStyle = d.color;
      ctx.fillRect(Math.round(px), Math.round(py), size, size);
    }
    ctx.globalAlpha = 1;
    // Éclats d'impact : une étoile à quatre branches, en pixels, qui s'ouvre et s'éteint en 140 ms.
    this.bursts = this.bursts.filter((b) => (b.age += dt) < 140);
    for (const b of this.bursts) {
      const t = b.age / 140;
      const px = Math.max(1, Math.round(tile / 16));
      const reach = Math.round((2 + 4 * Math.min(1.6, b.power) * (0.4 + 0.6 * t)) * px);
      const cx = Math.round(ox + b.x * tile);
      const cy = Math.round(oy + b.y * tile);
      ctx.globalAlpha = 1 - t * t;
      ctx.fillStyle = b.color;
      ctx.fillRect(cx - reach, cy - px / 2, reach * 2, px);
      ctx.fillRect(cx - px / 2, cy - reach, px, reach * 2);
      const d = Math.round(reach * 0.5);
      ctx.fillRect(cx - d, cy - d, px, px);
      ctx.fillRect(cx + d - px, cy - d, px, px);
      ctx.fillRect(cx - d, cy + d - px, px, px);
      ctx.fillRect(cx + d - px, cy + d - px, px, px);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - px, cy - px, px * 2, px * 2);
    }
    ctx.globalAlpha = 1;
    // Ondes du bruit : cercles dorés qui s'élargissent depuis l'endroit du bruit.
    this.ripples = this.ripples.filter((r) => (r.age += dt) < 900);
    for (const r of this.ripples) {
      const rings = r.strength >= 10 ? 3 : 1;
      for (let k = 0; k < rings; k++) {
        const t = r.age / 900 - k * 0.18;
        if (t <= 0 || t >= 1) continue;
        ctx.strokeStyle = `rgba(255,215,94,${(0.7 * (1 - t)).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, tile * 0.06);
        ctx.beginPath();
        ctx.arc(ox + (r.x + 0.5) * tile, oy + (r.y + 0.5) * tile, tile * (0.4 + t * (r.strength >= 10 ? 3.5 : 1.4)), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    this.floats = this.floats.filter((f) => (f.age += dt) < FLOAT_MS);
    for (const f of this.floats) {
      const t = f.age / FLOAT_MS;
      ctx.globalAlpha = 1 - t * t;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.7)";
      const fx = ox + (f.x + 0.5) * tile;
      const fy = oy + (f.y + 0.1 - t * 0.8 - f.slot * 0.42) * tile;
      ctx.strokeText(tr(f.text), fx, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(tr(f.text), fx, fy);
    }
    ctx.globalAlpha = 1;
    this.drawWaves(ox, oy, this.lastDt);
    this.drawBossBar(game);
  }

  /** Le corps d'un monstre vaincu (sa case ; le décalage « dans le sens du coup » est déjà posé). */
  private drawCorpse(c: { actor: Actor; facing: Facing }, ox: number, oy: number): void {
    const { tile } = this;
    if (c.actor.defId === "tisseuse") {
      const art = BOSS.tisseuse_dead;
      this.drawBig(art.rows, art.palette, ox + (c.actor.x + 1) * tile, oy + (c.actor.y + 1) * tile, false);
      return;
    }
    const spider = c.actor.defId === "araignee";
    const champiDead = MOBS_SET[c.actor.defId];
    if (champiDead) {
      // Le sporelin ne laisse que sa peau vide ; l'envahi brûlé, sa version calcinée.
      this.drawMonsterSprite(champiDead.frames.dead, ox + (c.actor.x + 0.5) * tile, oy + (c.actor.y + 0.5) * tile, c.facing === "left", false, champiDead.palette);
      return;
    }
    this.drawMonsterSprite(
      spider ? ARAIGNEE.dead.rows : SCHRAT.dead[0],
      ox + (c.actor.x + 0.5) * tile,
      oy + (c.actor.y + 0.5) * tile,
      c.facing === "left",
      false,
      spider ? ARAIGNEE.dead.palette : c.actor.defId === "frondeur" ? FRONDEUR_PALETTE : SCHRAT_PALETTE,
    );
  }

  /**
   * OMBRES PORTÉES (Thomas, 2026-11-26 : « la lumière raconte ») : un monstre dans la lumière d'une torche ou d'un feu
   * de camp projette une ombre allongée à l'opposé de la flamme ; plus il en est près, plus elle est nette et courte.
   */
  private drawTorchShadows(game: Game, seen: readonly Actor[], shown: (a: Actor) => Point, ox: number, oy: number, flicker: number): void {
    if (game.look() === "ossuaire" || seen.length === 0) return;
    const { ctx, tile } = this;
    const fires: Point[] = [];
    for (const t of game.torches) if (t.lit !== false) fires.push({ x: t.x + 0.5 + t.faceX * 0.4, y: t.y + 0.5 + t.faceY * 0.4, ...(t.area ? { area: t.area } : {}) } as Point);
    for (const f of game.furnitureList()) if (f.kind === "feuCamp") fires.push({ x: f.x + 0.5, y: f.y + 0.5 });
    if (fires.length === 0) return;
    ctx.save();
    for (const m of seen) {
      if ((m.size ?? 1) > 1 || game.isInert(m)) continue;
      const p = shown(m);
      const mx = p.x + 0.5;
      const my = p.y + 0.5;
      let best: Point | null = null;
      let bestD = 6;
      for (const f of fires) {
        const area = (f as Point & { area?: { x: number; y: number; w: number; h: number } }).area;
        if (area && (m.x < area.x || m.x >= area.x + area.w || m.y < area.y || m.y >= area.y + area.h)) continue;
        const d = Math.hypot(mx - f.x, my - f.y);
        if (d < bestD && d > 0.3) {
          bestD = d;
          best = f;
        }
      }
      if (!best) continue;
      const ang = Math.atan2(my - best.y, mx - best.x);
      const len = tile * (0.35 + bestD * 0.12);
      ctx.globalAlpha = Math.max(0, 0.34 * (1 - bestD / 6)) * flicker;
      ctx.fillStyle = "#000000";
      ctx.translate(ox + mx * tile, oy + (my + 0.32) * tile);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(len * 0.55, 0, len * 0.65, tile * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
    }
    ctx.restore();
  }

  /** Feu de camp : un cercle de pierres, des bûches, des flammes qui dansent et une lueur chaude autour. */
  private drawCampfire(cx: number, cy: number, visible: boolean): void {
    const { ctx, tile } = this;
    const u = tile / 16;
    const t = this.time;
    ctx.save();
    if (visible) {
      const r = tile * (1.9 + 0.12 * Math.sin(t / 90) + 0.06 * Math.sin(t / 31));
      const g = ctx.createRadialGradient(cx, cy, tile * 0.1, cx, cy, r);
      g.addColorStop(0, "rgba(255,170,70,0.42)");
      g.addColorStop(1, "rgba(255,120,40,0)");
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    } else ctx.globalAlpha = 0.45;
    // Pierres.
    const stones: [number, number][] = [[-6, 3], [-3, 5], [1, 5], [5, 3], [6, 0], [-6, 0], [-4, -3], [4, -3]];
    for (const [sx, sy] of stones) {
      ctx.fillStyle = "#5a5450";
      ctx.fillRect(cx + (sx - 1.5) * u, cy + (sy - 1) * u, 3 * u, 2 * u);
      ctx.fillStyle = "#3a3634";
      ctx.fillRect(cx + (sx - 1.5) * u, cy + sy * u, 3 * u, 1 * u);
    }
    // Bûches croisées.
    ctx.fillStyle = "#5a3418";
    ctx.fillRect(cx - 4 * u, cy + 1 * u, 8 * u, 2 * u);
    ctx.fillStyle = "#3a2010";
    ctx.fillRect(cx - 1 * u, cy - 1 * u, 2 * u, 5 * u);
    if (!visible) {
      ctx.restore();
      return;
    }
    // Braises et flammes (3 langues qui montent et retombent).
    ctx.fillStyle = "#ff5a1a";
    ctx.fillRect(cx - 3 * u, cy, 6 * u, 1 * u);
    for (let i = 0; i < 3; i++) {
      const ph = t / (140 + i * 37) + i * 2.1;
      const h = (5 + 3 * Math.sin(ph)) * u;
      const x = cx + (i - 1) * 2.2 * u + Math.sin(ph * 1.7) * 0.6 * u;
      ctx.fillStyle = "#ff8a1e";
      ctx.fillRect(Math.round(x - 1.5 * u), Math.round(cy - h), Math.ceil(3 * u), Math.ceil(h));
      ctx.fillStyle = "#ffd75e";
      ctx.fillRect(Math.round(x - 0.7 * u), Math.round(cy - h * 0.7), Math.ceil(1.4 * u), Math.ceil(h * 0.7));
    }
    // Une étincelle qui monte de temps en temps.
    const sp = (t / 700) % 1;
    ctx.globalAlpha = 1 - sp;
    ctx.fillStyle = "#ffe9a0";
    ctx.fillRect(Math.round(cx + Math.sin(t / 300) * 3 * u), Math.round(cy - (6 + sp * 14) * u), Math.ceil(u), Math.ceil(u));
    ctx.restore();
  }


  /**
   * Le dessin d'une case, depuis le cache, refait d'abord s'il a changé. `final` : faux s'il montre encore l'ancien
   * dessin, à l'ancienne taille (juste après un zoom, on ne redessine que quelques dizaines de cases par image).
   */
  private cellCanvas(game: Game, t: Tile, x: number, y: number, rw: number, rh: number): { canvas: HTMLCanvasElement; final: boolean } {
    // Peinte à la taille du dessin (16 × 16), quel que soit le zoom (2026-12-14).
    const dpr = 1;
    rw = rh = NATIVE;
    // Le dessin d'un mur ou d'une porte dépend des cases voisines (raccords, coins, sens) : la carte tient à jour, pour
    // chaque case, le numéro de la dernière modification à moins de deux cases (`changed`).
    const key = `${Math.round(rw * dpr)}x${Math.round(rh * dpr)}`;
    const index = game.map.index(x, y);
    const stamp = game.map.changed[index];
    let entry = this.cellCache.get(index);
    // Une case jamais peinte compte aussi dans le budget (2026-12-02 : un dézoom sur un étage tout exploré en peignait
    // des centaines d'un coup) : au-delà, elle attend l'image suivante (son bloc sera refait).
    const resizedOnly = !!entry && entry.stamp === stamp && entry.key !== key;
    if ((resizedOnly || !entry) && this.cellBudget <= 0) return { canvas: entry?.canvas ?? blankCell(), final: false };
    if (resizedOnly || !entry) this.cellBudget--;
    if (!entry || entry.key !== key || entry.stamp !== stamp) {
      const canvas = entry?.canvas ?? document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(rw * dpr));
      canvas.height = Math.max(1, Math.round(rh * dpr));
      const cellCtx = canvas.getContext("2d")!;
      cellCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cellCtx.clearRect(0, 0, rw, rh);
      new TilePainter(cellCtx, NATIVE, (rows, palette) => this.sprite(rows, palette)).paintCell(game, t, x, y, 0, 0);
      entry = { key, stamp, canvas };
      this.cellCache.set(index, entry);
      this.cellRedraws++;
    }
    return { canvas: entry.canvas, final: true };
  }

  /**
   * Un bloc de 8 × 8 cases déjà vues (décor et taches), refait seulement si une case a changé, vient d'être découverte,
   * ou a reçu une tache, ou si la taille des cases a changé ; sinon, une seule image à poser.
   */
  private drawChunk(game: Game, cx: number, cy: number, ox: number, oy: number, stains: Map<number, StainShown[]>): void {
    const { ctx, tile } = this;
    // Les blocs sont peints à la taille du dessin et posés agrandis ×k (zoom par paliers, 2026-12-14).
    const dpr = 1;
    const px = NATIVE;
    const map = game.map;
    let sig = 0;
    let any = false;
    for (let y = cy * CHUNK; y < (cy + 1) * CHUNK; y++) {
      for (let x = cx * CHUNK; x < (cx + 1) * CHUNK; x++) {
        if (!map.inBounds(x, y) || !game.isExplored(x, y)) {
          sig = (sig * 31 + 1) | 0;
          continue;
        }
        any = true;
        const i = map.index(x, y);
        let st = 0;
        for (const s of stains.get(i) ?? []) st = (st * 37 + s.shape * 11 + (s.turn ?? 0) * 13 + s.color.length * 17 + s.color.charCodeAt(1) + (s.spray ?? 0) * 3 + (s.size ?? 0) * 19 + (s.ang ?? 0) * 23 + 5) | 0;
        sig = (sig * 31 + map.changed[i] * 7 + 3 + st) | 0;
      }
    }
    if (!any) return;
    const id = cy * 4096 + cx;
    let entry = this.chunkCache.get(id);
    // Après un zoom, quelques blocs refaits par image ; les autres montrent un instant leur ancien dessin, mis à l'échelle.
    const stale = !!entry && entry.key !== px;
    if (stale && this.chunkBudget <= 0) {
      const size = CHUNK * tile;
      ctx.drawImage(entry!.canvas, this.snap(ox + cx * CHUNK * tile), this.snap(oy + cy * CHUNK * tile), size, size);
      return;
    }
    // Un bloc jamais fait : quelques-uns par image seulement, les autres attendent l'image suivante.
    if (!entry && this.newChunkBudget <= 0) return;
    if (!entry) this.newChunkBudget--;
    if (!entry || entry.key !== px || entry.sig !== sig || !entry.complete) {
      if (stale) this.chunkBudget--;
      const canvas = entry?.canvas ?? document.createElement("canvas");
      if (canvas.width !== CHUNK * px) {
        canvas.width = CHUNK * px;
        canvas.height = CHUNK * px;
      }
      const c = canvas.getContext("2d")!;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.imageSmoothingEnabled = false;
      let complete = true;
      const cell = px / dpr;
      for (let y = cy * CHUNK; y < (cy + 1) * CHUNK; y++) {
        for (let x = cx * CHUNK; x < (cx + 1) * CHUNK; x++) {
          if (!map.inBounds(x, y) || !game.isExplored(x, y)) continue;
          const lx = (x - cx * CHUNK) * px;
          const ly = (y - cy * CHUNK) * px;
          const got = this.cellCanvas(game, map.get(x, y), x, y, cell, cell);
          if (!got.final) complete = false;
          c.drawImage(got.canvas, lx, ly, px, px);
          for (const stain of stains.get(map.index(x, y)) ?? []) {
            const spray = stain.spray !== undefined ? sprayRows(stain.color, stain.spray, stain.dir ?? 0, stain.size ?? 1, !!stain.pool, stain.ang) : null;
            if (spray) {
              c.drawImage(this.sprite(spray, ICON_PALETTE), lx, ly, px, px);
              continue;
            }
            const rows = BLOOD[stain.color][stain.shape === 2 ? "mur" : stain.shape === 1 ? "sol2" : "sol1"];
            const img = this.sprite(rows, ICON_PALETTE);
            if (stain.shape === 2 || !stain.turn) {
              c.drawImage(img, lx, ly, px, px);
            } else {
              // Au sol, la giclure tourne d'un quart de tour et/ou se retourne : elles ne se ressemblent pas toutes.
              c.save();
              c.translate(lx + px / 2, ly + px / 2);
              c.rotate((stain.turn % 4) * (Math.PI / 2));
              if (stain.turn >= 4) c.scale(-1, 1);
              c.drawImage(img, -px / 2, -px / 2, px, px);
              c.restore();
            }
          }
        }
      }
      entry = { key: px, sig, canvas, complete };
      this.chunkCache.set(id, entry);
    }
    const size = CHUNK * tile;
    ctx.drawImage(entry.canvas, this.snap(ox + cx * CHUNK * tile), this.snap(oy + cy * CHUNK * tile), size, size);
  }

  /**
   * Meubles (dortoir, planche art/dortoir_v3.png) : vus de 3/4, ce qui est haut déborde sur la case du dessus. Dessinés
   * après les cases, du fond vers l'avant (le tapis d'abord), avec la même ombre et la même lueur que leurs cases.
   * La bougie de la table vacille (3 images).
   */
  /**
   * Zones de l'armurerie (salle d'essai, Thomas 2026-11-14) : un cadre de couleur peint au sol, son nom dans la rangée du
   * haut. Seulement une fois la zone vue ; plus pâle hors de vue.
   */
  /**
   * Eau gelée (potion de gel, Thomas 2026-11-21) : une plaque de glace bleu pâle, bord plus clair, deux reflets en
   * diagonale ; au dernier tour, elle se fendille et s'éclaircit.
   */
  private drawIce(game: Game, ox: number, oy: number): void {
    const { ctx, tile } = this;
    const p = tile / 16;
    // Eau profonde (salle de glisse) : bleu nuit, rides claires, bord éclairé côté rive du haut.
    const furn = game.furnitureList();
    for (const f of furn) {
      if (f.kind !== "eauProfonde" || game.icedAt(f.x, f.y) || (!game.isVisible(f.x, f.y) && !game.isKnown(f.x, f.y))) continue;
      // Eau profonde v2 (Thomas, 2026-11-21 : « améliore le design ») : plus sombre au large, plus claire près des rives,
      // des vaguelettes qui glissent lentement, un rebord de pierre mouillée et une frange d'écume côté rive du haut,
      // l'ombre de la berge en bas, un reflet qui scintille de temps en temps.
      const x = ox + f.x * tile;
      const y = oy + f.y * tile;
      const deep = (dx: number, dy: number) => furn.some((o) => o.kind === "eauProfonde" && o.x === f.x + dx && o.y === f.y + dy);
      const up = deep(0, -1);
      const down = deep(0, 1);
      const left = deep(-1, 0);
      const right = deep(1, 0);
      for (let j = 0; j < 16; j++) {
        // Profondeur : plus sombre loin des rives (haut et bas de la nappe).
        const fromUp = up ? 16 + j : j;
        const fromDown = down ? 31 - j : 15 - j;
        const depth = Math.min(fromUp, fromDown);
        ctx.fillStyle = depth < 3 ? "#26407a" : depth < 7 ? "#1c3062" : depth < 12 ? "#152550" : "#101c40";
        ctx.fillRect(x, y + j * p, tile, p + 0.5);
      }
      // Vaguelettes : deux traits par case qui glissent vers la droite (une case toutes les ~6 s).
      const t = this.time / 380;
      for (const [row, seed] of [[4, 3], [11, 9]] as const) {
        const sx = Math.floor((f.x * 7 + f.y * 5 + seed + t) % 16);
        ctx.fillStyle = "#3a5c9a";
        for (let k = 0; k < 5; k++) ctx.fillRect(x + ((sx + k) % 16) * p, y + (row + (k === 0 || k === 4 ? 1 : 0)) * p, p, p);
        ctx.fillStyle = "#7aa0d8";
        ctx.fillRect(x + ((sx + 2) % 16) * p, y + row * p, p, p);
      }
      // Reflet qui scintille.
      if (Math.floor(this.time / 700 + f.x * 3 + f.y) % 7 === 0) {
        ctx.fillStyle = "#d8ecff";
        ctx.fillRect(x + ((f.x * 5 + f.y * 3) % 12 + 2) * p, y + ((f.x + f.y * 7) % 10 + 3) * p, p, p);
      }
      if (!up) {
        // Rebord de pierre mouillée puis frange d'écume.
        ctx.fillStyle = "#4a4658";
        ctx.fillRect(x, y, tile, 2 * p);
        ctx.fillStyle = "#6a6680";
        ctx.fillRect(x, y, tile, p);
        ctx.fillStyle = "#c8dcf4";
        for (let k = (f.x % 2); k < 16; k += 3) ctx.fillRect(x + k * p, y + 2 * p, 2 * p, p);
      }
      if (!down) {
        ctx.fillStyle = "#080e24";
        ctx.fillRect(x, y + 14 * p, tile, 2 * p);
      }
      ctx.fillStyle = "#4a4658";
      if (!left) ctx.fillRect(x, y, p, tile);
      if (!right) ctx.fillRect(x + 15 * p, y, p, tile);
    }
    // Salles à énigme : le regard des gardiens (bandes jaunes au sol), la craie de la salle noire.
    for (const e of game.enigmas()) {
      if (e.gazes && !e.solved) {
        ctx.fillStyle = e.dropped ? "rgba(255,120,80,0.22)" : "rgba(255,226,122,0.16)";
        for (const g of e.gazes) for (const c of g) if (game.isVisible(c.x, c.y)) ctx.fillRect(ox + c.x * tile, oy + c.y * tile, tile, tile);
      }
    }
    for (const i of game.ice) {
      if (!game.isVisible(i.x, i.y) && !game.isKnown(i.x, i.y)) continue;
      const x = ox + i.x * tile;
      const y = oy + i.y * tile;
      const melting = i.turns <= 2;
      ctx.fillStyle = melting ? "rgba(190,225,245,0.55)" : "rgba(205,236,255,0.86)";
      ctx.fillRect(x, y, tile, tile);
      // Bord : un liseré clair là où la glace touche une case qui n'est pas gelée.
      ctx.fillStyle = "rgba(245,252,255,0.9)";
      if (!game.icedAt(i.x, i.y - 1)) ctx.fillRect(x, y, tile, p);
      if (!game.icedAt(i.x - 1, i.y)) ctx.fillRect(x, y, p, tile);
      ctx.fillStyle = "rgba(120,170,210,0.7)";
      if (!game.icedAt(i.x, i.y + 1)) ctx.fillRect(x, y + tile - p, tile, p);
      if (!game.icedAt(i.x + 1, i.y)) ctx.fillRect(x + tile - p, y, p, tile);
      // Reflets en diagonale (même place pour une même case).
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      const s = (i.x * 7 + i.y * 3) % 5;
      for (let k = 0; k < 4; k++) ctx.fillRect(x + (3 + s + k) * p, y + (9 - k) * p, p, p);
      for (let k = 0; k < 2; k++) ctx.fillRect(x + (10 + k) * p, y + (5 - k) * p, p, p);
      if (melting) {
        ctx.fillStyle = "rgba(70,120,170,0.8)";
        for (let k = 0; k < 5; k++) ctx.fillRect(x + (4 + k * 2) * p, y + (6 + ((k * 3) % 4)) * p, p, p);
      }
    }
  }

  private drawAreas(game: Game, ox: number, oy: number): void {
    const { ctx, tile } = this;
    for (const a of game.areas()) {
      if (!game.isExplored(a.x, a.y) && !game.isExplored(a.x + a.w - 1, a.y + a.h - 1)) continue;
      const seen = game.isVisible(a.x, a.y) || game.isVisible(a.x + a.w - 1, a.y + a.h - 1);
      const x = ox + a.x * tile;
      const y = oy + a.y * tile;
      ctx.save();
      ctx.globalAlpha = seen ? 1 : 0.45;
      ctx.fillStyle = a.color + "22";
      ctx.fillRect(x + 2, y + 2, a.w * tile - 4, a.h * tile - 4);
      ctx.strokeStyle = a.color;
      ctx.lineWidth = Math.max(2, tile * 0.07);
      ctx.setLineDash([tile * 0.22, tile * 0.12]);
      ctx.strokeRect(x + 3, y + 3, a.w * tile - 6, a.h * tile - 6);
      ctx.setLineDash([]);
      ctx.font = `${Math.round(tile * 0.5)}px "VT323", "Courier New", monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#000000aa";
      ctx.fillText(tr(a.label), x + tile * 0.25 + 1, y + tile * 0.5 + 1);
      ctx.fillStyle = a.color;
      ctx.fillText(tr(a.label), x + tile * 0.25, y + tile * 0.5);
      ctx.restore();
    }
  }

  /** Écriteaux au mur (salle d'essai) : une plaque de bois, le nom de la salle gravé en clair. */
  private drawSigns(game: Game, ox: number, oy: number): void {
    const { ctx, tile } = this;
    for (const s of game.signs()) {
      // Visible dès que le mur (ou une case juste dessous ou dessus) a été vu.
      if (!game.isExplored(s.x, s.y) && !game.isExplored(s.x, s.y + 1) && !game.isExplored(s.x, s.y - 1)) continue;
      const text = tr(s.text);
      ctx.save();
      ctx.font = `${Math.round(tile * 0.5)}px "VT323", "Courier New", monospace`;
      const w = Math.ceil(ctx.measureText(text).width + tile * 0.4);
      const h = Math.round(tile * 0.62);
      const cx = ox + (s.x + 0.5) * tile;
      const cy = oy + (s.y + 0.5) * tile;
      const x = Math.round(cx - w / 2);
      const y = Math.round(cy - h / 2);
      ctx.fillStyle = "#2a1a0e";
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = "#7a5230";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#946640";
      ctx.fillRect(x, y, w, Math.max(2, Math.round(h * 0.18)));
      // Deux clous.
      ctx.fillStyle = "#c9b48a";
      const nail = Math.max(2, Math.round(tile * 0.06));
      ctx.fillRect(x + nail, Math.round(cy - nail / 2), nail, nail);
      ctx.fillRect(x + w - 2 * nail, Math.round(cy - nail / 2), nail, nail);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#1c120a";
      ctx.fillText(text, cx + 1, cy + 2);
      ctx.fillStyle = "#f3e2b8";
      ctx.fillText(text, cx, cy + 1);
      ctx.restore();
    }
  }

  private drawFurniture(game: Game, ox: number, oy: number, flicker: number, phase: "early" | "late"): void {
    // L'ordre de dessin (du fond vers l'avant) ne change que si les meubles changent : on le garde.
    const source = game.furnitureList();
    const sig = source.reduce((n, f) => (n * 31 + f.x * 7 + f.y * 13 + f.kind.length) | 0, source.length);
    if (this.furnitureOrder?.source !== source || this.furnitureOrder.sig !== sig) {
      const sorted = [...source].sort((a, b) => {
        const ra = isFlat(a.kind) ? 0 : 1;
        const rb = isFlat(b.kind) ? 0 : 1;
        return ra - rb || a.y + (FURNITURE_KINDS[a.kind]?.h ?? 1) - (b.y + (FURNITURE_KINDS[b.kind]?.h ?? 1));
      });
      this.furnitureOrder = { source, sig, sorted };
    }
    const { ctx, tile } = this;
    // Seulement ce qui est à l'écran (à deux cases près : un meuble haut déborde vers le haut).
    const vx0 = Math.floor(-ox / tile) - 3;
    const vy0 = Math.floor(-oy / tile) - 3;
    const vx1 = Math.ceil((this.width - ox) / tile) + 1;
    const vy1 = Math.ceil((this.height - oy) / tile) + 3;
    const list = this.furnitureOrder.sorted.filter((f) => f.x >= vx0 && f.x <= vx1 && f.y >= vy0 && f.y <= vy1);
    if (list.length === 0) return;
    const u = tile / 16;
    const hero = game.hero;
    const frame = Math.floor(performance.now() / 160) % 3;
    // Personnages à l'écran (héros et monstres vus), avec la case d'où ils viennent pendant un pas.
    const actors = [hero, ...game.monsters.filter((m) => game.isVisible(m.x, m.y))];
    for (const f of list) {
      const def = FURNITURE_KINDS[f.kind];
      // Le tapis est dessiné avec le sol (dans la case), pour prendre exactement sa lumière (Thomas : il clignotait).
      if (!def || def.flat) continue;
      // Un meuble passe DEVANT un personnage qui se tient derrière lui (Thomas) : sur une rangée au-dessus de sa rangée
      // du bas, dans la hauteur du dessin (2 rangées au plus), et dans sa largeur (à une case près).
      const bottom = f.y + def.h - 1;
      const behind = actors.some(
        (a) => [a.y, a.fromY].some((ay) => ay < bottom && ay >= bottom - 2) && [a.x, a.fromX].some((ax) => ax >= f.x - 1 && ax <= f.x + def.w),
      );
      if ((phase === "late") !== behind) continue;
      const cells = furnitureCells(f);
      if (!cells.some((c) => game.isExplored(c.x, c.y))) continue;
      // Décor accroché au mur du fond (tapisserie du culte, vitraux) : il ne se voit que depuis la salle, pas depuis
      // l'autre côté du mur (Thomas, 2026-11-18 : « je vois la toile violette de la secte en dehors de la pièce »).
      // Le côté d'où il se voit dépend du mur (Thomas, 2026-11-19 : « une tapisserie n'est pas apparue » : celles du
      // mur du bas et des murs de côté ne se montraient jamais).
      const faces = def.wall ? wallFaces(f.kind) : [];
      if (def.wall && !cells.some((c) => faces.some(([dx, dy]) => game.isExplored(c.x + dx, c.y + dy) && game.map.get(c.x + dx, c.y + dy) !== Tile.Wall))) continue;
      const visible = def.wall ? cells.some((c) => faces.some(([dx, dy]) => game.isVisible(c.x + dx, c.y + dy))) : cells.some((c) => game.isVisible(c.x, c.y));
      if (f.kind === "heroV9") {
        // Salle d'essai : le héros proposé n° 2, à la même taille que le héros (1,3 case), avec son étiquette.
        const cx = ox + (f.x + 0.5) * tile;
        const cy = oy + (f.y + 0.5) * tile;
        this.drawMonsterSprite(HEROS_V9_TWO.rows, cx, cy + tile * 0.03, false, true, HEROS_V9_TWO.palette, 1.3);
        ctx.save();
        ctx.font = `${Math.round(tile * 0.32)}px "VT323", "Courier New", monospace`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#000000aa";
        ctx.fillText(tr("Proposition n° 2"), cx + 1, cy - tile * 0.95 + 1);
        ctx.fillStyle = "#ffe9b0";
        ctx.fillText(tr("Proposition n° 2"), cx, cy - tile * 0.95);
        ctx.restore();
        continue;
      }
      if (f.kind === "feuCamp") {
        this.drawCampfire(ox + (f.x + 0.5) * tile, oy + (f.y + 0.5) * tile, visible);
        continue;
      }
      // Un escalier dessiné en meuble (ossuaire, scellés) reste visible une fois découvert (Thomas, 2026-11-25).
      let dark = /^stairs|sealedStairs/.test(f.kind) ? 0.3 : 0.82;
      let warm = 0;
      if (visible) {
        let lit = 0;
        let glow = 0;
        for (const c of cells) {
          lit = Math.max(lit, game.light[game.map.index(c.x, c.y)]);
          glow = Math.max(glow, 1 - Math.hypot(c.x - hero.x, c.y - hero.y) / (game.race.darkVision + 1.5));
        }
        const brightness = Math.min(1, Math.max(lit * flicker, glow));
        dark = (1 - brightness) * 0.55;
        // Section 2 : pas de reflet orange sur les meubles (la lumière y est bleu-vert).
        warm = game.look() === "champi" || game.look() === "ossuaire" ? 0 : lit * flicker * 0.2;
        // Section 3 : la lune seule, par paliers ; hors d'elle, presque le noir.
        if (game.look() === "ossuaire") dark = (1 - Math.min(1, Math.max(Renderer.moonStep(lit), glow))) * 0.8;
      }
      // Le rideau de mycélium luit de lui-même (Thomas, 2026-11-15 : « contraste davantage les passages secrets ») :
      // presque pas d'ombre sur lui, même dans le noir d'une salle vue.
      if (f.kind === "mycCurtain") dark = Math.min(dark, visible ? 0.08 : 0.3);
      // Meubles animés (bougie de la table, jambon qui se balance, robinet qui goutte, corde, candélabre) : 3 images.
      const animated = (f.kind.startsWith("table") && !SPECIALES[f.kind] && !NUIT[f.kind]) || (!DORTOIR[f.kind] && !TRAINARDS[f.kind] && !SALLES[f.kind] && !!SALLES[`${f.kind}0`]);
      // Panier à fruits : son dessin montre les pommes qui restent dedans (0 à 3).
      const apples = f.kind === "basket" ? game.ground.filter((g) => g.x === f.x && g.y === f.y && g.item === "pomme").reduce((n, g) => n + g.count, 0) : 0;
      // Cloche d'alarme : elle se balance (à gauche, à droite) pendant un peu plus d'une seconde après le coup.
      const swing = f.kind === "bell" ? this.bellSwing(f.x, f.y) : 0;
      // Salle de bain du Kobold : la baignoire avec ou sans lui, le disque qui tourne ou non, le porte-serviettes.
      const bath = game.bath();
      const bathName =
        f.kind === "tub" ? (bath && !bath.out ? `tub${visible ? (frame + f.x) % 3 : 0}` : `tubOut${visible ? (frame + f.x) % 3 : 0}`)
        : f.kind === "gramophone" ? `gramophone${bath?.music && visible ? frame : 0}`
        : f.kind === "lowTable" ? `lowTable${visible ? (frame + f.x) % 3 : 0}`
        : f.kind === "towelRack" ? (!bath || !bath.out ? "rackFull" : bath.beaten ? "rackEmpty" : "rackGear")
        : f.kind === "bathMat" ? "bathMat"
        : null;
      // Assiette : pleine tant que la cuisse y est.
      const plateName = f.kind === "plate" ? (game.ground.some((g) => g.x === f.x && g.y === f.y && g.item === "cuisse_poulet") ? "plateFull" : "plate") : null;
      // Quêtes v3 : le tonneau creux et la botte de foin dans le mur gardent le dessin du tonneau et de la botte.
      // Le tonneau creux (Thomas, 2026-11-14) : une barrique encastrée, le fond tourné vers la salle ; repérée par une
      // fouille, un filet de lumière passe autour et une étincelle brille.
      // Le côté se lit d'après la zone derrière : au-dessus (mur du haut, fond de face), en dessous, à gauche, à droite.
      const cz = f.kind === "barrelWall" ? game.zone() : null;
      const caskSide = !cz ? "" : cz.room.y + cz.room.h <= f.y ? "" : cz.room.y > f.y ? "Low" : cz.room.x + cz.room.w <= f.x ? "SideL" : "SideR";
      const zoneName = f.kind === "barrelWall" ? `cask${caskSide}${game.zoneNoticed() ? "Found" : ""}` : f.kind === "hayWall" ? "hayBale" : null;
      // Alambic (pièces secrètes) : la couleur de sa potion, braises et bulles (2 images) ; vide une fois la fiole tirée.
      const alembicName = f.kind === "alambic" ? (f.drained ? "alambicVide" : `alambic${(f.potion ?? "potion_feu").split("_")[1].replace(/^./, (c) => c.toUpperCase())}${visible ? Math.floor(this.time / 300 + f.x) % 2 : 0}`) : null;
      const snowName = f.kind === "bonhomme" && f.drained ? "bonhommeNu" : null;
      // La marmite de Boletus bouillonne (2 images).
      const potName = !NUIT[f.kind] && NUIT[`${f.kind}0`] ? `${f.kind}${visible ? Math.floor(this.time / 320 + f.x) % 2 : 0}` : null;
      const name = potName ?? snowName ?? alembicName ?? zoneName ?? plateName ?? bathName ?? (f.kind === "statue" && f.hinted ? "statueCracked" : f.kind === "basket" ? `basket${Math.min(3, apples)}` : f.kind === "bell" ? (swing ? `bell${swing}` : "bell") : animated ? `${f.kind}${visible ? (frame + f.x) % 3 : 0}` : f.kind);
      const art0 = (f.kind === "sealedStairs" ? sealedStairsArt(game) : f.kind === "souche" ? { rows: CARILLON.souche, palette: CARILLON_PALETTE } : undefined) ?? DORTOIR[name] ?? TRAINARDS[name] ?? SALLES[name] ?? CLOCHE[name] ?? STATUES[name] ?? BAIN[name] ?? ASSIETTE[name] ?? ZONES[name] ?? SECRET[name] ?? CHAMPI[name] ?? CHAMPI_SALLES[name] ?? ALAMBIC[name] ?? NEIGE[name] ?? CULTE[name] ?? AFFICHE_ART[name] ?? (name.startsWith("affiche") ? ARENE[name] : undefined) ?? TOMBE[name] ?? SPECIALES[name] ?? NUIT[name] ?? EXPO[name] ?? CONCERT[name] ?? TRAINARDS2[name] ?? VESSES[name] ?? OSSUAIRE[name] ?? CHAPELLE[name] ?? PRETRESSE[name] ?? MUSEE[name] ?? ENIGME[name] ?? (isFlat(f.kind) ? undefined : FERME[name]);
      // Le canard volé (Thomas, 2026-11-18) : la baignoire sans lui (mousse à sa place).
      const art = art0 && f.kind === "tub" && game.bath()?.duckTaken ? { rows: art0.rows, palette: { ...art0.palette, d: "#e8ecf4", g: "#e8ecf4" } } : art0;
      if (!art) continue;
      const w = art.rows[0].length;
      const h = art.rows.length;
      // Place du dessin (en pixels du dessin, 16 par case) : bas du dessin = bas de l'emprise, sauf le tapis, centré.
      let px: number;
      let py: number;
      if (name === "tapisserieCulte") {
        // La bannière : sur sa case de mur, elle pend un peu dans la salle.
        px = f.x * 16 + (16 - w) / 2;
        py = f.y * 16 - 2;
      } else if (name.startsWith("affiche")) {
        // Affiche : punaisée au milieu de la case de mur.
        px = f.x * 16 + (16 - w) / 2;
        py = f.y * 16 + 1;
      } else if (def.wall) {
        // Vitrail : dans la case de mur du fond, un pixel de débord.
        px = f.x * 16 + 1;
        py = f.y * 16 - 1;
      } else if (CHAMPI[name] || name === "souche" || NEIGE[name] || TOMBE[name] || SPECIALES[name]) {
        // Section 2 : un champignon tient sur sa dalle, centré, le bas des pieds sur le bas de la case.
        px = f.x * 16 + (16 - w) / 2;
        py = (f.y + 1) * 16 - h;
      } else if (SALLES[name] || BAIN[name] || ASSIETTE[name] || FERME[name] || CHAMPI_SALLES[name] || ALAMBIC[name] || OSSUAIRE[name] || CHAPELLE[name] || PRETRESSE[name] || MUSEE[name] || ENIGME[name] || name === "scarecrowHat") {
        // Salles v2 (cuisine, prière, torture) : centré sur son emprise, posé sur le bas de sa dernière rangée.
        px = (f.x + def.w / 2) * 16 - w / 2;
        // Accrochés au mur du fond : remontés pour pendre au mur (étagère à outils, herbes qui sèchent).
        py = (f.y + def.h) * 16 - h - (f.kind === "toolShelf" ? 6 : f.kind === "herbs" ? 12 : 0);
      } else {
        const off = f.kind === "bell" || f.kind.startsWith("statue") ? [0, f.kind === "statueBroken" ? 2 : 0] : f.kind === "crateStack" ? [-1, 0] : f.kind === "barrel" || f.kind === "crate" ? [1, 0] : f.kind.startsWith("bunk") ? [-2, 0] : f.kind.startsWith("table") ? [1, -1] : f.kind === "chairFallen" ? [0, -1] : f.kind.startsWith("ashes") ? [0, -2] : f.kind.startsWith("candle") ? [4, -2] : f.kind.startsWith("cierge") ? [4, -1] : f.kind.startsWith("grate") ? [1, -2] : f.kind.startsWith("pressurePlate") ? [1, -1] : f.kind.startsWith("grille") || f.kind === "desk" ? [0, 0] : f.kind === "display" ? [1, 0] : [2, -1];
        px = f.x * 16 + off[0];
        py = (f.y + def.h) * 16 - h + off[1];
      }
      const img = this.shadedSprite(f.kind === "sealedStairs" ? `sealed${art.rows.join("")}` : name, art.rows, art.palette, dark, warm);
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      const x = this.snap(ox + px * u);
      const y = this.snap(oy + py * u);
      if (f.kind.startsWith("ashes") && (f.x * 3 + f.y) % 2 === 1) {
        // Les tas de cendres varient : un sur deux est retourné (Thomas, 2026-12-14 : « varier les cendres »).
        const wd = this.snap(ox + (px + w) * u) - x;
        ctx.save();
        ctx.translate(x + wd, y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, wd, this.snap(oy + (py + h) * u) - y);
        ctx.restore();
      } else ctx.drawImage(img, x, y, this.snap(ox + (px + w) * u) - x, this.snap(oy + (py + h) * u) - y);
      // Salle de tir : les flèches plantées dans la cible (une tige et ses plumes, jusqu'à 3).
      if (f.arrows && (f.kind === "cible" || f.kind === "cibleBleue")) {
        const spots = [[5, 4], [9, 7], [6, 9]];
        for (let k = 0; k < Math.min(3, f.arrows); k++) {
          const [ax, ay] = spots[k];
          ctx.fillStyle = "#5a3817";
          ctx.fillRect(this.snap(ox + (px + ax) * u), this.snap(oy + (py + ay) * u), Math.max(1, this.snap(4 * u)), Math.max(1, this.snap(u)));
          ctx.fillStyle = "#f4f7ff";
          ctx.fillRect(this.snap(ox + (px + ax + 4) * u), this.snap(oy + (py + ay - 1) * u), Math.max(1, this.snap(2 * u)), Math.max(1, this.snap(3 * u)));
        }
      }
      // Table de cuisine : l'assiette posée dessus, pleine tant que la cuisse y est (Thomas, 2026-11-13).
      if (f.kind.startsWith("table") && f.plate !== undefined) {
        const pl = ASSIETTE[f.plate > 0 ? "plateFull" : "plate"];
        if (pl) {
          const pw = pl.rows[0].length;
          const ph = pl.rows.length;
          const plx = (f.x + 1) * 16 + (16 - pw) / 2 - 3;
          const ply = py + 4 - Math.max(0, ph - 12);
          const pimg = this.shadedSprite(f.plate > 0 ? "plateFull" : "plate", pl.rows, pl.palette, dark, warm);
          ctx.drawImage(pimg, this.snap(ox + plx * u), this.snap(oy + ply * u), this.snap(pw * u), this.snap(ph * u));
        }
      }
      // Au-dessus : les « Z » du Kobold endormi, les croches du tourne-disque.
      const over = !visible ? null : f.kind === "tub" && bath && !bath.out ? `zzz${frame}` : f.kind === "gramophone" && bath?.music ? `notes${Math.floor(performance.now() / 480) % 3}` : null;
      const extra = over ? BAIN[over] : undefined;
      if (extra) {
        const ex = f.kind === "tub" ? px + 6 : px - 4;
        const ey = py - extra.rows.length + (f.kind === "tub" ? 4 : 2);
        const oimg = this.sprite(extra.rows, extra.palette);
        ctx.drawImage(oimg, this.snap(ox + ex * u), this.snap(oy + ey * u), this.snap(extra.rows[0].length * u), this.snap(extra.rows.length * u));
      }
      ctx.imageSmoothingEnabled = smooth;
    }
  }

  /** Cloches qui sonnent : case → moment du coup. */
  private readonly bells = new Map<string, number>();

  ringBell(x: number, y: number): void {
    this.bells.set(`${x},${y}`, performance.now());
  }

  /** 0 au repos, 1 penchée à gauche, 2 à droite (elle se balance 1,2 s après le coup). */
  private bellSwing(x: number, y: number): number {
    const at = this.bells.get(`${x},${y}`);
    if (at === undefined) return 0;
    const age = performance.now() - at;
    if (age > 1200) {
      this.bells.delete(`${x},${y}`);
      return 0;
    }
    return Math.floor(age / 150) % 2 === 0 ? 1 : 2;
  }

  private readonly shadedCache = new Map<string, HTMLCanvasElement>();

  /** Un dessin assombri (et réchauffé par le feu) d'un coup, sans toucher au fond : gardé en mémoire par palier de 5 %. */
  private shadedSprite(name: string, rows: readonly string[], palette: Record<string, string>, dark: number, warm: number): HTMLCanvasElement {
    const d = Math.round(dark * 20) / 20;
    const wq = Math.round(warm * 20) / 20;
    const key = `${name}|${d}|${wq}`;
    let canvas = this.shadedCache.get(key);
    if (canvas) return canvas;
    const base = this.sprite(rows, palette);
    canvas = document.createElement("canvas");
    canvas.width = base.width;
    canvas.height = base.height;
    const c = canvas.getContext("2d")!;
    c.drawImage(base, 0, 0);
    c.globalCompositeOperation = "source-atop";
    if (d > 0) {
      c.fillStyle = d >= 0.8 ? `rgba(8,7,14,${d})` : `rgba(12,11,18,${d})`;
      c.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (wq > 0) {
      c.fillStyle = `rgba(255,150,60,${wq})`;
      c.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (this.shadedCache.size > 800) this.shadedCache.clear();
    this.shadedCache.set(key, canvas);
    return canvas;
  }

  /** Lumière visible sur un mur : la plus forte parmi les cases dégagées en vue qui le touchent. */
  private wallLight(game: Game, x: number, y: number): number {
    let best = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if ((dx === 0 && dy === 0) || !game.map.inBounds(nx, ny) || !game.map.isWalkable(nx, ny) || !game.isVisible(nx, ny)) continue;
        best = Math.max(best, game.light[game.map.index(nx, ny)]);
      }
    }
    return best;
  }

  /**
   * Cheminée encastrée dans un mur : un manteau de pierre claire, un foyer sombre ouvert vers la salle, des bûches,
   * et des flammes si elle est allumée. Le dessin est tourné pour que le foyer regarde la salle.
   */
  private drawHearth(game: Game, hearth: LightSource, sx: number, sy: number, flicker: number): void {
    const { ctx, tile } = this;
    // Le feu ne se voit brûler que si l'on a la salle sous les yeux ; de mémoire, le foyer est sombre.
    const inView = game.isVisible(hearth.x + hearth.faceX, hearth.y + hearth.faceY);
    const lit = hearth.lit !== false && inView;
    const tall = lit && flicker > 0.92 ? 1 : 0;
    // Dessinée en 16 × 16 vrais pixels, une fois par état, puis agrandie sans lissage (Thomas, 2026-12-14 : « la rangée
    // de pixels de la cheminée clignote » : les rectangles à demi-pixel se décalaient au moindre défilement).
    const key = `${hearth.faceX},${hearth.faceY},${lit ? 1 : 0},${tall}`;
    let art = this.hearthArt.get(key);
    if (!art) {
      art = document.createElement("canvas");
      art.width = art.height = 16;
      const c = art.getContext("2d")!;
      c.translate(8, 8);
      // Dessiné foyer vers le bas, puis tourné vers la salle.
      c.rotate(Math.atan2(hearth.faceY, hearth.faceX) - Math.PI / 2);
      const px = (gx: number, gy: number, w: number, h: number, color: string) => {
        c.fillStyle = color;
        c.fillRect(gx - 8, gy - 8, w, h);
      };
      // Manteau : deux jambages et un linteau plus clair, autour du foyer noir.
      px(0, 0, 16, 16, "#5d6180");
      px(0, 0, 16, 4, "#a4abc8");
      px(0, 3, 16, 1, "#7f88a6");
      px(0, 4, 3, 12, "#8b90b0");
      px(13, 4, 3, 12, "#8b90b0");
      px(3, 4, 10, 12, "#120d08");
      px(3, 4, 10, 1, "#2a2118");
      // Bûches.
      px(4, 13, 8, 2, lit ? "#7a5230" : "#4a3a2c");
      px(5, 12, 6, 1, lit ? "#9a6a34" : "#5a4a3a");
      if (lit) {
        // Flammes qui dansent avec le vacillement des torches, et braises.
        px(5, 9 - tall, 6, 4 + tall, "#ff8a2a");
        px(6, 7 - tall, 3, 3, "#ff8a2a");
        px(6, 10 - tall, 4, 3, "#ffb040");
        px(7, 11, 2, 2, "#ffe08a");
        px(4, 14, 1, 1, "#ff5a2a");
        px(11, 14, 1, 1, "#ff5a2a");
      } else {
        // Cendres froides.
        px(4, 15, 8, 1, "#6e7594");
        px(6, 14, 3, 1, "#4a4e5e");
      }
      this.hearthArt.set(key, art);
    }
    const x0 = Math.round(sx);
    const y0 = Math.round(sy);
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art, x0, y0, Math.round(sx + tile) - x0, Math.round(sy + tile) - y0);
    ctx.imageSmoothingEnabled = smooth;
    // Hors de vue, elle prend le même voile que le mur qui la porte.
    if (!inView) {
      ctx.fillStyle = "rgba(8,7,14,0.72)";
      ctx.fillRect(Math.round(sx), Math.round(sy), Math.round(sx + tile) - Math.round(sx), Math.round(sy + tile) - Math.round(sy));
    }
  }

}

/**
 * L'escalier scellé de l'étage du boss (Thomas, 2026-11-15 : « la marche noire à l'opposé du joueur ») : l'escalier de
 * terre de la section 2 qu'il ouvre, tourné pour que le joueur, qui arrive par le coffre, ait le noir devant lui ; la
 * toile par-dessus (seulement ses fils clairs : les marches se voient dessous).
 */
const sealedCache = new Map<string, { rows: string[]; palette: Record<string, string> }>();
/** Le sceau de mycélium de l'escalier du Carillon : a = filament pâle, c = filament ombré, d = point qui luit. */
const MYCELIUM_SEAL = {
  rows: [
    "aaaaaaaaaaaaaaaa",
    "a.c.a..a.c..a.ca",
    ".a.ca.a..a.a.ca.",
    ".a..a.ac.a.a..a.",
    "..a.c.a..ca..a..",
    "..ad.a...a..ad..",
    "..a..a..ca..a...",
    ".ca..ca.a...ca..",
    ".a...a..a..d.a..",
    ".a..ad..ca...a..",
    "..a..a...a..ca..",
    "..c..a...d...a..",
    "..d..c.......c..",
    ".....d.......d..",
    "................",
    "................",
  ],
  palette: { a: "#e6efe2", c: "#9fb8ae", d: "#7ff0d6" },
};
function sealedStairsArt(game: Game): { rows: string[]; palette: Record<string, string> } | undefined {
  const b = game.bossLayout();
  if (!b) return undefined;
  // Le boss tombé, le sceau se déchire : l'escalier se montre nu (Thomas, 2026-11-17 : « ouvre l'étage après la
  // Fileuse » : la toile restait dessinée et l'escalier paraissait fermé).
  const open = !game.bossActor();
  const dx = Math.sign(b.seal.x - b.chest.x);
  const dy = Math.sign(b.seal.y - b.chest.y);
  // Le dessin descend vers le bas : on le tourne d'un quart de tour vers la droite, la gauche, ou d'un demi-tour.
  const key = `${b.kind}:${open ? "open" : "sealed"}:${dx},${dy}`;
  const hit = sealedCache.get(key);
  if (hit) return hit;
  const src = ESCALIERS_CHAMPI.down;
  const at = (x: number, y: number): string =>
    dx > 0 ? src[x][15 - y] : dx < 0 ? src[15 - x][y] : dy < 0 ? src[15 - y][15 - x] : src[y][x];
  // Le Carillon (étage 10) : pas une toile d'araignée mais un RIDEAU DE MYCÉLIUM (Thomas, 2026-11-17 : « quelque
  // chose en lien avec les champignons ») : filaments pâles qui pendent et des points qui luisent.
  const web = open ? null : b.kind === "carillon" ? MYCELIUM_SEAL : SALLES.sealedStairs;
  const rows: string[] = [];
  for (let y = 0; y < 16; y++) {
    let row = "";
    for (let x = 0; x < 16; x++) {
      const w = web ? web.rows[y][x] : ".";
      row += w === "a" || w === "c" || w === "d" ? w : at(x, y);
    }
    rows.push(row);
  }
  const art = { rows, palette: web ? { ...ESCALIERS_CHAMPI_PALETTE, a: web.palette.a, c: web.palette.c, d: web.palette.d } : { ...ESCALIERS_CHAMPI_PALETTE } };
  sealedCache.set(key, art);
  return art;
}

/** "#rrggbb" + opacité → "rgba(…)". */
function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}
