# Bakes the desk of the Vox style: a relief map of South Asia, newspapers, squared paper and yellow card on a table.
# Coastlines: Natural Earth. Relief: NOAA ETOPO1. Both are public domain (data file from claude-animation-skills, MIT).
import json, base64, io, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
root, out = sys.argv[1], sys.argv[2]
d = json.load(open(root + '/skills/animation-skills/skills/vox/world.json'))
rel = d['relief']; rel = rel.split(',')[-1] if rel.startswith('data:') else rel
R = np.asarray(Image.open(io.BytesIO(base64.b64decode(rel))).convert('L')).astype(np.float32)
W, H = 3600, 3600; rg = np.random.default_rng(7)
def noise(w, h, cell, seed):
    r = np.random.default_rng(seed).random((h // cell + 3, w // cell + 3)).astype(np.float32)
    return np.asarray(Image.fromarray((r * 255).astype(np.uint8)).resize((w + cell, h + cell), Image.BICUBIC)).astype(np.float32)[:h, :w] / 255 - .5
def fibre(a, amount, seed):
    h, w = a.shape[:2]; n = noise(w, h, 3, seed) * .5 + noise(w, h, 11, seed + 1) * .35 + noise(w, h, 90, seed + 2) * .8
    return np.clip(a + n[..., None] * amount, 0, 255)
def lay(desk, img, cx, cy, turn, sh=26, a=.5):
    im = img.convert('RGBA').rotate(turn, Image.BICUBIC, expand=True); x, y = int(cx - im.width / 2), int(cy - im.height / 2)
    for blur, dx, dy, k in ((sh, 16, 26, a), (5, 3, 5, .45)):
        m = Image.new('L', desk.size, 0); m.paste(im.getchannel('A').point(lambda v: int(v * k)), (x + dx, y + dy)); m = m.filter(ImageFilter.GaussianBlur(blur)); desk.paste((44, 28, 10), (0, 0), m)
    desk.paste(im, (x, y), im)
def crease(a, xs, ys):
    h, w = a.shape[:2]
    for list_, n in ((xs, w), (ys, h)):
        for i, c in enumerate(list_):
            t = np.arange(n, dtype=np.float32) - c; s = (1 if i % 2 else -1) * np.exp(-np.abs(t) / 130) * np.sign(t) * 13 + np.exp(-(t / 2.2) ** 2) * 26 - np.exp(-((t - 6) / 4) ** 2) * 20
            a += s[None, :, None] if n == w and list_ is xs else s[:, None, None]
    return np.clip(a, 0, 255)
def paper(w, h, col, seed, k=26): return fibre(np.ones((h, w, 3), np.float32) * np.array(col, np.float32), k, seed)
def pic(a): return Image.fromarray(a.astype(np.uint8))

# the map: an equal-area view centred on Nepal
MW, MH, PPU = 2640, 2360, 330. ; la0, lo0 = np.radians(25.), np.radians(84.)
yy, xx = np.mgrid[0:MH, 0:MW].astype(np.float32); X, Y = (xx - MW / 2) / PPU / 6.371, -(yy - MH / 2) / PPU / 6.371
rho = np.maximum(np.hypot(X, Y), 1e-9); c = 2 * np.arcsin(np.minimum(rho / 2, 1)); la = np.arcsin(np.cos(c) * np.sin(la0) + Y * np.sin(c) * np.cos(la0) / rho); lo = lo0 + np.arctan2(X * np.sin(c), rho * np.cos(la0) * np.cos(c) - Y * np.sin(la0) * np.sin(c))
u = ((lo / 2 / np.pi + .5) % 1) * R.shape[1] - .5; v = (.5 - la / np.pi) * R.shape[0] - .5
def cubic(R, v, u):
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = u - iu, v - iv
    w = lambda f: (((-.5 * f + 1) * f - .5) * f, (1.5 * f - 2.5) * f * f + 1, ((-1.5 * f + 2) * f + .5) * f, (.5 * f - .5) * f * f); a, b = w(fu), w(fv); s = 0
    for j in range(4):
        for i in range(4): s = s + R[np.clip(iv + j - 1, 0, R.shape[0] - 1), (iu + i - 1) % R.shape[1]] * a[i] * b[j]
    return s
hill = cubic(R, v, u) - 128
def at(lon, lat):
    lat, lon = np.radians(lat), np.radians(lon); k = np.sqrt(2 / np.maximum(1e-6, 1 + np.sin(la0) * np.sin(lat) + np.cos(la0) * np.cos(lat) * np.cos(lon - lo0)))
    return MW / 2 + k * np.cos(lat) * np.sin(lon - lo0) * 6.371 * PPU, MH / 2 - k * (np.cos(la0) * np.sin(lat) - np.sin(la0) * np.cos(lat) * np.cos(lon - lo0)) * 6.371 * PPU
S2 = 2; mask = Image.new('L', (MW * S2, MH * S2), 0); dr = ImageDraw.Draw(mask); lines = []
def rings(key, fill):
    for r in d[key]:
        r = np.array(r, np.float32).reshape(-1, 2) / 100; dl = np.abs((r[:, 0] - 84 + 180) % 360 - 180)
        if dl.min() > 70 or dl.max() > 150: continue
        x, y = at(r[:, 0], r[:, 1]); P = list(zip((x * S2).tolist(), (y * S2).tolist()))
        if len(P) > 2: dr.polygon(P, fill=fill); lines.append(P)
rings('land', 255); rings('holes', 0); rings('lakes', 0)
land = np.asarray(mask.resize((MW, MH), Image.LANCZOS)).astype(np.float32)[..., None] / 255
ink = Image.new('L', (MW * S2, MH * S2), 0); di = ImageDraw.Draw(ink); [di.line(P + P[:1], fill=255, width=5) for P in lines]; ink = np.asarray(ink.resize((MW, MH), Image.LANCZOS)).astype(np.float32)[..., None] / 255
near = np.asarray(Image.fromarray((land[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(16))).astype(np.float32)[..., None] / 255
seaC = np.array([160, 186, 188], np.float32) - near * np.array([26, 24, 20], np.float32); landC = np.array([226, 212, 181], np.float32) + np.clip(hill, -90, 90)[..., None] * np.array([1.0, .98, .9], np.float32)
m = seaC * (1 - land) + landC * land; m = m * (1 - ink * .7) + np.array([74, 60, 42], np.float32) * ink * .7
g = np.zeros((MH, MW), np.float32)
for deg in range(-180, 181, 10):
    for q in (np.degrees(lo), np.degrees(la)): gy, gx = np.gradient(q); g = np.maximum(g, np.clip(1.2 - np.abs(q - deg) / (np.hypot(gx, gy) + 1e-6), 0, 1))
m = m * (1 - g[..., None] * .16) + 60 * g[..., None] * .16
m = crease(fibre(m, 24, 3), [660, 1320, 1980], [780, 1570]); b = 34; m[:b] = m[-b:] = np.array([238, 229, 206]); m[:, :b] = m[:, -b:] = np.array([238, 229, 206]); MAP = pic(fibre(m, 8, 9))

def news(w, h, cols, seed):
    im = pic(paper(w, h, (232, 224, 206), seed, 20)); q = ImageDraw.Draw(im); r = np.random.default_rng(seed); cw = (w - 100) / cols
    q.rectangle([50, 50, w - 50, 58], fill=(70, 64, 56)); q.rectangle([50, 82, 50 + (w - 100) * .8, 138], fill=(56, 51, 45)); q.rectangle([50, 158, 50 + (w - 100) * .55, 206], fill=(56, 51, 45))
    for c in range(cols):
        x0 = 50 + c * cw; y = 250
        if c % 3 == 1:
            hh = int(cw * .8); gy, gx = np.mgrid[0:hh, 0:int(cw - 24)]; tone = .5 + .35 * np.sin(gx / 60 + c) * np.cos(gy / 50); dot = (np.sin((gx + gy) * .55) * np.sin((gx - gy) * .55) + 1) / 2; im.paste(pic(np.where(dot > tone, 214, 92)[..., None] * np.ones(3) * np.array([1, .97, .9])), (int(x0), y)); y += hh + 24
        while y < h - 60:
            if r.random() < .04: q.rectangle([x0, y + 6, x0 + (cw - 24) * r.uniform(.6, .95), y + 26], fill=(74, 68, 60)); y += 44; continue
            e = x0 + (cw - 24) * (1 if r.random() > .12 else r.uniform(.3, .8)); x = x0
            while x < e - 8: l = r.uniform(12, 46); q.rectangle([x, y, min(x + l, e), y + 6], fill=(134, 126, 112)); x += l + 7
            y += 15
    return pic(crease(np.asarray(im).astype(np.float32), [w // 2], [h // 2]))
def grid(w, h, seed):
    im = pic(paper(w, h, (226, 235, 230), seed, 14)); q = ImageDraw.Draw(im)
    for i in range(0, max(w, h), 30):
        c = (146, 186, 194) if i % 150 == 0 else (190, 214, 216); q.line([i, 0, i, h], fill=c, width=3 if i % 150 == 0 else 1); q.line([0, i, w, i], fill=c, width=3 if i % 150 == 0 else 1)
    return im
def card(w, h, col, seed): return pic(paper(w, h, col, seed, 16))
desk = pic(fibre(np.ones((H, W, 3), np.float32) * np.array([188, 164, 124], np.float32), 30, 21))
Y = (247, 205, 32); K = (44, 40, 36)
lay(desk, news(1500, 1150, 6, 1), 640, 420, 7); lay(desk, card(700, 460, K, 5), 3150, 260, -14); lay(desk, news(1500, 1200, 6, 2), 2750, 520, -6); lay(desk, card(620, 420, Y, 6), 1700, 170, 5); lay(desk, card(520, 900, Y, 8), 170, 1500, -4)
lay(desk, grid(1200, 1000, 4), 3180, 3120, 6); lay(desk, news(1500, 1200, 6, 3), 1000, 3180, -5); lay(desk, card(900, 420, Y, 7), 2150, 3330, 4); lay(desk, card(380, 1100, K, 9), 3440, 1500, 3); lay(desk, grid(700, 700, 11), 260, 2520, -8)
lay(desk, MAP, 1800, 1760, -1.4, 34, .55)
desk.save(out, quality=84, optimize=True, progressive=False); desk.resize((1100, 1100), Image.LANCZOS).save(sys.argv[3], quality=85)
