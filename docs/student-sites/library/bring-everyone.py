# "Bring everyone": three uni trip stories per live trip (Bring your friends, Bring your flatmates,
# Bring everyone), in the launch week graphics' look. The uni, trip, price and route are burned in, so
# each set only shows while the trip still matches (supabase/functions/_shared/portal/trip-videos.ts).
#
#   python3 docs/student-sites/library/bring-everyone.py <scratch dir> [slug ...]
#
# Needs Pillow and Google Chrome. Writes public/ambassador/uni-trip/<slug>-<story>.jpg.
# The ladder and the £15 and £50 below mirror supabase/functions/_shared/student: remake if they move.

import os, subprocess, sys
from PIL import Image, ImageEnhance, ImageFilter

S = sys.argv[1]
ONLY = sys.argv[2:]
OUT = "public/ambassador/uni-trip"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
H = 619  # The photo band's height.

TRIPS = {
    "Cambodia": dict(days=14, price=365, route=["Phnom Penh", "Siem Reap", "Koh Rong", "Koh Sdach"],
                     photos=[("cambodia-kohrong", 0.3), ("cambodia-2", 0.25), ("cambodia-pubcrawl", 0.35)]),
    "Indonesia": dict(days=12, price=395, route=["Uluwatu", "Nusa Lembongan", "Gili Trawangan", "Kuta Lombok"],
                      photos=[("film/pool-day", 0.55), ("indonesia-night", 0.3), ("indonesia-boat", 0.4)]),
    # No Thailand photos yet: a Mad Monkey table, a hostel bar night, and a pub crawl (Bangkok and Chiang Mai have one).
    "Thailand": dict(days=11, price=550, route=["Bangkok", "Chiang Mai", "Pai"],
                     photos=[("film/cheers", 0.45), ("indonesia-night", 0.3), ("cambodia-pubcrawl", 0.35)]),
    # Mad Monkey's own: the Ha Giang Loop crew on the pass, the crew outside Mad Monkey Hanoi, and Mad Monkey Hoi An's
    # foam pool party (its Sunset Pool Party).
    "Vietnam": dict(days=14, price=495, route=["Hanoi", "Lan Ha Bay", "Ha Giang", "Ninh Binh", "Hoi An"],
                    photos=[("vietnam-hagiang-crew", 0.62), ("vietnam-hanoi-crew", 0.3), ("vietnam-hoian-pool", 0.5)]),
}
# who: how the uni reads in a sentence. tag: the tape. crowd: the "Bring everyone" pill.
UNIS = {
    "exeter": dict(trip="Cambodia", who="Exeter", tag="Exeter uni trip"),
    "ambers-crew": dict(trip="Cambodia", who="Amber's Crew", tag="Amber's Crew trip", crowd="Your mates. Their mates. The lot."),
    "liverpool": dict(trip="Indonesia", who="Liverpool", tag="Liverpool uni trip"),
    "loughborough": dict(trip="Indonesia", who="Loughborough", tag="Loughborough uni trip"),
    "queens": dict(trip="Thailand", who="Queen's Belfast", tag="Queen's Belfast uni trip"),
    "nottingham": dict(trip="Vietnam", who="Nottingham", tag="Nottingham uni trip"),
}
# (mates, what the organiser gets): six and ten added 18 Nov 2026.
LADDER = [(1, "Free-flow drinks on arrival night"), (2, "10% off food and drink all trip"), (3, "£30 off your trip"),
          (4, "£60 off your trip"), (6, "£100 off your trip"), (10, "Your trip free")]

CSS = """
:root{--ink:#0a0a0a;--bone:#f5efe2;--lime:#ccff01;--pink:#ff01aa;--cyan:#00fef3;--orange:#ff6600;--yellow:#ffc000}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden;background:var(--ink)}
body{font-family:Montserrat,sans-serif;position:relative;color:var(--bone);-webkit-font-smoothing:antialiased}
.rays{position:absolute;inset:0;background:repeating-conic-gradient(from 0deg at 50% 46%,#0a0a0a 0deg 7deg,var(--ray) 7deg 14deg)}
.top{position:absolute;left:0;top:0;width:1080px;height:97px;background:#0a0a0a}
.photo{position:absolute;left:0;top:96px;width:1080px;height:619px;background-size:cover;background-position:center;clip-path:polygon(0 0,100% 0,100% 90%,0 100%)}
.fade{position:absolute;left:0;top:96px;width:1080px;height:150px;background:linear-gradient(#0a0a0a 0%,#0a0a0a00 100%)}
.badge{position:absolute;top:206px;left:40px;background:#0a0a0a;padding:10px 22px 10px 14px;transform:rotate(-3deg);box-shadow:7px 7px 0 var(--pink)}
.logo{display:block;width:270px}
.ad{position:absolute;right:40px;top:150px;background:#0a0a0a;color:#fff;padding:8px 16px;font-weight:900;font-size:25px;letter-spacing:.02em;white-space:nowrap}
.burst{position:absolute;left:668px;top:286px;width:400px;height:400px;transform:rotate(9deg)}
.burst b{position:absolute;inset:0;display:grid;place-content:center;text-align:center;font-family:Bungee,sans-serif;font-weight:400;line-height:.92;color:var(--ink);transform:rotate(-3deg)}
.tape{position:absolute;left:-40px;width:1160px;top:668px;height:70px;color:var(--ink);transform:rotate(-2.6deg);display:flex;align-items:center;justify-content:center;border-top:5px solid var(--ink);border-bottom:5px solid var(--ink)}
.tape div{display:flex;gap:24px;font-weight:900;font-size:35px;white-space:nowrap;text-transform:uppercase}
.head{position:absolute;left:0;width:1080px;top:742px;text-align:center;font-weight:900;text-transform:uppercase;letter-spacing:-.035em;line-height:.85;transform:rotate(-2.6deg);text-shadow:8px 8px 0 var(--shadow)}
.head span{display:block;white-space:nowrap;margin:0 auto;width:max-content}
.win{position:absolute;left:50%;transform:translateX(-50%) rotate(1.4deg);background:var(--bone);color:var(--ink);border:5px solid var(--ink);border-radius:999px;padding:12px 40px;font-weight:900;font-size:44px;letter-spacing:-.015em;text-transform:uppercase;white-space:nowrap;box-shadow:7px 7px 0 var(--pink)}
.tiles{position:absolute;left:44px;width:992px;display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.tile{border:5px solid var(--ink);padding:8px 16px 14px;color:var(--ink);box-shadow:7px 7px 0 #000;min-width:0}
.tile .n{font-weight:900;font-size:98px;line-height:1;letter-spacing:-.045em;white-space:nowrap}
.tile .l{font-weight:900;font-size:29px;line-height:1.05;text-transform:uppercase;letter-spacing:-.015em;white-space:nowrap}
.big{grid-column:1/-1;display:flex;align-items:center;gap:30px;padding:2px 28px 6px}
.big .n{font-size:162px}.big .l{font-size:52px;line-height:1}
.rung{grid-column:1/-1;display:flex;align-items:center;gap:22px;padding:0 22px;height:64px;background:var(--bone);margin-bottom:-4px}
.rung .k{flex:none;display:grid;place-content:center;width:50px;height:50px;border-radius:50%;background:var(--ink);color:var(--bone);font-weight:900;font-size:30px}
.rung .t{font-weight:900;font-size:36px;text-transform:uppercase;letter-spacing:-.015em;white-space:nowrap}
.rung.end{height:98px;margin:0;justify-content:space-between}
.rung.end .t{font-size:46px}.rung.end .p{font-weight:900;font-size:76px;letter-spacing:-.04em;white-space:nowrap}
.tight .rung{height:54px}.tight .rung .k{width:44px;height:44px;font-size:24px}.tight .rung .t{font-size:32px}.tight .rung.end{height:86px}.tight .rung.end .t{font-size:42px}
.tap{position:absolute;left:0;width:1080px;top:1600px;text-align:center;font-weight:900;font-size:42px;letter-spacing:-.01em;text-transform:uppercase}
.fine{position:absolute;left:60px;width:960px;top:1782px;text-align:center;font-weight:700;font-size:20px;line-height:1.25;color:#f5efe2c8}
.lime{background:var(--lime)}.cyan{background:var(--cyan)}.bone{background:var(--bone)}.orange{background:var(--orange)}.pink{background:var(--pink)}.yellow{background:var(--yellow)}
"""

# Shrinks anything marked data-fit until it fits its width, then stacks the pill, tiles and the
# call to action under the headline so a long uni name never pushes into the link sticker's gap.
JS = """
for (const el of document.querySelectorAll('[data-fit]')) {
  const max = +el.dataset.fit; let s = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > max && s > 12) { s -= 1; el.style.fontSize = s + 'px'; }
}
const p=[];const N=16;for(let i=0;i<N*2;i++){const r=i%2?150:194,a=Math.PI*i/N;p.push((r*Math.cos(a)).toFixed(1)+','+(r*Math.sin(a)).toFixed(1))}
document.getElementById('st').setAttribute('points',p.join(' '));
const head=document.querySelector('.head'), win=document.querySelector('.win'), tiles=document.querySelector('.tiles');
let y=742+head.offsetHeight+28;
if (win) { win.style.top=y+'px'; y+=win.offsetHeight+30; }
const room=1580-y-tiles.offsetHeight;
tiles.style.top=(y+Math.max(0,Math.min(room,60)/2))+'px';
const tap=document.querySelector('.tap');
tap.style.top=Math.max(1600,tiles.offsetTop+tiles.offsetHeight+22)+'px';
"""


def photo(name, focus, out):
    """Cover-crops a photo into the 1080 x 619 band, around a focus point (0 top, 1 bottom)."""
    src = f"public/stories/{name}.jpg"
    im = Image.open(src).convert("RGB")
    w, h = im.size
    if w / h > 1080 / H:
        cw = round(h * 1080 / H)
        x = (w - cw) // 2
        im = im.crop((x, 0, x + cw, h))
    else:
        ch = round(w * H / 1080)
        y = round((h - ch) * focus)
        im = im.crop((0, y, w, y + ch))
    im = im.resize((1080, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.6, percent=55, threshold=2))
    im = ImageEnhance.Color(im).enhance(1.25)
    ImageEnhance.Contrast(im).enhance(1.08).save(out, quality=94)


def tile(n, label, colour, big=False):
    cls = "tile big" if big else "tile"
    fit = 560 if big else 288
    return f'<div class="{cls} {colour}"><div class="n">{n}</div><div class="l" data-fit="{fit}">{label}</div></div>'


def rung(k, text):
    return f'<div class="tile rung"><span class="k">{k}</span><span class="t" data-fit="840">{text}</span></div>'


def stories(slug, u):
    t = TRIPS[u["trip"]]
    who, days, price, route = u["who"], t["days"], t["price"], t["route"]
    tape = f'<span>{u["tag"]}</span><span>★</span><span>{u["trip"]}</span><span>★</span><span>{days} days</span>'
    trip_fine = "Price per person. Beds, transfers, parties and activities in, flights not. 18+."
    return [
        dict(id="friends", ray="#1d0a2e", shadow="#7a00b8", tape="pink", tap="lime", burst=("#ccff01", "£15<br>OFF", 108),
             head=[("Bring your", "lime"), ("Friends", "bone")], win=f"{who} is going to {u['trip']}",
             tiles=tile("£15", "Off for every mate<br>on your link", "lime", big=True)
             + tile(days, "Days", "cyan") + tile(len(route), "Stops", "bone") + tile("£50", "Holds your spot", "orange"),
             cta="Tap the link and book ↓", fine=f"Mates who book on your link get £15 off. {trip_fine}"),
        dict(id="flatmates", ray="#00302e", shadow="#00807a", tape="cyan", tap="cyan", burst=("#ff01aa", "GO<br>FREE", 100),
             head=[("Bring your", "cyan"), ("Flatmates", "bone")], win="The more you bring, the more you get",
             tight=True,
             tiles="".join(rung(m, r) for m, r in LADDER)
             + f'<div class="tile rung end cyan"><span class="t" data-fit="900">Most mates at {who} goes free</span></div>',
             cta="Tap the link and book ↓",
             fine=f"For mates who book on your link. Perks stack; cash off is the top rung you reach. At 10 the balance goes and the deposit's refunded. Mates get £15 off. {trip_fine}"),
        dict(id="everyone", ray="#2e2400", shadow="#a37a00", tape="yellow", tap="yellow", burst=("#ffc000", f"{days}<br>DAYS", 100),
             head=[("Bring", "yellow", 200), ("Everyone", "bone")], win=u.get("crowd", "Coursemates. Housemates. The lot."),
             tiles="".join(rung(i + 1, r) for i, r in enumerate(route))
             + f'<div class="tile rung end yellow"><span class="t" data-fit="560">All in on the ground</span><span class="p">£{price}</span></div>',
             cta="£50 holds your spot ↓", fine=trip_fine),
    ], tape, t["photos"]


def render(slug):
    u = UNIS[slug]
    sts, tape, photos = stories(slug, u)
    for s, (pname, focus) in zip(sts, photos):
        name = f"{slug}-{s['id']}"
        photo(pname, focus, f"{S}/p-{name}.jpg")
        bc, bt, bs = s["burst"]
        head = "".join(f'<span data-fit="1000" style="font-size:{z[0] if z else 240}px;color:var(--{c})">{t}</span>' for t, c, *z in s["head"])
        html = f"""<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Bungee&family=Montserrat:wght@700;800;900&display=swap" rel="stylesheet"><style>{CSS}:root{{--ray:{s["ray"]};--shadow:{s["shadow"]}}}</style></head><body>
<div class="rays"></div><div class="top"></div><div class="photo" style="background-image:url(p-{name}.jpg)"></div><div class="fade"></div>
<div class="badge"><img class="logo" src="logo-white.png" alt=""></div>
<div class="ad">#AD · MAD MONKEY AMBASSADOR</div>
<div class="burst"><svg viewBox="-200 -200 400 400" width="400" height="400"><polygon id="st" fill="{bc}" stroke="#0a0a0a" stroke-width="7" stroke-linejoin="round"/></svg><b style="font-size:{bs}px">{bt}</b></div>
<div class="tape {s["tape"]}"><div data-fit="1040">{tape}</div></div>
<div class="head">{head}</div>
<div class="win" data-fit="900">{s["win"]}</div>
<div class="tiles{' tight' if s.get('tight') else ''}">{s["tiles"]}</div>
<div class="tap" style="color:var(--{s["tap"]})">{s["cta"]}</div>
<div class="fine">{s["fine"]}</div>
<script>document.fonts.ready.then(()=>{{{JS}}});</script>
</body></html>"""
        f = f"{S}/{name}.html"
        open(f, "w").write(html)
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                        f"--user-data-dir={S}/prof", "--window-size=1080,2100", "--virtual-time-budget=9000",
                        f"--screenshot={S}/raw.png", f"file://{f}"], check=True, capture_output=True, timeout=90)
        Image.open(f"{S}/raw.png").convert("RGB").crop((0, 0, 1080, 1920)).save(f"{OUT}/{name}.jpg", quality=88, optimize=True)
        print(name)


os.makedirs(OUT, exist_ok=True)
Image.open("public/stories/logo-white.png").save(f"{S}/logo-white.png")
for slug in UNIS:
    if not ONLY or slug in ONLY:
        render(slug)
