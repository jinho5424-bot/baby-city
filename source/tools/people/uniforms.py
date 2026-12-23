# Korean 119 uniforms on the Rocketbox paramedics and firefighter, run before textures.py:
#   python3 -I uniforms.py <Textures folder> medic|fire <Korean .ttf>
# Rewrites <id>_body_color.tga: rescue orange instead of blue, "119 구급대" / "119 소방" on the back, a 119 patch over the foreign badges.
import sys, glob, os, re
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
src, who, ttf = sys.argv[1:4]
f = [p for p in glob.glob(os.path.join(src, '*_body_color*.tga')) if not p.endswith('_body_color.tga')] or glob.glob(os.path.join(src, '*_body_color.tga'))
im = Image.open(f[0]).convert('RGB'); out = re.sub(r'_body_color.*', '_body_color.tga', f[0])
if who == 'medic':
    h = np.asarray(im.convert('HSV')).copy(); m = (h[..., 0] > 135) & (h[..., 0] < 190) & (h[..., 1] > 90)
    h[..., 0] = np.where(m, 9, h[..., 0]); h[..., 1] = np.where(m, h[..., 1] * .93, h[..., 1]).astype('u1'); im = Image.fromarray(h, 'HSV').convert('RGB')
    label, text, ink, badges = (822, 598, 1212, 672), '119 구급대', (22, 22, 24), [(1177, 1055, 48, 56), (1748, 1112, 40, 50)]
    letters = lambda a: a.max(2) < 135
else:
    label, text, ink, badges = (912, 498, 1132, 582), '119 소방', (176, 20, 26), [(282, 1257, 50, 64), (1759, 1257, 50, 64)]
    letters = lambda a: a[..., 0].astype(int) - a[..., 1] > 45
# rub the English letters out of the label, then write on it (the back is upside down in this texture)
a = np.asarray(im.crop(label)).copy(); bad = np.asarray(Image.fromarray((letters(a) * 255).astype('u1')).filter(ImageFilter.MaxFilter(9))) > 0
a[bad] = np.median(a[~bad], 0); im.paste(Image.fromarray(a), label[:2])
W, H = label[2] - label[0], label[3] - label[1]; font = ImageFont.truetype(ttf, 200); b = font.getbbox(text)
t = Image.new('L', (b[2] - b[0], b[3] - b[1]), 0); ImageDraw.Draw(t).text((-b[0], -b[1]), text, font=font, fill=255)
k = min((W - 20) / t.width, (H - 14) / t.height); t = t.resize((int(t.width * k), int(t.height * k)), Image.LANCZOS).rotate(180); im.paste(ink, (label[0] + (W - t.width) // 2, label[1] + (H - t.height) // 2), t)
for x, y, rx, ry in badges:
    p = Image.new('RGBA', (rx * 8, ry * 8), 0); d = ImageDraw.Draw(p); d.ellipse((0, 0, rx * 8 - 1, ry * 8 - 1), fill=(214, 170, 66)); d.ellipse((24, 24, rx * 8 - 25, ry * 8 - 25), fill=(24, 34, 70) if who == 'medic' else (166, 22, 28))
    g = ImageFont.truetype(ttf, int(rx * 3.6)); d.text((rx * 4, ry * 4), '119', font=g, fill='white', anchor='mm'); p = p.resize((rx * 2, ry * 2), Image.LANCZOS); im.paste(p, (x - rx, y - ry), p)
im.save(out)
