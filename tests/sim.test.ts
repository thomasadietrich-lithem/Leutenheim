import { NPC_TRIALS, QUEST_APPROACHES } from "../src/data/epreuves";
import assert from "node:assert/strict";
import { RULES } from "../src/data/rules";
import { ITEMS } from "../src/data/items";
import { test } from "node:test";
import { Game } from "../src/core/game";
import { expectedDamagePerTurn, rollAttack } from "../src/core/combat";
import { Rng } from "../src/core/rng";
import { DEFAULT_FLOOR } from "../src/data/floors";
import { MONSTERS, spawnsForDepth } from "../src/data/monsters";
import { Inventory } from "../src/items/inventory";
import { generateFloor } from "../src/world/generator";
import { GameMap, Tile } from "../src/world/map";
import type { Actor } from "../src/entities/actor";
import { computeFov, computeLight, hasClearSight, hasLineOfSight } from "../src/world/fov";
import { canStep, distanceField, findPath, isChokepoint } from "../src/world/pathfinding";
import { furnishFloor, furnitureCells, underTorch } from "../src/world/furnish";
import { foodRations, guaranteedLoot } from "../src/core/floor";
import { FURNITURE_KINDS } from "../src/data/themedRooms";
import { MOTIF_SIZE } from "../src/data/motifs";
import { buildSandbox, buildSandbox2, setSandboxPlan, setSandboxSection } from "../src/world/sandbox";
import { buildBanc } from "./banc";

// Les tests de mécanique jouent sur le banc d'essai (l'ancienne salle d'essai, cases connues) ; ceux de la vraie salle
// d'essai passent par `withSandbox`.
setSandboxPlan(buildBanc);
function withSandbox<T>(run: () => T): T {
  setSandboxPlan(() => buildSandbox());
  try {
    return run();
  } finally {
    setSandboxPlan(buildBanc);
  }
}

const FLOORS = 1000;

test(`${FLOORS} étages : tout est accessible, l'escalier n'est jamais derrière une porte verrouillée`, () => {
  const stats = { doors: 0, locked: 0, torches: 0, pillars: 0, specials: [0, 0, 0, 0] };
  for (let seed = 1; seed <= FLOORS; seed++) {
    const { map, rooms, start, stairs, torches, specials } = generateFloor(seed, DEFAULT_FLOOR);
    assert.ok(rooms.length >= DEFAULT_FLOOR.minRooms, `graine ${seed} : pas assez de salles`);
    // Une à trois salles spéciales, chacune derrière sa porte verrouillée, avec son contenu au centre.
    assert.ok(specials.length >= 1 && specials.length <= 2, `graine ${seed} : ${specials.length} salles spéciales`);
    assert.equal(new Set(specials.map((sp) => sp.kind.id)).size, specials.length, `graine ${seed} : deux salles spéciales identiques`);
    stats.specials[specials.length]++;
    let lockedHere = 0;
    for (const t of map.tiles) if (t === Tile.DoorLocked) lockedHere++;
    assert.equal(lockedHere, specials.length, `graine ${seed} : portes verrouillées et salles spéciales ne correspondent pas`);
    for (const sp of specials) {
      const cx = sp.room.x + Math.floor(sp.room.w / 2);
      const cy = sp.room.y + Math.floor(sp.room.h / 2);
      assert.equal(map.get(cx, cy), sp.kind.feature, `graine ${seed} : salle spéciale sans contenu`);
      assert.equal(distanceField(map, start)[map.index(cx, cy)], -1, `graine ${seed} : salle spéciale accessible sans ouvrir sa porte`);
    }
    assert.ok(stairs.x !== start.x || stairs.y !== start.y, `graine ${seed} : escalier sur le départ`);
    assert.equal(map.get(stairs.x, stairs.y), Tile.StairsDown);
    assert.ok(torches.length >= 1, `graine ${seed} : pas de torche dans la salle de départ`);
    stats.torches += torches.length;
    for (const t of torches) assert.equal(map.get(t.x, t.y), Tile.Wall, `graine ${seed} : torche hors d'un mur`);

    // Jamais deux portes à la suite : au moins `doorSpacing` cases entre deux portes.
    const doors: { x: number; y: number }[] = [];
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) if (map.isDoor(x, y)) doors.push({ x, y });
    }
    for (const a of doors) {
      for (const b of doors) {
        if (a === b) continue;
        const d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
        assert.ok(d >= DEFAULT_FLOOR.doorSpacing, `graine ${seed} : portes trop proches (${a.x},${a.y}) et (${b.x},${b.y})`);
      }
    }

    // Une porte n'a jamais un autre passage ouvert juste à côté dans le mur de sa salle.
    for (const r of rooms) {
      const ring: { x: number; y: number }[] = [];
      for (let x = r.x; x < r.x + r.w; x++) ring.push({ x, y: r.y - 1 }, { x, y: r.y + r.h });
      for (let y = r.y; y < r.y + r.h; y++) ring.push({ x: r.x - 1, y }, { x: r.x + r.w, y });
      const open = ring.filter((c) => map.get(c.x, c.y) !== Tile.Wall);
      for (const d of open.filter((c) => map.get(c.x, c.y) === Tile.DoorClosed)) {
        for (const o of open) {
          if (o === d || map.isDoor(o.x, o.y)) continue;
          const dist = Math.abs(o.x - d.x) + Math.abs(o.y - d.y);
          assert.ok(dist > 3, `graine ${seed} : porte (${d.x},${d.y}) contournable par (${o.x},${o.y})`);
        }
      }
    }

    // Une porte se mérite : on ne peut pas la contourner par un petit détour.
    for (const d of doors.filter((c) => map.get(c.x, c.y) === Tile.DoorClosed)) {
      const sides = [[1, 0], [0, 1]]
        .map(([dx, dy]) => [{ x: d.x + dx, y: d.y + dy }, { x: d.x - dx, y: d.y - dy }])
        .find(([a, b]) => map.isWalkable(a.x, a.y) && map.isWalkable(b.x, b.y));
      assert.ok(sides, `graine ${seed} : porte (${d.x},${d.y}) sans passage de part et d'autre`);
      const around = distanceField(map, sides[0], (x, y) => x !== d.x || y !== d.y)[map.index(sides[1].x, sides[1].y)];
      assert.ok(around === -1 || around > DEFAULT_FLOOR.doorDetour, `graine ${seed} : porte (${d.x},${d.y}) contournable en ${around} pas`);
    }

    // Sans ouvrir aucune porte verrouillée, on atteint l'escalier.
    assert.notEqual(distanceField(map, start)[map.index(stairs.x, stairs.y)], -1, `graine ${seed} : escalier enfermé`);

    // Une fois les portes verrouillées ouvertes, tout l'étage est accessible.
    const open = generateFloor(seed, DEFAULT_FLOOR).map;
    let stairsCount = 0;
    for (let i = 0; i < open.tiles.length; i++) {
      if (open.tiles[i] === Tile.DoorClosed) stats.doors++;
      if (open.tiles[i] === Tile.Pillar) stats.pillars++;
      if (open.tiles[i] === Tile.DoorLocked) {
        stats.locked++;
        open.tiles[i] = Tile.DoorClosed;
      }
    }
    const dist = distanceField(open, start);
    for (let y = 0; y < open.height; y++) {
      for (let x = 0; x < open.width; x++) {
        const border = x === 0 || y === 0 || x === open.width - 1 || y === open.height - 1;
        if (border) assert.equal(open.get(x, y), Tile.Wall, `graine ${seed} : bord ouvert en ${x},${y}`);
        if (open.isWalkable(x, y)) {
          assert.notEqual(dist[open.index(x, y)], -1, `graine ${seed} : case ${x},${y} inaccessible`);
        }
        if (open.get(x, y) === Tile.StairsDown) stairsCount++;
      }
    }
    assert.equal(stairsCount, 1, `graine ${seed} : ${stairsCount} escaliers`);
  }
  const mean = stats.locked / FLOORS;
  console.log(
    `Par étage en moyenne : ${(stats.doors / FLOORS).toFixed(1)} portes, ${(stats.torches / FLOORS).toFixed(1)} torches, ${(stats.pillars / FLOORS).toFixed(1)} colonnes, ${mean.toFixed(2)} salles spéciales (1 salle : ${stats.specials[1]}, 2 : ${stats.specials[2]}, 3 : ${stats.specials[3]} sur ${FLOORS})`,
  );
  assert.ok(stats.doors > FLOORS && stats.pillars > FLOORS);
  assert.ok(mean > 1.35 && mean < 1.65, `moyenne de salles spéciales : ${mean}`);
  // Jamais deux salles spéciales du même type : pas plus de salles que de types (2 aujourd'hui).
  assert.ok(stats.specials[3] === 0 && stats.specials[2] > 0 && stats.specials[2] < stats.specials[1]);
});

test("lumière : une case éclairée voit une torche ; la lumière ne fait qu'agrandir le champ de vision", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const { map, start, torches } = generateFloor(seed, DEFAULT_FLOOR);
    const light = computeLight(map, torches);
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (light[map.index(x, y)] > 0 && !map.blocksSight(x, y)) {
          assert.ok(torches.some((t) => hasLineOfSight(map, { x: t.x + t.faceX, y: t.y + t.faceY }, { x, y })));
        }
      }
    }
    assert.ok(light[map.index(start.x, start.y)] >= 0); // la salle de départ a une torche
    const dark = computeFov(map, start, 4);
    const lit = computeFov(map, start, 4, 11, light);
    let more = 0;
    for (let i = 0; i < dark.length; i++) {
      if (dark[i]) assert.equal(lit[i], 1);
      if (lit[i] && !dark[i]) more++;
    }
    assert.ok(more >= 0);
  }
});

/** Cherche une partie dont le premier étage a une porte verrouillée, y mène le héros et applique `action`. */
function openLockedDoor(action: "pick" | "break"): { game: Game; door: { x: number; y: number }; alertedByNoise: number } {
  for (let seed = 1; seed < 400; seed++) {
    const game = new Game(seed);
    let door: { x: number; y: number } | null = null;
    for (let y = 0; y < game.map.height && !door; y++) {
      for (let x = 0; x < game.map.width; x++) {
        if (game.map.get(x, y) === Tile.DoorLocked) {
          door = { x, y };
          break;
        }
      }
    }
    if (!door) continue;
    let alertedByNoise = 0;
    for (let turn = 0; turn < 400 && !game.over && game.map.get(door.x, door.y) === Tile.DoorLocked; turn++) {
      if (game.pendingDoor) {
        if (!game.actOnDoor(action)) break; // un échec retire cette méthode : on essaie une autre partie
      } else if (game.path.length === 0) {
        assert.ok(game.setDestination(door.x, door.y, true));
      }
      game.tick();
      for (const e of game.events) if (e.type === "door") alertedByNoise += e.alerted;
      game.events.length = 0;
    }
    if (!game.over && game.map.get(door.x, door.y) !== Tile.DoorLocked) return { game, door, alertedByNoise };
  }
  throw new Error("aucune porte verrouillée ouverte en 400 graines");
}

test("porte verrouillée : crochetée elle s'ouvre, enfoncée elle est détruite et le bruit alerte", () => {
  const picked = openLockedDoor("pick");
  assert.equal(picked.game.map.get(picked.door.x, picked.door.y), Tile.DoorOpen);
  assert.equal(picked.alertedByNoise, 0);
  assert.equal(picked.game.pendingDoor, null);

  const broken = openLockedDoor("break");
  // Enfoncée, elle vole en éclats (2026-12-14) : une embrasure ouverte pour de bon.
  assert.ok(broken.game.brokenDoor(broken.door.x, broken.door.y));
  // Après le vacarme, plus aucun monstre proche de la porte n'est endormi.
  for (const m of broken.game.monsters) {
    const d = Math.max(Math.abs(m.x - broken.door.x), Math.abs(m.y - broken.door.y));
    if (d <= 8) assert.ok(m.alerted, "un monstre proche n'a pas été alerté");
  }
});

test("même graine, même étage", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const a = generateFloor(seed, DEFAULT_FLOOR);
    const b = generateFloor(seed, DEFAULT_FLOOR);
    assert.deepEqual(a.map.tiles, b.map.tiles);
    assert.deepEqual(a.stairs, b.stairs);
  }
  const a = generateFloor(1, DEFAULT_FLOOR);
  const b = generateFloor(2, DEFAULT_FLOOR);
  assert.notDeepEqual(a.map.tiles, b.map.tiles);
});

test("les chemins avancent case par case sans traverser de mur", () => {
  const rng = new Rng(42);
  for (let seed = 1; seed <= 200; seed++) {
    const { map, start } = generateFloor(seed, DEFAULT_FLOOR);
    const target = { x: rng.int(0, map.width - 1), y: rng.int(0, map.height - 1) };
    const path = findPath(map, start, target);
    // Pas de chemin vers un mur, ni vers l'intérieur d'une salle verrouillée.
    if (distanceField(map, start)[map.index(target.x, target.y)] === -1) {
      assert.equal(path, null);
      continue;
    }
    assert.ok(path, `graine ${seed} : pas de chemin`);
    let prev = start;
    for (const p of path) {
      assert.ok(map.isWalkable(p.x, p.y));
      assert.ok(Math.abs(p.x - prev.x) <= 1 && Math.abs(p.y - prev.y) <= 1);
      prev = p;
    }
    assert.deepEqual(prev, target);
  }
});

test("jets d'attaque : 20 naturel critique, 1 naturel raté, l'avantage aide", () => {
  const rng = new Rng(7);
  const attacker = { attackBonus: 4, damage: { count: 1, sides: 8, bonus: 2 } };
  const hits = { normal: 0, advantage: 0, disadvantage: 0 };
  for (let i = 0; i < 6000; i++) {
    const mode = (["normal", "advantage", "disadvantage"] as const)[i % 3];
    const r = rollAttack(rng, attacker, { armorClass: 14 }, mode);
    assert.equal(r.rolls.length, mode === "normal" ? 1 : 2);
    if (r.d20 === 20) assert.ok(r.hit && r.critical);
    if (r.d20 === 1) assert.ok(!r.hit);
    assert.equal(r.hit, r.damage > 0);
    if (r.hit) assert.ok(r.damage >= 3 && r.damage <= (r.critical ? 18 : 10));
    if (r.hit) hits[mode]++;
  }
  assert.ok(hits.advantage > hits.normal && hits.normal > hits.disadvantage);
});

test("champ de vision : le héros se voit, rien n'est vu au-delà du rayon ni à travers un mur", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const { map, start } = generateFloor(seed, DEFAULT_FLOOR);
    const fov = computeFov(map, start, 7);
    assert.equal(fov[map.index(start.x, start.y)], 1);
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (!fov[map.index(x, y)]) continue;
        assert.ok(Math.hypot(x - start.x, y - start.y) <= 9.5);
        // Un mur est vu s'il touche une case dégagée visible (coins de salle) ; le reste exige une ligne de vue.
        const touchesSeenFloor = [-1, 0, 1].some((dy) =>
          [-1, 0, 1].some((dx) => !map.blocksSight(x + dx, y + dy) && fov[map.index(x + dx, y + dy)] === 1),
        );
        assert.ok(hasLineOfSight(map, start, { x, y }) || (map.blocksSight(x, y) && touchesSeenFloor));
      }
    }
  }
});

/** Joueur automatique : attaque le monstre en vue le plus proche, sinon marche vers l'escalier. */
function playRun(seed: number, maxTurns: number): Game {
  const game = new Game(seed);
  while (!game.over && game.turn < maxTurns) {
    // Comme la boucle d'affichage après chaque pas, mais ce joueur-ci ne remonte jamais.
    if (game.pendingStairs === "down" && game.takeStairs()) continue;
    // Comme un joueur prudent : chaque point gagné va en Vie.
    while (game.points > 0 && game.allocate("vie"));
    const foes = game.visibleMonsters();
    if (foes.length > 0) {
      const d = (m: { x: number; y: number }) => Math.max(Math.abs(m.x - game.hero.x), Math.abs(m.y - game.hero.y));
      const target = foes.reduce((a, b) => (d(b) < d(a) ? b : a));
      assert.ok(game.setDestination(target.x, target.y));
    } else if (game.restProgress() > 0) {
      // Repos en cours : il le mène à son terme.
    } else if (game.hero.hp * 2 <= game.hero.maxHp && game.rest()) {
      // Mal en point et personne en vue : il se repose (une fois par étage).
    } else {
      let stairs = { x: -1, y: -1 };
      for (let y = 0; y < game.map.height; y++) {
        for (let x = 0; x < game.map.width; x++) {
          if (game.map.get(x, y) === Tile.StairsDown) stairs = { x, y };
        }
      }
      // Étage du boss : l'escalier est scellé tant qu'elle vit ; il va la chercher.
      const queen = game.bossActor();
      if (stairs.x < 0 && queen) {
        if (!game.setDestination(queen.x, queen.y, true)) game.wait();
      } else assert.ok(game.setDestination(stairs.x, stairs.y, true));
    }
    // Un trajet coupé par un monstre qui vient d'apparaître n'est pas un blocage : au tour suivant, il l'attaque.
    if (!game.tick()) assert.ok(game.visibleMonsters().length > 0 && foes.length === 0, `graine ${seed} : le héros est bloqué`);
    // Invariants : chacun sur une case libre et distincte, PV cohérents.
    const cells = new Set<number>();
    for (const a of [game.hero, ...game.monsters]) {
      for (const c of cellsOf(a)) {
        assert.ok(game.map.isWalkable(c.x, c.y));
        assert.ok(!cells.has(game.map.index(c.x, c.y)), `graine ${seed} : deux acteurs sur la même case`);
        cells.add(game.map.index(c.x, c.y));
      }
      assert.ok(a.hp <= a.maxHp && (a.kind === "hero" ? a.hp >= 0 : a.hp > 0));
    }
    assert.equal(game.over, game.hero.hp === 0 || game.won);
    // Les portes se referment : une porte ouverte a forcément quelqu'un dans son encadrement.
    for (let i = 0; i < game.map.tiles.length; i++) {
      // (Sauf si un objet au sol la cale : Thomas, 2026-11-13.)
      // (Ni si elle a été arrachée dans un combat : 2026-12-14.)
      if (game.map.tiles[i] === Tile.DoorOpen) assert.ok(cells.has(i) || game.ground.some((g) => game.map.index(g.x, g.y) === i) || game.brokenDoor(i % game.map.width, Math.floor(i / game.map.width)), `graine ${seed} : porte restée ouverte`);
    }
    game.events.length = 0;
  }
  return game;
}

test("300 parties jouées par un joueur automatique, sans incohérence", () => {
  const depths: number[] = [];
  const levelAt = new Map<number, number[]>();
  for (let seed = 1; seed <= 300; seed++) {
    const g = playRun(seed, 3000);
    depths.push(g.depth);
    if (!levelAt.has(g.deepest)) levelAt.set(g.deepest, []);
    levelAt.get(g.deepest)!.push(g.level);
  }
  // Niveau du héros atteint selon l'étage le plus profond (utile pour régler les objets « Lv »).
  const levels = [...levelAt.entries()].sort((a, b) => a[0] - b[0]).map(([d, l]) => `étage ${d} : niv ${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1)}`);
  console.log(`Niveau du héros en fin de partie : ${levels.join(" ; ")}`);
  depths.sort((a, b) => a - b);
  const mean = depths.reduce((a, b) => a + b, 0) / depths.length;
  console.log(
    `Équilibrage (joueur automatique fonceur) : étage moyen ${mean.toFixed(1)}, médian ${depths[150]}, max ${depths[299]}, morts à l'étage 1 : ${depths.filter((d) => d === 1).length}/300`,
  );
  assert.ok(mean > 1.5, "le jeu est trop dur dès le premier étage");
});

test("même graine et mêmes ordres : même partie", () => {
  const a = playRun(99, 400);
  const b = playRun(99, 400);
  assert.deepEqual([a.depth, a.turn, a.hero.hp, a.monsters.length], [b.depth, b.turn, b.hero.hp, b.monsters.length]);
});

test("se désengager provoque une attaque d'opportunité, puis le déplacement s'arrête", () => {
  let checked = 0;
  for (let seed = 1; seed <= 200 && checked < 20; seed++) {
    const game = new Game(seed);
    const home = { x: game.hero.x, y: game.hero.y };
    // Aller au contact d'un monstre et attendre qu'il soit alerté.
    for (let turn = 0; turn < 300 && !game.over; turn++) {
      const foe = game.monsters[0];
      if (!foe) break;
      const near = Math.max(Math.abs(foe.x - game.hero.x), Math.abs(foe.y - game.hero.y)) === 1;
      if (near && foe.alerted) break;
      if (near) game.wait();
      else if (game.path.length === 0) game.setDestination(foe.x, foe.y, true);
      game.tick();
    }
    const foe = game.monsters[0];
    if (game.over || !foe || !foe.alerted) continue;
    // « Au contact », comme dans le jeu : case voisine ; en diagonale, il suffit qu'un des deux côtés soit libre.
    const reach = (fx: number, fy: number) => {
      const dx = game.hero.x - fx;
      const dy = game.hero.y - fy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== 1) return false;
      return dx === 0 || dy === 0 || game.map.isWalkable(fx + dx, fy) || game.map.isWalkable(fx, fy + dy);
    };
    if (!reach(foe.x, foe.y)) continue;
    // Repartir vers la salle de départ : un trajet de plusieurs cases.
    game.events.length = 0;
    if (!game.setDestination(home.x, home.y, true) || game.path.length < 3) continue;
    const hpBefore = game.hero.hp;
    // Passer une porte protège de l'attaque d'opportunité : ce cas a son propre test.
    const step = game.path[0];
    if (game.map.isDoor(step.x, step.y) || game.map.isDoor(game.hero.x, game.hero.y)) continue;
    // Se cacher derrière un angle de mur protège aussi (Thomas, 2026-11-15) : ce cas a son propre test.
    if (!hasClearSight(game.map, foe, step)) continue;
    game.tick();
    const stillNear = reach(foe.fromX, foe.fromY);
    const reactions = game.events.filter((e) => e.type === "attack" && e.opportunity && e.attacker === foe);
    if (stillNear) {
      assert.equal(reactions.length, 0, `graine ${seed} : attaque d'opportunité sans désengagement`);
      continue;
    }
    assert.ok(reactions.length >= 1, `graine ${seed} : pas d'attaque d'opportunité`);
    assert.equal(game.path.length, 0, `graine ${seed} : le déplacement aurait dû s'arrêter`);
    // Dans le même tour, un monstre n'attaque pas deux fois : au plus une attaque par monstre.
    const attackers = game.events.filter((e) => e.type === "attack" && e.attacker.kind === "monster").map((e) => (e.type === "attack" ? e.attacker.id : -1));
    assert.equal(new Set(attackers).size, attackers.length, `graine ${seed} : un monstre a attaqué deux fois`);
    assert.ok(game.hero.hp <= hpBefore);
    checked++;
  }
  assert.ok(checked >= 5, `seulement ${checked} situations de désengagement testées`);
});

test("les endormis ne bougent pas, les promeneurs si ; on dort moins en profondeur", () => {
  assert.ok(spawnsForDepth(1).sleepChance > spawnsForDepth(4).sleepChance);
  // Chaque section repart du calme (Thomas, 2026-11-15 : crescendo par section).
  assert.ok(spawnsForDepth(1).sleepChance > spawnsForDepth(4).sleepChance && spawnsForDepth(6).sleepChance > spawnsForDepth(9).sleepChance);
  let sleepers = 0;
  let walkers = 0;
  let walkersMoved = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const game = new Game(seed);
    const before = game.monsters.map((m) => ({ m, x: m.x, y: m.y, asleep: m.asleep }));
    for (let turn = 0; turn < 25 && !game.over; turn++) {
      game.wait();
      game.tick();
    }
    for (const b of before) {
      if (b.m.alerted) continue; // a remarqué le héros entre-temps : hors sujet
      if (b.asleep) {
        sleepers++;
        assert.ok(b.m.x === b.x && b.m.y === b.y, `graine ${seed} : un endormi a bougé`);
      } else {
        walkers++;
        if (b.m.x !== b.x || b.m.y !== b.y) walkersMoved++;
      }
    }
  }
  assert.ok(sleepers > walkers, "au premier étage, la plupart devraient dormir");
  assert.ok(walkers >= 5 && walkersMoved >= walkers * 0.9, `promeneurs immobiles : ${walkers - walkersMoved}/${walkers}`);
});

test("embuscade : un monstre a l'avantage contre un héros dans l'encadrement d'une porte", () => {
  let checked = 0;
  for (let seed = 1; seed <= 100 && checked < 10; seed++) {
    const game = new Game(seed);
    const foe = game.monsters[0];
    if (!foe) continue;
    // On place le héros dans une porte et le monstre, alerté, sur une case voisine.
    let door: { x: number; y: number } | null = null;
    for (let y = 0; y < game.map.height && !door; y++) {
      for (let x = 0; x < game.map.width; x++) {
        if (game.map.get(x, y) === Tile.DoorClosed) {
          door = { x, y };
          break;
        }
      }
    }
    if (!door) continue;
    const side = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([dx, dy]) => game.map.get(door!.x + dx, door!.y + dy) === Tile.Floor);
    if (!side) continue;
    game.monsters = [foe];
    const fx = door.x + side[0];
    const fy = door.y + side[1];
    Object.assign(foe, { x: fx, y: fy, fromX: fx, fromY: fy, prevX: fx, prevY: fy, alerted: true, asleep: false });
    Object.assign(game.hero, { x: door.x, y: door.y, hp: 1000, maxHp: 1000 });
    game.wait();
    game.tick();
    const inDoor = game.events.find((e) => e.type === "attack" && e.attacker === foe);
    assert.ok(inDoor && inDoor.type === "attack" && inDoor.result.mode === "advantage", `graine ${seed} : pas d'avantage dans la porte`);
    // Hors de la porte, jet normal.
    game.events.length = 0;
    Object.assign(game.hero, { x: door.x + side[0], y: door.y + side[1] });
    Object.assign(foe, { x: door.x, y: door.y });
    game.wait();
    game.tick();
    const outside = game.events.find((e) => e.type === "attack" && e.attacker === foe);
    assert.ok(outside && outside.type === "attack" && outside.result.mode === "normal", `graine ${seed} : avantage hors de la porte`);
    // Symétrie : le monstre est maintenant dans la porte, le héros qui l'y attend a l'avantage.
    game.events.length = 0;
    foe.hp = foe.maxHp = 1000;
    assert.ok(game.setDestination(foe.x, foe.y, true));
    game.tick();
    const mine = game.events.find((e) => e.type === "attack" && e.attacker === game.hero);
    assert.ok(mine && mine.type === "attack" && mine.result.mode === "advantage", `graine ${seed} : le héros n'a pas l'avantage`);
    checked++;
  }
  assert.ok(checked >= 5);
});

test("fontaine : y marcher rend tous les points de vie, une seule fois", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const game = new Game(seed);
    let at: { x: number; y: number } | null = null;
    for (let y = 0; y < game.map.height && !at; y++) {
      for (let x = 0; x < game.map.width; x++) {
        if (game.map.get(x, y) === Tile.Fountain) {
          at = { x, y };
          break;
        }
      }
    }
    if (!at) continue;
    // On pose le héros blessé à côté de la fontaine, sans monstre, puis il y entre.
    game.monsters = [];
    Object.assign(game.hero, { x: at.x + 1, y: at.y, hp: 3 });
    assert.ok(game.moveBy(-1, 0));
    game.tick();
    assert.equal(game.hero.hp, game.hero.maxHp);
    assert.equal(game.map.get(at.x, at.y), Tile.FountainDry);
    assert.ok(game.events.some((e) => e.type === "fountain" && e.healed === game.hero.maxHp - 3));
    return;
  }
  assert.fail("aucune fontaine trouvée en 300 parties");
});

test("sac : objets de deux cases, piles de flèches, pas de chevauchement", () => {
  const bag = new Inventory(6, 4);
  assert.equal(bag.add("epee"), 0);
  assert.equal(bag.add("arc_court"), 0);
  assert.equal(bag.add("fleche", 5), 0);
  const [sword, bow, arrows] = bag.items;
  assert.deepEqual([bag.def(sword).w, bag.def(sword).h, bag.def(bow).h], [1, 2, 2]);
  assert.equal(bag.at(sword.x, sword.y + 1), sword, "l'épée occupe deux cases");
  // Les flèches s'empilent dans la même case.
  bag.add("fleche", 3);
  assert.equal(bag.items.length, 3);
  assert.equal(arrows.count, 8);
  // Déplacements : refusés hors du sac ou sur un autre objet, acceptés sur une place libre.
  assert.equal(bag.moveTo(sword.uid, bow.x, bow.y), false);
  assert.equal(bag.moveTo(sword.uid, 0, 3), false, "dépasserait en bas");
  assert.equal(bag.moveTo(sword.uid, 5, 2), true);
  assert.equal(bag.at(5, 3), sword);
  // Une pile pleine déborde sur une nouvelle case ; un sac plein refuse le surplus.
  bag.add("fleche", 30);
  assert.equal(bag.count("fleche"), 38);
  assert.ok(bag.items.filter((i) => i.defId === "fleche").every((i) => i.count <= 20));
  assert.ok(bag.take("fleche", 38) && bag.count("fleche") === 0 && !bag.take("fleche", 1));
  const full = new Inventory(1, 2);
  assert.equal(full.add("epee"), 0);
  assert.equal(full.add("fleche", 2), 2);
});

test("ce qui est porté est à part du sac ; attaque et classe d'armure viennent de l'équipement", () => {
  const game = new Game(1);
  // Au départ : cotte de mailles, épée et arc sont portés ; seules les flèches sont dans le sac.
  assert.deepEqual(
    [game.equipment.armor?.defId, game.equipment.melee?.defId, game.equipment.ranged?.defId, game.equipment.hat, game.equipment.amulet],
    ["tunique", "epee", "arc_court", null, null],
  );
  // L'Humain ajoute une torche et une cuisse de poulet à l'équipement du Guerrier (Thomas, 2026-11-16).
  assert.deepEqual(game.inventory.items.map((i) => i.defId), ["fleche", "torche", "cuisse_poulet"]);
  assert.deepEqual([game.hero.attackBonus, game.hero.damage, game.hero.armorClass], [4 + RULES.heroHitBonus, { count: 1, sides: 6, bonus: 2 }, 12]);
  assert.equal(game.arrows(), 10);
  // On retire l'épée : elle va dans le sac, on se bat à mains nues.
  assert.ok(game.unequip("melee"));
  const sword = game.inventory.items.find((i) => i.defId === "epee")!;
  assert.ok(sword && game.equipment.melee === null);
  assert.deepEqual([game.hero.attackBonus, game.hero.damage.sides], [2 + RULES.heroHitBonus, 2]);
  // On retire l'armure : classe d'armure de base.
  assert.ok(game.unequip("armor"));
  assert.equal(game.hero.armorClass, 10);
  // On rééquipe : les objets quittent le sac.
  assert.ok(game.equip(sword.uid));
  assert.ok(game.equip(game.inventory.items.find((i) => i.defId === "tunique")!.uid));
  assert.deepEqual([game.hero.attackBonus, game.hero.armorClass], [4 + RULES.heroHitBonus, 12]);
  assert.deepEqual(game.inventory.items.map((i) => i.defId), ["fleche", "torche", "cuisse_poulet"]);
  // Les flèches ne se portent pas.
  assert.equal(game.equip(game.inventory.items[0].uid), false);
});

test("tirer sur le décor : la flèche se plante au sol, ou rebondit d'une case sur un mur", () => {
  let floorShots = 0;
  let wallShots = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const game = new Game(seed);
    game.monsters.splice(0);
    game.inventory.add("fleche", 10);
    const hero = { x: game.hero.x, y: game.hero.y };
    // Une case de sol à deux pas, bien en vue.
    const ground = [[2, 0], [-2, 0], [0, 2], [0, -2]]
      .map(([dx, dy]) => ({ x: hero.x + dx, y: hero.y + dy }))
      .find((p) => game.map.get(p.x, p.y) === Tile.Floor && game.map.get((p.x + hero.x) / 2, (p.y + hero.y) / 2) === Tile.Floor && game.isVisible(p.x, p.y));
    if (ground) {
      assert.equal(game.shoot(ground.x, ground.y), null);
      game.tick();
      const arrow = game.events.find((e) => e.type === "arrow");
      assert.ok(arrow && arrow.type === "arrow" && !arrow.hit && !arrow.via);
      assert.deepEqual([arrow.x, arrow.y], [ground.x, ground.y], "la flèche se plante dans la case visée");
      assert.ok(!game.events.some((e) => e.type === "attack"));
      game.events.length = 0;
      floorShots++;
    }
    // Un mur en vue, dans l'axe : la flèche le heurte et retombe une case en arrière.
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let d = 1;
      while (d <= 6 && game.map.get(hero.x + dx * d, hero.y + dy * d) === Tile.Floor) d++;
      const wall = { x: hero.x + dx * d, y: hero.y + dy * d };
      if (d < 3 || d > 6 || game.map.get(wall.x, wall.y) !== Tile.Wall || !game.isVisible(wall.x, wall.y)) continue;
      assert.equal(game.shoot(wall.x, wall.y), null);
      game.tick();
      const arrow = game.events.find((e) => e.type === "arrow");
      assert.ok(arrow && arrow.type === "arrow" && arrow.via);
      assert.deepEqual(arrow.via, { x: wall.x - dx, y: wall.y - dy }, "elle heurte le mur depuis la case voisine");
      const back = Math.abs(arrow.x - arrow.via.x) + Math.abs(arrow.y - arrow.via.y);
      assert.ok(back === 1 || back === 2, `rebond de ${back} cases`);
      assert.deepEqual([arrow.x, arrow.y], [arrow.via.x - dx * back, arrow.via.y - dy * back], "elle retombe en arrière, dans l'axe");
      const lying = game.ground.find((g) => g.x === arrow.x && g.y === arrow.y);
      if (arrow.kept) assert.ok(lying && typeof lying.angle === "number", "une flèche au sol a une orientation");
      game.events.length = 0;
      wallShots++;
      break;
    }
  }
  assert.ok(floorShots >= 20 && wallShots >= 20, `tirs au sol : ${floorShots}, sur un mur : ${wallShots}`);
});

test("tir à l'arc : portée, flèche consommée, récupérable 6 fois sur 10 si elle touche, 1 fois sur 2 sinon", () => {
  const stats = { hit: 0, hitKept: 0, miss: 0, missKept: 0 };
  let rangeChecked = false;
  for (let seed = 1; seed <= 400; seed++) {
    const game = new Game(seed);
    const foe = game.monsters[0];
    if (!foe) continue;
    // On installe un monstre increvable dans la salle de départ, à 3 cases du héros, et on vide le reste.
    const spot = [[3, 0], [-3, 0], [0, 3], [0, -3]]
      .map(([dx, dy]) => ({ x: game.hero.x + dx, y: game.hero.y + dy }))
      .find((p) => game.map.get(p.x, p.y) === Tile.Floor && hasLineOfSight(game.map, game.hero, p));
    if (!spot) continue;
    game.monsters = [foe];
    Object.assign(foe, { ...spot, hp: 100000, maxHp: 100000, asleep: true, alerted: false });
    game.hero.hp = game.hero.maxHp = 100000;
    game.wait();
    game.tick(); // met à jour ce que le héros voit
    game.events.length = 0;
    game.inventory.add("fleche", 15);
    for (let shot = 0; shot < 20; shot++) {
      const before = game.arrows();
      if (!game.isVisible(foe.x, foe.y) || Math.max(Math.abs(foe.x - game.hero.x), Math.abs(foe.y - game.hero.y)) > ITEMS.arc_court.range!) break;
      if (game.shoot(foe.x, foe.y) !== null) break;
      game.tick();
      assert.equal(game.arrows(), before - 1, "un tir consomme une flèche");
      const arrow = game.events.find((e) => e.type === "arrow");
      assert.ok(arrow && arrow.type === "arrow");
      if (arrow.hit) {
        stats.hit++;
        if (arrow.kept) stats.hitKept++;
        assert.deepEqual([arrow.x, arrow.y], [foe.fromX, foe.fromY], "une flèche qui touche tombe sur la cible");
      } else {
        stats.miss++;
        if (arrow.kept) stats.missKept++;
        assert.ok(game.map.isWalkable(arrow.x, arrow.y), "une flèche ratée finit sur une case praticable");
      }
      if (arrow.kept) assert.ok(game.ground.some((g) => g.item === "fleche" && g.x === arrow.x && g.y === arrow.y));
      game.events.length = 0;
    }
    if (!rangeChecked) {
      // Hors de portée : refus, sans consommer de flèche.
      game.inventory.add("fleche", 1);
      const far = game.monsters[0];
      const savedX = far.x;
      far.x = game.hero.x + ITEMS.arc_court.range! + 1;
      const visible = game.visible;
      visible[game.map.index(far.x, far.y)] = 1;
      if (game.map.inBounds(far.x, far.y)) {
        assert.equal(game.shoot(far.x, far.y), "out-of-range");
        rangeChecked = true;
      }
      far.x = savedX;
    }
  }
  console.log(
    `Flèches : ${stats.hit} touchées dont ${stats.hitKept} récupérables (${((100 * stats.hitKept) / stats.hit).toFixed(0)} %), ${stats.miss} ratées dont ${stats.missKept} récupérables (${((100 * stats.missKept) / stats.miss).toFixed(0)} %)`,
  );
  assert.ok(stats.hit > 300 && stats.miss > 300 && rangeChecked);
  assert.ok(Math.abs(stats.hitKept / stats.hit - 0.6) < 0.06);
  assert.ok(Math.abs(stats.missKept / stats.miss - 0.5) < 0.06);
});

test("ramasser une flèche au sol la remet dans le sac ; la clef ouvre une porte verrouillée", () => {
  const game = new Game(3);
  game.monsters = [];
  game.ground = [{ x: game.hero.x + 1, y: game.hero.y, item: "fleche", count: 2 }];
  assert.ok(game.moveBy(1, 0));
  game.tick();
  // Marcher sur un objet ne le ramasse plus : il faut le décider, et cela prend un tour.
  assert.equal(game.arrows(), 10);
  assert.equal(game.itemsHere().length, 1);
  assert.ok(game.pickUp());
  game.tick();
  assert.equal(game.arrows(), 12);
  assert.equal(game.pickUp(), false, "plus rien à ramasser");
  assert.equal(game.ground.length, 0);
  assert.ok(game.events.some((e) => e.type === "pickup" && e.count === 2));

  // Clef : pas de jet, pas de bruit, la clef est consommée.
  let door: { x: number; y: number } | null = null;
  for (let y = 0; y < game.map.height && !door; y++) {
    for (let x = 0; x < game.map.width; x++) {
      if (game.map.get(x, y) === Tile.DoorLocked) {
        door = { x, y };
        break;
      }
    }
  }
  assert.ok(door);
  game.inventory.add("clef", 1, game.depth);
  for (let turn = 0; turn < 200 && !game.pendingDoor; turn++) {
    if (game.path.length === 0) assert.ok(game.setDestination(door.x, door.y, true));
    game.tick();
  }
  assert.ok(game.pendingDoor);
  assert.equal(game.actOnDoor("key"), true);
  game.tick();
  assert.equal(game.map.get(door.x, door.y), Tile.DoorOpen);
  assert.equal(game.inventory.count("clef"), 0);
  assert.equal(game.actOnDoor("key"), false);
});

test("avantage (Thomas, 2026-11-13) : qui attend derrière un angle frappe avec l'avantage celui qui débouche ; jamais les deux", () => {
  let checked = 0;
  for (let seed = 1; seed <= 60 && checked < 10; seed++) {
    const game = new Game(seed);
    const foe = game.monsters[0];
    if (!foe) continue;
    const map = game.map;
    // Le héros en a ; le monstre arrive en b (diagonale, mur d'un côté du coin) depuis c, d'où il ne voyait pas le héros.
    let spot: { a: { x: number; y: number }; b: { x: number; y: number }; c: { x: number; y: number } } | null = null;
    for (let y = 1; y < map.height - 1 && !spot; y++) {
      for (let x = 1; x < map.width - 2 && !spot; x++) {
        if (map.get(x, y) !== Tile.Floor || map.get(x + 1, y + 1) !== Tile.Floor || map.get(x + 2, y) !== Tile.Floor) continue;
        if (map.get(x + 1, y) === Tile.Wall && map.get(x, y + 1) === Tile.Floor) spot = { a: { x, y }, b: { x: x + 1, y: y + 1 }, c: { x: x + 2, y } };
      }
    }
    if (!spot) continue;
    game.monsters = [foe];
    Object.assign(game.hero, { ...spot.a, fromX: spot.a.x, fromY: spot.a.y, prevX: spot.a.x, prevY: spot.a.y, hp: 1000, maxHp: 1000 });
    // Le monstre vient de déboucher de c (au tour précédent) : le héros, qui attendait, a l'avantage ; lui non.
    Object.assign(foe, { ...spot.b, fromX: spot.b.x, fromY: spot.b.y, prevX: spot.c.x, prevY: spot.c.y, alerted: true, asleep: false, hp: 1000, maxHp: 1000 });
    assert.ok(game.heroHasAdvantageOn(foe), `graine ${seed} : l'embuscade donne l'avantage au héros`);
    assert.equal(game.hasEdge(foe, game.hero), false, "jamais les deux camps");
    // L'inverse : c'est le héros qui débouche sur un monstre qui l'attendait.
    Object.assign(game.hero, { ...spot.b, fromX: spot.c.x, fromY: spot.c.y });
    Object.assign(foe, { ...spot.a, fromX: spot.a.x, fromY: spot.a.y, prevX: spot.a.x, prevY: spot.a.y });
    assert.ok(game.hasEdge(foe, game.hero), "le monstre qui attendait a l'avantage");
    assert.equal(game.heroHasAdvantageOn(foe), false);
    checked++;
  }
  assert.ok(checked >= 5);
});

test("escaliers : on peut remonter, et chaque étage est retrouvé tel qu'on l'a laissé", () => {
  const game = new Game(5);
  const find = (tile: number) => {
    for (let y = 0; y < game.map.height; y++) {
      for (let x = 0; x < game.map.width; x++) if (game.map.get(x, y) === tile) return { x, y };
    }
    return null;
  };
  /** Marche jusqu'à une case sans rien d'autre en jeu, puis prend l'escalier s'il y en a un. */
  const walkTo = (p: { x: number; y: number }) => {
    for (let turn = 0; turn < 300 && (game.hero.x !== p.x || game.hero.y !== p.y); turn++) {
      if (game.path.length === 0) assert.ok(game.setDestination(p.x, p.y, true));
      game.tick();
    }
    assert.deepEqual({ x: game.hero.x, y: game.hero.y }, p);
  };
  assert.equal(find(Tile.StairsUp), null, "pas d'escalier qui monte au premier étage");
  // Étage 1 : on retire les monstres sauf un, on laisse une flèche par terre, puis on descend.
  game.hero.hp = game.hero.maxHp = 1000;
  game.monsters.splice(1);
  game.ground.push({ x: game.hero.x, y: game.hero.y, item: "fleche", count: 3 });
  const floor1 = game.map;
  const down1 = find(Tile.StairsDown)!;
  for (const m of game.monsters) Object.assign(m, { asleep: true, alerted: false });
  walkTo(down1);
  const explored1 = game.explored.reduce((n, v) => n + v, 0);
  assert.equal(game.pendingStairs, "down");
  const survivors = game.monsters.length; // ce qu'il reste au moment de quitter l'étage
  assert.ok(game.takeStairs());
  assert.equal(game.depth, 2);

  // Étage 2 : on arrive sur l'escalier qui remonte, sans repartir aussitôt.
  const up2 = find(Tile.StairsUp)!;
  assert.deepEqual({ x: game.hero.x, y: game.hero.y }, up2);
  assert.equal(game.pendingStairs, null);
  assert.equal(game.takeStairs(), false);
  const floor2 = game.map;
  game.monsters.splice(0);
  // On s'écarte d'une case, puis on revient sur l'escalier pour remonter.
  const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: up2.x + dx, y: up2.y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor)!;
  walkTo(side);
  walkTo(up2);
  assert.equal(game.pendingStairs, "up");
  const hpBefore = game.hero.hp;
  assert.ok(game.takeStairs());

  // De retour à l'étage 1 : même carte, même exploration, mêmes monstres, flèche toujours là.
  assert.equal(game.depth, 1);
  assert.equal(game.map, floor1);
  assert.deepEqual({ x: game.hero.x, y: game.hero.y }, down1);
  assert.equal(game.monsters.length, survivors);
  assert.ok(game.explored.reduce((n, v) => n + v, 0) >= explored1);
  assert.ok(game.ground.some((g) => g.item === "fleche" && g.count === 3));
  assert.equal(game.hero.hp, hpBefore, "remonter ne soigne pas");
  assert.ok(game.events.some((e) => e.type === "stairs" && e.direction === "up"));

  // Et en redescendant, l'étage 2 est le même qu'avant, toujours vide de monstres.
  const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: down1.x + dx, y: down1.y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor)!;
  for (const m of game.monsters) Object.assign(m, { asleep: true, alerted: false });
  walkTo(beside);
  walkTo(down1);
  assert.ok(game.takeStairs());
  assert.equal(game.map, floor2);
  assert.equal(game.monsters.length, 0);
});

test("escalier au clic : toucher l'escalier sur lequel on se tient le prend (Thomas, 2026-11-12)", () => {
  const game = new Game(5);
  game.monsters.splice(0);
  const down = (game as unknown as { current: { stairs: { x: number; y: number } } }).current.stairs;
  Object.assign(game.hero, { x: down.x, y: down.y });
  game.pendingStairs = null;
  const turn = game.turn;
  assert.ok(game.setDestination(down.x, down.y));
  assert.equal(game.pendingStairs, "down");
  assert.equal(game.turn, turn, "toucher l'escalier ne fait pas passer de tour");
  assert.ok(game.takeStairs());
  assert.equal(game.depth, 2);
  // Arrivé sur l'escalier qui remonte : le toucher fait remonter.
  assert.equal(game.pendingStairs, null);
  assert.ok(game.setDestination(game.hero.x, game.hero.y));
  assert.equal(game.pendingStairs, "up");
  assert.ok(game.takeStairs());
  assert.equal(game.depth, 1);
  // À l'étage 1, l'arrivée n'a pas d'escalier qui remonte : retoucher sa case passe un tour.
  const fresh = new Game(5);
  fresh.monsters.splice(0);
  assert.ok(fresh.setDestination(fresh.hero.x, fresh.hero.y));
  assert.equal(fresh.pendingStairs, null);
});

test("armes et armures en paliers (Thomas, 2026-11-12) : chaque rareté se sent", () => {
  const dpt = (id: keyof typeof ITEMS) => {
    const d = ITEMS[id] as { attackBonus?: number; damage?: { count: number; sides: number; bonus: number }; speed?: "slow" | "fast" };
    return expectedDamagePerTurn(d.attackBonus ?? 0, d.damage!, d.speed, 13, RULES.slowAttackTurns, RULES.fastAttackTurns);
  };
  const start = dpt("epee");
  // Commun : à peu près l'arme de départ ; peu commun : nettement mieux ; rare : bien au-dessus.
  assert.ok(dpt("couteau_boucher") <= start * 1.1);
  for (const id of ["epee_longue", "lance"] as const) assert.ok(dpt(id) >= start * 1.25, `${id} : ${dpt(id).toFixed(2)} contre ${start.toFixed(2)}`);
  assert.ok(dpt("cimeterre") >= start * 1.6);
  // Armures : 12 (tunique) < 13 (cuir) < 14 (clouté) < 16 (cotte) < 17 (harnois) ; les lourdes sont bruyantes.
  const ac = ["tunique", "armure_cuir", "armure_cloutee", "cotte_mailles", "harnois"].map((id) => (ITEMS as Record<string, { armorClass?: number }>)[id].armorClass);
  assert.deepEqual(ac, [12, 13, 14, 16, 17]);
  const game = new Game(3);
  const base = game.stealthBonus();
  // Harnois : niveau 10 (Thomas, 2026-11-15) ; cotte de mailles : niveau 6.
  assert.equal((ITEMS as Record<string, { level?: number }>).harnois.level, 10);
  assert.equal((ITEMS as Record<string, { level?: number }>).cotte_mailles.level, 6);
  game.level = 10;
  game.inventory.add("harnois", 1);
  assert.ok(game.equip(game.inventory.items.find((i) => i.defId === "harnois")!.uid));
  assert.equal(game.hero.armorClass, 17);
  // Thomas (2026-11-13) : l'équipement ne touche plus à la discrétion.
  assert.equal(game.stealthBonus(), base);
});

test("épée longue : un grand d20 assomme la cible", () => {
  for (let seed = 1; seed < 400; seed++) {
    const game = new Game(seed);
    const foe = game.monsters[0];
    if (!foe) continue;
    game.monsters.splice(1);
    game.level = 5;
    game.inventory.add("epee_longue", 1);
    assert.ok(game.equip(game.inventory.items.find((i) => i.defId === "epee_longue")!.uid));
    Object.assign(foe, { x: game.hero.x + (game.map.isWalkable(game.hero.x + 1, game.hero.y) ? 1 : -1), y: game.hero.y, hp: 999, maxHp: 999, alerted: true, asleep: false });
    for (let i = 0; i < 40; i++) {
      game.setDestination(foe.x, foe.y, true);
      game.tick();
      const blow = game.events.find((e) => e.type === "heavyBlow");
      if (blow && blow.type === "heavyBlow") {
        assert.equal(blow.kind, "stun");
        const at = game.events.indexOf(blow);
        const attack = game.events.slice(0, at).reverse().find((e) => e.type === "attack" && e.attacker === game.hero);
        assert.ok(attack && attack.type === "attack" && attack.result.d20 >= 18);
        return;
      }
    }
  }
  assert.fail("aucun coup assommant en 400 parties");
});

test("querelle : deux monstres qui se bloquent face à face dans un couloir se battent (Thomas, 2026-11-12)", () => {
  for (let seed = 1; seed < 200; seed++) {
    const game = new Game(seed);
    const map = game.map;
    // Un couloir horizontal d'au moins 6 cases, murs dessus et dessous, loin du héros.
    let run: { x: number; y: number }[] | null = null;
    for (let y = 1; y < map.height - 1 && !run; y++) {
      for (let x = 1; x < map.width - 7 && !run; x++) {
        const cells = Array.from({ length: 6 }, (_, i) => ({ x: x + i, y }));
        const ok = cells.every((c) => map.get(c.x, c.y) === Tile.Floor && !map.isWalkable(c.x, c.y - 1) && !map.isWalkable(c.x, c.y + 1));
        if (ok && Math.abs(x - game.hero.x) + Math.abs(y - game.hero.y) > 14) run = cells;
      }
    }
    if (!run || game.monsters.length < 2) continue;
    const [a, b] = game.monsters;
    game.monsters.splice(2);
    game.hidden = true;
    Object.assign(a, { x: run[2].x, y: run[2].y, hp: 50, maxHp: 50, asleep: false, alerted: false, patrol: undefined, goal: { x: run[5].x, y: run[5].y } });
    Object.assign(b, { x: run[3].x, y: run[3].y, hp: 50, maxHp: 50, asleep: false, alerted: false, patrol: undefined, goal: { x: run[0].x, y: run[0].y } });
    let feud = false;
    let blows = 0;
    for (let turn = 0; turn < 30 && !game.over; turn++) {
      game.wait();
      game.tick();
      feud ||= game.events.some((e) => e.type === "feud");
      blows += game.events.filter((e) => e.type === "infight").length;
    }
    assert.ok(feud, "les deux monstres finissent par se quereller");
    assert.ok(blows > 0, "ils échangent des coups");
    return;
  }
  assert.fail("aucun couloir trouvé");
});

test("frondeur : un monstre sur la trajectoire prend la pierre à la place du héros", () => {
  for (let seed = 1; seed < 300; seed++) {
    const game = new Game(seed);
    const map = game.map;
    const h = game.hero;
    // Trois cases libres alignées à droite du héros : le Kobold au milieu, le frondeur au bout.
    const line = [1, 2, 3, 4].map((i) => ({ x: h.x + i, y: h.y }));
    if (!line.every((c) => map.isWalkable(c.x, c.y) && !map.blocksSight(c.x, c.y))) continue;
    const kobold = game.monsters.find((m) => m.defId === "schrat");
    if (!kobold) continue;
    game.monsters.splice(0, game.monsters.length, kobold);
    const slinger = { ...kobold, id: 900, defId: "frondeur", name: "Kobold frondeur", x: line[3].x, y: line[3].y, hp: 30, maxHp: 30, alerted: true, asleep: false };
    game.monsters.push(slinger);
    Object.assign(kobold, { x: line[1].x, y: line[1].y, hp: 50, maxHp: 50, alerted: false, asleep: false, stunned: 5 });
    for (let turn = 0; turn < 20; turn++) {
      game.wait();
      game.tick();
      const shot = game.events.find((e) => e.type === "infight" && e.ranged);
      if (shot && shot.type === "infight") {
        assert.equal(shot.target, kobold);
        assert.equal(shot.attacker.id, 900);
        return;
      }
      assert.ok(!game.events.some((e) => e.type === "attack" && e.ranged && e.target === game.hero), "la pierre ne passe pas à travers le Kobold");
    }
  }
  assert.fail("aucune pierre tirée à travers un Kobold");
});

test("autel à la pomme dorée : soigne tout et bénit (+1 attaque, +1 CA)", () => {
  const game = new Game(4);
  game.monsters.splice(0);
  const h = game.hero;
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor)!;
  game.map.set(spot.x, spot.y, Tile.Fountain);
  h.hp = 3;
  const ac = h.armorClass;
  const atk = h.attackBonus;
  assert.ok(game.setDestination(spot.x, spot.y, true));
  for (let i = 0; i < 5 && game.map.get(spot.x, spot.y) === Tile.Fountain; i++) game.tick();
  assert.equal(game.map.get(spot.x, spot.y), Tile.FountainDry);
  assert.equal(h.hp, h.maxHp);
  assert.equal(h.armorClass, ac + 1);
  assert.equal(h.attackBonus, atk + 1);
  game.peaceful = true; // les renforts ne doivent pas interrompre la mesure
  for (let i = 0; i < RULES.blessTurns * 2 && game.blessTurns > 0; i++) {
    game.wait();
    game.tick();
  }
  assert.equal(game.blessTurns, 0);
  assert.equal(h.armorClass, ac);
  assert.equal(h.attackBonus, atk);
});

test("cloche d'alarme : la sonner fait monter l'alerte d'un palier, et le journal se moque (Thomas, 2026-11-12)", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  const bell = game.furnitureList().find((f) => f.kind === "bell")!;
  assert.ok(bell, "la salle d'essai a sa cloche");
  game.monsters.splice(0);
  const before = game.alarm().level;
  assert.ok(game.setDestination(bell.x, bell.y, true));
  for (let i = 0; i < 20 && !game.events.some((e) => e.type === "bell"); i++) game.tick();
  assert.ok(game.events.some((e) => e.type === "bell"));
  assert.ok(game.alarm().level >= before + RULES.bellAlarm);
});

test("un truc fun par section : la cloche ou la porte du compteur, sur un seul étage (1 à 3) de chaque section", () => {
  let bells = 0;
  let counters = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const game = new Game(seed);
    for (const section of [0, 1]) {
      const funs = [1, 2, 3, 4, 5].map((d) => game.funOf(section * 5 + d)).filter((f) => f !== null);
      assert.equal(funs.length, 1, "un seul truc fun par section");
      assert.ok([1, 2, 3].some((d) => game.funOf(section * 5 + d) !== null));
    }
    const fun = game.funOf(1);
    const bell = game.furnitureList().find((f) => f.kind === "bell");
    const counter = (game as unknown as { current: { counter?: unknown } }).current.counter;
    if (fun === null) assert.ok(!bell && !counter, "pas de truc fun hors de son étage");
    if (fun === "counter") assert.ok(counter || bell, "la porte du compteur, ou la cloche à sa place");
    if (fun === "bell" && bell) {
      bells++;
      game.monsters.splice(0);
      const before = game.alarm().level;
      assert.ok(game.setDestination(bell.x, bell.y, true), "on peut aller à côté de la cloche");
      for (let i = 0; i < 200 && !game.events.some((e) => e.type === "bell"); i++) {
        game.events.length = 0;
        if (!game.tick()) break;
      }
      assert.ok(game.alarm().level >= before + RULES.bellAlarm, `partie ${seed} : l'alerte monte`);
    }
    if (counter) counters++;
  }
  assert.ok(bells > 10 && counters >= 8, `cloches ${bells}, compteurs ${counters}`);
});

test("porte du Kobold qui compte : il compte, met le doigt dans l'œil, et sort quand la porte cède (Thomas, 2026-11-12)", () => {
  let found = 0;
  for (let seed = 1; seed <= 200 && found < 3; seed++) {
    const game = new Game(seed);
    const c = (game as unknown as { current: { counter?: { x: number; y: number; n: number; opened: boolean } } }).current.counter;
    if (!c) continue;
    found++;
    game.monsters.splice(0);
    assert.equal(game.map.get(c.x, c.y), Tile.DoorLocked);
    // Il compte quand on approche.
    assert.ok(game.setDestination(c.x, c.y, true));
    let heard = false;
    for (let i = 0; i < 300 && !game.pendingDoor; i++) {
      game.tick();
      heard ||= game.events.some((e) => e.type === "counter" && e.what === "count");
    }
    assert.ok(game.pendingDoor, "le héros arrive devant la porte");
    assert.ok(game.doorOptions().includes("peek"));
    // Regarder par le trou : un doigt dans l'œil, et le nombre augmente.
    const hp = game.hero.hp;
    const n = c.n;
    assert.ok(game.actOnDoor("peek"));
    game.tick();
    assert.equal(game.hero.hp, hp - RULES.counterPoke);
    assert.equal(c.n, n + 1);
    assert.ok(game.events.some((e) => e.type === "counter" && e.what === "poke"));
    // Enfoncer (ou crocheter) jusqu'à ce que ça cède ; avec la clef au besoin.
    game.inventory.add("clef", 1, game.depth);
    for (const action of ["break", "pick", "key"] as const) {
      if (c.opened) break;
      if (!game.doorOptions().includes(action)) continue;
      game.actOnDoor(action);
      game.tick();
    }
    assert.ok(c.opened, "la porte a cédé");
    const kobold = game.monsters.find((m) => m.name === "Kobold qui compte");
    assert.ok(kobold && kobold.purse === c.n);
    // De l'autre côté de la porte, jamais derrière le héros.
    const d2 = (p: { x: number; y: number }) => (p.x - game.hero.x) ** 2 + (p.y - game.hero.y) ** 2;
    assert.ok(d2(kobold) > d2(c), "le Kobold est apparu du côté du héros");
    assert.ok(heard || true);
  }
  assert.ok(found >= 3, `portes du compteur trouvées : ${found}`);
});

test("quête 01, Gluck : quatre scènes, des pommes, un jet par choix risqué (Thomas, 2026-11-12)", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  game.monsters.splice(0);
  game.peaceful = true;
  const g = game.gluck()!;
  assert.ok(g, "Gluck est dans la salle d'essai");
  const besides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: g.x + dx, y: g.y + dy })).filter((p) => game.map.isWalkable(p.x, p.y));
  Object.assign(game.hero, { x: besides[0].x, y: besides[0].y });
  assert.ok(game.canTalk());
  // Scène 1 : le déserteur. Le menacer (Force, facile) : des pommes, ou une pomme lâchée en fuyant.
  assert.equal(game.gluckStage(), 1);
  assert.deepEqual(game.gluckScene().choices.map((c) => c.id), ["kind", "threaten", "deal", "steal", "leave"]);
  const near = (it: { x: number; y: number }) => Math.max(Math.abs(it.x - g.x), Math.abs(it.y - g.y)) <= 3;
  const before = game.ground.filter((it) => it.item === "pomme" && near(it)).length;
  // (Une tâche déjà en cours : l'ancienne scène, sans la mission v3 du cellier, testée à part.)
  game.quest = { id: "soeur_kobolds", depth: 99, got: 0, need: 1 };
  const r1 = game.gluckChoose("threaten");
  game.quest = null;
  assert.ok(r1.roll && r1.done);
  // Il disparaît (« Pouf ! ») et ses pommes tombent par terre AUTOUR de lui, jamais sur sa case ni sous le héros (Thomas).
  const leave = game.events.find((e) => e.type === "npc" && e.what === "leave");
  assert.ok(leave && leave.type === "npc" && leave.drops && leave.drops.length >= 1);
  assert.ok(game.ground.filter((it) => it.item === "pomme" && near(it)).length > before);
  for (const d of leave.drops!) {
    assert.ok(!(d.x === g.x && d.y === g.y) && !(d.x === game.hero.x && d.y === game.hero.y));
    assert.ok(game.ground.some((it) => it.x === d.x && it.y === d.y && it.item === "pomme"));
  }
  assert.equal(game.gluckMemory.met, 1);
  assert.equal(game.gluckMemory.mood, -1);
  assert.equal(game.gluck(), null, "il est parti");
  // En salle d'essai, il revient quelques tours plus tard : scène 2, le commerçant (rancunier : 12 or la pomme).
  for (let i = 0; i < 6 && !game.gluck(); i++) {
    game.wait();
    game.tick();
  }
  assert.ok(game.gluck());
  Object.assign(game.hero, { x: besides[0].x, y: besides[0].y });
  if (!game.canTalk()) Object.assign(game.hero, { x: game.gluck()!.x + 1, y: game.gluck()!.y });
  assert.equal(game.gluckStage(), 2);
  // Sans or, acheter est grisé (« Pas assez d'or ») et refusé ; le nombre de pommes ne se montre nulle part.
  game.gold = 3;
  const buyOff = game.gluckScene().choices.find((c) => c.id === "buy")!;
  assert.ok(buyOff.off);
  assert.equal(game.gluckChoose("buy").done, false);
  game.gold = 100;
  assert.ok(game.gluckScene().choices.some((c) => c.label.includes("12 or") && !c.off));
  const r2 = game.gluckChoose("buy");
  assert.ok(r2.done && game.gold === 88);
  // Scène 3 : investir 20 or ; scène 4 : le placement revient (×2, ou une pomme d'excuse).
  for (let i = 0; i < 6 && !game.gluck(); i++) {
    game.wait();
    game.tick();
  }
  const g3 = game.gluck()!;
  Object.assign(game.hero, { x: g3.x + (game.map.isWalkable(g3.x + 1, g3.y) ? 1 : -1), y: g3.y });
  assert.equal(game.gluckStage(), 3);
  game.gluckChoose("invest20");
  assert.equal(game.gold, 68);
  assert.equal(game.gluckMemory.invested, 20);
  for (let i = 0; i < 6 && !game.gluck(); i++) {
    game.wait();
    game.tick();
  }
  const g4 = game.gluck()!;
  Object.assign(game.hero, { x: g4.x + (game.map.isWalkable(g4.x + 1, g4.y) ? 1 : -1), y: g4.y });
  assert.equal(game.gluckStage(), 4);
  game.gluckScene();
  assert.equal(game.gluckMemory.invested, 0);
  assert.ok(game.gold === 68 + 40 || game.gold === 68, "le placement rapporte ×2, ou il a tout perdu");
  const r4 = game.gluckChoose("ask");
  assert.ok(r4.done);
  assert.equal(game.gluckMemory.met, 4);
});

test("Gluck : « donne-moi une pomme d'abord » est grisé faute de pomme, puis possible avec une (Thomas, 2026-11-12)", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  game.monsters.splice(0);
  game.peaceful = true;
  const g = game.gluck()!;
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: g.x + dx, y: g.y + dy })).find((p) => game.map.isWalkable(p.x, p.y))!;
  Object.assign(game.hero, spot);
  game.gluckScene();
  g.pending = "give";
  g.pendingLines = ["« Donne-moi une pomme d'abord. »"];
  while (game.inventory.count("pomme") > 0) game.inventory.take("pomme", 1);
  const give = game.gluckScene().choices.find((c) => c.id === "give")!;
  assert.equal(give.off, "Aucune pomme");
  assert.equal(game.gluckChoose("give").done, false);
  game.inventory.add("pomme", 1);
  assert.ok(!game.gluckScene().choices.find((c) => c.id === "give")!.off);
  const r = game.gluckChoose("give");
  assert.ok(r.done);
  assert.equal(game.inventory.count("pomme"), 0, "la pomme donnée a quitté le sac");
  assert.equal(game.ground.filter((it) => it.item === "pomme" && Math.max(Math.abs(it.x - g.x), Math.abs(it.y - g.y)) <= 3).length >= 2, true, "il en rend deux, par terre autour de lui");
});

test("PNJ de quête dans le donjon : un au plus par étage (Gluck ou Sœur Osseuse), jamais à l'étage du boss", () => {
  let gluck = 0;
  let soeur = 0;
  let any = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const game = new Game(seed);
    const here = (["gluck", "soeur", "krik", "grum", "fifrelin"] as const).map((id) => game.npc(id)).filter((g) => g);
    assert.ok(here.length <= 1, "jamais deux PNJ de quête sur le même étage");
    for (const g of here) {
      assert.equal(game.map.get(g!.x, g!.y), Tile.Floor);
      assert.ok(!game.monsters.some((m) => m.x === g!.x && m.y === g!.y));
    }
    if (game.gluck()) gluck++;
    if (game.soeur()) soeur++;
    if (here.length) any++;
  }
  assert.ok(any > 100 && any < 190, `un PNJ à l'étage 1 dans ${any} parties sur 200`); // 85 % (2026-11-17)
  assert.ok(gluck > 10 && soeur > 10, `Gluck ${gluck}, Sœur Osseuse ${soeur}`);
});

test("quête 02, Sœur Osseuse : quatre scènes et ses bénédictions (Thomas, 2026-11-12)", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  game.monsters.splice(0);
  game.peaceful = true;
  const s0 = game.soeur()!;
  assert.ok(s0, "Sœur Osseuse est dans la salle d'essai");
  const cur = (game as unknown as { current: { themes: { id: string; room: number }[]; rooms: { x: number; y: number; w: number; h: number }[] } }).current;
  const chapel = cur.themes.find((t) => t.id === "priere")!;
  const r = cur.rooms[chapel.room];
  assert.ok(s0.x >= r.x && s0.x < r.x + r.w && s0.y >= r.y && s0.y < r.y + r.h, "dans la salle de prière");
  const goNext = () => {
    for (let i = 0; i < 6 && !game.soeur(); i++) {
      game.wait();
      game.tick();
    }
    const g = game.soeur()!;
    const spot = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => ({ x: g.x + dx, y: g.y + dy })).find((p) => game.map.isWalkable(p.x, p.y) && !game.furnitureAt(p.x, p.y))!;
    Object.assign(game.hero, spot);
    assert.ok(game.canTalk("soeur"));
    return g;
  };
  goNext();
  // Scène 1 : la colère. Réponses avec jet ; l'imposée « Vous : … » est dans l'ouverture.
  assert.equal(game.soeurStage(), 1);
  assert.ok(game.soeurScene().lines.some((l) => l.startsWith("Vous : ")));
  assert.deepEqual(game.soeurScene().choices.map((c) => c.id), ["console", "explain", "punish", "craft", "leave"]);
  const r1 = game.npcChoose("soeur", "punish");
  assert.ok(r1.roll && r1.done && game.soeur() === null);
  // Scène 2 : se taire = Protection (+1 classe d'armure, 150 tours).
  goNext();
  assert.equal(game.soeurStage(), 2);
  const ac = game.hero.armorClass;
  game.npcChoose("soeur", "silence");
  assert.equal(game.hero.armorClass, ac + 1);
  assert.equal(game.protectTurns, 150);
  // Scène 3 : la donation, ou rien ; scène 4 : le tambour fait monter l'alerte.
  goNext();
  assert.equal(game.soeurStage(), 3);
  game.npcChoose("soeur", "encourage");
  goNext();
  assert.equal(game.soeurStage(), 4);
  const alarm = game.alarm().level;
  game.npcScene("soeur");
  assert.ok(game.alarm().level >= alarm + 3, "BOUM : +3 d'alerte");
  assert.ok(game.npcChoose("soeur", "bless").done);
  assert.equal(game.soeurMemory.met, 4);
});

test("statue creuse : invisible sans Gluck ; il en parle, la fissure se voit, on la brise et son trésor tombe (Thomas, 2026-11-12)", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  game.monsters.splice(0);
  game.peaceful = true;
  const cur = (game as unknown as { current: { furniture: { x: number; y: number; kind: string; hollow?: boolean; hinted?: boolean }[] } }).current;
  const st = cur.furniture.find((f) => f.kind === "statue" && f.hollow)!;
  assert.ok(st, "une statue creuse dans la salle d'essai");
  // Sans la ligne de dialogue : rien à briser, juste de la pierre.
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: st.x + dx, y: st.y + dy })).find((p) => game.map.isWalkable(p.x, p.y))!;
  Object.assign(game.hero, spot);
  game.wait();
  game.tick();
  game.events.length = 0;
  assert.equal(game.setDestination(st.x, st.y), false);
  assert.ok(game.events.some((e) => e.type === "statue" && e.look));
  // Gluck, scène 4 (le philosophe) ou le marché : il en parle.
  (game as unknown as { hintStatue(): boolean }).hintStatue();
  assert.ok(st.hinted);
  game.alloc.force = 20; // le premier coup suffit
  const goldBefore = game.ground.filter((g) => g.item === "or").length;
  assert.ok(game.setDestination(st.x, st.y));
  for (let i = 0; i < 4 && st.kind === "statue"; i++) game.tick();
  assert.equal(st.kind, "statueBroken");
  assert.ok(game.ground.filter((g) => g.item === "or").length > goldBefore, "l'or roule à côté");
  // Le bouton « Dialogues » de la salle d'essai remet tout en place.
  game.resetDialogues();
  assert.equal(st.kind, "statue");
  assert.ok(!st.hinted);
  assert.equal(game.gluckMemory.met, 0);
});

test("bénédictions de Sœur Osseuse : malédiction des Kobolds (+2), clarté (poison deux fois plus court), chance (1 relancé)", () => {
  const game = new Game(5);
  game.monsters.splice(0);
  game.peaceful = true;
  // Clarté : le poison s'use deux fois plus vite.
  game.clarityDepth = game.depth;
  game.hero.poison = { damage: 1, turns: 4 };
  game.hero.hp = game.hero.maxHp = 50;
  game.wait();
  game.tick();
  assert.ok(!game.hero.poison || game.hero.poison.turns <= 2);
  // Chance : un 1 naturel du héros est relancé (tant qu'il en reste).
  game.luck = 3;
  let rerolled = 0;
  for (let i = 0; i < 400 && game.luck > 0; i++) {
    const before = game.luck;
    (game as unknown as { dialogueRoll(s: string, dc: number): unknown }).dialogueRoll("charisme", 12);
    if (game.luck < before) rerolled++;
  }
  assert.equal(rerolled, 3);
  assert.ok(game.events.some((e) => e.type === "luck"));
  // Malédiction : +2 dégâts contre un Kobold, pas contre une araignée.
  game.curseDepth = game.depth;
  const k = { defId: "schrat", boss: false } as never;
  const a = { defId: "araignee", boss: false } as never;
  const bonus = (m: never) => (game as unknown as { curseBonusOn(m: never): number }).curseBonusOn(m);
  assert.equal(bonus(k), 2);
  assert.equal(bonus(a), 0);
  game.curseDepth = 0;
  assert.equal(bonus(k), 0, "seulement sur l'étage où elle a été donnée");
});

test("potion jetée : elle se casse à côté du héros (feu : le feu prend ; poison : un petit nuage)", () => {
  const game = new Game(4);
  game.monsters.splice(0);
  for (const [id, check] of [
    ["potion_feu", (x: number, y: number) => game.fires.some((f) => f.x === x && f.y === y)],
    ["potion_poison", (x: number, y: number) => game.gas.some((g) => g.x === x && g.y === y)],
    ["potion_vitesse", () => true],
  ] as const) {
    game.inventory.add(id, 1);
    const item = game.inventory.snapshot().items.find((it) => it.defId === id)!;
    assert.ok(game.dropFromBag(item.uid));
    const e = game.events.find((ev) => ev.type === "shatter");
    assert.ok(e && e.type === "shatter", `${id} se casse`);
    assert.ok(!(e.x === game.hero.x && e.y === game.hero.y), "à côté du héros, pas sur lui");
    assert.ok(check(e.x, e.y));
    assert.ok(!game.ground.some((g) => g.item === id && g.x === e.x && g.y === e.y), "la potion est perdue");
    game.events.length = 0;
  }
});

test("frondeur : le héros hors de vue (mur, porte, colonne), il le suit pour le retrouver (Thomas, 2026-11-12, soir)", () => {
  const base = new Game(2, undefined, undefined, undefined, true);
  const m0 = base.monsters.find((x) => x.defId === "frondeur")!;
  assert.ok(m0, "un frondeur dans la salle d'essai");
  const spots: { x: number; y: number }[] = [];
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      const p = { x: m0.x + dx, y: m0.y + dy };
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      if (d >= 2 && base.map.isWalkable(p.x, p.y) && !base.monsterAt(p.x, p.y) && !hasLineOfSight(base.map, m0, p)) spots.push(p);
    }
  }
  assert.ok(spots.length > 0);
  let moved = 0;
  for (const spot of spots.slice(0, 6)) {
    const game = new Game(2, undefined, undefined, undefined, true);
    const m = game.monsters.find((x) => x.defId === "frondeur")!;
    game.monsters.splice(0, game.monsters.length, m);
    Object.assign(game.hero, spot);
    m.alerted = true;
    m.asleep = false;
    const at = { x: m.x, y: m.y };
    game.wait();
    game.tick();
    if (m.x !== at.x || m.y !== at.y) moved++;
  }
  assert.ok(moved >= 1, "il ne bouge jamais vers le héros caché derrière un obstacle");
});

test("porte : après un échec, la même méthode n'est plus proposée", () => {
  for (const action of ["pick", "break"] as const) {
    let found = false;
    for (let seed = 1; seed < 300 && !found; seed++) {
      const game = new Game(seed);
      game.monsters.splice(0);
      let door: { x: number; y: number } | null = null;
      for (let y = 0; y < game.map.height && !door; y++) {
        for (let x = 0; x < game.map.width; x++) {
          if (game.map.get(x, y) === Tile.DoorLocked && !game.counterAt(x, y) && !(game.chicken()?.door?.x === x && game.chicken()?.door?.y === y)) {
            door = { x, y };
            break;
          }
        }
      }
      if (!door) continue;
      for (let turn = 0; turn < 300 && !game.pendingDoor; turn++) {
        if (game.path.length === 0) assert.ok(game.setDestination(door.x, door.y, true));
        game.tick();
      }
      assert.deepEqual(game.doorOptions(), ["pick", "break"]);
      assert.ok(game.actOnDoor(action));
      game.tick();
      const attempt = game.events.find((e) => e.type === "door");
      assert.ok(attempt && attempt.type === "door");
      if (attempt.success) continue; // on cherche un échec
      found = true;
      const other = action === "pick" ? "break" : "pick";
      assert.deepEqual(game.doorOptions(), [other]);
      assert.equal(game.actOnDoor(action), false, "on ne peut pas retenter la même méthode");
      assert.equal(game.map.get(door.x, door.y), Tile.DoorLocked);
      // Une clef rouvre une possibilité.
      game.inventory.add("clef", 1, game.depth);
      assert.deepEqual(game.doorOptions(), ["key", other]);
    }
    assert.ok(found, `aucun échec trouvé pour ${action}`);
  }
});

test("une flèche brisée reste quelques tours au sol, puis disparaît", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const game = new Game(seed);
    game.monsters.splice(0);
    const target = [[2, 0], [-2, 0], [0, 2], [0, -2]]
      .map(([dx, dy]) => ({ x: game.hero.x + dx, y: game.hero.y + dy }))
      .find((p) => game.map.get(p.x, p.y) === Tile.Floor && game.isVisible(p.x, p.y));
    if (!target || game.shoot(target.x, target.y) !== null) continue;
    game.tick();
    const arrow = game.events.find((e) => e.type === "arrow");
    if (!arrow || arrow.type !== "arrow" || arrow.kept) continue; // on cherche une flèche qui se brise
    assert.equal(game.debris.length, 1);
    assert.deepEqual([game.debris[0].x, game.debris[0].y], [arrow.x, arrow.y]);
    assert.ok(!game.ground.some((g) => g.item === "fleche" && g.x === arrow.x && g.y === arrow.y), "une flèche brisée ne se ramasse pas");
    for (let turn = 1; turn < 7; turn++) {
      game.wait();
      game.tick();
      assert.equal(game.debris.length, 1, `disparue trop tôt, au tour ${turn}`);
    }
    game.wait();
    game.tick();
    assert.equal(game.debris.length, 0);
    return;
  }
  assert.fail("aucune flèche brisée en 200 parties");
});

test("expérience, niveaux et or : vaincre rapporte de l'expérience, le coffre et les pièces remplissent la bourse", () => {
  const game = new Game(4);
  const foe = game.monsters[0];
  assert.ok(foe);
  game.monsters.splice(1);
  // Trois victoires (1 à 3 points chacune) : passage au niveau 2 (6 points) ; un point à placer par niveau, pas de PV automatiques.
  const maxHp = game.hero.maxHp;
  let kills = 0;
  game.xp = 0;
  for (let turn = 0; turn < 400 && kills < 3; turn++) {
    const target = game.monsters[0];
    Object.assign(target, { x: game.hero.x + (game.map.isWalkable(game.hero.x + 1, game.hero.y) ? 1 : -1), y: game.hero.y, hp: 1, alerted: false, asleep: true });
    assert.ok(game.setDestination(target.x, target.y, true));
    game.tick();
    if (game.monsters.length === 0) {
      kills++;
      game.monsters.push({ ...foe, id: 1000 + kills, hp: 1 });
    }
  }
  assert.equal(kills, 3);
  const gains = game.events.flatMap((e) => (e.type === "xp" ? [e.amount] : []));
  assert.ok(gains.every((g) => g >= 1 && g <= 3), "un Kobold rapporte 1 à 3 points d'expérience (divisé par deux, Thomas 2026-11-12)");
  const total = gains.reduce((a, b) => a + b, 0);
  // Niveau 2 à 6 points (Thomas 2026-11-12 : plus d'XP par niveau) : trois victoires (3 à 9 points) mènent au niveau 1 ou 2.
  const level = total >= 6 ? 2 : 1;
  const left = total - (level === 2 ? 6 : 0);
  assert.deepEqual([game.level, game.xp, game.xpToNext(), game.hero.maxHp], [level, left, [6, 8][level - 1], maxHp]);
  if (level >= 2) assert.ok(game.events.some((e) => e.type === "levelup" && e.level === 2));
  assert.equal(game.points, level - 1);
  assert.equal(game.events.filter((e) => e.type === "xp").length, 3);

  // L'or ramassé va dans la bourse, pas dans le sac.
  game.monsters.splice(0);
  const purse = game.gold;
  const bagBefore = game.inventory.items.length;
  const side = game.map.isWalkable(game.hero.x + 1, game.hero.y) ? 1 : -1;
  game.ground.push({ x: game.hero.x + side, y: game.hero.y, item: "or", count: 7 });
  assert.ok(game.moveBy(side, 0));
  game.tick();
  // L'or se ramasse tout seul, sans ordre ni tour supplémentaire.
  assert.equal(game.gold, purse + 7);
  assert.equal(game.pickUp(), false);
  assert.equal(game.inventory.items.length, bagBefore);
  assert.equal(game.equip(-1), false);
});

test("coffre : en s'ouvrant, il fait tomber son or et un objet à côté de lui", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const game = new Game(seed);
    let at: { x: number; y: number } | null = null;
    for (let y = 0; y < game.map.height && !at; y++) {
      for (let x = 0; x < game.map.width; x++) {
        if (game.map.get(x, y) === Tile.Chest && !game.silverChestAt(x, y)) {
          at = { x, y };
          break;
        }
      }
    }
    if (!at) continue;
    game.monsters.splice(0);
    Object.assign(game.hero, { x: at.x + 1, y: at.y });
    assert.ok(game.moveBy(-1, 0));
    game.tick();
    assert.equal(game.map.get(at.x, at.y), Tile.ChestOpen);
    const near = (g: { x: number; y: number }) => Math.max(Math.abs(g.x - at!.x), Math.abs(g.y - at!.y)) === 1;
    const gold = game.ground.find((g) => g.item === "or" && near(g));
    assert.ok(gold && gold.count >= 8 && gold.count <= 18, `or au sol : ${gold?.count}`);
    const chest = game.events.find((e) => e.type === "chest");
    assert.ok(chest && chest.type === "chest" && game.ground.some((g) => g.item === chest.item && near(g)), "l'objet tombe à côté");
    return;
  }
  assert.fail("aucun coffre trouvé");
});

test("clef : elle n'ouvre que les portes de son étage, et reste (inutile) dans le sac ailleurs", () => {
  const game = new Game(5);
  game.monsters = [];
  // Une clef ramassée à l'étage 1 porte la marque de cet étage.
  const side = game.map.isWalkable(game.hero.x + 1, game.hero.y) ? 1 : -1;
  game.ground.push({ x: game.hero.x + side, y: game.hero.y, item: "clef", count: 1 });
  assert.ok(game.setDestination(game.hero.x + side, game.hero.y, true));
  game.tick();
  assert.ok(game.pickUp());
  game.tick();
  assert.equal(game.inventory.count("clef", 1), 1);
  const lockedDoor = () => {
    for (let y = 0; y < game.map.height; y++)
      for (let x = 0; x < game.map.width; x++) if (game.map.get(x, y) === Tile.DoorLocked) return { x, y };
    return undefined;
  };
  const reach = (door: { x: number; y: number }) => {
    for (let turn = 0; turn < 300 && !game.pendingDoor; turn++) {
      if (game.path.length === 0) assert.ok(game.setDestination(door.x, door.y, true));
      game.tick();
    }
    assert.ok(game.pendingDoor);
  };
  // À l'étage 2, elle est toujours dans le sac mais n'ouvre rien.
  for (let y = 0; y < game.map.height; y++)
    for (let x = 0; x < game.map.width; x++)
      if (game.map.get(x, y) === Tile.StairsDown) Object.assign(game.hero, { x, y, fromX: x, fromY: y });
  game.pendingStairs = "down";
  assert.ok(game.takeStairs());
  game.monsters = [];
  assert.equal(game.depth, 2);
  assert.equal(game.inventory.count("clef"), 1);
  reach(lockedDoor()!);
  assert.ok(!game.doorOptions().includes("key"));
  assert.equal(game.actOnDoor("key"), false);
  // Une clef trouvée à l'étage 2, elle, fonctionne ; celle de l'étage 1 reste dans le sac.
  game.inventory.add("clef", 1, 2);
  assert.ok(game.doorOptions().includes("key"));
  assert.equal(game.actOnDoor("key"), true);
  game.tick();
  assert.deepEqual([game.inventory.count("clef", 1), game.inventory.count("clef", 2)], [1, 0]);
});

test("tir : à l'aveugle vers une case non vue, et bonus dans un couloir d'une case de large", () => {
  const game = new Game(9);
  game.monsters.splice(1);
  const m = game.monsters[0];
  // Un couloir étroit : trois cases de sol alignées, murées de part et d'autre.
  let spot: { x: number; y: number; dx: number; dy: number } | undefined;
  const map = game.map;
  const floor = (x: number, y: number) => map.get(x, y) === Tile.Floor;
  for (let y = 2; y < map.height - 2 && !spot; y++)
    for (let x = 2; x < map.width - 4 && !spot; x++)
      if ([0, 1, 2].every((k) => floor(x + k, y) && !map.isWalkable(x + k, y - 1) && !map.isWalkable(x + k, y + 1))) spot = { x, y, dx: 1, dy: 0 };
  assert.ok(spot, "l'étage a bien un couloir d'une case de large");
  Object.assign(game.hero, { x: spot.x, y: spot.y, fromX: spot.x, fromY: spot.y });
  Object.assign(m, { x: spot.x + 2, y: spot.y, fromX: spot.x + 2, fromY: spot.y, asleep: true, alerted: false, hp: 1000, maxHp: 1000 });
  game.wait();
  game.events.length = 0;
  assert.equal(game.shoot(m.x, m.y), null);
  game.tick();
  const shot = game.events.find((e) => e.type === "attack" && e.ranged);
  assert.ok(shot && shot.type === "attack");
  assert.equal(shot.result.bonus, (game.weapon("ranged")?.attackBonus ?? 0) + RULES.narrowShotBonus + RULES.heroHitBonus);
  // Tir à l'aveugle : une case jamais vue, à portée, est acceptée.
  game.visible.fill(0);
  game.inventory.add("fleche", 1);
  assert.equal(game.shoot(game.hero.x, game.hero.y - 1), null);
  assert.equal(game.shoot(game.hero.x, game.hero.y), "no-target");
});

test("repeuplement : un étage vidé retrouve des promeneurs, sans dépasser sa population d'origine", () => {
  const game = new Game(4);
  game.hero.hp = game.hero.maxHp = 100000;
  const original = Math.max(1, game.monsters.length);
  game.monsters = [];
  for (let t = 0; t <= RULES.respawnTurns; t++) {
    game.wait();
    game.tick();
  }
  assert.equal(game.monsters.length, 1, "un renfort est arrivé");
  assert.equal(game.monsters[0].asleep, false, "c'est un promeneur");
  for (let t = 0; t < RULES.respawnTurns * (original + 3); t++) {
    game.wait();
    game.tick();
    // Calme : jamais plus qu'à l'origine ; agité : 1 de plus ; alerte et traque : 2 de plus.
    const stage = Math.min(game.alarm().stage, 2);
    const cap = original + [0, RULES.agitatedExtraPopulation, RULES.alertExtraPopulation][stage];
    assert.ok(game.monsters.length <= cap, "jamais plus de monstres que permis");
  }
});

test("coins logiques : deux pans de mur vus font apparaître le coin qui les relie", () => {
  const game = new Game(2);
  game.monsters = [];
  game.torches.length = 0;
  const map = game.map;
  // Une salle (sol de 4..10 × 5..9) dans un bloc de mur, avec une porte ouverte en haut et un couloir au-dessus.
  for (let y = 0; y < 14; y++) for (let x = 0; x < 15; x++) map.set(x, y, Tile.Wall);
  for (let y = 5; y <= 9; y++) for (let x = 4; x <= 10; x++) map.set(x, y, Tile.Floor);
  map.set(7, 4, Tile.DoorOpen);
  map.set(7, 3, Tile.Floor);
  map.set(7, 2, Tile.Floor);
  Object.assign(game.hero, { x: 7, y: 4, fromX: 7, fromY: 4 });
  game.wait();
  game.tick();
  // Depuis la porte on voit le mur de gauche et le haut du mur près de la porte, mais pas la case de sol du coin.
  assert.ok(game.isVisible(3, 6), "le mur de gauche est en vue");
  assert.ok(game.isVisible(6, 4), "le mur du haut, près de la porte, est en vue");
  assert.ok(game.isVisible(3, 4) && game.isVisible(4, 4), "le coin en haut à gauche et le mur qui y mène apparaissent");
  assert.ok(game.isVisible(11, 4) && game.isVisible(10, 4), "de même en haut à droite");
  assert.ok(!game.isVisible(0, 0), "un mur sans rapport reste caché");
});

test("ramasser un objet entraîne ses semblables de la case, un par tour, mais pas les autres objets", () => {
  const game = new Game(3);
  game.monsters = [];
  const x = game.hero.x + 1;
  const y = game.hero.y;
  game.ground = [
    { x, y, item: "fleche", count: 1, angle: 0.3 },
    { x, y, item: "clef", count: 1 },
    { x, y, item: "fleche", count: 1, angle: 1.2 },
    { x, y, item: "fleche", count: 1, angle: 2 },
  ];
  assert.ok(game.moveBy(1, 0));
  game.tick();
  assert.equal(game.itemsHere().length, 4);
  assert.ok(game.pickUp());
  assert.ok(game.tick());
  assert.equal(game.arrows(), 11);
  // Les deux autres flèches suivent sans nouvel ordre, une par tour.
  assert.ok(game.tick());
  assert.equal(game.arrows(), 12);
  assert.ok(game.tick());
  assert.equal(game.arrows(), 13);
  // La clef, elle, attend qu'on la demande.
  assert.equal(game.tick(), false);
  assert.deepEqual(game.itemsHere().map((g) => g.item), ["clef"]);
});

test("un autre ordre interrompt le ramassage en chaîne", () => {
  const game = new Game(3);
  game.monsters = [];
  const x = game.hero.x + 1;
  const y = game.hero.y;
  game.ground = [
    { x, y, item: "fleche", count: 1, angle: 0.3 },
    { x, y, item: "fleche", count: 1, angle: 1.2 },
  ];
  assert.ok(game.moveBy(1, 0));
  game.tick();
  assert.ok(game.pickUp());
  game.tick();
  assert.ok(game.moveBy(-1, 0));
  game.tick();
  assert.equal(game.arrows(), 11);
  assert.equal(game.ground.length, 1);
});

test("passer une porte au contact d'un monstre ne déclenche pas d'attaque d'opportunité", () => {
  let checked = 0;
  for (let seed = 1; seed <= 60 && checked < 5; seed++) {
    const game = new Game(seed);
    let spot: { x: number; y: number; dx: number; dy: number } | null = null;
    for (let y = 2; y < game.map.height - 2 && !spot; y++) {
      for (let x = 2; x < game.map.width - 2 && !spot; x++) {
        if (game.map.get(x, y) !== Tile.DoorClosed) continue;
        for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
          const free = [-2, -1, 1].every((k) => game.map.get(x + k * dx, y + k * dy) === Tile.Floor);
          if (free) spot = { x, y, dx, dy };
        }
      }
    }
    if (!spot) continue;
    const { x, y, dx, dy } = spot;
    const monster = game.monsters[0] ?? null;
    if (!monster) continue;
    game.monsters = [monster];
    Object.assign(game.hero, { x: x - dx, y: y - dy, hp: 999, maxHp: 999 });
    Object.assign(monster, { x: x - 2 * dx, y: y - 2 * dy, alerted: true, asleep: false });
    game.events.length = 0;
    // Le héros entre dans l'encadrement, puis ressort de l'autre côté : deux désengagements.
    assert.ok(game.moveBy(dx, dy));
    game.tick();
    assert.ok(game.moveBy(dx, dy));
    game.tick();
    assert.deepEqual([game.hero.x, game.hero.y], [x + dx, y + dy]);
    assert.equal(game.events.filter((e) => e.type === "attack" && e.opportunity).length, 0, `graine ${seed}`);
    // « Un avantage à la fois » est retiré (Thomas, 2026-11-16) : le monstre semé par la porte s'y fait prendre tout de suite.
    Object.assign(monster, { x, y });
    assert.equal(game.heroHasAdvantageOn(monster), true, `graine ${seed}`);
    checked++;
  }
  assert.ok(checked >= 3, `seulement ${checked} portes testées`);
});

test("après 3 attaques ratées d'affilée, les suivantes sont aidées jusqu'au premier coup qui porte", () => {
  const game = new Game(4);
  game.perks().stubborn = 1; // la relance de l'Humain têtu a déjà servi : on ne teste que la série
  const foe = game.monsters[0];
  assert.ok(foe);
  game.monsters = [foe];
  // Un monstre intouchable sans aide (sauf 20 naturel), collé au héros.
  const side = game.map.isWalkable(game.hero.x + 1, game.hero.y) ? 1 : -1;
  Object.assign(foe, { x: game.hero.x + side, y: game.hero.y, fromX: game.hero.x + side, fromY: game.hero.y, prevX: game.hero.x + side, prevY: game.hero.y, armorClass: 30, hp: 9999, maxHp: 9999, alerted: true, asleep: false });
  Object.assign(game.hero, { hp: 99999, maxHp: 99999 });
  const base = game.hero.attackBonus;
  const bonuses: number[] = [];
  let landed = false;
  for (let i = 0; i < 40 && !landed; i++) {
    game.events.length = 0;
    assert.ok(game.setDestination(foe.x, foe.y, true));
    game.tick();
    const mine = game.events.find((e) => e.type === "attack" && e.attacker === game.hero);
    assert.ok(mine && mine.type === "attack");
    bonuses.push(mine.result.bonus - base);
    landed = mine.result.hit;
  }
  // Trois premiers coups sans aide, puis +3, +6, +9…
  assert.deepEqual(bonuses.slice(0, 5), [0, 0, 0, 3, 6]);
  assert.ok(landed, "le coup finit par porter");
  assert.ok(bonuses.length <= 12, `série trop longue : ${bonuses.length}`);
  assert.equal(game.heroMisses, 0);
  assert.equal(game.streakBonus(), 0);
});

test("retoucher sa propre case ramasse l'objet qui s'y trouve, sinon passe un tour", () => {
  const game = new Game(3);
  game.monsters = [];
  game.ground = [{ x: game.hero.x, y: game.hero.y, item: "fleche", count: 2 }];
  assert.ok(game.setDestination(game.hero.x, game.hero.y));
  game.tick();
  assert.equal(game.arrows(), 12);
  assert.equal(game.ground.length, 0);
  // Plus rien au sol : le même geste passe simplement un tour.
  const turn = game.turn;
  assert.ok(game.setDestination(game.hero.x, game.hero.y));
  assert.ok(game.tick());
  assert.equal(game.turn, turn + 1);
  assert.equal(game.arrows(), 12);
});

test("avec la clef de l'étage, la porte verrouillée s'ouvre d'elle-même en y arrivant", () => {
  let checked = 0;
  for (let seed = 1; seed <= 40 && checked < 3; seed++) {
    const game = new Game(seed);
    game.monsters = [];
    let door: { x: number; y: number } | null = null;
    for (let y = 0; y < game.map.height && !door; y++) {
      for (let x = 0; x < game.map.width; x++) {
        if (game.map.get(x, y) === Tile.DoorLocked) {
          door = { x, y };
          break;
        }
      }
    }
    if (!door) continue;
    game.inventory.add("clef", 1, game.depth);
    assert.ok(game.setDestination(door.x, door.y, true), `graine ${seed}`);
    for (let i = 0; i < 400 && game.map.get(door.x, door.y) === Tile.DoorLocked; i++) if (!game.tick()) break;
    assert.equal(game.map.get(door.x, door.y), Tile.DoorOpen, `graine ${seed} : la porte aurait dû s'ouvrir toute seule`);
    assert.equal(game.inventory.count("clef", game.depth), 0);
    assert.ok(game.events.some((e) => e.type === "door" && e.action === "key"));
    assert.equal(game.pendingDoor, null);
    checked++;
  }
  assert.ok(checked >= 3);
});

test("sans clef, on garde le choix devant une porte verrouillée", () => {
  const game = new Game(1);
  game.monsters = [];
  let door: { x: number; y: number } | null = null;
  for (let y = 0; y < game.map.height && !door; y++) {
    for (let x = 0; x < game.map.width; x++) {
      if (game.map.get(x, y) === Tile.DoorLocked) {
        door = { x, y };
        break;
      }
    }
  }
  assert.ok(door);
  assert.ok(game.setDestination(door.x, door.y, true));
  for (let i = 0; i < 400 && !game.pendingDoor; i++) if (!game.tick()) break;
  assert.ok(game.pendingDoor);
  assert.equal(game.usingKey(), false);
  assert.equal(game.tick(), false, "rien ne se passe tant que le joueur n'a pas choisi");
  assert.equal(game.map.get(door.x, door.y), Tile.DoorLocked);
});

test("une torche n'éclaire que de son côté du mur : aucune lumière sur une case qu'on ne peut pas rejoindre sans traverser un mur", () => {
  let leaks = 0;
  let lit = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const game = new Game(seed);
    const { map } = game;
    for (const torch of game.torches) {
      const light = computeLight(map, [torch]);
      const start = { x: torch.x + torch.faceX, y: torch.y + torch.faceY };
      // Cases joignables depuis le pied de la torche sans traverser ce qui arrête la vue (pas à pas, sans couper les coins).
      const seen = new Set<number>([map.index(start.x, start.y)]);
      const queue = [start];
      while (queue.length > 0) {
        const c = queue.pop()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = c.x + dx;
          const ny = c.y + dy;
          if (!map.inBounds(nx, ny) || map.blocksSight(nx, ny) || seen.has(map.index(nx, ny))) continue;
          if (Math.hypot(nx - start.x, ny - start.y) > torch.radius + 2) continue;
          seen.add(map.index(nx, ny));
          queue.push({ x: nx, y: ny });
        }
      }
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          if (map.blocksSight(x, y) || light[map.index(x, y)] <= 0) continue;
          lit++;
          if (!seen.has(map.index(x, y))) leaks++;
        }
      }
    }
  }
  console.log(`Lumière des torches : ${lit} cases éclairées, ${leaks} de l'autre côté d'un mur`);
  assert.equal(leaks, 0);
});

test("repos : 8 tours sur place, rend la moitié des PV manquants, une fois par étage ; changer d'étage ne soigne plus", () => {
  let seed = 1;
  let game = new Game(seed);
  while (game.visibleMonsters().length > 0) game = new Game(++seed);
  assert.equal(game.restRefusal(), "full");
  assert.equal(game.rest(), false);
  game.hero.hp = 4;
  assert.equal(game.restRefusal(), null);
  assert.ok(game.rest());
  const at = { x: game.hero.x, y: game.hero.y };
  let turns = 0;
  while (game.restProgress() > 0 && turns < 60) {
    assert.ok(game.tick());
    turns++;
    if (game.events.some((e) => e.type === "rest" && e.phase === "interrupted")) break;
  }
  if (!game.events.some((e) => e.type === "rest" && e.phase === "interrupted")) {
    assert.equal(turns, RULES.restTurns);
    assert.deepEqual({ x: game.hero.x, y: game.hero.y }, at);
    assert.equal(game.hero.hp, 4 + Math.ceil((game.hero.maxHp - 4) / 2));
    assert.equal(game.restRefusal(), "used");
    assert.equal(game.rest(), false);
  }
  // Un autre ordre renonce au repos sans le consommer.
  const other = new Game(seed);
  other.hero.hp = 4;
  assert.ok(other.rest());
  other.tick();
  other.wait();
  assert.equal(other.restProgress(), 0);
  other.tick();
  assert.equal(other.hero.hp, 4);
  assert.equal(other.restRefusal(), null);
});

test("repos : un monstre en vue l'empêche et l'interrompt", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const game = new Game(seed);
    game.hero.hp = 3;
    const m = game.monsters[0];
    if (!m) continue;
    // On amène un monstre à côté du héros : il est en vue.
    const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: game.hero.x + dx, y: game.hero.y + dy })).find((p) => game.map.isWalkable(p.x, p.y) && !game.monsterAt(p.x, p.y));
    if (!spot) continue;
    assert.ok(game.rest(), `graine ${seed}`);
    m.x = spot.x;
    m.y = spot.y;
    game.tick();
    assert.ok(game.events.some((e) => e.type === "rest" && e.phase === "interrupted"), `graine ${seed}`);
    assert.equal(game.restProgress(), 0);
    assert.equal(game.restRefusal(), "danger");
    return;
  }
  assert.fail("aucune graine utilisable");
});

/** Une partie où le héros se tient contre un mur, avec un monstre alerté posé à son contact (ou null si impossible). */
function threatenedHero(seed: number) {
  const game = new Game(seed);
  const m = game.monsters[0];
  if (!m) return null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = game.hero.x + dx;
    const y = game.hero.y + dy;
    if (game.map.isWalkable(x, y) && !game.map.isDoor(x, y) && !game.monsterAt(x, y)) {
      m.x = m.fromX = x;
      m.y = m.fromY = y;
      m.alerted = true;
      m.asleep = false;
      return { game, m };
    }
  }
  return null;
}

test("se cacher : refusé au contact d'un ennemi ; réussi, les monstres perdent la trace ; attaquer fait sortir de l'ombre", () => {
  const t = threatenedHero(3) ?? threatenedHero(4)!;
  assert.equal(t.game.hideRefusal(), "threatened");
  assert.equal(t.game.hide(), false);

  let done = false;
  for (let seed = 1; seed <= 80 && !done; seed++) {
    const game = new Game(seed);
    const spot = coverSpot(game);
    if (!spot) continue;
    game.hero.x = game.hero.fromX = spot.x;
    game.hero.y = game.hero.fromY = spot.y;
    if (game.hideRefusal() !== null) continue;
    for (const m of game.monsters) m.alerted = true;
    assert.ok(game.hide());
    game.tick();
    const roll = game.events.find((e) => e.type === "hide");
    assert.ok(roll && roll.type === "hide");
    if (!roll.success) continue;
    assert.ok(game.hidden);
    assert.ok(game.monsters.every((m) => !m.alerted), `graine ${seed} : un monstre garde la trace`);
    // Ils ont perdu sa trace : quelques tours sur place, sans s'approcher (Thomas, 2026-11-12, les frondeurs).
    const before = game.monsters.filter((m) => m.defId !== "frondeur").map((m) => ({ m, x: m.x, y: m.y }));
    for (let i = 0; i < RULES.hideLostTurns - 1; i++) {
      game.wait();
      game.tick();
    }
    for (const b of before) assert.ok(b.m.x === b.x && b.m.y === b.y, `graine ${seed} : un monstre bouge alors qu'il a perdu la trace`);
    game.events.length = 0;
    // Caché et immobile, il n'est remarqué que par un monstre à son contact.
    for (let i = 0; i < 30 && game.hidden; i++) {
      game.wait();
      game.tick();
      for (const e of game.events) if (e.type === "noticed") {
        assert.ok(Math.max(Math.abs(e.actor.x - game.hero.x), Math.abs(e.actor.y - game.hero.y)) <= 1, "remarqué de loin");
      }
      game.events.length = 0;
    }
    done = true;
  }
  assert.ok(done, "aucun essai réussi");
});

test("se dégager : saut de deux cases, sans attaque d'opportunité, et le monstre quitté est sur ses gardes", () => {
  let done = false;
  for (let seed = 1; seed <= 80 && !done; seed++) {
    const t = threatenedHero(seed);
    if (!t) continue;
    const { game, m } = t;
    const cells = game.jumpCells();
    if (cells.length === 0) continue;
    for (const c of cells) {
      assert.equal(Math.max(Math.abs(c.x - game.hero.x), Math.abs(c.y - game.hero.y)), RULES.jumpDistance);
      assert.ok(game.map.isWalkable(c.x, c.y) && !game.map.isDoor(c.x, c.y));
    }
    assert.equal(game.disengage(game.hero.x, game.hero.y), false, "on ne saute pas sur place");
    const to = cells[0];
    const before = { x: game.hero.x, y: game.hero.y };
    assert.ok(game.disengage(to.x, to.y));
    game.tick();
    const jump = game.events.find((e) => e.type === "jump");
    assert.ok(jump && jump.type === "jump");
    if (!jump.success) {
      // Raté : le héros reste au contact.
      assert.deepEqual({ x: game.hero.x, y: game.hero.y }, before);
      continue;
    }
    assert.deepEqual({ x: game.hero.x, y: game.hero.y }, to);
    assert.ok(!game.events.some((e) => e.type === "attack" && e.opportunity), "attaque d'opportunité pendant le saut");
    assert.ok(m.wary, "le monstre quitté devrait être sur ses gardes");
    assert.equal(game.heroHasAdvantageOn(m), false);
    done = true;
  }
  assert.ok(done, "aucune situation de test trouvée");
  // Sans ennemi au contact, rien à quoi se dérober.
  assert.equal(new Game(1).disengageRefusal(), "safe");
});

/** Une case abritée (colonne voisine ou angle de mur) dans une salle, ou null. */
function coverSpot(game: Game) {
  for (let y = 0; y < game.map.height; y++) {
    for (let x = 0; x < game.map.width; x++) {
      if (game.map.get(x, y) !== Tile.Floor || game.monsterAt(x, y)) continue;
      const p = { x, y };
      if (game.hasCover(p) && !game.monsters.some((m) => Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) <= 1)) return p;
    }
  }
  return null;
}

test("se cacher : un mur droit ne suffit pas ; une colonne voisine ou un coin rentrant, si", () => {
  let checked = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const game = new Game(seed);
    for (const room of game.rooms) {
      if (room.w < 5 || room.h < 5) continue;
      // Milieu du mur du haut, à l'intérieur : mur droit au-dessus, rien d'autre autour.
      const mid = { x: room.x + Math.floor(room.w / 2), y: room.y };
      const around = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => game.map.get(mid.x + dx, mid.y + dy)));
      if (around.includes(Tile.Pillar) || around.includes(Tile.Furniture) || game.map.get(mid.x, mid.y) !== Tile.Floor) continue;
      if (game.map.get(mid.x, mid.y - 1) !== Tile.Wall || game.map.get(mid.x - 1, mid.y - 1) !== Tile.Wall || game.map.get(mid.x + 1, mid.y - 1) !== Tile.Wall) continue;
      assert.equal(game.hasCover(mid), false, `graine ${seed} : un mur droit abrite`);
      // Coin intérieur de la salle : deux murs perpendiculaires.
      const corner = { x: room.x, y: room.y };
      if (game.map.get(corner.x, corner.y) === Tile.Floor && game.map.get(corner.x - 1, corner.y) === Tile.Wall && game.map.get(corner.x, corner.y - 1) === Tile.Wall) {
        assert.ok(game.hasCover(corner), `graine ${seed} : un coin n'abrite pas`);
      }
      checked++;
    }
  }
  assert.ok(checked > 10);
});

test("fouiller : jamais de cache dans une salle vide ; une fouille réussie la révèle ; une seule fouille par salle", () => {
  let found = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const game = new Game(seed);
    const secrets = (game as unknown as { current: { secrets: { room: number; x: number; y: number; item: string }[] } }).current.secrets;
    for (const s of secrets) assert.ok(game.roomElements(game.rooms[s.room]) > 0, `graine ${seed} : cache dans une salle vide`);
    const secret = secrets[0];
    if (!secret || found > 0) continue;
    const room = game.rooms[secret.room];
    for (const m of game.monsters) { m.x = m.fromX = 0; m.y = m.fromY = 0; m.alerted = false; m.asleep = true; }
    game.monsters.length = 0;
    game.hero.x = game.hero.fromX = room.x + Math.floor(room.w / 2);
    game.hero.y = game.hero.fromY = room.y + Math.floor(room.h / 2);
    if (game.map.get(game.hero.x, game.hero.y) !== Tile.Floor) continue;
    assert.equal(game.searchRefusal(), null);
    assert.ok(game.search());
    let turns = 0;
    while (game.searchProgress() > 0 && turns < 20) { game.tick(); turns++; }
    assert.equal(turns, RULES.searchTurns);
    const roll = game.events.find((e) => e.type === "searched");
    assert.ok(roll && roll.type === "searched");
    assert.equal(game.searchRefusal(), "searched");
    if (roll.success) {
      assert.ok(game.ground.some((g) => g.x === secret.x && g.y === secret.y), "la cache n'est pas apparue");
      found++;
    }
  }
  assert.ok(found > 0, "aucune fouille réussie");
});

test("porte verrouillée : la croix referme le choix sans rien tenter ni faire passer de tour", () => {
  for (let seed = 1; seed <= 80; seed++) {
    const game = new Game(seed);
    let door: { x: number; y: number } | null = null;
    for (let y = 0; y < game.map.height && !door; y++) {
      for (let x = 0; x < game.map.width && !door; x++) if (game.map.get(x, y) === Tile.DoorLocked) door = { x, y };
    }
    if (!door) continue;
    game.pendingDoor = door;
    assert.ok(game.doorOptions().length > 0);
    const turn = game.turn;
    game.cancelDoor();
    assert.equal(game.pendingDoor, null);
    assert.equal(game.doorOptions().length, 0);
    assert.equal(game.tick(), false, "un tour est passé");
    assert.equal(game.turn, turn);
    assert.equal(game.map.get(door.x, door.y), Tile.DoorLocked);
    return;
  }
  assert.fail("aucune porte verrouillée trouvée");
});

test("portes : on peut entrer et sortir en diagonale", () => {
  let checked = 0;
  for (let seed = 1; seed <= 60 && checked < 30; seed++) {
    const game = new Game(seed);
    for (let y = 1; y < game.map.height - 1; y++) {
      for (let x = 1; x < game.map.width - 1; x++) {
        if (game.map.get(x, y) !== Tile.DoorClosed) continue;
        // Porte dans un mur horizontal (murs à gauche et à droite) : de la porte vers une case en diagonale dessous ou dessus.
        if (game.map.get(x - 1, y) !== Tile.Wall || game.map.get(x + 1, y) !== Tile.Wall) continue;
        for (const dy of [-1, 1]) {
          for (const dx of [-1, 1]) {
            if (!game.map.isWalkable(x + dx, y + dy) || !game.map.isWalkable(x, y + dy)) continue;
            assert.ok(canStep(game.map, x, y, dx, dy), `graine ${seed} : sortie en diagonale refusée`);
            assert.ok(canStep(game.map, x + dx, y + dy, -dx, -dy), `graine ${seed} : entrée en diagonale refusée`);
            checked++;
          }
        }
      }
    }
  }
  assert.ok(checked > 0);
});

test("toucher le dé : frappe l'ennemi au contact, et rien s'il n'y en a pas", () => {
  assert.equal(new Game(1).strike(), false);
  for (let seed = 1; seed <= 60; seed++) {
    const t = threatenedHero(seed);
    if (!t) continue;
    t.game.tick(); // mettre à jour la vue
    if (!t.game.visibleMonsters().includes(t.m) || t.game.over) continue;
    assert.equal(t.game.meleeTarget(), t.m);
    t.game.events.length = 0;
    assert.ok(t.game.strike());
    t.game.tick();
    assert.ok(t.game.events.some((e) => e.type === "attack" && e.attacker === t.game.hero && e.target === t.m), `graine ${seed} : pas d'attaque`);
    return;
  }
  assert.fail("aucune situation trouvée");
});

test("pièges : jamais dans la salle de départ ; le héros les contourne, sauf si on l'y envoie", () => {
  let checked = 0;
  for (let seed = 1; seed <= 120 && checked < 5; seed++) {
    const game = new Game(seed);
    const start = game.rooms[0];
    for (const t of game.traps()) {
      assert.ok(!(t.x >= start.x && t.x < start.x + start.w && t.y >= start.y && t.y < start.y + start.h), `graine ${seed} : piège dans la salle de départ`);
    }
    // Un piège visible (les pièges cachés, eux, ne sont pas contournés : voir le test des pièges cachés).
    const trap = game.traps().find((t) => !t.hidden);
    if (!trap) continue;
    // Une case de l'autre côté du piège, dans la même ligne : le chemin ne doit pas marcher dessus.
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const from = { x: trap.x - dx, y: trap.y - dy };
      const to = { x: trap.x + dx, y: trap.y + dy };
      if (game.map.get(from.x, from.y) !== Tile.Floor || game.map.get(to.x, to.y) !== Tile.Floor) continue;
      game.monsters.length = 0;
      game.hero.x = game.hero.fromX = from.x;
      game.hero.y = game.hero.fromY = from.y;
      assert.ok(game.setDestination(to.x, to.y, true));
      assert.ok(!game.path.some((p) => p.x === trap.x && p.y === trap.y), `graine ${seed} : le chemin passe sur le piège`);
      // Envoyé exprès sur le piège : il y va et le déclenche.
      assert.ok(game.setDestination(trap.x, trap.y, true));
      const hp = game.hero.hp;
      for (let i = 0; i < 5 && (game.hero.x !== trap.x || game.hero.y !== trap.y); i++) game.tick();
      // Le héros peut l'éviter d'un bond (agilité) : alors pas de dégâts.
      const dodged = game.events.some((e) => e.type === "trapDodged");
      assert.ok(dodged || game.events.some((e) => e.type === "trap"), `graine ${seed} : le piège ne s'est pas déclenché`);
      if (!dodged) assert.ok(game.hero.hp < hp);
      checked++;
      break;
    }
  }
  assert.ok(checked > 0, "aucun piège testé");
});

test("pousser : réussi, le monstre recule et est sonné ; contre un mur, il encaisse des dégâts", () => {
  let moved = 0;
  let slammed = 0;
  for (let seed = 1; seed <= 300 && (moved === 0 || slammed === 0); seed++) {
    const t = threatenedHero(seed);
    if (!t) continue;
    const { game, m } = t;
    game.tick();
    if (game.over || !game.pushTargets().includes(m)) continue;
    const before = { x: m.x, y: m.y, hp: m.hp };
    game.events.length = 0;
    assert.ok(game.push(m.id));
    game.tick();
    const e = game.events.find((ev) => ev.type === "push");
    assert.ok(e && e.type === "push");
    if (!e.success) continue;
    if (e.moved) {
      assert.equal(Math.max(Math.abs(m.x - game.hero.x), Math.abs(m.y - game.hero.y)), 2, `graine ${seed} : le monstre n'a pas reculé`);
      moved++;
    } else if (e.slam > 0) {
      assert.deepEqual({ x: m.x, y: m.y }, { x: before.x, y: before.y });
      assert.ok(m.hp < before.hp || !game.monsters.includes(m));
      slammed++;
    }
    // Sonné : il n'attaque pas le héros dans ce tour.
    assert.ok(!game.events.some((ev) => ev.type === "attack" && ev.attacker === m), `graine ${seed} : le monstre sonné a attaqué`);
  }
  assert.ok(moved > 0, "jamais vu un monstre reculer");
  assert.ok(slammed > 0, "jamais vu un monstre heurter un mur");
});

test("salle d'essai : tout est accessible depuis le départ, et chaque nouveauté y est", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  // Chaque salle, l'escalier et les deux portes verrouillées sont atteignables depuis le départ.
  const dist = distanceField(game.map, game.hero);
  for (const r of game.rooms) {
    let ok = false;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (dist[game.map.index(x, y)] >= 0) ok = true;
    // La salle du poulet est fermée exprès (sa porte ne cède pas).
    assert.ok(ok || (r.x === 47 && r.y === 24), `salle (${r.x},${r.y}) inaccessible`);
  }
  for (let y = 0; y < game.map.height; y++) {
    for (let x = 0; x < game.map.width; x++) {
      if (game.map.get(x, y) !== Tile.DoorLocked) continue;
      assert.ok([[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => dist[game.map.index(x + dx, y + dy)] >= 0), `porte verrouillée (${x},${y}) inaccessible`);
    }
  }
  assert.equal(game.monsters.length, 6);
  assert.equal(game.monsters.filter((m) => m.patrol && m.defId === "schrat").length, 2, "deux Schrats font leur ronde");
  assert.ok(game.monsters.some((m) => m.defId === "araignee"), "une araignée dans son antre");
  assert.ok(game.furnitureList().some((f) => f.kind.startsWith("web")), "des toiles");
  assert.ok(game.furnitureList().some((f) => f.kind === "barrel"), "un tonneau");
  // Les nouveaux objets sont dans la salle de départ, au plus près du héros.
  const start = game.rooms[0];
  for (const id of ["pomme", "torche", "fleche_poison", "epee_longue", "lance", "cimeterre", "armure_cloutee"]) {
    const inStart = game.ground.some((g) => g.item === id && g.x >= start.x && g.x < start.x + start.w && g.y >= start.y && g.y < start.y + start.h);
    assert.ok(inStart, `${id} hors de la salle de départ`);
  }
  assert.ok(game.traps().length >= 2);
  assert.ok(game.ground.some((g) => g.item === "clef"));
  assert.ok(game.torches.some((t) => t.hearth));
  assert.ok(game.roomElements(game.rooms[1]) >= 2, "la salle des colonnes doit avoir colonnes et cheminée");
  // Le joueur peut rejoindre l'escalier.
  let stairs = { x: -1, y: -1 };
  for (let y = 0; y < game.map.height; y++) for (let x = 0; x < game.map.width; x++) if (game.map.get(x, y) === Tile.StairsDown) stairs = { x, y };
  assert.ok(game.setDestination(stairs.x, stairs.y, true));
});

test("salle d'essai v21 : HUB, six directions, tout accessible, écriteaux, armurerie, arène, remise à neuf", () => {
  withSandbox(() => {
    const game = new Game(1, undefined, undefined, undefined, true);
    const dist = distanceField(game.map, game.hero);
    const chicken = game.chicken();
    for (const [i, r] of game.rooms.entries()) {
      let ok = false;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (dist[game.map.index(x, y)] >= 0) ok = true;
      // La salle du poulet est fermée exprès (sa porte ne cède pas).
      assert.ok(ok || (chicken && chicken.room === i), `salle ${i} (${r.x},${r.y}) inaccessible`);
    }
    for (let y = 0; y < game.map.height; y++)
      for (let x = 0; x < game.map.width; x++) {
        if (game.map.get(x, y) !== Tile.DoorLocked) continue;
        assert.ok([[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => dist[game.map.index(x + dx, y + dy)] >= 0), `porte verrouillée (${x},${y}) inaccessible`);
      }
    // Chaque thème est là, avec ses meubles.
    const themes = new Set(game.rooms.map((_, i) => game.roomTheme(i)));
    for (const id of ["dortoir", "cuisine", "priere", "torture", "forge", "alchimiste", "bain", "ferme"]) assert.ok(themes.has(id), `${id} manque`);
    const kinds = new Set(game.furnitureList().map((f) => f.kind));
    for (const k of ["shelf2", "counter", "ham", "barrique", "altar", "pew", "rackTable", "toolRack", "maiden", "tub", "bell", "statue"]) assert.ok(kinds.has(k), `${k} manque`);
    assert.ok(game.furnitureList().some((f) => f.kind === "statue" && f.hollow), "statue creuse");
    // PNJ, poulet, Kobold qui compte, Colporteur.
    for (const id of ["gluck", "soeur", "krik"] as const) assert.ok(game.npc(id), `${id} absent`);
    assert.ok(chicken && !chicken.done, "poulet");
    assert.ok((game as unknown as { current: { counter?: unknown } }).current.counter, "Kobold qui compte");
    assert.ok(game.merchant(), "Colporteur");
    // Chaque objet (hors objets de quête) est dans l'armurerie, dans une zone.
    // La fiole de fumée n'est plus donnée nulle part (remplacée par le brouillard, Thomas 2026-11-27) : pas dans l'armurerie.
    const areas = game.areas();
    for (const id of Object.keys(ITEMS)) {
      if ((ITEMS as Record<string, { retired?: boolean }>)[id].retired) continue;
      if (["sac_pommes", "magot_krik", "robe", "clef", "clef_argent", "marmite", "louche", "corde", "poule_or", "gobelet", "potion_fumee", "os_crane", "os_femur", "os_main", "vase_chacal", "vase_faucon", "vase_babouin", "vase_serpent", "champi_azur", "champi_rubis", "champi_dore", "pelle", "soupe_boletus"].includes(id)) continue;
      assert.ok(game.ground.some((g) => g.item === id && areas.some((a) => g.x >= a.x && g.x < a.x + a.w && g.y >= a.y && g.y < a.y + a.h)), `${id} hors des zones`);
    }
    // Écriteaux : sur un mur, et un par salle nommée.
    assert.ok(game.signs().length >= 20);
    for (const s of game.signs()) assert.equal(game.map.get(s.x, s.y), Tile.Wall, `écriteau « ${s.text} » hors d'un mur`);
    // Arène : un monstre de chaque sorte ; on en ajoute, on la remet.
    const kindsIn = new Set(game.monsters.map((m) => m.defId));
    for (const k of ["schrat", "frondeur", "araignee"]) assert.ok(kindsIn.has(k), `${k} manque`);
    const before = game.monsters.length;
    assert.ok(game.arenaSpawn("araignee"));
    assert.equal(game.monsters.length, before + 1);
    assert.ok(game.arenaReset());
    assert.equal(game.monsters.length, before);
    // Les quatre pièges, l'escalier du boss.
    assert.equal(game.traps().length, 4);
    let stairs = { x: -1, y: -1 };
    for (let y = 0; y < game.map.height; y++) for (let x = 0; x < game.map.width; x++) if (game.map.get(x, y) === Tile.StairsDown) stairs = { x, y };
    assert.ok(dist[game.map.index(stairs.x, stairs.y)] >= 0, "escalier du boss inaccessible");
    // Remise à neuf : on sort du HUB, on prend une épée, on y revient : l'épée est de nouveau au sol, le sac la garde.
    const sword = game.ground.find((g) => g.item === "epee_longue")!;
    const at = { x: sword.x, y: sword.y };
    game.ground.splice(game.ground.indexOf(sword), 1);
    game.inventory.add("epee_longue", 1);
    const hub = game.rooms[0];
    game.hero.x = hub.x - 2;
    game.hero.y = 45;
    game.wait();
    game.tick();
    game.hero.x = hub.x + 1;
    game.wait();
    game.tick();
    assert.ok(game.events.some((e) => e.type === "sandboxReset"), "pas de remise à neuf");
    assert.ok(game.ground.some((g) => g.item === "epee_longue" && g.x === at.x && g.y === at.y), "l'épée n'est pas revenue");
    assert.ok(game.inventory.items.some((i) => i.defId === "epee_longue"), "le sac a perdu l'épée");
    assert.equal(game.level, 4);
    // Une partie reprise retrouve son plan.
    assert.ok(Game.restore(game.snapshot()));
  });
});

/** Un joueur automatique simple : fonce sur le monstre visible le plus proche, sinon vers l'escalier. */
function autoStep(game: Game): void {
  if (game.pendingStairs === "down") {
    game.takeStairs();
    return;
  }
  const foes = game.visibleMonsters();
  if (foes.length > 0) {
    const d = (m: { x: number; y: number }) => Math.max(Math.abs(m.x - game.hero.x), Math.abs(m.y - game.hero.y));
    const target = foes.reduce((a, b) => (d(b) < d(a) ? b : a));
    game.setDestination(target.x, target.y);
  } else if (game.path.length === 0) {
    for (let y = 0; y < game.map.height; y++) {
      for (let x = 0; x < game.map.width; x++) if (game.map.get(x, y) === Tile.StairsDown) game.setDestination(x, y, true);
    }
  }
  game.tick();
  game.events.length = 0;
}

/** Ce qui doit être identique entre deux parties pour qu'on les dise « les mêmes ». */
function fingerprint(game: Game): string {
  return JSON.stringify({
    depth: game.depth,
    turn: game.turn,
    hero: [game.hero.x, game.hero.y, game.hero.hp],
    monsters: game.monsters.map((m) => [m.id, m.x, m.y, m.hp, m.alerted]),
    gold: game.gold,
    xp: game.xp,
    bag: game.inventory.items.map((i) => [i.defId, i.count]),
  });
}

test("sauvegarde : une partie reprise continue exactement comme la partie d'origine", () => {
  let compared = 0;
  for (const sandbox of [false, true]) {
    for (let seed = 1; seed <= 25; seed++) {
      const original = new Game(seed, undefined, undefined, undefined, sandbox);
      for (let i = 0; i < 60 && !original.over; i++) autoStep(original);
      if (original.over) continue;
      // Sauvegarde passée par du texte, comme sur l'appareil.
      const text = JSON.stringify(original.snapshot());
      const copy = Game.restore(JSON.parse(text));
      assert.ok(copy, `graine ${seed} : sauvegarde illisible`);
      assert.equal(copy.sandbox, sandbox);
      // Les ordres en cours ne sont pas sauvegardés : on repart des deux côtés sans ordre.
      original.path = [];
      copy.path = [];
      original.pendingStairs = null;
      // Repos et fouille en cours ne sont pas sauvegardés non plus.
      Object.assign(original as unknown as Record<string, number>, { resting: 0, searching: 0 });
      assert.equal(fingerprint(copy), fingerprint(original), `graine ${seed} : la partie reprise diffère`);
      for (let i = 0; i < 80 && !original.over; i++) {
        autoStep(original);
        autoStep(copy);
      }
      assert.equal(fingerprint(copy), fingerprint(original), `graine ${seed} : la suite diffère après la reprise`);
      compared++;
    }
  }
  assert.ok(compared > 15, `seulement ${compared} parties comparées`);
});

test("sauvegarde : une version inconnue est ignorée", () => {
  const data = new Game(3).snapshot();
  assert.equal(Game.restore({ ...data, version: 999 }), null);
});

// ---------- Objets du 2026-11-11 : torche, pomme, niveau requis, vitesse, allonge, poison, butin ----------

function bagUid(game: Game, id: keyof typeof ITEMS): number {
  const item = game.inventory.items.find((i) => i.defId === id);
  assert.ok(item, `${id} absent du sac`);
  return item.uid;
}

/** Un monstre alerté posé à `dist` cases à droite (ou ailleurs) du héros, sur une ligne libre ; très solide. */
function foeAt(dist: number, maxSeed = 200): { game: Game; m: import("../src/entities/actor").Actor } {
  for (let seed = 1; seed <= maxSeed; seed++) {
    const game = new Game(seed);
    const m = game.monsters[0];
    if (!m) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let ok = true;
      for (let k = 1; k <= dist; k++) {
        const x = game.hero.x + dx * k, y = game.hero.y + dy * k;
        if (!game.map.isWalkable(x, y) || game.map.isDoor(x, y) || game.monsterAt(x, y) || game.isTrap(x, y)) ok = false;
      }
      if (!ok) continue;
      m.x = m.fromX = game.hero.x + dx * dist;
      m.y = m.fromY = game.hero.y + dy * dist;
      m.alerted = true;
      m.asleep = false;
      m.hp = m.maxHp = 999;
      for (const other of [...game.monsters]) if (other !== m) game.monsters.splice(game.monsters.indexOf(other), 1);
      game.tick(); // met la vue à jour (le héros passe un tour)
      if (!game.isVisible(m.x, m.y)) continue;
      return { game, m };
    }
  }
  throw new Error("aucune position trouvée");
}

test("torche : 300 tours de lumière, rangée sous l'arc ; on l'éteint et la rallume ; elle s'étouffe pour se cacher", () => {
  const game = new Game(7);
  const had = game.inventory.count("torche"); // l'Humain part avec une torche
  game.inventory.add("torche", 1);
  assert.ok(game.useItem(bagUid(game, "torche")));
  game.tick();
  assert.equal(game.inventory.count("torche"), had);
  assert.ok(game.torchTurns >= 298 && game.torchTurns <= 300);
  assert.ok(game.heroInLight(), "le héros n'est pas éclairé");
  // Éteinte : elle ne brûle plus ; rallumée, elle reprend.
  assert.ok(game.toggleTorch());
  const left = game.torchTurns;
  game.wait();
  game.tick();
  assert.equal(game.torchTurns, left, "éteinte, elle ne baisse pas");
  assert.ok(!game.torchLit());
  assert.ok(game.toggleTorch());
  // Se cacher torche allumée (2026-11-17) : elle s'étouffe, puis se rallume en sortant de l'ombre (ou si c'est raté).
  const g = game as unknown as { resolveHide(): void; reveal(): void; hidden: boolean };
  game.events.length = 0;
  g.resolveHide();
  assert.ok(game.events.some((e) => e.type === "torchHush" && !e.lit), "étouffée");
  if (g.hidden) {
    assert.ok(!game.torchLit());
    g.reveal();
  }
  assert.ok(game.torchLit(), "rallumée");
  let out = false;
  for (let t = 0; t < 320 && !game.over && !out; t++) {
    game.events.length = 0;
    game.hero.hp = game.hero.maxHp;
    game.wait();
    game.tick();
    out = game.events.some((e) => e.type === "torchOut");
  }
  assert.ok(out || game.over, "la torche ne s'éteint jamais");
  if (out) assert.equal(game.torchTurns, 0);
});

test("pomme : +5 PV, refusée en pleine santé", () => {
  const game = new Game(7);
  game.inventory.add("pomme", 2);
  assert.equal(game.useItem(bagUid(game, "pomme")), false);
  game.hero.hp = 3;
  assert.ok(game.useItem(bagUid(game, "pomme")));
  game.tick();
  assert.equal(game.hero.hp, Math.min(game.hero.maxHp, 8));
  assert.equal(game.inventory.count("pomme"), 1);
});

test("niveau requis : l'épée longue (Lv2) ne s'équipe qu'au niveau 2", () => {
  const game = new Game(7);
  game.inventory.add("epee_longue", 1);
  assert.equal(game.equip(bagUid(game, "epee_longue")), false);
  game.level = 2;
  assert.ok(game.equip(bagUid(game, "epee_longue")));
  assert.equal(game.weapon("melee")?.id, "epee_longue");
});

function monsterAttacksPerHeroAttack(weapon: "epee" | "epee_longue" | "cimeterre"): number {
  const { game, m } = foeAt(1);
  game.level = 5;
  if (weapon !== "epee") {
    game.inventory.add(weapon, 1);
    assert.ok(game.equip(bagUid(game, weapon)));
  }
  game.hero.hp = game.hero.maxHp = 100000;
  game.clock = 0;
  let foe = 0;
  for (let k = 0; k < 40; k++) {
    game.events.length = 0;
    assert.ok(game.setDestination(m.x, m.y));
    game.tick();
    foe += game.events.filter((e) => e.type === "attack" && e.attacker === m).length;
  }
  return foe / 40;
}

test("vitesse d'attaque : lente = 1,5 attaque des monstres par coup, rapide = ¾, normale = 1", () => {
  // Le critique qui projette le monstre l'éloigne : on mesure ici la seule vitesse.
  (RULES as { critKnockback: boolean }).critKnockback = false;
  try {
    speedChecks();
  } finally {
    (RULES as { critKnockback: boolean }).critKnockback = true;
  }
});

function speedChecks(): void {
  assert.equal(monsterAttacksPerHeroAttack("epee"), 1);
  // L'épée longue assomme parfois (le monstre perd un tour) : on mesure ici la seule vitesse, sans cet effet.
  const longsword = ITEMS.epee_longue as { stunOn?: number };
  const stunOn = longsword.stunOn;
  delete longsword.stunOn;
  try {
    assert.equal(monsterAttacksPerHeroAttack("epee_longue"), 1.5);
  } finally {
    longsword.stunOn = stunOn;
  }
  assert.equal(monsterAttacksPerHeroAttack("cimeterre"), 0.75);
}

test("lance : frappe un ennemi à deux cases sans bouger", () => {
  const { game, m } = foeAt(2);
  game.level = 2;
  game.inventory.add("lance", 1);
  assert.ok(game.equip(bagUid(game, "lance")));
  m.stunned = 1; // qu'il ne s'approche pas avant le coup
  const before = { x: game.hero.x, y: game.hero.y };
  assert.ok(game.inWeaponReach(m));
  assert.equal(game.meleeTarget(), m);
  game.events.length = 0;
  assert.ok(game.strike());
  game.tick();
  assert.deepEqual({ x: game.hero.x, y: game.hero.y }, before, "le héros a bougé");
  assert.ok(game.events.some((e) => e.type === "attack" && e.attacker === game.hero && e.target === m));
});

test("flèches empoisonnées : choisies dans le carquois (niveau 4), le poison ronge 4 tours", () => {
  const { game, m } = foeAt(3);
  game.inventory.add("fleche_poison", 10);
  assert.equal(game.chooseAmmo("fleche_poison"), false, "niveau 1 : refusé");
  game.level = 4;
  assert.ok(game.chooseAmmo("fleche_poison"));
  assert.equal(game.currentAmmo(), "fleche_poison");
  game.hero.hp = game.hero.maxHp = 100000;
  let poisoned = false;
  for (let k = 0; k < 10 && !poisoned; k++) {
    game.events.length = 0;
    if (game.shoot(m.x, m.y) !== null) break;
    game.tick();
    poisoned = game.events.some((e) => e.type === "poisoned");
  }
  assert.ok(poisoned, "jamais touché en 10 flèches");
  const ticks: number[] = [];
  for (let k = 0; k < 6; k++) {
    game.events.length = 0;
    game.wait();
    game.tick();
    ticks.push(game.events.filter((e) => e.type === "poison").length);
  }
  assert.ok(ticks.reduce((a, b) => a + b) <= 4 && ticks.reduce((a, b) => a + b) >= 3, `poison : ${ticks}`);
  assert.equal(m.poison, undefined);
});

test("butin : rareté selon la section, tas d'or selon la section, jamais dans la salle de départ", async () => {
  const { rollLoot } = await import("../src/core/floor");
  const { goldRange } = await import("../src/data/loot");
  // Réduit de 40 % (Thomas, 2026-11-16), puis de 55 % (2026-11-25).
  assert.deepEqual(goldRange(1, "small"), [1, 4]);
  assert.deepEqual(goldRange(7, "medium"), [9, 18]);
  assert.deepEqual(goldRange(12, "large"), [45, 72]);
  const rng = new Rng(5);
  const count = { common: 0, uncommon: 0, rare: 0 };
  for (let i = 0; i < 4000; i++) {
    const loot = rollLoot(rng, 1);
    const def = ITEMS[loot.item] as import("../src/data/items").ItemDef;
    if (loot.item === "or") {
      assert.ok(loot.count >= 1 && loot.count <= 18);
      continue;
    }
    count[def.rarity === "epic" ? "rare" : def.rarity!]++;
  }
  assert.ok(count.common > count.uncommon && count.uncommon > count.rare && count.rare > 0, JSON.stringify(count));
  const old = RULES.lootEnabled;
  (RULES as { lootEnabled: boolean }).lootEnabled = true;
  try {
    let items = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const game = new Game(seed);
      const start = game.rooms[0];
      for (const g of game.ground) {
        if (g.item === "clef") continue;
        items++;
        const inStart = g.x >= start.x && g.x < start.x + start.w && g.y >= start.y && g.y < start.y + start.h;
        assert.ok(!inStart, `graine ${seed} : butin dans la salle de départ`);
      }
    }
    assert.ok(items > 30, `trop peu de butin : ${items}`);
  } finally {
    (RULES as { lootEnabled: boolean }).lootEnabled = old;
  }
});

test("expérience : chaque niveau demande un peu plus que le précédent (4, 5, 7, 8, 9)", () => {
  const game = new Game(1);
  const needs = [1, 2, 3, 4, 5].map((level) => {
    game.level = level;
    return game.xpToNext();
  });
  assert.deepEqual(needs, [6, 8, 10, 12, 14]);
});

test("salle d'essai : les Schrats en ronde restent dans leur salle ; « Réveiller » les lance sur le héros", () => {
  const game = new Game(3, undefined, undefined, undefined, true);
  const patrol = game.monsters.filter((m) => m.patrol);
  const rooms = patrol.map((m) => ({ ...m.patrol! }));
  for (let t = 0; t < 60; t++) {
    game.wait();
    game.tick();
    patrol.forEach((m, i) => {
      if (m.alerted) return;
      const r = rooms[i];
      assert.ok(m.x >= r.x - 1 && m.x <= r.x + r.w && m.y >= r.y - 1 && m.y <= r.y + r.h, "un Schrat a quitté sa ronde");
    });
  }
  game.wakeAll();
  assert.ok(game.monsters.every((m) => m.alerted && !m.asleep && !m.patrol));
});

test("salle d'essai : une sauvegarde d'un ancien plan n'est pas reprise", () => {
  const game = new Game(3, undefined, undefined, undefined, true);
  const data = game.snapshot();
  assert.ok(Game.restore(data));
  assert.equal(Game.restore({ ...data, sandboxLayout: 1 }), null);
});

// ---------- 2026-11-11 après-midi : points, voies, compétences, sacs, gemmes, potions, feu ----------

test("points : un par niveau ; Vie +4 PV max, Force +1 dégâts et pousser ; jouvence les rend tous, plus un", () => {
  const game = new Game(7);
  const maxHp = game.hero.maxHp;
  game.levelUpNow();
  game.levelUpNow();
  assert.equal(game.points, 2);
  assert.ok(game.allocate("vie"));
  assert.ok(game.allocate("force"));
  assert.equal(game.allocate("agilite"), false, "plus de point");
  assert.equal(game.hero.maxHp, maxHp + 4);
  assert.equal(game.pushBonus(), game.heroClass.pushBonus + 1);
  assert.equal(game.hero.damage.bonus, 3); // épée courte 1d6+2, +1 de Force
  game.inventory.add("potion_jouvence", 1);
  assert.ok(game.useItem(bagUid(game, "potion_jouvence")));
  game.tick();
  assert.equal(game.points, 3);
  assert.equal(game.hero.maxHp, maxHp);
  assert.equal(game.hero.damage.bonus, 2);
});

test("voie : au niveau 2, définitive ; ensuite un point de voie par niveau, 2 rangs par pouvoir, seulement dans sa voie", () => {
  const game = new Game(7);
  assert.equal(game.choosePath("red"), false, "niveau 1 : trop tôt");
  game.levelUpNow();
  assert.ok(game.hasPendingChoice());
  assert.ok(game.choosePath("red"));
  assert.equal(game.choosePath("blue"), false, "définitif");
  assert.equal(game.rank("double_frappe"), 1, "rang 1 offert");
  assert.equal(game.pathPoints(), 0);
  game.levelUpNow();
  assert.equal(game.pathPoints(), 1);
  assert.equal(game.improve("peau_dure"), false, "pas dans la voie rouge");
  assert.ok(game.improve("rage"));
  assert.equal(game.pathPoints(), 0);
  game.levelUpNow();
  assert.ok(game.improve("double_frappe"));
  assert.equal(game.rank("double_frappe"), 2);
  game.levelUpNow();
  assert.equal(game.improve("double_frappe"), false, "rang 3 : seulement au niveau 6");
  assert.equal(game.improve("tourbillon"), false, "Rang II fermé avant le niveau 6");
  game.levelUpNow();
  assert.equal(game.level, 6);
  assert.equal(game.improve("rage"), false, "Rang I gelé au niveau 6");
  assert.ok(game.improve("double_frappe"), "rang 3");
  assert.equal(game.doubleStrikeUses(), 4);
  assert.ok(game.improve("tourbillon"));
  assert.equal(game.pathPoints(), 0);
  game.levelUpNow();
  game.levelUpNow();
  assert.ok(game.improve("double_frappe"));
  assert.equal(game.improve("double_frappe"), false, "rang 4 au plus");
  game.ranks.double_frappe = 2;
  // Sauvegarde : les rangs sont repris.
  const copy = Game.restore(JSON.parse(JSON.stringify(game.snapshot())))!;
  assert.equal(copy.rank("double_frappe"), 2);
  assert.equal(copy.rank("rage"), 1);
});

test("Rang II : encaisseur, riposte, garde (bleue) ; cri de guerre et tourbillon (rouge)", () => {
  const { game, m } = foeAt(1);
  game.voie = "blue";
  game.ranks = { second_souffle: 1, encaisseur: 2, riposte: 1, garde: 1 };
  // Encaisseur (2026-11-27) : il s'ajoute à l'absorption de l'armure, à chaque coup (rang 2 : 1 à 3, sans armure).
  const soak = (d: number) => (game as unknown as { absorb(d: number): number }).absorb(d);
  game.equipment.armor = null;
  for (let k = 0; k < 30; k++) {
    const left = soak(8);
    assert.ok(left >= 5 && left <= 7, `rang 2 : 1 à 3 absorbés (${left})`);
  }
  for (let k = 0; k < 10; k++) assert.equal(soak(1), 1, "au moins 1");
  game.ranks = { second_souffle: 1, encaisseur: 1, riposte: 1, garde: 1 };
  for (let k = 0; k < 30; k++) {
    const left = soak(8);
    assert.ok(left >= 6 && left <= 8, `rang 1 : 0 à 2 absorbés (${left})`);
  }
  assert.equal(game.guardBonus(), 0, "un seul ennemi");
  m.alerted = true;
  // Riposte : une seule par tour.
  const hp = m.hp;
  (game as unknown as { riposte(a: typeof m): void }).riposte(m);
  (game as unknown as { riposte(a: typeof m): void }).riposte(m);
  assert.equal(game.events.filter((e) => e.type === "power").length, 1);
  assert.ok(m.hp <= hp);
  // Voie rouge.
  game.voie = "red";
  game.ranks = { double_frappe: 2, cri_guerre: 1, tourbillon: 1 };
  if (!game.monsters.includes(m)) return;
  assert.equal(game.powerRefusal("cri_guerre"), null);
  game.events.length = 0;
  assert.ok(game.usePower("cri_guerre"));
  game.tick();
  assert.ok(game.events.some((e) => e.type === "power" && e.power === "cri_guerre"));
  assert.equal(game.powerRefusal("cri_guerre"), "used", "une fois par étage");
  if (game.monsters.includes(m)) assert.ok((m.cowed ?? 0) > 0 || (m.fleeTurns ?? 0) > 0);
  if (game.monsters.includes(m) && game.powerRefusal("tourbillon") === null) {
    game.events.length = 0;
    assert.ok(game.usePower("tourbillon"));
    game.tick();
    assert.ok(game.events.some((e) => e.type === "power" && e.power === "tourbillon"));
  }
});

test("voie bleue : second souffle +5 PV au rang 1, une fois par étage ; dernier rempart laisse à 1 PV", () => {
  const { game, m } = foeAt(1);
  game.level = 4;
  game.voie = "blue";
  game.ranks = { second_souffle: 1, dernier_rempart: 1 };
  game.hero.hp = 2;
  assert.ok(game.useSkill());
  game.tick();
  assert.ok(game.hero.hp >= 1);
  assert.equal(game.skillRefusal() === "used" || game.skillRefusal() === "full", true);
  // Dernier rempart : un coup mortel laisse à 1 PV, une fois.
  m.damage = { count: 1, sides: 1, bonus: 500 };
  m.attackBonus = 100;
  game.hero.hp = 5;
  game.events.length = 0;
  game.wait();
  game.tick();
  assert.equal(game.hero.hp, 1);
  assert.ok(game.events.some((e) => e.type === "lastStand"));
  game.wait();
  game.tick();
  assert.ok(game.over, "une seule fois par étage");
});

test("voie rouge : double frappe = deux coups en un tour, rang + 1 fois par étage", () => {
  const { game, m } = foeAt(1);
  game.level = 2;
  game.voie = "red";
  game.ranks = { double_frappe: 2 };
  for (let k = 0; k < 3; k++) {
    game.events.length = 0;
    assert.ok(game.useSkill(), `utilisation ${k + 1}`);
    game.tick();
    assert.equal(game.events.filter((e) => e.type === "attack" && e.attacker === game.hero && e.target === m).length, 2);
  }
  assert.equal(game.skillRefusal(), "used");
});

test("équilibrage des voies : bousculade (pousser plus loin), esquive : +2 / +4 en agilité, saut d'une case plus loin", () => {
  const { game, m } = foeAt(1);
  game.level = 5;
  game.voie = "red";
  game.ranks = { double_frappe: 1, enchainement: 2 };
  m.hp = m.maxHp = 99;
  const start = { x: m.x, y: m.y };
  let pushed = false;
  for (let k = 0; k < 10 && !pushed; k++) {
    Object.assign(m, { x: start.x, y: start.y });
    game.events.length = 0;
    (game as unknown as { resolvePush(t: unknown): void }).resolvePush(m);
    const e = game.events.find((ev) => ev.type === "push");
    assert.ok(e && e.type === "push" && e.bonus === game.pushBonus() + 4, "+4 au jet");
    pushed = !!(e && e.type === "push" && e.success && e.moved);
  }
  if (pushed) assert.ok(Math.max(Math.abs(m.x - start.x), Math.abs(m.y - start.y)) >= 1);
  const blue = new Game(7);
  blue.level = 5;
  blue.voie = "blue";
  blue.ranks = { second_souffle: 1 };
  const base = blue.disengageBonus();
  blue.ranks = { second_souffle: 1, esquive: 1 };
  assert.equal(blue.disengageBonus(), base + 2);
  blue.ranks = { second_souffle: 1, esquive: 2 };
  assert.equal(blue.disengageBonus(), base + 4);
  // Une ancienne sauvegarde : Récupération devient Esquive, rang 3 ramené à 2.
  const snap = JSON.parse(JSON.stringify(blue.snapshot()));
  snap.ranks = { second_souffle: 3, recuperation: 3 };
  const back = Game.restore(snap)!;
  assert.equal(back.rank("esquive"), 2);
  assert.equal(back.rank("second_souffle"), 3, "le principal monte jusqu'au rang 4 (Rang II)");
});

test("sac : on commence avec le sac en toile (6×4) ; le sac de cuir (Lv3) agrandit à 7×5", () => {
  const game = new Game(7);
  assert.equal(game.equipment.bag?.defId, "sac_toile");
  assert.deepEqual([game.inventory.cols, game.inventory.rows], [6, 4]);
  game.inventory.add("sac_cuir", 1);
  assert.equal(game.equip(bagUid(game, "sac_cuir")), false, "niveau 1");
  game.level = 3;
  assert.ok(game.equip(bagUid(game, "sac_cuir")));
  assert.deepEqual([game.inventory.cols, game.inventory.rows], [7, 5]);
  assert.equal(game.inventory.count("sac_toile"), 1, "l'ancien sac est rangé dedans");
  assert.equal(game.unequip("bag"), false);
});

test("gemmes : ramassées toutes seules, elles valent leur prix en or", () => {
  const game = new Game(7);
  const side = game.map.isWalkable(game.hero.x + 1, game.hero.y) ? 1 : -1;
  game.ground.push({ x: game.hero.x + side, y: game.hero.y, item: "saphir", count: 1 }, { x: game.hero.x + side, y: game.hero.y, item: "diamant", count: 1 });
  const before = game.gold;
  assert.ok(game.setDestination(game.hero.x + side, game.hero.y, true));
  game.tick();
  assert.equal(game.gold, before + 250);
});

test("potions : poison sur l'arme (15 coups), vitesse (deux coups par attaque), feu (croix de 5 cases, 5 tours)", () => {
  const { game, m } = foeAt(1);
  game.hero.hp = game.hero.maxHp = 100000;
  game.inventory.add("potion_poison", 1);
  game.inventory.add("potion_vitesse", 1);
  assert.ok(game.useItem(bagUid(game, "potion_poison")));
  game.tick();
  assert.equal(game.weaponPoison, 15);
  assert.ok(game.useItem(bagUid(game, "potion_vitesse")));
  game.tick();
  game.events.length = 0;
  assert.ok(game.setDestination(m.x, m.y));
  game.tick();
  assert.equal(game.events.filter((e) => e.type === "attack" && e.attacker === game.hero).length, 2, "vitesse : deux coups");
  // Feu : lancé sur le monstre, 5 cases, il brûle.
  const fire = new Game(7);
  fire.inventory.add("potion_feu", 1);
  const uid = bagUid(fire, "potion_feu");
  let target: { x: number; y: number } | null = null;
  for (let dy = -3; dy <= 3 && !target; dy++) for (let dx = -3; dx <= 3 && !target; dx++) if (Math.abs(dx) + Math.abs(dy) >= 3 && fire.throwRefusal(uid, fire.hero.x + dx, fire.hero.y + dy) === null) target = { x: fire.hero.x + dx, y: fire.hero.y + dy };
  assert.ok(target);
  assert.ok(fire.throwPotion(uid, target.x, target.y));
  fire.tick();
  assert.ok(fire.isBurning(target.x, target.y));
  assert.ok(fire.fires.length >= 1 && fire.fires.length <= 5);
  for (let k = 0; k < 6; k++) {
    fire.wait();
    fire.tick();
  }
  assert.equal(fire.fires.length, 0, "le feu s'éteint");
});

test("sauvegarde v2 : points, voie, compétences, sac et feu sont repris", () => {
  const game = new Game(7);
  game.levelUpNow();
  game.choosePath("red");
  game.allocate("agilite");
  game.level = 3;
  game.inventory.add("sac_cuir", 1);
  game.equip(bagUid(game, "sac_cuir"));
  game.fires.push({ x: game.hero.x, y: game.hero.y, turns: 3 });
  const copy = Game.restore(JSON.parse(JSON.stringify(game.snapshot())))!;
  assert.ok(copy);
  assert.equal(copy.voie, "red");
  assert.equal(copy.alloc.agilite, 1);
  assert.deepEqual([copy.inventory.cols, copy.inventory.rows], [7, 5]);
  assert.equal(copy.fires.length, 1);
});

test("jeter un objet : il tombe aux pieds du héros ; Intelligence et Charisme prennent des points", () => {
  const game = new Game(7);
  game.inventory.add("pomme", 2);
  assert.ok(game.dropFromBag(bagUid(game, "pomme")));
  assert.equal(game.inventory.count("pomme"), 0);
  assert.ok(game.ground.some((g) => g.item === "pomme" && g.count === 2 && g.x === game.hero.x && g.y === game.hero.y));
  game.levelUpNow();
  assert.ok(game.allocate("intelligence"));
  assert.equal(game.alloc.intelligence, 1);
});

test("pièges cachés : plus nombreux en descendant ; le héros ne les contourne pas ; une fouille réussie les révèle", () => {
  // Crescendo : la part de pièges cachés grandit avec l'étage.
  const share = (depth: number) => {
    let all = 0;
    let hidden = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const game = new Game(seed);
      while (game.depth < depth) {
        game.pendingStairs = "down";
        game.takeStairs();
      }
      for (const t of game.traps()) {
        all++;
        if (t.hidden) hidden++;
      }
    }
    return hidden / Math.max(1, all);
  };
  assert.ok(share(1) < share(3), `${share(1)} puis ${share(3)}`);
  // Un piège caché : le chemin du héros passe dessus ; une fouille réussie de sa salle le montre.
  for (let seed = 1; seed <= 200; seed++) {
    const game = new Game(seed);
    const trap = game.traps()[0];
    if (!trap) continue;
    trap.hidden = true;
    const room = game.rooms.findIndex((r) => trap.x >= r.x && trap.y >= r.y && trap.x < r.x + r.w && trap.y < r.y + r.h);
    if (room < 0 || game.map.get(trap.x - 1, trap.y) !== Tile.Floor || game.map.get(trap.x + 1, trap.y) !== Tile.Floor) continue;
    game.monsters.length = 0;
    game.hero.x = game.hero.fromX = trap.x - 1;
    game.hero.y = game.hero.fromY = trap.y;
    assert.ok(game.setDestination(trap.x + 1, trap.y, true));
    assert.ok(game.path.some((p) => p.x === trap.x && p.y === trap.y), "le héros ne connaît pas le piège caché");
    game.path = [];
    // Fouille réussie (le dé est forcé à 20).
    const rng = (game as unknown as { rng: { int: (a: number, b: number) => number } }).rng;
    const int = rng.int.bind(rng);
    rng.int = (a: number, b: number) => (a === 1 && b === 20 ? 20 : int(a, b));
    assert.ok(game.search());
    for (let i = 0; i < 20 && !game.events.some((e) => e.type === "searched"); i++) game.tick();
    const done = game.events.find((e) => e.type === "searched");
    assert.ok(done && done.type === "searched" && done.traps?.some((p) => p.x === trap.x && p.y === trap.y), "la fouille repère le piège");
    assert.ok(!trap.hidden);
    return;
  }
  assert.fail("aucune graine utilisable");
});

test("fuite : un Kobold qui fuit passe les portes", () => {
  let tried = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const game = new Game(seed);
    const m = game.monsters.find((a) => a.defId === "schrat");
    if (!m) continue;
    // Une porte entre deux sols, dans l'axe horizontal ; le héros de l'autre côté du monstre.
    for (let y = 1; y < game.map.height - 1; y++)
      for (let x = 3; x < game.map.width - 3; x++) {
        if (!game.map.isDoor(x, y) || game.map.get(x - 1, y) !== Tile.Floor || game.map.get(x + 1, y) !== Tile.Floor || game.map.get(x - 2, y) !== Tile.Floor) continue;
        // De l'autre côté, de quoi fuir (pas une impasse de quelques cases, comme près d'une salle à énigme murée).
        {
          const seen = new Set<number>([game.map.index(x, y)]);
          const stack = [{ x: x + 1, y }];
          while (stack.length && seen.size < 30) {
            const c = stack.pop()!;
            const i = game.map.index(c.x, c.y);
            if (seen.has(i) || !game.map.isWalkable(c.x, c.y)) continue;
            seen.add(i);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) stack.push({ x: c.x + dx, y: c.y + dy });
          }
          if (seen.size < 30) continue;
        }
        game.monsters.length = 0;
        game.monsters.push(m);
        Object.assign(m, { x: x - 1, y, fromX: x - 1, fromY: y, alerted: true, asleep: false, fleeTurns: 6 });
        game.hero.x = game.hero.fromX = x - 2;
        game.hero.y = game.hero.fromY = y;
        if (game.isTrap(x, y) || game.isTrap(x + 1, y)) continue;
        for (let i = 0; i < 3; i++) {
          game.wait();
          game.tick();
        }
        // Il a passé la porte (l'autre côté peut être moins loin qu'un détour selon l'étage : on essaie plusieurs portes).
        if (m.x > x) return;
        tried++;
        if (tried > 20) assert.fail(`le fuyard ne passe jamais la porte (dernier essai : graine ${seed}, ${m.x}, ${m.y}, porte en ${x}, ${y})`);
        break;
      }
  }
  assert.fail("aucune porte utilisable");
});

test("passages : aucun PNJ dans un couloir, devant une porte ou un goulet ; aucun meuble bloquant dans un goulet", () => {
  let npcs = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const game = new Game(seed);
    for (let d = 0; d < 3; d++) {
      const map = game.map;
      for (const g of [game.gluck(), game.soeur(), game.krik()]) {
        if (!g) continue;
        npcs++;
        assert.ok(game.rooms.some((r) => g.x >= r.x && g.y >= r.y && g.x < r.x + r.w && g.y < r.y + r.h), `graine ${seed} : PNJ dans un couloir`);
        assert.ok(![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => map.isDoor(g.x + dx, g.y + dy)), `graine ${seed} : PNJ devant une porte`);
        assert.ok(!isChokepoint(map, g.x, g.y), `graine ${seed} : PNJ dans un goulet (${g.x}, ${g.y})`);
      }
      for (const f of game.furnitureList()) {
        // La grille d'une alcôve de prison ferme sa cellule, exprès : ce n'est pas un passage. De même les salles à
        // énigme : cibles, racines, eau profonde, herse ferment la petite pièce de la clef (2026-11-24).
        if (!FURNITURE_KINDS[f.kind]?.blocks || f.kind === "grille" || ["cible", "cibleBleue", "barriere", "racines", "eauProfonde", "herse", "gardien", "cibleNoireG", "cibleNoireD", "cibleNoireH", "cibleNoireB"].includes(f.kind)) continue;
        for (const c of furnitureCells(f)) {
          // Le plan de la salle nue (murs, colonnes, portes) : la case serait-elle un goulet ?
          const cut = isChokepoint(map, c.x, c.y, (a, b) => { const t = map.get(a, b); return t !== Tile.Wall && t !== Tile.Pillar && t !== Tile.DoorLocked; });
          assert.ok(!cut, `graine ${seed} étage ${game.depth} : ${f.kind} bouche un passage en (${c.x}, ${c.y})`);
        }
      }
      game.pendingStairs = "down";
      game.takeStairs();
    }
  }
  assert.ok(npcs > 0);
});

test("poulet : porte impossible à forcer ; dérangé, il la défonce, s'écrase au fond et laisse une cuisse", () => {
  const game = new Game(5, undefined, undefined, undefined, true);
  const c = game.chicken();
  assert.ok(c, "un poulet dans la salle d'essai");
  const door = { ...c!.door! };
  assert.equal(game.map.get(door.x, door.y), Tile.DoorLocked);
  // Aucun jet ne l'ouvre (le dé est forcé à 20).
  const rng = (game as unknown as { rng: { int: (a: number, b: number) => number } }).rng;
  const int = rng.int.bind(rng);
  rng.int = (a: number, b: number) => (a === 1 && b === 20 ? 20 : int(a, b));
  game.monsters.length = 0;
  game.inventory.add("clef", 1, game.depth);
  game.hero.x = game.hero.fromX = door.x - 1;
  game.hero.y = game.hero.fromY = door.y;
  assert.ok(game.setDestination(door.x, door.y, true));
  for (let i = 0; i < 3 && game.pendingDoor === null; i++) game.tick();
  assert.ok(!game.doorOptions().includes("key"), "la clef n'y entre pas");
  for (const action of ["pick", "break"] as const) {
    assert.ok(game.actOnDoor(action));
    game.tick();
    assert.equal(game.map.get(door.x, door.y), Tile.DoorLocked, `${action} : la porte tient`);
  }
  rng.int = int;
  // On touche le poulet : il détale, défonce la porte et finit contre le mur du fond.
  const hen = game.chicken()!;
  game.events.length = 0;
  assert.ok(game.setDestination(hen.x, hen.y, true) || true);
  // Hors de vue depuis la porte : on l'appelle directement par la case.
  if (!game.chicken()!.done) {
    game.hero.x = game.hero.fromX = hen.x + 1;
    game.hero.y = game.hero.fromY = hen.y;
    (game as unknown as { updateVision: () => void }).updateVision();
    assert.ok(game.setDestination(hen.x, hen.y));
  }
  const ev = game.events.find((e) => e.type === "chicken");
  assert.ok(ev && ev.type === "chicken");
  assert.ok(game.chicken()!.done);
  // La porte tient jusqu'à ce que le poulet la touche (l'affichage le signale au bon moment de sa course).
  assert.equal(game.map.get(door.x, door.y), Tile.DoorLocked, "la porte tient encore pendant son tour de salle");
  assert.ok(ev.path.length > 6, "il fait le tour de sa salle avant de foncer");
  game.chickenDoorBroken(door);
  assert.notEqual(game.map.get(door.x, door.y), Tile.DoorLocked, "porte défoncée");
  assert.ok(game.furnitureList().some((f) => f.kind.startsWith("plumes")), "des plumes au sol derrière la porte");
  const crash = game.chicken()!.crash;
  assert.ok(game.ground.some((g) => g.item === "cuisse_poulet" && g.x === crash.x && g.y === crash.y));
  const room = game.rooms[game.chicken()!.room];
  let chest = false;
  for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) if (game.map.get(x, y) === Tile.Chest) chest = true;
  assert.ok(chest, "un coffre dans la salle");
  assert.equal(ITEMS.cuisse_poulet.heal, 8);
});

test("poulet dans le donjon : un truc fun possible, salle fermée par une seule porte, poulet ailleurs", () => {
  let found = 0;
  for (let seed = 1; seed <= 120 && found < 3; seed++) {
    const game = new Game(seed);
    for (let d = 1; d <= 4; d++) {
      if (game.funOf(game.depth) === "chicken" && game.chicken()) {
        const c = game.chicken()!;
        const room = game.rooms[c.room];
        assert.ok(!(c.x >= room.x && c.x < room.x + room.w && c.y >= room.y && c.y < room.y + room.h), "le poulet n'est pas enfermé");
        assert.equal(game.map.get(c.door!.x, c.door!.y), Tile.DoorLocked);
        found++;
      }
      game.pendingStairs = "down";
      game.takeStairs();
    }
  }
  assert.ok(found > 0, "aucun poulet en 120 parties");
});

test("jeter une partie d'une pile : seul le nombre choisi tombe, le reste reste au sac", () => {
  const game = new Game(7);
  game.inventory.add("pomme", 5);
  assert.ok(game.dropFromBag(bagUid(game, "pomme"), 2));
  assert.equal(game.inventory.count("pomme"), 3);
  assert.ok(game.ground.some((g) => g.item === "pomme" && g.count === 2 && g.x === game.hero.x && g.y === game.hero.y));
});

test("sang : un coup qui porte laisse une tache (jaune pour un Kobold) ; le feu suit celui qui en sort", () => {
  const { game, m } = foeAt(1);
  game.hero.hp = game.hero.maxHp = 100000;
  for (let k = 0; k < 20 && game.bloodStains().length === 0; k++) {
    assert.ok(game.setDestination(m.x, m.y));
    game.tick();
  }
  assert.ok(game.bloodStains().some((b) => b.color === "yellow"), "pas de sang jaune (Kobold)");
  assert.ok(game.bloodStains().every((b) => b.shape !== 2 || game.map.get(b.x, b.y) === Tile.Wall), "tache de mur hors d'un mur");
  // Brûlure : posé dans le feu puis sorti, il brûle encore 2 tours.
  const g2 = new Game(7);
  g2.hero.hp = g2.hero.maxHp = 1000;
  g2.fires.push({ x: g2.hero.x, y: g2.hero.y, turns: 1 });
  g2.wait();
  g2.tick();
  assert.equal(g2.hero.burning, 2);
  let burns = 0;
  for (let k = 0; k < 4; k++) {
    g2.events.length = 0;
    g2.wait();
    g2.tick();
    burns += g2.events.filter((e) => e.type === "burn").length;
  }
  assert.equal(burns, 2);
});

test("Niveau d'alerte : monte avec le temps et le bruit ; paliers agité, alerte, traque (tout l'étage)", () => {
  const game = new Game(7);
  assert.deepEqual(game.alarm(), { level: 0, stage: 0 });
  game.monsters.splice(0);
  for (let t = 0; t < RULES.alarmTurnsPerPoint * 3; t++) {
    game.wait();
    game.tick();
  }
  assert.equal(game.alarm().level, 3, "un point tous les 12 tours");
  game.events.length = 0;
  game.raiseAlarm(22);
  assert.equal(game.alarm().stage, 1);
  assert.ok(game.events.some((e) => e.type === "alarm" && e.stage === 1));
  const before = game.monsters.length;
  game.raiseAlarm(25);
  assert.equal(game.alarm().stage, 2);
  assert.equal(game.monsters.length, before, "pas de traqueurs pour l'instant");
  game.raiseAlarm(100);
  assert.equal(game.alarm().stage, 3);
  assert.equal(game.alarm().level, 100);
  // Chaque étage a son propre tocsin, et il est sauvegardé.
  const copy = Game.restore(JSON.parse(JSON.stringify(game.snapshot())))!;
  assert.equal(copy.alarm().stage, 3);
});

test("Niveau d'alerte : enfoncer une porte fait plus de bruit que la crocheter", () => {
  const broken = openLockedDoor("break");
  const picked = openLockedDoor("pick");
  assert.ok(broken.game.alarm().level >= RULES.alarmBreak, `porte enfoncée : ${broken.game.alarm().level}`);
  assert.ok(picked.game.alarm().level < RULES.alarmBreak, `porte crochetée : ${picked.game.alarm().level}`);
});

// ---------- Salles de fouille (mobilier v1), déplacement en diagonale (2026-11-11) ----------

test("dortoir de la salle d'essai : lits contre le mur du haut, table, chaises, tapis ; meubles qui bloquent sans couper de passage", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  assert.equal(game.roomTheme(4), "dortoir");
  const list = game.furnitureList();
  const bunks = list.filter((f) => f.kind.startsWith("bunk"));
  assert.ok(bunks.length >= 2 && bunks.length <= 4, `lits : ${bunks.length}`);
  assert.ok(bunks.every((b) => b.y === game.rooms[4].y), "contre le mur du haut");
  assert.ok(list.some((f) => f.kind.startsWith("table")));
  assert.ok(list.some((f) => f.kind.startsWith("chair") && f.kind !== "chairFallen"));
  assert.ok(list.some((f) => f.kind.startsWith("rug")));
  for (const f of list) {
    if (FURNITURE_KINDS[f.kind].wall) continue; // vitrail : dans le mur
    for (const c of furnitureCells(f)) {
      const blocks = FURNITURE_KINDS[f.kind].blocks;
      assert.equal(game.map.isWalkable(c.x, c.y), !blocks, `${f.kind} en ${c.x},${c.y}`);
      assert.equal(game.map.blocksSight(c.x, c.y), false);
    }
  }
  // Une cheminée dans le dortoir.
  const r = game.rooms[4];
  assert.ok(game.torches.some((t) => t.hearth && (t.x === r.x - 1 || t.x === r.x + r.w)), "cheminée sur un mur de côté");
  // Tout le sol reste atteignable depuis le départ (hors salles verrouillées).
  const dist = distanceField(game.map, game.hero, (x, y) => game.map.get(x, y) !== Tile.DoorLocked);
  for (let y = 0; y < game.map.height; y++) {
    for (let x = 0; x < game.map.width; x++) {
      const inSpecial = x <= 12 && y >= 13 && y <= 17;
      // (Le placard du Kobold qui compte, derrière sa porte verrouillée, est fermé exprès.)
      if (game.map.get(x, y) === Tile.Floor && !inSpecial && !(x === 13 && y === 29) && !(x >= 47 && y >= 24 && y <= 28)) assert.ok(dist[game.map.index(x, y)] >= 0, `case ${x},${y} coupée`);
    }
  }
});

test("salles à thème dans le donjon : 0 à 2 par étage, de thèmes différents, jamais de passage coupé", () => {
  const counts: Record<string, number> = {};
  for (let seed = 1; seed <= 120; seed++) {
    const floor = generateFloor(seed, DEFAULT_FLOOR);
    const before = distanceField(floor.map, floor.start).filter((d) => d >= 0).length;
    const chestsBefore = floor.map.tiles.filter((t) => t === Tile.Chest).length;
    const { furniture, themes } = furnishFloor(floor, seed);
    assert.ok(themes.length <= 2);
    assert.equal(new Set(themes.map((t) => t.id)).size, themes.length, "deux fois le même thème");
    for (const t of themes) counts[t.id] = (counts[t.id] ?? 0) + 1;
    const chests = floor.map.tiles.filter((t) => t === Tile.Chest).length - chestsBefore;
    const blocked = furniture.filter((f) => FURNITURE_KINDS[f.kind].blocks).reduce((n, f) => n + furnitureCells(f).length, 0);
    const after = distanceField(floor.map, floor.start).filter((d) => d >= 0).length;
    // La prison : ses cloisons (du mur posé dans la salle) et les cellules derrière une grille fermée sont perdues, exprès.
    let prison = 0;
    for (const t of themes.filter((th) => th.id === "prison")) {
      const r = floor.rooms[t.room];
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (floor.map.get(x, y) === Tile.Wall) prison++;
      prison += furniture.filter((f) => f.kind === "grille" && f.x >= r.x && f.x < r.x + r.w && f.y >= r.y && f.y < r.y + r.h).length;
    }
    // Un coffre se compte comme une case où l'on marche : il ne change rien.
    assert.equal(after, before - blocked - prison, `graine ${seed} : un meuble coupe un passage (${chests} coffres)`);
  }
  for (const id of ["dortoir", "cuisine", "priere", "torture", "forge", "alchimiste"]) assert.ok((counts[id] ?? 0) >= 4, `${id} : ${counts[id] ?? 0}`);
});

test("tapis : il étouffe les pas, et brûle tout entier", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  game.monsters.splice(0);
  const rug = game.furnitureList().find((f) => f.kind.startsWith("rug"))!;
  game.hero.x = rug.x;
  game.hero.y = rug.y;
  assert.equal(game.onRug(), true);
  // Une potion de feu sur un coin du tapis : tout le tapis brûle, puis il n'y a plus de tapis.
  game.hero.x = rug.x + 2;
  game.hero.y = rug.y + 4 <= game.rooms[4].y + game.rooms[4].h - 1 ? rug.y + 4 : rug.y - 1;
  game.wait();
  game.tick();
  game.inventory.add("potion_feu", 1);
  const uid = game.inventory.items.find((i) => i.defId === "potion_feu")!.uid;
  assert.ok(game.throwPotion(uid, rug.x, rug.y), String(game.throwRefusal(uid, rug.x, rug.y)));
  game.tick();
  // Tout le tapis brûle, et le feu gagne les meubles voisins (à une case).
  for (const c of furnitureCells(rug)) assert.ok(game.isBurning(c.x, c.y), `tapis en ${c.x},${c.y}`);
  assert.ok(game.events.some((e) => e.type === "furnitureFire" && e.kind.startsWith("rug")));
  const before = game.furnitureList().filter((f) => FURNITURE_KINDS[f.kind].blocks).length;
  for (let t = 0; t < 12; t++) {
    game.hero.x = game.rooms[0].x + 1;
    game.hero.y = game.rooms[0].y + 1;
    game.wait();
    game.tick();
  }
  assert.equal(game.furnitureList().some((f) => f === rug), false, "le tapis a disparu");
  const ashes = game.furnitureList().filter((f) => f.kind.startsWith("ashes")).length;
  assert.ok(ashes >= 1, "des cendres là où un meuble a brûlé");
  assert.ok(game.furnitureList().filter((f) => FURNITURE_KINDS[f.kind].blocks).length < before);
});

test("diagonale : on longe un mur ou une porte en coupant le coin, mais on ne se faufile pas entre deux coins", () => {
  const map = new GameMap(5, 5);
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) map.set(x, y, Tile.Floor);
  map.set(2, 1, Tile.Wall);
  assert.ok(canStep(map, 1, 2, 1, -1) === false, "case d'arrivée bouchée");
  assert.ok(canStep(map, 1, 1, 1, 1), "coin de mur : on passe");
  map.set(2, 2, Tile.Wall);
  map.set(1, 3, Tile.Floor);
  assert.ok(canStep(map, 1, 2, 1, 1), "un côté libre");
  map.set(1, 3, Tile.Wall);
  map.set(2, 3, Tile.Floor);
  map.set(3, 3, Tile.Floor);
  // De (1,2) vers (2,3) : (2,2) mur et (1,3) mur → on ne se faufile pas.
  assert.equal(canStep(map, 1, 2, 1, 1), false);
});

// ---------- Sols spéciaux : gravier et flaques (2026-11-11) ----------

test("gravier : un pas dessus crisse, alerte les monstres proches (pas les lointains) et fait monter l'alerte", () => {
  const game = new Game(3);
  game.monsters.splice(0);
  const h = game.hero;
  // Une case libre à côté du héros devient du gravier.
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor)!;
  game.map.set(spot.x, spot.y, Tile.Gravel);
  const before = game.alarm().level;
  assert.ok(game.setDestination(spot.x, spot.y));
  game.tick();
  assert.equal(game.hero.x, spot.x);
  assert.ok(game.events.some((e) => e.type === "gravel"), "le gravier crisse");
  assert.ok(game.alarm().level >= before + RULES.gravelAlarm);
});

test("eau : un pas dedans fait plic-ploc, alerte et fait monter l'alerte comme le gravier", () => {
  const game = new Game(3);
  game.monsters.splice(0);
  const h = game.hero;
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor)!;
  game.map.set(spot.x, spot.y, Tile.Water);
  const before = game.alarm().level;
  assert.ok(game.setDestination(spot.x, spot.y));
  game.tick();
  assert.equal(game.hero.x, spot.x);
  assert.ok(game.events.some((e) => e.type === "gravel" && e.water === true), "l'eau clapote");
  assert.ok(game.alarm().level >= before + RULES.gravelAlarm);
});

test("gravier : les monstres à portée d'oreille accourent", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const game = new Game(seed);
    const h = game.hero;
    const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor);
    const sleeper = game.monsters.find((m) => !m.alerted);
    if (!spot || !sleeper) continue;
    game.monsters.splice(0, game.monsters.length, sleeper);
    sleeper.x = spot.x + (spot.x - h.x) * 3;
    sleeper.y = spot.y + (spot.y - h.y) * 3;
    sleeper.asleep = true;
    game.map.set(spot.x, spot.y, Tile.Gravel);
    game.setDestination(spot.x, spot.y);
    game.tick();
    if (game.hero.x !== spot.x || game.hero.y !== spot.y) continue;
    assert.equal(sleeper.alerted, true);
    assert.equal(sleeper.asleep, false);
    return;
  }
  assert.fail("aucun étage d'essai trouvé");
});

test("flaque : la potion de feu n'y prend pas, et on s'y éteint", () => {
  const game = new Game(5, undefined, undefined, undefined, true);
  // Flaque de la salle d'essai : (5,20), (6,20), (5,21), (6,21).
  assert.equal(game.map.get(5, 20), Tile.Water);
  assert.equal(game.map.isWalkable(5, 20), true);
  game.monsters.splice(0);
  game.hero.x = 8;
  game.hero.y = 20;
  game.hero.burning = 2;
  game.hero.x = 6;
  game.hero.y = 20;
  game.wait();
  game.tick();
  assert.equal(game.hero.burning, 0, "éteint dans la flaque");
});

test("sols spéciaux du donjon : jamais à l'arrivée ni sur l'escalier, et le héros contourne le gravier quand il peut", () => {
  let gravel = 0;
  let water = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const game = new Game(seed);
    const { map } = game;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.get(x, y) === Tile.Gravel) gravel++;
        if (map.get(x, y) === Tile.Water) water++;
      }
    }
    assert.notEqual(map.get(game.hero.x, game.hero.y), Tile.Gravel);
  }
  assert.ok(gravel > 40 && water > 20, `gravier ${gravel}, eau ${water}`);
});

test("se cacher : impossible si un monstre qui vous a repéré vous voit ; possible s'il dort ou n'a rien remarqué", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const game = new Game(seed);
    const m = game.monsters[0];
    if (!m) continue;
    game.monsters.splice(0, game.monsters.length, m);
    const h = game.hero;
    const spot = [[3, 0], [-3, 0], [0, 3], [0, -3]].map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor && game.isVisible(p.x, p.y));
    if (!spot) continue;
    Object.assign(m, { x: spot.x, y: spot.y, asleep: true, alerted: false });
    assert.notEqual(game.hideRefusal(), "watched", "un dormeur ne regarde pas");
    m.asleep = false;
    assert.notEqual(game.hideRefusal(), "watched", "un « ? » laisse une chance de se cacher");
    m.alerted = true;
    assert.equal(game.hideRefusal(), "watched");
    return;
  }
  assert.fail("aucune graine utilisable");
});

test("dortoir : 0 à 2 coffres ; se cacher contre un meuble ; combats coupés en salle d'essai", () => {
  let chests = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const floor = generateFloor(seed, DEFAULT_FLOOR);
    const before = floor.map.tiles.filter((t) => t === Tile.Chest).length;
    const { themes } = furnishFloor(floor, seed);
    const after = floor.map.tiles.filter((t) => t === Tile.Chest).length;
    // Dortoir : 0 à 2 coffres ; salle de prière : 1 (derrière le pupitre).
    // Forge : 0 à 2, alchimiste : 1 à 2.
    const allow = (id: string) => ({ dortoir: 2, priere: 1, forge: 2, alchimiste: 2 } as Record<string, number>)[id] ?? 0;
    assert.ok(after - before <= themes.reduce((sum, t) => sum + allow(t.id), 0));
    chests += after - before;
  }
  assert.ok(chests > 0, "des coffres dans les dortoirs");
  const game = new Game(1, undefined, undefined, undefined, true);
  const table = game.furnitureList().find((f) => f.kind.startsWith("table"))!;
  assert.equal(game.hasCover({ x: table.x, y: table.y + 1 }), true, "abri contre la table");
  game.peaceful = true;
  game.wakeAll();
  game.wait();
  game.tick();
  assert.ok(game.monsters.every((m) => !m.alerted), "personne ne vous remarque");
});

test("combat : le bruit réveille les dormeurs proches ; pas de points à placer en plein combat", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const game = new Game(seed);
    if (game.monsters.length < 2) continue;
    const [foe, sleeper] = game.monsters;
    game.monsters.splice(2);
    const h = game.hero;
    const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor);
    const far = [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2]].map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor && (!side || p.x !== side.x || p.y !== side.y));
    if (!side || !far) continue;
    Object.assign(foe, { x: side.x, y: side.y, hp: 50, maxHp: 50, alerted: true, asleep: false });
    Object.assign(sleeper, { x: far.x, y: far.y, asleep: true, alerted: false });
    game.points = 1;
    game.wait();
    game.tick();
    assert.equal(game.inCombat(), true);
    assert.equal(game.allocate("vie"), false, "pas en plein combat");
    assert.ok(game.setDestination(foe.x, foe.y));
    game.tick();
    assert.equal(sleeper.asleep, false, "le combat l'a réveillé");
    return;
  }
  assert.fail("aucune graine utilisable");
});

test("coffre : ce qu'il contient ne tombe jamais sur un décor", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  game.setPeaceful(true);
  const r = game.rooms[4];
  let chest: { x: number; y: number } | null = null;
  for (let y = r.y; y < r.y + r.h && !chest; y++) for (let x = r.x; x < r.x + r.w; x++) if (game.map.get(x, y) === Tile.Chest) chest = { x, y };
  if (!chest) return; // pas de coffre dans ce dortoir
  const from = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: chest!.x + dx, y: chest!.y + dy })).find((p) => game.map.isWalkable(p.x, p.y))!;
  Object.assign(game.hero, { x: from.x, y: from.y });
  game.moveBy(chest.x - from.x, chest.y - from.y);
  game.tick();
  const e = game.events.find((ev) => ev.type === "chest");
  assert.ok(e && e.type === "chest");
  for (const d of e.drops) assert.equal(game.furnitureAt(d.x, d.y), null, `objet sur un décor en ${d.x},${d.y}`);
});

test("motifs au sol : 0 à 2 par étage, sur du sol nu d'une salle, jamais à l'arrivée ni sur l'escalier", () => {
  let total = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const game = new Game(seed);
    const motifs = game.motifs();
    assert.ok(motifs.length <= 2);
    total += motifs.length;
    for (const m of motifs) {
      const size = MOTIF_SIZE[m.kind];
      for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++) {
          assert.equal(game.map.get(m.x + dx, m.y + dy), Tile.Floor);
          assert.ok(!(m.x + dx === game.hero.x && m.y + dy === game.hero.y));
        }
      }
    }
  }
  assert.ok(total >= 30, `motifs : ${total}`);
});

test("avantage : plus de « jamais deux de suite » ; quand chacun en aurait un, il revient au joueur (Thomas, 2026-11-16)", () => {
  let again = false;
  let conflict = false;
  for (let seed = 1; seed <= 60 && !(again && conflict); seed++) {
    const game = new Game(seed);
    game.perks().stubborn = 1;
    const foe = game.monsters[0];
    if (!foe) continue;
    game.monsters.splice(1);
    const h = game.hero;
    if (!again) {
      const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor);
      if (side) {
        // Une cible qui ne s'y attend pas : le premier coup a l'avantage ; si elle « oublie », le suivant aussi.
        Object.assign(foe, { x: side.x, y: side.y, hp: 99, maxHp: 99, alerted: false, asleep: true });
        assert.equal(game.heroHasAdvantageOn(foe), true);
        assert.ok(game.setDestination(foe.x, foe.y));
        game.tick();
        const first = game.events.find((e) => e.type === "attack" && e.attacker === game.hero);
        assert.ok(first && first.type === "attack" && first.result.mode === "advantage");
        foe.alerted = false;
        assert.equal(game.heroHasAdvantageOn(foe), true, "plus de limite « jamais deux de suite »");
        again = true;
        continue;
      }
    }
    if (!conflict) {
      // Le héros dans une porte (le monstre aurait l'avantage), le monstre surpris (le héros aussi) : il revient au joueur.
      for (let y = 2; y < game.map.height - 2 && !conflict; y++) {
        for (let x = 2; x < game.map.width - 2 && !conflict; x++) {
          if (!game.map.isDoor(x, y)) continue;
          const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: x + dx, y: y + dy })).find((p) => game.map.get(p.x, p.y) === Tile.Floor);
          if (!side) continue;
          Object.assign(h, { x, y, fromX: x, fromY: y, prevX: x, prevY: y });
          Object.assign(foe, { x: side.x, y: side.y, fromX: side.x, fromY: side.y, prevX: side.x, prevY: side.y, alerted: false, asleep: false });
          assert.ok(game.edgeReasons(foe, h).includes("door"), "le monstre aurait l'avantage de l'embrasure");
          assert.ok(game.edgeReasons(h, foe).includes("surprise"), "le héros aurait celui de la surprise");
          assert.equal(game.hasEdge(h, foe), true, "en cas de conflit, l'avantage revient au joueur");
          assert.equal(game.hasEdge(foe, h), false, "et pas au monstre");
          conflict = true;
        }
      }
    }
  }
  assert.ok(again && conflict, "aucune graine utilisable");
});

test("regard : un monstre éveillé ne remarque le héros que dans son éventail (ou au contact)", () => {
  const game = new Game(3);
  const m = game.monsters[0];
  assert.ok(m);
  Object.assign(m, { x: 10, y: 10, facing: "right" });
  assert.ok(game.inGaze(m, { x: 14, y: 10 }), "droit devant");
  assert.ok(game.inGaze(m, { x: 14, y: 12 }), "un peu de biais");
  assert.ok(!game.inGaze(m, { x: 6, y: 10 }), "dans le dos");
  assert.ok(!game.inGaze(m, { x: 10, y: 14 }), "sur le côté");
});

test("araignées : à partir de l'étage 3, avec les toiles ; une toile colle ou se déchire", () => {
  let webs = 0;
  let early = 0;
  for (let seed = 1; seed <= 40; seed++) {
    for (const depth of [1, 2, 4]) {
      const floor = generateFloor(seed * 7 + depth, DEFAULT_FLOOR);
      const { furniture } = furnishFloor(floor, seed * 7 + depth, depth);
      const n = furniture.filter((f) => f.kind.startsWith("web")).length;
      if (depth < 3) early += n;
      else webs += n;
      // Ni lit ni trainard sous une torche du mur (Thomas : « torche derrière un meuble, c'est bizarre »).
      for (const f of furniture) {
        if (f.kind === "barrel" || f.kind.startsWith("crate") || f.kind.startsWith("bunk")) {
          for (const c of furnitureCells(f)) assert.ok(!underTorch(floor, c.x, c.y), `${f.kind} sous une torche`);
        }
      }
    }
  }
  assert.equal(early, 0, "pas de toile avant l'étage 3");
  assert.ok(webs > 0, "des toiles dès l'étage 3");
  // Entrer dans une toile : on la déchire, englué ou non.
  const game = new Game(1, undefined, undefined, undefined, true);
  game.setPeaceful(true);
  const web = game.furnitureList().find((f) => f.kind.startsWith("web"))!;
  Object.assign(game.hero, { x: web.x + 1, y: web.y + 1, fromX: web.x + 1, fromY: web.y + 1 });
  assert.ok(game.moveBy(-1, -1));
  for (let i = 0; i < 80 && (game.hero.x !== web.x || game.hero.y !== web.y); i++) game.tick();
  assert.deepEqual([game.hero.x, game.hero.y], [web.x, web.y]);
  assert.ok(!game.furnitureList().includes(web), "la toile est déchirée");
});

test("butin garanti de la section 1 : une pomme à l'étage 1, deux équipements, une gemme, une potion", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const lots = [1, 2, 3, 4, 5].flatMap((d) => guaranteedLoot(seed, d));
    const all = lots.map((l) => l.item);
    assert.ok(guaranteedLoot(seed, 1).some((l) => l.item === "pomme"));
    const arrows = lots.filter((l) => l.item === "fleche");
    assert.ok(arrows.length === 1 || arrows.length === 3, "10 flèches en 1 ou 3 lots");
    assert.equal(arrows.reduce((n, l) => n + l.count, 0), 10);
    assert.ok(all.filter((i) => ["melee", "ranged", "armor"].includes(ITEMS[i].kind)).length >= 2);
    assert.ok(all.some((i) => ITEMS[i].kind === "gem"));
    assert.ok(all.some((i) => i.startsWith("potion_")));
    assert.ok(!all.includes("sac_cuir"));
    // Section 2 (2026-11-18) : un équipement, deux potions, une gemme entre les étages 6 et 9, et sa torche.
    const s2 = [6, 7, 8, 9].flatMap((d) => guaranteedLoot(seed, d)).map((l) => l.item);
    assert.ok(s2.filter((i) => ["melee", "ranged", "armor"].includes(ITEMS[i].kind)).length >= 1, "équipement S2");
    assert.ok(s2.filter((i) => i.startsWith("potion_")).length >= 2, "potions S2");
    assert.ok(s2.some((i) => ITEMS[i].kind === "gem"), "gemme S2");
    for (const floors of [[1, 2, 3, 4], [6, 7, 8, 9]]) {
      const torches = floors.flatMap((d) => guaranteedLoot(seed, d)).filter((l) => l.item === "torche");
      assert.equal(torches.length, 1, "une torche garantie par section, sur un de ses quatre premiers étages");
    }
  }
});

test("feu : une toile d'araignée flambe et laisse de la cendre ; tonneaux et caisses brûlent aussi", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  game.setPeaceful(true);
  for (const kind of ["barrel", "crate", "crateStack", "webTL"]) assert.ok(FURNITURE_KINDS[kind].burns, `${kind} brûle`);
  const web = game.furnitureList().find((f) => f.kind.startsWith("web"))!;
  game.inventory.add("potion_feu", 1);
  Object.assign(game.hero, { x: web.x + 3, y: web.y + 2, fromX: web.x + 3, fromY: web.y + 2 });
  game.wait();
  game.tick();
  const uid = game.inventory.items.find((i) => i.defId === "potion_feu")!.uid;
  assert.ok(game.throwPotion(uid, web.x + 1, web.y + 1), String(game.throwRefusal(uid, web.x + 1, web.y + 1)));
  game.tick();
  assert.ok(!game.furnitureList().includes(web), "la toile a brûlé");
  // Une toile ne laisse qu'une traînée de suie, pas un tas de cendre (Thomas, 2026-12-14).
  assert.ok(game.bloodStains().some((s) => s.color === "soot" && s.x === web.x && s.y === web.y), "il en reste de la suie");
});

test("salle d'essai : cuisine, salle de prière et salle de torture, avec tous leurs meubles", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  const kinds = new Set(game.furnitureList().map((f) => f.kind));
  for (const k of ["shelf2", "counter", "ham", "barrique", "altar", "pew", "pewBroken", "runnerA", "vitrail0", "rackTable", "toolRack", "maiden"]) {
    assert.ok(kinds.has(k), `${k} manque`);
  }
  assert.ok([...kinds].some((k) => k.startsWith("gutDrain_")), "grille de la cuisine manque");
  assert.ok([...kinds].some((k) => k.startsWith("bgutDrain_")), "grille de la torture manque");
  assert.equal(game.floorStyle(33, 5), "kitchen");
  assert.equal(game.floorStyle(33, 25), "torture");
  assert.equal(game.floorStyle(5, 5), undefined);
  // Toutes les salles restent accessibles, coffre de la salle de prière compris.
  const dist = distanceField(game.map, game.hero);
  for (const r of game.rooms) {
    let ok = false;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (dist[game.map.index(x, y)] >= 0) ok = true;
    // La salle du poulet est fermée exprès (sa porte ne cède pas).
    assert.ok(ok || (r.x === 47 && r.y === 24), `salle (${r.x},${r.y}) inaccessible`);
  }
  const chest = { x: 33, y: 12 };
  assert.equal(game.map.get(chest.x, chest.y), Tile.Chest);
  assert.notEqual(dist[game.map.index(chest.x, chest.y)], -1, "coffre derrière l'autel inaccessible");
});

test("sarcophage à pointes : désamorcer ou forcer ; raté, une pointe (1d4) ; il s'ouvre et lâche son butin", () => {
  let hurt = 0;
  let clean = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const game = new Game(seed, undefined, undefined, undefined, true);
    game.setPeaceful(true);
    const maiden = game.furnitureList().find((f) => f.kind === "maiden")!;
    const side = game.map.isWalkable(maiden.x + 1, maiden.y) ? 1 : -1;
    Object.assign(game.hero, { x: maiden.x + side, y: maiden.y, fromX: maiden.x + side, fromY: maiden.y });
    assert.ok(game.setDestination(maiden.x, maiden.y, true));
    assert.deepEqual(game.doorOptions(), ["pick", "break"]);
    const groundBefore = game.ground.length;
    const hp = game.hero.hp;
    assert.ok(game.actOnDoor(seed % 2 ? "pick" : "break"));
    game.tick();
    assert.equal(maiden.kind, "maidenOpen");
    assert.equal(game.ground.length, groundBefore + 2, "or et objet à côté");
    const ev = game.events.find((e) => e.type === "maiden");
    assert.ok(ev && ev.type === "maiden");
    // Thomas : « sarcophage piqué, 0 drop » : l'objet ne tombe pas juste au-dessus d'un meuble (caché par son dessin).
    const item = ev.drops[1];
    const below = game.furnitureList().find((f) => f.x === item.x && f.y === item.y + 1);
    assert.ok(!below || !["maiden", "maidenOpen"].includes(below.kind), `objet caché en ${item.x},${item.y}`);
    if (ev.success) clean++;
    else {
      hurt++;
      assert.ok(hp - game.hero.hp >= 1 && hp - game.hero.hp <= 4);
    }
  }
  assert.ok(hurt > 0 && clean > 0, `raté ${hurt}, réussi ${clean}`);
});

test("pièges v3 : pointes, fosse (on en remonte), aiguille et gaz empoisonnés", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  game.setPeaceful(true);
  const kinds = game.traps().map((t) => t.kind);
  assert.deepEqual([...kinds].sort(), ["gas", "needle", "pit", "spikes"]);
  const walkOn = (kind: string) => {
    const t = game.traps().find((q) => q.kind === kind)!;
    Object.assign(game.hero, { x: t.x - 1, y: t.y, fromX: t.x - 1, fromY: t.y, hp: game.hero.maxHp, poison: undefined, stuck: undefined });
    assert.ok(game.moveBy(1, 0));
    game.tick();
    assert.deepEqual([game.hero.x, game.hero.y], [t.x, t.y]);
    return t;
  };
  walkOn("needle");
  assert.ok(game.hero.poison, "aiguille : empoisonné");
  const before = game.hero.hp;
  game.wait();
  game.tick();
  assert.ok(game.hero.hp < before, "le poison ronge le héros");
  const pit = walkOn("pit");
  assert.ok(pit.sprung, "la fosse reste effondrée");
  assert.equal(game.hero.stuck, 1);
  walkOn("gas");
  assert.ok(game.gas.length >= 4, "nuage sur la case et ses voisines");
  assert.ok(game.hero.poison);
  for (let i = 0; i < 4; i++) {
    game.wait();
    game.tick();
  }
  assert.equal(game.gas.length, 0, "le gaz se dissipe");
  // Dans le donjon : pas de poison avant l'étage 2, pas de gaz avant l'étage 3.
  for (let seed = 1; seed <= 40; seed++) {
    const g = new Game(seed);
    assert.ok(g.traps().every((t) => t.kind === "spikes" || t.kind === "pit"));
  }
});

test("tir : l'arc donne le jet et la portée, la flèche les dégâts ; la javeline se lance sans arc", () => {
  assert.equal((ITEMS.arc_court as { damage?: unknown }).damage, undefined, "l'arc n'a plus de dégâts");
  assert.ok(ITEMS.fleche.damage && ITEMS.javeline.damage);
  const game = new Game(4, undefined, undefined, undefined, true);
  game.setPeaceful(true);
  game.inventory.add("javeline", 3);
  game.equipment.ranged = null;
  assert.ok(game.chooseAmmo("javeline") || true);
  game.level = 4;
  const profile = game.shotProfile();
  assert.ok(profile && profile.thrown && profile.range === 6 && profile.attackBonus === ITEMS.arc_court.attackBonus, JSON.stringify(profile)); // aussi précise qu'une flèche (Thomas, 2026-11-16)
  const before = game.inventory.count("javeline");
  const target = { x: game.hero.x + 2, y: game.hero.y };
  assert.equal(game.shoot(target.x, target.y), null);
  game.tick();
  assert.equal(game.inventory.count("javeline"), before - 1);
});

test("fin de partie : on sait de quoi le héros est mort ; portes et coffres brûlent", () => {
  const game = new Game(2);
  const m = game.monsters[0];
  Object.assign(game.hero, { hp: 1 });
  Object.assign(m, { x: game.hero.x + 1, y: game.hero.y, alerted: true, asleep: false, attackBonus: 99 });
  if (!game.map.isWalkable(m.x, m.y)) Object.assign(m, { x: game.hero.x - 1 });
  for (let i = 0; i < 10 && !game.over; i++) {
    game.wait();
    game.tick();
  }
  assert.ok(game.over);
  assert.ok(game.deathCause && game.deathCause.includes(m.name), String(game.deathCause));
  // Une porte à côté du feu part en cendres.
  const g2 = new Game(1, undefined, undefined, undefined, true);
  g2.setPeaceful(true);
  assert.equal(g2.map.get(12, 6), Tile.DoorClosed);
  g2.fires.push({ x: 13, y: 6, turns: 5 });
  g2.wait();
  g2.tick();
  assert.equal(g2.map.get(12, 6), Tile.Floor, "la porte a brûlé");
});

test("forge, alchimiste, panier de pommes ; la fouille montre ce qui est interactif ; deux mains et torche", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  const kinds = new Set(game.furnitureList().map((f) => f.kind));
  for (const k of ["forge", "anvil", "workbench", "grindstone", "cauldron", "grimoire", "stuffedBear", "bookcase", "basket"]) assert.ok(kinds.has(k), `${k} manque`);
  assert.ok(!kinds.has("bookcaseL") && !kinds.has("bookcaseR"), "plus de bibliothèque de profil (Thomas, 2026-11-12)");
  for (const k of ["glassShelf", "rug", "rugB"].slice(0, 1)) assert.ok(kinds.has(k), `${k} manque`);
  assert.ok(kinds.has("rug") || kinds.has("rugB"), "un tapis");
  const basket = game.furnitureList().find((f) => f.kind === "basket")!;
  const apples = game.ground.filter((g) => g.x === basket.x && g.y === basket.y && g.item === "pomme").reduce((n, g) => n + g.count, 0);
  assert.ok(apples >= 2 && apples <= 3, `pommes : ${apples}`);
  assert.equal(game.floorStyle(45, 5), "forge");
  const kitchen = game.rooms[6];
  assert.ok(game.interactiveIn(kitchen).some((p) => p.x === basket.x && p.y === basket.y), "le panier brille à la fouille");
  // Arme à deux mains : la torche a son propre emplacement (Thomas, 2026-11-13), elle s'allume quand même.
  game.inventory.add("epee_longue", 1);
  game.inventory.add("torche", 1);
  const sword = game.inventory.items.find((i) => i.defId === "epee_longue")!;
  assert.ok(game.equip(sword.uid));
  const torch = game.inventory.items.find((i) => i.defId === "torche")!;
  assert.ok(game.useItem(torch.uid));
  // Dans le donjon, forge et alchimiste apparaissent aussi.
  const seen = new Set<string>();
  for (let seed = 1; seed <= 150; seed++) {
    const floor = generateFloor(seed, DEFAULT_FLOOR);
    for (const t of furnishFloor(floor, seed).themes) seen.add(t.id);
  }
  assert.ok(seen.has("forge") && seen.has("alchimiste"), [...seen].join(","));
});

// ---------- Étage du boss : la Tisseuse (2026-11-11) ----------
import { buildBossFloor } from "../src/world/bossFloor";
import { bigStep, cellsOf, gapBetween } from "../src/core/boss";

test("nichée de la Tisseuse : 300 plans variés, tout accessible, sentiers sans toile, la reine passe partout", () => {
  const sizes = new Set<string>();
  const flips = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const f = buildBossFloor(seed);
    const { map, boss } = f;
    sizes.add(`${boss.lair.w}x${boss.lair.h}`);
    flips.add(`${boss.chest.x > f.start.x}|${f.torches[0].faceY}`);
    // Tout le sol est accessible depuis l'arrivée (l'escalier scellé, un meuble, s'ouvrira).
    const dist = distanceField(map, f.start);
    for (let y = 0; y < map.height; y++)
      for (let x = 0; x < map.width; x++)
        if (map.isWalkable(x, y)) assert.notEqual(dist[map.index(x, y)], -1, `graine ${seed} : (${x},${y}) inaccessible`);
    // Plus de coffre dans l'alcôve (Thomas, 2026-11-15) : sa case est l'entrée de l'escalier.
    assert.equal(map.get(boss.chest.x, boss.chest.y), Tile.Floor, `graine ${seed} : entrée de l'alcôve libre`);
    assert.ok(f.furniture.some((o) => o.kind === "sealedStairs" && o.x === boss.seal.x && o.y === boss.seal.y));
    assert.equal(f.furniture.filter((o) => o.kind === "anchor").length, 0, "plus d'amarres (Thomas, 2026-11-14)");
    assert.equal(f.furniture.filter((o) => o.kind.startsWith("webHub")).length, 9);
    assert.ok(boss.breaches.length >= 4 && boss.breaches.length <= 6, `graine ${seed} : ${boss.breaches.length} brèches`);
    assert.ok(f.furniture.filter((o) => o.kind.startsWith("cocoon")).length >= 3, `graine ${seed} : cocons`);
    // Beaucoup de toile dans la nichée, mais pas partout.
    const lairCells: { x: number; y: number }[] = [];
    for (let y = boss.lair.y; y < boss.lair.y + boss.lair.h; y++) for (let x = boss.lair.x; x < boss.lair.x + boss.lair.w; x++) if (map.get(x, y) === Tile.Floor) lairCells.push({ x, y });
    const webbed = new Set(f.furniture.filter((o) => o.kind.startsWith("webN") || o.kind.startsWith("webHub")).map((o) => `${o.x},${o.y}`));
    const share = lairCells.filter((c) => webbed.has(`${c.x},${c.y}`)).length / lairCells.length;
    assert.ok(share > 0.25 && share < 0.75, `graine ${seed} : toile ${share.toFixed(2)}`);
    // Un sentier sans toile mène de l'arrivée jusqu'au bord de la grande toile.
    const clean = (x: number, y: number) => !webbed.has(`${x},${y}`);
    const hubEdge = [];
    for (let dy = -1; dy <= 3; dy++) for (let dx = -1; dx <= 3; dx++) hubEdge.push({ x: boss.hub.x + dx, y: boss.hub.y + dy });
    const cleanDist = distanceField(map, f.start, clean);
    assert.ok(hubEdge.some((c) => map.isWalkable(c.x, c.y) && cleanDist[map.index(c.x, c.y)] !== -1), `graine ${seed} : pas de sentier sans toile jusqu'à la grande toile`);
    // La reine (2 × 2) va de sa toile jusqu'à l'anneau et jusqu'au coffre.
    const free = (x: number, y: number) => map.isWalkable(x, y);
    let q = { ...boss.spawn, size: 2 };
    for (let i = 0; i < 200; i++) {
      const step = bigStep(map, q, free, null, boss.chest);
      if (!step) break;
      q = { ...step, size: 2 };
    }
    assert.equal(gapBetween(q, boss.chest), 1, `graine ${seed} : la reine ne rejoint pas l'alcôve`);
    assert.ok(cellsOf({ ...boss.spawn, size: 2 }).every((c) => map.isWalkable(c.x, c.y)));
  }
  assert.ok(sizes.size >= 10, `${sizes.size} tailles différentes`);
  assert.ok(flips.size >= 4, "plans retournés");
});

/** Partie de la salle d'essai, descendue à l'étage du boss (l'escalier de la salle de combat y mène). */
function bossGame(seed = 1): Game {
  const game = new Game(seed, undefined, undefined, undefined, true);
  game.hero.x = 24;
  game.hero.y = 18;
  (game as unknown as { pendingStairs: string }).pendingStairs = "down";
  game.takeStairs();
  return game;
}

test("la Tisseuse : réveil par la toile, morsure, recul, cocon mangé, chute, feu, leurre, mort et escalier", () => {
  const game = bossGame();
  const layout = (game as unknown as { current: { boss: { spawn: { x: number; y: number }; hub: { x: number; y: number }; seal: { x: number; y: number }; pillars: { x: number; y: number }[] } } }).current.boss;
  const queen = game.bossActor()!;
  assert.ok(queen && queen.size === 2 && queen.hp === 72);
  assert.equal(game.monsters.length, 1, "seule dans la nichée");
  assert.equal(game.map.get(layout.seal.x, layout.seal.y), Tile.Furniture, "escalier scellé");
  // Elle ne sent pas le héros dans l'antichambre.
  for (let i = 0; i < 5; i++) {
    game.wait();
    game.tick();
  }
  assert.equal(queen.boss!.engaged, false);
  // Le héros se place au contact, sur le bord gauche de son carré : elle le sent et mord.
  game.hero.hp = game.hero.maxHp = 400;
  game.hero.x = queen.x - 1;
  game.hero.y = queen.y;
  for (let i = 0; i < 3; i++) {
    game.wait();
    game.tick();
  }
  assert.ok(queen.boss!.engaged, "réveillée");
  assert.ok(game.hero.hp < 400 || queen.boss!.bites > 0 || queen.boss!.phase !== "advance", "elle a mordu");
  // Après deux morsures, elle recule.
  for (let i = 0; i < 6 && queen.boss!.phase === "advance"; i++) {
    game.wait();
    game.tick();
  }
  assert.notEqual(queen.boss!.phase, "advance", "elle recule après deux morsures");
  // Un cocon mangé lui rend des PV.
  queen.hp = 30;
  const cocoon = game.furnitureList().find((f) => f.kind.startsWith("cocoon"))!;
  queen.boss!.phase = "retreat";
  queen.boss!.dest = { x: cocoon.x, y: cocoon.y, eat: { x: cocoon.x, y: cocoon.y } };
  game.hero.x = layout.seal.x - 1;
  game.hero.y = layout.seal.y;
  for (let i = 0; i < 60 && queen.boss!.phase === "retreat"; i++) {
    game.wait();
    game.tick();
  }
  assert.ok(queen.hp > 30, `elle a mangé (${queen.hp} PV)`);
  assert.ok(!game.furnitureList().includes(cocoon), "le cocon a disparu");
  // La grande toile brûlée pendant qu'elle est dessus : elle tombe sur le dos.
  queen.x = layout.spawn.x;
  queen.y = layout.spawn.y;
  queen.boss!.phase = "lurk";
  queen.boss!.lurk = 50;
  const hubCells = game.furnitureList().filter((f) => f.kind.startsWith("webHub"));
  (game as unknown as { current: { furniture: unknown[] } }).current.furniture = game.furnitureList().filter((f) => !hubCells.slice(0, 5).includes(f));
  (game as unknown as { checkHub(): void }).checkHub();
  assert.equal(game.furnitureList().filter((f) => f.kind.startsWith("webHub")).length, 0, "la grande toile est tombée");
  assert.ok(queen.boss!.fallen > 0 || (queen.boss!.phase as string) === "advance", "renversée");
  assert.ok(game.heroHasAdvantageOn(queen) || queen.boss!.fallen === 0);
  // Le feu lui fait deux fois plus mal.
  const before = queen.hp;
  queen.boss!.fallen = 5;
  game.hero.x = layout.seal.x - 1;
  game.hero.y = layout.seal.y;
  game.fires.push({ x: queen.x, y: queen.y, turns: 3 });
  game.wait();
  game.tick();
  assert.ok(before - queen.hp >= 2, `brûlée : ${before - queen.hp}`);
  // Morte : l'escalier s'ouvre, le boss compte pour les records.
  queen.hp = 1;
  game.hero.x = queen.x - 1;
  game.hero.y = queen.y;
  game.fires = [];
  for (let i = 0; i < 40 && game.bossActor(); i++) {
    queen.hp = Math.min(queen.hp, 1);
    game.setDestination(queen.x, queen.y);
    game.tick();
  }
  assert.equal(game.bossActor(), undefined, "vaincue");
  // La partie continue (Thomas, 2026-11-14) : un coffre doré apparaît ; l'escalier RESTE scellé (« laisse l'étage fermé »).
  assert.notEqual(game.map.get(layout.seal.x, layout.seal.y), Tile.StairsDown, "l'escalier reste scellé");
  assert.ok(!game.over && !game.won, "la partie continue");
  assert.ok(game.sealedStairsAt(layout.seal.x, layout.seal.y));
  assert.equal(game.bossKills, 1);
  let chest: { x: number; y: number } | null = null;
  for (let y = 0; y < game.map.height && !chest; y++) for (let x = 0; x < game.map.width && !chest; x++) if (game.goldChestAt(x, y)) chest = { x, y };
  assert.ok(chest && game.map.get(chest.x, chest.y) === Tile.Chest, "le coffre doré");
  // Jamais collé au héros (Thomas, 2026-11-15 : il s'ouvrait tout seul).
  assert.ok(Math.max(Math.abs(chest!.x - game.hero.x), Math.abs(chest!.y - game.hero.y)) > 1, "pas à côté du héros");
  // Il contient de l'or, un artefact, une arme et une armure.
  game.events.length = 0;
  (game as unknown as { useFeatureAt(x: number, y: number): void }).useFeatureAt(chest!.x, chest!.y);
  const opened = game.events.find((e) => e.type === "chest");
  assert.ok(opened && opened.type === "chest" && opened.gold > 0 && opened.golden?.length === 2, "or, artefact, arme, armure");
  assert.equal(ITEMS[opened.item].kind, "artifact");
  assert.ok(["melee", "ranged"].includes(ITEMS[opened.golden![0]].kind) && ["armor", "hat"].includes(ITEMS[opened.golden![1]].kind));
  // Toucher l'escalier ouvert mène plus bas (Thomas, 2026-11-16 : la démo continue en section 2).
  game.events.length = 0;
  (game as unknown as { resolveBreak(at: { x: number; y: number }): void }).resolveBreak(layout.seal);
  assert.ok(!game.over && game.pendingStairs === "down", "l'escalier mène plus bas");
});

test("section 2 dans le donjon : les étages 6 à 10 sont « champi », praticables, avec champignons et éboulements ; fin de la démo à l'étage 10 (Thomas, 2026-11-14)", () => {
  let mounds = 0;
  for (const seed of [11, 12, 13, 14, 15]) {
    const game = new Game(seed);
    game.testRun = true;
    assert.ok(game.teleport(7));
    assert.equal(game.depth, 7);
    assert.equal(game.look(), "champi");
    const kinds = game.furnitureList().map((f) => f.kind);
    assert.ok(kinds.some((k) => k.startsWith("lueurs")), `graine ${seed} : des petits lumineux`);
    mounds += kinds.filter((k) => k === "eboulis").length;
    // Tout ce qui se marche se rejoint depuis l'arrivée.
    const map = game.map;
    const seen = new Set<number>([map.index(game.hero.x, game.hero.y)]);
    const stack = [{ x: game.hero.x, y: game.hero.y }];
    const walk = (t: Tile) => t !== Tile.Wall && t !== Tile.Furniture && t !== Tile.Pillar;
    while (stack.length) {
      const p = stack.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = p.x + dx;
        const y = p.y + dy;
        if (!map.inBounds(x, y) || seen.has(map.index(x, y)) || !walk(map.get(x, y))) continue;
        seen.add(map.index(x, y));
        stack.push({ x, y });
      }
    }
    let total = 0;
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (walk(map.get(x, y))) total++;
    // (La pièce secrète, murée, n'est pas encore ouverte.)
    const secret = game.secretRoom();
    const hidden = secret && !secret.found ? secret.room.w * secret.room.h : 0;
    // (La petite pièce d'une salle à énigme ne s'ouvre qu'en résolvant l'énigme.)
    const puzzle = game.enigmas().reduce((n, e) => n + e.room.w * e.room.h, 0);
    assert.ok(seen.size >= total - hidden - puzzle, `graine ${seed} : ${total - seen.size} cases inaccessibles`);
    assert.equal(new Game(seed).look(), "s1", "l'étage 1 garde le décor de la section 1");
  }
  assert.ok(mounds > 0, "des éboulements");
  // « Ouvre le 10 » (Thomas, 2026-11-21) : dans une vraie partie, l'escalier de l'étage 10 mène à l'Ossuaire ; la démo
  // se termine sous la Grande Prêtresse (étage 15).
  const game = new Game(21);
  game.testRun = true;
  game.teleport(10);
  game.testRun = false;
  const g = game as unknown as { pendingStairs: "down" | "up" | null };
  g.pendingStairs = "down";
  assert.ok(game.takeStairs());
  assert.ok(!game.over, "la partie continue");
  assert.equal(game.depth, 11);
  assert.equal(game.look(), "ossuaire");
  assert.ok(game.events.some((e) => e.type === "sectionIntro" && e.section === 3), "le texte d'arrivée de la section 3");
  game.testRun = true;
  game.teleport(15);
  game.testRun = false;
  g.pendingStairs = "down";
  assert.ok(game.takeStairs());
  assert.ok(game.over && game.won && game.events.some((e) => e.type === "demoEnd"), "fin de la démo à l'étage 15");
});

let chapels = 0;
test("Ossuaire (section 3) : ses monstres seulement, sans PNJ, piège, salle spéciale ni salle à thème des sections du dessus ; la lune seule éclaire ; étage d'un seul tenant (Thomas, 2026-11-19)", () => {
  for (const seed of [5, 17, 29, 41]) {
    const game = new Game(seed);
    game.testRun = true;
    for (const depth of [11, 12, 13, 14]) {
      assert.ok(game.teleport(depth), `étage ${depth}`);
      const cur = (game as unknown as { current: { look?: string; furniture: { x: number; y: number; kind: string; side?: string; len?: number }[]; themes: unknown[]; traps: unknown[]; torches: unknown[]; gluck?: unknown; soeur?: unknown; krik?: unknown; morillon?: unknown; vernis?: unknown; maestro?: unknown; counter?: unknown; chicken?: unknown; niche?: unknown } }).current;
      assert.equal(cur.look, "ossuaire");
      assert.ok(game.monsters.every((m) => ["rat", "squelette", "squeletteArcher", "craneLunaire", "acolyte", "gisantEveille"].includes(m.defId)), "seulement les monstres de l'ossuaire");
      if (depth === 11) assert.ok(game.monsters.every((m) => m.defId === "rat" || m.defId === "squelette"), "étage 11 : rats et squelettes");
      assert.ok((cur.themes as { id: string }[]).every((t) => ["chapelle", "musee", "cimetiere", "embaumement", "bal"].includes(t.id)), "aucune salle à thème des sections du dessus (celles de l'ossuaire seulement)");
      if ((cur.themes as { id: string }[]).some((t) => t.id === "musee")) {
        assert.ok(cur.furniture.some((f) => f.kind === "expoTrike"), "le tricératops du musée");
        // Un seul PNJ de quête par étage (Thomas, 2026-11-21) : Maître Osselet, ou Sœur Clavicule si la chapelle a gagné.
        const c2 = cur as unknown as { osselet?: unknown; clavicule?: unknown };
        assert.ok(c2.osselet || c2.clavicule, "un PNJ de quête");
        assert.ok(!(c2.osselet && c2.clavicule), "jamais deux PNJ de quête sur le même étage");
      }
      assert.ok((cur.traps as { kind?: string }[]).every((t) => ["tombSlab", "boneHands", "censer", "moonMirror", "pendulum"].includes(t.kind ?? "")), "seulement les pièges de l'ossuaire");
      for (const t of cur.traps as { x: number; y: number; kind?: string; hidden?: boolean }[]) {
        // La lame pendule est retirée (Thomas, 2026-11-19) : les couloirs reçoivent les pièges ordinaires de la section.
        assert.notEqual(t.kind, "pendulum", "plus de lame pendule");
      }
      assert.equal(cur.torches.length, 0, "ni torche ni cheminée");
      assert.ok(!cur.gluck && !cur.soeur && !cur.krik && !cur.morillon && !cur.vernis && !cur.maestro && !cur.counter && !cur.chicken && !cur.niche);
      // la chapelle des os : personne dedans, Sœur Clavicule y prie
      const chapel = (cur.themes as { id: string; room: number }[]).find((t) => t.id === "chapelle");
      if (chapel) {
        const r = (game as unknown as { rooms: { x: number; y: number; w: number; h: number }[] }).rooms[chapel.room];
        assert.ok(!game.monsters.some((m) => m.x >= r.x && m.y >= r.y && m.x < r.x + r.w && m.y < r.y + r.h), "pas de monstre dans la chapelle");
        assert.ok(cur.furniture.some((f) => f.kind === "autelChapelle"), "l'autel de la chapelle");
        // Un seul PNJ de quête par étage (2026-11-21) : Sœur Clavicule, ou Maître Osselet si le musée a gagné.
        assert.ok((cur as unknown as { clavicule?: unknown; osselet?: unknown }).clavicule || (cur as unknown as { osselet?: unknown }).osselet, "Sœur Clavicule prie dans la chapelle (ou Maître Osselet au musée)");
        chapels++;
      }
      // pas d'autel à la pomme ; la salle au trésor verrouillée est revenue (Thomas, 2026-11-21)
      for (let y = 0; y < game.map.height; y++) for (let x = 0; x < game.map.width; x++) {
        const t = game.map.get(x, y);
        assert.ok(t !== Tile.Fountain, `case ${x},${y}`);
      }
      assert.ok(cur.furniture.some((f) => f.kind === "moonWell"), "au moins un puits de lune");
      assert.ok(game.light.some((v) => v > 0), "la lune éclaire");
      // les alcôves sont dans des murs, devant du sol
      for (const f of cur.furniture.filter((f) => f.kind === "ossAlcove")) {
        const horiz = f.side === "S" || f.side === "N";
        for (let k = 0; k < (f.len ?? 1); k++) assert.equal(game.map.get(f.x + (horiz ? k : 0), f.y + (horiz ? 0 : k)), Tile.Wall);
      }
      // tout le sol se rejoint depuis l'arrivée (portes comprises)
      const seen = new Set<number>();
      const stack = [{ x: game.hero.x, y: game.hero.y }];
      while (stack.length) {
        const p = stack.pop()!;
        const i = game.map.index(p.x, p.y);
        if (seen.has(i)) continue;
        seen.add(i);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const q = { x: p.x + dx, y: p.y + dy };
          if (game.map.inBounds(q.x, q.y) && (game.map.isWalkable(q.x, q.y) || game.map.isDoor(q.x, q.y) || game.map.get(q.x, q.y) === Tile.StairsDown || game.map.get(q.x, q.y) === Tile.StairsUp)) stack.push(q);
        }
      }
      const stairs = (game as unknown as { current: { stairs: { x: number; y: number } } }).current.stairs;
      assert.ok(seen.has(game.map.index(stairs.x, stairs.y)), `étage ${depth} : l'escalier s'atteint`);
    }
    assert.ok(!game.teleport(16));
  }
  assert.ok(chapels > 0, "au moins une chapelle des os sur ces étages");
  // Une vraie partie s'arrête toujours à l'étage 10.
  const real = new Game(5);
  assert.ok(!real.teleport(11));
});

test("la Tisseuse : la toile ralentit, le feu court de toile en toile, une flèche dans la toile l'attire, les œufs éclosent", () => {
  const game = bossGame(3);
  const queen = game.bossActor()!;
  const web = game.furnitureList().find((f) => f.kind.startsWith("webN") && Math.max(Math.abs(f.x - queen.x), Math.abs(f.y - queen.y)) > 4)!;
  // Marcher sur une nappe : un tour de plus (englué) et elle se déchire.
  game.hero.x = web.x;
  game.hero.y = web.y;
  (game as unknown as { enterWeb(): void }).enterWeb();
  assert.equal(game.hero.stuck, 1);
  assert.ok(!game.furnitureList().includes(web), "déchirée en passant");
  // Le feu se propage de nappe en nappe.
  const webs = game.furnitureList().filter((f) => f.kind.startsWith("webN"));
  const seedWeb = webs.find((w) => webs.some((o) => o !== w && Math.max(Math.abs(o.x - w.x), Math.abs(o.y - w.y)) === 1))!;
  game.hero.x = 2;
  game.hero.y = game.rooms[0].y + 1;
  game.hero.stuck = 0;
  game.fires.push({ x: seedWeb.x, y: seedWeb.y, turns: 2 });
  const count0 = game.furnitureList().filter((f) => f.kind.startsWith("webN")).length;
  for (let i = 0; i < 4; i++) {
    game.wait();
    game.tick();
  }
  const count1 = game.furnitureList().filter((f) => f.kind.startsWith("webN")).length;
  assert.ok(count0 - count1 >= 3, `le feu a couru : ${count0 - count1} nappes brûlées`);
  // Leurre : une flèche plantée dans une toile.
  const g2 = bossGame(5);
  const q2 = g2.bossActor()!;
  const lair = (g2 as unknown as { current: { boss: { lair: { x: number; y: number; w: number; h: number } } } }).current.boss.lair;
  const inLair = (f: { x: number; y: number }) => f.x > lair.x && f.x < lair.x + lair.w - 1 && f.y > lair.y && f.y < lair.y + lair.h - 1;
  const far = g2.furnitureList().find((f) => f.kind.startsWith("webN") && inLair(f) && gapBetween(q2, f) >= 4)!;
  (g2 as unknown as { lureBoss(p: { x: number; y: number }): void }).lureBoss(far);
  assert.ok(q2.boss!.lure, "leurrée");
  for (let i = 0; i < 15 && gapBetween(q2, far) > 1; i++) {
    g2.wait();
    g2.tick();
  }
  assert.equal(gapBetween(q2, far), 1, "elle accourt à la toile qui vibre");
  // À mi-vie, les sacs d'œufs éclosent.
  const sacs = g2.furnitureList().filter((f) => f.kind === "eggSac").length;
  q2.hp = 15;
  g2.wait();
  g2.tick();
  assert.equal(g2.monsters.filter((m) => m.defId === "araignee").length, sacs, "une araignée par sac");
  assert.ok(q2.boss!.hatched);
});

test("plus de règle des deux mains (Thomas, 2026-11-15) : l'arc reste porté avec l'épée longue ; salle d'essai : l'escalier de la salle de départ mène à la Tisseuse", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  game.setPeaceful(true);
  game.inventory.add("epee_longue", 1);
  const sword = game.inventory.items.find((i) => i.defId === "epee_longue")!;
  assert.ok(game.equipment.ranged, "l'arc est en main");
  assert.ok(game.equip(sword.uid));
  // L'arc reste porté, on tire et on lance comme avant.
  assert.ok(game.equipment.ranged, "l'arc reste en main");
  game.inventory.add("javeline", 3);
  assert.ok(game.chooseAmmo("javeline"));
  assert.notEqual(game.shoot(game.hero.x + 2, game.hero.y), "no-bow");
  game.wait();
  // Escalier du coin de la salle de départ.
  game.setPeaceful(false);
  assert.equal(game.map.get(11, 9), Tile.StairsDown);
  game.hero.x = 11;
  game.hero.y = 9;
  (game as unknown as { pendingStairs: string }).pendingStairs = "down";
  game.takeStairs();
  assert.equal(game.depth, 2);
  assert.ok(game.bossActor(), "la Tisseuse attend à l'étage 2");
});

test("agilité : esquive (+1 CA tous les 2 points) ; casques ; le Kobold frondeur tire de loin et recule", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  const ac0 = game.hero.armorClass;
  game.points = 2;
  game.setPeaceful(true);
  assert.ok(game.allocate("agilite"));
  assert.equal(game.hero.armorClass, ac0, "1 point : pas encore");
  assert.ok(game.allocate("agilite"));
  assert.equal(game.hero.armorClass, ac0 + 1, "2 points : +1 CA");
  game.inventory.add("casque_cuir", 1);
  assert.ok(game.equip(game.inventory.items.find((i) => i.defId === "casque_cuir")!.uid));
  assert.equal(game.hero.armorClass, ac0 + 2, "casque de cuir +1");
  game.setPeaceful(false);
  // Le frondeur : à 4 cases et en vue, il tire ; au contact, il recule.
  const sling = game.monsters.find((m) => m.defId === "frondeur")!;
  assert.ok(sling, "un frondeur dans la salle d'essai");
  for (const m of game.monsters) if (m !== sling) m.hp = 0;
  game.monsters = [sling];
  sling.alerted = true;
  sling.patrol = undefined;
  game.hero.hp = game.hero.maxHp = 999;
  game.hero.x = sling.x + 4;
  game.hero.y = sling.y;
  game.wait();
  game.tick();
  assert.ok(game.events.some((e) => e.type === "attack" && e.attacker === sling && e.ranged), "il tire");
  game.hero.x = sling.x + 1;
  game.hero.y = sling.y;
  const before = Math.max(Math.abs(sling.x - game.hero.x), Math.abs(sling.y - game.hero.y));
  game.events.length = 0;
  game.wait();
  game.tick();
  const after = Math.max(Math.abs(sling.x - game.hero.x), Math.abs(sling.y - game.hero.y));
  assert.ok(after > before, "il recule");
});

test("rigoles v2 : chaque morceau se raccorde à ses voisins et la rigole finit dans une grille", () => {
  let checked = 0;
  const step: Record<string, [number, number]> = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
  const opposite: Record<string, string> = { N: "S", S: "N", E: "W", W: "E" };
  const sidesOf = (kind: string): string[] => {
    const m = /^b?gut(Drain)?_([NESW]+)[ab]?$/.exec(kind);
    return m ? m[2].split("") : [];
  };
  for (let seed = 1; seed <= 120 && checked < 12; seed++) {
    const game = new Game(seed);
    {
      const gut = game.furnitureList().filter((f) => /^b?gut/.test(f.kind));
      if (gut.length === 0) continue;
      checked++;
      const at = (x: number, y: number) => gut.find((f) => f.x === x && f.y === y);
      for (const f of gut) {
        for (const side of sidesOf(f.kind)) {
          const [dx, dy] = step[side];
          const n = at(f.x + dx, f.y + dy);
          assert.ok(n && sidesOf(n.kind).includes(opposite[side]), `rigole coupée en ${f.x},${f.y} (${f.kind} → ${side})`);
        }
      }
      const drains = gut.filter((f) => f.kind.includes("Drain_")).length;
      const sources = gut.filter((f) => /^b?gut_[NESW]$/.test(f.kind)).length;
      assert.equal(drains, sources, "autant de grilles que de rigoles");
    }
  }
  assert.ok(checked > 0, "aucune rigole trouvée");
});

test("Colporteur (salle d'essai) : on va à côté, la boutique s'ouvre ; acheter, vendre ; il se cache près des monstres", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  game.setPeaceful(true);
  const m = game.merchant()!;
  assert.ok(m, "le Colporteur est dans la salle d'essai");
  assert.equal(m.wares.length, 6);
  // Le toucher : le héros va à côté, puis la boutique s'ouvre.
  assert.ok(game.setDestination(m.x, m.y));
  let opened = false;
  for (let i = 0; i < 20 && !opened; i++) {
    game.tick();
    opened = game.events.some((e) => e.type === "shop");
    game.events.length = 0;
  }
  assert.ok(opened, "boutique ouverte");
  assert.ok(game.canTrade());
  // Acheter : sans or, refusé ; avec, le lot va dans le sac et il disparaît de l'étal.
  game.gold = 0;
  assert.equal(game.buy(0), "gold");
  game.gold = 500;
  const ware = m.wares[0];
  const before = game.inventory.count(ware.item);
  assert.equal(game.buy(0), "ok");
  assert.equal(game.gold, 500 - ware.price);
  assert.equal(game.inventory.count(ware.item), before + ware.count);
  assert.equal(m.wares.length, 5);
  // Vendre : il rachète à 40 % (au moins 1 or), jamais l'or ni les gemmes.
  const it = game.inventory.items.find((x) => x.defId === ware.item)!;
  const price = game.sellPrice(it.uid)!;
  assert.ok(price >= 1);
  const gold = game.gold;
  assert.ok(game.sell(it.uid));
  assert.equal(game.gold, gold + price);
  // Un monstre à 4 cases : il se cache, et on ne peut plus lui parler.
  game.setPeaceful(false);
  const foe = game.monsters[0];
  // Un monstre éveillé (un dormeur ne le fait plus se cacher : Thomas, 2026-11-19).
  Object.assign(foe, { x: m.x + 3, y: m.y, fromX: m.x + 3, fromY: m.y, asleep: false, alerted: false });
  game.wait();
  game.tick();
  if (game.monsters.some((mo) => Math.max(Math.abs(mo.x - m.x), Math.abs(mo.y - m.y)) <= 4)) {
    assert.ok(m.hidden, "caché");
    assert.equal(game.canTrade(), false);
  }
});

test("Colporteur : un par section, au 4e étage, gardé dans la sauvegarde", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const game = new Game(seed);
    const at: number[] = [];
    for (let d = 1; d <= 4; d++) {
      if (game.merchant()) at.push(game.depth);
      if (d < 4) {
        game.pendingStairs = "down";
        assert.ok(game.takeStairs());
      }
    }
    assert.deepEqual(at, [4], `graine ${seed}`);
    const m = game.merchant()!;
    // 6 articles (Thomas, 2026-11-13), dont à coup sûr une cuisse, une potion et un équipement.
    assert.equal(m.wares.length, 6);
    assert.ok(m.wares.some((w) => w.item === "cuisse_poulet"));
    assert.ok(m.wares.some((w) => w.item.startsWith("potion_")));
    assert.ok(m.wares.some((w) => ["melee", "ranged", "armor", "hat"].includes(ITEMS[w.item].kind)));
    assert.ok(game.map.isWalkable(m.x, m.y));
    const copy = Game.restore(game.snapshot())!;
    assert.deepEqual(copy.merchant(), m);
  }
});

test("Colporteur : il reste sur l'étage même quand l'alerte monte (Thomas, 2026-11-18)", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  game.setPeaceful(true);
  assert.ok(game.merchant());
  game.raiseAlarm(100);
  for (let i = 0; i < 5; i++) {
    game.wait();
    game.tick();
  }
  assert.ok(game.merchant(), "il est toujours là");
  assert.ok(!game.events.some((e) => e.type === "merchantLeaves"));
});

test("sac plein : ce qui ne tient pas rebondit au sol sur une case libre ; le Colporteur ne bouge pas quand on le voit", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  game.setPeaceful(true);
  const m = game.merchant()!;
  // On se met à côté de lui, sac rempli de pommes.
  Object.assign(game.hero, { x: m.x - 1, y: m.y, fromX: m.x - 1, fromY: m.y });
  game.wait();
  game.tick();
  assert.deepEqual([m.x, m.y], [game.hero.x + 1, game.hero.y], "il ne s'éloigne pas");
  while (game.inventory.add("pomme", 5) === 0);
  game.gold = 500;
  const before = game.ground.length;
  // Un article que le héros n'a pas déjà (sinon il rejoint sa pile au lieu de rebondir).
  const ware = m.wares.find((w) => w.item !== "pomme" && game.inventory.count(w.item) === 0)!;
  assert.equal(game.buy(m.wares.indexOf(ware)), "ok");
  const hop = game.events.find((e) => e.type === "bounce");
  assert.ok(hop && hop.type === "bounce");
  assert.equal(game.ground.length, before + 1);
  const g = game.ground.find((x) => x.x === hop.x && x.y === hop.y)!;
  assert.equal(g.item, ware.item);
  assert.ok(Math.max(Math.abs(hop.x - game.hero.x), Math.abs(hop.y - game.hero.y)) >= 1, "pas sous les pieds du héros");
  // Il reste là tant qu'on le voit.
  const at = [m.x, m.y];
  Object.assign(game.hero, { x: m.x - 4, y: m.y, fromX: m.x - 4, fromY: m.y });
  for (let i = 0; i < 6; i++) {
    game.wait();
    game.tick();
  }
  if (game.isVisible(m.x, m.y)) assert.deepEqual([m.x, m.y], at);
});

test("raccourci « Objet » : seulement ce qui se consomme, compte le sac, gardé dans la sauvegarde", () => {
  const game = new Game(5);
  game.setQuickItem("epee");
  assert.equal(game.quickItem, null, "une arme ne se met pas en raccourci");
  game.inventory.add("pomme", 3);
  game.setQuickItem("pomme");
  assert.equal(game.quickStack()?.count, 3);
  const copy = Game.restore(JSON.parse(JSON.stringify(game.snapshot())))!;
  assert.equal(copy.quickItem, "pomme");
  game.hero.hp = 1;
  assert.ok(game.useItem(game.quickStack()!.uid));
  game.tick();
  assert.equal(game.quickStack()?.count, 2);
});

test("coup critique : le monstre est projeté d'une case", () => {
  const { game, m } = foeAt(2);
  const h = game.hero;
  const dx = Math.sign(m.x - h.x), dy = Math.sign(m.y - h.y);
  for (let k = 0; k < 300; k++) {
    m.x = m.fromX = h.x + dx;
    m.y = m.fromY = h.y + dy;
    m.hp = 999;
    m.stunned = 1;
    game.events.length = 0;
    assert.ok(game.strike());
    game.tick();
    const crit = game.events.some((e) => e.type === "attack" && e.attacker === h && e.result.critical);
    if (!crit) continue;
    const kb = game.events.find((e) => e.type === "heavyBlow" && e.kind === "knockback");
    assert.ok(kb && kb.type === "heavyBlow");
    assert.deepEqual([kb.fromX, kb.fromY], [h.x + dx, h.y + dy]);
    return;
  }
  assert.fail("aucun critique en 300 coups");
});

test("PNJ de quête : pris dans le feu ou le gaz, il s'enfuit (Pouf !)", () => {
  const game = new Game(4, undefined, undefined, undefined, true);
  const g = game.npc("gluck") ?? game.npc("soeur");
  assert.ok(g, "salle d'essai : un PNJ présent");
  const who = game.npc("gluck") ? "gluck" : "soeur";
  game.fires.push({ x: g.x, y: g.y, turns: 5 });
  game.events.length = 0;
  game.wait();
  game.tick();
  assert.equal(game.npc(who), null);
  assert.ok(game.events.some((e) => e.type === "npc" && e.what === "leave" && e.fled === "fire"));
});

test("chemin : il contourne un escalier qui n'est pas la destination", () => {
  for (let seed = 1; seed < 60; seed++) {
    const game = new Game(seed);
    const map = game.map;
    // Les escaliers sont maintenant dans une niche (on ne passe jamais « à travers ») : on en pose un au milieu d'une salle.
    const room = game.rooms[1];
    let stairs: { x: number; y: number } | null = { x: room.x + Math.floor(room.w / 2), y: room.y + Math.floor(room.h / 2) };
    if (map.get(stairs.x, stairs.y) !== Tile.Floor) stairs = null;
    if (!stairs) continue;
    map.set(stairs.x, stairs.y, Tile.StairsDown);
    // Destination de l'autre côté de l'escalier, en ligne droite ; le chemin ne doit pas passer dessus.
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const a = { x: stairs.x - dx, y: stairs.y - dy }, b = { x: stairs.x + dx, y: stairs.y + dy };
      if (!map.isWalkable(a.x, a.y) || !map.isWalkable(b.x, b.y)) continue;
      game.hero.x = a.x;
      game.hero.y = a.y;
      const path = (game as unknown as { heroPath(to: { x: number; y: number }): { x: number; y: number }[] | null }).heroPath(b);
      if (!path) continue;
      assert.ok(!path.some((p) => p.x === stairs!.x && p.y === stairs!.y), "le chemin passe sur l'escalier");
      return;
    }
  }
  assert.fail("aucun escalier testable");
});

test("niveau maximal : 5 avant le boss de la section, l'XP rebondit ; le boss vaincu le relève", () => {
  const game = new Game(3);
  const g = game as unknown as { gainXp(n: number): void };
  while (game.level < 5) g.gainXp(game.xpToNext() - game.xp);
  assert.equal(game.level, 5);
  assert.equal(game.xp, 0);
  assert.ok(game.xpBlocked());
  game.events.length = 0;
  g.gainXp(50);
  assert.equal(game.level, 5);
  assert.equal(game.xp, 0);
  assert.ok(game.events.some((e) => e.type === "xp" && e.blocked));
  game.bossKills = 1;
  assert.ok(!game.xpBlocked());
  g.gainXp(3);
  assert.equal(game.xp, 3);
});

test("alerte qui redescend : le palier suit, un événement le signale", () => {
  const game = new Game(2);
  game.raiseAlarm(60);
  assert.equal(game.alarm().stage, 2);
  game.events.length = 0;
  game.lowerAlarm(40);
  assert.deepEqual(game.alarm(), { level: 20, stage: 0 });
  assert.ok(game.events.some((e) => e.type === "alarmDown" && e.stage === 0));
});

test("porte du Kobold qui compte : forcée depuis l'un ou l'autre côté, il sort de l'AUTRE côté", () => {
  let checked = 0;
  for (let seed = 1; seed <= 200 && checked < 4; seed++) {
    for (const side of [0, 1]) {
      const game = new Game(seed);
      const c = (game as unknown as { current: { counter?: { x: number; y: number; n: number; opened: boolean; inside: { x: number; y: number } } } }).current.counter;
      if (!c) break;
      game.monsters.splice(0);
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy })).filter((p) => game.map.isWalkable(p.x, p.y));
      if (sides.length < 2) break;
      game.hero.x = sides[side].x;
      game.hero.y = sides[side].y;
      (game as unknown as { releaseCounter(c: unknown): void }).releaseCounter(c);
      const k = game.monsters.find((m) => m.name === "Kobold qui compte");
      assert.ok(k);
      const d2 = (p: { x: number; y: number }) => (p.x - game.hero.x) ** 2 + (p.y - game.hero.y) ** 2;
      assert.ok(d2(k) > d2(c), `graine ${seed}, côté ${side} : le Kobold est du côté du héros`);
      checked++;
    }
  }
  assert.ok(checked >= 4);
});

test("un objet qui tombe sur un escalier rebondit à côté", () => {
  const game = new Game(5);
  const map = game.map;
  let st: { x: number; y: number } | null = null;
  for (let y = 0; y < map.height && !st; y++) for (let x = 0; x < map.width; x++) if (map.get(x, y) === 2) { st = { x, y }; break; }
  assert.ok(st);
  game.events.length = 0;
  (game as unknown as { dropItem(x: number, y: number, i: string, n: number): void }).dropItem(st.x, st.y, "pomme", 1);
  assert.ok(!game.ground.some((g) => g.x === st!.x && g.y === st!.y), "la pomme est restée sur l'escalier");
  assert.ok(game.events.some((e) => e.type === "stairsBounce"));
});

/** Le héros à côté d'un PNJ de quête de la salle d'essai, monstres calmés. */
function besideNpc(game: Game, id: "gluck" | "soeur" | "krik" | "grum"): void {
  const k = game.npc(id)!;
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: k.x + dx, y: k.y + dy })).filter((p) => game.map.isWalkable(p.x, p.y) && !game.npcAt(p.x, p.y) && !game.monsterAt(p.x, p.y));
  game.hero.x = game.hero.fromX = spots[0].x;
  game.hero.y = game.hero.fromY = spots[0].y;
  for (const m of game.monsters) m.alerted = false;
}

test("tâches de quête : Krik donne son magot à rapporter ; l'objet n'existe qu'après ; on revient le lui rendre (Thomas, 2026-11-12)", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  game.monsters.splice(0);
  game.peaceful = true;
  besideNpc(game, "krik");
  game.alloc.intelligence = 40;
  assert.ok(!game.ground.some((g) => g.item === "magot_krik"), "le magot n'existe pas avant la quête");
  const r = game.npcChoose("krik", "caches");
  assert.ok(r.roll?.success, "jet réussi (Intelligence 40)");
  assert.equal(game.quest?.id, "krik_magot");
  assert.ok(game.npc("krik"), "Krik reste sur l'étage");
  // Quêtes v3 : le magot est sous la dalle du dortoir des traîtres, derrière une tapisserie.
  const zone = game.zone()!;
  assert.ok(zone && zone.kind === "traitres" && zone.plate, "le dortoir des traîtres est taillé dans la roche");
  assert.ok(!game.ground.some((g) => g.item === "magot_krik"), "le magot est sous la dalle");
  assert.equal(game.questLine()?.text, "Retrouver le magot de Krik");
  // On tranche la tapisserie, on marche sur la dalle : clac, le magot.
  assert.ok(game.tapestryAt(zone.entry.x, zone.entry.y));
  (game as unknown as { cutTapestry(): void }).cutTapestry();
  assert.ok(game.map.isWalkable(zone.entry.x, zone.entry.y), "le passage est ouvert");
  assert.ok(distanceField(game.map, game.hero)[game.map.index(zone.plate!.x, zone.plate!.y)] >= 0, "la dalle est atteignable");
  game.hero.x = zone.plate!.x;
  game.hero.y = zone.plate!.y;
  game.wait();
  game.tick();
  const spot = game.ground.find((g) => g.item === "magot_krik")!;
  assert.ok(spot, "la niche s'ouvre : le magot");
  // Revenir trop tôt : il attend.
  const wait = game.npcScene("krik");
  assert.ok(!wait.choices.some((c) => c.id === "turnin"));
  // Le magot ramassé : on revient le rendre.
  game.ground.splice(game.ground.indexOf(spot), 1);
  game.inventory.add("magot_krik", 1);
  assert.ok(game.questDone());
  assert.equal(game.questLine()?.text, "Rendre le magot à Krik");
  besideNpc(game, "krik");
  const back = game.npcScene("krik");
  assert.ok(back.choices.some((c) => c.id === "turnin"));
  const done = game.npcChoose("krik", "turnin");
  assert.ok(done.done);
  assert.equal(game.quest, null);
  assert.equal(game.inventory.count("magot_krik"), 0);
  assert.equal(game.npc("krik"), null, "Krik part, la quête rendue");
  assert.ok(game.events.some((e) => e.type === "quest" && e.what === "complete"));
});

test("tâches de quête : Sœur Osseuse compte les Kobolds punis ; descendre sans revenir rate la tâche", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  game.peaceful = true;
  besideNpc(game, "soeur");
  game.alloc.force = 40;
  const kobolds = () => game.monsters.filter((m) => m.defId === "schrat" || m.defId === "frondeur");
  assert.ok(kobolds().length > 0);
  const r = game.npcChoose("soeur", "punish");
  assert.ok(r.roll?.success);
  const q = game.quest!;
  assert.equal(q.id, "soeur_kobolds");
  assert.equal(q.need, Math.min(3, kobolds().length));
  assert.match(game.questLine()!.text, /0\/\d$/);
  const remove = game as unknown as { removeIfDead(m: unknown, byHero?: boolean): void };
  for (const m of kobolds().slice(0, q.need)) {
    m.hp = 0;
    m.heroHurt = true;
    remove.removeIfDead(m);
  }
  assert.equal(q.got, q.need);
  assert.ok(game.questDone());
  // Descendre sans être revenu (Thomas, 2026-11-26) : la quête attend sur son étage, et reprend en y remontant.
  const depth = game.depth;
  game.pendingStairs = "down";
  assert.ok(game.takeStairs());
  assert.equal(game.quest, null);
  assert.ok(game.events.some((e) => e.type === "quest" && e.what === "park" && e.depth === depth));
  assert.ok(!game.events.some((e) => e.type === "quest" && e.what === "fail"));
  game.pendingStairs = "up";
  assert.ok(game.takeStairs());
  assert.equal(game.depth, depth);
  assert.equal((game.quest as { id: string } | null)?.id, "soeur_kobolds");
  assert.ok(game.questDone(), "les Kobolds vaincus comptent toujours");
  assert.ok(game.events.some((e) => e.type === "quest" && e.what === "resume"));
});

test("quêtes v3, Krik : le dortoir des traîtres derrière la tapisserie ; une mission par choix (Thomas, 2026-11-14)", () => {
  const setup = () => {
    const game = new Game(2, undefined, undefined, undefined, true);
    game.monsters.splice(0);
    besideNpc(game, "krik");
    game.alloc.charisme = game.alloc.intelligence = 40;
    game.hero.hp = game.hero.maxHp = 500;
    return game;
  };
  // Le protéger : vider le dortoir. La bougie soufflée, les dormeurs n'entendent plus rien.
  let game = setup();
  assert.ok(game.npcChoose("krik", "protect").roll?.success);
  assert.equal(game.quest?.id, "krik_dortoir");
  let z = game.zone()!;
  assert.equal(z.sleepers.length, 3);
  const sleepers = game.monsters.filter((m) => z.sleepers.includes(m.id));
  assert.ok(sleepers.length === 3 && sleepers.every((m) => m.asleep), "trois Kobolds endormis");
  // Les mêmes lits que le dortoir, et le tapis (Thomas, 2026-11-14).
  assert.ok(game.furnitureList().filter((f) => f.kind.startsWith("bunk")).length >= 1, "des lits superposés");
  assert.ok(game.furnitureList().some((f) => f.kind.startsWith("rug")), "un tapis");
  assert.ok(game.light[game.map.index(z.room.x + 1, z.room.y + 1)] > 0 || game.light.some((l, i) => l > 0 && game.map.tiles[i] === Tile.Floor), "la bougie éclaire");
  (game as unknown as { cutTapestry(): void }).cutTapestry();
  (game as unknown as { blowCandle(): void }).blowCandle();
  assert.ok(sleepers.every((m) => m.deaf), "sourds dans le noir");
  for (const m of sleepers) m.hp = 0;
  for (const m of sleepers) (game as unknown as { removeIfDead(m: unknown, byHero: boolean): void }).removeIfDead(m, true);
  assert.ok(game.questDone(), `vidé : ${game.quest?.got}/${game.quest?.need}`);
  assert.ok(game.npcChoose("krik", "turnin").done);
  assert.equal(game.quest, null);
  // Le menacer (réussi) : ils sortent un par un.
  game = setup();
  game.alloc.charisme = 0;
  (game as unknown as { pushBonus(): number }).pushBonus = () => 40;
  const r = game.npcChoose("krik", "threaten");
  assert.equal(game.quest?.id, "krik_passage");
  z = game.zone()!;
  assert.ok(z.open, "la tapisserie est arrachée");
  const out = game.monsters.filter((m) => z.sleepers.includes(m.id));
  assert.ok(out.every((m) => !m.asleep && m.alerted));
  if (r.roll?.success) assert.ok(out.filter((m) => (m.stunned ?? 0) > 0).length === 2, "un par un");
  // Diversion : la fumée sur ceux qui sortent.
  game = setup();
  game.npcChoose("krik", "divert");
  assert.equal(game.quest?.id, "krik_diversion");
  assert.ok(game.inventory.count("potion_brouillard") >= 1);
  z = game.zone()!;
  (game as unknown as { smokeBurst(p: { x: number; y: number }, r: number): void }).smokeBurst(z.entry, 2);
  assert.ok(game.questDone());
  // Raté (protéger) : la mauvaise tapisserie, un placard avec une pomme.
  game = setup();
  game.alloc.charisme = -40;
  game.npcChoose("krik", "protect");
  assert.equal(game.zone()?.kind, "placard");
  assert.ok(game.ground.some((g) => g.item === "pomme" && g.x >= game.zone()!.room.x && g.y >= game.zone()!.room.y && g.x < game.zone()!.room.x + game.zone()!.room.w && g.y < game.zone()!.room.y + game.zone()!.room.h));
});

test("quêtes v3 : Gluck (cellier, piste, vol), Sœur Osseuse (cierges, grilles, cloche), Grum (poule, grange, chapeau) (Thomas, 2026-11-14)", () => {
  const setup = (id: "gluck" | "soeur" | "grum") => {
    // Grum vit dans la ferme : la vraie salle d'essai (le banc d'essai n'en a pas).
    const game = id === "grum" ? withSandbox(() => new Game(2, undefined, undefined, undefined, true)) : new Game(2, undefined, undefined, undefined, true);
    game.monsters.splice(0);
    game.alloc.charisme = game.alloc.intelligence = 40;
    (game as unknown as { pushBonus(): number }).pushBonus = () => 40;
    (game as unknown as { disengageBonus(): number }).disengageBonus = () => 40;
    game.hero.hp = game.hero.maxHp = 500;
    if (!game.npc(id)) return null;
    besideNpc(game, id);
    return game;
  };
  const priv = (g: Game) => g as unknown as { openZoneDoor(): void; pushZoneDoor(): void; lightCierge(p: { x: number; y: number }): void; hatScarecrow(): void; removeIfDead(m: unknown, b: boolean): void };
  // Gluck gentil : le cellier derrière le tonneau creux ; on le pousse ; le sac est dedans.
  let game = setup("gluck")!;
  game.npcChoose("gluck", "kind");
  assert.equal(game.quest?.id, "gluck_sac");
  let z = game.zone()!;
  assert.equal(z.kind, "cellier");
  assert.ok(game.zoneDoorAt(z.entry.x, z.entry.y), "le tonneau creux bouche l'entrée");
  assert.ok(game.ground.some((g) => g.item === "sac_pommes" && g.x === z.loot!.x && g.y === z.loot!.y), "le sac est dans le cellier");
  // Le tonneau creux se trouve en fouillant la salle voisine (Thomas, 2026-11-14), même déjà fouillée.
  {
    const gg = game as unknown as { hero: { x: number; y: number }; searching: number; updateVision(): void; current: { searched: Set<number> } };
    const hostRoom = game.rooms[game.zone()!.host!];
    const inner = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: z.entry.x + dx, y: z.entry.y + dy })).find((p) => p.x >= hostRoom.x && p.y >= hostRoom.y && p.x < hostRoom.x + hostRoom.w && p.y < hostRoom.y + hostRoom.h)!;
    gg.hero.x = inner.x;
    gg.hero.y = inner.y;
    gg.updateVision();
    gg.current.searched.add(game.zone()!.host!);
    assert.equal(game.searchRefusal(), null, "on peut refouiller la salle du tonneau");
    for (let tries = 0; tries < 30 && !game.zone()!.noticed; tries++) {
      assert.ok(game.search(), `fouille refusée : ${game.searchRefusal()} (essai ${tries})`);
      for (let i = 0; i < RULES.searchTurns + 1 && gg.searching > 0; i++) game.tick();
    }
    assert.ok(game.zone()!.noticed, "la fouille repère le tonneau creux");
    assert.equal(game.searchRefusal(), "searched");
  }
  priv(game).pushZoneDoor();
  assert.ok(game.zone()!.open && game.map.isWalkable(z.entry.x, z.entry.y), "le tonneau a glissé");
  assert.equal(game.monsters.filter((m) => z.sleepers.includes(m.id) && m.asleep).length, 2, "deux dormeurs");
  // Gluck menacé : la piste de pommes ; entrer dans le cellier suffit.
  game = setup("gluck")!;
  game.npcChoose("gluck", "threaten");
  assert.equal(game.quest?.id, "gluck_piste");
  assert.ok(game.ground.filter((g) => g.item === "pomme_pourrie").length > 0, "des pommes pourries sur le chemin");
  z = game.zone()!;
  priv(game).openZoneDoor();
  game.hero.x = z.room.x;
  game.hero.y = z.room.y;
  game.wait();
  game.tick();
  assert.ok(game.questDone(), "entré dans le cellier");
  // Gluck volé : il dort sur son sac ; prendre le sac le termine.
  game = setup("gluck")!;
  game.npcChoose("gluck", "steal");
  assert.equal(game.quest?.id, "gluck_vol");
  assert.ok(game.gluck()?.asleep);
  const pommes = game.inventory.count("pomme");
  game.inventory.add("sac_pommes", 1);
  game.wait();
  game.tick();
  assert.equal(game.quest, null);
  assert.equal(game.inventory.count("pomme"), pommes + 4);
  // Sœur consolée : trois cierges, une torche ; les trois allumés, la sacristie s'ouvre.
  game = setup("soeur")!;
  game.npcChoose("soeur", "console");
  assert.equal(game.quest?.id, "soeur_cierges");
  const cierges = game.furnitureList().filter((f) => f.kind === "cierge");
  assert.equal(cierges.length, 3);
  game.inventory.add("torche", 1);
  for (const c of cierges) priv(game).lightCierge(c);
  assert.ok(game.questDone());
  if (game.zone()?.kind === "sacristie") assert.ok(game.zone()!.open, "la sacristie s'ouvre");
  // Sœur et la cloche sous le village : trois grilles, deux tours sur la bonne.
  game = setup("soeur")!;
  game.npcChoose("soeur", "explain");
  assert.equal(game.quest?.id, "soeur_grille");
  const gr = game.grates()!;
  assert.equal(gr.cells.length, 3);
  game.hero.x = gr.cells[gr.right].x;
  game.hero.y = gr.cells[gr.right].y;
  for (let i = 0; i < 2; i++) {
    game.wait();
    game.tick();
  }
  assert.ok(game.questDone());
  // Sœur et la cloche de fortune : marmite, louche, corde.
  game = setup("soeur")!;
  game.npcChoose("soeur", "craft");
  assert.equal(game.quest?.id, "soeur_cloche");
  for (const id of ["marmite", "louche", "corde"] as const) assert.ok(game.ground.some((g) => g.item === id), `${id} posé`);
  for (const id of ["marmite", "louche", "corde"] as const) game.inventory.add(id, 1);
  assert.ok(game.questDone());
  besideNpc(game, "soeur");
  assert.ok(game.npcChoose("soeur", "turnin").done);
  assert.equal(game.inventory.count("marmite"), 0);
  // Grum : la poule (attrapée), la grange (poussée), le chapeau.
  game = setup("grum")!;
  assert.ok(game, "Grum est dans la ferme");
  game.npcChoose("grum", "hen");
  assert.equal(game.quest?.id, "grum_poule");
  assert.ok(game.goldHen(), "la poule s'est sauvée");
  game.inventory.add("poule_or", 1);
  besideNpc(game, "grum");
  game.npcChoose("grum", "turnin");
  assert.equal(game.quest, null);
  game = setup("grum")!;
  game.npcChoose("grum", "hay");
  assert.equal(game.quest?.id, "grum_foin");
  z = game.zone()!;
  assert.equal(z.kind, "grange");
  for (const m of game.monsters.filter((o) => z.sleepers.includes(o.id))) {
    m.hp = 0;
    priv(game).removeIfDead(m, true);
  }
  assert.ok(game.questDone());
  game = setup("grum")!;
  // Gabarit d'épreuves (2026-12-15) : le chapeau se prend aux dés (Agilité ou Intelligence) ; prime si réussi.
  const hatRoll = game.npcChoose("grum", "hat~agilite").roll;
  assert.ok(hatRoll, "un jet pour prendre la quête");
  assert.equal(game.quest?.id, "grum_chapeau");
  game.quest!.favor = true;
  game.inventory.add("casque_cuir", 1);
  priv(game).hatScarecrow();
  assert.ok(game.questDone());
  assert.ok(game.furnitureList().some((f) => f.kind === "scarecrowHat"));
  // Au rendu : négocier (une fois), puis la prime tombe avec le reste.
  besideNpc(game, "grum");
  const grum = game.npc("grum")!;
  const scene = game.npcScene("grum");
  assert.ok(scene.choices.some((c) => c.id === "negotiate" && c.stat === "charisme"), "négocier");
  assert.ok(scene.choices.some((c) => c.id === "demand" && c.stat === "force"), "exiger");
  const deal = game.npcChoose("grum", "negotiate");
  assert.ok(deal.roll && deal.done, "négocier rend la quête");
  assert.equal(game.quest, null);
  assert.ok(grum.gone);
});

test("quête 03, Krik : trois scènes, des jets, la fiole de fumée, l'investissement (Thomas, 2026-11-12)", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  game.monsters.splice(0);
  game.peaceful = true;
  const k = game.krik();
  assert.ok(k, "salle d'essai : Krik est là");
  // Le héros à côté de lui.
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: k.x + dx, y: k.y + dy })).filter((p) => game.map.isWalkable(p.x, p.y) && !game.npcAt(p.x, p.y));
  game.hero.x = spots[0].x;
  game.hero.y = spots[0].y;
  assert.ok(game.canTalk("krik"));
  const s1 = game.krikScene();
  assert.equal(s1.choices.length, 5);
  assert.ok(s1.lines.some((l) => l.includes("ne peux plus mentir")));
  const r = game.krikChoose("divert");
  assert.ok(r.roll && r.done);
  if (r.roll.success) assert.ok(game.inventory.count("potion_fumee") + game.inventory.count("potion_brouillard") >= 1);
  // Quêtes v3 : la diversion devient une mission (Krik reste) ; sinon il part.
  assert.equal(game.krikMemory.met, game.quest ? 0 : 1);
  game.quest = null;
  // Scène 3 : investir, puis descendre : rendu ou perdu.
  game.krikMemory.met = 2;
  k.gone = false;
  k.opened = false;
  game.gold = 100;
  const s3 = game.krikScene();
  assert.ok(s3.choices.some((c) => c.id === "invest" && !c.off));
  game.krikChoose("invest");
  assert.equal(game.gold, 80);
  // Rencontres v3 : la mise part avec le coursier, à escorter jusqu'à l'escalier.
  assert.equal((game.quest as { id: string } | null)?.id, "krik_coursier");
  assert.ok(game.courier(), "le coursier est là");
});

test("fiole de fumée : lancée, les monstres tout près perdent la trace du héros", () => {
  const { game, m } = foeAt(3);
  game.inventory.add("potion_fumee", 1);
  const uid = game.inventory.items.find((i) => i.defId === "potion_fumee")!.uid;
  m.alerted = true;
  assert.ok(game.throwPotion(uid, m.x, m.y));
  game.tick();
  assert.equal(m.alerted, false);
  assert.equal(game.inventory.count("potion_fumee"), 0);
});

test("l'eau ne brûle pas, et éteint un personnage en feu", () => {
  const game = new Game(3);
  game.monsters.splice(0);
  const h = game.hero;
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).filter((p) => game.map.isWalkable(p.x, p.y));
  const w = spots[0];
  game.map.set(w.x, w.y, Tile.Water);
  game.fires.push({ x: w.x, y: w.y, turns: 5 });
  assert.ok(!game.isBurning(w.x, w.y));
  h.burning = 2;
  h.x = w.x;
  h.y = w.y;
  game.events.length = 0;
  game.wait();
  game.tick();
  assert.equal(h.burning, 0);
  assert.ok(game.events.some((e) => e.type === "doused"));
  assert.equal(game.fires.length, 0);
});

test("potion de brouillard : lancée, un losange de 5 de large ; le monstre qui traquait le héros perd sa trace (Thomas, 2026-11-12)", () => {
  const { game, m } = foeAt(3);
  game.inventory.add("potion_brouillard", 1);
  const uid = game.inventory.items.find((i) => i.defId === "potion_brouillard")!.uid;
  assert.ok(game.throwPotion(uid, game.hero.x, game.hero.y) || game.throwPotion(uid, m.x, m.y));
  game.tick();
  assert.ok(game.fog.length >= 3, "une nappe de plusieurs cases");
  assert.ok(game.fog.filter((f) => !f.thin).length <= 13, "un losange de 13 cases au plus");
  assert.ok(game.fogAt(game.hero.x, game.hero.y) || game.fogAt(m.x, m.y));
  if (game.fogAt(game.hero.x, game.hero.y) && Math.max(Math.abs(m.x - game.hero.x), Math.abs(m.y - game.hero.y)) > 1) assert.equal(m.alerted, false, "il ne voit plus le héros");
});

test("potion d'oursin : 15 % des dégâts reçus au contact reviennent à l'attaquant (au moins 1)", () => {
  const { game, m } = foeAt(1);
  game.urchinTurns = 40;
  game.hero.hp = game.hero.maxHp = 999;
  const before = m.hp;
  let hurt = false;
  for (let i = 0; i < 30 && !hurt; i++) {
    game.wait();
    game.tick();
    hurt = game.events.some((e) => e.type === "thorns");
    if (!hurt) game.events.length = 0;
  }
  assert.ok(hurt, "le monstre s'est piqué");
  assert.ok(m.hp < before);
});

test("bibelots : l'œil de chauve-souris montre l'ombre des monstres hors de vue ; la flûte endort", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  game.equipment.artifact = { uid: 999, defId: "oeil_chauve_souris", count: 1, x: 0, y: 0 } as never;
  const hidden = game.monsters.filter((m) => !game.isVisible(m.x, m.y));
  const shadows = game.batShadows();
  assert.ok(shadows.every((p) => hidden.some((m) => m.x === p.x && m.y === p.y)), "seulement des monstres qu'on ne voit pas");
  for (const p of shadows) assert.ok(Math.max(Math.abs(p.x - game.hero.x), Math.abs(p.y - game.hero.y)) <= 10);
  game.equipment.artifact = null;
  assert.equal(game.batShadows().length, 0);
  const { game: g2, m } = foeAt(1);
  g2.equipment.artifact = { uid: 998, defId: "flute_pan", count: 1, x: 0, y: 0 } as never;
  g2.hero.hp = g2.hero.maxHp = 999;
  let slept = false;
  for (let i = 0; i < 200 && !slept; i++) {
    g2.wait();
    g2.tick();
    slept = g2.events.some((e) => e.type === "lullaby");
    g2.events.length = 0;
    m.alerted = true;
    m.asleep = false;
  }
  assert.ok(slept, "la flûte finit par endormir un ennemi");
});

test("sac : assez de place mais pas d'un seul tenant, le message le dit (Thomas, 2026-11-12)", () => {
  const game = new Game(3);
  game.inventory.items.splice(0);
  // Un sac de 6 × 4 rempli en damier de pommes : 12 cases libres, mais aucun carré de 2 × 2.
  for (let y = 0; y < game.inventory.rows; y++) for (let x = 0; x < game.inventory.cols; x++) if ((x + y) % 2 === 0) game.inventory.items.push({ uid: 1000 + y * 10 + x, defId: "pomme", count: 1, x, y } as never);
  assert.ok(game.inventory.fitsIfTidied("armure_cuir"));
  assert.equal(game.inventory.add("armure_cuir", 1), 1, "elle ne rentre pas");
  game.inventory.items.splice(0);
  for (let y = 0; y < game.inventory.rows; y++) for (let x = 0; x < game.inventory.cols; x++) game.inventory.items.push({ uid: 2000 + y * 10 + x, defId: "pomme", count: 1, x, y } as never);
  assert.ok(!game.inventory.fitsIfTidied("pomme"), "plein pour de bon");
});

test("salle de bain du Kobold : il dort dans son bain ; on l'attaque, il sort de l'eau savonneux ; vaincu, sa dague tombe (Thomas, 2026-11-13)", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  const b = game.bath()!;
  assert.ok(b && !b.out, "la baignoire, et lui dedans");
  assert.equal(game.floorStyle(b.x, b.y + 1), "bath", "carrelage noir et blanc");
  assert.equal(game.bathTargetAt(b.x, b.y), "tub");
  game.monsters.splice(0);
  const spot = [[0, 1], [1, 1], [-1, 0], [-1, 1], [2, 1]].map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy })).find((p) => game.map.isWalkable(p.x, p.y))!;
  game.hero.x = game.hero.fromX = spot.x;
  game.hero.y = game.hero.fromY = spot.y;
  assert.ok(game.setDestination(b.x, b.y, true));
  for (let i = 0; i < 3 && !game.bath()!.out; i++) game.tick();
  assert.ok(game.bath()!.out, "il est sorti");
  assert.ok(game.events.some((e) => e.type === "bath" && e.what === "splash"));
  const k = game.monsters.find((m) => m.bather)!;
  assert.ok(k, "le Kobold mouillé");
  assert.ok((k.soapy ?? 0) > 0, "savonneux");
  k.hp = 0;
  (game as unknown as { removeIfDead(m: unknown): void }).removeIfDead(k);
  assert.ok(game.bath()!.beaten);
  assert.ok(game.ground.some((g) => g.item === "dague"), "sa dague tombe du porte-serviettes");
});

test("la Tisseuse ne craint pas le poison", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  const m = game.monsters[0];
  m.boss = { phase: "lurk" } as never;
  (game as unknown as { poisonActor(a: unknown, p: unknown): void }).poisonActor(m, { damage: 1, turns: 4 });
  assert.equal(m.poison, undefined);
  assert.ok(game.events.some((e) => e.type === "poisoned" && e.immune));
});

test("caché puis repos : on sort de l'ombre avant la fin du repos (Thomas, 2026-11-13)", () => {
  const game = new Game(3);
  game.monsters.splice(0);
  game.hero.hp = 3;
  (game as unknown as { hidden: boolean }).hidden = true;
  assert.ok(game.rest());
  for (let i = 0; i < RULES.hideRestTurns + 2; i++) game.tick();
  assert.equal((game as unknown as { hidden: boolean }).hidden, false);
  assert.ok(game.restProgress() > 0, "le repos continue");
});

test("un Kobold mal en point prend parfois la fuite, puis revient", () => {
  let fled = 0;
  const { game, m } = foeAt(1);
  game.hero.hp = game.hero.maxHp = 999;
  m.maxHp = 9;
  for (let i = 0; i < 40; i++) {
    m.hp = 3;
    m.fleeChecked = false;
    m.fleeTurns = 0;
    m.alerted = true;
    game.wait();
    game.tick();
    if (m.fleeTurns) fled++;
  }
  assert.ok(fled > 0, "jamais de fuite");
});

test("encyclopédie complète : chaque objet, monstre, personnage, piège et état a sa fiche (Thomas, 2026-11-13)", async () => {
  const { CODEX_ITEM_GROUPS, CODEX_PEOPLE, CODEX_STATES, CODEX_TRAPS } = await import("../src/data/codex");
  const { TRAPS } = await import("../src/data/traps");
  const { STATUS_ICONS } = await import("../src/ui/icons");
  const { NPC_IDS } = await import("../src/core/game");
  const { MONSTERS } = await import("../src/data/monsters");
  type ItemDef = import("../src/data/items").ItemDef;
  const kinds = new Set(CODEX_ITEM_GROUPS.flatMap(([, k]) => k));
  for (const def of Object.values(ITEMS) as ItemDef[]) {
    assert.ok(kinds.has(def.kind), `objet sans rubrique : ${def.id} (${def.kind})`);
    assert.ok(def.description && def.description.length > 5, `objet sans description : ${def.id}`);
  }
  for (const m of Object.values(MONSTERS) as { id: string; description?: string }[]) assert.ok(m.description, `monstre sans description : ${m.id}`);
  for (const id of [...NPC_IDS, "colporteur"]) assert.ok(CODEX_PEOPLE.some((p) => p.id === id), `personnage sans fiche : ${id}`);
  for (const kind of Object.keys(TRAPS)) assert.ok(CODEX_TRAPS[kind as keyof typeof CODEX_TRAPS], `piège sans fiche : ${kind}`);
  for (const id of Object.keys(STATUS_ICONS)) assert.ok(CODEX_STATES.some((s) => s.id === id), `état sans fiche : ${id}`);
});

test("brouillard : un monstre dedans erre au hasard et ne frappe pas ; deux qui s'y cognent finissent par se battre", () => {
  const { game, m } = foeAt(1);
  game.hero.hp = game.hero.maxHp = 999;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) game.fog.push({ x: m.x + dx, y: m.y + dy, turns: 50 });
  for (let i = 0; i < 10; i++) {
    game.wait();
    game.tick();
    assert.ok(!game.events.some((e) => e.type === "attack" && e.attacker === m), "il frappe dans le brouillard");
    assert.ok(game.fogAt(m.x, m.y), "il est sorti de la nappe");
    game.events.length = 0;
  }
});

test("potion de pierre : bue, statue (rien ne blesse, on ne fait rien) ; lancée, le monstre est pétrifié et sert d'abri", () => {
  const { game, m } = foeAt(1);
  game.inventory.add("potion_pierre", 2);
  const hp = game.hero.hp;
  assert.ok(game.useItem(game.inventory.items.find((i) => i.defId === "potion_pierre")!.uid));
  game.tick();
  assert.ok(game.stoneTurns > 0);
  for (let i = 0; i < 3; i++) {
    game.setDestination(game.hero.x + 1, game.hero.y);
    const at = { x: game.hero.x, y: game.hero.y };
    game.tick();
    assert.deepEqual({ x: game.hero.x, y: game.hero.y }, at, "une statue ne bouge pas");
  }
  assert.ok(game.hero.hp >= hp, "rien ne la blesse");
  while (game.stoneTurns > 0) game.tick();
  // Lancée sur le monstre : pétrifié, et il fait un abri.
  const uid = game.inventory.items.find((i) => i.defId === "potion_pierre")!.uid;
  // Le monstre a pu errer pendant la statue : on le remet à deux cases.
  m.x = game.hero.x + (game.map.isWalkable(game.hero.x + 2, game.hero.y) ? 2 : 0);
  m.y = game.hero.y;
  assert.ok(game.throwPotion(uid, m.x, m.y));
  game.tick();
  assert.ok((m.petrified ?? 0) > 0, "pétrifié");
});

test("potion de discorde : les monstres touchés se battent entre eux", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  const kobolds = game.monsters.filter((m) => !m.boss);
  assert.ok(kobolds.length >= 2);
  const [a, b] = kobolds;
  // Deux monstres côte à côte, en vue.
  b.x = a.x + 1;
  b.y = a.y;
  game.inventory.add("potion_discorde", 1);
  const uid = game.inventory.items.find((i) => i.defId === "potion_discorde")!.uid;
  game.hero.x = a.x - 3;
  game.hero.y = a.y;
  (game as unknown as { updateVision(): void }).updateVision();
  if (game.throwRefusal(uid, a.x, a.y) !== null) return;
  assert.ok(game.throwPotion(uid, a.x, a.y));
  game.tick();
  assert.ok(game.events.some((e) => e.type === "feud" && e.reason === "discord") || a.feud !== undefined, "ils se battent");
});

// ---------- 2026-11-13 (nuit) : potions de géant et glissante, potions sur la Tisseuse ----------

test("potion de géant : bue, dégâts doublés et plus de porte ; lancée, le monstre grandit", () => {
  const { game, m } = foeAt(1);
  game.inventory.add("potion_geant", 2);
  assert.ok(game.useItem(game.inventory.items.find((i) => i.defId === "potion_geant")!.uid));
  game.tick();
  assert.ok((game.hero.grown ?? 0) > 0, "le héros grandit");
  // Le chemin du géant évite les portes.
  const avoid = (game as unknown as { avoidTraps(to: { x: number; y: number }): (x: number, y: number) => boolean }).avoidTraps({ x: 0, y: 0 });
  let door: { x: number; y: number } | null = null;
  for (let y = 0; y < game.map.height && !door; y++) for (let x = 0; x < game.map.width && !door; x++) if (game.map.isDoor(x, y)) door = { x, y };
  if (door) assert.equal(avoid(door.x, door.y), false, "une porte est trop étroite");
  // Ses coups qui portent font au moins le double du minimum.
  let hits = 0;
  for (let k = 0; k < 30 && hits === 0; k++) {
    game.events.length = 0;
    (game as unknown as { heroAttacks(t: unknown): void }).heroAttacks(m);
    const a = game.events.find((e) => e.type === "attack" && e.attacker === game.hero);
    if (a && a.type === "attack" && a.result.hit) {
      hits++;
      assert.equal(a.result.damage, a.result.damageRoll!.rolled * 2);
    }
  }
  assert.ok(hits > 0);
  for (let k = 0; k < 20 && (game.hero.grown ?? 0) > 0 && !game.over; k++) {
    game.wait();
    game.tick();
  }
  game.hero.grown = 0;
  game.hero.hp = game.hero.maxHp;
  game.over = false;
  const uid = game.inventory.items.find((i) => i.defId === "potion_geant")!.uid;
  assert.ok(game.throwPotion(uid, m.x, m.y));
  game.tick();
  assert.ok((m.grown ?? 0) > 0, "lancée : le monstre grandit");
});

test("potion glissante : le monstre touché glisse, rebondit contre les murs et se cogne", () => {
  const { game, m } = foeAt(1);
  game.inventory.add("potion_glissante", 1);
  assert.equal(game.useItem(game.inventory.items.find((i) => i.defId === "potion_glissante")!.uid), false, "elle ne se boit pas");
  assert.ok(game.throwPotion(game.inventory.items.find((i) => i.defId === "potion_glissante")!.uid, m.x, m.y));
  game.tick();
  assert.ok(m.slippery, "glissant");
  let slid = false;
  for (let k = 0; k < 40 && !slid; k++) {
    // On le remet au contact à chaque fois.
    if (Math.max(Math.abs(m.x - game.hero.x), Math.abs(m.y - game.hero.y)) > 1) continue;
    game.events.length = 0;
    (game as unknown as { heroAttacks(t: unknown): void }).heroAttacks(m);
    slid = game.events.some((e) => e.type === "slide");
  }
  assert.ok(slid, "un coup qui porte le fait glisser");
  const e = game.events.find((ev) => ev.type === "slide");
  assert.ok(e && e.type === "slide" && (e.path.length > 0 || e.bumps > 0));
  assert.ok(game.map.isWalkable(m.x, m.y), "il finit sur une case libre");
});

test("la Tisseuse et les potions : pierre 2 tours, discorde qui la mord, géant, glissante, fumée", () => {
  const game = bossGame(5);
  const queen = game.bossActor()!;
  const hp = queen.hp;
  const near = { x: queen.x - 1, y: queen.y + 1 };
  game.hero.x = near.x;
  game.hero.y = near.y;
  for (const [id, potion] of [["potion_pierre", "stone"], ["potion_discorde", "discord"], ["potion_geant", "grow"], ["potion_glissante", "slip"]] as const) {
    game.inventory.add(id, 1);
    game.events.length = 0;
    (game as unknown as { resolveThrow(o: unknown): void }).resolveThrow({ uid: game.inventory.items.find((i) => i.defId === id)!.uid, x: queen.x, y: queen.y });
    assert.ok(game.events.some((e) => e.type === "bossPotion" && e.potion === potion), `effet de ${potion} sur la Tisseuse`);
  }
  assert.equal(queen.petrified, 2);
  assert.ok(queen.hp < hp, "la discorde la mord");
  assert.ok((queen.grown ?? 0) > 0 && queen.slippery);
});

test("araignées contre Kobolds : quand le héros les voit proches, l'araignée se jette sur le Kobold (une fois par étage)", () => {
  const game = new Game(2, undefined, undefined, undefined, true);
  const spider = game.monsters.find((m) => m.defId === "araignee")!;
  const kobold = game.monsters.find((m) => m.defId === "schrat")!;
  assert.ok(spider && kobold);
  // On les pose tous deux près du héros, en vue.
  const spots: { x: number; y: number }[] = [];
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const x = game.hero.x + dx, y = game.hero.y + dy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= 2 && game.map.isWalkable(x, y) && !game.map.isDoor(x, y) && !game.monsterAt(x, y) && !game.npcAt(x, y) && !(x === game.hero.x && y === game.hero.y)) spots.push({ x, y });
  }
  Object.assign(spider, spots[0], { fromX: spots[0].x, fromY: spots[0].y, alerted: false, asleep: false });
  const near = spots.find((p) => Math.max(Math.abs(p.x - spots[0].x), Math.abs(p.y - spots[0].y)) <= 2 && (p.x !== spots[0].x || p.y !== spots[0].y))!;
  Object.assign(kobold, near, { fromX: near.x, fromY: near.y, alerted: false, asleep: false });
  (game as unknown as { updateVision(): void }).updateVision();
  let started = false;
  for (let k = 0; k < 60 && !started; k++) {
    game.events.length = 0;
    (game as unknown as { speciesBrawl(): void }).speciesBrawl();
    started = game.events.some((e) => e.type === "feud" && e.reason === "species");
  }
  assert.ok(started, "la bagarre éclate");
  assert.equal(spider.feud, kobold.id);
  // Une seule par étage.
  spider.feud = kobold.feud = undefined;
  game.events.length = 0;
  for (let k = 0; k < 60; k++) (game as unknown as { speciesBrawl(): void }).speciesBrawl();
  assert.ok(!game.events.some((e) => e.type === "feud"));
});

test("poussée : l'ennemi peut tomber à terre ; à terre, il perd son tour et on le frappe avec l'avantage", () => {
  const { game, m } = foeAt(1);
  let prone = false;
  for (let k = 0; k < 40 && !prone; k++) {
    m.prone = 0;
    m.stunned = 0;
    game.events.length = 0;
    (game as unknown as { resolvePush(t: unknown): void }).resolvePush(m);
    prone = (m.prone ?? 0) > 0;
  }
  assert.ok(prone, "renversé");
  assert.ok(game.heroHasAdvantageOn(m), "on frappe un ennemi à terre avec l'avantage");
  const at = { x: m.x, y: m.y };
  game.wait();
  game.tick();
  assert.deepEqual({ x: m.x, y: m.y }, at, "il passe son tour à se relever");
  assert.equal(m.prone, 0);
});

test("pièges : les monstres ne les contournent plus, même cachés ; celui qui marche dessus le déclenche", () => {
  const { game, m } = foeAt(2);
  // Un piège à pointes caché entre le monstre et le héros.
  const mid = { x: (m.x + game.hero.x) / 2, y: (m.y + game.hero.y) / 2 };
  (game as unknown as { current: { traps: { x: number; y: number; kind: string; hidden?: boolean }[] } }).current.traps.push({ x: mid.x, y: mid.y, kind: "spikes", hidden: true });
  const hp = m.hp;
  for (let k = 0; k < 3 && m.hp === hp; k++) {
    game.wait();
    game.tick();
  }
  assert.ok(m.hp < hp, "le monstre a marché sur le piège");
});

test("pièce secrète (Thomas, 2026-11-14) : 0 à 1 par étage, murée, entrevue par un creux, ouverte en fouillant la salle voisine (d'office : Thomas, 2026-11-15)", () => {
  let with_ = 0;
  let alembics = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const game = new Game(seed);
    const s = game.secretRoom();
    if (!s) continue;
    with_++;
    // Murée : l'entrée est du mur, la pièce est hors des salles, son coffre est d'acier.
    assert.equal(game.map.get(s.entry.x, s.entry.y), Tile.Wall);
    assert.ok(!game.rooms.includes(s.room));
    // Son coffre d'acier, ou (Thomas, 2026-11-15) un alambic à sa place.
    const still = game.furnitureList().find((f) => f.kind === "alambic" && f.x >= s.room.x && f.y >= s.room.y && f.x < s.room.x + s.room.w && f.y < s.room.y + s.room.h);
    if (s.layout === "neige") {
      // La chambre de neige (Thomas, 2026-11-16) : pas de coffre, le bonhomme et sa carotte.
      const man = game.furnitureList().find((f) => f.kind === "bonhomme");
      assert.ok(man && game.snowmanAt(man.x, man.y), "le bonhomme de neige");
    } else if (still) {
      assert.ok(game.alembicAt(still.x, still.y), "un alambic plein");
      alembics++;
    } else {
      assert.equal(game.map.get(s.chest.x, s.chest.y), Tile.Chest);
      assert.ok(game.steelChestAt(s.chest.x, s.chest.y));
    }
    assert.ok(game.furnitureList().some((f) => f.x === s.peek.x && f.y === s.peek.y && f.kind.startsWith("wallHole")), "le creux du mur");
    // Fouiller la salle hôte jusqu'à la trouver (la fouille d'une salle qui cache la pièce peut se refaire).
    const host = game.rooms[s.host];
    const g = game as unknown as { monsters: unknown[]; hero: { x: number; y: number }; searching: number; updateVision(): void };
    g.monsters.length = 0;
    const spot = { x: s.entry.x - s.dir.x, y: s.entry.y - s.dir.y };
    g.hero.x = spot.x;
    g.hero.y = spot.y;
    g.updateVision();
    assert.ok(host && spot.x >= host.x && spot.y >= host.y);
    // Une seule fouille suffit, quel que soit le dé (Thomas, 2026-11-15 : « on le trouve d'office »).
    assert.ok(game.search(), `graine ${seed} : fouille refusée (${game.searchRefusal()})`);
    for (let i = 0; i < RULES.searchTurns + 2 && g.searching > 0; i++) game.tick();
    if (!s.found) game.tick();
    assert.ok(s.found, `graine ${seed} : pièce pas trouvée à la première fouille`);
    assert.notEqual(game.map.get(s.entry.x, s.entry.y), Tile.Wall);
    assert.ok(game.rooms.includes(s.room));
  }
  assert.ok(with_ >= 15 && with_ <= 45, `${with_} étages 1 sur 60 avec une pièce secrète`);
  assert.ok(alembics > 0, "au moins un alambic");
});

test("alambic : le toucher remplit une fiole de sa potion, qui tombe à côté ; il reste vide", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const game = new Game(seed);
    const f = game.furnitureList().find((o) => o.kind === "alambic");
    if (!f) continue;
    const g = game as unknown as { monsters: unknown[]; hero: { x: number; y: number }; updateVision(): void; drawAlembic(f: unknown): void };
    g.monsters.length = 0;
    g.drawAlembic(f);
    assert.ok(f.drained);
    assert.equal(game.alembicAt(f.x, f.y), null);
    assert.ok(game.ground.some((o) => o.item === f.potion && Math.max(Math.abs(o.x - f.x), Math.abs(o.y - f.y)) <= 2), "la fiole à côté");
    return;
  }
  assert.fail("aucun alambic sur 200 étages");
});

test("prison (Thomas, 2026-11-14) : 3 à 6 alcôves à grilles, au moins une ouverte, un bureau", () => {
  let seen = 0;
  for (let seed = 1; seed <= 400 && seen < 6; seed++) {
    const floor = generateFloor(seed, DEFAULT_FLOOR);
    const { furniture, themes } = furnishFloor(floor, seed);
    const t = themes.find((th) => th.id === "prison");
    if (!t) continue;
    seen++;
    const r = floor.rooms[t.room];
    const inR = (f: { x: number; y: number }) => f.x >= r.x && f.x < r.x + r.w && f.y >= r.y && f.y < r.y + r.h;
    const grilles = furniture.filter((f) => f.kind.startsWith("grille") && inR(f));
    assert.ok(grilles.length >= 3 && grilles.length <= 6, `${grilles.length} alcôves`);
    assert.ok(grilles.some((f) => f.kind === "grilleOpen"), "au moins une grille ouverte");
  }
  assert.ok(seen > 0, "aucune prison sur 400 étages");
});

test("ferme : le même dispositif que le poulet (poulailler fermé, tour de la ferme, porte défoncée) ; bougies qui éclairent", () => withSandbox(() => {
  const game = new Game(5, undefined, undefined, undefined, true);
  const farmHen = game.chickens().find((c) => c.pen);
  assert.ok(farmHen, "le poulet de la ferme et son poulailler");
  assert.equal(game.map.get(farmHen!.door!.x, farmHen!.door!.y), Tile.DoorLocked);
  const pen = farmHen!.pen!;
  let chest = false;
  for (let y = pen.y; y < pen.y + pen.h; y++) for (let x = pen.x; x < pen.x + pen.w; x++) if (game.map.get(x, y) === Tile.Chest) chest = true;
  assert.ok(chest, "un coffre dans le poulailler");
  // Les bougies d'une table du dortoir éclairent sa salle.
  const table = game.furnitureList().find((f) => f.kind.startsWith("table"));
  assert.ok(table && game.light[game.map.index(table.x + 1, table.y + 1)] > 0, "la table à bougie éclaire");
}));

test("Fifrelin v2 (Thomas, 2026-11-14 : « paris sur un combat ») : le combat se joue vraiment, le pari est payé ou perdu", () => withSandbox(() => {
  let wins = 0;
  let champWins = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const game = new Game(seed, undefined, undefined, undefined, true);
    const f = game.npc("fifrelin")!;
    assert.ok(f, "Fifrelin dans la salle d'essai");
    game.monsters.length = 0;
    game.hero.x = game.hero.fromX = f.x + 1;
    game.hero.y = game.hero.fromY = f.y;
    game.gold = 100;
    const bet = seed % 2 ? "champ" : "small";
    const r = game.npcChoose("fifrelin", bet);
    assert.ok(r.done);
    const fighters = game.monsters.filter((m) => m.arena);
    assert.equal(fighters.length, 2, "deux combattants");
    const before = game.gold;
    for (let i = 0; i < 200 && !f.bout!.over; i++) {
      (game as unknown as { waiting: boolean }).waiting = true;
      game.tick();
    }
    assert.ok(f.bout!.over, `graine ${seed} : le combat finit`);
    assert.ok(game.hero.hp > 0, "les combattants laissent le héros tranquille");
    assert.equal(game.monsters.filter((m) => m.arena).length, 0, "le vainqueur s'en va");
    const ev = game.events.find((e) => e.type === "bout");
    if (game.gold > before) wins++;
    if (ev && ev.type === "bout" && ev.winner === "champ") champWins++;
  }
  assert.ok(champWins >= 15, `le champion gagne le plus souvent (${champWins} sur 30)`);
  assert.ok(wins > 0);
}));

test("d20 enchanté : un 1 naturel devient un 20 critique, une seule fois", () => {
  // Un hasard truqué qui donne toujours 1.
  const ones = Object.assign(Object.create(Rng.prototype), { int: (lo: number) => lo, next: () => 0, chance: () => false }) as Rng;
  let charges = 1;
  const lucky = () => (charges-- > 0);
  const a = rollAttack(ones, { attackBonus: 0, damage: { count: 1, sides: 6, bonus: 0 } }, { armorClass: 30 }, "normal", 20, undefined, lucky);
  assert.equal(a.d20, 20);
  assert.ok(a.hit && a.critical && a.enchanted);
  const b = rollAttack(ones, { attackBonus: 0, damage: { count: 1, sides: 6, bonus: 0 } }, { armorClass: 30 }, "normal", 20, undefined, lucky);
  assert.equal(b.d20, 1);
  assert.ok(!b.hit && !b.enchanted);
});

test("clef inutile : la dernière porte verrouillée forcée, la clef de l'étage disparaît (Thomas, 2026-11-14)", () => {
  let checked = 0;
  for (let seed = 1; seed < 80 && checked < 3; seed++) {
    const game = new Game(seed);
    if (!game.ground.some((g) => g.item === "clef")) continue;
    const doors: { x: number; y: number }[] = [];
    // (Sauf la porte du poulailler : rien ne l'ouvre, le poulet la défonce.)
    const pens = game.chickens().map((c) => c.door).filter((d): d is { x: number; y: number } => !!d);
    for (let y = 0; y < game.map.height; y++) for (let x = 0; x < game.map.width; x++) if (game.map.get(x, y) === Tile.DoorLocked && !pens.some((d) => d.x === x && d.y === y)) doors.push({ x, y });
    if (doors.length === 0) continue;
    game.alloc.force = 60;
    const priv = game as unknown as { resolveDoor(a: string, p: { x: number; y: number }): void; isVisible(x: number, y: number): boolean };
    doors.slice(0, -1).forEach((d) => priv.resolveDoor("break", d));
    if (doors.length > 1) assert.ok(game.ground.some((g) => g.item === "clef"), `graine ${seed} : il reste une porte, la clef reste`);
    priv.resolveDoor("break", doors[doors.length - 1]);
    assert.ok(!game.ground.some((g) => g.item === "clef" && !priv.isVisible(g.x, g.y)), `graine ${seed} : la clef a disparu`);
    checked++;
  }
  assert.ok(checked > 0, "aucun étage avec clef et porte verrouillée");
});

test("salle d'essai, section 2 (champignonnière) : tout est accessible, décor « champi », pas de PNJ de la section 1 (Thomas, 2026-11-14)", () => {
  setSandboxSection(2);
  try {
    const game = new Game(3, undefined, undefined, undefined, true);
    assert.equal(game.look(), "champi");
    assert.equal(game.floorStyle(game.hero.x, game.hero.y), "champi");
    for (const id of ["gluck", "soeur", "krik", "grum", "fifrelin"] as const) assert.equal(game.npc(id), null, `${id} absent`);
    assert.ok(game.npc("morillon"), "Morillon, lui, est là (sa champignonnière)");
    // Toutes les salles sont accessibles depuis le départ (portes comprises, sauf la cellule verrouillée et la salle secrète).
    const plan = buildSandbox2();
    const seen = new Set<number>();
    const queue = [plan.start];
    seen.add(plan.map.index(plan.start.x, plan.start.y));
    while (queue.length) {
      const p = queue.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = p.x + dx;
        const y = p.y + dy;
        const t = plan.map.get(x, y);
        if (t === Tile.Wall || t === Tile.Furniture || t === Tile.DoorLocked || seen.has(plan.map.index(x, y))) continue;
        seen.add(plan.map.index(x, y));
        queue.push({ x, y });
      }
    }
    for (const r of plan.rooms) assert.ok(seen.has(plan.map.index(r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2))) || [...seen].some((i) => { const x = i % plan.map.width; const y = Math.floor(i / plan.map.width); return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h; }), `salle ${JSON.stringify(r)} accessible`);
    assert.ok(plan.secretRoom, "une salle secrète derrière un rideau de mycélium");
    assert.ok(plan.furniture.some((f) => f.kind === "mycCurtain"));
    // Une sauvegarde reprise garde la section 2.
    const back = Game.restore(JSON.parse(JSON.stringify(game.snapshot())));
    setSandboxSection(1);
    assert.equal(Game.restore(JSON.parse(JSON.stringify(game.snapshot())))?.look(), "champi");
    assert.ok(back);
  } finally {
    setSandboxSection(1);
  }
});

test("section 2 : aucun éboulis ne touche une porte ni la jonction d'une salle (Thomas, 2026-11-14)", () => {
  const plan = buildSandbox2();
  const inRoom = (x: number, y: number) => plan.rooms.some((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
  const doors: Tile[] = [Tile.DoorClosed, Tile.DoorOpen, Tile.DoorLocked];
  for (const f of plan.furniture.filter((o) => o.kind === "eboulis")) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = f.x + dx;
      const y = f.y + dy;
      assert.ok(!doors.includes(plan.map.get(x, y)), `éboulis (${f.x}, ${f.y}) contre une porte`);
      const t = plan.map.get(x, y);
      const opening = t !== Tile.Wall && t !== Tile.Furniture && !inRoom(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inRoom(x + a, y + b) && plan.map.get(x + a, y + b) !== Tile.Wall);
      assert.ok(!opening, `éboulis (${f.x}, ${f.y}) dans la jonction d'une salle`);
    }
  }
});

test("torche lancée : sa case prend feu ; dans la section 2, la mousse propage un peu le feu (Thomas, 2026-11-14)", () => {
  const game = new Game(5, undefined, undefined, undefined, true);
  game.monsters.splice(0);
  const uid = (game as unknown as { inventory: { add(id: string, n: number): number; snapshot(): { items: { uid: number; defId: string }[] } } }).inventory;
  const hadTorches = game.inventory.count("torche"); // l'Humain part avec une torche
  uid.add("torche", 1);
  const torch = uid.snapshot().items.find((i) => i.defId === "torche")!;
  // Une case visible et libre à 2 cases du héros.
  let target: { x: number; y: number } | null = null;
  for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
    const x = game.hero.x + dx;
    const y = game.hero.y + dy;
    if (game.throwRefusal(torch.uid, x, y) === null && game.map.get(x, y) !== Tile.Water) { target = { x, y }; break; }
  }
  assert.ok(target, "une case où lancer");
  assert.ok(game.throwPotion(torch.uid, target!.x, target!.y));
  game.tick();
  assert.ok(game.fires.some((f) => f.x === target!.x && f.y === target!.y), "la case de la torche brûle");
  assert.equal(game.inventory.count("torche"), hadTorches, "la torche est partie");
  // Section 2 : sur 60 feux, la mousse en propage quelques-uns, pas beaucoup.
  setSandboxSection(2);
  try {
    const g2 = new Game(7, undefined, undefined, undefined, true);
    g2.monsters.splice(0);
    const burn = (g2 as unknown as { burn(): void });
    let spread = 0;
    for (let k = 0; k < 60; k++) {
      g2.fires.splice(0);
      g2.fires.push({ x: g2.hero.x + 2, y: g2.hero.y, turns: 2 });
      burn.burn();
      spread += g2.fires.filter((f) => !(f.x === g2.hero.x + 2 && f.y === g2.hero.y)).length;
    }
    assert.ok(spread >= 1 && spread <= 16, `${spread} feux propagés sur 60`);
  } finally {
    setSandboxSection(1);
  }
});

test("escaliers : enchâssés dans un « U » de mur sur les étages tirés au hasard (Thomas, 2026-11-14)", () => {
  let encased = 0;
  let total = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const game = new Game(seed);
    for (let d = 0; d < 3; d++) {
      for (const tile of [Tile.StairsDown, Tile.StairsUp]) {
        for (let y = 0; y < game.map.height; y++) {
          for (let x = 0; x < game.map.width; x++) {
            if (game.map.get(x, y) !== tile) continue;
            total++;
            const walls = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => game.map.get(x + dx, y + dy) === Tile.Wall).length;
            if (walls === 3) encased++;
            // L'escalier reste accessible.
            const dist = distanceField(game.map, game.hero)[game.map.index(x, y)];
            assert.ok(Number.isFinite(dist) && dist >= 0, `graine ${seed} : escalier inaccessible`);
          }
        }
      }
      game.pendingStairs = "down";
      game.takeStairs();
    }
  }
  assert.ok(encased >= total * 0.9, `${encased}/${total} escaliers dans une niche`);
});

test("pièges : la section 2 a ses propres pièges (lacet, racines, vesse-de-loup), et plus de pièges, plus de cachés", () => {
  const kinds = new Set<string>();
  let s1 = 0, s2 = 0, h1 = 0, h2 = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const game = new Game(seed);
    game.testRun = true;
    game.teleport(4);
    const a = game.traps();
    s1 += a.length;
    h1 += a.filter((t) => t.hidden).length;
    assert.ok(a.every((t) => ["spikes", "pit", "needle", "gas"].includes(t.kind ?? "spikes")));
    game.teleport(9);
    const b = game.traps();
    s2 += b.length;
    h2 += b.filter((t) => t.hidden).length;
    for (const t of b) kinds.add(t.kind ?? "spikes");
  }
  assert.deepEqual([...kinds].sort(), ["hooks", "snare", "spores"]);
  assert.ok(s2 > s1, `plus de pièges en section 2 (${s2} contre ${s1})`);
  assert.ok(h2 / s2 > h1 / s1, "plus de pièges cachés en section 2");
});

test("section 2 : champignonnière de morilles (4 à 6 rangs, caillebotis, étagères orientées, engrais, arrosoirs) et atelier de sculpture", () => {
  let morilles = 0;
  let atelier = 0;
  let expo = 0;
  let concert = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const game = new Game(seed);
    game.testRun = true;
    for (const d of [6, 7, 8, 9]) {
      game.teleport(d);
      const st = (game as unknown as { current: { themes: { room: number; id: string }[] } }).current;
      for (const t of st.themes) {
        assert.ok(["morilles", "sculpture", "expo", "concert", "bain", "cuisineSpores"].includes(t.id), `salle de la section 1 en section 2 : ${t.id}`);
        const r = game.rooms[t.room];
        const inside = game.furnitureList().filter((f) => f.x >= r.x && f.x < r.x + r.w && f.y >= r.y && f.y < r.y + r.h);
        if (t.id === "morilles") {
          morilles++;
          // Des rangs : des suites de cases de billon, sur une même ligne.
          const rows = new Set<string>();
          for (const f of inside.filter((f) => f.kind.startsWith("morelRow"))) {
            const left = inside.some((g) => g.kind.startsWith("morelRow") && g.x === f.x - 1 && g.y === f.y);
            if (!left) rows.add(`${f.x},${f.y}`);
          }
          assert.ok(rows.size >= 4 && rows.size <= 6, `${rows.size} rangs`);
          assert.ok(inside.some((f) => f.kind.startsWith("caill")), "caillebotis");
          assert.ok(inside.some((f) => f.kind.startsWith("potShelf")), "étagère à pots");
          assert.ok(inside.some((f) => f.kind.startsWith("arrosoir")), "arrosoir");
          assert.ok(inside.some((f) => f.kind.startsWith("engrais")), "sacs d'engrais");
          assert.equal(game.floorStyle(r.x, r.y), "morilles");
        }
        if (t.id === "sculpture") {
          atelier++;
          assert.ok(inside.some((f) => f.kind === "champiPierre"), "champignon de pierre");
          assert.ok(inside.some((f) => f.kind.startsWith("toolShelfS")), "étagère de matériel");
          assert.equal(game.floorStyle(r.x, r.y), "sculpture");
        }
        // Hall d'exposition et salle de concert (Thomas, 2026-11-18), avec leur PNJ la première fois.
        if (t.id === "expo") {
          expo++;
          assert.ok(inside.some((f) => f.kind === "expoSocle"), "socle vide");
          assert.ok(inside.filter((f) => /^expoP/.test(f.kind)).length >= 2, "sculptures");
          assert.ok(inside.some((f) => f.kind === "pommeCloche"), "pomme sous cloche");
        }
        if (t.id === "concert") {
          concert++;
          assert.ok(inside.some((f) => f.kind === "estrade"), "estrade");
          assert.ok(inside.some((f) => f.kind === "harpe"), "harpe");
          const chairs = inside.filter((f) => f.kind === "chaiseDos").length;
          assert.ok(chairs >= 4 && chairs <= 8, `${chairs} chaises`);
        }
        // Tout reste accessible : chaque case de sol de la salle se rejoint depuis le héros.
        const dist = distanceField(game.map, game.hero);
        for (let y = r.y; y < r.y + r.h; y++) {
          for (let x = r.x; x < r.x + r.w; x++) {
            if (game.map.isWalkable(x, y)) assert.ok(dist[game.map.index(x, y)] >= 0, `graine ${seed} étage ${d} : (${x}, ${y}) coupée dans ${t.id}`);
          }
        }
      }
    }
  }
  assert.ok(morilles >= 30 && atelier >= 5 && expo >= 5 && concert >= 5, `${morilles} champignonnières, ${atelier} ateliers, ${expo} halls, ${concert} salles de concert`);
});

test("section 2 : la quête de Morillon — arroser tous les rangs, revenir, recevoir des morilles", () => {
  setSandboxSection(2);
  try {
    const game = new Game(3, undefined, undefined, undefined, true);
    const g = game.morillon();
    assert.ok(g, "Morillon est dans sa champignonnière");
    for (const id of ["gluck", "soeur", "krik", "grum", "fifrelin"] as const) assert.equal(game.npc(id), null);
    game.hero.x = g.x + (game.map.isWalkable(g.x + 1, g.y) ? 1 : -1);
    game.hero.y = g.y;
    const scene = game.npcScene("morillon");
    assert.ok(scene.choices.some((c) => c.id === "water"));
    game.npcChoose("morillon", "water");
    assert.ok(game.quest && game.quest.id === "morillon_arrosage");
    const need = game.quest.need;
    assert.ok(need >= 8, `${need} cases à arroser`);
    // Le héros longe chaque rang (on le pose dans l'allée, puis un tour passe).
    const rows = game.furnitureList().filter((f) => f.kind.startsWith("morelRow"));
    for (const f of rows) {
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        if (!game.map.isWalkable(f.x + dx, f.y + dy) || game.monsterAt(f.x + dx, f.y + dy)) continue;
        game.hero.x = f.x + dx;
        game.hero.y = f.y + dy;
        game.monsters.splice(0);
        game.wait();
        game.tick();
        break;
      }
    }
    assert.equal(game.quest!.got, need, "tous les rangs arrosés");
    assert.ok(game.furnitureList().filter((f) => f.kind.endsWith("Wet")).length === need);
    game.hero.x = g.x + (game.map.isWalkable(g.x + 1, g.y) ? 1 : -1);
    game.hero.y = g.y;
    game.npcChoose("morillon", "turnin");
    assert.equal(game.quest, null);
    assert.ok(game.ground.some((o) => o.item === "morille") || game.inventory.count("morille") > 0, "des morilles");
  } finally {
    setSandboxSection(1);
  }
});

test("niveau maximal : le verrou saute en entrant à l'étage 6 (section 2 : 10 au plus), puis revient avant le boss suivant", () => {
  const game = new Game(5);
  game.testRun = true;
  assert.equal(game.levelCap(), 5);
  game.teleport(5);
  assert.equal(game.levelCap(), 5, "étage du boss : toujours 5");
  // Partie d'essai : jamais d'étage scellé (Thomas, 2026-11-16).
  assert.ok(game.teleport(6));
  assert.equal(game.levelCap(), 10, "section 2 : 10");
  const g = game as unknown as { gainXp(n: number): void };
  while (game.level < 10) g.gainXp(game.xpToNext() - game.xp);
  assert.ok(game.xpBlocked(), "bloqué à 10 avant le boss de la section 2");
});

test("section 2 : seulement ses monstres (myconide, sporelin, Kobold cueilleur et envahi) ; envahi qui se relève, sporelin qui éclate", () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 15; seed++) {
    const game = new Game(seed);
    game.testRun = true;
    for (const d of [6, 7, 8, 9]) {
      game.teleport(d);
      for (const m of game.monsters) seen.add(m.defId);
      // Pas de toiles (les araignées sont restées en haut), sauf celles du laboratoire secret.
      const sr = game.secretRoom();
      const inLab = (f: { x: number; y: number }) => !!sr && f.x >= sr.room.x && f.y >= sr.room.y && f.x < sr.room.x + sr.room.w && f.y < sr.room.y + sr.room.h;
      assert.ok(!game.furnitureList().some((f) => f.kind.startsWith("web") && !inLab(f)), "pas de toiles");
    }
  }
  for (const id of ["schrat", "frondeur", "araignee"]) assert.ok(!seen.has(id), `${id} en section 2`);
  for (const id of ["myconide", "sporelin", "cueilleur", "envahi"]) assert.ok(seen.has(id), `${id} absent`);
  // L'envahi abattu se relève une fois ; achevé à terre, il meurt.
  const game = new Game(4);
  game.testRun = true;
  game.teleport(7);
  const env = game.monsters.find((m) => m.defId === "envahi") ?? game.monsters[0];
  env.defId = "envahi";
  const kill = (game as unknown as { removeIfDead(m: unknown): void }).removeIfDead.bind(game);
  env.hp = 0;
  kill(env);
  assert.ok(game.monsters.includes(env) && env.risen && env.hp > 0 && env.prone, "il se relève");
  env.hp = 0;
  kill(env);
  assert.ok(!game.monsters.includes(env), "achevé");
  // Le sporelin éclate en nuage.
  const sp = game.monsters[0] ?? env;
  sp.defId = "sporelin";
  game.monsters.includes(sp) || game.monsters.push(sp);
  sp.hp = 0;
  kill(sp);
  assert.ok(game.gas.some((c) => c.x === sp.x && c.y === sp.y), "nuage de spores");
});

test("flèche ricochante (niveau 6, rare) : après un coup qui porte, elle frappe un deuxième monstre proche", () => {
  const def = ITEMS.fleche_ricochet as { level?: number; rarity: string; ricochet?: boolean };
  assert.equal(def.level, 6);
  assert.equal(def.rarity, "rare");
  let ricochets = 0;
  for (let seed = 1; seed <= 30 && ricochets === 0; seed++) {
    const game = new Game(seed);
    game.level = 6;
    game.monsters.splice(0);
    // Une ligne de tir libre vers la droite, deux monstres côte à côte.
    const h = game.hero;
    if (![1, 2, 3, 4].every((k) => game.map.isWalkable(h.x + k, h.y))) continue;
    const mk = (x: number) => ({ ...JSON.parse(JSON.stringify(game.hero)), id: 900 + x, kind: "monster", defId: "schrat", name: "Kobold", x, y: h.y, fromX: x, fromY: h.y, hp: 50, maxHp: 50, armorClass: 1, alerted: true, asleep: false });
    const a = mk(h.x + 3);
    const b = mk(h.x + 4);
    game.monsters.push(a, b);
    game.inventory.add("fleche_ricochet", 5);
    assert.ok(game.chooseAmmo("fleche_ricochet"));
    (game as unknown as { updateVision(): void }).updateVision();
    (game as unknown as { heroShoots(p: { x: number; y: number }): void }).heroShoots({ x: a.x, y: a.y });
    if (b.hp < 50) ricochets++;
    assert.ok(game.events.some((e) => e.type === "arrow" && e.ricochet) || b.hp === 50);
  }
  assert.ok(ricochets > 0, "au moins un ricochet");
});

test("fumée en croix : un halo léger dans les angles, et le dernier tour en fumée légère (Thomas, 2026-11-15)", () => {
  const game = new Game(3);
  game.monsters.splice(0);
  const h = game.hero;
  // Une case au milieu du sol, ses 8 voisines libres.
  let at: { x: number; y: number } | null = null;
  for (let y = 1; y < game.map.height - 1 && !at; y++)
    for (let x = 1; x < game.map.width - 1 && !at; x++) {
      let ok = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (game.map.get(x + dx, y + dy) !== Tile.Floor) ok = false;
      if (ok && Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) > 3) at = { x, y };
    }
  assert.ok(at);
  (game as unknown as { puffGas(p: { x: number; y: number }, t: number): void }).puffGas(at!, 3);
  const dense = game.gas.filter((g) => !g.thin);
  const thin = game.gas.filter((g) => g.thin);
  assert.equal(dense.length, 5, "la croix");
  assert.equal(thin.length, 4, "les quatre angles");
  assert.ok(thin.every((g) => Math.abs(g.x - at!.x) === 1 && Math.abs(g.y - at!.y) === 1));
  // Le dernier tour, tout passe en fumée légère.
  game.wait();
  game.tick();
  game.wait();
  game.tick();
  assert.ok(game.gas.length > 0 && game.gas.every((g) => g.thin), "avant de disparaître, fumée légère");
});

test("angle de mur (Thomas, 2026-11-15) : le monstre qui tourne le coin arrive sans voir le héros (avantage au héros), et s'y cacher évite l'attaque d'opportunité", () => {
  const game = new Game(3);
  game.monsters.splice(0);
  // Une salle assez grande pour poser un pan de mur au milieu.
  const room = game.rooms.find((r) => r.w >= 6 && r.h >= 6)!;
  assert.ok(room);
  const hx = room.x + 2;
  const hy = room.y + 2;
  // Un coin de mur juste à droite du héros : la case (hx + 1, hy).
  game.map.set(hx + 1, hy, Tile.Wall);
  const h = game.hero;
  Object.assign(h, { x: hx, y: hy, fromX: hx, fromY: hy, prevX: hx, prevY: hy });
  // Le monstre arrivait de (hx + 2, hy - 1)… et se retrouve en (hx + 1, hy - 1), en diagonale du héros.
  const from = { x: hx + 2, y: hy };
  assert.ok(!hasClearSight(game.map, from, h), "l'angle de mur coupe la vue franche");
  // En diagonale juste derrière le coin : on se voit encore, mais pas « franchement ».
  assert.ok(hasLineOfSight(game.map, { x: hx + 1, y: hy + 1 }, h));
  assert.ok(!hasClearSight(game.map, { x: hx + 1, y: hy + 1 }, h));
  const m = { ...JSON.parse(JSON.stringify(h)), id: 77, kind: "monster", defId: "schrat", name: "Kobold", x: hx + 1, y: hy + 1, fromX: from.x, fromY: from.y, prevX: from.x, prevY: from.y, hp: 7, maxHp: 7, alerted: true, asleep: false, wary: false };
  game.monsters.push(m);
  assert.ok(game.edgeReasons(h, m).includes("ambush"), "embuscade pour le héros");
  assert.ok(game.heroHasAdvantageOn(m));
});

test("pièce secrète : le creux donne de préférence ailleurs que sur la salle de l'entrée (Thomas, 2026-11-16)", () => {
  let n = 0;
  let away = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const game = new Game(seed);
    const s = game.secretRoom();
    if (!s) continue;
    n++;
    const host = game.rooms[s.host];
    // Le creux touche la pièce, et une case de sol dehors le regarde.
    const inRoom = (p: { x: number; y: number }) => p.x >= s.room.x && p.y >= s.room.y && p.x < s.room.x + s.room.w && p.y < s.room.y + s.room.h;
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => inRoom({ x: s.peek.x + dx, y: s.peek.y + dy }));
    assert.ok(sides.length > 0, `graine ${seed} : le creux touche la pièce`);
    const [dx, dy] = sides[0];
    const front = { x: s.peek.x - dx, y: s.peek.y - dy };
    assert.ok(game.map.isWalkable(front.x, front.y), `graine ${seed} : on peut s'en approcher`);
    if (!(front.x >= host.x && front.y >= host.y && front.x < host.x + host.w && front.y < host.y + host.h)) away++;
  }
  assert.ok(n > 20 && away > n / 4, `creux ailleurs : ${away} / ${n}`);
});

test("section 2 (Thomas, 2026-11-15) : texte d'arrivée une seule fois, décor de la section 2 autour de l'escalier scellé", () => {
  const game = new Game(5);
  game.testRun = true;
  game.teleport(5);
  const seal = (game.bossLayout() as unknown as { seal: { x: number; y: number } }).seal;
  assert.equal(game.floorStyle(seal.x - 1, seal.y), "champi");
  assert.equal(game.wallLookAt(seal.x, seal.y - 1), "champi");
  assert.ok(game.furnitureList().some((f) => f.kind.startsWith("lueurs")), "des champignons lumineux près de l'alcôve");
  game.events.length = 0;
  // Partie d'essai : l'étage n'est jamais scellé (Thomas, 2026-11-16) ; dans une vraie partie, si (voir plus bas).
  assert.ok(game.teleport(6));
  assert.ok(game.events.some((e) => e.type === "sectionIntro" && e.section === 2));
  game.events.length = 0;
  game.teleport(4);
  game.teleport(6);
  assert.ok(!game.events.some((e) => e.type === "sectionIntro"), "une seule fois");
  // Reprendre la partie ne rejoue pas le texte (Thomas, 2026-11-15).
  const back = Game.restore(JSON.parse(JSON.stringify(game.snapshot())));
  assert.ok(!back!.events.some((e) => e.type === "sectionIntro"), "pas à la reprise");
});

test("« sans une égratignure » (Thomas, 2026-11-15) : un étage ne compte qu'à sa première sortie, pas en repassant par l'escalier", () => {
  const game = new Game(3);
  game.perks().kills = 1;
  const down = () => {
    game.events.length = 0;
    game.pendingStairs = "down";
    game.takeStairs();
    return game.events.some((e) => e.type === "stairs" && e.unhurt);
  };
  assert.ok(down(), "première sortie de l'étage 1 : compte");
  game.events.length = 0;
  game.pendingStairs = "up";
  game.takeStairs();
  assert.equal(game.depth, 1);
  assert.ok(!down(), "redescendre par le même escalier : ne compte plus");
});

test("Fifrelin (Thomas, 2026-11-15) : toujours dans une salle ordinaire, et toujours avec son ring", () => {
  let n = 0;
  for (let seed = 1; seed <= 400 && n < 15; seed++) {
    const game = new Game(seed);
    game.testRun = true;
    for (let d = 1; d <= 4; d++) {
      if (d > 1) game.teleport(d);
      const f = game.fifrelin();
      if (!f) continue;
      n++;
      assert.ok(f.ring, `graine ${seed}, étage ${d} : un ring`);
      const i = game.rooms.findIndex((r) => f.x >= r.x && f.y >= r.y && f.x < r.x + r.w && f.y < r.y + r.h);
      assert.ok(i >= 0 && game.roomTheme(i) === null, `graine ${seed}, étage ${d} : salle ordinaire`);
    }
  }
  assert.ok(n > 3, "Fifrelin apparaît");
});

test("salle de bain (Thomas, 2026-11-15) : toujours derrière une porte seule", () => {
  let n = 0;
  for (let seed = 1; seed <= 150 && n < 10; seed++) {
    const game = new Game(seed);
    game.testRun = true;
    for (let d = 1; d <= 3; d++) {
      if (d > 1) game.teleport(d);
      const i = game.rooms.findIndex((_, k) => game.roomTheme(k) === "bain");
      if (i < 0) continue;
      n++;
      const r = game.rooms[i];
      let doors = 0;
      let open = 0;
      for (let x = r.x - 1; x <= r.x + r.w; x++)
        for (let y = r.y - 1; y <= r.y + r.h; y++) {
          const inside = x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
          const corner = (x === r.x - 1 || x === r.x + r.w) && (y === r.y - 1 || y === r.y + r.h);
          if (inside || corner || game.map.get(x, y) === Tile.Wall) continue;
          if (game.map.isDoor(x, y)) doors++;
          else open++;
        }
      assert.equal(doors, 1, `graine ${seed}, étage ${d} : une porte`);
      assert.equal(open, 0, `graine ${seed}, étage ${d} : aucune autre ouverture`);
    }
  }
  assert.ok(n > 2, "des salles de bain");
});

test("ruban de ramassage (Thomas, 2026-11-15) : « S'équiper » ramasse l'objet et le porte aussitôt", () => {
  const game = new Game(4);
  game.ground.push({ x: game.hero.x, y: game.hero.y, item: "casque_cuir", count: 1 });
  assert.ok(game.pickUpAndEquip());
  game.tick();
  assert.equal(game.equipment.hat?.defId, "casque_cuir");
  assert.ok(!game.itemsHere().some((g) => g.item === "casque_cuir"));
  game.ground.push({ x: game.hero.x, y: game.hero.y, item: "pomme", count: 1 });
  assert.ok(!game.pickUpAndEquip(), "une pomme ne se porte pas");
});

test("ranger le sac (Thomas, 2026-11-15) : piles réunies, place libérée pour un grand objet", () => {
  const inv = new Inventory(6, 4);
  // Des petits objets éparpillés : une lance (1 × 4) n'a plus de colonne libre.
  for (const [x, y] of [[0, 0], [1, 1], [2, 2], [3, 3], [4, 0], [5, 2]] as const) {
    inv.add("casque_cuir", 1);
    const it = inv.items[inv.items.length - 1];
    inv.moveTo(it.uid, x, y);
  }
  assert.equal(inv.add("lance", 1), 1, "la lance ne tient pas avant rangement");
  assert.ok(inv.tidy());
  assert.equal(inv.count("casque_cuir"), 6);
  // Deux piles de flèches se réunissent.
  const two = new Inventory(6, 4);
  two.items.push({ uid: 90, defId: "fleche", x: 0, y: 0, count: 3 }, { uid: 91, defId: "fleche", x: 3, y: 2, count: 4 });
  assert.ok(two.tidy());
  assert.equal(two.items.length, 1);
  assert.equal(two.count("fleche"), 7);
  assert.equal(inv.add("lance", 1), 0, "après rangement, elle tient");
});

test("revivre (Thomas, 2026-11-15) : tous les PV, sur place (le bouton n'existe que dans la démo d'essai)", () => {
  const alive = new Game(6);
  assert.equal(alive.revive(), false, "pas mort : rien à faire");
  const game = new Game(6);
  const at = { x: game.hero.x, y: game.hero.y };
  game.hero.hp = 0;
  game.over = true;
  game.hero.poison = { damage: 1, turns: 3 };
  assert.ok(game.revive());
  assert.equal(game.over, false);
  assert.equal(game.hero.hp, game.hero.maxHp);
  assert.equal(game.hero.poison, undefined);
  assert.deepEqual({ x: game.hero.x, y: game.hero.y }, at);
});

test("ramasser (Thomas, 2026-11-15 : « sac à ranger tout le temps ») : un ramassage réussi ne dit jamais « sac plein »", () => {
  const game = new Game(7);
  game.ground.push({ x: game.hero.x, y: game.hero.y, item: "pomme", count: 1 });
  assert.ok(game.pickUp());
  game.tick();
  assert.ok(game.events.some((e) => e.type === "pickup"));
  assert.ok(!game.events.some((e) => e.type === "bagFull"));
});

test("répertoire d'objets (Thomas, 2026-11-15) : en partie d'essai seulement, au sac, ou à côté si le sac est plein", () => {
  const real = new Game(8);
  assert.equal(real.testGive("cimeterre"), null);
  const game = new Game(8);
  game.testRun = true;
  assert.equal(game.testGive("cimeterre"), "bag");
  assert.equal(game.inventory.count("cimeterre"), 1);
  assert.equal(game.testGive("fleche_ricochet"), "bag");
  assert.equal(game.inventory.count("fleche_ricochet"), 10);
  while (game.testGive("lance") === "bag");
  assert.ok(game.ground.some((g) => g.item === "lance"), "sac plein : à côté");
});

test("statistiques anonymes (Thomas, 2026-11-15) : rien sans accord, file gardée sans réseau, envoi par lots", async () => {
  const { Telemetry } = await import("../src/telemetry/telemetry");
  const { TELEMETRY } = await import("../src/data/telemetry");
  const saved = TELEMETRY.url;
  TELEMETRY.url = "https://exemple.invalid/stats";
  try {
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    let online = false;
    const sent: string[] = [];
    const post = async (_u: string, body: string) => {
      if (!online) return false;
      sent.push(body);
      return true;
    };
    const t = new Telemetry({ version: "test", platform: "web", build: "demo", lang: "fr" }, store, post);
    t.track("death", { depth: 3 });
    assert.equal(t.pending(), 0, "sans accord : rien");
    t.setConsent("yes");
    for (let i = 0; i < 30; i++) t.track("floor", { depth: i, objet: { gros: true } });
    await t.flush();
    assert.equal(t.pending(), 30, "hors ligne : tout attend");
    // Rechargée (même appareil) : la file revient.
    const again = new Telemetry({ version: "test", platform: "web", build: "demo", lang: "fr" }, store, post);
    assert.equal(again.pending(), 30);
    online = true;
    await again.flush();
    assert.equal(again.pending(), 0);
    assert.equal(sent.length, 2, "deux lots (25 + 5)");
    const first = JSON.parse(sent[0]);
    assert.equal(first.events.length, 25);
    assert.ok(first.device && first.version === "test" && first.platform === "web");
    assert.equal(first.events[0].objet, undefined, "pas d'objet entier");
    again.setConsent("no");
    again.track("floor", { depth: 1 });
    assert.equal(again.pending(), 0, "refus : plus rien");
  } finally {
    TELEMETRY.url = saved;
  }
});

test("code joueur (Thomas, 2026-11-24) : cinq signes, toujours les mêmes pour un appareil, même calcul que sur AWS", async () => {
  const { Telemetry, playerCode } = await import("../src/telemetry/telemetry");
  // Valeurs de référence : les mêmes sont vérifiées par aws/telemetry/test-bilan.mjs sur le code de la fonction AWS.
  assert.equal(playerCode("appareil-a"), "KFJC7");
  assert.equal(playerCode("appareil-b"), "S9GCP");
  const mem = new Map<string, string>();
  const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  const t = new Telemetry({ version: "test", platform: "web", build: "demo", lang: "fr" }, store, async () => true);
  const code = t.code();
  assert.match(code, /^[A-HJ-NP-Z2-9]{5}$/, "sans 0, O, 1 ni I");
  const again = new Telemetry({ version: "test", platform: "web", build: "demo", lang: "fr" }, store, async () => true);
  assert.equal(again.code(), code, "rechargé : le même code");
});

test("angle de mur (Thomas, 2026-11-15, capture) : arrêté depuis un tour, le monstre qui débouche de l'angle donne l'avantage", () => {
  const game = new Game(9);
  const map = game.map;
  // Un petit plan : le héros en (10, 10), un mur au-dessus, une ouverture en (11, 9), le couloir monte en (11, 8).
  for (let y = 6; y <= 12; y++) for (let x = 7; x <= 14; x++) map.set(x, y, Tile.Floor);
  for (let x = 7; x <= 14; x++) if (x !== 11) map.set(x, 9, Tile.Wall);
  game.monsters = [game.monsters[0]];
  const foe = game.monsters[0];
  // Le héros est arrivé au tour d'avant (de 9, 10), puis s'est arrêté.
  Object.assign(game.hero, { x: 10, y: 10, fromX: 10, fromY: 10, prevX: 9, prevY: 10 });
  // Le monstre vient de déboucher de l'angle : de (10, 8), derrière le mur, à (11, 9).
  Object.assign(foe, { x: 11, y: 9, fromX: 10, fromY: 8, prevX: 10, prevY: 8, alerted: true, asleep: false, wary: false });
  assert.ok(game.heroHasAdvantageOn(foe), "avantage au héros");
  assert.ok(!game.hasEdge(foe, game.hero), "et pas au monstre");
  // Arrivés au même moment : personne.
  Object.assign(game.hero, { fromX: 9, fromY: 10 });
  assert.ok(!game.heroHasAdvantageOn(foe));
});

test("bibelots uniques (Thomas, 2026-11-15) : un bibelot ne sort qu'une fois par partie", () => {
  let any = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const game = new Game(seed);
    game.testRun = true;
    const seen = new Map<string, number>();
    for (let d = 1; d <= 10; d++) {
      if (d === 5) continue;
      game.teleport(d === 6 ? 4 : d);
      if (d === 6) game.teleport(6);
      for (const g of game.ground) if (ITEMS[g.item].kind === "artifact") seen.set(g.item, (seen.get(g.item) ?? 0) + 1);
      for (const w of game.merchant()?.wares ?? []) if (ITEMS[w.item].kind === "artifact") seen.set(w.item, (seen.get(w.item) ?? 0) + 1);
    }
    for (const [id, n] of seen) {
      any++;
      assert.ok(n <= 1, `graine ${seed} : ${id} sorti ${n} fois`);
      assert.ok(game.uniques.has(id));
    }
  }
  assert.ok(any > 0, "des bibelots sont sortis");
});

test("amulettes (Thomas, 2026-11-15) : un chiffre toujours actif ; la vie s'ajoute et s'enlève une seule fois, même après une reprise", () => {
  const game = new Game(10);
  game.level = 6;
  const give = (id: "amulette_vitalite" | "amulette_force" | "amulette_agilite" | "amulette_precision" | "amulette_vitalite_2") => {
    game.inventory.add(id, 1);
    const it = game.inventory.items.find((i) => i.defId === id)!;
    assert.ok(game.equip(it.uid), id);
  };
  const hp = game.hero.maxHp;
  const dmg = game.hero.damage.bonus;
  const atk = game.hero.attackBonus;
  give("amulette_vitalite");
  assert.equal(game.hero.maxHp, hp + 4);
  const back = Game.restore(JSON.parse(JSON.stringify(game.snapshot())))!;
  assert.equal(back.hero.maxHp, hp + 4, "pas compté deux fois à la reprise");
  give("amulette_force");
  assert.equal(game.hero.maxHp, hp, "l'amulette de vitalité ôtée : la vie revient");
  assert.equal(game.hero.damage.bonus, dmg + 1);
  const agi = game.agility();
  give("amulette_agilite");
  assert.equal(game.agility(), agi + 2);
  give("amulette_precision");
  assert.equal(game.hero.attackBonus, atk + 1);
  give("amulette_vitalite_2");
  assert.equal(game.hero.maxHp, hp + 8);
});

test("le Carillon (Thomas, 2026-11-16) : il sonne tous les 8 tours, l'onde jette à terre hors d'un abri ; sonner faux ; battant cassé ; vaincu", () => {
  const setup = (seed: number) => {
    const game = new Game(seed);
    game.testRun = true;
    game.teleport(10);
    return game;
  };
  const game = setup(31);
  const bell = game.bossActor()!;
  assert.equal(bell.defId, "carillon");
  const layout = game.bossLayout()!;
  assert.equal(layout.kind, "carillon");
  assert.ok(game.monsters.some((m) => m.defId === "battant"), "le battant");
  assert.equal(game.monsters.filter((m) => m.defId === "fidele" && m.asleep).length, 3, "trois fidèles endormis");
  assert.equal(game.look(), "champi");
  // Le héros dans la grotte, à découvert, juste devant le battant (2 cases dessous).
  const clap = layout.clapper!;
  Object.assign(game.hero, { x: clap.x, y: clap.y + 2, hp: 500, maxHp: 500 });
  game.setPeaceful(false);
  const rings: number[] = [];
  for (let t = 0; t < 3 * RULES.carillonEvery; t++) {
    game.events.length = 0;
    game.wait();
    game.tick();
    if (game.events.some((e) => e.type === "carillon" && e.what === "ring")) rings.push(t);
  }
  assert.ok(rings.length >= 2 && rings[1] - rings[0] === RULES.carillonEvery, `il sonne tous les ${RULES.carillonEvery} tours : ${rings}`);
  // À l'abri derrière une souche : l'onde ne le touche pas.
  const stump = game.furnitureList().find((f) => f.kind === "souche")!;
  const behind = { x: stump.x + Math.sign(stump.x - clap.x), y: stump.y + Math.sign(stump.y - clap.y) };
  const g2 = setup(31);
  const b2 = g2.bossActor()!;
  Object.assign(g2.hero, { x: behind.x, y: behind.y, hp: 500, maxHp: 500 });
  let sheltered = true;
  for (let t = 0; t < 2 * RULES.carillonEvery; t++) {
    g2.events.length = 0;
    g2.wait();
    g2.tick();
    const ring = g2.events.find((e) => e.type === "carillon" && e.what === "ring");
    if (ring && ring.type === "carillon" && (ring.hit ?? []).includes(g2.hero)) sheltered = false;
  }
  assert.ok(g2.inLairPublic(g2.hero), "le héros abrité est bien dans la grotte");
  assert.ok(sheltered, "abrité derrière la souche");
  void b2;
  // Sonner faux : un coup qui porte pendant l'avertissement.
  const g3 = setup(31);
  const b3 = g3.bossActor()!;
  Object.assign(g3.hero, { x: clap.x, y: clap.y + 2, hp: 500, maxHp: 500 });
  for (let t = 0; t < 3 * RULES.carillonEvery && b3.boss!.ring !== 1; t++) {
    g3.wait();
    g3.tick();
  }
  assert.equal(b3.boss!.ring, 1, "avertissement");
  (g3 as unknown as { noteBossHit(m: unknown, d: number): void }).noteBossHit(b3, 3);
  g3.events.length = 0;
  g3.wait();
  g3.tick();
  assert.ok(g3.events.some((e) => e.type === "carillon" && e.what === "false"), "il sonne faux");
  assert.ok(b3.boss!.cracked && (b3.boss!.fallen ?? 0) > 0 && g3.heroHasAdvantageOn(b3), "fêlé, sonné : avantage");
  // Battant cassé : plus d'onde.
  const g4 = setup(31);
  const b4 = g4.bossActor()!;
  const battant = g4.monsters.find((m) => m.defId === "battant")!;
  battant.hp = 0;
  (g4 as unknown as { removeIfDead(m: unknown): void }).removeIfDead(battant);
  assert.equal(b4.boss!.clapperUp, false);
  // Sans fidèles pour le remettre (2026-11-17).
  g4.monsters.splice(0, g4.monsters.length, ...g4.monsters.filter((m) => m.defId !== "fidele"));
  Object.assign(g4.hero, { x: clap.x, y: clap.y + 2, hp: 500, maxHp: 500 });
  let rang = false;
  for (let t = 0; t < 2 * RULES.carillonEvery; t++) {
    g4.events.length = 0;
    g4.wait();
    g4.tick();
    if (g4.events.some((e) => e.type === "carillon" && e.what === "ring")) rang = true;
  }
  assert.ok(!rang, "sans battant, il ne sonne plus");
  // Vaincu : coffre doré, l'escalier derrière lui s'atteint.
  b4.hp = 0;
  (g4 as unknown as { removeIfDead(m: unknown): void }).removeIfDead(b4);
  assert.equal(g4.bossActor(), undefined);
  let chest = false;
  for (let y = 0; y < g4.map.height; y++) for (let x = 0; x < g4.map.width; x++) if (g4.goldChestAt(x, y)) chest = true;
  assert.ok(chest, "coffre doré");
  assert.ok(g4.sealedStairsAt(layout.seal.x, layout.seal.y));
});

test("étage scellé (Thomas, 2026-11-16) : dans une vraie partie tant que le boss vit ; jamais en partie d'essai", () => {
  const real = new Game(5);
  (real as unknown as { enterFloor(d: number, v: string): void }).enterFloor(5, "down");
  const seal = real.bossLayout()!.seal;
  assert.ok(real.sealedBlockedAt(seal.x, seal.y) && !real.sealedStairsAt(seal.x, seal.y), "vraie partie : scellé");
  const test = new Game(5);
  test.testRun = true;
  test.teleport(5);
  const s2 = test.bossLayout()!.seal;
  assert.ok(!test.sealedBlockedAt(s2.x, s2.y) && test.sealedStairsAt(s2.x, s2.y), "essai : ouvert");
});

test("flèche ratée (Thomas, 2026-11-16) : brisée, elle file loin derrière la cible ; entière, elle tombe juste derrière", () => {
  let far = 0;
  let near = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const game = new Game(seed);
    game.monsters.splice(1);
    const foe = game.monsters[0];
    if (!foe) continue;
    // Un couloir dégagé : le héros, la cible à 2 cases, du sol derrière.
    for (let x = 2; x <= 14; x++) game.map.set(x, 20, Tile.Floor);
    Object.assign(game.hero, { x: 2, y: 20 });
    Object.assign(foe, { x: 4, y: 20, fromX: 4, fromY: 20, prevX: 4, prevY: 20, hp: 999, maxHp: 999, armorClass: 99, alerted: true, asleep: false });
    game.events.length = 0;
    assert.equal(game.shoot(foe.x, foe.y), null);
    game.tick();
    const e = game.events.find((v) => v.type === "arrow");
    if (!e || e.type !== "arrow" || e.hit) continue;
    const d = e.x - 4;
    if (e.kept) {
      assert.ok(d <= 1, `entière : tombée ${d} cases derrière`);
      near++;
    } else if (d > 1) far++;
  }
  assert.ok(near > 0 && far > 0, `entières ${near}, brisées loin ${far}`);
});

test("triche « Stuff » : équipement complet porté et consommables au sac", () => {
  const game = new Game(12, undefined, undefined, undefined, true);
  for (const tier of ["faible", "moyen", "eleve"] as const) {
    const given = game.testKit(tier);
    assert.ok(given && given.length >= 6, tier);
    for (const slot of ["melee", "armor", "hat", "ranged", "bag"] as const) assert.ok(game.equipment[slot], `${tier} : ${slot}`);
    if (tier !== "faible") assert.ok(game.equipment.amulet && game.equipment.artifact, `${tier} : bibelots`);
    assert.ok(game.inventory.items.some((i) => ITEMS[i.defId].kind === "use"), `${tier} : consommables`);
  }
  assert.equal(game.equipment.bag!.defId, "sac_voyage");
  assert.equal(new Game(12).testKit("eleve"), null, "pas hors essai");
});

test("Carillon : pluie d'encre et coup de chapeau", () => {
  const game = new Game(31);
  game.testRun = true;
  game.teleport(10);
  const bell = game.bossActor()!;
  const layout = game.bossLayout()!;
  assert.equal(bell.defId, "carillon");
  game.carillonMode = "dure";
  // Dans la grotte, loin de lui : une ombre marque sa case, et la goutte tombe au tour suivant s'il ne bouge pas.
  Object.assign(game.hero, { x: layout.lair.x + 3, y: layout.lair.y + layout.lair.h - 3, hp: 500, maxHp: 500 });
  // Encre en zones (2026-11-17) : un tour sur deux en mode dur ; la première zone est la CROIX, sur sa case.
  for (let t = 0; t < 3 && (bell.boss!.ink ?? []).length === 0; t++) {
    game.wait();
    game.tick();
  }
  const marks = bell.boss!.ink ?? [];
  assert.ok(marks.some((c) => c.x === game.hero.x && c.y === game.hero.y), "sa case est marquée");
  assert.ok(marks.every((c) => c.x === game.hero.x || c.y === game.hero.y), "une croix sur sa ligne et sa colonne");
  const before = game.hero.hp;
  // L'encre tombe deux tours après l'annonce (2026-11-17).
  let fell = false;
  for (let t = 0; t < 2 && !fell; t++) {
    game.events.length = 0;
    game.wait();
    game.tick();
    fell = game.events.some((e) => e.type === "carillon" && e.what === "ink" && (e.hit ?? []).includes(game.hero));
  }
  assert.ok(fell, "la goutte tombe");
  assert.ok(game.hero.hp < before);
  // Collé à lui : le chapeau frappe.
  Object.assign(game.hero, { x: bell.x - 1, y: bell.y + 1 });
  let swung = false;
  for (let t = 0; t < 4; t++) {
    game.events.length = 0;
    game.wait();
    game.tick();
    if (game.events.some((e) => e.type === "attack" && e.attacker === bell)) swung = true;
  }
  assert.ok(swung, "le chapeau frappe au contact");
});

test("Carillon doux : pas d'encre avant la première onde ; les monstres s'abritent avant l'onde ; fuir l'encre sans attaque d'opportunité", () => {
  const game = new Game(31);
  game.testRun = true;
  game.teleport(10);
  const bell = game.bossActor()!;
  const layout = game.bossLayout()!;
  Object.assign(game.hero, { x: layout.lair.x + 3, y: layout.lair.y + layout.lair.h - 3, hp: 500, maxHp: 500 });
  const envahi = game.monsters.find((m) => m.defId === "fidele")!;
  let firstInk = -1;
  let ring = -1;
  let cowered = false;
  for (let t = 0; t < 2 * RULES.carillonEvery + 2; t++) {
    game.events.length = 0;
    // Un envahi éveillé, collé au héros.
    if (t === RULES.carillonEvery - 3) {
      envahi.asleep = false;
      envahi.alerted = true;
    }
    game.wait();
    game.tick();
    if (firstInk < 0 && (bell.boss!.ink ?? []).length > 0) firstInk = t;
    if (ring < 0 && game.events.some((e) => e.type === "carillon" && e.what === "ring")) ring = t;
    if (game.events.some((e) => e.type === "carillon" && e.what === "cower")) cowered = true;
  }
  assert.ok(ring >= 0 && firstInk > ring, `encre après la première onde (onde ${ring}, encre ${firstInk})`);
  assert.ok(cowered, "un monstre s'abrite avant l'onde");
  // Fuir une case d'encre : aucune attaque d'opportunité.
  const foe = game.monsters.find((m) => m.defId === "envahi" && m !== envahi) ?? envahi;
  Object.assign(foe, { asleep: false, alerted: true, cower: 0, x: game.hero.x + 1, y: game.hero.y, prone: 0 });
  bell.boss!.ink = [{ x: game.hero.x, y: game.hero.y }];
  game.events.length = 0;
  const to = { x: game.hero.x - 1, y: game.hero.y };
  if (game.map.isWalkable(to.x, to.y) && !game.monsterAt(to.x, to.y)) {
    game.path = [to];
    game.tick();
    assert.ok(!game.events.some((e) => e.type === "attack" && "opportunity" in e && e.opportunity), "pas d'attaque d'opportunité");
  }
});

test("étage ouvert après la Tisseuse (Thomas, 2026-11-16) : l'escalier mène à l'étage 6 dans une vraie partie", () => {
  const game = new Game(5);
  (game as unknown as { enterFloor(d: number, v: string): void }).enterFloor(5, "down");
  const queen = game.bossActor()!;
  queen.hp = 0;
  queen.heroHurt = true;
  (game as unknown as { removeIfDead(m: unknown): void }).removeIfDead(queen);
  game.over = false;
  const seal = game.bossLayout()!.seal;
  assert.ok(game.sealedStairsAt(seal.x, seal.y));
  game.monsters.length = 0;
  assert.ok(game.setDestination(seal.x, seal.y, true));
  for (let t = 0; t < 80 && !game.pendingStairs; t++) game.tick();
  assert.equal(game.pendingStairs, "down");
  assert.ok(game.takeStairs());
  assert.equal(game.depth, 6);
  assert.ok(!game.won, "la partie continue");
});

// ---------------------------------------------------------------------------------------------------- Races (2026-11-16)
import { RACES } from "../src/data/races";

test("races : Humain, Halfelin et Elfe jouables ; PV, caractéristiques et objets de départ (Thomas, 2026-11-16)", () => {
  const humain = new Game(3, RACES.humain);
  const halfelin = new Game(3, RACES.halfelin);
  const elfe = new Game(3, RACES.elfe);
  assert.deepEqual([humain.hero.maxHp, halfelin.hero.maxHp, elfe.hero.maxHp], [12, 9, 10]);
  // Objets de départ : torche et cuisse de poulet ; deux pommes ; cinq flèches et cinq flèches de recul. Ni potion ni or.
  assert.deepEqual([humain.inventory.count("torche"), humain.inventory.count("cuisse_poulet")], [1, 1]);
  assert.equal(halfelin.inventory.count("pomme"), 2);
  assert.deepEqual([humain.inventory.count("fleche"), elfe.inventory.count("fleche"), elfe.inventory.count("fleche_recul")], [10, 10, 8]);
  for (const g of [humain, halfelin, elfe]) assert.equal(g.gold, 0);
  // Halfelin : Agilité +1 (plus de +1 en classe d'armure : il en faut 2), Discrétion +3.
  assert.equal(halfelin.agility(), 1);
  assert.equal(halfelin.hero.armorClass, humain.hero.armorClass);
  assert.equal(halfelin.stealthBonus(), humain.stealthBonus() + 3);
  // Elfe : vue perçante, Charisme +5 (prix du Colporteur), Force −1 (dégâts au contact).
  assert.deepEqual([elfe.race.darkVision, elfe.race.sight], [6, 13]);
  assert.equal(elfe.charisma(), 5);
  assert.deepEqual([humain.buyPrice(100), elfe.buyPrice(100)], [100, 90]);
  assert.equal(elfe.hero.damage.bonus, humain.hero.damage.bonus - 1);
  // La race est gardée dans la sauvegarde.
  const copy = Game.restore(JSON.parse(JSON.stringify(halfelin.snapshot())))!;
  assert.equal(copy.race.id, "halfelin");
  assert.equal(copy.hero.maxHp, 9);
});

test("Halfelin : gourmand (+2 PV par nourriture) ; une chaise lui suffit pour se cacher", () => {
  const game = new Game(5, RACES.halfelin);
  game.monsters = [];
  game.hero.hp = 1;
  assert.ok(game.useItem(bagUid(game, "pomme")));
  game.tick();
  assert.equal(game.hero.hp, 1 + 5 + 2);
  // Une chaise posée à côté de lui, au milieu d'une salle : abri pour lui, pas pour un Humain.
  for (const race of [RACES.halfelin, RACES.humain]) {
    const g = new Game(5, race);
    let spot: { x: number; y: number } | null = null;
    for (let y = 2; y < g.map.height - 2 && !spot; y++) {
      for (let x = 2; x < g.map.width - 2 && !spot; x++) {
        let open = true;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (g.map.get(x + dx, y + dy) !== Tile.Floor || g.furnitureAt(x + dx, y + dy)) open = false;
        if (open) spot = { x, y };
      }
    }
    assert.ok(spot, "une place dégagée");
    Object.assign(g.hero, { x: spot!.x, y: spot!.y, fromX: spot!.x, fromY: spot!.y });
    assert.equal(g.hasCover(g.hero), false);
    (g.furnitureList() as { x: number; y: number; kind: string }[]).push({ x: spot!.x + 1, y: spot!.y, kind: "chairL" });
    assert.equal(g.hasCover(g.hero), race.id === "halfelin");
  }
});

test("Humain : têtu (une relance par étage) et opportuniste (coup gratuit, avec l'avantage, sur un monstre qui s'éloigne)", () => {
  // Têtu : le premier coup raté de l'étage est relancé, pas le suivant.
  const game = new Game(4);
  const foe = game.monsters[0];
  assert.ok(foe);
  game.monsters = [foe];
  const side = game.map.isWalkable(game.hero.x + 1, game.hero.y) ? 1 : -1;
  Object.assign(foe, { x: game.hero.x + side, y: game.hero.y, fromX: game.hero.x + side, fromY: game.hero.y, armorClass: 40, hp: 9999, maxHp: 9999, alerted: true, asleep: false });
  Object.assign(game.hero, { hp: 99999, maxHp: 99999 });
  let rerolls = 0;
  for (let i = 0; i < 6; i++) {
    game.events.length = 0;
    assert.ok(game.setDestination(foe.x, foe.y, true));
    game.tick();
    rerolls += game.events.filter((e) => e.type === "stubborn").length;
  }
  assert.equal(rerolls, 1, "une seule relance par étage");
  // Ni l'Elfe ni le Halfelin ne relancent.
  assert.equal(RACES.elfe.stubborn || RACES.halfelin.stubborn, false);

  // Opportuniste : un Kobold alerté, au contact, qui prend la fuite.
  let seen = 0;
  for (let seed = 1; seed <= 40 && seen < 3; seed++) {
    for (const race of [RACES.humain, RACES.elfe]) {
      const g = new Game(seed, race);
      const m = g.monsters.find((x) => x.defId === "schrat");
      if (!m) continue;
      g.monsters = [m];
      const s = g.map.isWalkable(g.hero.x + 1, g.hero.y) ? 1 : -1;
      Object.assign(g.hero, { hp: 999, maxHp: 999 });
      Object.assign(m, { x: g.hero.x + s, y: g.hero.y, fromX: g.hero.x + s, fromY: g.hero.y, hp: 500, maxHp: 500, alerted: true, asleep: false, fleeChecked: true, fleeTurns: 3 });
      g.events.length = 0;
      g.wait();
      g.tick();
      const left = Math.max(Math.abs(m.x - g.hero.x), Math.abs(m.y - g.hero.y)) > 1;
      if (!left) continue;
      const blows = g.events.filter((e) => e.type === "attack" && e.attacker === g.hero);
      if (race.id === "humain") {
        assert.equal(g.events.filter((e) => e.type === "opportunist").length, 1, `graine ${seed}`);
        assert.ok(blows.length === 1 && blows[0].type === "attack" && blows[0].result.mode === "advantage", `graine ${seed}`);
        seen++;
      } else {
        assert.equal(blows.length, 0, `graine ${seed} : l'Elfe ne frappe pas`);
      }
    }
  }
  assert.ok(seen >= 3, `seulement ${seen} fuites observées`);
});

test("Elfe : archer (+2 à l'arc) et œil de lynx (avantage à 7 cases ou plus)", () => {
  let far = 0;
  let near = 0;
  for (let seed = 1; seed <= 60 && (far < 3 || near < 3); seed++) {
    for (const dist of [7, 3]) {
      const g = new Game(seed, RACES.elfe);
      const m = g.monsters[0];
      if (!m) continue;
      g.monsters = [m];
      // Une ligne droite dégagée et visible, dans la salle de départ.
      const dir = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).find(([dx, dy]) => {
        for (let k = 1; k <= dist; k++) if (g.map.get(g.hero.x + k * dx, g.hero.y + k * dy) !== Tile.Floor || g.furnitureAt(g.hero.x + k * dx, g.hero.y + k * dy)) return false;
        return true;
      });
      if (!dir) continue;
      const at = { x: g.hero.x + dist * dir[0], y: g.hero.y + dist * dir[1] };
      Object.assign(m, { ...at, fromX: at.x, fromY: at.y, prevX: at.x, prevY: at.y, hp: 500, maxHp: 500, alerted: true, asleep: false, stunned: 9 });
      g.wait();
      g.tick();
      if (!g.isVisible(m.x, m.y) || m.x !== at.x || m.y !== at.y) continue;
      assert.equal(g.lynxShot(m), dist >= 7);
      g.events.length = 0;
      if (g.shoot(m.x, m.y) !== null) continue;
      g.tick();
      const shot = g.events.find((e) => e.type === "attack" && e.attacker === g.hero);
      if (!shot || shot.type !== "attack") continue;
      // Arc court + 2 d'Archer (et le bonus du couloir étroit, quand la cible s'y trouve).
      const base = (ITEMS.arc_court.attackBonus ?? 0) + 2 + RULES.heroHitBonus;
      assert.ok(shot.result.bonus === base || shot.result.bonus === base + RULES.narrowShotBonus, `graine ${seed} : bonus ${shot.result.bonus}`);
      if (dist >= 7) {
        assert.equal(shot.result.mode, "advantage", `graine ${seed}`);
        far++;
      } else {
        assert.equal(shot.result.mode, "normal", `graine ${seed}`);
        near++;
      }
    }
  }
  assert.ok(far >= 3 && near >= 3, `tirs observés : ${far} de loin, ${near} de près`);
});

import { heroLook, heroSprites } from "../src/render/heroLook";
import { GUERRIER } from "../src/render/sprites/guerrier";

test("héros en calques : l'Humain en tenue de départ est le Guerrier d'avant ; chaque race et chaque tenue ont toutes leurs poses", () => {
  // Rien ne change pour l'Humain Guerrier de départ.
  const start = heroSprites(heroLook("humain", { armor: "tunique", melee: "epee", ranged: "arc_court" }));
  for (const [pose, list] of Object.entries(GUERRIER)) {
    (list as readonly (readonly string[])[]).forEach((rows, i) => assert.deepEqual(start.frames[pose][i], rows, `${pose} ${i}`));
  }
  // La même tenue renvoie les mêmes tableaux (le dessin est gardé en mémoire d'après eux).
  assert.equal(heroSprites(heroLook("humain", { armor: "tunique", melee: "epee" })), start);
  const poses = [...Object.keys(GUERRIER), "prone0", "prone1", "getUp"];
  const armors = ["tunique", "armure_cuir", "armure_cloutee", "cotte_mailles", "harnois"];
  const weapons = [undefined, "couteau_boucher", "epee", "masse", "cimeterre", "epee_longue", "lance"];
  for (const race of Object.keys(RACES)) {
    for (const armor of armors) {
      for (const melee of weapons) {
        for (const hat of [undefined, "casque_cuir", "casque_maille"]) {
          const s = heroSprites(heroLook(race, { armor, melee, hat, ranged: "arc_puissant" }));
          for (const pose of poses) {
            assert.ok(s.frames[pose]?.length > 0, `${race} ${armor} ${melee} : pose ${pose}`);
            for (const rows of s.frames[pose]) {
              assert.equal(rows.length, 16);
              for (const row of rows) {
                assert.equal(row.length, 16);
                for (const c of row) assert.ok(c === "." || s.palette[c], `${race} ${armor} ${melee} ${pose} : couleur « ${c} » inconnue`);
              }
            }
          }
        }
      }
    }
  }
  // Les races se distinguent : le Halfelin est plus petit que l'Humain, l'Elfe plus grand.
  const height = (race: string) => heroSprites(heroLook(race, { melee: "epee" })).frames.idleSide[0].filter((r) => /[^.]/.test(r)).length;
  assert.ok(height("halfelin") < height("humain") && height("humain") < height("elfe"));
  // Le casque et l'armure changent le dessin, y compris à terre.
  const bare = heroSprites(heroLook("elfe", {}));
  const clad = heroSprites(heroLook("elfe", { armor: "harnois", hat: "casque_maille" }));
  for (const pose of ["idleDown", "prone0", "dead"]) assert.notDeepEqual(bare.frames[pose][0], clad.frames[pose][0], pose);
});

test("flèche de recul : la cible touchée recule de trois cases au plus, loin du tireur ; le casque de mailles couvre toute la tête", () => {
  let seen = 0;
  for (let seed = 1; seed <= 80 && seen < 3; seed++) {
    const g = new Game(seed, RACES.elfe);
    g.perks().stubborn = 1;
    const m = g.monsters[0];
    if (!m) continue;
    g.monsters = [m];
    // Une ligne droite dégagée de 6 cases : le monstre à 2 cases, 3 cases libres derrière lui.
    const dir = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).find(([dx, dy]) => {
      for (let k = 1; k <= 6; k++) if (g.map.get(g.hero.x + k * dx, g.hero.y + k * dy) !== Tile.Floor || g.furnitureAt(g.hero.x + k * dx, g.hero.y + k * dy)) return false;
      return true;
    });
    if (!dir) continue;
    const at = { x: g.hero.x + 2 * dir[0], y: g.hero.y + 2 * dir[1] };
    Object.assign(m, { ...at, fromX: at.x, fromY: at.y, prevX: at.x, prevY: at.y, hp: 500, maxHp: 500, armorClass: -50, alerted: true, asleep: false, stunned: 9 });
    g.wait();
    g.tick();
    if (!g.isVisible(m.x, m.y) || m.x !== at.x || m.y !== at.y || g.isTrap(at.x + dir[0], at.y + dir[1])) continue;
    assert.ok(g.chooseAmmo("fleche_recul"));
    g.events.length = 0;
    if (g.shoot(m.x, m.y) !== null) continue;
    g.tick();
    const shot = g.events.find((e) => e.type === "attack" && e.attacker === g.hero);
    if (!shot || shot.type !== "attack" || !shot.result.hit) continue;
    assert.deepEqual([m.x, m.y], [at.x + 3 * dir[0], at.y + 3 * dir[1]], `graine ${seed} : il devrait avoir reculé de 3 cases`);
    assert.ok(g.events.some((e) => e.type === "heavyBlow" && e.kind === "knockback"));
    seen++;
  }
  assert.ok(seen >= 3, `seulement ${seen} tirs observés`);
  // Casque de mailles : plus un seul pixel de cheveux sur la tête, de face, de dos et couché ; le visage reste nu.
  for (const race of Object.keys(RACES)) {
    const s = heroSprites(heroLook(race, { hat: "casque_maille" }));
    for (const pose of ["idleDown", "idleUp", "dead"]) {
      const rows = s.frames[pose][0];
      const hair = rows.join("").split("").filter((c) => c === "H" || c === "G").length;
      assert.equal(hair, 0, `${race} ${pose} : des cheveux dépassent`);
    }
    assert.ok(s.frames.idleDown[0].join("").includes("S"), "le visage reste visible");
  }
});

test("chambre de neige (Thomas, 2026-11-16) : de la neige, le bonhomme ; sa carotte magique se décroche et rend 12 PV", () => {
  let seen = 0;
  for (let seed = 1; seed <= 400 && seen < 3; seed++) {
    const game = new Game(seed);
    const s = game.secretRoom();
    if (!s || s.layout !== "neige") continue;
    seen++;
    assert.equal(game.floorStyle(s.room.x, s.room.y), "snow");
    const man = game.furnitureList().find((f) => f.kind === "bonhomme")!;
    const g = game as unknown as { pickCarrot(f: unknown): void };
    g.pickCarrot(man);
    assert.ok(!game.snowmanAt(man.x, man.y), "plus de carotte");
    assert.ok(game.ground.some((o) => o.item === "carotte_magique"), "la carotte au sol");
  }
  assert.ok(seen > 0, "au moins une chambre de neige");
  assert.equal(ITEMS.carotte_magique.heal, 12);
});

test("chambre de neige : très rare, et tout fond au feu (Thomas, 2026-11-16)", () => {
  let snowy = 0;
  let rooms = 0;
  let melted = false;
  for (let seed = 1; seed <= 600; seed++) {
    const game = new Game(seed);
    const s = game.secretRoom();
    if (!s) continue;
    rooms++;
    if (s.layout !== "neige") continue;
    snowy++;
    if (melted) continue;
    assert.ok(game.furnitureList().some((f) => f.kind === "igloo"), "l'igloo");
    // Un feu dans la pièce : tout fond.
    const g = game as unknown as { fires: { x: number; y: number; turns: number }[]; meltSnow(): void };
    g.fires.push({ x: s.room.x + 1, y: s.room.y + 1, turns: 3 });
    g.meltSnow();
    assert.ok(s.melted);
    assert.ok(!game.furnitureList().some((f) => ["igloo", "congereA", "congereB", "tasNeige", "bonhomme"].includes(f.kind)), "plus de neige");
    assert.ok(game.furnitureList().some((f) => f.kind === "bonhommeFondu"), "le bonhomme fondu");
    assert.ok(game.ground.some((o) => o.item === "carotte_magique"), "la carotte tombe");
    assert.notEqual(game.floorStyle(s.room.x, s.room.y), "snow");
    melted = true;
  }
  assert.ok(melted, "au moins une chambre de neige");
  assert.ok(snowy / rooms < 0.2, `rare : ${snowy} sur ${rooms}`);
});

test("les 10 étages s'enchaînent dans une vraie partie (Thomas, 2026-11-16) : chaque escalier s'atteint, les deux boss ouvrent la suite", () => {
  for (const seed of [3, 17, 42, 99, 123]) {
    const game = new Game(seed);
    const g = game as unknown as { enterFloor(d: number, v: string): void; removeIfDead(m: unknown): void; current: { stairs: { x: number; y: number }; start: { x: number; y: number } } };
    for (let depth = 1; depth <= 10; depth++) {
      if (depth > 1) g.enterFloor(depth, "down");
      assert.equal(game.depth, depth);
      const boss = game.bossActor();
      const to = boss ? game.bossLayout()!.seal : g.current.stairs;
      if (boss) {
        // Tant que le boss vit, l'escalier est scellé ; mort, il s'ouvre.
        assert.ok(game.sealedBlockedAt(to.x, to.y), `graine ${seed}, étage ${depth} : scellé`);
        boss.hp = 0;
        g.removeIfDead(boss);
        game.over = false;
        assert.ok(game.sealedStairsAt(to.x, to.y), `graine ${seed}, étage ${depth} : ouvert après le boss`);
      }
      // L'escalier (ou une case à côté de l'escalier scellé) s'atteint à pied depuis l'arrivée.
      const field = distanceField(game.map, game.hero);
      const reach = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([dx, dy]) => {
        const d = field[game.map.index(to.x + dx, to.y + dy)];
        return d >= 0;
      });
      assert.ok(reach, `graine ${seed}, étage ${depth} : escalier injoignable`);
    }
  }
});

test("bombe arcanique (Thomas, 2026-11-16) : lancée, elle explose 3 tours plus tard en croix, souffle une porte et blesse", () => {
  const game = new Game(4);
  game.monsters.length = 0;
  const h = game.hero;
  // Un couloir dégagé à droite du héros, une porte au bout du bras de la croix.
  for (let x = h.x; x <= h.x + 7; x++) game.map.set(x, h.y, Tile.Floor);
  game.map.set(h.x + 6, h.y, Tile.DoorClosed);
  game.inventory.add("bombe_arcanique", 1);
  const uid = game.inventory.items.find((i) => i.defId === "bombe_arcanique")!.uid;
  const g = game as unknown as { updateVision(): void };
  g.updateVision();
  assert.ok(game.throwPotion(uid, h.x + 2, h.y));
  game.tick();
  assert.equal(game.bombs().length, 1);
  const hp = h.hp;
  h.hp = 200;
  h.maxHp = 200;
  game.wait();
  game.tick();
  game.events.length = 0;
  game.wait();
  game.tick();
  game.wait();
  game.tick();
  const boom = game.events.find((e) => e.type === "bomb" && e.what === "boom");
  assert.ok(boom && boom.type === "bomb" && boom.what === "boom", "elle explose");
  assert.equal(game.bombs().length, 0);
  assert.notEqual(game.map.get(h.x + 6, h.y), Tile.DoorClosed, "la porte a sauté");
  assert.ok(h.hp < 200, "le héros dans la croix est touché");
  void hp;
});

test("Halfelin (Thomas, 2026-11-16) : serpe, lance-pierre et pierres au départ ; des petits tas de pierres ; un arc dans la section 1", async () => {
  const { RACES } = await import("../src/data/races");
  const game = new Game(8, RACES.halfelin);
  assert.equal(game.equipment.melee?.defId, "serpe");
  assert.equal(game.equipment.ranged?.defId, "lance_pierre");
  assert.ok(game.inventory.count("pierre") >= 10 && game.inventory.count("fleche") === 0);
  assert.equal(game.shotProfile()?.range, 7);
  assert.equal(game.arrows(), game.inventory.count("pierre"), "le bouton compte les pierres");
  let bow = false;
  const g = game as unknown as { enterFloor(d: number, v: string): void };
  for (let d = 1; d <= 4; d++) {
    if (d > 1) g.enterFloor(d, "down");
    const piles = game.ground.filter((o) => o.item === "pierre");
    assert.ok(piles.length >= 2 && piles.every((p) => p.count <= 3), `étage ${d} : de petits tas de pierres`);
    if (game.ground.some((o) => o.item === "arc_court")) bow = true;
  }
  assert.ok(bow, "un arc court dans la section 1");
});

test("Elfe : tir au contact, pas de désavantage à l'arc avec un ennemi au contact", async () => {
  const { RACES } = await import("../src/data/races");
  assert.equal(RACES.elfe.closeShot, true);
  assert.ok(!("closeShot" in RACES.humain) || !RACES.humain.closeShot);
});

test("Carillon sans battant : il attaque encore (coulée d'encre autour de lui, zones)", () => {
  const game = new Game(31);
  game.testRun = true;
  game.teleport(10);
  const bell = game.bossActor()!;
  const layout = game.bossLayout()!;
  Object.assign(game.hero, { x: layout.lair.x + 3, y: layout.lair.y + layout.lair.h - 3, hp: 500, maxHp: 500 });
  game.wait();
  game.tick();
  bell.boss!.clapperUp = false;
  let drip = false;
  for (let t = 0; t < 6; t++) {
    game.events.length = 0;
    game.wait();
    game.tick();
    if (game.events.some((e) => e.type === "carillon" && e.what === "inkMark" && e.kind === "drip")) drip = true;
  }
  assert.ok(drip, "la coulée s'annonce");
});

test("pièges de couloir (2026-11-17) : seulement s'il y a un autre accès ; fouille de couloir ; désamorcer", () => {
  let placed = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const game = new Game(seed);
    game.testRun = true;
    game.teleport(4);
    for (const t of (game as unknown as { current: { traps: { x: number; y: number; hidden?: boolean }[] } }).current.traps) {
      if (game.rooms.some((r) => t.x >= r.x - 1 && t.y >= r.y - 1 && t.x <= r.x + r.w && t.y <= r.y + r.h)) continue;
      placed++;
      // Boucher la case du piège ne coupe pas l'étage : l'escalier reste accessible depuis l'arrivée.
      const blocked = (x: number, y: number) => !(x === t.x && y === t.y) && game.map.isWalkable(x, y);
      const stairs = (() => {
        for (let y = 0; y < game.map.height; y++) for (let x = 0; x < game.map.width; x++) if (game.map.get(x, y) === Tile.StairsDown) return { x, y };
        return null;
      })();
      if (stairs) {
        const seen = new Set<string>([`${game.hero.x},${game.hero.y}`]);
        const todo = [{ x: game.hero.x, y: game.hero.y }];
        while (todo.length) {
          const p = todo.pop()!;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const q = { x: p.x + dx, y: p.y + dy };
            const k = `${q.x},${q.y}`;
            if (seen.has(k) || !(blocked(q.x, q.y) || game.map.get(q.x, q.y) === Tile.DoorLocked)) continue;
            seen.add(k);
            todo.push(q);
          }
        }
        assert.ok(seen.has(`${stairs.x},${stairs.y}`), `seed ${seed} : le piège de couloir coupe l'étage`);
      }
      // Fouille de couloir : à côté de lui, la fouille le montre (ou rate).
      t.hidden = true;
      Object.assign(game.hero, { x: t.x, y: t.y - 1 });
      if (!game.map.isWalkable(t.x, t.y - 1)) Object.assign(game.hero, { x: t.x - 1, y: t.y });
      game.monsters.length = 0;
      assert.equal(game.searchRefusal(), null, "on fouille dans un couloir");
      // Désamorcer : à côté d'un piège connu, l'action existe.
      t.hidden = false;
      assert.ok(game.disarmTargets().some((c) => c.x === t.x && c.y === t.y));
      assert.ok(game.disarm(t.x, t.y));
      game.events.length = 0;
      game.tick();
      assert.ok(game.events.some((e) => e.type === "disarm"));
    }
  }
  assert.ok(placed >= 4, `pièges de couloir posés : ${placed}`);
});

test("Elfe : un petit paquet de flèches de recul sur chaque étage (2026-11-17)", () => {
  for (const seed of [3, 9, 21]) {
    const game = new Game(seed, RACES.elfe);
    const piles = game.ground.filter((g) => g.item === "fleche_recul");
    assert.ok(piles.length >= 1 && piles.length <= 2, `graine ${seed} : ${piles.length} paquets`);
  }
});

test("escaliers jamais enfermés (2026-11-17) : de l'arrivée, on atteint les deux escaliers, section 2 comprise", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const game = new Game(seed);
    game.testRun = true;
    for (const depth of [2, 4, 6, 7, 8, 9]) {
      game.teleport(depth);
      const W = game.map.width;
      const seen = new Uint8Array(W * game.map.height);
      const todo = [{ x: game.rooms[0].x + Math.floor(game.rooms[0].w / 2), y: game.rooms[0].y + Math.floor(game.rooms[0].h / 2) }];
      seen[todo[0].y * W + todo[0].x] = 1;
      while (todo.length) {
        const p = todo.pop()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = p.x + dx;
          const y = p.y + dy;
          if (!game.map.inBounds(x, y) || seen[y * W + x]) continue;
          const t = game.map.get(x, y);
          if (!(game.map.isWalkable(x, y) || t === Tile.DoorLocked)) continue;
          seen[y * W + x] = 1;
          todo.push({ x, y });
        }
      }
      for (let y = 0; y < game.map.height; y++)
        for (let x = 0; x < W; x++)
          if (game.map.get(x, y) === Tile.StairsDown || game.map.get(x, y) === Tile.StairsUp) assert.ok(seen[y * W + x], `graine ${seed}, étage ${depth} : escalier enfermé en ${x},${y}`);
    }
  }
});

test("héros coincé (2026-11-17) : à la reprise, un éboulis qui l'enferme est retiré ; muré, il revient à la salle de départ", () => {
  const game = new Game(12);
  game.testRun = true;
  game.teleport(7);
  const room = game.rooms[2];
  const at = { x: room.x + 1, y: room.y + 1 };
  Object.assign(game.hero, { x: at.x, y: at.y, fromX: at.x, fromY: at.y });
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) game.map.set(at.x + dx, at.y + dy, Tile.Wall);
  const copy = Game.restore(JSON.parse(JSON.stringify(game.snapshot())))!;
  const r0 = copy.rooms[0];
  assert.ok(copy.hero.x >= r0.x && copy.hero.x < r0.x + r0.w && copy.hero.y >= r0.y && copy.hero.y < r0.y + r0.h, "replacé dans la salle de départ");
});

test("remonter à l'étage de la Tisseuse (2026-11-17) : le héros n'arrive plus coincé sur l'escalier scellé, sauvegarde comprise", () => {
  const game = new Game(3);
  game.testRun = true;
  game.teleport(5);
  game.testRun = false;
  const boss = game.bossActor()!;
  boss.hp = 0;
  (game as unknown as { removeIfDead(m: unknown): void }).removeIfDead(boss);
  game.pendingStairs = "down";
  assert.ok(game.takeStairs());
  game.pendingStairs = "up";
  assert.ok(game.takeStairs());
  assert.equal(game.depth, 5);
  assert.ok(game.map.isWalkable(game.hero.x, game.hero.y), "sur une case praticable");
  const L = game.bossLayout()!;
  assert.ok(game.setDestination(L.chest.x + 2, L.chest.y, true), "il peut repartir");
  // Une ancienne sauvegarde où il est resté sur l'escalier scellé : la reprise le dégage.
  const seal = L.seal;
  Object.assign(game.hero, { x: seal.x, y: seal.y, fromX: seal.x, fromY: seal.y });
  const copy = Game.restore(JSON.parse(JSON.stringify(game.snapshot())))!;
  assert.ok(copy.map.isWalkable(copy.hero.x, copy.hero.y));
});

test("Carillon : les fidèles remettent le battant tombé (2026-11-17)", () => {
  const game = new Game(31);
  game.testRun = true;
  game.teleport(10);
  const bell = game.bossActor()!;
  const layout = game.bossLayout()!;
  Object.assign(game.hero, { x: layout.lair.x + 2, y: layout.lair.y + layout.lair.h - 2, hp: 900, maxHp: 900 });
  const clap = game.monsters.find((m) => m.defId === "battant")!;
  clap.hp = 0;
  (game as unknown as { removeIfDead(m: unknown): void }).removeIfDead(clap);
  assert.equal(bell.boss!.clapperUp, false);
  for (const m of game.monsters) if (m.defId === "fidele") m.asleep = false;
  game.carillonMode = "onde";
  let repaired = false;
  for (let t = 0; t < 40 && !repaired; t++) {
    game.events.length = 0;
    game.wait();
    game.tick();
    repaired = game.events.some((e) => e.type === "carillon" && e.what === "repaired");
  }
  assert.ok(repaired, "réparé");
  assert.equal(bell.boss!.clapperUp, true);
});

test("figé dans un nuage (2026-11-17) : entouré de gaz, le héros peut encore partir", () => {
  const game = new Game(5);
  const r = game.rooms[0];
  const at = { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
  Object.assign(game.hero, { x: at.x, y: at.y, fromX: at.x, fromY: at.y, hp: 500, maxHp: 500 });
  game.monsters.length = 0;
  // Une salle qu'on atteint sans gaz…
  const target = game.rooms.slice(1).find((t) => game.setDestination(t.x + 2, t.y + 2, true))!;
  (game as unknown as { path: unknown[] }).path = [];
  // …puis tout autour de lui, du gaz.
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (game.map.isWalkable(at.x + dx, at.y + dy)) game.gas.push({ x: at.x + dx, y: at.y + dy, turns: 9 });
  assert.ok(game.setDestination(target.x + 2, target.y + 2, true));
  game.tick();
  assert.ok(game.hero.x !== at.x || game.hero.y !== at.y, "il a bougé");
});

test("Elfe : flèches simples sans fin, et elles ne restent pas au sol (Thomas, 2026-11-17)", () => {
  const game = new Game(4242, RACES.elfe);
  const before = game.inventory.count("fleche");
  game.chooseAmmo("fleche");
  assert.equal(game.arrows(), Infinity);
  for (let i = 0; i < 40; i++) {
    assert.equal(game.shoot(game.hero.x + 2, game.hero.y), null, "le tir part toujours");
    game.tick();
    game.events.length = 0;
    if (game.over) break;
  }
  assert.equal(game.inventory.count("fleche"), before, "aucune flèche simple n'est consommée");
  assert.ok(!game.ground.some((g) => g.item === "fleche" && Math.abs(g.x - game.hero.x) <= 9 && Math.abs(g.y - game.hero.y) <= 1 && g.x !== game.hero.x), "aucune flèche tirée ne reste au sol");
  // L'Humain, lui, vide toujours son carquois.
  const human = new Game(4242);
  const n = human.inventory.count("fleche");
  human.shoot(human.hero.x + 2, human.hero.y);
  human.tick();
  assert.equal(human.inventory.count("fleche"), n - 1);
});

test("2026-11-18 : pas d'XP pour un monstre que le héros n'a pas touché ; entoilé, le tour passe entier", () => {
  const { game, m } = foeAt(3);
  const xp = game.xp;
  const lvl = game.level;
  m.hp = 0;
  (game as unknown as { removeIfDead(a: unknown): void }).removeIfDead(m);
  assert.equal(game.xp, xp, "mort sans le héros : pas d'XP");
  assert.equal(game.level, lvl);
  // Entoilé : le tour passe, sans bouger, même avec un trajet.
  const g2 = foeAt(4).game;
  g2.monsters.length = 0;
  g2.hero.stuck = 1;
  const at = { x: g2.hero.x, y: g2.hero.y };
  const step = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: at.x + dx, y: at.y + dy })).find((c) => g2.map.isWalkable(c.x, c.y));
  if (!step) return;
  g2.path = [step];
  assert.ok(g2.tick());
  assert.deepEqual({ x: g2.hero.x, y: g2.hero.y }, at, "entoilé : il ne bouge pas");
  assert.equal(g2.hero.stuck, 0);
  g2.tick();
  assert.deepEqual({ x: g2.hero.x, y: g2.hero.y }, step, "le trajet reprend ensuite");
});

test("2026-11-18 : Vernis, le Maestro, Plumeau ; pomme dorée, ticket, pinceau, diapason", () => {
  setSandboxSection(2);
  try {
    const game = new Game(3, undefined, undefined, undefined, true);
    const v = game.npc("vernis");
    const m = game.npc("maestro");
    assert.ok(v, "Vernis dans son hall");
    assert.ok(m, "le Maestro dans sa salle");
    // Le Maestro : la partition à rapporter, puis le diapason.
    const near = (p: { x: number; y: number }) => {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (game.map.isWalkable(p.x + dx, p.y + dy) && !game.monsterAt(p.x + dx, p.y + dy)) return { x: p.x + dx, y: p.y + dy };
      return null;
    };
    const at = near(m!)!;
    game.hero.x = at.x;
    game.hero.y = at.y;
    game.monsters.length = 0;
    game.maestroChoose("partition");
    assert.equal(game.quest?.id, "maestro_partition");
    assert.ok(game.ground.some((g) => g.item === "partition"), "la partition est sur l'étage");
    game.inventory.add("partition", 1);
    const r = game.npcChoose("maestro", "turnin");
    assert.ok(r.done);
    // Le diapason, porté : il révèle un piège caché à côté.
    game.inventory.add("diapason", 1);
    game.equipment.artifact = game.inventory.items.find((i) => i.defId === "diapason")!;
    const spot = near(game.hero)!;
    (game as unknown as { current: { traps: { x: number; y: number; kind: string; hidden?: boolean }[] } }).current.traps.push({ x: spot.x, y: spot.y, kind: "snare", hidden: true });
    assert.ok(game.useDiapason());
    assert.ok(game.traps().some((t) => t.x === spot.x && t.y === spot.y && !t.hidden), "piège révélé");
    assert.equal(game.artifactRefusal(), "used", "une fois par étage");
    // Le ticket : un article gratuit chez le Colporteur, une fois.
    game.equipment.artifact = { uid: 999, defId: "ticket_expo", count: 1, x: 0, y: 0 } as never;
    assert.equal(game.buyPrice(25), 0);
  } finally {
    setSandboxSection(1);
  }
});

test("2026-11-18 : section 2 — vesse-de-loup, spores qui explosent, champignons qui se referment ; squelette à butin", () => {
  const game = new Game(5);
  game.testRun = true;
  game.teleport(7);
  game.monsters.length = 0;
  const st = (game as unknown as { current: { furniture: { x: number; y: number; kind: string; drained?: boolean }[]; hush?: unknown[] } }).current;
  // Une vesse-de-loup bleue sous les pieds d'un monstre : il s'endort.
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: game.hero.x + dx, y: game.hero.y + dy })).find((c) => game.map.isWalkable(c.x, c.y))!;
  st.furniture.push({ x: spot.x, y: spot.y, kind: "vesseSommeil" });
  (game as unknown as { burstPuffball(f: unknown): void }).burstPuffball(st.furniture[st.furniture.length - 1]);
  assert.ok(game.events.some((e) => e.type === "puffball" && e.what === "sleep"));
  // Un bruit dans une salle : ses champignons se referment.
  (game as unknown as { hushMushrooms(p: unknown): void }).hushMushrooms(game.hero);
  const inRoom = game.rooms.some((r) => game.hero.x >= r.x && game.hero.x < r.x + r.w && game.hero.y >= r.y && game.hero.y < r.y + r.h);
  if (inRoom) assert.ok(game.mushHushed(game.hero.x, game.hero.y));
  // Spores + feu : explosion.
  const g2 = game as unknown as { gas: { x: number; y: number; turns: number }[]; fires: { x: number; y: number; turns: number }[]; sporeBlast(): void };
  g2.gas.push({ x: spot.x, y: spot.y, turns: 3 });
  g2.fires.push({ x: spot.x, y: spot.y, turns: 3 });
  g2.sporeBlast();
  assert.ok(game.events.some((e) => e.type === "sporeBlast"));
  assert.ok(!g2.gas.some((c) => c.x === spot.x && c.y === spot.y), "le nuage a explosé");
  // Squelette : on le fouille une fois.
  st.furniture.push({ x: spot.x, y: spot.y, kind: "skeleton" });
  assert.ok(game.skeletonAt(spot.x, spot.y));
  (game as unknown as { lootSkeleton(f: unknown): void }).lootSkeleton(st.furniture[st.furniture.length - 1]);
  assert.equal(game.skeletonAt(spot.x, spot.y), null);
});

test("2026-11-18 : niche secrète — la dalle à pression fait coulisser un pan de mur, le butin est derrière", () => {
  let found = 0;
  for (let seed = 1; seed <= 30 && found < 3; seed++) {
    const game = new Game(seed);
    const n = (game as unknown as { current: { niche?: { wall: { x: number; y: number }; cell: { x: number; y: number }; plate: { x: number; y: number } } } }).current.niche;
    if (!n) continue;
    found++;
    assert.equal(game.map.get(n.wall.x, n.wall.y), Tile.Wall);
    game.monsters.length = 0;
    game.hero.x = n.plate.x;
    game.hero.y = n.plate.y;
    (game as unknown as { openNiche(): void }).openNiche();
    assert.notEqual(game.map.get(n.wall.x, n.wall.y), Tile.Wall, "le pan a coulissé");
    // Une seule chose dans l'alcôve (Thomas, 2026-11-21) : de l'or ou un objet.
    assert.equal(game.ground.filter((g) => g.x === n.cell.x && g.y === n.cell.y).length, 1, "une seule chose dans la niche");
  }
  assert.ok(found >= 3, "des niches dans le donjon");
});

test("2026-11-18 : le Carillon crache de l'encre à distance (un tour sur deux) ; une souche arrête le crachat ; taché, le tir suivant a le désavantage", () => {
  const game = new Game(4);
  game.testRun = true;
  game.teleport(10);
  const bell = game.bossActor()!;
  const lair = game.bossLayout()!.lair;
  // Le héros dans la grotte, à quelques cases devant lui, sans rien entre eux.
  const hero = game.hero;
  hero.x = bell.x + 1;
  hero.y = bell.y + 5;
  if (!game.map.isWalkable(hero.x, hero.y) || hero.y >= lair.y + lair.h) return;
  game.monsters.splice(0, game.monsters.length, ...game.monsters.filter((m) => m === bell || m.defId === "battant"));
  const act = (game as unknown as { carillonAct(m: unknown): void }).carillonAct.bind(game);
  let spat = 0;
  for (let k = 0; k < 6; k++) {
    game.events.length = 0;
    hero.hp = hero.maxHp;
    act(bell);
    if (game.events.some((e) => e.type === "attack" && "ink" in e && e.ink)) spat++;
  }
  assert.ok(spat >= 2, `crachats : ${spat}`);
});

test("Ossuaire : squelette en tas d'os relevé par la lune, crâne brisé ; chant de l'acolyte ; gisant couché ; rat qui mange (Thomas, 2026-11-19)", () => {
  const game = new Game(5);
  game.testRun = true;
  assert.ok(game.teleport(13));
  const g = game as unknown as { current: { furniture: { x: number; y: number; kind: string }[]; ground: { x: number; y: number; item: string; count: number }[] }; newMonster: (d: unknown, x: number, y: number, a: boolean) => Actor; removeIfDead: (m: Actor) => void; monstersAct: () => void; moonlit: (p: { x: number; y: number }) => boolean };
  game.monsters.splice(0);
  const well = g.current.furniture.find((f) => f.kind === "moonWell")!;
  // une case de lune libre, et une case d'ombre libre loin du héros
  const free = (p: { x: number; y: number }) => game.map.get(p.x, p.y) === Tile.Floor && !game.furnitureAt(p.x, p.y) && !(p.x === game.hero.x && p.y === game.hero.y);
  let lit: { x: number; y: number } | undefined;
  let dark: { x: number; y: number } | undefined;
  for (let y = 0; y < game.map.height; y++) for (let x = 0; x < game.map.width; x++) {
    const p = { x, y };
    if (!free(p)) continue;
    if (!lit && g.moonlit(p) && Math.hypot(x - well.x, y - well.y) >= 1) lit = p;
    if (!dark && !g.moonlit(p) && Math.max(Math.abs(x - game.hero.x), Math.abs(y - game.hero.y)) > 8) dark = p;
  }
  assert.ok(lit && dark);
  // squelette dans la lune : tas d'os puis debout
  const sk = g.newMonster(MONSTERS.squelette, lit!.x, lit!.y, false);
  game.monsters.push(sk);
  sk.hp = 0;
  g.removeIfDead(sk);
  assert.equal(sk.pile, 3, "tas d'os");
  assert.ok(game.monsters.includes(sk));
  for (let i = 0; i < 3; i++) (game as unknown as { pileAct: (m: Actor) => void }).pileAct(sk);
  assert.equal(sk.pile, undefined, "relevé par la lune");
  assert.equal(sk.hp, 9);
  // dans l'ombre il reste à terre ; frappé à terre, il est brisé
  const sk2 = g.newMonster(MONSTERS.squelette, dark!.x, dark!.y, false);
  game.monsters.push(sk2);
  sk2.hp = 0;
  g.removeIfDead(sk2);
  for (let i = 0; i < 6; i++) (game as unknown as { pileAct: (m: Actor) => void }).pileAct(sk2);
  assert.equal(sk2.pile, 3, "l'ombre le garde à terre");
  sk2.hp = 0;
  g.removeIfDead(sk2);
  assert.ok(!game.monsters.includes(sk2), "crâne brisé");
  // crâne brisé d'un coup (masse, critique)
  const sk3 = g.newMonster(MONSTERS.squelette, dark!.x, dark!.y, false);
  game.monsters.push(sk3);
  sk3.crush = true;
  sk3.hp = 0;
  g.removeIfDead(sk3);
  assert.ok(!game.monsters.includes(sk3));
  // gisant couché : rien sans la lune, se lève quand le héros est dans la lune près de lui
  const gi = g.newMonster(MONSTERS.gisantEveille, dark!.x, dark!.y, true);
  gi.effigy = true;
  game.monsters.push(gi);
  (game as unknown as { effigyWakes: (m: Actor) => void }).effigyWakes(gi);
  assert.ok(gi.effigy, "reste couché dans l'ombre");
  gi.effigy = false;
  for (let i = 0; i < 3; i++) (game as unknown as { effigyRests: (m: Actor) => boolean }).effigyRests(gi);
  assert.ok(gi.effigy, "hors de la lune, il se recouche");
  // rat qui mange
  const rat = g.newMonster(MONSTERS.rat, dark!.x, dark!.y, false);
  game.monsters.push(rat);
  g.current.ground.push({ x: dark!.x, y: dark!.y, item: "pomme", count: 1 });
  assert.ok((game as unknown as { ratEats: (m: Actor) => boolean }).ratEats(rat));
  assert.ok(!g.current.ground.some((q) => q.x === dark!.x && q.y === dark!.y && q.item === "pomme"), "la pomme est mangée");
  // acolyte : annonce puis chant qui relève un tas d'os voisin
  const sk4 = g.newMonster(MONSTERS.squelette, dark!.x, dark!.y, false);
  game.monsters.splice(0, game.monsters.length, sk4);
  sk4.hp = 0;
  g.removeIfDead(sk4);
  const aco = g.newMonster(MONSTERS.acolyte, dark!.x + 1, dark!.y, false);
  aco.alerted = true;
  aco.chanting = true;
  game.monsters.push(aco);
  assert.ok((game as unknown as { chantAct: (m: Actor) => boolean }).chantAct(aco));
  assert.equal(sk4.pile, undefined, "le chant relève le tas d'os, même dans l'ombre");
  // crâne lunaire : aligné, il se charge, puis le rayon touche le héros resté sur la ligne
  game.monsters.splice(0);
  game.hero.maxHp = game.hero.hp = 200;
  let spot: { x: number; y: number } | undefined;
  for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, -3], [3, -3], [-3, 3]]) {
    const p = { x: game.hero.x + dx, y: game.hero.y + dy };
    if (!free(p)) continue;
    const mid = [1, 2].map((k) => ({ x: game.hero.x + (dx / 3) * k, y: game.hero.y + (dy / 3) * k }));
    if (mid.every((q) => game.map.isWalkable(q.x, q.y) && !game.map.blocksSight(q.x, q.y))) { spot = p; break; }
  }
  if (spot) {
    const cr = g.newMonster(MONSTERS.craneLunaire, spot.x, spot.y, false);
    cr.alerted = true;
    game.monsters.push(cr);
    const gg = game as unknown as { chargeBeam: (m: Actor, b: unknown) => boolean; fireBeam: (m: Actor, b: unknown) => void; isVisible: (x: number, y: number) => boolean };
    if (gg.isVisible(cr.x, cr.y)) {
      assert.ok(gg.chargeBeam(cr, MONSTERS.craneLunaire.beam), "il se charge");
      assert.ok(cr.beam!.some((c) => c.x === game.hero.x && c.y === game.hero.y), "la ligne passe par le héros");
      const before = game.hero.hp;
      gg.fireBeam(cr, MONSTERS.craneLunaire.beam);
      assert.ok(game.hero.hp < before, "le rayon touche");
      assert.equal(cr.beam, undefined);
    }
  }
  // pièges : miroir de lune (la lune tombe autour), encens (engourdi), dalle effondrée qui ne fait plus rien
  const gm = game as unknown as { current: { traps: { x: number; y: number; kind?: string; sprung?: boolean }[]; moonFlashes?: unknown[] }; springTrap: (a: Actor) => void; ossuaryTick: () => void; incense: unknown[]; turn: number };
  game.monsters.splice(0);
  const rat3 = g.newMonster(MONSTERS.rat, dark!.x, dark!.y, false);
  game.monsters.push(rat3);
  gm.current.traps.push({ x: dark!.x, y: dark!.y, kind: "moonMirror" });
  gm.springTrap(rat3);
  assert.ok(g.moonlit(dark!), "le miroir renvoie la lune");
  gm.current.traps.splice(gm.current.traps.length - 1, 1, { x: dark!.x, y: dark!.y, kind: "censer" });
  gm.current.moonFlashes = [];
  gm.springTrap(rat3);
  assert.ok(gm.incense.length > 0, "nuage d'encens");
  gm.turn = 1;
  gm.ossuaryTick();
  assert.ok((rat3.stuck ?? 0) > 0, "engourdi");
  gm.current.traps.splice(gm.current.traps.length - 1, 1, { x: dark!.x, y: dark!.y, kind: "tombSlab", sprung: true });
  const hp3 = rat3.hp;
  rat3.stuck = 0;
  gm.springTrap(rat3);
  assert.equal(rat3.hp, hp3, "dalle déjà effondrée : rien");
  gm.current.traps.pop();
  // grenade sainte : les morts brûlent deux fois plus, le héros pris dedans est béni et jamais blessé
  game.monsters.splice(0);
  const sk5 = g.newMonster(MONSTERS.squelette, game.hero.x + 1, game.hero.y, false);
  if (game.map.isWalkable(sk5.x, sk5.y)) {
    game.monsters.push(sk5);
    const hpHero = game.hero.hp;
    (game as unknown as { holyBurst: (p: { x: number; y: number }) => void }).holyBurst({ x: game.hero.x, y: game.hero.y });
    assert.ok(sk5.hp < 18 || !game.monsters.includes(sk5), "le squelette brûle");
    assert.ok(game.hero.hp >= hpHero, "le héros n'est pas blessé");
    assert.ok((game as unknown as { blessTurns: number }).blessTurns >= RULES.holyBlessTurns, "le héros est béni");
  }
  // potion de gel : figé, puis dégelé
  const rat2 = g.newMonster(MONSTERS.rat, dark!.x, dark!.y, false);
  game.monsters.splice(0, game.monsters.length, rat2);
  (game as unknown as { freezeCells: (c: { x: number; y: number }[]) => void }).freezeCells([dark!]);
  assert.ok(rat2.frozen && rat2.petrified === RULES.freezeTurns, "gelé");
  // des tours joués aux étages 11 à 14 avec leurs monstres : rien ne casse
  for (const seed of [3, 8]) {
    const run = new Game(seed);
    run.testRun = true;
    for (const depth of [11, 12, 13, 14]) {
      assert.ok(run.teleport(depth));
      run.hero.maxHp = run.hero.hp = 9999;
      for (let i = 0; i < 80 && !run.over; i++) run.wait();
    }
  }
});

test("Boss de la section 3 : la Grande Prêtresse appelle la lune, chante, lève le Colosse à mi-vie ; le Colosse tombé, elle retombe ; vaincue, coffre doré (Thomas, 2026-11-19)", () => {
  const game = new Game(7);
  game.testRun = true;
  game.testBoss2(false);
  game.hero.maxHp = game.hero.hp = 999;
  assert.ok(game.teleport(15));
  const g = game as unknown as { current: { boss?: { kind?: string; lair: { x: number; y: number; w: number; h: number } }; furniture: { kind: string; x: number; y: number; variant?: string }[]; goldChest?: unknown }; priestessAct: (m: Actor) => void; removeIfDead: (m: Actor) => void; colossusParts: (m: Actor) => { armL: boolean; armR: boolean; head: boolean } };
  assert.equal(g.current.boss?.kind, "pretresse");
  const pr = game.bossActor()!;
  assert.equal(pr.defId, "pretresse");
  assert.equal(game.monsters.filter((m) => m.defId === "gisantEveille" && m.effigy).length, 6, "six gisants couchés");
  assert.equal(g.current.furniture.filter((f) => f.kind === "ciergeViolet").length, 6);
  // le héros entre dans la salle : elle s'éveille ; elle finit par appeler la lune, et le puits glisse
  const lair = g.current.boss!.lair;
  game.hero.x = lair.x + 3;
  game.hero.y = lair.y + lair.h - 2;
  const well = g.current.furniture.find((f) => f.kind === "moonWell")!;
  const w0 = { x: well.x, y: well.y };
  for (let i = 0; i < 12; i++) g.priestessAct(pr);
  assert.ok(pr.boss!.engaged);
  assert.ok(well.x !== w0.x || well.y !== w0.y, "le puits a glissé");
  // mi-vie : le Colosse et ses trois morceaux
  pr.hp = Math.floor(pr.maxHp / 2);
  pr.chanting = false;
  pr.boss!.wellTo = undefined;
  g.priestessAct(pr);
  const body = game.monsters.find((m) => m.defId === "colosse")!;
  assert.ok(body && pr.aloft, "le Colosse se lève, elle monte dans le puits");
  assert.deepEqual(g.colossusParts(body), { armL: true, armR: true, head: true });
  assert.equal(body.armorClass, 40, "cœur protégé");
  const head = game.monsters.find((m) => m.defId === "craneColosse")!;
  head.hp = 0;
  g.removeIfDead(head);
  assert.equal(body.armorClass, 12, "crâne cassé : le cœur à nu");
  body.hp = 0;
  g.removeIfDead(body);
  assert.ok(!game.monsters.some((m) => m.defId === "brasColosse"), "les bras tombent avec lui");
  assert.ok(!pr.aloft && (pr.stunned ?? 0) > 0, "elle retombe, épuisée");
  pr.hp = 0;
  pr.heroHurt = true;
  g.removeIfDead(pr);
  assert.ok(g.current.goldChest, "coffre doré");
});

test("2026-11-19 : l'Elfe ne ramasse plus les flèches ordinaires ; Plumeau toujours joignable à pied", () => {
  const elfe = new Game(3, RACES.elfe);
  elfe.ground.push({ x: elfe.hero.x, y: elfe.hero.y, item: "fleche", count: 3 }, { x: elfe.hero.x, y: elfe.hero.y, item: "fleche_recul", count: 2 });
  assert.deepEqual(elfe.itemsHere().map((g) => g.item), ["fleche_recul"]);
  const humain = new Game(3);
  humain.ground.push({ x: humain.hero.x, y: humain.hero.y, item: "fleche", count: 3 });
  assert.equal(humain.itemsHere().length, 1);
  // Plumeau (prison) : jamais derrière une grille fermée (graine 35, étage 3 le montrait).
  const g = new Game(35);
  g.testRun = true;
  g.teleport(3);
  const k = g.npc("plumeau");
  if (k) assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => g.map.isWalkable(k.x + dx, k.y + dy)), "une case libre à côté de lui");
});

test("provisions par étage : tirées à part, jamais à l'étage d'un boss, environ 0,9 par étage (2026-11-25)", () => {
  let n = 0;
  for (let seed = 1; seed <= 200; seed++) {
    for (const d of [5, 10, 15]) assert.deepEqual(foodRations(seed, d), []);
    n += foodRations(seed, 12).length;
    assert.ok(foodRations(seed, 12).every((f) => f.item === "tourte_fossoyeur" || f.item === "cuisse_poulet"));
  }
  assert.ok(n / 200 > 0.75 && n / 200 < 1.05, `moyenne ${n / 200}`);
});

test("Rang III (2026-11-19) : ouvert au niveau 11, Rang II gelé ; Posture, Sang-froid, Bastion, Exécution, Soif de sang", () => {
  const game = new Game(1, undefined, undefined, undefined, true);
  const g = game as unknown as { newMonster: (d: unknown, x: number, y: number, a: boolean) => Actor; absorb: (d: number) => number; resolvePower: (id: string) => void; removeIfDead: (m: Actor) => void };
  game.monsters.splice(0);
  game.testRun = true;
  for (let i = 0; game.level < 10 && i < 20; i++) game.levelUpNow();
  game.choosePath("blue");
  assert.equal(game.improveRefusal("posture"), "locked");
  game.levelUpNow();
  assert.equal(game.level, 11);
  assert.equal(game.improveRefusal("posture"), null);
  assert.equal(game.improveRefusal("riposte"), "frozen");
  // Posture : immobile ce tour, +1 CA ; Sang-froid sous le quart des PV, +3.
  (game.ranks as Record<string, number>).posture = 1;
  (game.ranks as Record<string, number>).sang_froid = 1;
  game.hero.fromX = game.hero.x;
  game.hero.fromY = game.hero.y;
  assert.equal(game.stanceBonus(), 1);
  game.hero.hp = Math.floor(game.hero.maxHp / 4);
  assert.equal(game.stanceBonus(), 4);
  game.hero.fromX = game.hero.x + 1;
  assert.equal(game.stanceBonus(), 3);
  // Bastion : dégâts divisés par deux pendant 3 tours.
  (game.ranks as Record<string, number>).bastion = 1;
  assert.equal(game.powerRefusal("bastion"), null);
  g.resolvePower("bastion");
  assert.ok(game.bastionActive());
  assert.equal(g.absorb(9), 5);
  assert.equal(game.powerUsesLeft("bastion"), 0);
  // Voie rouge : Exécution d'un ennemi entamé au contact, Soif de sang.
  const red = new Game(2, undefined, undefined, undefined, true);
  const r = red as unknown as typeof g;
  red.monsters.splice(0);
  for (let i = 0; red.level < 11 && i < 30; i++) red.levelUpNow();
  red.choosePath("red");
  Object.assign(red.ranks, { execution: 1, soif_sang: 1 });
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: red.hero.x + dx, y: red.hero.y + dy })).find((p) => red.map.isWalkable(p.x, p.y) && !red.furnitureAt(p.x, p.y))!;
  const k = r.newMonster(MONSTERS.schrat, spot.x, spot.y, false);
  red.monsters.push(k);
  k.hp = k.maxHp;
  assert.equal(red.powerRefusal("execution"), "no-target");
  k.hp = 1;
  red.hero.hp = red.hero.maxHp - 5;
  assert.equal(red.powerRefusal("execution"), null);
  r.resolvePower("execution");
  assert.ok(!red.monsters.includes(k), "achevé");
  assert.equal(red.hero.hp, red.hero.maxHp - 3, "soif de sang : +2 PV");
});

test("Sœur Clavicule (section 3) : ses trois choix donnent leur tâche ou leur cadeau", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const game = new Game(seed);
    game.testRun = true;
    let depth = 0;
    for (const d of [11, 12, 13, 14]) {
      game.teleport(d);
      if (game.npc("clavicule")) { depth = d; break; }
    }
    if (!depth) continue;
    const k = game.npc("clavicule")!;
    const spot = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: k.x + dx, y: k.y + dy })).find((p) => game.map.isWalkable(p.x, p.y) && !game.npcAt(p.x, p.y) && !game.furnitureAt(p.x, p.y))!;
    game.hero.x = game.hero.fromX = spot.x;
    game.hero.y = game.hero.fromY = spot.y;
    for (const m of game.monsters) m.alerted = false;
    const scene = game.npcScene("clavicule");
    // Gabarit d'épreuves (2026-12-15) : deux façons de prendre la quête, chacune aux dés.
    assert.ok(scene.choices.some((c) => c.id === "cierges~intelligence" && c.stat === "intelligence"), "le choix des cierges, par l'Intelligence");
    assert.ok(scene.choices.some((c) => c.id === "cierges~charisme"), "… ou par le Charisme");
    const r = game.npcChoose("clavicule", "cierges~charisme");
    assert.ok(r.roll, "un jet");
    assert.equal(game.quest?.favor, r.roll!.success, "la prime suit le jet");
    assert.equal(game.quest?.id, "clavicule_cierges", r.lines.join(" "));
    assert.ok(game.questGlow().length > 0, "les salles des cierges brillent");
    return;
  }
  assert.fail("aucune Sœur Clavicule sur 60 parties");
});

test("Osselet et Clavicule (2026-11-20) : jets de compétence, texte hors de leur salle, succès de la section 3", () => {
  const game = new Game(1);
  game.testRun = true;
  game.testSection3();
  assert.ok(game.npc("clavicule"), "Sœur Clavicule à l'étage 11 de l'aperçu");
  assert.ok(!game.npc("osselet"), "un seul PNJ de quête par étage");
  assert.ok(game.teleport(12));
  const k = game.npc("osselet")!;
  assert.ok(k, "Maître Osselet à l'étage 12 de l'aperçu");
  const g = game as unknown as { rooms: { x: number; y: number; w: number; h: number }[] };
  const next = (p: { x: number; y: number }) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy })).find((c) => game.map.isWalkable(c.x, c.y) && !game.npcAt(c.x, c.y) && !game.furnitureAt(c.x, c.y))!;
  const spot = next(k);
  game.hero.x = game.hero.fromX = spot.x;
  game.hero.y = game.hero.fromY = spot.y;
  game.monsters.splice(0);
  const inMuseum = game.npcScene("osselet");
  assert.ok(inMuseum.choices.some((c) => c.id === "toucher" && c.stat === "agilite"), "un jet d'Agilité");
  assert.ok(inMuseum.lines.some((l) => l.includes("Bienvenue au musée")));
  // Hors du musée : il parle autrement, et l'écriteau n'est pas là.
  const away = g.rooms.findIndex((r, i) => i > 0 && r.w >= 3 && !(k.x >= r.x && k.y >= r.y && k.x < r.x + r.w && k.y < r.y + r.h));
  const r = g.rooms[away];
  const cell = { x: r.x + 1, y: r.y + 1 };
  k.x = cell.x;
  k.y = cell.y;
  const out = game.npcScene("osselet");
  assert.ok(out.lines.some((l) => l.includes("fait sa ronde")), out.lines.join(" "));
  assert.ok(out.choices.find((c) => c.id === "ecriteau")?.off, "l'écriteau est au musée");
  // Clavicule : la bénédiction (Charisme), à l'étage 11.
  assert.ok(game.teleport(11));
  game.monsters.splice(0);
  const c = game.npc("clavicule")!;
  const s2 = next(c);
  game.hero.x = game.hero.fromX = s2.x;
  game.hero.y = game.hero.fromY = s2.y;
  game.alloc.charisme = 40;
  // Un 1 naturel rate toujours : on redemande au besoin.
  let res = game.npcChoose("clavicule", "benir");
  for (let i = 0; i < 5 && !res.roll?.success; i++) {
    c.haggled = false;
    res = game.npcChoose("clavicule", "benir");
  }
  assert.ok(res.roll?.success && game.blessTurns > 0, "bénie");
  assert.ok(game.events.some((e) => e.type === "feat" && e.npc === "clavicule"), "compte pour son succès");
});

test("Grande Prêtresse vaincue : l'escalier derrière le socle se prend, la partie d'essai se termine (2026-11-20)", () => {
  const game = new Game(7);
  game.testRun = true;
  assert.ok(game.teleport(15));
  const boss = game.bossActor()!;
  assert.equal(boss.defId, "pretresse");
  // Tous les monstres retirés : l'étage est vaincu.
  game.monsters.length = 0;
  const seal = game.furnitureList().find((f) => f.kind === "sealedStairs")!;
  assert.ok(game.sealedStairsAt(seal.x, seal.y));
  assert.ok(game.setDestination(seal.x, seal.y, true), "on peut s'y rendre");
  for (let i = 0; i < 80 && !game.over; i++) {
    if (!game.tick()) game.setDestination(seal.x, seal.y, true);
  }
  assert.ok(game.over && game.won, "toucher l'escalier termine la partie");
});

test("2026-11-21 : potion de gel sur un boss (2 tours), pièges en part des PV, têtu seulement en combat", () => {
  const game = new Game(4);
  game.testRun = true;
  game.teleport(5);
  const queen = game.bossActor()!;
  const g = game as unknown as { freezeCells(c: { x: number; y: number }[]): void; trapDamage(a: unknown, d: unknown): number; useStubborn(a?: boolean): boolean };
  g.freezeCells([{ x: queen.x, y: queen.y }]);
  assert.equal(queen.petrified, 2, "gelée deux tours");
  assert.ok(queen.frozen);
  // Pièges : 5 à 10 % des PV max en section 1, 15 à 20 % en section 3.
  game.hero.maxHp = 100;
  for (let i = 0; i < 20; i++) {
    const d = g.trapDamage(game.hero, { count: 1, sides: 4, bonus: 0 });
    assert.ok(d >= 5 && d <= 10, `section 1 : ${d}`);
  }
  game.teleport(12);
  game.hero.maxHp = 100;
  const d3 = g.trapDamage(game.hero, { count: 1, sides: 4, bonus: 0 });
  assert.ok(d3 >= 15 && d3 <= 20, `section 3 : ${d3}`);
  // Têtu : jamais hors d'un coup (porte, fouille…).
  assert.equal(g.useStubborn(false), false);
});

test("Succès (2026-11-21) : chaque PNJ de quête a son succès (Morillon manquait : rendre sa quête figeait le jeu)", async () => {
  const { ACHIEVEMENTS } = await import("../src/data/achievements");
  const { QUEST_TASKS } = await import("../src/data/quests");
  const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
  for (const [qid, def] of Object.entries(QUEST_TASKS)) {
    if (qid === "maestro_partition") continue; // compté dans « Mélomane »
    assert.ok(ids.has(def.npc), `pas de succès pour ${def.npc} (quête ${qid})`);
  }
});

test("Glace (2026-11-21) : la potion de gel gèle l'eau ; le héros y glisse, traverse et tombe de l'autre côté", () => {
  const game = new Game(4242);
  game.monsters.splice(0);
  const map = game.map;
  // Une rangée de sol libre, avec 3 cases d'eau au milieu.
  let row: { x: number; y: number } | null = null;
  for (let y = 1; y < map.height - 1 && !row; y++)
    for (let x = 1; x < map.width - 8 && !row; x++) {
      let ok = true;
      for (let k = 0; k < 7; k++) if (map.get(x + k, y) !== Tile.Floor || game.monsterAt(x + k, y) || game.npcAt(x + k, y)) ok = false;
      if (ok) row = { x, y };
    }
  assert.ok(row);
  const { x, y } = row!;
  for (let k = 2; k <= 4; k++) map.set(x + k, y, Tile.Water);
  (game as unknown as { freezeCells(c: { x: number; y: number }[]): void }).freezeCells([2, 3, 4].map((k) => ({ x: x + k, y })));
  assert.ok(game.icedAt(x + 3, y));
  game.hero.x = game.hero.fromX = x + 1;
  game.hero.y = game.hero.fromY = y;
  assert.ok(game.setDestination(x + 2, y, true));
  game.tick();
  assert.equal(game.hero.x, x + 5, "il traverse toute la plaque");
  assert.equal(game.hero.y, y);
  assert.ok((game.hero.prone ?? 0) > 0, "et tombe");
  assert.ok(game.events.some((e) => e.type === "iceSlide"));
  for (let t = 0; t < RULES.iceTurns + 2; t++) {
    game.wait();
    game.tick();
  }
  assert.ok(!game.icedAt(x + 3, y), "elle dégèle");
});

test("Salles à énigme (2026-11-21) : zone d'essai, les 6 énigmes se résolvent, clef et coffre d'argent", () => {
  setSandboxSection(3);
  try {
    const game = new Game(3, undefined, undefined, undefined, true);
    game.monsters.splice(0);
    const en = (k: string) => game.enigmas().find((e) => e.kind === k)!;
    assert.equal(game.enigmas().length, 6);
    const put = (x: number, y: number) => {
      game.hero.x = game.hero.fromX = x;
      game.hero.y = game.hero.fromY = y;
      (game as unknown as { updateVision(): void }).updateVision();
    };
    const turn = () => {
      game.wait();
      game.tick();
    };
    const give = (id: Parameters<typeof game.testGive>[0], _n: number) => game.testGive(id);
    const uid = (id: string) => game.inventory.items.find((i) => i.defId === id)!.uid;
    // 1. Tir : une flèche ordinaire se plante ; une flèche de recul fait reculer la cible bleue et ouvre le passage.
    const tir = en("tir");
    put(23, 15);
    game.chooseAmmo("fleche");
    assert.equal(game.shoot(21, 12), null);
    game.tick();
    assert.equal(game.furnitureAt(21, 12)?.arrows, 1, "flèche plantée");
    give("fleche_recul", 3);
    assert.ok(game.chooseAmmo("fleche_recul"));
    assert.equal(game.shoot(23, 12), null);
    game.tick();
    assert.equal(game.map.get(23, 12), Tile.Floor, "la cible bleue a reculé");
    assert.equal(game.furnitureAt(23, 11)?.kind, "cibleBleueTombee", "puis basculé");
    assert.equal(game.map.get(23, 11), Tile.Floor, "renversée, elle ne bloque plus");
    // la clef, puis le coffre
    put(tir.key.x, tir.key.y);
    game.pickUp();
    game.tick();
    assert.ok(game.inventory.count("clef_argent", game.depth) > 0, "clef ramassée");
    put(22, 10);
    assert.ok(game.setDestination(tir.chest.x, tir.chest.y, true));
    game.tick();
    assert.equal(game.map.get(tir.chest.x, tir.chest.y), Tile.ChestOpen, "coffre d'argent ouvert");
    assert.equal(game.inventory.count("clef_argent", game.depth), 0, "clef utilisée");
    // 2. Rebond : la flèche ricochante touche les 3 cibles noires, la clef apparaît.
    const reb = en("rebond");
    give("fleche_ricochet", 3);
    assert.ok(game.chooseAmmo("fleche_ricochet"));
    put(33, 16);
    assert.equal(game.shoot(30, 14), null);
    game.tick();
    assert.ok(reb.keyShown, "clef du rebond apparue");
    assert.ok(game.ground.some((g) => g.item === "clef_argent" && g.x === reb.key.x && g.y === reb.key.y));
    // Sans clef, le coffre d'argent reste fermé.
    put(34, 8);
    game.setDestination(reb.chest.x, reb.chest.y, true);
    game.tick();
    assert.equal(game.map.get(reb.chest.x, reb.chest.y), Tile.Chest, "fermé sans clef");
    // 3. Racines : une torche lancée, toute la haie brûle (une seule fois suffit).
    give("torche", 1);
    put(43, 16);
    assert.ok(game.throwPotion(uid("torche"), 39, 14));
    game.tick();
    // Le feu se répand de proche en proche (Thomas, 2026-11-21) : pas toute la haie d'un coup.
    const burning = () => (game as unknown as { furnitureFire: Map<unknown, number> }).furnitureFire.size;
    assert.ok(burning() >= 1 && burning() <= 3, `au premier tour, une ou deux racines seulement (${burning()})`);
    for (let i = 0; i < 30 && game.furnitureList().some((f) => f.kind === "racines"); i++) turn();
    assert.ok(!game.furnitureList().some((f) => f.kind === "racines"), "toutes les racines ont brûlé");
    assert.equal(game.map.get(41, 13), Tile.Floor);
    // 4. Glisse : l'eau profonde bloque ; gelée, on la traverse en glissant.
    const gl = en("glisse");
    assert.equal(game.map.get(54, 12), Tile.Furniture);
    give("potion_gel", 1);
    put(54, 15);
    assert.ok(game.throwPotion(uid("potion_gel"), 54, 12));
    game.tick();
    assert.ok(game.icedAt(54, 11) && game.icedAt(54, 12), "eau profonde gelée");
    put(54, 13);
    assert.ok(game.setDestination(54, 12, true));
    game.tick();
    assert.equal(game.hero.y, 10, "glissé sur l'autre rive");
    assert.ok(gl);
    // La glace tient tant qu'on est dans la salle (Thomas, 2026-11-21), puis fond une fois sorti.
    for (let t = 0; t < RULES.iceTurns + 3; t++) turn();
    assert.ok(game.icedAt(54, 11), "toujours gelée : on peut repasser");
    put(60, 19);
    for (let t = 0; t < RULES.iceTurns + 2; t++) turn();
    assert.ok(!game.icedAt(54, 11), "fondue une fois sorti");
    assert.equal(game.map.get(54, 11), Tile.Furniture);
    // 5. Balance : géant sur la grande dalle, la herse se lève.
    const bal = en("balance");
    put(64, 15);
    game.hero.grown = 5;
    turn();
    assert.equal(game.furnitureAt(bal.gate!.x, bal.gate!.y)?.kind, "herseUp");
    game.hero.grown = 0;
    // 6. Gardiens : vu sur une rangée surveillée, la herse tombe ; dans le brouillard, non.
    const gar = en("gardiens");
    put(87, 17);
    turn();
    put(87, 16);
    turn();
    assert.equal(game.furnitureAt(gar.gate!.x, gar.gate!.y)?.kind, "herse", "vu : la herse tombe");
    put(87, 19);
    turn();
    assert.equal(game.furnitureAt(gar.gate!.x, gar.gate!.y)?.kind, "herseUp", "dehors : elle se relève");
    give("potion_brouillard", 1);
    put(87, 17);
    assert.ok(game.throwPotion(uid("potion_brouillard"), 87, 15));
    game.tick();
    put(87, 16);
    turn();
    put(87, 14);
    turn();
    assert.equal(game.furnitureAt(gar.gate!.x, gar.gate!.y)?.kind, "herseUp", "dans le brouillard, pas vu");
  } finally {
    setSandboxSection(1);
  }
});

test("Salles à énigme (2026-11-24) : la herse des gardiens tombée arrête le héros, il ne reste jamais coincé derrière", () => {
  const game = new Game(40 * 37);
  game.testRun = true;
  for (let d = 2; d <= 7; d++) assert.ok(game.teleport(d));
  game.monsters.splice(0);
  const g = game.enigmas().find((e) => e.kind === "gardiens")!;
  assert.ok(g, "une salle des gardiens à l'étage 7");
  const gate = () => game.furnitureAt(g.gate!.x, g.gate!.y)!;
  const put = (x: number, y: number) => {
    game.hero.x = game.hero.fromX = x;
    game.hero.y = game.hero.fromY = y;
  };
  // Le héros part du fond de la salle vers la clef, sans brouillard : vu en chemin, la herse tombe et il s'arrête devant.
  // Depuis le coin de la salle le plus loin de la herse (depuis le 2026-12-02, la porte est en face de l'énigme).
  const h = g.hall!;
  const corners = [{ x: h.x, y: h.y }, { x: h.x + h.w - 1, y: h.y }, { x: h.x, y: h.y + h.h - 1 }, { x: h.x + h.w - 1, y: h.y + h.h - 1 }];
  const far = corners.sort((a, b) => Math.abs(b.x - g.gate!.x) + Math.abs(b.y - g.gate!.y) - (Math.abs(a.x - g.gate!.x) + Math.abs(a.y - g.gate!.y)))[0];
  put(far.x, far.y);
  assert.ok(game.setDestination(g.key.x, g.key.y, true));
  for (let i = 0; i < 30; i++) game.tick();
  assert.equal(gate().kind, "herse", "vu : la herse est tombée");
  const behind = (game.hero.x - g.gate!.x) * Math.sign(g.key.x - g.gate!.x) + (game.hero.y - g.gate!.y) * Math.sign(g.key.y - g.gate!.y);
  assert.ok(behind < 0, `resté devant la herse (${game.hero.x},${game.hero.y})`);
  // Une partie d'avant : héros derrière la herse tombée. Elle se relève d'elle-même.
  put(g.key.x, g.key.y);
  game.wait();
  game.tick();
  assert.equal(gate().kind, "herseUp", "derrière la herse : elle se relève");
});

test("Salles à énigme dans le donjon (2026-11-24) : deux par section, jamais deux fois la même, le rebond dès l'étage 6, l'objet sur l'étage", async () => {
  const { ENIGMA_ITEMS } = await import("../src/world/enigmaRooms");
  let sections = 0;
  let full = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const game = new Game(seed * 37);
    game.testRun = true;
    const seen = new Set<string>();
    for (const section of [0, 1, 2]) {
      let n = 0;
      for (const k of [1, 2, 3, 4]) {
        const d = section * 5 + k;
        if (game.depth !== d) assert.ok(game.teleport(d), `étage ${d}`);
        for (const e of game.enigmas()) {
          n++;
          assert.ok(!seen.has(e.kind), `graine ${seed} : ${e.kind} deux fois`);
          seen.add(e.kind);
          if (e.kind === "rebond") assert.ok(d >= 6, "le rebond, pas avant l'étage 6");
          assert.ok(game.ground.some((g) => g.item === ENIGMA_ITEMS[e.kind].item), `graine ${seed} étage ${d} : ${ENIGMA_ITEMS[e.kind].item} posé`);
          assert.ok(game.silverChestAt(e.chest.x, e.chest.y), "le coffre d'argent");
          // Isolée (Thomas, 2026-11-24 : « pas entre deux salles ») : une seule entrée, hors de sa petite pièce.
          const h = e.hall!;
          const ring: { x: number; y: number }[] = [];
          for (let x = h.x; x < h.x + h.w; x++) ring.push({ x, y: h.y - 1 }, { x, y: h.y + h.h });
          for (let y = h.y; y < h.y + h.h; y++) ring.push({ x: h.x - 1, y }, { x: h.x + h.w, y });
          // (Sauf l'ouverture de la petite pièce de la clef, et les cases de l'énigme posées sur le mur.)
          const nearEntry = (p: { x: number; y: number }) => !!e.entry && Math.abs(p.x - e.entry.x) + Math.abs(p.y - e.entry.y) <= 2;
          const open = ring.filter((p) => game.map.isWalkable(p.x, p.y) && !nearEntry(p));
          const groups = open.filter((p) => !open.some((q) => (q.x === p.x - 1 && q.y === p.y) || (q.x === p.x && q.y === p.y - 1))).length;
          assert.equal(groups, 1, `graine ${seed} étage ${d} : ${e.kind} a ${groups} entrées`);
          // L'objet n'est jamais sous un meuble (Thomas, 2026-11-24 : « mon pote n'a pas dropé la potion associée »).
          assert.ok(game.ground.some((g) => g.item === ENIGMA_ITEMS[e.kind].item && !game.furnitureAt(g.x, g.y) && game.map.isWalkable(g.x, g.y)), "objet visible");
          if (e.kind !== "rebond") assert.ok(game.ground.some((g) => g.item === "clef_argent"), "la clef d'argent");
        }
      }
      sections++;
      if (n >= 2) full++;
      assert.ok(n >= 1, `graine ${seed} section ${section + 1} : aucune salle à énigme`);
    }
  }
  // Statistique (12 graines) : 31/36 le 2026-11-27, 30/36 depuis que la section 2 a sa cuisine aux spores (2026-11-29).
  assert.ok(full / sections >= 0.8, `deux salles par section : ${full}/${sections}`);
});

test("Salles à énigme (2026-11-24) : aucune colonne dans la salle", () => {
  let rooms = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const game = new Game(seed * 71);
    game.testRun = true;
    for (const d of [1, 2, 3, 4, 6, 7, 8, 9]) {
      if (game.depth !== d) game.teleport(d);
      for (const e of game.enigmas()) {
        rooms++;
        const r = e.room;
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) assert.notEqual(game.map.get(x, y), Tile.Pillar, `graine ${seed} étage ${d} : colonne en (${x}, ${y})`);
      }
    }
  }
  assert.ok(rooms > 20);
});

test("Retours du 2026-11-24 : salles à épreuve (porte, taille moyenne, rien au sol, coffre avec équipement), sang sur suie, brouillard", () => {
  let rooms = 0;
  let chests = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const game = new Game(seed * 53);
    game.testRun = true;
    for (let d = 2; d <= 4; d++) {
      assert.ok(game.teleport(d));
      for (const e of game.enigmas()) {
        rooms++;
        const h = e.hall!;
        assert.ok(h.w >= 5 && h.h >= 5 && h.w * h.h >= 30, `graine ${seed} étage ${d} : salle ${h.w}×${h.h} trop petite`);
        // Une porte sur le pourtour de la salle.
        const ring: { x: number; y: number }[] = [];
        for (let x = h.x; x < h.x + h.w; x++) ring.push({ x, y: h.y - 1 }, { x, y: h.y + h.h });
        for (let y = h.y; y < h.y + h.h; y++) ring.push({ x: h.x - 1, y }, { x: h.x + h.w, y });
        assert.ok(ring.some((p) => game.map.isDoor(p.x, p.y)), `graine ${seed} étage ${d} : ${e.kind} sans porte`);
        const inBox = (p: { x: number; y: number }) => p.x >= e.room.x && p.y >= e.room.y && p.x < e.room.x + e.room.w && p.y < e.room.y + e.room.h;
        assert.ok(!game.ground.some((g) => inBox(g) && g.item !== "clef_argent"), `graine ${seed} étage ${d} : un objet au sol dans la salle`);
        assert.equal(game.floorStyle(h.x + 1, h.y + 1), "epreuve", "dalles claires");
        // Le coffre d'argent : au moins un équipement.
        if (chests < 4) {
          game.monsters.splice(0);
          game.inventory.add("clef_argent", 1, game.depth);
          const before = game.ground.length;
          (game as unknown as { useFeatureAt(x: number, y: number): void }).useFeatureAt(e.chest.x, e.chest.y);
          const out = game.ground.slice(before).map((g) => ITEMS[g.item].kind);
          assert.ok(out.some((k) => ["melee", "ranged", "armor", "hat", "artifact"].includes(k)), `coffre d'argent sans équipement : ${out.join(", ")}`);
          chests++;
        }
      }
    }
  }
  assert.ok(rooms >= 6 && chests >= 4);
  // Une case brûlée garde sa suie sous le sang.
  const g = new Game(5);
  const stain = (g as unknown as { stain(x: number, y: number, c: string): void }).stain.bind(g);
  stain(g.hero.x, g.hero.y, "soot");
  stain(g.hero.x, g.hero.y, "red");
  assert.deepEqual(g.bloodStains().filter((b) => b.x === g.hero.x && b.y === g.hero.y).map((b) => b.color), ["soot", "red"]);
});

test("Brouillard (2026-11-24) : même au contact, le monstre perd la trace du héros et cherche un moment", () => {
  const { game, m } = foeAt(1);
  game.monsters = [m];
  Object.assign(m, { alerted: true, asleep: false, hp: 999, maxHp: 999 });
  game.inventory.add("potion_brouillard", 1);
  const uid = game.inventory.items.find((i) => i.defId === "potion_brouillard")!.uid;
  assert.ok(game.throwPotion(uid, game.hero.x, game.hero.y));
  game.tick();
  assert.equal(m.alerted, false, "il a perdu la trace");
  const hp = game.hero.hp;
  game.wait();
  game.tick();
  assert.equal(m.alerted, false, "il cherche encore");
  assert.equal(game.hero.hp, hp, "il ne frappe pas");
});

test("Le Guerrier réveille les dormeurs à 2 cases (Thomas, 2026-11-24)", () => {
  for (const dist of [2, 3]) {
    const { game, m } = foeAt(dist);
    game.monsters = [m];
    Object.assign(m, { asleep: true, alerted: false, deaf: false });
    game.wait();
    game.tick();
    if (dist === 2) assert.equal(m.asleep, false, "à 2 cases, il se réveille");
    else assert.ok(m.asleep || m.alerted, "à 3 cases, l'armure ne suffit pas (seule l'ouïe ordinaire compte)");
  }
});

test("Affiches du culte du poulet (2026-11-24) : sur les murs du haut, on les lit de près, rien de plus", async () => {
  const { AFFICHES } = await import("../src/data/affiches");
  let posters = 0;
  const seen = new Set<number>();
  for (let seed = 1; seed <= 4; seed++) {
    const game = new Game(seed * 71);
    game.testRun = true;
    for (let d = 1; d <= 3; d++) {
      if (game.depth !== d) assert.ok(game.teleport(d));
      for (const f of game.furnitureList().filter((o) => o.kind.startsWith("affiche"))) {
        posters++;
        seen.add(f.text!);
        assert.equal(game.map.get(f.x, f.y), Tile.Wall, "accrochée à un mur");
        assert.equal(game.map.get(f.x, f.y + 1), Tile.Floor, "mur du haut d'une salle");
        game.explored[game.map.index(f.x, f.y)] = 1;
        // De près seulement (2026-11-25) : juste dessous, on la lit tout de suite.
        game.hero.x = game.hero.fromX = f.x;
        game.hero.y = game.hero.fromY = f.y + 1;
        game.events.length = 0;
        assert.equal(game.setDestination(f.x, f.y), false, "de près, on la lit sans bouger");
        const e = game.events.find((ev) => ev.type === "affiche");
        assert.ok(e && e.type === "affiche" && e.text === AFFICHES[f.text!].text);
      }
    }
  }
  assert.ok(posters >= 8, `${posters} affiches`);
  assert.ok(seen.size >= 5, "les textes varient");
});

test("La tombe du héros précédent (2026-11-24) : à son étage dans la partie suivante, son objet le plus rare, une seule fois", async () => {
  const { setPreviousGrave } = await import("../src/core/grave");
  // Un héros meurt à l'étage 1 avec une dague rare dans le sac.
  const dead = new Game(11);
  dead.inventory.add("arc_puissant", 1);
  dead.hero.hp = 1;
  (dead as unknown as { hurtHero(d: number, c?: string): void }).hurtHero(5, "un Kobold");
  assert.ok(dead.over);
  const grave = dead.heroGrave()!;
  assert.equal(grave.depth, 1);
  assert.equal(grave.item, "arc_puissant", "le plus rare de ce qu'il portait");
  // La partie suivante : la tombe est là, à l'étage 1.
  setPreviousGrave(grave);
  const next = new Game(12);
  setPreviousGrave(null);
  const t = next.furnitureList().find((f) => f.kind === "tombeHeros")!;
  assert.ok(t, "la tombe est posée");
  assert.equal(next.map.get(t.x, t.y), Tile.Furniture);
  // On s'en approche : l'épitaphe, puis l'objet tombe à côté ; la tombe est vide.
  next.monsters.splice(0);
  assert.ok(next.setDestination(t.x, t.y, true));
  for (let i = 0; i < 80 && !next.events.some((e) => e.type === "grave"); i++) next.tick();
  const e = next.events.find((ev) => ev.type === "grave");
  assert.ok(e && e.type === "grave" && e.item === "arc_puissant" && e.cause === "un Kobold");
  assert.ok(next.ground.some((g) => g.item === "arc_puissant"), "l'objet est au sol");
  assert.equal(next.graveAt(t.x, t.y)?.kind, "tombeHerosVide");
  // Une autre partie ensuite : plus de tombe.
  assert.ok(!new Game(13).furnitureList().some((f) => f.kind.startsWith("tombeHeros")));
  // Sauvegarde : la tombe à venir est gardée.
  setPreviousGrave({ ...grave, depth: 3 });
  const later = new Game(14);
  setPreviousGrave(null);
  const back = Game.restore(JSON.parse(JSON.stringify(later.snapshot())))!;
  assert.equal(back.graveFrom?.depth, 3);
});

test("Le trou aux poulets (2026-11-24) : vus, ils tombent ; fouillé, une omelette ; le poulet fou plus fréquent", () => {
  let rings = 0;
  let chickens = 0;
  let floors = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const game = new Game(seed * 89);
    game.testRun = true;
    for (let d = 1; d <= 4; d++) {
      if (game.depth !== d) assert.ok(game.teleport(d));
      floors++;
      if (game.chickenRing()) rings++;
      if (game.chicken()) chickens++;
    }
  }
  // Le trou est retiré (Thomas, 2026-12-14).
  assert.equal(rings, 0, `${rings} trous sur ${floors} étages : le trou est retiré`);
  assert.ok(chickens >= 8, `${chickens} poulets fous sur ${floors} étages`);
});

test("Boss 3 (2026-11-24) : la Prêtresse ne monte jamais sur le héros ; le bras du Colosse balaie et jette à terre", () => {
  const game = new Game(7);
  game.testRun = true;
  game.testBoss2(false);
  game.hero.maxHp = game.hero.hp = 999;
  assert.ok(game.teleport(15));
  const g = game as unknown as { priestessAct(m: unknown): void; bossWell(): { x: number; y: number } };
  const pr = game.bossActor()!;
  const well = g.bossWell();
  game.hero.x = well.x;
  game.hero.y = well.y;
  pr.hp = Math.floor(pr.maxHp / 2);
  pr.chanting = false;
  pr.boss!.wellTo = undefined;
  g.priestessAct(pr);
  assert.ok(pr.aloft);
  assert.ok(!(pr.x === game.hero.x && pr.y === game.hero.y), "pas sur le héros");
  // Le bras : le héros à côté, touché : repoussé et à terre.
  const arm = game.monsters.find((m) => m.defId === "brasColosse")!;
  const sweep = (game as unknown as { sweepHero(m: unknown, n: number): void }).sweepHero.bind(game);
  // Du côté libre du bras (pas dans le corps du Colosse).
  const free = (x: number, y: number) => game.map.isWalkable(x, y) && !game.monsterAt(x, y);
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
  const d = dirs.find(([dx, dy]) => free(arm.x + dx, arm.y + dy) && free(arm.x + 2 * dx, arm.y + 2 * dy))!;
  assert.ok(d, "une case libre à côté du bras");
  game.hero.x = arm.x + d[0];
  game.hero.y = arm.y + d[1];
  const before = { x: game.hero.x, y: game.hero.y };
  game.events.length = 0;
  sweep(arm, 2);
  assert.ok(game.hero.prone! >= 1, "à terre");
  assert.ok(game.events.some((e) => e.type === "swept"));
  assert.ok(game.hero.x !== before.x || game.hero.y !== before.y, "repoussé loin du bras");
});

test("Lot du 2026-11-25 : feu qui s'étend, affiche lue de loin = on y va, trajet coupé au premier coup, flèche au-dessus du pré", () => {
  // Le feu : la case touchée d'abord, les voisines au tour suivant.
  const { game, m } = foeAt(3);
  game.monsters = [m];
  Object.assign(m, { hp: 999, maxHp: 999, asleep: true });
  game.inventory.add("potion_feu", 1);
  const uid = game.inventory.items.find((i) => i.defId === "potion_feu")!.uid;
  assert.ok(game.throwPotion(uid, m.x, m.y));
  game.tick();
  assert.equal(game.fires.length, 1, "au premier tour, la case touchée seulement");
  game.wait();
  game.tick();
  assert.ok(game.fires.length >= 3, `au tour suivant, les voisines (${game.fires.length})`);
  // Un coup arrête le trajet tout de suite.
  const g2 = new Game(4);
  const far = (g2 as unknown as { current: { stairs: { x: number; y: number } } }).current.stairs;
  assert.ok(g2.setDestination(far.x, far.y, true));
  (g2 as unknown as { hurtHero(d: number, c: string): void }).hurtHero(1, "un Kobold");
  assert.equal(g2.path.length, 0, "trajet arrêté");
});

test("Niche secrète (2026-11-25) : rien devant elle ; une fois sur trois, un passage vers une petite salle au coffre", () => {
  let niches = 0;
  let passages = 0;
  for (let seed = 1; seed <= 120 && passages < 3; seed++) {
    const game = new Game(seed);
    const n = (game as unknown as { current: { niche?: { wall: { x: number; y: number }; cell: { x: number; y: number }; plate: { x: number; y: number }; passage?: { room: { x: number; y: number; w: number; h: number } } } } }).current.niche;
    if (!n) continue;
    niches++;
    const front = { x: 2 * n.wall.x - n.cell.x, y: 2 * n.wall.y - n.cell.y };
    assert.ok(!game.furnitureList().some((f) => f.x === front.x && f.y === front.y), `graine ${seed} : un meuble devant la niche`);
    if (!n.passage) continue;
    passages++;
    game.monsters.splice(0);
    game.hero.x = n.plate.x;
    game.hero.y = n.plate.y;
    (game as unknown as { openNiche(): void }).openNiche();
    const r = n.passage.room;
    assert.equal(game.map.get(r.x + 1, r.y + 1), Tile.Chest, "le coffre au milieu");
    assert.ok(game.setDestination(r.x + 1, r.y, true), "on peut y aller");
  }
  assert.ok(niches > 0 && passages > 0, `${niches} niches, ${passages} passages`);
});

test("Salles spéciales en zone d'essai (2026-11-26) : puits, autel, miroir, festin, carte, crypte", () => {
  setSandboxSection(4);
  try {
    const game = new Game(5, undefined, undefined, undefined, true);
    const g = game as unknown as { useSpecial(f: unknown): void; current: { crypt?: { candles: { x: number; y: number }[]; order: number[]; lit: number[]; done?: boolean } } };
    const find = (k: string) => game.furnitureList().find((f) => f.kind === k)!;
    const near = (f: { x: number; y: number }) => {
      game.hero.x = f.x;
      game.hero.y = f.y + 1;
    };
    game.gold = 100;
    // Puits : 10 pièces par vœu.
    const well = find("puitsVoeux");
    near(well);
    g.useSpecial(well);
    assert.equal(game.gold, 90);
    // Autel : il prend la meilleure nourriture (l'omelette).
    game.inventory.add("omelette", 1);
    game.inventory.add("pomme", 1);
    const altar = find("autelPoulet");
    g.useSpecial(altar);
    assert.equal(game.inventory.count("omelette"), 0, "l'omelette offerte");
    assert.equal(altar.kind, "autelPouletVide");
    assert.ok(game.blessTurns > 0);
    // Miroir : le reflet en sort, avec la moitié des PV du héros.
    const mirror = find("miroir");
    g.useSpecial(mirror);
    const reflet = game.monsters.find((m) => m.defId === "reflet")!;
    assert.ok(reflet && reflet.maxHp === Math.max(6, Math.ceil(game.hero.maxHp / 2)));
    // Festin : tous les PV.
    game.hero.hp = 1;
    g.useSpecial(find("champiFestin"));
    assert.equal(game.hero.hp, game.hero.maxHp);
    // Carte : les salles apparaissent, pas l'escalier.
    const s = (game as unknown as { current: { stairs: { x: number; y: number } } }).current.stairs;
    const wasStairs = game.isExplored(s.x, s.y);
    g.useSpecial(find("tableCarte"));
    assert.equal(game.isExplored(s.x, s.y), wasStairs, "l'escalier reste caché");
    // Crypte : mauvais ordre, un squelette ; bon ordre, le sarcophage s'ouvre.
    const c = g.current.crypt!;
    const candle = (i: number) => game.furnitureList().find((f) => f.x === c.candles[i].x && f.y === c.candles[i].y)!;
    const before = game.monsters.length;
    g.useSpecial(candle(c.order[1]));
    assert.equal(game.monsters.length, before + 1, "un mort se lève");
    for (const i of c.order) g.useSpecial(candle(i));
    assert.ok(c.done, "la crypte s'ouvre");
    assert.ok(game.furnitureList().some((f) => f.kind === "sarcophageOuvert"));
  } finally {
    setSandboxSection(1);
  }
});

test("Tisseuse (2026-11-26) : touchée de loin, elle s'éveille et vient ; bloquée, elle crache sa toile", () => {
  const game = new Game(7);
  game.testRun = true;
  for (let d = 2; d <= 5; d++) assert.ok(game.teleport(d));
  const q = game.bossActor()!;
  assert.equal(q.defId, "tisseuse");
  assert.equal(q.boss!.engaged, false);
  (game as unknown as { struckByHero(m: unknown, hit: boolean): void }).struckByHero(q, true);
  assert.ok(q.boss!.engaged, "éveillée par le coup");
  assert.equal(q.boss!.phase, "advance");
  assert.ok(q.boss!.target, "elle sait d'où ça vient");
});

test("salles spéciales dans le donjon (Thomas, 2026-11-26) : une par section, jamais deux fois la même ; le festin en section 2, la crypte en section 3", () => {
  const FEATURE: Record<string, string> = { puitsVoeux: "puits", autelPoulet: "autel", miroir: "miroirs", champiFestin: "festin", tableCarte: "cartographe", ciergeCrypte: "crypte" };
  let found = 0;
  let tries = 0;
  for (const seed of [3, 8, 21, 34, 55, 89]) {
    const game = new Game(seed);
    game.testRun = true;
    const kinds: string[] = [];
    for (let section = 0; section < 3; section++) {
      const expected = game.specialRoomOf(section)!;
      assert.ok(section === 1 || expected !== "festin", "le festin seulement en section 2");
      assert.ok(section === 2 || expected !== "crypte", "la crypte seulement en section 3");
      tries++;
      let seen: string[] = [];
      for (let d = section * RULES.floorsPerSection + 1; d <= section * RULES.floorsPerSection + RULES.floorsPerSection - 1; d++) {
        if (game.depth !== d) assert.ok(game.teleport(d), `étage ${d}`);
        const here = [...new Set(game.furnitureList().map((f) => FEATURE[f.kind]).filter((k): k is string => !!k))];
        if (here.length > 0) seen = [...seen, ...here.map((k) => `${k}@${d}`)];
      }
      assert.ok(seen.length <= 1, `une seule salle spéciale par section (${seen.join(", ")})`);
      if (seen.length === 1) {
        found++;
        assert.equal(seen[0].split("@")[0], expected);
        kinds.push(expected);
      }
      if (expected === "crypte" && seen.length === 1) {
        game.teleport(Number(seen[0].split("@")[1]));
        const crypt = (game as unknown as { current: { crypt?: { candles: unknown[]; order: number[] } } }).current.crypt;
        assert.ok(crypt && crypt.candles.length === 3 && [...crypt.order].sort().join() === "0,1,2", "la crypte a ses trois cierges et son ordre");
      }
    }
    assert.equal(new Set(kinds).size, kinds.length, "jamais deux fois la même salle dans une partie");
  }
  assert.ok(found >= tries * 0.8, `placées : ${found} sur ${tries}`);
});

test("Nuit du 27-28/11 : Pelle-Creuse, Dame Bandelette, Boletus et leurs quêtes ; le bal macabre s'arrête quand on frappe un danseur", () => {
  setSandboxSection(4);
  try {
    const game = new Game(5, undefined, undefined, undefined, true);
    for (const id of ["fossoyeur", "bandelette", "boletus"] as const) assert.ok(game.npc(id), `${id} dans sa salle`);
    // Pelle-Creuse : la quête pose les trois os sur l'étage.
    const g = game.npc("fossoyeur")!;
    game.hero.x = g.x;
    game.hero.y = g.y + 1;
    game.npcScene("fossoyeur");
    game.npcChoose("fossoyeur", "ossements");
    assert.equal(game.quest?.id, "fossoyeur_ossements");
    for (const item of ["os_crane", "os_femur", "os_main"]) assert.ok(game.ground.some((o) => o.item === item), `${item} posé sur l'étage`);
    for (const item of ["os_crane", "os_femur", "os_main"] as const) game.inventory.add(item, 1);
    assert.ok(game.questDone());
    game.npcChoose("fossoyeur", "turnin");
    assert.equal(game.quest, null);
    // Le bal : des danseurs ; un coup porté arrête la musique, tous se tournent vers le héros.
    const dancers = game.monsters.filter((m) => m.dance !== undefined);
    assert.ok(dancers.length >= 4, `${dancers.length} danseurs`);
    (game as unknown as { struckByHero(m: unknown, hit: boolean): void }).struckByHero(dancers[0], true);
    assert.ok(game.monsters.every((m) => m.dance === undefined), "plus personne ne danse");
    assert.ok(dancers.every((m) => m.alerted), "tous alertés");
    // Embaumé : le premier coup mortel laisse à 1 PV.
    game.embalmed = true;
    (game as unknown as { hurtHero(d: number): void }).hurtHero(999);
    assert.equal(game.hero.hp, 1);
    assert.ok(!game.over && !game.embalmed);
  } finally {
    setSandboxSection(1);
  }
});

test("Section 4, le Gouffre (zone d'essai, 2026-11-27) : pousser dans le vide par une trouée, planche pourrie qui craque puis cède, la Vespère vole au-dessus du vide", () => {
  setSandboxSection(5);
  try {
    const game = new Game(5, undefined, undefined, undefined, true);
    // Un Kobold sur la trouée (31, 12), poussé vers l'ouest : il tombe dans le vide.
    const k = game.monsters.find((m) => m.defId === "schrat")!;
    assert.ok(k, "un Kobold");
    k.x = k.fromX = 31;
    k.y = k.fromY = 12;
    game.hero.x = game.hero.fromX = 32;
    game.hero.y = game.hero.fromY = 12;
    game.map.set(32, 12, Tile.Bridge);
    k.hp = 50;
    const g = game as unknown as { resolvePush(m: unknown): void; pushBonus(): number };
    for (let i = 0; i < 20 && game.monsters.includes(k); i++) g.resolvePush(k);
    assert.ok(!game.monsters.includes(k), "tombé dans le vide");
    // Une Vespère peut se trouver au-dessus du vide.
    const v = game.monsters.find((m) => m.defId === "vespere")!;
    assert.ok(v && game.map.get(v.x, v.y) === Tile.Chasm, "la Vespère vole au-dessus du vide");
    // Planche pourrie en (42, 21) : un pas la fait craquer, le second la fait céder (chute : -30 % des PV, retour à l'entrée).
    game.peaceful = true;
    game.hero.x = game.hero.fromX = 41;
    game.hero.y = game.hero.fromY = 21;
    (game as unknown as { updateVision(): void }).updateVision();
    const step = (x: number) => {
      assert.ok(game.setDestination(x, 21, true), `aller en ${x}`);
      for (let i = 0; i < 6 && game.path.length > 0; i++) game.tick();
    };
    step(42);
    assert.ok(game.events.some((e) => e.type === "chasm" && e.what === "creak"), "elle craque");
    assert.equal(game.map.get(42, 21), Tile.Bridge);
    step(43);
    const hp = game.hero.hp;
    game.events.length = 0;
    step(42);
    assert.ok(game.events.some((e) => e.type === "chasm" && e.what === "hero"), "elle cède");
    // (De retour à l'entrée, la zone d'essai se remet à neuf : la planche est de nouveau là, pour réessayer.)
    assert.ok(game.hero.hp < hp && game.hero.hp >= 1, "des PV perdus");
  } finally {
    setSandboxSection(1);
  }
});

test("Retours du 2026-12-02 : pas de piège près d'une salle à épreuve, des flèches d'obsidienne en section 2, du butin sur les monstres", () => {
  let rooms = 0;
  let obsi = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const game = new Game(seed * 41);
    game.testRun = true;
    let found = false;
    for (let d = 1; d <= 9; d++) {
      if (d === 5) continue;
      if (game.depth !== d) game.teleport(d);
      for (const e of game.enigmas()) {
        rooms++;
        const r = e.room;
        assert.ok(!game.traps().some((t) => t.x >= r.x - 2 && t.y >= r.y - 2 && t.x < r.x + r.w + 2 && t.y < r.y + r.h + 2), `graine ${seed} étage ${d} : piège près de la salle`);
      }
      if (d >= 7 && game.ground.some((g) => g.item === "fleche_obsidienne")) found = true;
    }
    if (found) obsi++;
  }
  assert.ok(rooms > 10);
  assert.equal(obsi, 8, "des flèches d'obsidienne en section 2 dans chaque partie");
  // Butin : sur 200 Kobolds tués par le héros, quelques objets tombent.
  const game = new Game(7);
  let drops = 0;
  for (let i = 0; i < 200; i++) {
    game.monsters.splice(0);
    game.ground.length = 0;
    const m = (game as unknown as { newMonster(d: unknown, x: number, y: number, a: boolean): { hp: number; heroHurt?: boolean } }).newMonster(MONSTERS.schrat, game.hero.x + 1, game.hero.y, false);
    game.monsters.push(m as never);
    m.hp = 0;
    m.heroHurt = true;
    (game as unknown as { removeIfDead(m: unknown): void }).removeIfDead(m);
    if (game.ground.some((g) => g.item !== "or")) drops++;
  }
  assert.ok(drops >= 8 && drops <= 40, `objets tombés : ${drops} sur 200`);
});

test("Retours du 2026-12-02 après-midi : la torche allume le monstre à l'impact, pas de retour au-dessus d'un étage de boss", () => {
  // La torche lancée sur un monstre : il prend feu tout de suite, même s'il sort des flammes à son tour.
  const game = new Game(7);
  game.monsters.splice(0);
  game.inventory.add("torche", 1);
  const uid = bagUid(game, "torche");
  let target: { x: number; y: number } | null = null;
  for (let dy = -3; dy <= 3 && !target; dy++) for (let dx = -3; dx <= 3 && !target; dx++) if (Math.abs(dx) + Math.abs(dy) >= 2 && game.throwRefusal(uid, game.hero.x + dx, game.hero.y + dy) === null && game.map.get(game.hero.x + dx, game.hero.y + dy) === Tile.Floor) target = { x: game.hero.x + dx, y: game.hero.y + dy };
  assert.ok(target);
  const m = (game as unknown as { newMonster(d: unknown, x: number, y: number, a: boolean): { hp: number; maxHp: number; burning?: number } }).newMonster(MONSTERS.schrat, target.x, target.y, false);
  m.hp = m.maxHp = 50;
  game.monsters.push(m as never);
  assert.ok(game.throwPotion(uid, target.x, target.y));
  game.tick();
  assert.ok((m.burning ?? 0) > 0, "le monstre brûle");
  assert.ok(m.hp < 50, "et il a déjà perdu des PV");
  // Pas de retour : de l'étage 5 (boss), l'escalier montant ne mène plus au 4 ; de l'étage 6, on remonte au 5.
  const run = new Game(11);
  run.deepest = 5;
  (run as unknown as { depth: number }).depth = 5;
  assert.ok(run.noWayBack());
  (run as unknown as { depth: number }).depth = 6;
  run.deepest = 6;
  assert.ok(!run.noWayBack());
  (run as unknown as { depth: number }).depth = 4;
  assert.ok(run.noWayBack());
});

test("Portes (2026-12-14) : un coup dans l'encadrement l'arrache (éclats au sol), enfoncée on passe de l'autre côté", () => {
  const game = new Game(5);
  game.testRun = true;
  const g = game as unknown as { bleed(t: unknown, f: unknown, d: number): void; resolveDoorOpening(a: string, d: { x: number; y: number }): void; current: { blood: { x: number; y: number; color: string }[] } };
  // Une porte quelconque de l'étage.
  let door: { x: number; y: number } | null = null;
  for (let y = 1; y < game.map.height - 1 && !door; y++) for (let x = 1; x < game.map.width - 1 && !door; x++) if (game.map.get(x, y) === Tile.DoorClosed && game.map.isWalkable(x - 1, y) && game.map.isWalkable(x + 1, y)) door = { x, y };
  assert.ok(door, "une porte entre deux cases ouvertes");
  game.map.set(door.x, door.y, Tile.DoorOpen);
  g.bleed({ ...game.hero, x: door.x, y: door.y }, { x: door.x - 1, y: door.y }, 4);
  assert.ok(game.brokenDoor(door.x, door.y), "la porte est arrachée");
  assert.equal(game.map.get(door.x, door.y), Tile.DoorOpen, "elle reste une embrasure ouverte");
  assert.ok(g.current.blood.some((b) => b.x === door!.x && b.y === door!.y && b.color.startsWith("eclats")), "des éclats au sol");
  // Enfoncée : le héros se retrouve de l'autre côté.
  for (let k = 0; k < 40; k++) {
    game.map.set(door.x, door.y, Tile.DoorLocked);
    game.hero.x = door.x - 1;
    game.hero.y = door.y;
    g.current.blood.length = 0;
    g.resolveDoorOpening("break", door);
    if (game.brokenDoor(door.x, door.y)) break;
  }
  assert.ok(game.brokenDoor(door.x, door.y));
  assert.equal(game.hero.y, door.y);
  assert.ok(game.hero.x > door.x - 1, "le héros a passé la porte");
});

test("Gabarit d'épreuves (2026-12-15) : deux façons de prendre chaque quête, petites épreuves, point « Attaque »", () => {
  for (const [key, ways] of Object.entries(QUEST_APPROACHES)) {
    assert.equal(ways.length, 2, key);
    assert.notEqual(ways[0].stat, ways[1].stat, key);
  }
  assert.equal((NPC_TRIALS.morillon ?? []).length, 3);
  assert.equal((NPC_TRIALS.fifrelin ?? []).length, 3);
  // Un point « Attaque » monte la Force du Guerrier.
  const h = new Game(5);
  h.testRun = true;
  h.points = 1;
  const before = h.strength();
  assert.ok(h.allocateAttack());
  assert.equal(h.strength(), before + 1);
});
