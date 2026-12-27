# Makes assets/fx/fireball.webp: a small 3D gas simulation of a fireball that bursts, rolls and cools to soot, photographed in 36 moments.
# Run: pip install numpy scipy pillow; python3 bake-fireball.py out.webp [grid=160]
# Top half of the picture (6 x 6): red = how solid, green = how hot, blue = light from the front. Bottom half: light from above, right, left.
import sys
from concurrent.futures import ThreadPoolExecutor as Pool
import numpy as np
from scipy import fft
from scipy.ndimage import map_coordinates, gaussian_filter, zoom
from PIL import Image

out, N = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 160
F, TILE, SIDE = 36, 256, 6
rng, pool, f32 = np.random.default_rng(7), Pool(4), np.float32
W = 1.15  # half the width of the box, wide enough that the cloud never touches a side
h = 2 * W / N
ax = (np.arange(N, dtype=f32) + .5) * h - W
X, Y, Z = np.meshgrid(ax, ax + .38, ax, indexing='ij')  # y = 0 is where it goes off
I = np.stack(np.meshgrid(*[np.arange(N, dtype=f32)] * 3, indexing='ij'))
k1, k3 = fft.fftfreq(N, h) * 2 * np.pi, fft.rfftfreq(N, h) * 2 * np.pi
K = [k.astype(f32) for k in np.meshgrid(k1, k1, k3, indexing='ij')]
K2 = K[0] ** 2 + K[1] ** 2 + K[2] ** 2; K2[0, 0, 0] = 1

def noise(s):
    n = gaussian_filter(rng.standard_normal((N,) * 3).astype(f32), s * N / 160, mode='wrap'); return n / n.std()
def look(f, at): return map_coordinates(f, at, order=1, mode='nearest', output=f32)
def flow(v, div):  # keep the gas from piling up, except where it is meant to expand
    V = list(pool.map(lambda a: fft.rfftn(a, workers=2), v)); D = fft.rfftn(div, workers=4)
    q = (1j * (K[0] * V[0] + K[1] * V[1] + K[2] * V[2]) - D) / K2
    return [a.astype(f32) for a in pool.map(lambda i: fft.irfftn(V[i] + 1j * K[i] * q, s=(N,) * 3, workers=2), range(3))]
def curl_push(v, eps):  # brings back the small rolls that the grid smooths away
    g = [np.gradient(a, h) for a in v]
    w = [g[2][1] - g[1][2], g[0][2] - g[2][0], g[1][0] - g[0][1]]
    m = np.sqrt(w[0] ** 2 + w[1] ** 2 + w[2] ** 2); n = np.gradient(m, h); l = np.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2) + 1e-3
    n = [a / l for a in n]
    return [eps * h * (n[1] * w[2] - n[2] * w[1]), eps * h * (n[2] * w[0] - n[0] * w[2]), eps * h * (n[0] * w[1] - n[1] * w[0])]

lump = noise(9) * .5 + noise(4.5) * .32 + noise(2.2) * .18
R = np.sqrt(X ** 2 + Y ** 2 + Z ** 2)
rough = noise(3) * .6 + noise(1.6) * .4
core = np.clip((.21 * (1 + .55 * lump) - R) / .05, 0, 1).astype(f32)
stir = [noise(5) * .7 + noise(2.5) * .5 for _ in range(3)]
heat, soot, v = core.copy(), core * (1 + .3 * lump), [np.zeros((N,) * 3, f32) for _ in range(3)]
steps, shots, t = [], [], 0
times = 2.6 * (np.arange(1, F + 1) / F) ** 1.55
light = lambda s: np.exp(-s * h * 15)

def photo():
    d = np.clip(soot, 0, None); d = d * np.clip((W - np.maximum(np.maximum(abs(X), abs(Z)), abs(Y - .38))) / .15, 0, 1)
    fog = zoom(d, 1, order=1); front = np.cumsum(fog[:, :, ::-1], 2)[:, :, ::-1]  # the camera looks along -z
    see = np.exp(-front * h * 24) * fog
    sh = [light(np.cumsum(fog[:, ::-1], 1)[:, ::-1]), light(np.cumsum(fog[::-1], 0)[::-1]), light(np.cumsum(fog, 0)), light(front)]
    tot = see.sum(2) + 1e-5; a = 1 - np.exp(-fog.sum(2) * h * 24)
    hot = (see * np.clip(heat, 0, 1)).sum(2) / tot
    lit = [(see * s).sum(2) / tot for s in sh]
    im = [np.clip(zoom(np.where(a > .004, c, 0) if c is a else c, TILE / N, order=3), 0, 1).T[::-1] for c in [a, hot, lit[3], *lit[:3]]]
    shots.append(im)

while len(shots) < F:
    speed = max(float(max(abs(a).max() for a in v)), .5); dt = min(.022, 3.2 * h / speed, times[len(shots)] - t + 1e-6)
    push = max(0., 1 - t / .16)
    div = np.clip(heat * 1.6, 0, 1) * 29 * push * np.clip(1 + .6 * lump + .5 * rough, 0, 3)
    c = curl_push(v, 9 if t > .05 else 3)
    gas = np.clip(soot, 0, 1) * (26 * push + 2.2 * np.exp(-t * 1.2))  # it boils
    v = [v[i] + dt * (c[i] + gas * stir[i]) for i in range(3)]; v[1] = v[1] + dt * (4.2 * np.clip(heat, 0, 1) - .12 * np.clip(soot, 0, 1))
    div = div.astype(f32); v = flow(v, div - div.mean())
    drag = np.exp(-dt * 1.1); v = [a * f32(drag) for a in v]
    back = [I[i] - v[i] * f32(dt / h) for i in range(3)]; fwd = [I[i] + v[i] * f32(dt / h) for i in range(3)]
    old = [*v, heat, soot]; new = list(pool.map(lambda a: look(a, back), old))
    undo = list(pool.map(lambda a: look(a, fwd), new[3:]))
    for j in (0, 1):  # a second look sharpens the edges
        n, o = new[3 + j], old[3 + j]; new[3 + j] = np.clip(n + .5 * (o - undo[j]), 0, np.maximum(n * 1.25, .02))
    v, (heat, soot) = new[:3], new[3:]
    thin = np.clip(1 - soot, 0, 1)
    heat = heat * f32(np.exp(-dt * .62)) - f32(dt) * np.clip(.2 + .5 * thin + .26 * rough, 0, 2) * (t > .1); heat = np.clip(heat, 0, 1)
    soot = soot * f32(np.exp(-dt * (.2 if t > .16 else 0)))
    if push > 0: heat = np.maximum(heat, np.clip(soot, 0, 1) * push * .98); soot = np.clip(soot * (1 + dt * 6 * push), 0, 1.3)
    t += dt; steps.append(dt)
    if t >= times[len(shots)] - 1e-5:
        photo(); print(len(shots), round(t, 3), len(steps), 'hot', round(float(heat.max()), 2), flush=True)

pic = np.zeros((SIDE * TILE * 2, SIDE * TILE, 3))
for i, s in enumerate(shots):
    y, x = i // SIDE * TILE, i % SIDE * TILE
    edge = np.clip(np.minimum.outer(np.minimum(np.arange(TILE), np.arange(TILE)[::-1]), np.full(TILE, 999)) / 26, 0, 1); edge = edge * edge.T
    pic[y:y + TILE, x:x + TILE] = np.stack([s[0] * edge, s[1], s[2]], 2); y += SIDE * TILE
    pic[y:y + TILE, x:x + TILE] = np.stack(s[3:], 2)
Image.fromarray((pic * 255 + .5).astype(np.uint8)).save(out, quality=82, method=6)
