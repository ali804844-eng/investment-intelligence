'use strict';
/*
 * Muscat -> Europe round-trip fare finder.
 * Zero-dependency Node (>=18) server: serves ./public and keeps API keys server-side.
 *
 *   SERPAPI_KEY=xxxx TRAVELPAYOUTS_TOKEN=yyyy node server.js
 *
 * SERPAPI_KEY: live Google Flights prices (main source).
 * TRAVELPAYOUTS_TOKEN: Aviasales cached prices, used alone or to fill months Google does not cover.
 * Without either key the page runs in clearly-labelled demo mode.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const COUNTRIES = require('./public/countries.js');
const { googleSearch } = require('./google.js');

const PORT = Number(process.env.PORT) || 3000;
const TOKEN = process.env.TRAVELPAYOUTS_TOKEN || '';
const SERPAPI_KEY = process.env.SERPAPI_KEY || '';
const PROVIDER = SERPAPI_KEY ? 'google' : TOKEN ? 'travelpayouts' : 'demo';
const ORIGIN = (process.env.ORIGIN || 'MCT').toUpperCase();
const CURRENCY = (process.env.CURRENCY || 'omr').toLowerCase();
const MONTHS = 7;
const CACHE_TTL = (Number(process.env.CACHE_HOURS) || 3) * 3600e3;
/* Google searches use paid quota, so they are kept longer */
const GOOGLE_TTL = (Number(process.env.GOOGLE_CACHE_HOURS) || 6) * 3600e3;
const MAX_PARALLEL = Number(process.env.MAX_PARALLEL) || 5;
const API = 'https://api.travelpayouts.com/aviasales/v3/prices_for_dates';
const PUBLIC = path.join(__dirname, 'public');

/* ---------- helpers ---------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function monthList(n = MONTHS) {
  const d = new Date();
  const out = [];
  for (let i = 0; i < n; i++) {
    const m = new Date(d.getFullYear(), d.getMonth() + i, 1);
    out.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

function nights(dep, ret) {
  const a = Date.UTC(+dep.slice(0, 4), +dep.slice(5, 7) - 1, +dep.slice(8, 10));
  const b = Date.UTC(+ret.slice(0, 4), +ret.slice(5, 7) - 1, +ret.slice(8, 10));
  return Math.round((b - a) / 864e5);
}

/* simple concurrency limiter so we stay polite with the upstream API */
let active = 0;
const queue = [];
function limit(fn) {
  return new Promise((resolve, reject) => {
    queue.push({ fn, resolve, reject });
    pump();
  });
}
function pump() {
  while (active < MAX_PARALLEL && queue.length) {
    const { fn, resolve, reject } = queue.shift();
    active++;
    fn().then(resolve, reject).finally(() => { active--; pump(); });
  }
}

async function getJson(url, attempt = 0) {
  const r = await fetch(url, { headers: { 'X-Access-Token': TOKEN } });
  if (r.status === 429 && attempt < 3) {
    await sleep(1500 * (attempt + 1));
    return getJson(url, attempt + 1);
  }
  if (!r.ok) throw new Error(`Travelpayouts HTTP ${r.status}`);
  const j = await r.json();
  if (j.success === false) throw new Error(j.error || 'Travelpayouts error');
  return Array.isArray(j.data) ? j.data : [];
}

/* All cached fares for one leg type, every date (fewer calls than one per month).
   kind: rt = MCT->city round trip, out = MCT->city one-way, back = city->MCT one-way */
const cache = new Map();
async function fetchLeg(kind, city) {
  const key = `${kind}|${city}|${CURRENCY}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < CACHE_TTL) return hit.v;
  const [origin, destination] = kind === 'back' ? [city, ORIGIN] : [ORIGIN, city];
  const rows = [];
  for (let page = 1; page <= 5; page++) {
    const url = new URL(API);
    const q = {
      origin, destination, one_way: kind === 'rt' ? 'false' : 'true',
      direct: 'false', unique: 'false', sorting: 'price', currency: CURRENCY, limit: '1000', page: String(page)
    };
    for (const [k, v] of Object.entries(q)) url.searchParams.set(k, v);
    const data = await limit(() => getJson(url));
    rows.push(...data);
    if (data.length < 1000) break;
  }
  cache.set(key, { t: Date.now(), v: rows });
  return rows;
}

const day = (s) => (s || '').slice(0, 10);
const link = (x) => (x && x.link ? 'https://www.aviasales.com' + x.link : null);

/* best fare per month for one city: a real round trip, or two one-way tickets if cheaper */
function bestByMonth(months, city, rt, out, back, minN, maxN) {
  const best = Object.fromEntries(months.map((m) => [m, null]));
  const take = (m, cand) => { if (m in best && (!best[m] || cand.price < best[m].price)) best[m] = cand; };
  for (const x of rt) {
    if (!x.return_at || typeof x.price !== 'number') continue;
    const n = nights(x.departure_at, x.return_at);
    if (n < minN || n > maxN) continue;
    take(x.departure_at.slice(0, 7), {
      kind: 'rt', price: x.price, depart: day(x.departure_at), ret: day(x.return_at), nights: n, city,
      airline: x.airline || '', transfers: x.transfers ?? null, returnTransfers: x.return_transfers ?? null, link: link(x), linkBack: null
    });
  }
  for (const o of out) {
    if (typeof o.price !== 'number') continue;
    const m = o.departure_at.slice(0, 7);
    if (!(m in best)) continue;
    for (const b of back) {
      if (typeof b.price !== 'number') continue;
      const n = nights(o.departure_at, b.departure_at);
      if (n < minN || n > maxN) continue;
      take(m, {
        kind: 'pair', price: o.price + b.price, depart: day(o.departure_at), ret: day(b.departure_at), nights: n, city,
        airline: [o.airline, b.airline].filter(Boolean).join(' + '), transfers: o.transfers ?? null, returnTransfers: b.transfers ?? null,
        link: link(o), linkBack: link(b)
      });
    }
  }
  return best;
}

async function searchCountry(country, minN, maxN) {
  const months = monthList();
  const result = months.map((month) => ({ month, best: null, error: null }));
  let failed = 0;
  await Promise.all(country.cities.map(async ([city]) => {
    try {
      const [rt, out, back] = await Promise.all(['rt', 'out', 'back'].map((k) => fetchLeg(k, city)));
      const b = bestByMonth(months, city, rt, out, back, minN, maxN);
      result.forEach((r) => { const c = b[r.month]; if (c && (!r.best || c.price < r.best.price)) r.best = c; });
    } catch (e) {
      failed++;
      result.forEach((r) => { r.error = r.error || `${city}: ${e.message}`; });
    }
  }));
  return { allFailed: failed === country.cities.length, months: result };
}

/* ---------- http ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/api/config') {
      return send(res, 200, { demo: PROVIDER === 'demo', provider: PROVIDER, fallback: !!TOKEN, origin: ORIGIN, currency: CURRENCY.toUpperCase(), months: monthList() });
    }
    if (u.pathname === '/api/all') {
      if (PROVIDER !== 'google') return send(res, 400, { error: 'SERPAPI_KEY is not set' });
      let minN = Math.max(1, Math.min(30, parseInt(u.searchParams.get('min'), 10) || 7));
      let maxN = Math.max(1, Math.min(30, parseInt(u.searchParams.get('max'), 10) || 14));
      if (minN > maxN) [minN, maxN] = [maxN, minN];
      const months = monthList();
      const g = await googleSearch({ key: SERPAPI_KEY, origin: ORIGIN, currency: CURRENCY, months, minN, maxN, ttl: GOOGLE_TTL });
      if (Object.keys(g.monthErrors).length === months.length) return send(res, 502, { error: Object.values(g.monthErrors)[0] });
      /* fill cells Google left empty with Aviasales cached prices, labelled as such */
      if (TOKEN) {
        await Promise.all(COUNTRIES.map(async (c) => {
          const cells = g.res[c.code].months;
          if (cells.every((m) => m.best)) return;
          const t = await searchCountry(c, minN, maxN);
          t.months.forEach((m, i) => { if (!cells[i].best && m.best) cells[i].best = { ...m.best, src: 'aviasales' }; });
        }));
      }
      return send(res, 200, { currency: CURRENCY.toUpperCase(), minN, maxN, months, res: g.res, monthErrors: g.monthErrors, unknown: g.unknown, searches: g.searches, fetchedAt: new Date().toISOString() });
    }
    if (u.pathname === '/api/country') {
      if (!TOKEN) return send(res, 503, { demo: true, error: 'TRAVELPAYOUTS_TOKEN is not set' });
      const country = COUNTRIES.find((c) => c.code === String(u.searchParams.get('code') || '').toUpperCase());
      if (!country) return send(res, 404, { error: 'unknown country' });
      let minN = Math.max(1, Math.min(30, parseInt(u.searchParams.get('min'), 10) || 7));
      let maxN = Math.max(1, Math.min(30, parseInt(u.searchParams.get('max'), 10) || 14));
      if (minN > maxN) [minN, maxN] = [maxN, minN];
      const r = await searchCountry(country, minN, maxN);
      if (r.allFailed) return send(res, 502, { error: r.months[0].error });
      return send(res, 200, { code: country.code, currency: CURRENCY.toUpperCase(), minN, maxN, months: r.months, fetchedAt: new Date().toISOString() });
    }
    /* static files */
    const rel = u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname).replace(/^\/+/, '');
    const file = path.normalize(path.join(PUBLIC, rel));
    if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, 'forbidden', 'text/plain');
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, 'not found', 'text/plain');
      send(res, 200, data, TYPES[path.extname(file)] || 'application/octet-stream');
    });
  } catch (e) {
    send(res, 500, { error: e.message });
  }
});

server.listen(PORT, () => {
  const mode = { google: 'live Google Flights prices' + (TOKEN ? ' + Aviasales fill-in' : ''), travelpayouts: 'Aviasales cached prices', demo: 'DEMO mode: set SERPAPI_KEY' }[PROVIDER];
  console.log(`Flight deals on http://localhost:${PORT}  (${mode})`);
});
