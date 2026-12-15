"""Draw the 1200x630 link preview. Run: python3 src/og.py"""
import math, pathlib
from PIL import Image, ImageDraw, ImageFont
W, H = 1200, 630
BG=(6,34,46);CARD=(11,50,66);LINE=(29,74,92);ICE=(223,241,247);SOFT=(159,195,208);PINK=(255,46,126);TEAL=(127,182,200);AMB=(245,166,35)
im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im)
F = '/usr/share/fonts/opentype/inter/'
fb = lambda s: ImageFont.truetype(F + 'InterDisplay-Bold.otf', s)
fm = lambda s: ImageFont.truetype(F + 'Inter-SemiBold.otf', s)
fr = lambda s: ImageFont.truetype(F + 'Inter-Regular.otf', s)
d.text((64, 54), 'KV cache offloading, explained', font=fb(64), fill=ICE)
d.text((66, 140), 'vLLM OffloadingConnector, CPU and storage tiers, KV events and', font=fr(27), fill=SOFT)
d.text((66, 176), 'tier-aware llm-d routing. Upstream llm-d and Open Data Hub.', font=fr(27), fill=SOFT)
def tier(x, y, w, h, title, sub, cols, rows, fill):
    d.rounded_rectangle((x, y, x + w, y + h), radius=18, fill=CARD, outline=LINE, width=2)
    d.text((x + 20, y + 14), title, font=fm(26), fill=ICE)
    d.text((x + 20, y + 48), sub, font=fr(18), fill=SOFT)
    cw = (w - 40 - (cols - 1) * 8) / cols
    for r in range(rows):
        for c in range(cols):
            k = r * cols + c
            col = fill[k % len(fill)] if k < len(fill) * 3 else LINE
            bx = x + 20 + c * (cw + 8); by = y + 86 + r * 34
            d.rounded_rectangle((bx, by, bx + cw, by + 26), radius=6, fill=fill[(k * 7) % len(fill)] if fill else LINE)
def arrow(x1, y1, x2, y2, c=PINK, w=4):
    d.line((x1, y1, x2, y2), fill=c, width=w); a = math.atan2(y2 - y1, x2 - x1)
    for s in (2.6, -2.6): d.line((x2, y2, x2 + 16 * math.cos(a + s), y2 + 16 * math.sin(a + s)), fill=c, width=w)
y = 260
tier(64, y, 300, 260, 'GPU HBM', 'fast, small', 4, 4, [PINK, TEAL, AMB, PINK])
tier(450, y, 300, 260, 'CPU DRAM', 'pinned host memory', 4, 4, [PINK, TEAL, AMB, LINE])
tier(836, y, 300, 260, 'Storage', 'local NVMe or shared PVC', 4, 4, [PINK, TEAL, AMB, PINK, LINE])
arrow(370, y + 110, 444, y + 110); arrow(444, y + 160, 370, y + 160, TEAL)
arrow(756, y + 110, 830, y + 110); arrow(830, y + 160, 756, y + 160, TEAL)
d.text((376, y + 196), 'store', font=fr(18), fill=SOFT); d.text((380, y + 222), 'load', font=fr(18), fill=SOFT)
d.text((762, y + 196), 'cascade', font=fr(18), fill=SOFT); d.text((762, y + 222), 'promote', font=fr(18), fill=SOFT)
im.save(pathlib.Path(__file__).parent.parent / 'og-image.png', optimize=True); print(im.size)
