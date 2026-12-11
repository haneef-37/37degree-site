#!/usr/bin/env node
// Builds js/cms.js from the calendar cards in content/calendar/*.json (edited in the admin panel or Pages CMS, see .pages.yml)
// and the case studies in content/cases/*.json (edited in the admin panel).
// Run: node scripts/build-content.mjs   (the "Build content" GitHub Action runs it on every save)
// The cards-to-site rules live in js/content-lib.js, shared with the admin panel.

import { readdirSync, readFileSync, writeFileSync, openSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const { build, buildCases, render, DIR, CASES_DIR, OUT } = createRequire(import.meta.url)('../js/content-lib.js');

/* ── Image sizes ───────────────────────────────────── */
// every image's width and height, read from the file's own header, so a layout can hold each one's place before it loads
function sizeOf(file) {
  const b = Buffer.alloc(65536), fd = openSync(file, 'r');
  const n = readSync(fd, b, 0, b.length, 0);
  closeSync(fd);
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)]; // PNG: IHDR
  if (b[0] === 0xff && b[1] === 0xd8) { // JPEG: the first frame header
    for (let i = 2; i + 9 < n;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1], len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + len;
    }
  }
  return null;
}
function sizesIn(dir, out = {}) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) sizesIn(p, out);
    else if (/\.(jpe?g|png)$/i.test(e.name)) { const s = sizeOf(p); if (s) out[p] = s; }
  }
  return out;
}

/* ── Run ────────────────────────────────────────────── */
const read = (dir) => readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => {
  const file = join(dir, f);
  return { ...JSON.parse(readFileSync(file, 'utf8')), file };
});
const rows = read(DIR);
const events = build(rows);
const cases = buildCases(read(CASES_DIR), rows);
const sizes = sizesIn('assets/img');
writeFileSync(OUT, render(events, sizes, cases));
console.log(`Wrote ${OUT}: ${events.length} cards (${rows.length - events.length} unpublished or skipped), ${Object.keys(cases).length} case studies, ${Object.keys(sizes).length} image sizes.`);
