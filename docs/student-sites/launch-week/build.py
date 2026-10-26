"""Builds launch-week.html (A4 pages) from days.json: the portal's own launch plan, filled in for Exeter."""
import html
import json
import pathlib

HERE = pathlib.Path(__file__).parent
days = json.loads((HERE / "days.json").read_text())
by_date = {d["date"]: d for d in days}
E = html.escape

SHORT = {
    "2026-10-29": ("Thu 29 Oct", "Announce you're an ambassador"),
    "2026-10-30": ("Fri 30 Oct", "Tease it"),
    "2026-10-31": ("Sat 31 Oct", "Halloween: say it out loud"),
    "2026-11-01": ("Sun 1 Nov", "Launch day"),
    "2026-11-02": ("Mon 2 Nov", "Posters up"),
    "2026-11-03": ("Tue 3 Nov", "First video"),
    "2026-11-04": ("Wed 4 Nov", "Who are you taking?"),
    "2026-11-05": ("Thu 5 Nov", "Societies"),
    "2026-11-06": ("Fri 6 Nov", "48 hours left"),
    "2026-11-07": ("Sat 7 Nov", "Last day of double mates"),
}
MSG_SHORT = {
    "2026-10-29": "Group message 1",
    "2026-10-31": "Group message 2",
    "2026-11-01": "Group message 3",
    "2026-11-04": "Group message 4",
    "2026-11-07": "Group message 5",
}


def cell(date, hero=False):
    d, t = SHORT[date]
    msg = f'<span class="you">You: {MSG_SHORT[date].lower()}</span>' if date in MSG_SHORT else ""
    return f'<div class="cell{" hero" if hero else ""}"><span class="d">{d}</span><b>{E(t)}</b>{msg}</div>'


def copy_blocks(day):
    return "".join(
        f'<div class="copy"><p class="lbl">{E(c["label"])} · {E(c["where"])}</p><p class="txt">{E(c["text"])}</p></div>'
        for c in day["copy"]
    )


def message(day):
    m = day["message"]
    if not m:
        return ""
    return f'<div class="msg"><p class="lbl">You: {MSG_SHORT[day["date"]].lower()} · {E(m["when"].lower())}</p><p class="txt">{E(m["text"])}</p></div>'


def day_block(date, extra="", wide_extra=False):
    day = by_date[date]
    steps = "".join(f"<li>{E(s)}</li>" for s in day["steps"])
    body = f"""
      <p class="when">{E(day["label"])}</p>
      <h2 class="display">{E(day["title"])}</h2>
      <p class="why">{E(day["why"])}</p>
      <ol class="steps">{steps}</ol>
      {copy_blocks(day)}
      {message(day)}"""
    if extra:
        return f'<section class="day split{" wide" if wide_extra else ""}"><div class="main">{body}</div><div class="side">{extra}</div></section>'
    return f'<section class="day">{body}</section>'


def page(inner, n, cls="bone"):
    return f"""<div class="page {cls}">
  <div class="strip"><span>Launch week · Mad Monkey giveaway</span><span>{n}</span></div>
  {inner}
</div>"""


cover = """<div class="page rays cover">
  <header><img src="https://design.madmonkeyhostels.com/logo/mad-monkey-white.png" alt="Mad Monkey" class="logo"><span class="eyebrow lime">Ambassador programme</span></header>
  <h1 class="display">Launch<br><span class="hl">week.</span></h1>
  <p class="lead">The Mad Monkey giveaway, day by day. Thursday 29 October to Saturday 7 November 2026.</p>
  <figure class="polaroid"><img src="img/trip-group.jpg" alt="Mad Monkey travellers"><figcaption>This could be your uni</figcaption>
    <div class="burst"><span class="sticker">+10</span><small>a mate<br>1 to 7 Nov</small></div></figure>
  <div class="keys">
    <div class="key" style="background:var(--lime)"><p class="eyebrow">Sun 1 Nov</p><b>The giveaway opens</b><span>and the League starts</span></div>
    <div class="key" style="background:var(--pink)"><p class="eyebrow">1 to 7 Nov</p><b>Mates count double</b><span>+10 entries, not +5</span></div>
    <div class="key" style="background:var(--cyan)"><p class="eyebrow">Mon 30 Nov</p><b>The first draw</b><span>7 free nights for two</span></div>
  </div>
</div>"""

lead_in = "".join(cell(d) for d in ["2026-10-29", "2026-10-30", "2026-10-31"])
week = "".join(cell(d, hero=(d == "2026-11-01")) for d in ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-07"])
glance = page(f"""
  <h2 class="display big">The week at a glance.</h2>
  <p class="lead dark">One job a day for every ambassador, and five group messages from you.</p>
  <p class="eyebrow mt">The lead-in</p>
  <div class="grid three">{lead_in}</div>
  <p class="eyebrow mt">Launch week</p>
  <div class="grid seven">{week}</div>
  <div class="band">All week, every mate who gets in on someone's link is <b>+10 entries</b> instead of +5.</div>
  <div class="every">
    <p class="eyebrow">Every day, you</p>
    <ul><li>Welcome new entrants: Desk, Giveaway, To message.</li><li>Answer what the Concierge sent you in Leads.</li><li>Nudge anyone quiet on the Scoreboard.</li></ul>
  </div>
  <figure class="shot"><img src="img/launch-week-tab.jpg" alt="The Launch week view in the portal"><figcaption>Each ambassador has the words ready, with their own link: Content ideas, Launch week. The Concierge knows each day's job too.</figcaption></figure>
""", 2)

announce_side = """
  <div class="phones">
    <figure class="phone"><img src="img/announce-story.jpg" alt="The story version"><figcaption>Story, Reel, TikTok</figcaption></figure>
    <figure class="phone post"><img src="img/announce-post.jpg" alt="The feed version"><figcaption>Feed post</figcaption></figure>
  </div>
  <figure class="shot small"><img src="img/marketing-tab.jpg" alt="The Marketing tab"><figcaption>Download both from the Marketing tab.</figcaption></figure>"""
p3 = page(day_block("2026-10-29", announce_side, wide_extra=True), 3)
p4 = page(day_block("2026-10-30") + day_block("2026-10-31"), 4)
giveaway_side = """<figure class="phone tall"><img src="img/giveaway-page.png" alt="The giveaway page"><figcaption>Where their link goes: the uni's own giveaway page.</figcaption></figure>"""
p5 = page(day_block("2026-11-01", giveaway_side), 5)
poster_side = """<figure class="poster"><img src="img/poster.png" alt="The A4 poster"><figcaption>One A4 poster per spot, printed from the Giveaway tab.</figcaption></figure>"""
p6 = page(day_block("2026-11-02", poster_side) + day_block("2026-11-03"), 6)
p7 = page(day_block("2026-11-04") + day_block("2026-11-05"), 7)
p8 = page(day_block("2026-11-06") + day_block("2026-11-07"), 8)
after = page("""
  <h2 class="display big">After launch week.</h2>
  <p class="lead dark">From Sunday 8 November a mate is worth +5 again, and the weekly plan takes over.</p>
  <div class="cards">
    <div class="card"><p class="eyebrow">Every Monday</p><b>A new weekly plan</b><span>Content ideas, This week: four sets of stories, two videos and a carousel or post. You send each ambassador their weekly update from the Scoreboard.</span></div>
    <div class="card"><p class="eyebrow">Every week</p><b>Post of the week</b><span>One post students share to their story for +3 entries.</span></div>
    <div class="card"><p class="eyebrow">From Mon 23 Nov</p><b>Draw week</b><span>Push "7 free nights for you and a mate, drawn on 30 November". The Marketing tab has a draw reminder post.</span></div>
  </div>
  <h2 class="display mid">Running the draw.</h2>
  <ol class="steps big">
    <li>On Monday 30 November: Desk, Giveaway, Draws. Pick 7 free nights, then Draw a winner.</li>
    <li>It picks at random, weighted by entries. The list and the random seed are saved, so the result can be checked.</li>
    <li>Message the winner with the WhatsApp or email button. They have 48 hours to reply.</li>
    <li>Check their bonus entries, then press They check out. No reply, or the entries don't check out: draw again.</li>
    <li>Announce the winner.</li>
  </ol>
  <div class="next"><b>Next draws:</b> Friday 11 December, a free trip (winner only). Thursday 31 December, 7 free nights (winner only).</div>
""", 9)

css = (HERE / "style.css").read_text()
doc = f"""<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Mad Monkey · Launch week</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bungee&family=Montserrat:wght@500;600;700;800;900&display=swap">
<style>{css}</style></head><body>
{cover}
{glance}
{p3}
{p4}
{p5}
{p6}
{p7}
{p8}
{after}
</body></html>"""
(HERE / "launch-week.html").write_text(doc)
print("ok", len(doc))
