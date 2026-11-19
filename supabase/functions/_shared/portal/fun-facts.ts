// Fun facts for the My trip tab: one a week about the country the uni trip goes to, and one for each stop on the
// route. Well-known, checkable facts only (no prices, dates or Mad Monkey claims), so an ambassador can post any of
// them as they are. Shared with the Concierge, so it can drop one into a caption.

import { planWeek } from "./content-ideas.ts";

export type FunFact = { place: string; fact: string };

/** By country: the ones the fact of the week rotates through. */
const COUNTRY: Record<string, string[]> = {
  Cambodia: [
    "Angkor Wat is the largest religious monument in the world, and it's on Cambodia's flag.",
    "The Khmer alphabet has 74 letters, one of the longest alphabets in the world.",
    "Tonle Sap is the biggest freshwater lake in Southeast Asia, and the river that feeds it changes direction every rainy season.",
    "Cambodia runs on two currencies at once: you can pay in US dollars and get your change in Cambodian riel.",
    "Fish amok, fish steamed in banana leaves with coconut curry, is Cambodia's national dish.",
    "Angkor Wat faces west, which is why the sun rises right behind its towers at dawn.",
    "Khmer New Year in mid-April is three days of celebrations, and getting soaked with water is part of it.",
  ],
  Indonesia: [
    "Indonesia is made up of more than 17,000 islands.",
    "Komodo dragons, the biggest lizards on Earth, only live in the wild in Indonesia.",
    "On Nyepi, Bali's Day of Silence, the whole island switches off for 24 hours, airport included.",
    "Indonesia is the fourth most populous country in the world.",
    "Indonesia has more active volcanoes than any other country.",
    "Nasi goreng, Indonesian fried rice, is eaten for breakfast, lunch and dinner.",
  ],
  Vietnam: [
    "Vietnam is the second biggest coffee producer in the world.",
    "Egg coffee was invented in Hanoi in the 1940s, when milk was hard to come by.",
    "Ha Long Bay has around 1,600 limestone islands and islets.",
    "Pho, Vietnam's famous noodle soup, is traditionally eaten for breakfast.",
    "Vietnam is long and thin: about 1,650 km from north to south.",
    "Son Doong in Vietnam is the largest cave in the world.",
  ],
  Laos: [
    "Laos is the only landlocked country in Southeast Asia.",
    "Sticky rice is eaten with your hands at almost every meal in Laos.",
    "Every morning at dawn, monks walk the streets of Luang Prabang collecting alms.",
  ],
  Thailand: [
    "Thailand is the only country in Southeast Asia that was never colonised by a European power.",
    "Bangkok's full ceremonial name is one of the longest place names in the world.",
    "Songkran, the Thai New Year in April, is often called the world's biggest water fight.",
  ],
  Philippines: [
    "The Philippines is made up of more than 7,600 islands.",
    "The Philippines has more than 175 languages.",
  ],
};

/** By stop, matched loosely on the name the itinerary uses. */
const STOPS: [RegExp, string, string][] = [
  [/phnom penh/i, "Phnom Penh", "The Silver Pagoda at the Royal Palace has a floor made of more than 5,000 silver tiles."],
  [/siem reap/i, "Siem Reap", "Ta Prohm, the temple with giant trees growing through it, was a filming location for Tomb Raider."],
  [/koh rong/i, "Koh Rong", "At night the water at Koh Rong can glow blue with bioluminescent plankton."],
  [/koh sdach/i, "Koh Sdach", "Koh Sdach means 'King's Island' in Khmer."],
  [/sleeper bus/i, "Sleeper bus", "Cambodia's overnight sleeper buses have beds, not seats: you go to sleep in one city and wake up in another."],
  [/uluwatu/i, "Uluwatu", "Uluwatu Temple sits on a clifftop about 70 metres above the sea, and its monkeys are famous for stealing sunglasses."],
  [/nusa lembongan/i, "Nusa Lembongan", "Nusa Lembongan is joined to Nusa Ceningan by a bright yellow footbridge."],
  [/gili/i, "Gili Trawangan", "There are no cars on Gili Trawangan: people get around by bike or horse-drawn cart."],
  [/kuta lombok|lombok/i, "Kuta Lombok", "Lombok's Mount Rinjani is the second highest volcano in Indonesia."],
  [/bali|canggu/i, "Bali", "Bali has its own calendar, and on Nyepi the whole island stays silent for a day."],
  [/hanoi/i, "Hanoi", "Hanoi's Train Street has a train passing within a metre of people's front doors."],
  [/ha long|lan ha/i, "Lan Ha Bay", "Lan Ha Bay sits right next to Ha Long Bay, with the same limestone islands and fewer boats."],
  [/ha giang/i, "Ha Giang", "The Ma Pi Leng Pass on the Ha Giang Loop is often called the most beautiful road in Vietnam."],
  [/ninh binh|tam coc/i, "Ninh Binh", "Ninh Binh is nicknamed 'Ha Long Bay on land', and the boat rowers at Tam Coc often row with their feet."],
  [/da ?nang/i, "Danang", "Danang's Dragon Bridge breathes fire and water on weekend nights."],
  [/hoi an/i, "Hoi An", "Hoi An's old town is a UNESCO World Heritage Site, and its Japanese Covered Bridge dates from the 1590s."],
  [/luang prabang/i, "Luang Prabang", "The whole of Luang Prabang's old town is a UNESCO World Heritage Site."],
  [/nong khiaw/i, "Nong Khiaw", "Nong Khiaw sits on the Nam Ou river, surrounded by towering limestone cliffs."],
  [/muang ngoi/i, "Muang Ngoi", "There's no road to Muang Ngoi: the only way in is by boat along the river."],
  [/vang vieng/i, "Vang Vieng", "Hot air balloons float over Vang Vieng's limestone mountains at sunrise and sunset."],
  [/bangkok/i, "Bangkok", "Bangkok's Chatuchak Weekend Market has more than 15,000 stalls."],
  [/chiang mai/i, "Chiang Mai", "Chiang Mai's old city is still surrounded by a moat from the 13th century."],
  [/pai/i, "Pai", "The road to Pai has 762 bends."],
];

/** One fact for each stop on the route that has one, in route order and without repeats. */
export function routeFacts(route: string[]): FunFact[] {
  const out: FunFact[] = [];
  for (const stop of route) {
    const hit = STOPS.find(([re]) => re.test(stop));
    if (hit && !out.some((f) => f.place === hit[1])) out.push({ place: hit[1], fact: hit[2] });
  }
  return out;
}

/** This week's fact: the country's and the route's, taken in turn, new every Monday. Null for a country we don't cover. */
export function factOfTheWeek(destination: string, route: string[] = [], week = planWeek()): FunFact | null {
  const country = (COUNTRY[destination] ?? []).map((fact) => ({ place: destination, fact }));
  const pool = [...country, ...routeFacts(route)];
  if (!pool.length) return null;
  return pool[((week % pool.length) + pool.length) % pool.length]!;
}

/** Every fact for a destination and route, for the Concierge. */
export function funFactsFor(destination: string, route: string[] = []) {
  return {
    this_week: factOfTheWeek(destination, route),
    country: COUNTRY[destination] ?? [],
    route: routeFacts(route),
    where: "The My trip tab shows one a week, plus one for every stop on the route.",
  };
}
