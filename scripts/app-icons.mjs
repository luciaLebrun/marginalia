/**
 * Draw the app icons (MRG-125): the tri-band frame at icon scale — Penguin
 * Orange, paper, ink — with the wordmark's M in the field band.
 *
 *   node scripts/app-icons.mjs
 *
 * There is no logo (PRODUCT.md), so the icon is the system's own signature
 * object rather than an invented mark. The M is set in Archivo at the
 * wordmark's voice (700, wdth 118), rendered by a real browser because the one
 * family has to be the real one. It sits inside the maskable safe zone (the
 * central 80% circle), so the 512 doubles as the maskable icon.
 *
 * Writes public/icons/icon-{192,512}.png, src/app/apple-icon.png (180) and
 * src/app/favicon.ico (16/32/48). Fetches the font from Google Fonts while it
 * runs; the outputs are committed, so a build never needs the network.
 */
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { chromium } from "@playwright/test";

const ORANGE = "#e8501b";
const PAPER = "#f4f1e8";
const INK = "#16130f";

const html = (size) => `<!doctype html>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=block">
<style>
  html, body { margin: 0; }
  .icon { width: ${size}px; height: ${size}px; display: grid; grid-template-rows: 30% 1fr 22%; }
  .field { background: ${PAPER}; display: grid; place-items: center; }
  .m {
    font-family: Archivo; font-weight: 700; font-stretch: 118%;
    font-size: ${size * 0.4}px; line-height: 1; color: ${INK};
    letter-spacing: -0.02em; transform: translateY(4%);
  }
</style>
<div class="icon">
  <div style="background:${ORANGE}"></div>
  <div class="field"><span class="m">M</span></div>
  <div style="background:${INK}"></div>
</div>`;

const browser = await chromium.launch();

async function render(size) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(html(size), { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const shot = await page.screenshot({ clip: { x: 0, y: 0, width: size, height: size } });
  // Chromium writes an opaque screenshot as RGB, and Next's .ico decoder takes
  // RGBA only: read the pixels back through a canvas and write RGBA ourselves.
  const pixels = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    return Array.from(context.getImageData(0, 0, image.width, image.height).data);
  }, `data:image/png;base64,${shot.toString("base64")}`);
  await page.close();
  return rgbaPng(size, Buffer.from(pixels));
}

/** A PNG of 8-bit RGBA rows, unfiltered: small enough at icon sizes. */
function rgbaPng(size, rgba) {
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit, RGBA, deflate, no filter, no interlace
  const rows = [];
  for (let y = 0; y < size; y++) rows.push(Buffer.from([0]), rgba.subarray(y * size * 4, (y + 1) * size * 4));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** An .ico of PNG entries, which every browser since IE has read. */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + i * 16;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.png)]);
}

writeFileSync("public/icons/icon-512.png", await render(512));
writeFileSync("public/icons/icon-192.png", await render(192));
writeFileSync("src/app/apple-icon.png", await render(180));
const small = [];
for (const size of [16, 32, 48]) small.push({ size, png: await render(size) });
writeFileSync("src/app/favicon.ico", ico(small));

await browser.close();
console.log("icons written");
