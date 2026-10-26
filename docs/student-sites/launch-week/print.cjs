// Prints the launch week plan to A4 and reports any page whose content runs past the bottom.
const { chromium } = require("/Users/ewanmcintyre/collective-partnerships-desk/node_modules/playwright");
const [src, out] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
  const p = await b.newPage({ viewport: { width: 794, height: 1123 } });
  await p.goto("file://" + src, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.emulateMedia({ media: "print" });
  const over = await p.evaluate(() => [...document.querySelectorAll(".page")].map((pg, i) => {
    const bottom = pg.getBoundingClientRect().bottom;
    const last = Math.max(...[...pg.querySelectorAll("*")].map((e) => e.getBoundingClientRect().bottom));
    return { page: i + 1, overflow_px: Math.round(last - bottom) };
  }).filter((x) => x.overflow_px > 0));
  console.log("overflow:", JSON.stringify(over));
  await p.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
