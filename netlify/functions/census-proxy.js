/* ZipSight Labs — Census Data API pass-through (Netlify function).
   Browser pages call /api/census/<year>/<dataset>?get=...&for=...
   This forwards to https://api.census.gov/data/<same path+query>, drops any
   key the browser sent, and adds the site key from the CENSUS_API_KEY env var.
   The key therefore never appears in public page source. */
var SITE_KEY = process.env.CENSUS_API_KEY || process.env.Census_API_Key || '';
exports.handler = async function (event) {
  var headers = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json',
                  'Cache-Control': 'public, max-age=86400' };
  // Path after /api/census/ (redirect) or /.netlify/functions/census-proxy/
  var path = (event.path || '').replace(/^.*?\/(api\/census|\.netlify\/functions\/census-proxy)\/?/, '');
  if (!/^[0-9]{4}(\/[a-z0-9_]+){1,4}$/i.test(path)) {
    return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Bad Census path' }) };
  }
  var params = new URLSearchParams();
  var q = event.multiValueQueryStringParameters || {};
  Object.keys(q).forEach(function (k) {
    if (k.toLowerCase() === 'key') return;
    (q[k] || []).forEach(function (v) { params.append(k, v); });
  });
  if (!params.get('get')) return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Missing get=' }) };
  if (SITE_KEY) params.append('key', SITE_KEY);
  var url = 'https://api.census.gov/data/' + path + '?' + params.toString();
  try {
    var r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
    var body = await r.text();
    if (r.status >= 300 && r.status < 400) {
      return { statusCode: 502, headers: headers, body: JSON.stringify({ error: SITE_KEY ? 'Census rejected the site key (invalid or not yet activated).' : 'CENSUS_API_KEY is not set for functions on the server.' }) };
    }
    if (r.status >= 500 && body.trim().charAt(0) !== '[' && body.trim().charAt(0) !== '{') {
      headers['Cache-Control'] = 'no-store'; // don't cache an outage
      return { statusCode: r.status, headers: headers, body: JSON.stringify({ error: 'Census data service unavailable (maintenance or busy). Try again later.' }) };
    }
    if (r.status !== 200) headers['Cache-Control'] = 'no-store';
    return { statusCode: r.status, headers: headers, body: body };
  } catch (e) {
    headers['Cache-Control'] = 'no-store';
    var slow = e && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return { statusCode: slow ? 504 : 502, headers: headers, body: JSON.stringify({ error: slow ? 'Census data service is not answering right now (outage or maintenance). Try again later.' : 'Census unreachable: ' + String(e && e.message || e) }) };
  }
};
