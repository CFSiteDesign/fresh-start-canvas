// Saves every slide from make-carousels.ts as a 1080x1350 JPEG (Instagram's 4:5), in a folder per trip.
// Usage: node print-carousels.cjs <work dir> <public/ambassador/carousels>
// The same for a creator run (make-carousels.ts <work dir> --creator): its pages are <trip>-creator-<id>.html, so the
// slides go in <trip>-creator/. Give it a work dir of its own, or the uni slides in there are printed again too.
const { chromium } = require(process.env.HOME + "/collective-partnerships-desk/node_modules/playwright");
const fs = require("fs");
const path = require("path");
const [dir, out] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 540, height: 675 }, deviceScaleFactor: 2 });
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".html")).sort()) {
    // The folder is the name up to the last "-": cambodia-why → cambodia/why-N.jpg, cambodia-creator-why → cambodia-creator/.
    const [, trip, id] = f.match(/^(.+)-([^-]+)\.html$/);
    fs.mkdirSync(path.join(out, trip), { recursive: true });
    await page.goto(`file://${path.resolve(dir, f)}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const slides = await page.$$("section.slide");
    for (let i = 0; i < slides.length; i++) {
      await slides[i].screenshot({ path: path.join(out, trip, `${id}-${i + 1}.jpg`), type: "jpeg", quality: 82 });
    }
    console.log(trip, id, slides.length, "slides");
  }
  await browser.close();
})();
