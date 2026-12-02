"""Arène de Fifrelin (Thomas, 2026-12-02) : deux affiches de Kobold (rouge et noire) et la paille au sol.
Exporte src/render/sprites/arene.ts et la planche art/arene_v1.png."""
import json, random
from PIL import Image

POSTER = [
    "oooooopoooooo",
    "oBBBBBBBBBBBo",
    "oBSBBBBBBBSBo",
    "oBSSBBBBBSSBo",
    "oBBSSSSSSSBBo",
    "oBBSESSSESBBo",
    "oSBSSSSSSSBSo",
    "oSSBSWSWSBSSo",
    "oBSSSSSSSSSBo",
    "oBBSSSSSSSBBo",
    "oBBSSBBBSSBBo",
    "oTTTTTTTTTTTo",
    "oTtTttTtTtTTo",
    "ooooooooooooo",
]
RED = {"o": "#120d08", "p": "#c8c8d2", "B": "#a8302a", "S": "#1e1410", "E": "#f0d040", "W": "#e8e0d0", "T": "#e8d6aa", "t": "#6e2a20"}
BLACK = {"o": "#120d08", "p": "#c8c8d2", "B": "#1c1814", "S": "#b8342c", "E": "#f0d040", "W": "#e8e0d0", "T": "#b8342c", "t": "#1c1814"}

def straw(seed):
    rnd = random.Random(seed)
    g = [["."] * 16 for _ in range(16)]
    for _ in range(24):
        x, y = rnd.randrange(1, 15), rnd.randrange(1, 15)
        dx, dy = rnd.choice([(1, 0), (1, 1), (1, -1), (0, 1)])
        n = rnd.randrange(2, 5)
        c = rnd.choice("yyYz")
        for i in range(n):
            px, py = x + dx * i, y + dy * i
            if 0 <= px < 16 and 0 <= py < 16:
                g[py][px] = c
    return ["".join(r) for r in g]

STRAW_PAL = {"y": "#c8a450", "Y": "#8a6c30", "z": "#ead08a"}
art = {
    "afficheKoboldRouge": {"palette": {k: v for k, v in RED.items()}, "rows": POSTER},
    "afficheKoboldNoire": {"palette": {k: v for k, v in BLACK.items()}, "rows": POSTER},
    "paille0": {"palette": STRAW_PAL, "rows": straw(1)},
    "paille1": {"palette": STRAW_PAL, "rows": straw(2)},
}
lines = ["// FICHIER GÉNÉRÉ par art/arene_v1.py : ne pas modifier à la main.",
         "/** Arène de Fifrelin (Thomas, 2026-12-02) : affiches de Kobold rouge et noire, paille au sol. */",
         "export const ARENE: Record<string, { rows: string[]; palette: Record<string, string> }> = {"]
for k, v in art.items():
    lines.append(f"  {k}: {{ palette: {json.dumps(v['palette'])}, rows: [")
    for r in v["rows"]:
        lines.append(f'    "{r}",')
    lines.append("  ] },")
lines.append("};")
open("src/render/sprites/arene.ts", "w").write("\n".join(lines) + "\n")

S = 8
sheet = Image.new("RGB", ((13 * 2 + 16 * 2 + 5) * S, 16 * S), (60, 50, 40))
x0 = 0
for k, v in art.items():
    rows = v["rows"]
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != ".":
                col = v["palette"][ch]
                rgb = tuple(int(col[i:i + 2], 16) for i in (1, 3, 5))
                for a in range(S):
                    for b in range(S):
                        sheet.putpixel(((x0 + x) * S + a, y * S + b), rgb)
    x0 += len(rows[0]) + 1
sheet.save("art/arene_v1.png")
