"""Makes the indoor surfaces and the photographs for frames and screens, assets/tex/in_*.webp, from Poly Haven (CC0).

    python3 source/tools/furniture/textures.py <folder for downloads>

Needs numpy and Pillow. in_<name>_c / _n / _r = colour, normals (OpenGL), roughness. Surfaces that the game tints are pulled to grey and
to one brightness. `floor` (polished 60 cm porcelain tiles) is drawn here. in_photos = 4 x 2 crops of photographed panoramas.
"""
import os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '../../../assets/tex/')
URL = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/%s/%s_%s_2k.jpg'
PANO = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%%20JPG/%s.jpg'
# name: (scan, colour kept, mean brightness, crevice shadow, size, how much stronger the bumps get: fine ones drown in the compression otherwise)
SCANS = {
    'oak': ('wood_floor', .85, .56, .5, 1024, 5),
    'parquet': ('herringbone_parquet', .8, .50, .5, 1024, 5),
    'cement': ('concrete_floor_worn_02', .2, .60, .5, 1024, 1),
    'carpet': ('curly_teddy_natural', 0, .80, .9, 512, 1.5),
    'veneer': ('oak_veneer_01', .30, .80, .4, 1024, 2.5),
    'linen': ('rough_linen', 0, .82, .8, 512, 3),
    'paint': ('white_stucco', 0, .93, .3, 512, 3),
}
# panorama: (degrees to the right, degrees up, field of view)
PHOTOS = [('drakensberg_solitary_mountain', 0, 6, 70), ('bell_park_pier', 180, 4, 75), ('chinese_garden', 0, 6, 75), ('blaubeuren_night', 0, 8, 80),
          ('autumn_park', 90, 6, 75), ('champagne_castle_1', 0, 5, 75), ('between_bridges', 0, 6, 80), ('dusseldorf_bridge', 0, 6, 80)]


def get(url, name):
    p = os.path.join(SRC, name)
    if not os.path.exists(p):
        os.makedirs(SRC, exist_ok=True)
        urllib.request.urlretrieve(url, p + '.part')
        os.rename(p + '.part', p)
    return p


def save(a, name, q, size):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    im.save(os.path.join(OUT, 'in_' + name + '.webp'), quality=q, method=6)


def write(name, c, n, r, size):
    save(c, name + '_c', 82, size); save(n, name + '_n', 86, size); save(np.repeat(r[..., None], 3, 2), name + '_r', 70, size // 2)
    print(name, [os.path.getsize(f'{OUT}in_{name}_{k}.webp') // 1024 for k in 'cnr'], 'KB, mean', c.mean((0, 1)).round(2))


def surface(item):
    name, (src, keep, mean, crevice, size, bumps) = item
    c, n, arm = [np.asarray(Image.open(get(URL % (src, src, k), f'{src}_{k}.jpg')).convert('RGB').resize((size, size), Image.LANCZOS)).astype(np.float32) / 255 for k in ('diff', 'nor_gl', 'arm')]
    grey = c @ np.array([.299, .587, .114], np.float32)
    c = grey[..., None] + (c - grey[..., None]) * keep
    c = c * (mean / c.mean()) * (1 - crevice * (1 - arm[..., :1]))
    n = n * 2 - 1
    n[..., :2] *= bumps
    n = n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5
    write(name, c, n, arm[..., 1], size)


def porcelain():  # 3 x 3 polished tiles of 60 cm with faint clouds and veins, thin grey joints
    S, N, rng = 1024, 3, np.random.default_rng(11)
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    w = S / N
    e = np.minimum(np.minimum(x % w, w - x % w), np.minimum(y % w, w - y % w))
    pid = (np.minimum(y // w, N - 1) * N + np.minimum(x // w, N - 1)).astype(int)
    h = np.clip((e - 1.1) / 1.6, 0, 1)

    def cloud(n):
        g = np.tile(rng.random((n, n)).astype(np.float32), (3, 3))
        return np.asarray(Image.fromarray(g).resize((S * 3, S * 3), Image.BICUBIC))[S:2 * S, S:2 * S]
    f = cloud(5) * .5 + cloud(11) * .3 + cloud(23) * .2
    vein = np.exp(-np.abs(np.sin((f * 9 + rng.random(9)[pid] * 6))) * 26) * cloud(6)
    tone = .87 + (f - .5) * .10 - vein * .13 + (rng.random(9)[pid] - .5) * .035
    c = np.dstack([tone + .006, tone, tone - .012]) * h[..., None] + .56 * (1 - h[..., None])
    dx, dy = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * .7, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .7
    tilt = (rng.random((2, 9)) - .5) * .02  # no floor is laid perfectly flat
    nn = np.dstack([dx + tilt[0][pid], dy + tilt[1][pid], np.ones_like(h)])
    nn = nn / np.linalg.norm(nn, axis=2, keepdims=True) * .5 + .5
    write('floor', c, nn, np.clip(.16 + (cloud(30) - .5) * .10 + (1 - h) * .6, 0, 1), S)


def photo(p):
    name, yaw, up, fov = p
    im = Image.open(get(PANO % name, name + '.jpg')); im.draft('RGB', (4096, 2048)); a = np.asarray(im.convert('RGB'))
    W, H = 512, 320
    t = np.tan(np.radians(fov / 2))
    X, Y = np.meshgrid(np.linspace(-t, t, W * 2), np.linspace(t * H / W, -t * H / W, H * 2))
    u = np.radians(up)
    y, z = Y * np.cos(u) + np.sin(u), np.cos(u) - Y * np.sin(u)
    lon, lat = np.arctan2(X, z) + np.radians(yaw), np.arctan2(y, np.hypot(X, z))
    px = a[((.5 - lat / np.pi) * a.shape[0]).astype(int).clip(0, a.shape[0] - 1), ((lon / (2 * np.pi) + .5) % 1 * a.shape[1]).astype(int) % a.shape[1]]
    return Image.fromarray(px).resize((W, H), Image.LANCZOS)


os.makedirs(SRC, exist_ok=True)
with ThreadPoolExecutor(8) as ex:
    jobs = [ex.submit(surface, i) for i in SCANS.items()] + [ex.submit(porcelain)]
    pics = list(ex.map(photo, PHOTOS))
    for j in jobs:
        j.result()
sheet = Image.new('RGB', (2048, 640))
for i, p in enumerate(pics):
    sheet.paste(p, (i % 4 * 512, i // 4 * 320))
sheet.save(OUT + 'in_photos.webp', quality=80, method=6)
print('photos', os.path.getsize(OUT + 'in_photos.webp') // 1024, 'KB')
