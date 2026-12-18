'use strict';
// Shared Playwright harness for the v0.22.0 test-plan checks (utilities/v0220_*_check.js),
// copied from the 2026-12-15 run. Images and results.jsonl go to OUT (a temp folder), never the repo.
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(require('os').tmpdir(), 'v0220_checks');
fs.mkdirSync(OUT, { recursive: true });
const { chromium } = require(ROOT + '/node_modules/playwright');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };

function startServer() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (fs.existsSync(p) && fs.statSync(p).isFile()) {
        res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
        fs.createReadStream(p).pipe(res);
      } else { res.writeHead(404); res.end(); }
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

const results = [];
function rec(id, status, detail) {
  results.push({ id, status, detail });
  console.log(`${status.padEnd(5)} ${id}  ${detail || ''}`);
}

async function run(fn, opts = {}) {
  const { srv, port } = await startServer();
  const browser = await chromium.launch({ args: ['--disable-gpu'] });
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: opts.dsf || 1, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('dialog', d => { errs.push('DIALOG:' + d.message().slice(0, 120)); d.accept(); });
  page.on('pageerror', e => errs.push('PAGEERR:' + String(e).slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE:' + m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port}/hex_map.html`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  // dismiss splash if present
  await page.evaluate(() => { const s = document.getElementById('splash-screen'); if (s) s.remove(); });
  const H = {
    page, errs, port, rec, ROOT,
    async load(rel) {
      await page.evaluate(async rel => {
        hexStates.clear();
        const d = await fetch(rel).then(r => r.json());
        applyLoadedMapData(d);
      }, rel);
      await page.waitForFunction(() => hexStates.size > 100, { timeout: 30000 });
      await page.waitForTimeout(800);
    },
    clearErrs() { errs.length = 0; },
  };
  try { await fn(H); }
  catch (e) { rec('HARNESS', 'ERROR', String(e.stack || e).slice(0, 600)); }
  finally {
    await browser.close(); srv.close();
    fs.appendFileSync(path.join(OUT, 'results.jsonl'),
      results.map(r => JSON.stringify(r)).join('\n') + (results.length ? '\n' : ''));
  }
}
module.exports = { run, ROOT, OUT };
