import { GameMap, Point } from "./map";

/** Une source de lumière fixe (torche murale). */
export interface LightSource extends Point {
  radius: number;
  /** Direction de la salle que la torche éclaire (elle est fixée dans un mur et n'éclaire pas l'autre côté). */
  faceX: number;
  faceY: number;
  /** Une cheminée plutôt qu'une torche. Éteinte (`lit: false`), elle n'éclaire pas. */
  hearth?: boolean;
  /** Lanterne sur poteau (section 4, le Gouffre) : posée au sol, sans mur ; elle éclaire tout autour. */
  lantern?: boolean;
  lit?: boolean;
  /** Torche d'une salle à épreuve : éteinte, elle s'allume quand le héros entre dans la salle (2026-12-14). */
  trial?: boolean;
  /** La salle de la torche : elle n'éclaire qu'elle (et ses murs), jamais de l'autre côté d'un mur ou d'une porte. */
  area?: { x: number; y: number; w: number; h: number };
}

/** Vrai si rien ne bloque la vue entre deux cases (les cases de départ et d'arrivée ne comptent pas). */
export function hasLineOfSight(map: GameMap, from: Point, to: Point): boolean {
  let x = from.x;
  let y = from.y;
  const dx = Math.abs(to.x - x);
  const dy = Math.abs(to.y - y);
  const sx = x < to.x ? 1 : -1;
  const sy = y < to.y ? 1 : -1;
  let err = dx - dy;
  while (x !== to.x || y !== to.y) {
    if ((x !== from.x || y !== from.y) && map.blocksSight(x, y)) return false;
    const e2 = 2 * err;
    const stepX = e2 > -dy;
    const stepY = e2 < dx;
    // En diagonale, la vue ne se faufile pas entre deux coins de mur qui se touchent.
    if (stepX && stepY && map.blocksSight(x + sx, y) && map.blocksSight(x, y + sy)) return false;
    if (stepX) {
      err -= dy;
      x += sx;
    }
    if (stepY) {
      err += dx;
      y += sy;
    }
  }
  return true;
}

/**
 * Vue « franche » (Thomas, 2026-11-15 : « derrière un mur, sur la diagonale, le monstre me rejoint sans me voir ») : comme
 * `hasLineOfSight`, mais un pas en diagonale qui frôle un coin de mur (un seul des deux côtés bouché suffit) coupe la vue.
 * Sert à l'embuscade et à l'attaque d'opportunité : on se cache derrière un angle de mur.
 */
export function hasClearSight(map: GameMap, from: Point, to: Point): boolean {
  let x = from.x;
  let y = from.y;
  const dx = Math.abs(to.x - x);
  const dy = Math.abs(to.y - y);
  const sx = x < to.x ? 1 : -1;
  const sy = y < to.y ? 1 : -1;
  let err = dx - dy;
  while (x !== to.x || y !== to.y) {
    if ((x !== from.x || y !== from.y) && map.blocksSight(x, y)) return false;
    const e2 = 2 * err;
    const stepX = e2 > -dy;
    const stepY = e2 < dx;
    if (stepX && stepY && (map.blocksSight(x + sx, y) || map.blocksSight(x, y + sy))) return false;
    if (stepX) {
      err -= dy;
      x += sx;
    }
    if (stepY) {
      err += dx;
      y += sy;
    }
  }
  return true;
}

/** Cases traversées en ligne droite de `from` (exclu) à `to` (inclus). */
export function lineBetween(from: Point, to: Point): Point[] {
  const cells: Point[] = [];
  let x = from.x;
  let y = from.y;
  const dx = Math.abs(to.x - x);
  const dy = Math.abs(to.y - y);
  const sx = x < to.x ? 1 : -1;
  const sy = y < to.y ? 1 : -1;
  let err = dx - dy;
  while (x !== to.x || y !== to.y) {
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
    cells.push({ x, y });
  }
  return cells;
}

/**
 * Champ de vision. Une case en ligne de vue est visible si elle est proche (`nearRadius`, la lueur
 * que porte le héros) ou si elle est éclairée par une source et pas trop loin (`farRadius`).
 */
export function computeFov(
  map: GameMap,
  origin: Point,
  nearRadius: number,
  farRadius: number = nearRadius,
  light?: Float32Array,
): Uint8Array {
  const visible = new Uint8Array(map.width * map.height);
  const nearLimit = nearRadius * nearRadius + nearRadius;
  const farLimit = farRadius * farRadius + farRadius;
  for (let y = origin.y - farRadius; y <= origin.y + farRadius; y++) {
    for (let x = origin.x - farRadius; x <= origin.x + farRadius; x++) {
      if (!map.inBounds(x, y)) continue;
      const i = map.index(x, y);
      const d2 = (x - origin.x) ** 2 + (y - origin.y) ** 2;
      const near = d2 <= nearLimit;
      const litAndFar = d2 <= farLimit && light !== undefined && light[i] > 0;
      if (!near && !litAndFar) continue;
      if (hasLineOfSight(map, origin, { x, y })) visible[i] = 1;
    }
  }
  spreadToWalls(map, visible);
  return visible;
}

/**
 * Complète une carte (vision ou lumière) : un mur ou une porte qui touche une case dégagée déjà atteinte
 * l'est aussi. Sans cela, les coins des salles restent invisibles à cause de l'angle.
 */
function spreadToWalls(map: GameMap, values: Uint8Array | Float32Array): void {
  const found: [number, number][] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const v = values[map.index(x, y)];
      if (v <= 0 || map.blocksSight(x, y)) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!map.inBounds(x + dx, y + dy) || !map.blocksSight(x + dx, y + dy)) continue;
          const n = map.index(x + dx, y + dy);
          if (values[n] < v) found.push([n, v]);
        }
      }
    }
  }
  for (const [n, v] of found) values[n] = Math.max(values[n], v);
}

/** Carte d'éclairage : pour chaque case, 0 (noir) à 1 (au pied d'une torche). */
export function computeLight(map: GameMap, sources: readonly LightSource[]): Float32Array {
  const light = new Float32Array(map.width * map.height);
  for (const torch of sources) {
    if (torch.lit === false) continue; // cheminée éteinte
    // La lumière part de la case devant la torche, côté salle : elle ne traverse pas le mur qui la porte.
    const s = { x: torch.x + torch.faceX, y: torch.y + torch.faceY, radius: torch.radius };
    light[map.index(torch.x, torch.y)] = 1;
    for (let y = s.y - s.radius; y <= s.y + s.radius; y++) {
      for (let x = s.x - s.radius; x <= s.x + s.radius; x++) {
        if (!map.inBounds(x, y)) continue;
        const a = torch.area;
        if (a && (x < a.x - 1 || y < a.y - 1 || x > a.x + a.w || y > a.y + a.h)) continue;
        const d = Math.hypot(x - s.x, y - s.y);
        if (d > s.radius + 0.5 || !hasLineOfSight(map, s, { x, y })) continue;
        const i = map.index(x, y);
        light[i] = Math.max(light[i], 1 - d / (s.radius + 1));
      }
    }
  }
  spreadToWalls(map, light);
  return light;
}
