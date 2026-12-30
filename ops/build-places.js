// Builds data/places/<ST>.json: town name -> [lat, lon], from the U.S. Census Bureau
// Gazetteer files (public domain): places (cities, towns, boroughs, villages, CDPs) plus
// county subdivisions (townships), so "Town, ST" lookups need no outside geocoding service.
// Run: node ops/build-places.js <dir with 20xx_Gaz_place_national.txt and 20xx_Gaz_cousubs_national.txt>
// Source: https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html
// The page-side matcher (zsNorm in each tool page) must normalize names exactly like norm() below.
const fs = require("fs"), path = require("path");
const dir = process.argv[2];
if (!dir) { console.error("usage: node ops/build-places.js <gazetteer dir>"); process.exit(1); }
const TYPES = /\s+(city and borough|urban county|consolidated government \(balance\)|metropolitan government \(balance\)|metro government \(balance\)|unified government \(balance\)|\(balance\)|city|town|village|borough|cdp|municipality|township|plantation|ccd|charter township|comunidad|zona urbana|location|gore|grant|purchase|unorganized territory|precinct|district)$/i;
function norm(s) {
  s = s.toLowerCase().replace(/[.'’]/g, "").replace(/-/g, " ").replace(/\s+/g, " ").trim();
  let prev; do { prev = s; s = s.replace(TYPES, "").trim(); } while (s !== prev && s);
  return s.replace(/^saint /, "st ").replace(/^sainte /, "ste ");
}
const out = {}, alias = {};
function load(file, isPlace) {
  const lines = fs.readFileSync(path.join(dir, file), "utf8").split("\n");
  const h = lines[0].split("\t").map(x => x.trim());
  const iS = h.indexOf("USPS"), iN = h.indexOf("NAME"), iA = h.indexOf("ALAND"), iLa = h.indexOf("INTPTLAT"), iLo = h.indexOf("INTPTLONG");
  for (const ln of lines.slice(1)) {
    const c = ln.split("\t"); if (c.length < 5) continue;
    const st = c[iS].trim(), raw = c[iN].trim(), key = norm(raw), aland = +c[iA];
    if (!key || /^(district|precinct|unorganized|census county division) ?\d*$/.test(key)) continue;
    const keys = [key];
    // consolidated cities: "Nashville-Davidson metropolitan government (balance)" -> also "nashville"
    // hyphenated/consolidated names ("Lexington-Fayette urban county") also answer to the first part,
    // but only if no real place has that name (applied after loading)
    if (isPlace && /[-\/]/.test(raw)) { const a = norm(raw.split(/[-\/]/)[0]); (alias[st] = alias[st] || {})[a] = alias[st][a] || [+(+c[iLa]).toFixed(4), +(+c[iLo]).toFixed(4)]; }
    if (/^urban /.test(key)) keys.push(key.slice(6)); // "Urban Honolulu CDP" -> "honolulu"
    const m = out[st] = out[st] || {};
    for (const k of keys) {
      const prev = m[k];
      // places win over townships of the same name; otherwise keep the larger area
      if (!prev || (isPlace && !prev.p) || (isPlace === prev.p && aland > prev.a))
        m[k] = { p: isPlace, a: aland, ll: [+(+c[iLa]).toFixed(4), +(+c[iLo]).toFixed(4)] };
    }
  }
}
const files = fs.readdirSync(dir);
load(files.find(f => /_Gaz_cousubs_national\.txt$/.test(f)), false);
load(files.find(f => /_Gaz_place_national\.txt$/.test(f)), true);
for (const st in alias) for (const a in alias[st]) if (a && !out[st][a]) out[st][a] = { p: true, a: 0, ll: alias[st][a] };
fs.mkdirSync("data/places", { recursive: true });
let n = 0;
for (const st of Object.keys(out).sort()) {
  const o = {}; for (const k of Object.keys(out[st]).sort()) { o[k] = out[st][k].ll; n++; }
  fs.writeFileSync(`data/places/${st}.json`, JSON.stringify(o));
}
console.log("wrote", Object.keys(out).length, "state files,", n, "names");
