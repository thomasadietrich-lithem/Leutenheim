/** Portraits de l'encyclopédie : les vrais sprites du jeu, figés sur une image. */
import { NUIT } from "../render/sprites/nuit";
import { buildIcon } from "./icons";
import { SCHRAT, SCHRAT_PALETTE } from "../render/sprites/schrat";
import { ARAIGNEE } from "../render/sprites/araignee";
import { BOSS } from "../render/sprites/boss";
import { BAIN } from "../render/sprites/bain";
import { SOEUR_PALETTE, SOEUR_SPRITE } from "../render/sprites/soeur";
import { FERMIER } from "../render/sprites/ferme";
import { MOBS_CHAMPI } from "../render/sprites/mobsChampi";
import { MOBS_OSS } from "../render/sprites/mobsOss";
import { CARILLON, CARILLON_PALETTE } from "../render/sprites/carillon";
import { MARCHAND, MARCHAND_PALETTE } from "../render/sprites/marchand";
import { POULET, POULET_PALETTE } from "../render/sprites/poulet";
import { FIFRELIN_PALETTE, FRONDEUR_PALETTE, GLUCK_PALETTE, KRIK_PALETTE, MAESTRO_PALETTE, MORILLON_FRAMES, MORILLON_PALETTE } from "../render/renderer";
import { EXPO } from "../render/sprites/expo";
import { SECRET } from "../render/sprites/secret";
import { CHAPELLE } from "../render/sprites/chapelle";
import { PRETRESSE } from "../render/sprites/pretresse";
import { PIEGES } from "../render/sprites/pieges";
import { PIEGES_CHAMPI } from "../render/sprites/piegesChampi";
import { PIEGES_OSS } from "../render/sprites/piegesOss";
import { HERO_BASE, HERO_PALETTE } from "../render/sprites/heros";

type Pic = { rows: readonly string[]; palette: Record<string, string> };
const kobold = (palette: Record<string, string>): Pic => ({ rows: SCHRAT.idleDown[0], palette });
/** Le reflet : le héros, passé dans le tain du miroir (couleurs mêlées d'un bleu d'argent). */
const mirrored = (palette: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(palette).map(([k, c]) => {
      const n = parseInt(c.slice(1, 7), 16);
      const mix = (v: number, t: number) => Math.round(v * 0.45 + t * 0.55);
      const r = mix((n >> 16) & 255, 160);
      const g = mix((n >> 8) & 255, 196);
      const b = mix(n & 255, 232);
      return [k, `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`];
    }),
  );
const colosse = PRETRESSE.co_111;

const PORTRAITS: Record<string, Pic> = {
  "m:schrat": kobold(SCHRAT_PALETTE),
  "m:frondeur": kobold(FRONDEUR_PALETTE),
  "m:araignee": ARAIGNEE.idle0,
  "m:tisseuse": BOSS.tisseuse_idle0,
  // Le Carillon (boss de la section 2) et son battant (le bas du même dessin).
  "m:carillon": { rows: CARILLON.idle1, palette: CARILLON_PALETTE },
  "m:battant": { rows: CARILLON.idle1.slice(46, 62).map((r) => r.slice(16, 32)), palette: CARILLON_PALETTE },
  // Section 2 (planche art/mobs_champi_v1.png).
  ...Object.fromEntries(["myconide", "sporelin", "cueilleur", "envahi"].map((id) => [`m:${id}`, { rows: MOBS_CHAMPI[id].frames.idleDown0, palette: MOBS_CHAMPI[id].palette }])),
  ...Object.fromEntries(Object.keys(MOBS_OSS).map((id) => [`m:${id}`, { rows: MOBS_OSS[id].frames.idleDown0, palette: MOBS_OSS[id].palette }])),
  // Passe du 2026-12-06 : chaque fiche a son image.
  "m:reflet": { rows: HERO_BASE.humain.idleDown[0], palette: mirrored(HERO_PALETTE) },
  "m:fidele": { rows: MOBS_CHAMPI.fidele.frames.idleDown0, palette: MOBS_CHAMPI.fidele.palette },
  "m:vespere": NUIT.vespere0,
  "m:pretresse": PRETRESSE.pr_idle0,
  "m:colosse": colosse,
  "m:craneColosse": { rows: colosse.rows.slice(0, 11).map((r) => r.slice(14, 34)), palette: colosse.palette },
  "m:brasColosse": { rows: colosse.rows.slice(10, 47).map((r) => r.slice(0, 13)), palette: colosse.palette },
  // Les pièges, armés (« t:kind »).
  ...Object.fromEntries(Object.entries({ ...PIEGES, ...PIEGES_CHAMPI, ...PIEGES_OSS }).filter(([k]) => !k.includes("Sprung") && !/^gas[12]$/.test(k)).map(([k, v]) => [`t:${k === "gas0" ? "gas" : k}`, v])),
  "n:gluck": kobold(GLUCK_PALETTE),
  "n:krik": kobold(KRIK_PALETTE),
  "n:fifrelin": kobold(FIFRELIN_PALETTE),
  "n:compteur": kobold(SCHRAT_PALETTE),
  "n:soeur": { rows: SOEUR_SPRITE[0], palette: SOEUR_PALETTE },
  "n:grum": { rows: FERMIER.rows, palette: FERMIER.palette },
  "n:morillon": { rows: MORILLON_FRAMES.idleDown0, palette: MORILLON_PALETTE },
  "n:vernis": { rows: EXPO.vernis.rows, palette: EXPO.vernis.palette },
  "n:maestro": { rows: SCHRAT.idleDown[0], palette: MAESTRO_PALETTE },
  "n:plumeau": { rows: SECRET.plumeau0.rows, palette: SECRET.plumeau0.palette },
  "n:fossoyeur": NUIT.pelleCreuse0,
  "n:bandelette": NUIT.bandelette0,
  "n:boletus": NUIT.boletus0,
  "n:osselet": { rows: MOBS_OSS.conservateur.frames.idleDown0, palette: MOBS_OSS.conservateur.palette },
  "n:clavicule": { rows: CHAPELLE.clavicule0.rows, palette: CHAPELLE.clavicule0.palette },
  "n:colporteur": { rows: MARCHAND.front, palette: MARCHAND_PALETTE },
  "n:poulet": { rows: POULET.idle, palette: POULET_PALETTE },
  "n:bain": BAIN.tub0,
};

/** Le portrait d'une créature (« m:id ») ou d'un personnage (« n:id »), ou rien. */
export function portrait(key: string): SVGSVGElement | null {
  const p = PORTRAITS[key];
  return p ? buildIcon(p.rows, p.palette) : null;
}
