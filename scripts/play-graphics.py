"""Makes the Google Play feature graphic (1024x500) and store icon (512x512).

Run from the repo root after `npm ci`:  python3 scripts/play-graphics.py
Needs Pillow. Writes into docs/google-play/.
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = 'docs/google-play'
FONTS = 'node_modules/@expo-google-fonts'
BG = (10, 10, 13)
W, H = 1024, 500
S = 2  # drawn at twice the size, then scaled down for smooth edges


def font(path, size):
    return ImageFont.truetype(f'{FONTS}/{path}', size * S)


bold = lambda n: font('bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf', n)
body = lambda n: font('plus-jakarta-sans/600SemiBold/PlusJakartaSans_600SemiBold.ttf', n)

img = Image.new('RGB', (W * S, H * S), BG)
d = ImageDraw.Draw(img)

# Soft background blobs, like the app's home screen.
glow = Image.new('RGB', img.size, BG)
g = ImageDraw.Draw(glow)
g.ellipse([600 * S, -260 * S, 1300 * S, 440 * S], fill=(72, 44, 130))
g.ellipse([-260 * S, 300 * S, 340 * S, 900 * S], fill=(52, 22, 40))
img = Image.blend(img, glow.filter(ImageFilter.GaussianBlur(30 * S)), 0.85)
d = ImageDraw.Draw(img)


def card(cx, cy, w, h, angle, fill, word, ink=(15, 15, 18), size=40):
    layer = Image.new('RGBA', ((w + 40) * S, (h + 40) * S), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.rounded_rectangle([20 * S, 28 * S, (w + 20) * S, (h + 28) * S], 22 * S, fill=(0, 0, 0, 110))
    ld.rounded_rectangle([20 * S, 20 * S, (w + 20) * S, (h + 20) * S], 22 * S, fill=fill)
    f = bold(size)
    box = ld.textbbox((0, 0), word, font=f)
    ld.text(((w + 40) * S / 2 - (box[2] + box[0]) / 2, (h + 40) * S / 2 - (box[3] + box[1]) / 2), word, font=f, fill=ink)
    layer = layer.rotate(angle, resample=Image.BICUBIC, expand=True)
    img.paste(layer, (int(cx * S - layer.width / 2), int(cy * S - layer.height / 2)), layer)


card(930, 430, 220, 130, 14, (46, 230, 110), 'Capybara', size=38)
card(760, 250, 330, 200, -8, (224, 64, 251), 'Opp', ink=(255, 255, 255), size=96)
card(690, 85, 200, 120, 6, (255, 230, 0), 'Rizz', size=44)

# Mascot from the app icon, cut out of its dark square.
icon = Image.open('assets/icon.png').convert('RGBA').crop((170, 60, 860, 930))
mask = Image.new('L', icon.size, 0)
px, mp = icon.load(), mask.load()
for y in range(icon.height):
    for x in range(icon.width):
        r, gg, b, _ = px[x, y]
        mp[x, y] = 0 if max(r, gg, b) < 40 and abs(r - b) < 12 else 255
# Keep the black outline: fill the shape's holes by taking the mask's outer hull per row.
for y in range(icon.height):
    xs = [x for x in range(icon.width) if mp[x, y]]
    if xs:
        for x in range(xs[0], xs[-1] + 1):
            mp[x, y] = 255
icon.putalpha(mask)
icon = icon.resize((int(150 * S * icon.width / icon.height), 150 * S), Image.LANCZOS)
img.paste(icon, (56 * S, 40 * S), icon)

d = ImageDraw.Draw(img)
d.text((52 * S, 196 * S), 'Charades', font=bold(112), fill=(255, 255, 255))
d.text((56 * S, 330 * S), 'Make Your Own Decks', font=bold(46), fill=(255, 230, 0))
d.text((58 * S, 400 * S), 'The offline party game.', font=body(26), fill=(214, 214, 224))
d.text((58 * S, 438 * S), 'No accounts, no ads.', font=body(26), fill=(214, 214, 224))

img.resize((W, H), Image.LANCZOS).save(f'{OUT}/feature-graphic.png')
Image.open('assets/icon.png').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{OUT}/icon-512.png')
print('wrote', OUT)
