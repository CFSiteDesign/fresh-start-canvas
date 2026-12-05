import sys, os, json
from PIL import Image, ImageDraw, ImageFont
W = sys.argv[1]; ids = sys.argv[3:]; outp = sys.argv[2]
font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 16)
ims = [(i, Image.open(os.path.join(W, "review", i + ".jpg"))) for i in ids]
wmax = max(im.size[0] for _, im in ims) + 170
H = sum(im.size[1] + 6 for _, im in ims)
sheet = Image.new("RGB", (wmax, H), (30, 30, 30)); d = ImageDraw.Draw(sheet); y = 0
for i, im in ims:
    d.text((6, y + 8), i, fill="yellow", font=font)
    sheet.paste(im, (170, y)); y += im.size[1] + 6
sheet.save(outp, quality=80); print(sheet.size)
