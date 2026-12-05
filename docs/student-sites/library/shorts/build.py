# Builds the activity shorts: each is a list of shots from the brand films, cropped to 9:16, silent.
# A segment is {"f": film, "s": shot index or [first, last]} or {"f": film, "t": [in, out]}, plus "x" (0 to 1) for
# where the 9:16 window sits in a landscape frame, and "speed" (0.5 = half-speed slow motion, for the 60fps films).
# Shot bounds come from shots.json (scene cuts); a frame is trimmed off each end so no flash of the next shot gets in.
import json, subprocess, sys, os
FF = "/opt/homebrew/bin/ffmpeg"
W = sys.argv[1]
plan = json.load(open(os.path.join(W, "plan.json")))
only = sys.argv[2:]
shots = json.load(open(os.path.join(W, "shots.json")))
SRC = {"laos": "laos.mov", "cambodia": "cambodia.mov", "allin916": "allin916.mov", "vietnam3": "vietnam3.mov",
       "hagiang": "hagiang.mov", "sdachfilm": "sdachfilm.mp4", "mmfilm": "mmfilm.mp4", "checkin": "checkin.mp4",
       "indofilm": "indofilm.mp4", "indo916": "indo916.mov", "wave": "wave.mp4", "surfcamp": "surfcamp.mov",
       "tours": "tours.mov", "global": "global.mp4", "noises": "noises.mov", "mmplo": "mmplo.mp4", "mmyyy": "mmyyy.mov",
       "ploprop": "ploprop.mp4"}
SRC.update(plan.get("sources", {}))
out = os.path.join(W, "out"); rev = os.path.join(W, "review"); os.makedirs(out, exist_ok=True); os.makedirs(rev, exist_ok=True)
F = 0.04
def bounds(seg):
    film = shots[seg["f"]]
    if "t" in seg: return seg["t"][0], seg["t"][1]
    s = seg["s"]; a, b = (s, s) if isinstance(s, int) else s
    return film["shots"][a][0] + F, film["shots"][b][1] - F
def window(seg):
    film = shots[seg["f"]]; w, h = film["w"], film["h"]
    if w / h <= 9 / 16 + 0.01:
        return "scale=1080:1920:flags=lanczos"
    cw = round(h * 9 / 16 / 2) * 2
    cx = round(max(0, min(w - cw, (w - cw) * seg.get("x", 0.5))))
    return f"crop={cw}:{h}:{cx}:0,scale=1080:1920:flags=lanczos"
for short in plan["shorts"]:
    if only and short["id"] not in only: continue
    args = [FF, "-v", "error", "-y"]; parts = []; total = 0
    for i, seg in enumerate(short["segs"]):
        a, b = bounds(seg); d = round(b - a, 3); sp = seg.get("speed", 1); total += d / sp
        args += ["-ss", f"{a:.3f}", "-t", f"{d:.3f}", "-i", os.path.join(W, "src", SRC[seg["f"]])]
        parts.append(f"[{i}:v]{window(seg)},setsar=1,setpts=(PTS-STARTPTS)/{sp},fps=25,format=yuv420p,settb=AVTB,setpts=PTS-STARTPTS[v{i}]")
    n = len(short["segs"])
    fc = ";".join(parts) + ";" + "".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[out]"
    mp4 = os.path.join(out, short["id"] + ".mp4")
    args += ["-filter_complex", fc, "-map", "[out]", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "22",
             "-maxrate", "5M", "-bufsize", "10M", "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]
    subprocess.check_call(args)
    dur = float(subprocess.check_output(["/opt/homebrew/bin/ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).decode())
    subprocess.check_call([FF, "-v", "error", "-y", "-ss", f"{dur * short.get('poster', 0.4):.2f}", "-i", mp4, "-frames:v", "1", "-vf", "scale=540:960", "-q:v", "4", os.path.join(out, short["id"] + ".jpg")])
    k = max(6, min(12, round(dur * 2)))
    subprocess.check_call([FF, "-v", "error", "-y", "-i", mp4, "-vf", f"fps={k / dur:.4f},scale=120:213,tile={k}x1:padding=2", "-frames:v", "1", os.path.join(rev, short["id"] + ".jpg")])
    print(f"{short['id']}: {dur:.1f}s, {os.path.getsize(mp4) // 1024} KB, {n} shots")
