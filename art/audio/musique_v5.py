"""Musiques des sections 2 et 3 (Thomas, 2026-12-04 : « propose des musiques pour les sections 2 et 3 »). MAQUETTES, rien en jeu.

Même cadre que la « harpe et cordes » de la section 1 (`musique_v4.py`, variante C, en jeu) : 4 paliers d'alerte, phrase de
16 mesures, tempos lents, pas de grosse caisse. Le MÊME THÈME revient (la mélodie de la section 1), mais sa gamme et ses
instruments changent : on reconnaît le jeu, on entend qu'on est descendu.
  Section 2, la Champignonnière (gamme plus claire, « dorienne » : le si bémol devient si)
    S2A  gouttes et lueurs : lames de bois douces (kalimba), nappe de verre qui respire, gouttes d'eau, tambour de bois
    S2B  bois et flûte     : flûte, clarinettes, cordes pincées ; pastoral, les Kobolds cultivateurs
  Section 3, l'Ossuaire (gamme plus sombre, « phrygienne » : le mi devient mi bémol)
    S3A  chœur de la Lune  : chœur grave, orgue, cloche lointaine, timbale ; solennel, le culte
    S3B  danse macabre     : valse à trois temps, xylophone d'os, cordes pincées, violon seul ; grinçant et drôle
python3 art/audio/musique_v5.py [S2A S2B S3A S3B] → art/audio/musique_v5_<code>_<nom>.mp3
Tout reste faisable en direct dans le jeu (oscillateurs, filtres, bruit, échos)."""
import subprocess
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter

sys.path.insert(0, "art/audio")
from musique_v1 import SR, add, env, hz, lowpass, tom, tone  # noqa: E402
from musique_v4 import MEL16, bell, partials, reverb  # noqa: E402

rng = np.random.default_rng(23)

DM, BB, C, GM, F = (50, 53, 57), (46, 50, 53), (48, 52, 55), (43, 46, 50), (41, 45, 48)
G, AM = (43, 47, 50), (45, 48, 52)
EB, CM = (39, 43, 46), (48, 51, 55)
DORIAN = [DM, G, C, AM, DM, G, G, AM, F, C, G, DM, G, G, AM, AM]
PHRYGIAN = [DM, BB, CM, EB, DM, GM, BB, DM, F, CM, GM, DM, BB, GM, EB, DM]


def remap(note, mode):
    """Le thème de la section 1 dans la gamme de la section."""
    if note <= 0:
        return note
    pc = note % 12
    if mode == "dorian":
        return note + 1 if pc == 10 else note - 1 if pc == 1 else note
    return note - 1 if pc in (4, 1) else note


VARIANTS = {
    "S2A": ("gouttes_et_lueurs", "dorian", 4, [58, 66, 76, 88]),
    "S2B": ("bois_et_flute", "dorian", 4, [60, 68, 78, 90]),
    "S3A": ("choeur_de_la_lune", "phrygian", 4, [54, 62, 70, 80]),
    "S3B": ("danse_macabre", "phrygian", 3, [84, 96, 108, 120]),
}


def bandpass(x, lo, hi):
    b, a = butter(2, [lo / (SR / 2), hi / (SR / 2)], "band")
    return lfilter(b, a, x)


def kalimba(freq, dur=1.2):
    return partials(freq, dur, [1, 0.04, 0, 0.28, 0, 0.06], a=0.003, r=0.3, decay=2.6)


def xylo(freq):
    n = int(0.03 * SR)
    click = bandpass(rng.standard_normal(n), 1500, 6000) * np.exp(-np.arange(n) / SR * 160) * 0.25
    w = partials(freq, 0.35, [1, 0, 0.45, 0, 0, 0.18], a=0.001, r=0.1, decay=9)
    w[:n] += click
    return w


def pizz(freq, dur=0.6):
    return partials(freq, dur, [1, 0.5, 0.3, 0.15, 0.08], a=0.003, r=0.15, decay=4.5)


def flute(freq, dur):
    breath = lowpass(rng.standard_normal(int((dur + 0.5) * SR)), 2500) * 0.02
    w = partials(freq, dur * 0.95, [1, 0.18, 0.05], a=0.09, r=0.5, vib=0.004)
    return w + breath[: len(w)] * env(len(w), 0.09, 0, 1, 0.5, dur)


def clarinet(freq, dur, a=0.08):
    return partials(freq, dur, [1, 0, 0.38, 0, 0.14, 0, 0.05], a=a, r=0.4)


def choir(freq, dur, a=0.5):
    """Voix « oh » : scies légèrement désaccordées avec vibrato, passées dans deux formants."""
    n = int((dur + 1.0) * SR)
    t = np.arange(n) / SR
    w = np.zeros(n)
    for det in (0.994, 1.0, 1.007):
        ph = freq * det * t + 0.004 * freq * det / 5.0 * np.sin(2 * np.pi * (4.6 + det) * t)
        w += 2 * (ph % 1) - 1
    w = bandpass(w, 330, 560) + 0.5 * bandpass(w, 720, 980) + 0.15 * bandpass(w, 2300, 2900)
    return w * env(n, a, 0, 1, 1.0, dur)


def fiddle(freq, dur):
    n = int((dur + 0.25) * SR)
    t = np.arange(n) / SR
    ph = freq * t + 0.005 * freq / 5.6 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t / 0.25)
    return lowpass(2 * (ph % 1) - 1, 2600) * env(n, 0.05, 0, 1, 0.25, dur)


def drop():
    """Une goutte : un petit sifflement qui monte, très court."""
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    f = rng.uniform(900, 1500) * (1 + 6 * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 55)


def wood(freq=110):
    return lowpass(tom(freq), 500)


def glass_pad(chord, dur):
    p = sum(partials(hz(n + 12), dur, [1, 0.12], a=1.5, r=1.5) + 0.5 * partials(hz(n + 24) * 1.002, dur, [1], a=2.0, r=1.5) for n in chord)
    return p * (1 + 0.12 * np.sin(2 * np.pi * np.arange(len(p)) / SR / 6.0))  # elle respire en 6 s, comme les champignons


def melody_notes(cells, slots, mode, beats):
    """(case, note, longueur en temps) pour les cases jouées ; à trois temps on garde les cases 1, 3 et 4."""
    if beats == 3:
        cells = [cells[0], cells[2], cells[3]]
    out = []
    for k in slots:
        if k >= len(cells) or cells[k] <= 0:
            continue
        length = 1
        while k + length < len(cells) and cells[k + length] == -1:
            length += 1
        out.append((k, remap(cells[k], mode), length))
    return out


def section(v, stage, bpm, bars):
    _, mode, beats, _ = VARIANTS[v]
    prog = DORIAN if mode == "dorian" else PHRYGIAN
    beat = 60 / bpm
    bar_len = beats * beat
    buf = np.zeros(int((bars * bar_len + 6) * SR))
    slots = [0] if stage == 0 else [0, 2] if stage == 1 else list(range(beats))
    for bar in range(bars):
        chord = prog[bar % 16]
        t0 = bar * bar_len
        root = hz(chord[0] - 12)
        mel = melody_notes(MEL16[bar % 16], slots, mode, beats)
        arp = [chord[0], chord[2], chord[1] + 12, chord[2]]
        if v == "S2A":
            add(buf, glass_pad(chord, bar_len), t0, 0.028)
            add(buf, tone(hz(38), bar_len, "sine", a=0.3, s=0.9, r=0.5), t0, 0.1)
            for k, n, length in mel:
                add(buf, kalimba(hz(n), max(1.0, length * beat + 0.5)), t0 + k * beat, 0.13)
                if stage == 3 and k == 0:
                    add(buf, kalimba(hz(n - 12)), t0, 0.06)
            # Les gouttes : une ou deux par mesure, jamais sur le temps (elles s'effacent quand l'alerte monte).
            for _ in range(int(rng.integers(1, 3)) if stage < 3 else 1):
                add(buf, drop(), t0 + rng.uniform(0.2, bar_len - 0.2), 0.035)
            # L'arpège de lames : noires dès « agité », croches ensuite ; c'est lui qui presse.
            if stage >= 1:
                div = 1 if stage == 1 else 2
                for k in range(4 * div):
                    add(buf, kalimba(hz(arp[k % 4] + (12 if div == 2 and (k // 4) % 2 else 0)), 0.8), t0 + k * beat / div, 0.055)
                add(buf, partials(root, 2 * beat, [1, 0.3], a=0.02, r=0.4, decay=1.2), t0, 0.2)
            if stage >= 2:
                add(buf, wood(), t0, 0.3)
            if stage == 3:
                add(buf, wood(), t0 + 2 * beat, 0.3)
                add(buf, wood(165), t0 + 3.5 * beat, 0.14)
        elif v == "S2B":
            add(buf, sum(clarinet(hz(n), bar_len, a=0.7) for n in chord), t0, 0.035)
            add(buf, tone(hz(38), bar_len, "sine", a=0.3, s=0.9, r=0.5), t0, 0.1)
            for k, n, length in mel:
                long = 3 if stage == 0 else max(length, 2 if k == 0 else 1.5) if stage == 1 else length
                add(buf, flute(hz(n), long * beat), t0 + k * beat, 0.085)
                if stage == 3 and k == 0:
                    add(buf, clarinet(hz(n - 12), long * beat), t0, 0.04)
            if stage >= 1:
                for k in ((0, 2) if stage < 3 else range(4)):
                    add(buf, pizz(root if k % 2 == 0 else hz(chord[2] - 12)), t0 + k * beat, 0.2)
            if stage >= 2:  # la clarinette répond en arpège
                div = 1 if stage == 2 else 2
                for k in range(4 * div):
                    add(buf, clarinet(hz(arp[k % 4] + 12), beat / div * 0.8, a=0.02), t0 + k * beat / div, 0.035)
            if stage == 3:
                add(buf, lowpass(tom(73), 300), t0, 0.3)
        elif v == "S3A":
            add(buf, sum(partials(hz(n), bar_len, [1, 0.5, 0.2, 0.1], a=0.8, r=1.2) for n in chord), t0, 0.022)
            add(buf, sum(choir(hz(n - 12), bar_len) for n in (chord[0], chord[2])), t0, 0.09)
            add(buf, tone(hz(38), bar_len, "sine", a=0.3, s=0.9, r=0.5), t0, 0.12)
            for k, n, length in mel:
                long = 4 if stage == 0 else max(length, 2) if stage == 1 else length
                add(buf, choir(hz(n), long * beat, a=0.25), t0 + k * beat, 0.16)
                if stage == 3 and k == 0:  # les voix d'hommes à la quinte en dessous, comme un plain-chant
                    add(buf, choir(hz(n - 7), long * beat, a=0.25), t0, 0.09)
            every = [0, 4, 2, 1][stage]
            if every and bar % every == 0:
                add(buf, bell(hz(50)), t0, 0.07 + 0.015 * stage)
            if stage >= 2:
                add(buf, lowpass(tom(73), 300), t0, 0.36)
                for k in range(4):  # les cordes graves qui marchent
                    add(buf, lowpass(tone(root, beat * 0.7, "saw", a=0.04, d=0.2, s=0.6, r=0.2, detune=0.004), 500), t0 + k * beat, 0.07)
            if stage == 3:
                add(buf, lowpass(tom(73), 300), t0 + 2 * beat, 0.36)
        else:  # S3B, la valse des os : « poum » à la basse, « tchic-tchic » au xylophone
            add(buf, sum(choir(hz(n), bar_len, a=0.6) for n in chord), t0, 0.022)
            add(buf, pizz(root, 0.9), t0, 0.3)
            if stage >= 1:
                for k in (1, 2):
                    for n in chord[1:]:
                        add(buf, xylo(hz(n + 12)), t0 + k * beat, 0.05)
            for k, n, length in mel:
                if stage < 2:
                    add(buf, xylo(hz(n)), t0 + k * beat, 0.16)
                else:
                    add(buf, fiddle(hz(n), length * beat * 0.92), t0 + k * beat, 0.055)
                    add(buf, xylo(hz(n + 12)), t0 + k * beat, 0.07)
            if stage >= 2 and bar % 2 == 1:  # un os qui dégringole en fin de phrase
                for j, n in enumerate([chord[2] + 24, chord[1] + 24, chord[0] + 24]):
                    add(buf, xylo(hz(n)), t0 + (2 + j / 3) * beat, 0.07)
            if stage == 3:
                for k in range(6):
                    add(buf, xylo(hz(arp[k % 4] + 12)), t0 + k * beat / 2, 0.04)
                add(buf, lowpass(tom(73), 300), t0, 0.3)
    return buf[: int((bars * bar_len + 1.5) * SR)]


def render(v):
    name, _, beats, bpms = VARIANTS[v]
    scale = 1 if beats == 4 else 2  # la valse : des mesures plus courtes, donc deux fois plus
    parts = [section(v, s, bpms[s], b * scale) for s, b in enumerate([8, 8, 8, 12])]
    fade = int(1.5 * SR)
    out = parts[0]
    for p in parts[1:]:
        ramp = np.linspace(0, 1, fade)
        out[-fade:] = out[-fade:] * (1 - ramp) + p[:fade] * ramp
        out = np.concatenate([out, p[fade:]])
    out = reverb(out / (np.max(np.abs(out)) + 1e-9) * 0.85, "C")
    end = int(2 * SR)
    out[-end:] *= np.linspace(1, 0, end)
    marks = np.cumsum([0] + [len(p) - fade for p in parts[:-1]]) / SR
    return name, out / (np.max(np.abs(out)) + 1e-9) * 0.85, marks


if __name__ == "__main__":
    for v in sys.argv[1:] or VARIANTS:
        name, out, marks = render(v)
        base = f"musique_v5_{v}_{name}"
        wavfile.write(f"/tmp/{base}.wav", SR, (out * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"/tmp/{base}.wav", "-b:a", "128k", f"art/audio/{base}.mp3"], check=True)
        rms = [round(float(np.sqrt(np.mean(out[int(m * SR):int(m * SR) + 15 * SR] ** 2))), 2) for m in marks]
        print(base, f"{len(out) / SR:.0f} s", "paliers à", [f"{int(m // 60)}:{int(m % 60):02d}" for m in marks], "niveau", rms, "crête", round(float(np.max(np.abs(out))), 2), "nan", int(np.isnan(out).sum()))
