// Prints the info packs from make-packs.ts to PDF, plus a PNG of every page to check them by eye.
// Usage: node print-packs.cjs <work dir> <public/packs>
const { chromium } = require(process.env.HOME + "/collective-partnerships-desk/node_modules/playwright");
const fs = require("fs");
const path = require("path");
const [dir, out] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
  fs.mkdirSync(path.join(dir, "preview"), { recursive: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".html"))) {
    await page.goto(`file://${path.resolve(dir, f)}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const pdf = path.join(out, f.replace(/\.html$/, ".pdf"));
    await page.pdf({ path: pdf, printBackground: true, preferCSSPageSize: true });
    const pages = await page.$$("section.page");
    for (let i = 0; i < pages.length; i++) await pages[i].screenshot({ path: path.join(dir, "preview", `${f.replace(/\.html$/, "")}-${i + 1}.png`) });
    console.log(pdf, (fs.statSync(pdf).size / 1024).toFixed(0), "KB,", pages.length, "pages");
  }
  await browser.close();
})();
