"""Musiques des sections 2 et 3, deuxième tour (Thomas, 2026-12-04 : « creuse Gouttes et lueurs et Danse macabre »).
MAQUETTES, rien en jeu. Suite de `musique_v5.py` (S2A et S3B retenues pour être creusées).

Ce qui s'ajoute pour les quatre : une DEUXIÈME PHRASE propre à la section (16 mesures de plus : le thème de la section 1,
puis la réponse de la section), donc un cycle de 32 mesures ; des couches mieux réparties entre les paliers.
  Section 2, « Gouttes et lueurs »
    G1  gouttes accordées : les gouttes tombent sur des notes de la gamme et résonnent en écho ; marimba grave
    G2  lueurs            : plus lente et plus planante ; le verre chante le thème, et la nappe se met à PULSER quand
                            l'alerte monte (les champignons qui clignotent), sans aucun tambour
  Section 3, « Danse macabre »
    D1  valse du fossoyeur : plus lente, élégante ; violon en sourdine dès le calme, cordes pincées, le xylophone répond
    D2  bal des os         : la version drôle ; xylophone en tête, basson, osselets secoués, os qui dégringolent
python3 art/audio/musique_v6.py [G1 G2 D1 D2] → art/audio/musique_v6_<code>_<nom>.mp3
Dans la maquette : calme et agité jouent la première phrase, alerte et traque la deuxième (valses : les deux à chaque fois)."""
import subprocess
import sys
import numpy as np
from scipy.io import wavfile

sys.path.insert(0, "art/audio")
from musique_v1 import SR, add, env, hz, lowpass, tom, tone  # noqa: E402
from musique_v4 import MEL16, partials, reverb  # noqa: E402
from musique_v5 import DORIAN, PHRYGIAN, bandpass, choir, clarinet, fiddle, glass_pad, kalimba, pizz, remap, wood, xylo  # noqa: E402

rng = np.random.default_rng(31)

DM, BB, C, GM, F, G, AM, EB, CM = (50, 53, 57), (46, 50, 53), (48, 52, 55), (43, 46, 50), (41, 45, 48), (43, 47, 50), (45, 48, 52), (39, 43, 46), (48, 51, 55)
# La réponse de chaque section : accords, puis mélodie (une case par temps ; -1 = tenue, 0 = silence).
DORIAN_B = [F, C, G, DM, F, C, AM, AM, DM, G, DM, G, F, G, AM, DM]
MEL_DORIAN_B = [
    [77, -1, 76, 72], [76, -1, 72, 67], [71, -1, 74, 71], [69, -1, -1, 0],
    [72, -1, 69, 65], [67, -1, 72, 76], [76, -1, -1, 72], [69, -1, -1, 0],
    [74, -1, 77, 81], [79, -1, 74, 71], [77, -1, 74, 69], [71, -1, 67, -1],
    [69, 72, 77, -1], [74, 71, 67, -1], [69, -1, 72, -1], [74, -1, -1, 0],
]
PHRYGIAN_B = [GM, DM, EB, DM, GM, BB, CM, DM, BB, F, GM, DM, EB, CM, EB, DM]
MEL_PHRYGIAN_B = [
    [79, -1, 77, 74], [77, -1, 74, 69], [75, -1, 79, 75], [74, -1, -1, 0],
    [70, -1, 74, 79], [77, -1, 74, 70], [75, -1, 72, 67], [69, -1, -1, 0],
    [74, -1, 77, 82], [81, -1, 77, 72], [79, -1, 74, 70], [69, -1, 74, -1],
    [75, -1, 79, 82], [79, -1, 75, 72], [75, -1, 70, 67], [74, -1, -1, 0],
]

VARIANTS = {
    "G1": ("gouttes_accordees", "dorian", 4, [58, 66, 76, 88]),
    "G2": ("lueurs", "dorian", 4, [52, 58, 66, 76]),
    "D1": ("valse_du_fossoyeur", "phrygian", 3, [72, 80, 90, 100]),
    "D2": ("bal_des_os", "phrygian", 3, [88, 98, 110, 122]),
}
DORIAN_SCALE = [62, 64, 65, 67, 69, 71, 72]


def bar_content(mode, bar):
    """Accord et cases de mélodie de la mesure `bar` du cycle de 32."""
    b = bar % 32
    if mode == "dorian":
        return (DORIAN[b], [remap(n, mode) for n in MEL16[b]]) if b < 16 else (DORIAN_B[b - 16], MEL_DORIAN_B[b - 16])
    return (PHRYGIAN[b], [remap(n, mode) for n in MEL16[b]]) if b < 16 else (PHRYGIAN_B[b - 16], MEL_PHRYGIAN_B[b - 16])


def notes(cells, slots, beats):
    if beats == 3:
        cells = [cells[0], cells[2], cells[3]]
    out = []
    for k in slots:
        if k < len(cells) and cells[k] > 0:
            length = 1
            while k + length < len(cells) and cells[k + length] == -1:
                length += 1
            out.append((k, cells[k], length))
    return out


def tuned_drop(note):
    """Une goutte qui tombe sur une note : attaque « plic », petite glissade vers le haut, résonance courte."""
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    f = hz(note) * (1 + 0.06 * np.exp(-t * 60))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11) * np.minimum(1, t / 0.002)


def marimba(freq, dur=1.0):
    return partials(freq, dur, [1, 0.05, 0, 0.22], a=0.004, r=0.3, decay=2.0)


def glass_voice(freq, dur):
    return partials(freq, dur, [1, 0.08, 0.03], a=0.3, r=1.4, vib=0.002)


def rattle():
    """Des osselets secoués : trois petits claquements serrés."""
    n = int(0.1 * SR)
    x = np.zeros(n)
    for j in range(3):
        i = int(j * 0.028 * SR)
        m = int(0.02 * SR)
        x[i:i + m] += bandpass(rng.standard_normal(m), 2200, 5200) * np.exp(-np.arange(m) / SR * 220) * (1 - 0.25 * j)
    return x


def bassoon(freq, dur):
    """Un basson : une anche grave, ronde et un peu nasillarde."""
    return lowpass(tone(freq, dur, "saw", a=0.03, d=0.1, s=0.7, r=0.12), 700)


def section(v, stage, bpm, bars, first_bar):
    _, mode, beats, _ = VARIANTS[v]
    beat = 60 / bpm
    bar_len = beats * beat
    buf = np.zeros(int((bars * bar_len + 6) * SR))
    slots = [0] if stage == 0 else [0, 2] if stage == 1 else list(range(beats))
    for i in range(bars):
        bar = first_bar + i
        chord, cells = bar_content(mode, bar)
        t0 = i * bar_len
        root = hz(chord[0] - 12)
        mel = notes(cells, slots, beats)
        arp = [chord[0], chord[2], chord[1] + 12, chord[2]]
        if v == "G1":
            add(buf, glass_pad(chord, bar_len), t0, 0.026)
            add(buf, tone(hz(38), bar_len, "sine", a=0.3, s=0.9, r=0.5), t0, 0.09)
            for k, n, length in mel:
                add(buf, kalimba(hz(n), max(1.0, length * beat + 0.5)), t0 + k * beat, 0.13)
                if stage == 3 and k == 0:
                    add(buf, kalimba(hz(n - 12)), t0, 0.06)
            # Gouttes accordées : sur une note de l'accord ou de la gamme, deux octaves plus haut, avec deux échos.
            for _ in range([2, 2, 3, 2][stage]):
                pool = [c + 24 for c in chord] + [s + 12 for s in DORIAN_SCALE]
                n, t = int(rng.choice(pool)), t0 + rng.uniform(0.1, bar_len - 0.3)
                for j, g in enumerate([1, 0.5, 0.25]):
                    add(buf, tuned_drop(n), t + j * beat * 0.75, 0.045 * g)
            if stage >= 1:  # marimba grave : basse sur 1 et 3, puis l'arpège en croches dès l'alerte
                for k in (0, 2):
                    add(buf, marimba(root if k == 0 else hz(chord[2] - 12), 1.2), t0 + k * beat, 0.22)
            if stage >= 2:
                for k in range(8):
                    add(buf, marimba(hz(arp[k % 4] + (12 if (k // 4) % 2 else 0)), 0.6), t0 + k * beat / 2, 0.06)
                add(buf, wood(), t0, 0.26)
            if stage == 3:
                add(buf, wood(), t0 + 2 * beat, 0.26)
                add(buf, wood(165), t0 + 1.5 * beat, 0.12)
                add(buf, wood(165), t0 + 3.5 * beat, 0.12)
        elif v == "G2":
            p = glass_pad(chord, bar_len)
            if stage >= 2:  # les champignons clignotent : la nappe pulse, de plus en plus fort et vite
                rate, depth = (1 / (2 * beat), 0.25) if stage == 2 else (1 / beat, 0.45)
                p = p * (1 - depth * 0.5 * (1 - np.cos(2 * np.pi * rate * np.arange(len(p)) / SR)))
            add(buf, p, t0, 0.034)
            add(buf, tone(hz(38), bar_len, "sine", a=0.3, s=0.9, r=0.5), t0, 0.1)
            for k, n, length in mel:  # le verre chante le thème, en notes longues
                long = 3.5 if stage == 0 else max(length, 2) if stage == 1 else length + 0.5
                add(buf, glass_voice(hz(n), long * beat), t0 + k * beat, 0.1)
                if stage == 3 and k == 0:
                    add(buf, glass_voice(hz(n - 9 if (n - 9 - chord[0]) % 12 in (0, 3, 4, 7) else n - 12), long * beat), t0, 0.05)
            # Les lames ne font que l'accompagnement : un arpège clairsemé, puis régulier.
            pattern = [[0], [0, 2], [0, 1, 2, 3], range(8)][stage]
            div = 2 if stage == 3 else 1
            for k in pattern:
                add(buf, kalimba(hz(arp[k % 4]), 0.9), t0 + (k + (0.5 if stage < 2 else 0)) * beat / div, 0.06)
            if rng.random() < 0.5:
                add(buf, tuned_drop(int(rng.choice([c + 24 for c in chord]))), t0 + rng.uniform(0.3, bar_len - 0.5), 0.03)
            if stage >= 1:
                add(buf, marimba(root, 1.6), t0, 0.2)
        elif v == "D1":
            add(buf, sum(choir(hz(n), bar_len, a=0.6) for n in chord), t0, 0.02)
            add(buf, pizz(root, 1.0), t0, 0.28)
            if stage >= 1:  # « tchic-tchic » aux cordes pincées
                for k in (1, 2):
                    for n in chord[1:]:
                        add(buf, pizz(hz(n + 12), 0.3), t0 + k * beat, 0.05)
            for k, n, length in mel:  # violon en sourdine ; le xylophone lui répond en écho un temps plus tard
                long = 2.6 if stage == 0 else length
                add(buf, lowpass(fiddle(hz(n), long * beat * 0.95), 1400 + 500 * stage), t0 + k * beat, 0.075)
                if stage >= 2 and length >= 2:
                    add(buf, xylo(hz(n + 12)), t0 + (k + 1) * beat, 0.06)
            if stage == 3:
                for k, n, length in mel[:1]:
                    add(buf, lowpass(fiddle(hz(n - 12), length * beat * 0.95), 1500), t0, 0.04)
                add(buf, lowpass(tom(73), 300), t0, 0.3)
        else:  # D2, le bal des os
            add(buf, bassoon(root, beat * 0.8), t0, 0.16)
            add(buf, pizz(root, 0.8), t0, 0.2)
            for k in (1, 2):
                if stage >= 1:
                    for n in chord[1:]:
                        add(buf, xylo(hz(n + 12)), t0 + k * beat, 0.045)
                add(buf, rattle(), t0 + k * beat, 0.03 + 0.012 * stage)
            for k, n, length in mel:
                add(buf, xylo(hz(n)), t0 + k * beat, 0.15)
                if stage >= 2:  # doublé à l'octave, et le basson reprend la note tenue
                    add(buf, xylo(hz(n + 12)), t0 + k * beat, 0.07)
                    if length >= 2:
                        add(buf, bassoon(hz(n - 12), length * beat * 0.9), t0 + k * beat, 0.05)
            if bar % 4 == 3:  # un os qui dégringole en fin de phrase
                for j in range(6):
                    add(buf, xylo(hz(chord[0] + 36 - [0, 2, 3, 5, 7, 12][j])), t0 + (1.5 + j / 4) * beat, 0.06)
            if stage == 3:
                for k in range(6):
                    add(buf, xylo(hz(arp[k % 4] + 12)), t0 + k * beat / 2, 0.035)
                if bar % 2 == 0:
                    add(buf, sum(choir(hz(n), bar_len * 2, a=0.3) for n in chord), t0, 0.03)
                add(buf, lowpass(tom(73), 300), t0, 0.28)
    return buf[: int((bars * bar_len + 1.5) * SR)]


def render(v):
    name, _, beats, bpms = VARIANTS[v]
    per = 8 if beats == 4 else 16
    parts = [section(v, s, bpms[s], per, s * per) for s in range(4)]
    fade = int(1.5 * SR)
    out = parts[0]
    for p in parts[1:]:
        ramp = np.linspace(0, 1, fade)
        out[-fade:] = out[-fade:] * (1 - ramp) + p[:fade] * ramp
        out = np.concatenate([out, p[fade:]])
    out = out / (np.max(np.abs(out)) + 1e-9)
    if beats == 3:  # les valses : les claquements du xylophone dépassent de tout ; on les arrondit pour remonter le reste
        out = np.tanh(out * 3.0) / np.tanh(3.0)
    out = reverb(out * 0.85, "C")
    end = int(2 * SR)
    out[-end:] *= np.linspace(1, 0, end)
    marks = np.cumsum([0] + [len(p) - fade for p in parts[:-1]]) / SR
    return name, out / (np.max(np.abs(out)) + 1e-9) * 0.85, marks


if __name__ == "__main__":
    for v in sys.argv[1:] or VARIANTS:
        name, out, marks = render(v)
        base = f"musique_v6_{v}_{name}"
        wavfile.write(f"/tmp/{base}.wav", SR, (out * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"/tmp/{base}.wav", "-b:a", "128k", f"art/audio/{base}.mp3"], check=True)
        rms = [round(float(np.sqrt(np.mean(out[int(m * SR):int(m * SR) + 15 * SR] ** 2))), 2) for m in marks]
        print(base, f"{len(out) / SR:.0f} s", "paliers à", [f"{int(m // 60)}:{int(m % 60):02d}" for m in marks], "niveau", rms, "nan", int(np.isnan(out).sum()))
