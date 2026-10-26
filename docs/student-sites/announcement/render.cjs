// Renders the announcement frames (background + words) as PNGs; the video is laid into the black slot later.
const { chromium } = require("/Users/ewanmcintyre/collective-partnerships-desk/node_modules/playwright");
const dir = process.argv[2];
(async () => {
  const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
  for (const [name, w, h] of [["story", 1080, 1920], ["post", 1080, 1350]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto(`file://${dir}/${name}.html`, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${dir}/${name}.png` });
    await p.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
