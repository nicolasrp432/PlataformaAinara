# Ajusta los tiempos por palabra a los silencios reales de la toma.
# ElevenLabs reparte las indicaciones entre corchetes sobre la voz y descoloca las pausas.
# Uso: python3 pausas.py <id-voz> …   (lee y reescribe recursos/voz/<id-voz>.json)
import json, os, re, subprocess, sys
import numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "recursos/voz/")
R, H = 16000, 160 # pasos de 10 ms
def silencios(f, minimo=0.16):
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-af", "highpass=f=90", "-f", "f32le", "-ac", "1", "-ar", str(R), "-"], capture_output=True, check=True).stdout, np.float32)
    n = len(x) // H; e = np.sqrt(np.mean(x[:n * H].reshape(n, H) ** 2, axis=1)) + 1e-9; db = 20 * np.log10(e)
    alto = np.percentile(db, 90); mudo = db < alto - 32; out = []; i = 0
    while i < n:
        j = i
        while j < n and mudo[j]: j += 1
        if j > i and (j - i) / 100 >= minimo: out.append((i / 100, j / 100))
        i = max(j, i + 1)
    return out, n / 100
for v in sys.argv[1:]:
    W = json.load(open(D + v + ".json")); sil, fin = silencios(D + v + ".mp3")
    ini = sil.pop(0)[1] if sil and sil[0][0] < 0.05 else 0.0
    cola = sil.pop()[0] if sil and sil[-1][1] > fin - 0.05 else fin
    N = len(W) - 1
    peso = lambda w: 0 if re.search(r"[.?!…:]»?$", w) else 0.25 if re.search(r"[,;]»?$", w) else 1.6
    c = lambda s, i: abs((s[0] + s[1]) / 2 - (W[i]["end"] + W[i + 1]["start"]) / 2) + peso(W[i]["text"]) + (0.5 if peso(W[i]["text"]) and s[1] - s[0] > 0.6 else 0)
    # emparejado en orden: cada silencio con una frontera entre palabras, o suelto (1,4)
    M = len(sil); F = np.full((M + 1, N + 1), 1e9); F[0] = 0; B = {}
    for a in range(1, M + 1):
        for b in range(N + 1):
            op = [(F[a - 1][b] + 1.4, "s")]
            if b: op += [(F[a][b - 1], "p"), (F[a - 1][b - 1] + c(sil[a - 1], b - 1), "m")]
            F[a][b], B[a, b] = min(op)
    a, b, par = M, N, []
    while a:
        k = B[a, b]
        if k == "m": par.append((b - 1, sil[a - 1])); a -= 1; b -= 1
        elif k == "p": b -= 1
        else: a -= 1
    par.reverse(); tr = []; i0, t0 = 0, max(ini, 0)
    for i, (x, y) in par + [(N, (cola, cola))]: tr.append((i0, i, t0, x)); i0, t0 = i + 1, y
    d0 = [w["end"] for w in W]
    for i, j, x, y in tr: # dentro de cada tramo hablado, reparto por letras y por el tiempo original
        L = [len(re.sub(r"\W", "", w["text"])) + 1.2 for w in W[i:j + 1]]; o = [max(w["end"] - w["start"], 0.05) for w in W[i:j + 1]]; o = [min(q, 0.13 * l) for q, l in zip(o, L)]
        p = np.array([0.5 * l / sum(L) + 0.5 * q / sum(o) for l, q in zip(L, o)]); q = x + np.concatenate([[0], np.cumsum(p)]) * (y - x)
        for k, w in enumerate(W[i:j + 1]): w["start"], w["end"] = round(float(q[k]), 3), round(float(q[k + 1]), 3)
    json.dump(W, open(D + v + ".json", "w"), ensure_ascii=False)
    sin = [w["text"] for i, w in enumerate(W[:-1]) if re.search(r"[.?!…]»?$", w["text"]) and i not in {p[0] for p in par}]
    raras = [W[i]["text"] for i, s in par if peso(W[i]["text"]) > 1]
    vel = [(round((j - i + 1) / max(y - x, .01), 1), W[i]["text"]) for i, j, x, y in tr]
    print(v, f"{len(par)}/{M} silencios · mayor cambio {max(abs(a - w['end']) for a, w in zip(d0, W)):.2f} s · frases sin pausa: {sin} · pausas a media frase: {raras} · tramos raros: {[q for q in vel if q[0] > 6.5 or q[0] < 0.8]}")
