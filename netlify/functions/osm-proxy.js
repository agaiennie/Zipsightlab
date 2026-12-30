/* ZipSight Labs — OpenStreetMap (Overpass) relay (Netlify function).
   GET /api/osm?mode=count|pts&sel=amenity=cafe,shop=bakery&lat=39.96&lon=-76.73&r=8047
   The server builds the Overpass query itself from validated parts (no free-form
   queries), tries the mirrors in order, and lets the CDN cache answers for a day,
   which cuts load on volunteer-run servers. Visitors' browsers then contact only
   ZipSight for map data. Pages fall back to calling the mirrors directly if this fails.
   Mirrors: see /privacy for who runs each. Must finish inside the 10s function limit. */
var MIRRORS = [
  ['https://overpass.private.coffee/api/interpreter', 4500],
  ['https://overpass.private.coffee/api/interpreter', 3000], // one retry: it sometimes answers 504 when busy
  ['https://overpass-api.de/api/interpreter', 1500]          // has refused this server with 406; kept as last try
];
var SEL_RE = /^[a-z_:]{2,30}=[a-z0-9_;:\- ]{1,40}$/i;
function out(code, obj, cache) {
  var h = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
  if (cache) { h['Cache-Control'] = 'public, max-age=86400'; h['Netlify-CDN-Cache-Control'] = 'public, durable, max-age=86400'; }
  return { statusCode: code, headers: h, body: JSON.stringify(obj) };
}
exports.handler = async function (event) {
  var p = event.queryStringParameters || {};
  var mode = p.mode === 'count' ? 'count' : 'pts';
  var lat = +p.lat, lon = +p.lon, r = Math.round(+p.r);
  var sel = String(p.sel || '').split(',').filter(Boolean);
  if (!(lat >= 17 && lat <= 72 && lon >= -180 && lon <= -60)) return out(400, { error: 'U.S. lat/lon only' });
  if (!(r >= 100 && r <= 25000)) return out(400, { error: 'radius out of range' });
  if (!sel.length || sel.length > 12 || !sel.every(function (s) { return SEL_RE.test(s); })) return out(400, { error: 'bad sel' });
  lat = lat.toFixed(4); lon = lon.toFixed(4);
  var q = '[out:json][timeout:25];(' + sel.map(function (s) {
    var i = s.indexOf('='); return 'nwr["' + s.slice(0, i) + '"="' + s.slice(i + 1) + '"](around:' + r + ',' + lat + ',' + lon + ');';
  }).join('') + ');' + (mode === 'count' ? 'out count;' : 'out center tags;');
  var tried = [];
  for (var k = 0; k < MIRRORS.length; k++) {
    var host = MIRRORS[k][0].split('/')[2];
    try {
      var res = await fetch(MIRRORS[k][0], { method: 'POST', body: 'data=' + encodeURIComponent(q),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ZipSightLab/1.0 (+https://zipsightlab.netlify.app)' },
        signal: AbortSignal.timeout(MIRRORS[k][1]) });
      if (!res.ok) { tried.push(host + ' ' + res.status); continue; }
      var j = JSON.parse(await res.text());       // mirrors sometimes send an HTML error page with status 200
      if (!Array.isArray(j.elements)) { tried.push(host + ' bad body'); continue; }
      return out(200, { source: MIRRORS[k][0].split('/')[2], elements: j.elements }, true);
    } catch (e) { tried.push(host + ' ' + (e && e.name === 'TimeoutError' ? 'timeout' : 'error')); }
  }
  return out(502, { error: 'all OpenStreetMap mirrors busy', tried: tried });
};
