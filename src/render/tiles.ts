import { EXPO } from "./sprites/expo";
import { ENIGME } from "./sprites/enigme";
import { ARENE } from "./sprites/arene";
import { TRAINARDS2 } from "./sprites/trainards2";
import { Game } from "../core/game";
import { FERME } from "./sprites/ferme";
import { Tile } from "../world/map";
import { AUTEL, AUTEL_PALETTE } from "./sprites/autel";
import { DECOR, DECOR_PALETTE } from "./sprites/decor";
import { SECRET } from "./sprites/secret";
import { CHAMPI_SALLES } from "./sprites/champiSalles";
import { CHAMPI } from "./sprites/champi";
import { ESCALIERS_CHAMPI, ESCALIERS_CHAMPI_PALETTE } from "./sprites/escaliersChampi";

/** Le coffre d'acier : les bois du coffre passent à l'acier, les bandes au fer sombre. */
const STEEL_PALETTE: Record<string, string> = { ...DECOR_PALETTE, B: "#7f88a6", b: "#4e5570", T: "#a4abc8", t: "#5e6680", S: "#2a2e40" };
/** Coffre d'argent des salles à énigme (Thomas, 2026-11-21) : bois sombre, ferrures d'argent clair. */
const SILVER_PALETTE: Record<string, string> = { ...DECOR_PALETTE, C: "#9aa4b6", D: "#c8d0dc", c: "#e6ecf4", S: "#ffffff", G: "#e6ecf4", g: "#9aa4b6" };
/** Le coffre doré de la fin du boss (Thomas, 2026-11-14) : bois et bandes passent à l'or. */
const GOLD_PALETTE: Record<string, string> = { ...DECOR_PALETTE, B: "#e0b040", b: "#a87818", T: "#ffe08a", t: "#c89a2a", S: "#6a4a10" };
import { ESCALIERS, ESCALIERS_PALETTE, STAIRS_STYLE } from "./sprites/escaliers";
import { groundImage } from "./ground";
import { ossGroundImage, ossWallImage } from "./ossuaire";
import { OSSUAIRE } from "./sprites/ossuaire";
import { wallImage } from "./walls";
import { DORTOIR } from "./sprites/dortoir";
import { TRAINARDS } from "./sprites/trainards";
import { FURNITURE_KINDS, isFlat } from "../data/themedRooms";
import { SALLES } from "./sprites/salles";
import { ATELIERS } from "./sprites/atelier";
import { BOSS } from "./sprites/boss";

/**
 * Dessin des cases de la carte (sol, murs en briques, colonnes, portes, escaliers, coffres, fontaine), sans ombre
 * ni lumière. Le renderer garde chaque case dessinée en mémoire et ne la redessine que si elle change.
 */
export const COLORS = {
  background: "#0c0b12",
  mortar: "#3c3f55",
  floor: "#4b4560",
  sensed: "rgba(75,69,96,0.3)",
  stairs: "#e0b040",
  door: "#8a5a2b",
  doorEdge: "#5a3817",
  lock: "#e0b040",
  hero: "#5fd38d",
  heroEdge: "#1d5c3a",
  path: "rgba(255,255,255,0.35)",
  hpBack: "#3a1520",
  hpFill: "#e05060",
};

/** Nombre pseudo-aléatoire entre 0 et 1, toujours le même pour les mêmes entrées (décor uniquement). */
export function noise(a: number, b: number, c: number): number {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ossuaire : objets posés à plat sur plusieurs cases, peints avec le sol comme les tapis. */
const OSS_FLAT = new Set(["skelCouche", "skelRampant", "skelMorceaux", "fosseGrille", "urneBrisee"]);

export class TilePainter {
  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly tile: number,
    /** Image d'un dessin en pixels (lignes de lettres + palette), gardée en mémoire par le renderer. */
    private readonly sprite: (rows: readonly string[], palette: Record<string, string>) => HTMLCanvasElement,
  ) {}

  /** Le dessin d'une case : sol, mur, colonne, porte, escalier, coffre… (sans ombre ni lumière). */
  paintCell(game: Game, t: Tile, x: number, y: number, sx: number, sy: number): void {
    // Section 4, le Gouffre : le vide, et les passerelles au-dessus.
    if (t === Tile.Chasm) return this.drawChasm(game, x, y, sx, sy);
    if (t === Tile.Bridge) return this.drawBridge(game, x, y, sx, sy);
    // Colonne : dessinée comme un bloc de mur (voir `walls.ts`).
    const wall = t === Tile.Wall || t === Tile.Pillar;
    if (wall) this.drawWall(game, x, y, sx, sy);
    else {
      this.drawFloor(game, x, y, sx, sy);
      this.drawRugs(game, x, y, sx, sy);
    }
    this.drawFeature(game, t, x, y, sx, sy);
  }

  /**
   * LE VIDE (section 4) : noir profond, une brume bleutée qui monte du fond par endroits, de rares poussières ; au bord
   * d'un îlot, la roche plonge (une lèvre de pierre en haut de la case, côté sol).
   */
  drawChasm(game: Game, x: number, y: number, sx: number, sy: number): void {
    const { ctx, tile } = this;
    const u = tile / 16;
    ctx.fillStyle = "#06060c";
    ctx.fillRect(sx, sy, tile, tile);
    const n = noise(x, y, 41);
    ctx.fillStyle = `rgba(90,110,150,${(0.05 + 0.08 * n).toFixed(3)})`;
    ctx.fillRect(sx, sy + tile * (0.3 + 0.3 * noise(x, y, 7)), tile, tile * 0.25);
    if (noise(x, y, 13) > 0.7) {
      ctx.fillStyle = "rgba(160,180,220,0.35)";
      ctx.fillRect(Math.round(sx + 3 * u + 8 * u * noise(x, y, 3)), Math.round(sy + 4 * u + 8 * u * noise(x, y, 5)), Math.ceil(u), Math.ceil(u));
    }
    // La paroi de l'îlot au-dessus : la roche tombe dans le noir.
    const above = game.map.get(x, y - 1);
    if (above === Tile.Floor || above === Tile.Gravel || above === Tile.Water || above === Tile.Furniture || above === Tile.StairsDown || above === Tile.StairsUp || above === Tile.Chest) {
      ctx.fillStyle = "#3a3440";
      ctx.fillRect(sx, sy, tile, 5 * u);
      ctx.fillStyle = "#26222c";
      ctx.fillRect(sx, sy + 5 * u, tile, 3 * u);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = "#4e4856";
        ctx.fillRect(Math.round(sx + (i * 4 + 1) * u + 2 * u * noise(x, i, 9)), sy + u, Math.ceil(2 * u), Math.ceil(u));
      }
    }
  }

  /**
   * PASSERELLE (section 4) : le vide dessous, des planches en travers du chemin, deux cordages tendus le long des bords
   * qui donnent sur le vide (pas aux TROUÉES, où la corde pend, rompue) ; une planche POURRIE est plus sombre, fendue.
   */
  drawBridge(game: Game, x: number, y: number, sx: number, sy: number): void {
    const { ctx, tile } = this;
    const u = tile / 16;
    this.drawChasm(game, x, y, sx, sy);
    const open = (dx: number, dy: number) => {
      const t = game.map.get(x + dx, y + dy);
      return t !== Tile.Chasm && t !== Tile.Wall;
    };
    // Sens des planches : en travers d'un chemin horizontal (planches verticales) ou vertical (horizontales).
    const horizontal = (open(-1, 0) || open(1, 0)) && !(open(0, -1) || open(0, 1));
    const rotten = game.rottenPlank(x, y);
    const wood = rotten ? ["#4a3420", "#3a2818", "#2a1c10"] : ["#8a6a3a", "#6a4a2a", "#4a3420"];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = wood[i % 2];
      if (horizontal) ctx.fillRect(sx + i * 4 * u, sy + 2 * u, 3.5 * u, 12 * u);
      else ctx.fillRect(sx + 2 * u, sy + i * 4 * u, 12 * u, 3.5 * u);
    }
    ctx.fillStyle = wood[2];
    if (horizontal) {
      ctx.fillRect(sx, sy + 2 * u, tile, u);
      ctx.fillRect(sx, sy + 13 * u, tile, u);
    } else {
      ctx.fillRect(sx + 2 * u, sy, u, tile);
      ctx.fillRect(sx + 13 * u, sy, u, tile);
    }
    if (rotten) {
      ctx.fillStyle = "#120d08";
      if (horizontal) ctx.fillRect(sx + 6 * u, sy + 4 * u, u, 8 * u);
      else ctx.fillRect(sx + 4 * u, sy + 6 * u, 8 * u, u);
    }
    // Cordages : sur chaque bord qui donne sur le vide.
    const gap = game.railGap(x, y);
    const rope = (x0: number, y0: number, w: number, h: number) => {
      ctx.fillStyle = "#c8a870";
      ctx.fillRect(sx + x0 * u, sy + y0 * u, w * u, h * u);
      ctx.fillStyle = "#8a6a3a";
      if (w > h) ctx.fillRect(sx + x0 * u, sy + (y0 + h) * u, w * u, u * 0.6);
      else ctx.fillRect(sx + (x0 + w) * u, sy + y0 * u, u * 0.6, h * u);
    };
    const edges: [number, number, () => void][] = [
      [0, -1, () => rope(0, 1, 16, 1)],
      [0, 1, () => rope(0, 14, 16, 1)],
      [-1, 0, () => rope(1, 0, 1, 16)],
      [1, 0, () => rope(14, 0, 1, 16)],
    ];
    for (const [dx, dy, draw] of edges) {
      if (game.map.get(x + dx, y + dy) !== Tile.Chasm) continue;
      if (gap) {
        // Trouée : la corde rompue pend, deux bouts effilochés.
        ctx.fillStyle = "#c8a870";
        if (dy !== 0) {
          ctx.fillRect(sx, sy + (dy < 0 ? 1 : 14) * u, 4 * u, u);
          ctx.fillRect(sx + 12 * u, sy + (dy < 0 ? 1 : 14) * u, 4 * u, u);
          ctx.fillRect(sx + 3 * u, sy + (dy < 0 ? 2 : 15) * u, u, 3 * u);
        } else {
          ctx.fillRect(sx + (dx < 0 ? 1 : 14) * u, sy, u, 4 * u);
          ctx.fillRect(sx + (dx < 0 ? 1 : 14) * u, sy + 12 * u, u, 4 * u);
        }
        continue;
      }
      draw();
    }
    // Poteaux aux coins quand les deux bords sont sur le vide.
    ctx.fillStyle = "#5a3a1c";
    if (game.map.get(x, y - 1) === Tile.Chasm && game.map.get(x - 1, y) === Tile.Chasm) ctx.fillRect(sx, sy, 3 * u, 3 * u);
  }

  /**
   * La part de tapis qui tombe sur cette case, et les toiles d'araignée (une case, dans un coin) : dessinées avec le sol,
   * elles prennent la même ombre et la même lumière.
   */
  drawRugs(game: Game, x: number, y: number, sx: number, sy: number): void {
    const { ctx, tile } = this;
    const u = tile / 16;
    for (const f of game.furnitureList()) {
      if (isFlat(f.kind) && !f.kind.startsWith("rug") && !OSS_FLAT.has(f.kind) && f.kind !== "dalleGeant") {
        // Une case : toile d'araignée, rigole, évacuation, morceau de tapis de velours.
        if (f.x !== x || f.y !== y) continue;
        const web = TRAINARDS[f.kind] ?? SALLES[f.kind] ?? ATELIERS[f.kind] ?? BOSS[f.kind] ?? FERME[f.kind] ?? SECRET[f.kind] ?? CHAMPI_SALLES[f.kind] ?? TRAINARDS2[f.kind] ?? ENIGME[f.kind] ?? ARENE[f.kind];
        if (!web) continue;
        const smooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.sprite(web.rows, web.palette), sx, sy, 16 * u, 16 * u);
        ctx.imageSmoothingEnabled = smooth;
        continue;
      }
      if (!f.kind.startsWith("rug") && !OSS_FLAT.has(f.kind) && f.kind !== "dalleGeant") continue;
      const def = FURNITURE_KINDS[f.kind];
      const art = DORTOIR[f.kind] ?? EXPO[f.kind] ?? OSSUAIRE[f.kind] ?? ENIGME[f.kind];
      const w = art.rows[0].length;
      const h = art.rows.length;
      const px = (f.x + def.w / 2) * 16 - w / 2;
      const py = (f.y + def.h / 2) * 16 - h / 2;
      if (px >= (x + 1) * 16 || px + w <= x * 16 || py >= (y + 1) * 16 || py + h <= y * 16) continue;
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.sprite(art.rows, art.palette), sx + (px - x * 16) * u, sy + (py - y * 16) * u, w * u, h * u);
      ctx.imageSmoothingEnabled = smooth;
    }
  }

  /**
   * Sol B (planche `art/sols_v1.png`, validée le 2026-11-11) : dalles qu'une terre poussiéreuse recouvre par plaques,
   * dessinées pixel par pixel ; gravier et flaques par-dessus (`render/ground.ts`). Toujours le même dessin pour une case.
   */
  drawFloor(game: Game, x: number, y: number, sx: number, sy: number): void {
    const { ctx, tile } = this;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const style = game.floorStyle(x, y);
    // Section 3, l'Ossuaire : dalles en losange, pierres tombales, brume (`render/ossuaire.ts`).
    const ground = style === "ossuaire" ? ossGroundImage(game.map, x, y, game.ossTombsNear(x, y)) : groundImage(game.map, x, y, game.motifs(), style, (cx, cy) => game.earthAt(cx, cy), game.mossBurntAt(x, y));
    ctx.drawImage(ground, Math.round(sx), Math.round(sy), Math.round(tile), Math.round(tile));
    ctx.imageSmoothingEnabled = smooth;
    // Pièce secrète (Thomas, 2026-11-14 : « assombris les cases, ajoute un dégradé ») : plus sombre à mesure qu'on
    // s'enfonce depuis l'entrée ; le dégradé court d'une case à l'autre sans marche.
    const shade = game.secretShade(x, y);
    if (shade) {
      const [x0, y0, x1, y1] = shade.dir.x > 0 ? [sx, sy, sx + tile, sy] : shade.dir.x < 0 ? [sx + tile, sy, sx, sy] : shade.dir.y > 0 ? [sx, sy, sx, sy + tile] : [sx, sy + tile, sx, sy];
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(8, 6, 12, ${shade.from})`);
      g.addColorStop(1, `rgba(8, 6, 12, ${shade.to})`);
      ctx.fillStyle = g;
      ctx.fillRect(Math.round(sx), Math.round(sy), Math.round(tile), Math.round(tile));
    }
  }

  /**
   * Mur v3 (planche `art/murs_v3.png`, validée le 2026-11-12) : dessin en pixels calculé sur tout le mur (`render/walls.ts`) :
   * briques qui chevauchent les cases, assises croisées aux angles, T et X, pierres de harpe aux extrémités, mousse.
   */
  drawWall(game: Game, mx: number, my: number, screenX: number, screenY: number): void {
    const { ctx, tile } = this;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const look = game.wallLookAt(mx, my);
    // Section 3, l'Ossuaire : murs de craie, alcôves d'ossuaire et plaques funéraires (`render/ossuaire.ts`).
    const img = look === "ossuaire" ? ossWallImage(game.map, mx, my, (cx, cy) => game.ossWallDecor(cx, cy)) : wallImage(game.map, mx, my, look, (cx, cy) => game.earthAt(cx, cy) === "E" || game.earthAt(cx, cy) === "B", (cx, cy) => game.breachAt(cx, cy));
    ctx.drawImage(img, Math.round(screenX), Math.round(screenY), Math.round(tile), Math.round(tile));
    ctx.imageSmoothingEnabled = smooth;
  }

  /**
   * Porte : battant de planches cerclé de fer entre deux montants de pierre, avec anneau de poignée ou cadenas
   * doré. Il n'y a qu'un seul dessin : dans un mur vertical, la case entière est pivotée d'un quart de tour,
   * exactement comme les cases de mur qui l'entourent.
   */
  drawDoor(game: Game, t: Tile, x: number, y: number, sx: number, sy: number): void {
    const { ctx, tile } = this;
    // Murs au-dessus et en dessous : la porte est dans un pan de mur vertical.
    const vertical = !game.map.isWalkable(x, y - 1) && !game.map.isWalkable(x, y + 1);
    // Section 3, l'Ossuaire (planche art/ossuaire_objets_v2.png) : grille de fer noir, le sol se voit au travers ; dans un
    // mur vertical, vue du dessus ; dans le mur du bas d'une salle, vue de l'autre côté (la traverse en bas).
    if (game.look() === "ossuaire") {
      const base = vertical ? "grilleOssCote" : game.doorBelowRoom(x, y) ? "grilleOssBas" : "grilleOss";
      const art = OSSUAIRE[base + (t === Tile.DoorOpen ? "Open" : t === Tile.DoorLocked ? "Locked" : "")];
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.sprite(art.rows, art.palette), Math.round(sx), Math.round(sy), Math.round(tile), Math.round(tile));
      ctx.imageSmoothingEnabled = smooth;
      return;
    }
    ctx.save();
    ctx.translate(sx + tile / 2, sy + tile / 2);
    if (vertical) ctx.rotate(Math.PI / 2);
    const u = tile / 16; // le dessin est pensé sur une grille de 16 « pixels »
    // Section 2 (Thomas, 2026-11-14 : « grille rouillée ») : la porte est une grille de fer rouillé.
    if (game.look() === "champi") {
      const art = CHAMPI[t === Tile.DoorOpen ? "porteGrilleOpen" : t === Tile.DoorLocked ? "porteGrilleLocked" : "porteGrille"];
      ctx.fillStyle = "#1a1418";
      ctx.fillRect(-8 * u, -8 * u, 16 * u, 16 * u);
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.sprite(art.rows, art.palette), -8 * u, -8 * u, 16 * u, 16 * u);
      ctx.imageSmoothingEnabled = smooth;
      ctx.restore();
      return;
    }
    const px = (gx: number, gy: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect((gx - 8) * u, (gy - 8) * u, w * u + 0.5, h * u + 0.5);
    };
    // Seuil sombre, puis un montant de pierre de chaque côté, contre les murs.
    px(0, 0, 16, 16, "#2a2533");
    px(0, 0, 2, 16, "#8b90b0");
    px(14, 0, 2, 16, "#8b90b0");
    const x0 = 2;
    const y0 = 1;
    const w = 12;
    const h = 14;
    if (t === Tile.DoorOpen && game.brokenDoor(x, y)) {
      // Arrachée (2026-12-14) : plus de battant, juste un gond tordu ; les planches cassées sont au sol (taches).
      px(x0, y0 + 2, 2, 1, "#4a4e5e");
      px(x0 + 1, y0 + 3, 1, 1, "#7a7f94");
      px(x0, y0 + h - 4, 1, 2, "#4a4e5e");
    } else if (t === Tile.DoorOpen) {
      // Ouverte : le battant est rabattu contre un montant, dans le sens du passage.
      px(x0, y0, 3, h, "#8a5a2b");
      px(x0, y0, 1, h, "#b9824a");
      px(x0, y0 + 3, 3, 1, "#4a4e5e");
      px(x0, y0 + h - 4, 3, 1, "#4a4e5e");
    } else {
      // Fermée : planches et leurs joints.
      px(x0, y0, w, h, "#8a5a2b");
      for (let gx = x0; gx < x0 + w; gx += 3) px(gx, y0, 1, h, "#b9824a");
      for (let gx = x0 + 2; gx < x0 + w; gx += 3) px(gx, y0, 1, h, "#5a3817");
      // Deux ferrures et leurs rivets.
      for (const gy of [y0 + 2, y0 + h - 4]) {
        px(x0, gy, w, 2, "#4a4e5e");
        px(x0, gy, w, 1, "#7a7f94");
        for (const gx of [x0 + 1, x0 + Math.floor(w / 2), x0 + w - 2]) px(gx, gy, 1, 1, "#c3cbe0");
      }
      if (t === Tile.DoorLocked && game.counterAt(x, y)) {
        // La porte du Kobold qui compte : pas de cadenas, un petit trou dans le bois, à hauteur d'œil.
        px(7, 6, 2, 2, "#0a0806");
        px(7, 8, 2, 1, "#3a2410");
        px(10, 7, 2, 1, "#c3cbe0");
        px(10, 9, 2, 1, "#c3cbe0");
        px(10, 7, 1, 3, "#c3cbe0");
      } else if (t === Tile.DoorLocked) {
        // Cadenas doré.
        px(6, 6, 4, 1, "#f0c050");
        px(6, 6, 1, 2, "#f0c050");
        px(9, 6, 1, 2, "#f0c050");
        px(5, 8, 6, 3, "#f0c050");
        px(5, 10, 6, 1, "#a87c1c");
        px(7, 8, 2, 2, "#1c1410");
      } else {
        // Anneau de poignée.
        px(10, 7, 2, 1, "#c3cbe0");
        px(10, 9, 2, 1, "#c3cbe0");
        px(10, 7, 1, 3, "#c3cbe0");
        px(12, 8, 1, 1, "#c3cbe0");
      }
    }
    ctx.restore();
  }

  /**
   * Le côté par où l'on entre dans un escalier : la seule case voisine praticable (escalier en niche), sinon le côté
   * opposé au seul mur voisin ; sans indice, par le haut pour une descente, par le bas pour une montée (dessin d'origine).
   */
  stairsOpening(game: Game, x: number, y: number): { x: number; y: number } {
    const dirs = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
    const walk = dirs.filter((d) => game.map.isWalkable(x + d.x, y + d.y) || game.map.isDoor(x + d.x, y + d.y));
    if (walk.length === 1) return walk[0];
    const walls = dirs.filter((d) => game.map.get(x + d.x, y + d.y) === Tile.Wall);
    if (walls.length === 1) return { x: -walls[0].x, y: -walls[0].y };
    if (walls.length === 2 && walls[0].x === -walls[1].x && walls[0].y === -walls[1].y) {
      // Couloir : les marches suivent le couloir (murs à gauche et à droite : le sens d'origine ; en haut et en bas :
      // on entre par la gauche).
      if (walls[0].y !== 0) return { x: -1, y: 0 };
    }
    return game.map.get(x, y) === Tile.StairsDown ? { x: 0, y: -1 } : { x: 0, y: 1 };
  }

  /** Escalier, autel et coffre, dessinés par-dessus le sol. */
  drawFeature(game: Game, t: Tile, x: number, y: number, sx: number, sy: number): void {
    const { ctx, tile } = this;
    // Escaliers et coffres : dessins en pixels validés par Thomas (`src/render/sprites/decor.ts`).
    // Escaliers droits v3 (Thomas, 2026-11-14 : « implémente l'escalier 3, garde les autres »).
    if ((t === Tile.StairsDown || t === Tile.StairsUp) && game.look() === "ossuaire") {
      // Section 3 : marches de craie ; le dessin s'entre par le BAS (côté salle), on le tourne vers l'ouverture.
      const open = this.stairsOpening(game, x, y);
      const angle = open.y > 0 ? 0 : open.y < 0 ? Math.PI : open.x > 0 ? -Math.PI / 2 : Math.PI / 2;
      const art = OSSUAIRE[t === Tile.StairsDown ? "stairsOssDown" : "stairsOssUp"];
      const size = Math.round(tile);
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      ctx.translate(Math.round(sx) + size / 2, Math.round(sy) + size / 2);
      ctx.rotate(angle);
      ctx.drawImage(this.sprite(art.rows, art.palette), -size / 2, -size / 2, size, size);
      ctx.restore();
      ctx.imageSmoothingEnabled = smooth;
      return;
    }
    if (t === Tile.StairsDown || t === Tile.StairsUp) {
      // Section 2 (Thomas, 2026-11-15 : « refais les escaliers de la section deux ») : terre, planches, champignons.
      const champi = game.look() === "champi";
      const style = champi ? ESCALIERS_CHAMPI : ESCALIERS[STAIRS_STYLE];
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      // Sens des marches (Thomas, 2026-11-15 : « la direction des marches doit être bonne selon l'endroit ») : on entre
      // dans l'escalier par le côté ouvert (la salle, hors de la niche) ; le fond (le noir) est à l'opposé. Le dessin de
      // la descente s'entre par le haut, celui de la montée par le bas : on le tourne d'un quart de tour au besoin.
      const open = this.stairsOpening(game, x, y);
      const top = t === Tile.StairsDown ? open : { x: -open.x, y: -open.y };
      const angle = top.y < 0 ? 0 : top.y > 0 ? Math.PI : top.x > 0 ? Math.PI / 2 : -Math.PI / 2;
      const img = this.sprite(t === Tile.StairsDown ? style.down : style.up, champi ? ESCALIERS_CHAMPI_PALETTE : ESCALIERS_PALETTE);
      const size = Math.round(tile);
      if (angle === 0) ctx.drawImage(img, Math.round(sx), Math.round(sy), size, size);
      else {
        ctx.save();
        ctx.translate(Math.round(sx) + size / 2, Math.round(sy) + size / 2);
        ctx.rotate(angle);
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
      ctx.imageSmoothingEnabled = smooth;
      return;
    }
    const decor =
      t === Tile.Chest ? DECOR.chest
      : t === Tile.ChestOpen ? DECOR.chestOpen
      : null;
    if (decor) {
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      // Coffre d'acier des pièces secrètes (Thomas, 2026-11-14) : le même coffre, recoloré.
      const chestTile = t === Tile.Chest || t === Tile.ChestOpen;
      const palette = chestTile && game.goldChestAt(x, y) ? GOLD_PALETTE : chestTile && game.steelChestAt(x, y) ? STEEL_PALETTE : chestTile && game.silverChestAt(x, y) ? SILVER_PALETTE : DECOR_PALETTE;
      ctx.drawImage(this.sprite(decor, palette), Math.round(sx), Math.round(sy), Math.round(tile), Math.round(tile));
      ctx.imageSmoothingEnabled = smooth;
    } else if (t === Tile.DoorClosed || t === Tile.DoorLocked || t === Tile.DoorOpen) {
      this.drawDoor(game, t, x, y, sx, sy);
    } else if (t === Tile.Fountain || t === Tile.FountainDry) {
      // L'autel de pierre à la pomme dorée (Thomas, 2026-11-12, à la place de la fontaine) ; vide une fois croquée.
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.sprite(t === Tile.Fountain ? AUTEL.full : AUTEL.dry, AUTEL_PALETTE), Math.round(sx), Math.round(sy), Math.round(tile), Math.round(tile));
      ctx.imageSmoothingEnabled = smooth;
    }
  }
}
