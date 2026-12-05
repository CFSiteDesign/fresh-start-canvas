# Per-shot index sheets: one thumbnail at the middle of every shot, labelled "index start-end".
import subprocess, sys, os, math, json
from PIL import Image, ImageDraw, ImageFont
FF = "/opt/homebrew/bin/ffmpeg"; FP = "/opt/homebrew/bin/ffprobe"
W = sys.argv[1]
font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 14)
allshots = json.load(open(os.path.join(W, 'shots.json'))) if os.path.exists(os.path.join(W, 'shots.json')) else {}
for name in sys.argv[2:]:
    base = name.split(".")[0]
    src = os.path.join(W, "src", name)
    dur = float(subprocess.check_output([FP, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]).decode().strip())
    wh = subprocess.check_output([FP, "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", src]).decode().split("\n")[0].split(",")
    w, h = int(wh[0]), int(wh[1])
    cuts = [float(x) for x in open(os.path.join(W, "scenes", base + ".txt")).read().split()]
    bounds = [0.0] + cuts + [dur]
    shots = [(round(a, 2), round(b, 2)) for a, b in zip(bounds, bounds[1:]) if b - a > 0.001]
    allshots[base] = {"w": w, "h": h, "dur": dur, "shots": shots}
    tw = 200 if w >= h else 112
    th = round(tw * h / w)
    cols = 9 if w >= h else 14
    rows = math.ceil(len(shots) / cols)
    sheet = Image.new("RGB", (cols * (tw + 3), rows * (th + 3)), "black")
    d = ImageDraw.Draw(sheet)
    for i, (a, b) in enumerate(shots):
        mid = min(a + (b - a) / 2, dur - 0.12)
        jpg = os.path.join(W, "tmp_shot.jpg")
        ok = subprocess.call([FF, "-v", "quiet", "-y", "-ss", f"{mid:.3f}", "-i", src, "-frames:v", "1", "-vf", f"scale={tw}:{th}", jpg]) == 0 and os.path.exists(jpg)
        x, y = (i % cols) * (tw + 3), (i // cols) * (th + 3)
        if ok: sheet.paste(Image.open(jpg), (x, y))
        if os.path.exists(jpg): os.remove(jpg)
        label = f"{i} {a:.2f}-{b:.2f}"
        d.rectangle([x, y, x + 8 + 7.2 * len(label), y + 17], fill="black")
        d.text((x + 3, y + 1), label, fill=("yellow" if b - a >= 0.35 else "red"), font=font)
    sheet.save(os.path.join(W, "sheets", base + "-shots.jpg"), quality=80)
    print(base, len(shots), "shots", sheet.size)
json.dump(allshots, open(os.path.join(W, "shots.json"), "w"), indent=1)
