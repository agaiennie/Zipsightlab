// Builds /states/<state>.html: which service businesses have fewer (or more) competitors
// per resident in each state than the U.S. average, from Census Nonemployer Statistics 2023
// + County Business Patterns 2023, and ACS 2023 population/income.
// Run: node ops/build-states.js [censusBase]   (default: the live site's /api/census proxy)
// Re-run when business types change, then run ops/build-guides.js (it adds these to the sitemap).
const fs = require("fs");
const BASE = "https://zipsightlab.netlify.app";
const API = process.argv[2] || BASE + "/api/census";
const src = fs.readFileSync("market-navigator.html", "utf8");
const i = src.indexOf("const IND=["), j = src.indexOf("];", i);
const IND = eval(src.slice(i + 10, j + 1)).filter(t => t.svc && t.nx);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = n => n.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
const get = async p => { const r = await fetch(API + "/" + p); if (!r.ok) throw new Error(p + " " + r.status); return r.json(); };
// rows: [value, code, (code), geo] -> { geo: { code: value } }
const table = rows => { const m = {}; rows.slice(1).forEach(x => { const g = x[x.length - 1]; (m[g] = m[g] || {})[x[1]] = +x[0]; }); return m; };

(async () => {
  const [neS, emS, neU, emU, popS, popU] = await Promise.all([
    get("2023/nonemp?get=NESTAB,NAICS2022&NAICS2022=*&for=state:*").then(table),
    get("2023/cbp?get=ESTAB,NAICS2017&NAICS2017=*&for=state:*").then(table),
    get("2023/nonemp?get=NESTAB,NAICS2022&NAICS2022=*&for=us:*").then(table),
    get("2023/cbp?get=ESTAB,NAICS2017&NAICS2017=*&for=us:*").then(table),
    get("2023/acs/acs5?get=NAME,B01003_001E,B19013_001E&for=state:*"),
    get("2023/acs/acs5?get=NAME,B01003_001E,B19013_001E&for=us:*")]);
  const US = { pop: +popU[1][1], inc: +popU[1][2] }, ne = neU["1"], em = emU["1"];
  const states = popS.slice(1).map(r => ({ name: r[0], pop: +r[1], inc: +r[2], fips: r[3] }))
    .filter(s => s.fips !== "72").sort((a, b) => a.name.localeCompare(b.name));
  fs.mkdirSync("states", { recursive: true });
  const css = fs.readFileSync("ops/build-guides.js", "utf8").match(/const css = `([\s\S]*?)`;/)[1] +
    ".bar{height:12px;border-radius:6px;display:inline-block;vertical-align:middle}.num{white-space:nowrap;text-align:right}";
  const byType = {}, byFips = {};
  for (const s of states) {
    const rows = [], used = new Set();
    for (const t of IND) for (const code of t.nx) {
      if (ne[code] == null || em[code] == null) continue;
      const loc = ((neS[s.fips] || {})[code] || 0) + ((emS[s.fips] || {})[code] || 0);
      if (!loc) break; // not published for this state: leave it out rather than show a false zero
      const l = loc / s.pop * 1e4, n = (ne[code] + em[code]) / US.pop * 1e4;
      (byFips[s.fips] = byFips[s.fips] || {})[t.id] = +(l / n).toFixed(3);
      if (used.has(code)) break; // two types sharing one broad group: list it once on the page
      used.add(code);
      rows.push({ t, l, n, r: l / n, broad: code !== t.nx[0] || !!t.nxBroad });
      break;
    }
    rows.forEach(x => (byType[x.t.id] = byType[x.t.id] || []).push({ name: s.name, slug: slug(s.name), r: +x.r.toFixed(3), broad: x.broad }));
    rows.sort((a, b) => a.r - b.r);
    const room = rows.slice(0, 8), crowd = rows.slice(-5).reverse();
    const row = x => {
      const w = Math.min(100, Math.round(x.r * 50)), c = x.r < 0.8 ? "#12a150" : x.r <= 1.2 ? "#e0a100" : "#c0473c";
      return `<tr><td><a href="/start/${x.t.id}">${x.t.emoji} ${esc(x.t.name)}</a>${x.broad ? " *" : ""}</td><td class="num">${x.l.toFixed(1)} vs ${x.n.toFixed(1)}</td><td style="width:34%"><span class="bar" style="width:${w}%;background:${c}"></span> ${Math.round(x.r * 100)}%</td></tr>`;
    };
    const url = `${BASE}/states/${slug(s.name)}`;
    const title = `Best service businesses to start in ${s.name} (fewest competitors per resident) — ZipSight Labs`;
    const top = room.slice(0, 3).map(x => x.t.name.toLowerCase()).join(", ");
    const desc = `${s.name} has fewer ${top} businesses per resident than the U.S. average, per 2023 Census data. Free state-by-state comparison of ${rows.length} service businesses.`;
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="ZipSight Labs"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">
<style>${css}</style></head><body>
<header><div class="wrap"><a class="brand" href="/">◆ ZipSight Labs</a><h1>Service businesses with room to grow in ${esc(s.name)}</h1><p class="lead">${s.pop.toLocaleString("en-US")} residents · median household income $${s.inc.toLocaleString("en-US")} (U.S. $${US.inc.toLocaleString("en-US")})</p></div></header>
<main class="wrap">
<div class="card"><h2>Fewest competitors per resident, compared with the U.S.</h2>
<p class="small">Businesses per 10,000 residents in ${esc(s.name)} vs the U.S. 100% = same as the national average; under 80% (green) = fewer competitors than usual.</p>
<table>${room.map(row).join("")}</table></div>
<div class="card"><h2>Most crowded, compared with the U.S.</h2><table>${crowd.map(row).join("")}</table></div>
<div class="card"><h2>Statewide is only a starting point</h2><p>Competition varies a lot from county to county. Check your own town or ZIP code free, with local demand, incomes and competitors:</p>
<a class="cta" href="/market-navigator">Check my ZIP code for free →</a></div>
<p class="small">Source: U.S. Census Bureau, Nonemployer Statistics 2023 (one-person businesses) plus County Business Patterns 2023 (businesses with employees), and American Community Survey 2023 5-year estimates. * = counted in a broader industry group because Census doesn't publish this exact business separately, so the comparison is approximate. A low count can also mean low demand, not only an opening: check incomes and local demand before you decide.</p>
<p><a href="/states/">All states</a> · <a href="/start/">Business guides</a></p>
</main><script>try{navigator.sendBeacon("/api/track","states")}catch(e){}</script></body></html>`;
    fs.writeFileSync(`states/${slug(s.name)}.html`, html);
  }
  const idx = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Best small businesses to start, state by state (Census data) — ZipSight Labs</title>
<meta name="description" content="Which service businesses have fewer competitors per resident in your state? Free state-by-state comparison from 2023 U.S. Census data.">
<link rel="canonical" href="${BASE}/states/"><style>${css}</style></head><body>
<header><div class="wrap"><a class="brand" href="/">◆ ZipSight Labs</a><h1>Best service businesses to start, by state</h1><p class="lead">Where each business has fewer competitors per resident than the U.S. average. 2023 Census data.</p></div></header>
<main class="wrap"><div class="card"><ul class="grid">${states.map(s => `<li><a href="/states/${slug(s.name)}">${esc(s.name)}</a></li>`).join("")}</ul></div>
<p><a class="cta" href="/market-navigator">Check your own ZIP code →</a></p></main>
<script>try{navigator.sendBeacon("/api/track","states")}catch(e){}</script></body></html>`;
  fs.writeFileSync("states/index.html", idx);
  fs.writeFileSync("ops/state-ratios.json", JSON.stringify(byType));
  fs.mkdirSync("data", { recursive: true });
  fs.writeFileSync("data/state-ratios.json", JSON.stringify(byFips)); // read by the guided report
  console.log("built", states.length, "state pages,", IND.length, "service types");
})();
