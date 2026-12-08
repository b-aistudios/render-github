// Export the Infographics hook timeline to PNG frames, one per frame.
// GitHub Actions version: uses puppeteer's bundled Chromium with --no-sandbox
// (Ubuntu 24.04 runners block the Chromium sandbox). Served over HTTP by the
// workflow (python http.server), NOT file:// — fonts and mask-image need HTTP.
// Env: URL (default http://127.0.0.1:5178/index.html?clean=1), FPS (30), OUT (frames)
import puppeteer from 'puppeteer';
import { mkdir } from 'node:fs/promises';

const URL = process.env.URL || 'http://127.0.0.1:5178/index.html?clean=1';
const FPS = Number(process.env.FPS || 30);
const OUT = process.env.OUT || 'frames';
const W = 1080, H = 1350;

await mkdir(OUT, { recursive: true });

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await page.goto(URL, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.OPENER && window.OPENER.ready', { timeout: 120000 });
await page.evaluate(() => document.fonts.ready);

const DUR = await page.evaluate(() => window.OPENER.DURATION);
const total = Math.ceil(DUR * FPS);
console.log(`${total} frames @ ${FPS} fps (${DUR}s) -> ${OUT}/`);

for (let i = 0; i < total; i++) {
  const t = i / FPS;
  await page.evaluate(async (time) => {
    window.OPENER.seek(time);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.OPENER.seek(time);
  }, t);
  await page.screenshot({ path: `${OUT}/f${String(i).padStart(5, '0')}.png`, clip: { x: 0, y: 0, width: W, height: H }, optimizeForSpeed: true });
  if (i % 30 === 0) process.stdout.write(`\r${i}/${total} ${t.toFixed(1)}s`);
}
console.log('\nselesai');
await browser.close();
