import subprocess, sys, os, math, glob, shutil
from PIL import Image, ImageDraw, ImageFont
FF = "/opt/homebrew/bin/ffmpeg"; FP = "/opt/homebrew/bin/ffprobe"
W = sys.argv[1]
films = sys.argv[2:]
font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 15)
for name in films:
    src = os.path.join(W, "src", name)
    dur = float(subprocess.check_output([FP, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]).decode().strip())
    wh = subprocess.check_output([FP, "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", src]).decode().split("\n")[0].split(",")
    w, h = int(wh[0]), int(wh[1])
    step = 0.5 if dur <= 32 else 1.0
    tmp = os.path.join(W, "tmp_" + name); shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
    tw = 230 if w >= h else 130
    subprocess.check_call([FF, "-v", "error", "-y", "-i", src, "-vf", f"fps=1/{step},scale={tw}:-2", os.path.join(tmp, "f%04d.jpg")])
    frames = sorted(glob.glob(os.path.join(tmp, "f*.jpg")))
    im0 = Image.open(frames[0]); fw, fh = im0.size
    cols = 8 if w >= h else 12
    rows = math.ceil(len(frames) / cols)
    sheet = Image.new("RGB", (cols * (fw + 3), rows * (fh + 3)), "black")
    d = ImageDraw.Draw(sheet)
    for i, f in enumerate(frames):
        x, y = (i % cols) * (fw + 3), (i // cols) * (fh + 3)
        sheet.paste(Image.open(f), (x, y))
        t = i * step
        d.rectangle([x, y, x + 46, y + 18], fill="black")
        d.text((x + 3, y + 1), f"{t:.1f}", fill="yellow", font=font)
    out = os.path.join(W, "sheets", name.split(".")[0] + ".jpg")
    sheet.save(out, quality=82)
    shutil.rmtree(tmp)
    print(name, f"{dur:.1f}s", f"{w}x{h}", f"{len(frames)} frames", sheet.size, out)
