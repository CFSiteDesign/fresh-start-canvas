// UK or US ambassador. Sell and Content ideas show each their own version:
// the UK has the uni trip and the giveaway in pounds; the US sells ALL IN trips
// in dollars, with the flight to Asia as the big objection.

export type Region = "UK" | "US";
export const REGIONS: Region[] = ["UK", "US"];

const US = new Set(["united states", "usa", "us", "u.s.", "america", "united states of america"]);

export function regionOf(country: string | null | undefined): Region {
  return US.has(
    String(country ?? "")
      .trim()
      .toLowerCase(),
  )
    ? "US"
    : "UK";
}

/** Items with no `regions` are for everyone. */
export function forRegion<T extends { regions?: Region[] | undefined }>(
  items: T[],
  region: Region,
): T[] {
  return items.filter((i) => !i.regions || i.regions.includes(region));
}
