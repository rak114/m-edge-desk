import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const TARGET_URL =
  'https://artificialanalysis.ai/models#artificial-analysis-intelligence-index-chart';
const OUT_DIR = path.resolve(process.cwd(), 'snapshots');
const OUT_FILE = path.join(OUT_DIR, 'aa-intelligence-index.png');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 2,
    acceptDownloads: true,
  });
  const page = await context.newPage();

  console.log('Opening Artificial Analysis models page...');
  await page.goto(TARGET_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3000);

  const chartAnchor = page.locator('#artificial-analysis-intelligence-index-chart').first();
  if ((await chartAnchor.count()) > 0) {
    await chartAnchor.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
  }

  // Strategy 1: Try clicking the official chart's built-in "Download" button if present
  try {
    const chartSection = chartAnchor.locator('xpath=ancestor::section[1]');
    const downloadBtn = chartSection
      .locator('button:has-text("Download"), button[aria-label*="download" i], button[title*="download" i]')
      .first();

    if ((await downloadBtn.count()) > 0 && (await downloadBtn.isVisible())) {
      console.log('Found official download button, capturing downloaded PNG...');
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 15000 }),
        downloadBtn.click(),
      ]);
      await download.saveAs(OUT_FILE);
      console.log(`Saved official downloaded image to ${OUT_FILE}`);
      await browser.close();
      return;
    }
  } catch (err) {
    console.warn('Official download button flow skipped, falling back to high-DPI element capture:', err);
  }

  // Strategy 2: High-DPI (2x) direct element screenshot of the Intelligence Index chart block
  const targetElement =
    (await chartAnchor.count()) > 0
      ? chartAnchor
      : page.locator('canvas, svg').first();

  await targetElement.screenshot({ path: OUT_FILE });
  console.log(`Saved 2x chart snapshot to ${OUT_FILE}`);
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
