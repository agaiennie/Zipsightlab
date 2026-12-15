#!/usr/bin/env bash
# ZipSight Labs daily health check. Prints one line per check; exit 1 if any fail.
SITE="${SITE:-https://zipsightlab.netlify.app}"
fail=0
pages="/ /market-navigator /1-customer-fit /2-site-scout /3-competitor-heatmap /4-cost-snapshot /5-hiring-wage /6-grants-finder /7-foot-traffic /8-b2b-neighbor-map /9-seasonality-sketch /10-market-saturation"
for p in $pages; do
  code=$(curl -s -o /tmp/zs_page -w '%{http_code}' "$SITE$p")
  if [ "$code" != 200 ]; then echo "FAIL page $p -> $code"; fail=1; else echo "ok   page $p"; fi
  if grep -qE '[0-9a-f]{40}' /tmp/zs_page && grep -qi 'census' /tmp/zs_page && grep -qE 'KEY *= *"[0-9a-f]{40}"|value="[0-9a-f]{40}"' /tmp/zs_page; then echo "WARN key-like string exposed on $p"; fi
done
body=$(curl -s "$SITE/api/census/2022/acs/acs5?get=NAME,B01003_001E&for=zip%20code%20tabulation%20area:17322")
if echo "$body" | grep -q '17322'; then echo "ok   census proxy"; else echo "FAIL census proxy: ${body:0:120}"; fail=1; fi

# Third-party free data services the tools depend on. A dead one breaks tools silently.
# (Needs these hosts allowed in the agent's network settings; "blocked" = not checkable here.)
dep() { code=$(curl -s -o /dev/null -m 12 -w '%{http_code}' "$2"); 
  if [ "$3" = any ] && [ "$code" != 000 ] && [ "$code" -lt 500 ]; then code=200; fi
  case "$code" in 200) echo "ok   dep $1";; 000) echo "SKIP dep $1 (unreachable from agent)";; *) echo "FAIL dep $1 -> $code"; fail=1;; esac; }
[ -n "$CENSUS_API_KEY" ] && dep census-key "https://api.census.gov/data/2022/acs/acs5?get=NAME&for=zip%20code%20tabulation%20area:17322&key=${CENSUS_API_KEY:-none}"
dep zippopotam "https://api.zippopotam.us/us/17322"
dep fcc-area "https://geo.fcc.gov/api/census/area?lat=39.9&lon=-76.6&format=json"
dep open-meteo "https://geocoding-api.open-meteo.com/v1/search?name=York&count=1"
dep overpass "https://overpass-api.de/api/status"
dep leaflet-cdn "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"
dep grants-gov "https://api.grants.gov/v1/api/search2" any
exit $fail
