# Efectos hechos con código, sin coste: cucharilla en la taza y pizzicato de comedia.
# Uso: python3 scripts/video/recursos/sintesis.py
import os, subprocess
import numpy as np
R = 48000; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sfx/"); rng = np.random.default_rng(7)
def guarda(n, x):
    x = np.asarray(x); x = x / np.abs(x).max() * 0.8
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", "-b:a", "160k", D + n + ".mp3"], input=x.astype(np.float32).tobytes(), check=True)
def filtro(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R); return np.fft.irfft(F * (1 / (1 + (lo / np.maximum(f, 1)) ** 4)) * (1 / (1 + (f / hi) ** 4)), len(x))
def sala(x, seg=0.35, g=0.12): # reverberación corta: ruido que decae, distinto en cada oído
    n = int(seg * R); t = np.arange(n) / R; out = []
    for _ in range(2):
        h = filtro(rng.normal(size=n), 250, 5000) * np.exp(-t * 14); h /= np.sqrt((h ** 2).sum()); N = len(x) + n
        out.append(np.concatenate([x, np.zeros(n)]) + g * np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(h, N), N))
    return np.stack(out, 1)
def cuchara(dur=9.0):
    x = np.zeros(int(dur * R)); t = 0.25
    while t < dur - 0.6:
        fuerte = rng.uniform(0.35, 1); n = int(0.35 * R); u = np.arange(n) / R; c = np.zeros(n)
        for f, a, d in [(2350, 1, 30), (3710, .7, 42), (5240, .45, 60), (7180, .25, 85), (1180, .35, 38)]: c += a * np.sin(2 * np.pi * f * rng.uniform(.985, 1.015) * u + rng.uniform(0, 6)) * np.exp(-u * d * rng.uniform(.9, 1.3))
        c += 0.5 * filtro(rng.normal(size=n), 2500, 9000) * np.exp(-u * 260); i = int(t * R); x[i:i + n] += fuerte * c[:len(x) - i]
        t += 0.36 + rng.uniform(-.05, .05) if rng.random() < .75 else 0.18
    u = np.arange(len(x)) / R; roce = filtro(rng.normal(size=len(x)), 900, 3200) * (0.55 + 0.45 * np.sin(2 * np.pi * u / 0.72)) ** 2
    return sala(x * 0.5 + roce * 0.10)
def cuerda(midi, dur=0.9, v=1.0): # Karplus-Strong con caja de madera
    f = 440 * 2 ** ((midi - 69) / 12); n = int(dur * R); P = R / f - 0.5; N = int(P); fr = P - N
    b = filtro(rng.uniform(-1, 1, N + 2), 80, 3800 * v + 900); y = np.zeros(n + N + 2); y[:N + 2] = b
    for i in range(N + 2, n + N + 2): y[i] = 0.991 * ((1 - fr) * (y[i - N] + y[i - N - 1]) / 2 + fr * (y[i - N - 1] + y[i - N - 2]) / 2)
    y = y[:n]; u = np.arange(n) / R; y *= np.exp(-u * 4.2) * np.minimum(1, u / 0.002)
    return v * (y + 0.5 * filtro(y, 180, 520))
def pizzicato():
    b = 60 / 104 / 2; x = np.zeros(int(19.5 * R)) # corcheas a 104
    def pon(k, y, g=1): i = int((k * b + rng.uniform(-.006, .006)) * R) if k else 0; y = y[:len(x) - i]; x[i:i + len(y)] += g * y
    bajo = [45, 52, 45, 52, 50, 57, 50, 57, 52, 59, 52, 56, 45, 52, 57, 52]
    mel = [(1, 69), (3, 72), (4, 71), (5, 69), (7, 76), (9, 74), (11, 77), (12, 76), (13, 74), (15, 72), (17, 71), (19, 74), (20, 72), (21, 71), (23, 68), (25, 69), (26, 71), (27, 72), (29, 76), (31, 81)]
    caja = lambda f: np.sin(2 * np.pi * f * np.arange(int(.09 * R)) / R) * np.exp(-np.arange(int(.09 * R)) / R * 70)
    for vuelta in range(2):
        for i, m in enumerate(bajo): pon(vuelta * 32 + i * 2, cuerda(m, 1.1, .9), 1.0)
        for k, m in mel: pon(vuelta * 32 + k, cuerda(m, .7, 1), .8)
        for k in range(vuelta * 32, vuelta * 32 + 32): 
            if k % 4 == 2: pon(k, caja(820), .16)
            if vuelta and k % 8 == 7: pon(k, caja(1100), .14)
        if vuelta:
            for i in range(0, 32, 2): pon(32 + i + 1, cuerda(bajo[i // 2] + 12, .5, .7), .45)
    return sala(filtro(x, 60, 7000), .6, .22)
guarda("cuchara", cuchara()); guarda("pizzicato", pizzicato())
