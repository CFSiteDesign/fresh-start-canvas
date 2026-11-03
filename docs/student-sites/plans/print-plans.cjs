// Prints the trip plan pages from make-plans.ts to PDF. Usage: node print-plans.cjs <work dir> <public/plans>
const { chromium } = require(process.env.HOME + "/collective-partnerships-desk/node_modules/playwright");
const fs = require("fs");
const path = require("path");
const [dir, out] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".html"))) {
    await page.goto(`file://${path.resolve(dir, f)}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const pdf = path.join(out, f.replace(/\.html$/, ".pdf"));
    await page.pdf({ path: pdf, format: "A4", printBackground: true, preferCSSPageSize: true });
    console.log(pdf, (fs.statSync(pdf).size / 1024).toFixed(0), "KB");
  }
  await browser.close();
})();
