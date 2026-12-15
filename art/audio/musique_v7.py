"""Valse de l'Ossuaire, troisième tour (Thomas, 2026-12-15 : « creuse la valse ; c'est trop incisif, trop présent, ça doit
rester une musique de fond »). MAQUETTES, rien en jeu. Suite de `musique_v6.py` (D1 et D2 jugées trop présentes ;
pour la section 2, G2 « lueurs » est retenue).

Ce qui est retiré pour les trois : le xylophone et ses claquements, le violon nu, les osselets, les os qui dégringolent.
Ce qui reste : la valse (trois temps, « poum » puis deux temps légers), le thème puis la réponse de la section, la gamme
sombre. Attaques adoucies, aigus coupés, mélodie plus rare et plus tenue, tempos plus lents.
  W1  valse en sourdine : cordes pincées très douces pour l'accompagnement, mélodie aux cordes frottées feutrées
  W2  valse lointaine   : comme entendue de la pièce d'à côté ; orgue-flûte, harpe sourde, un tic de bois à peine audible
  W3  valse fredonnée   : un chœur qui fredonne bouche fermée fait tout, la basse, les deux temps et la mélodie
python3 art/audio/musique_v7.py [W1 W2 W3] → art/audio/musique_v7_<code>_<nom>.mp3"""
import subprocess
import sys
import numpy as np
from scipy.io import wavfile

sys.path.insert(0, "art/audio")
from musique_v1 import SR, add, hz, lowpass, tom, tone  # noqa: E402
from musique_v4 import bell, partials, reverb  # noqa: E402
from musique_v5 import choir  # noqa: E402
from musique_v6 import bar_content, marimba, notes  # noqa: E402

VARIANTS = {
    "W1": ("valse_en_sourdine", [66, 72, 80, 90]),
    "W2": ("valse_lointaine", [70, 76, 84, 94]),
    "W3": ("valse_fredonnee", [60, 66, 74, 84]),
}


def soft_pluck(freq, dur=1.0):
    """Corde pincée avec la pulpe du doigt : attaque ronde, peu d'aigus."""
    return lowpass(partials(freq, dur, [1, 0.35, 0.12, 0.04], a=0.014, r=0.3, decay=2.2), 1800)


def bowed(freq, dur):
    """Cordes frottées avec sourdine : entrée lente, léger vibrato, timbre feutré."""
    return lowpass(partials(freq, dur, [1, 0.45, 0.22, 0.1, 0.05], a=0.2, r=0.6, vib=0.003), 1100)


def organ_flute(freq, dur):
    return partials(freq, dur, [1, 0.15, 0.04], a=0.16, r=0.7)


def hum(freq, dur, a=0.35):
    return lowpass(choir(freq, dur, a=a), 1200)


def strings_pad(chord, dur):
    return lowpass(sum(tone(hz(n), dur, "saw", a=1.2, d=0.3, s=0.9, r=1.2, detune=0.005) for n in chord), 700)


def section(v, stage, bpm, bars, first_bar):
    beat = 60 / bpm
    bar_len = 3 * beat
    buf = np.zeros(int((bars * bar_len + 6) * SR))
    slots = [0] if stage == 0 else [0, 2] if stage == 1 else [0, 1, 2]
    for i in range(bars):
        bar = first_bar + i
        chord, cells = bar_content("phrygian", bar)
        t0 = i * bar_len
        root = hz(chord[0] - 12)
        mel = notes(cells, slots, 3)
        if v == "W1":
            add(buf, strings_pad(chord, bar_len), t0, 0.03)
            add(buf, soft_pluck(root, 1.4), t0, 0.22)
            if stage >= 1:  # les deux temps légers : deux notes de l'accord, à peine posées
                for k in (1, 2):
                    for n in chord[1:]:
                        add(buf, soft_pluck(hz(n + 12), 0.5), t0 + k * beat, 0.03 + 0.006 * stage)
            for k, n, length in mel:
                long = 2.7 if stage == 0 else max(length, 1.5) if stage == 1 else length + 0.3
                add(buf, bowed(hz(n), long * beat), t0 + k * beat, 0.085)
                if stage == 3 and k == 0:
                    add(buf, bowed(hz(n - 12), long * beat), t0, 0.045)
            if stage == 3 and bar % 2 == 0:
                add(buf, lowpass(tom(73), 220), t0, 0.22)
        elif v == "W2":
            add(buf, sum(partials(hz(n), bar_len, [1, 0.4, 0.12], a=0.9, r=1.2) for n in chord), t0, 0.022)
            add(buf, partials(root, 1.6, [1, 0.25], a=0.02, r=0.4, decay=1.4), t0, 0.22)
            if stage >= 1:
                for k in (1, 2):
                    add(buf, soft_pluck(hz(chord[1] + 12), 0.5), t0 + k * beat, 0.04)
                    add(buf, soft_pluck(hz(chord[2] + 12), 0.5), t0 + k * beat + 0.03, 0.035)
            for k, n, length in mel:
                long = 2.7 if stage == 0 else max(length, 1.5) if stage == 1 else length + 0.2
                add(buf, organ_flute(hz(n), long * beat), t0 + k * beat, 0.09)
            if stage >= 2:  # le seul rappel des os : un tic de bois, loin
                for k in (1, 2):
                    add(buf, marimba(hz(chord[2] + 24), 0.25), t0 + k * beat, 0.022)
            if stage == 3:
                add(buf, organ_flute(hz(chord[0] + 12), bar_len), t0, 0.03)
                if bar % 2 == 0:
                    add(buf, lowpass(tom(73), 220), t0, 0.2)
        else:  # W3 : tout est fredonné
            add(buf, hum(hz(chord[0] - 12), 2.4 * beat, a=0.12), t0, 0.2)  # « poum » : les voix graves
            for k in (1, 2):  # les deux temps : l'accord soufflé, plus court
                add(buf, sum(hum(hz(n), 0.6 * beat, a=0.1) for n in chord[1:]), t0 + k * beat, 0.035 + (0.012 * stage if stage else -0.015))
            for k, n, length in mel:
                long = 2.7 if stage == 0 else max(length, 1.5) if stage == 1 else length + 0.2
                add(buf, hum(hz(n), long * beat, a=0.25), t0 + k * beat, 0.15)
                if stage == 3 and k == 0:
                    add(buf, hum(hz(n - 7), long * beat, a=0.25), t0, 0.07)
            if bar % 8 == 0 and stage >= 1:
                add(buf, lowpass(bell(hz(50)), 1500), t0, 0.04)
            if stage >= 2:
                add(buf, lowpass(tone(root, 1.2 * beat, "saw", a=0.08, d=0.2, s=0.6, r=0.3, detune=0.004), 420), t0, 0.07)
            if stage == 3:
                add(buf, lowpass(tom(73), 220), t0, 0.22)
    return buf[: int((bars * bar_len + 1.5) * SR)]


def render(v):
    name, bpms = VARIANTS[v]
    parts = [section(v, s, bpms[s], 16, s * 16) for s in range(4)]
    fade = int(1.5 * SR)
    out = parts[0]
    for p in parts[1:]:
        ramp = np.linspace(0, 1, fade)
        out[-fade:] = out[-fade:] * (1 - ramp) + p[:fade] * ramp
        out = np.concatenate([out, p[fade:]])
    out = reverb(out / (np.max(np.abs(out)) + 1e-9) * 0.85, "C")
    if v == "W2":  # de la pièce d'à côté : les aigus restent derrière le mur
        out = lowpass(out, 1500)
    end = int(2 * SR)
    out[-end:] *= np.linspace(1, 0, end)
    marks = np.cumsum([0] + [len(p) - fade for p in parts[:-1]]) / SR
    return name, out / (np.max(np.abs(out)) + 1e-9) * 0.85, marks


def brightness(x):
    """Part de l'énergie au-dessus de 2 kHz et « piquant » (crête sur niveau moyen) : deux mesures de la présence."""
    spec = np.abs(np.fft.rfft(x[: 60 * SR])) ** 2
    f = np.fft.rfftfreq(min(len(x), 60 * SR), 1 / SR)
    return round(float(spec[f > 2000].sum() / spec.sum() * 100), 1), round(float(np.max(np.abs(x)) / np.sqrt(np.mean(x ** 2))), 1)


if __name__ == "__main__":
    for v in sys.argv[1:] or VARIANTS:
        name, out, marks = render(v)
        base = f"musique_v7_{v}_{name}"
        wavfile.write(f"/tmp/{base}.wav", SR, (out * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"/tmp/{base}.wav", "-b:a", "128k", f"art/audio/{base}.mp3"], check=True)
        hi, crest = brightness(out)
        print(base, f"{len(out) / SR:.0f} s", "paliers à", [f"{int(m // 60)}:{int(m % 60):02d}" for m in marks], f"aigus {hi} %", f"piquant {crest}", "nan", int(np.isnan(out).sum()))
