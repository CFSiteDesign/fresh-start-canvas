// Real people having a good time on Mad Monkey trips (Ewan, 11 Dec 2026: "more footage and photographical evidence of
// people having a good time rather than just like displaying the trip"). Stills pulled full size and upright from Mad
// Monkey's own brand films (the clips in public/ambassador/library/clips), and one film of eleven of those moments for
// the giveaway page. Every frame checked (11 Dec 2026): no drinks, cups or bar signs in shot, and nothing from Thailand.

export type GoodTime = {
  id: string;
  /** Full size, 1080 by 1920, for the stories. */
  src: string;
  /** 480 wide, for the pages. */
  small: string;
  /** For a location sticker: "Lombok, Indonesia". Empty when the film doesn't say where it is. */
  where: string;
  /** Where the crop sits on a wider frame: 0 keeps the top, 1 the bottom. */
  focus?: number;
};

const shot = (id: string, where = "", focus?: number): GoodTime => ({
  id,
  src: `/stories/good-times/${id}.jpg`,
  small: `/stories/good-times/sm/${id}.jpg`,
  where,
  ...(focus === undefined ? {} : { focus }),
});

export const GOOD_TIMES: GoodTime[] = [
  shot("crew-laughing"),
  shot("crew-rock-on", "Indonesia"),
  shot("beach-laugh"),
  shot("padar-walk", "Indonesia"),
  shot("loop-flag", "Ha Giang, Vietnam"),
  shot("loop-smile", "Ha Giang, Vietnam"),
  shot("loop-ride", "Ha Giang, Vietnam"),
  shot("jump-in", "Indonesia"),
  shot("surf-first", "Lombok, Indonesia"),
  shot("surf-duo", "Lombok, Indonesia"),
  shot("surf-camp-laugh", "Lombok, Indonesia"),
  shot("pool-jump"),
  shot("sunset-backflip"),
  shot("river-dive", "Vietnam"),
  shot("volleyball-spike", "Indonesia"),
  shot("waterfall-crew", "Indonesia"),
];

export function goodTime(id: string): GoodTime {
  return GOOD_TIMES.find((g) => g.id === id) ?? GOOD_TIMES[0]!;
}

/** The film on the giveaway page: 10 seconds, eleven moments, no words, no sound. */
export const GOOD_TIMES_FILM = {
  src: "/stories/good-times/film.mp4",
  poster: "/stories/good-times/film.jpg",
};

/** Mad Monkey's Instagram. Kyle Kenny (Mad Monkey), 11 Dec 2026: "make sure all the content is tagging our pages so I
 *  can view". A story only reaches them if it tags them, so every story says to. */
export const MM_INSTAGRAM = "@madmonkeyhostels";
export const TAG_STEP = `Tag ${MM_INSTAGRAM}: type it in a text box, or add a mention sticker. That's how Mad Monkey sees your story.`;
