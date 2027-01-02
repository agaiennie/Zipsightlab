// ZipSight Labs — privacy-light usage counter (Netlify Blobs, free tier).
// POST /api/track  body: tool slug  -> increments today's count for that tool.
// GET  /api/stats                   -> JSON {date: {tool: count}} for the last 90 days.
// Stores no IP, no cookies, no user data: only (date, tool, count).
import { getStore } from "@netlify/blobs";

const TOOLS = new Set(["home","shared","homecheck","states","market-navigator","1-customer-fit","2-site-scout","3-competitor-heatmap",
  "4-cost-snapshot","5-hiring-wage","6-grants-finder","7-foot-traffic","8-b2b-neighbor-map",
  "9-seasonality-sketch","10-market-saturation","reports","start"]);
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req) => {
  const store = getStore("usage");
  if (req.method === "POST") {
    const tool = (await req.text()).trim().slice(0, 40);
    if (!TOOLS.has(tool)) return json({ error: "unknown tool" }, 400);
    const day = new Date().toISOString().slice(0, 10);
    const cur = (await store.get(day, { type: "json" })) || {};
    cur[tool] = (cur[tool] || 0) + 1;   // low traffic: last-write-wins is acceptable
    await store.setJSON(day, cur);
    return json({ ok: true });
  }
  const { blobs } = await store.list();
  const keep = blobs.map(b => b.key).sort().slice(-90);
  const out = {};
  for (const k of keep) out[k] = await store.get(k, { type: "json" });
  return json(out);
};

export const config = { path: ["/api/track", "/api/stats"] };
