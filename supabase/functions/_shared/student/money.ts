// Money for the uni trip. Pence throughout, pounds only when shown.

export const DEPOSIT_PENCE = 5000;
/** Every mate who books on someone's link gets this off their balance. */
export const FRIEND_DISCOUNT_PENCE = 1500;
/** The ambassador's cut per booking at their uni: the 12-day ALL IN trip rate (Charlie, 7 Oct 2026). */
export const COMMISSION_USD = 50;

export function gbp(pence: number, opts: { exact?: boolean } = {}) {
  const pounds = pence / 100;
  if (!opts.exact && Number.isInteger(pounds)) return `£${pounds.toLocaleString("en-GB")}`;
  return `£${pounds.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Whole pounds, rounded up: "£27 a day". */
export function gbpCeil(pence: number) {
  return `£${Math.ceil(pence / 100).toLocaleString("en-GB")}`;
}
