// Builds /start/<type>.html plain-language guides from the guided report's business library.
// Run: node ops/build-guides.js   (re-run whenever business types change in market-navigator.html)
const fs = require("fs");
const BASE = "https://zipsightlab.netlify.app";
const src = fs.readFileSync("market-navigator.html", "utf8");
const i = src.indexOf("const IND=["), j = src.indexOf("];", i);
const IND = eval(src.slice(i + 10, j + 1));
const RAT = fs.existsSync("ops/state-ratios.json") ? JSON.parse(fs.readFileSync("ops/state-ratios.json", "utf8")) : {};
const stateCard = t => { const a = (RAT[t.id] || []).slice().sort((x, y) => x.r - y.r); if (a.length < 10) return "";
  const li = x => `<li><a href="/states/${x.slug}">${esc(x.name)}</a>: ${Math.round(x.r * 100)}% of the U.S. rate</li>`;
  return `<div class="card"><h2>States with the fewest competitors per resident</h2><ul>${a.slice(0, 5).map(li).join("")}</ul><p class="small">Most crowded: ${a.slice(-3).reverse().map(x => `<a href="/states/${x.slug}">${esc(x.name)}</a> (${Math.round(x.r * 100)}%)`).join(", ")}. Census 2023 business counts per 10,000 residents${a[0].broad ? ", counted in a broader industry group (approximate)" : ""}. Fewer competitors can also mean less demand.</p></div>`; };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const an = w => (/^[aeiou]/i.test(w) ? "an " : "a ") + w;
const money = n => "$" + Math.round(n).toLocaleString("en-US");
const startTxt = { 1: "Low — you can start with tools you mostly have", 2: "Moderate — some equipment, licensing or insurance up front", 3: "Higher — a storefront, build-out or major equipment" };
const styleTxt = { service: "You go to the customer (mobile / service business)", online: "Can be run from home or online", storefront: "Needs a physical location customers visit" };
const css = `:root{--navy:#0f2740;--navy2:#1b3a5b;--teal:#0ea5a4;--ink:#132a3e;--muted:#5b7085;--line:#e2e9f0;--bg:#f5f8fb}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:var(--ink);background:var(--bg);line-height:1.55}
a{color:#0b807f}header{background:linear-gradient(135deg,var(--navy),var(--navy2));color:#fff;padding:26px 18px 30px}
.wrap{max-width:820px;margin:0 auto;padding:0 16px}.brand{font-weight:700;color:#fff;text-decoration:none}h1{font-size:27px;margin:14px 0 6px}
.lead{color:#cfe0ee;margin:0}main{padding:24px 0 60px}.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px 20px;margin:0 0 16px}
h2{font-size:18px;margin:0 0 8px}table{border-collapse:collapse;width:100%}td{padding:7px 4px;border-top:1px solid var(--line);vertical-align:top}
td:first-child{color:var(--muted);width:38%}.cta{display:inline-block;background:var(--teal);color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:10px}
.small{font-size:13px;color:var(--muted)}ul.grid{columns:2;padding-left:18px}ul.grid li a,main li a{display:inline-block;padding:7px 0}@media(max-width:600px){ul.grid{columns:1}}`;
function page(t) {
  const url = `${BASE}/start/${t.id}`;
  const title = `How to start ${an(t.name)} business: is there demand near you? — ZipSight Labs`;
  const desc = `${t.v} Free plain-English guide: who buys, how it makes money, startup cost, local wages, and a free check of demand and competition in your ZIP code.`;
  const roles = t.roles.map(r => `<tr><td>${esc(r[0])}</td><td>${money(r[1])} / year</td></tr>`).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="ZipSight Labs"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta name="twitter:card" content="summary">
<style>${css}</style></head><body>
<header><div class="wrap"><a class="brand" href="/">◆ ZipSight Labs</a><h1>${t.emoji} Starting ${esc(an(t.name))} business</h1><p class="lead">${esc(t.v)}</p></div></header>
<main class="wrap">
<div class="card"><h2>Is there room for one near you?</h2><p>The answer depends on your town: how many households, what they earn, and how many competitors are already there. ZipSight checks that for free using U.S. Census data.</p>
<a class="cta" href="/market-navigator?type=${t.id}">Check my ZIP code for free →</a><p class="small">No sign-up. Takes about a minute.</p></div>
<div class="card"><h2>The business in plain English</h2><table>
<tr><td>Who buys</td><td>${esc(t.who)}</td></tr><tr><td>How it makes money</td><td>${esc(t.rev)}</td></tr>
<tr><td>What makes or breaks it</td><td>${esc(t.mob)}</td></tr><tr><td>Pricing tip</td><td>${esc(t.price)}</td></tr>
<tr><td>Startup cost</td><td>${startTxt[t.startup] || "Varies"}</td></tr><tr><td>How it runs</td><td>${styleTxt[t.style] || ""}</td></tr></table></div>
<div class="card"><h2>Your first step</h2><p>${esc(t.step)}</p></div>
${stateCard(t)}<div class="card"><h2>What the work pays (U.S. average)</h2><table>${roles}</table>
<p class="small">U.S. Bureau of Labor Statistics national wage estimates (May 2023 to May 2025); roles marked "est." or "proxy" are ZipSight estimates. Local pay differs — the guided report shows wages for your area.</p></div>
<div class="card"><h2>Other businesses to compare</h2><ul class="grid">${IND.filter(x => x.cat === t.cat && x.id !== t.id).map(x => `<li><a href="/start/${x.id}">${esc(x.name)}</a></li>`).join("")}</ul>
<p><a href="/start/">See all ${IND.length} business guides</a></p></div>
<p class="small">ZipSight Labs is a free, self-serve market check built on public data, from the team at GeoMarket Insights. Guides are general information, not legal, tax or licensing advice — check your state's rules.</p>
</main><script>try{navigator.sendBeacon("/api/track","start")}catch(e){}</script></body></html>`;
}
for (const t of IND) fs.writeFileSync(`start/${t.id}.html`, page(t));
const cats = [...new Set(IND.map(t => t.cat))];
const idx = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Small business startup guides: ${IND.length} businesses you can start — ZipSight Labs</title>
<meta name="description" content="Free plain-English guides to ${IND.length} small businesses: who buys, how they make money, startup cost and local demand. Check any idea against your ZIP code for free.">
<link rel="canonical" href="${BASE}/start/"><style>${css}</style></head><body>
<header><div class="wrap"><a class="brand" href="/">◆ ZipSight Labs</a><h1>What business could you start?</h1><p class="lead">${IND.length} plain-English guides. Pick one, then check it against your own ZIP code for free.</p></div></header>
<main class="wrap">${cats.map(c => `<div class="card"><h2>${esc(c)}</h2><ul class="grid">${IND.filter(t => t.cat === c).map(t => `<li><a href="/start/${t.id}">${t.emoji} ${esc(t.name)}</a></li>`).join("")}</ul></div>`).join("")}
<p><a class="cta" href="/market-navigator">Not sure? Let ZipSight suggest one for your ZIP →</a></p></main>
<script>try{navigator.sendBeacon("/api/track","start")}catch(e){}</script></body></html>`;
fs.writeFileSync("start/index.html", idx);
// sitemap
const pages = ["/", "/market-navigator", ...["1-customer-fit","2-site-scout","3-competitor-heatmap","4-cost-snapshot","5-hiring-wage","6-grants-finder","7-foot-traffic","8-b2b-neighbor-map","9-seasonality-sketch","10-market-saturation"].map(p => "/" + p), "/privacy", "/start/", ...IND.map(t => "/start/" + t.id)];
if (fs.existsSync("states")) pages.push("/states/", ...fs.readdirSync("states").filter(f => f.endsWith(".html") && f !== "index.html").map(f => "/states/" + f.slice(0, -5)));
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `  <url><loc>${BASE}${p}</loc></url>`).join("\n")}\n</urlset>\n`);
console.log("built", IND.length, "guides");
