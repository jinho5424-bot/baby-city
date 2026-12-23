"""Makes the street and wall textures in assets/tex/ from Poly Haven scans (CC0), plus two drawn here: stone panels and wall tiles.

    python3 source/tools/textures/build.py <folder for downloads>

Needs numpy and Pillow. Writes <name>_c (colour, with the scan's crevice shadows in it), <name>_n (normals, OpenGL) and
<name>_r (roughness). Colours of anything that the game tints are pulled towards grey and to one brightness, so a tint comes out
as the colour it says. After this run `npm run build` (assets are loaded by content hash).
"""
import os, sys, urllib.request
import numpy as np
from PIL import Image

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '../../../assets/tex/')
URL = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/%s/%s_%s_2k.jpg'
S = 1024

# name: (scan, how much of its own colour is kept, mean brightness 0..1 sRGB or None, crevice shadow)
SCANS = {
    'street': ('asphalt_04', .35, .40, .6),
    'brick': ('red_brick', .62, .62, .8),
    'cladding': ('exterior_wall_cladding_02', .75, .50, .8),
    'concrete': ('concrete_wall_008', .35, .74, .8),
    'metal': ('corrugated_iron_02', .15, .74, .8),
    'paving': ('pavement_03', .55, .62, .8),
}


def scan(name, kind):
    path = os.path.join(SRC, f'{name}_{kind}.jpg')
    if not os.path.exists(path):
        os.makedirs(SRC, exist_ok=True)
        urllib.request.urlretrieve(URL % (name, name, kind), path)
    return np.asarray(Image.open(path).convert('RGB').resize((S, S), Image.LANCZOS)).astype(np.float32) / 255


def save(a, name, q, size=S):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    if size != S:
        im = im.resize((size, size), Image.LANCZOS)
    im.save(os.path.join(OUT, name + '.webp'), quality=q, method=6)


def normals(h, k):
    dx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.dstack([dx, dy, np.ones_like(h)])
    return n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5


def write(name, c, n, r):
    save(c, name + '_c', 80)
    save(n, name + '_n', 78)
    save(np.repeat(r[..., None], 3, 2), name + '_r', 70, 512)
    print(name, [os.path.getsize(f'{OUT}{name}_{k}.webp') // 1024 for k in 'cnr'], 'KB, mean', c.mean((0, 1)).round(2))


rng = np.random.default_rng(7)


def cloud(cells):
    """soft tileable noise, 0..1"""
    g = rng.random((cells, cells)).astype(np.float32)
    big = np.tile(g, (3, 3))
    im = np.asarray(Image.fromarray(big).resize((S * 3, S * 3), Image.BICUBIC))[S:2 * S, S:2 * S]
    return np.clip(im, 0, 1)


def panels(nx, ny, joint, bevel):
    """a grid of nx x ny panels: (which panel, height 0..1 falling off into the joints)"""
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    w, h = S / nx, S / ny
    ex = np.minimum(x % w, w - 1 - x % w)
    ey = np.minimum(y % h, h - 1 - y % h)
    e = np.minimum(ex, ey)
    return (y // h * nx + x // w).astype(int), np.clip((e - joint) / bevel, 0, 1)


def stone():  # sawn granite panels, 1.2 x 0.6 m each
    pid, h = panels(2, 4, 1.5, 3)
    grain = rng.random((S, S)).astype(np.float32)
    grain = (grain + np.roll(grain, 1, 0) + np.roll(grain, 1, 1) + np.roll(grain, (1, 1), (0, 1))) / 4
    speck = np.where(grain > .72, .10, 0) - np.where(grain < .27, .16, 0)
    tone = .74 + speck + (cloud(9) - .5) * .06 + (grain - .5) * .08 + (rng.random(8) - .5)[pid] * .09
    warm = (rng.random(8) - .5)[pid] * .02
    c = np.dstack([tone + warm + .012, tone, tone - warm - .02]) * (.34 + .66 * h[..., None])
    write('stone', c, normals(h * 1.6 + grain * .10, 1.2), np.clip(.46 + (cloud(20) - .5) * .18 + (1 - h) * .4, 0, 1))


def tile():  # glazed wall tiles, 0.2 x 0.1 m each
    pid, h = panels(8, 16, 2.2, 3)
    tone = .80 + (rng.random(128) - .5)[pid] * .12 + (cloud(40) - .5) * .05
    warm = (rng.random(128) - .5)[pid] * .025
    c = np.dstack([tone + warm + .01, tone, tone - warm - .015])
    grout = .50 + (cloud(24)[..., None] - .5) * .2
    c = c * h[..., None] + grout * (1 - h[..., None])
    tilt = np.zeros((S, S), np.float32)  # no tile sits perfectly straight: that is what breaks up its reflection
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    tilt += (rng.random(128) - .5)[pid] * (x % 128) / 128 * .9 + (rng.random(128) - .5)[pid] * (y % 64) / 64 * .6
    write('tile', c, normals(h * 1.8 + tilt * 1.1 * h + cloud(60) * .12, 1.), np.clip(.24 + (cloud(30) - .5) * .16 + (1 - h) * .6, 0, 1))


for name, (src, keep, mean, crevice) in SCANS.items():
    c, n, arm = scan(src, 'diff'), scan(src, 'nor_gl'), scan(src, 'arm')
    grey = c @ np.array([.299, .587, .114], np.float32)
    c = grey[..., None] + (c - grey[..., None]) * keep
    c *= mean / c.mean()
    c *= 1 - crevice * (1 - arm[..., :1])
    write(name, c, n, arm[..., 1])
stone()
tile()
