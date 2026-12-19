// Live browser smoke test: opens each tool on the deployed site, enters a test
// location, presses the main button, and reports JS errors, failed same-site
// requests, and whether results appeared. Usage:
//   node ops/smoke-live.js [baseUrl]   (needs puppeteer-core + a Chrome binary)
const puppeteer = require('puppeteer-core');
const BASE = process.argv[2] || 'https://zipsightlab.netlify.app';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const LOC = 'York, PA';
const PAGES = ['1-customer-fit','2-site-scout','3-competitor-heatmap','4-cost-snapshot',
  '5-hiring-wage','6-grants-finder','7-foot-traffic','8-b2b-neighbor-map',
  '9-seasonality-sketch','10-market-saturation'];
const BTN = /run|score|find|show|compare|go\b|analy|check|map|search|scout|build|sketch|look/i;

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--ignore-certificate-errors'] });
  const rows = [];
  for (const slug of PAGES) {
    const page = await browser.newPage();
    const errs = [], bad = [];
    page.on('pageerror', e => errs.push(String(e.message).slice(0, 120)));
    page.on('response', r => { const u = r.url();
      if (u.startsWith(BASE) && r.status() >= 400 && !u.includes('/api/track') && !u.includes('favicon')) bad.push(r.status() + ' ' + u.replace(BASE, '')); });
    let status = 'ok', note = '';
    try {
      await page.goto(`${BASE}/${slug}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      const before = await page.evaluate(() => document.body.innerText.length);
      const filled = await page.evaluate((loc) => {
        const ids = ['loc', 'a'];
        for (const id of ids) { const el = document.getElementById(id);
          if (el) { el.value = loc; el.dispatchEvent(new Event('input', { bubbles: true })); return id; } }
        return null; }, slug === '4-cost-snapshot' ? '17401' : LOC);
      if (slug === '4-cost-snapshot') await page.evaluate(() => { const b = document.getElementById('b'); if (b) b.value = '17322'; });
      const clicked = await page.evaluate((src) => { const re = new RegExp(src, 'i');
        const b = [...document.querySelectorAll('button')].find(x => x.offsetParent && re.test(x.innerText));
        if (b) { b.click(); return b.innerText.trim().slice(0, 30); } return null; }, BTN.source);
      await new Promise(r => setTimeout(r, 20000));
      const after = await page.evaluate(() => document.body.innerText.length);
      const errText = await page.evaluate(() => (document.body.innerText.match(/(could not|couldn't|error|failed|try again)[^\n]{0,80}/i) || [''])[0]);
      note = `input=${filled} btn="${clicked}" text ${before}->${after}` + (errText ? ` msg="${errText}"` : '');
      if (!clicked || after <= before) status = 'CHECK';
      if (errs.length || bad.length) status = 'FAIL';
    } catch (e) { status = 'FAIL'; note = e.message.slice(0, 120); }
    rows.push({ slug, status, note, errs: errs.slice(0, 2), bad: bad.slice(0, 3) });
    console.log(`${status.padEnd(5)} ${slug.padEnd(22)} ${note}` + (errs.length ? ` | js: ${errs[0]}` : '') + (bad.length ? ` | http: ${bad.join(', ')}` : ''));
    await page.close();
  }
  await browser.close();
  process.exit(rows.some(r => r.status === 'FAIL') ? 1 : 0);
})();
