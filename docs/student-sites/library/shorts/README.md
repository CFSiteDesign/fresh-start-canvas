# Activity shorts

The activity shorts in the Video library (Ewan, 5 Dec 2026: "mini clips of just Mad Monkey looking sick ... activity
focus ... something to post every single day"). Each one is a handful of shots from Mad Monkey's own brand films (Cai's
Brand Films folder on Drive), cut together by what's happening: jumps, boats, the Ha Giang Loop, summits, football,
underwater, the crew, and from the second batch surf camp in Lombok, Komodo, beach volleyball, animals, Mad Monkey
Panglao and north Vietnam. 9:16, silent (ambassadors add a trending sound), and no drinks in shot.

`library.ts` lists them, and `DAILY` there is Today's short: one a day, near the top of the Marketing tab (under Post
today), the same for every ambassador, starting again when it runs out. 47 days as of 5 Dec 2026.

## Redoing them

Put the films in `<dir>/src` under the names `build.py` expects (see `SRC` in it: `laos.mov` is
`ALLIN_LAOS_9X16_NOTEXT.mov`, `cambodia.mov` is `MADMONKEY_ALLIN_CAMBODIA_NOTEXT.mov`, `allin916.mov` is
`MADMONKEY_ALLIN_9X16_NOTEXT_V2.mov`, `vietnam3.mov` is `MADMONKEY_ALLIN_VIETNAM_NOTEXT_V3.mov`, `hagiang.mov` is
`MAD-MONKEY-HA-GIANG-LOOP_V1.mov`, and the `*film.mp4` ones are the library's own films; the second batch's are
`indo916.mov` `MADMONKEY_INDO_ALLIN_9X16_NO TEXT.mov`, `wave.mp4` `come for wave stayed for people.mp4`,
`surfcamp.mov` `Aaron Midkiff Kuta Surf Camp.mov`, `tours.mov` `Tourcompilation.MOV`, `global.mp4`
`MM Global, All Properties, SEA.mp4`, `noises.mov` `NOISES_V3.mov`, `mmplo.mp4` `MMPLO-002-9_16.mp4`, `mmyyy.mov`
`MAD MONKEYYYYYY_v1.mov` and `ploprop.mp4` `PLO_PropertyShowcase .mp4`), copy `plan.json`, `shots.json` and `scenes/`
next to it, then:

```bash
python3 build.py <dir>            # every short, or name some: python3 build.py <dir> send-it crew
python3 contact.py <dir> review.jpg send-it crew   # the frames of each, to check the crops
```

`plan.json` says which shots make each short. A shot is an index into `shots.json`, the cuts ffmpeg's scene detection
found (`scenes/<film>.txt`); a frame comes off each end so nothing of the next shot gets in. Where detection missed a
cut, a segment gives its own times (`"t": [in, out]`). `"x"` places the 9:16 window in a landscape frame (0 is the
left edge, 1 the right). `"speed": 0.5` plays a shot at half speed: only for the 60fps films (`wave`, `surfcamp`),
where it's smooth slow motion. New footage: `python3 sheets.py <dir> <film>` makes a labelled contact sheet; find its cuts with

```bash
ffmpeg -i <dir>/src/<film> -vf "scale=480:-2,select='gt(scene,0.28)',metadata=print:file=-" -an -f null - 2>/dev/null \
  | grep -oE "pts_time:[0-9.]+" | cut -d: -f2 > <dir>/scenes/<name>.txt
```

then `python3 shots.py <dir> <film>` makes one thumbnail per shot to pick from (and adds the film to `shots.json`).

Left out on purpose: the Tuol Sleng shots (sombre), anything with drinks in hand, burned-in words, and a shot of a woman
running into the sea that's framed on her body. Nothing from Thailand either: the Thailand film (MMTT) isn't used, and
`Tourcompilation` opens at Mad Monkey Pai, so only its Komodo shots are in (Padar, and the two beach shots under the
same hills). Shots from `MM Global` whose place isn't certain (some islands, the kayaks, the turtle) are left out for
the same reason; its north Vietnam shots (Trang An, Hoa Lu, the mountain roads) and the Balicasag island off Panglao
are in. `MMPLO-002`'s boat jumps are already the `boat-backflips` clip, so `panglao` uses other shots.

Needs ffmpeg (`/opt/homebrew/bin`) and Pillow for the sheets. Copy `out/<id>.mp4` and `.jpg` into
`public/ambassador/library/clips`.
