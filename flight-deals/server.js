'use strict';
/*
 * Muscat -> Europe round-trip fare finder.
 * Zero-dependency Node (>=18) server: serves ./public and proxies the
 * Travelpayouts (Aviasales) Data API so the API token never reaches the browser.
 *
 *   TRAVELPAYOUTS_TOKEN=xxxx node server.js
 *
 * Without a token the page runs in clearly-labelled demo mode.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const COUNTRIES = require('./public/countries.js');

const PORT = Number(process.env.PORT) || 3000;
const TOKEN = process.env.TRAVELPAYOUTS_TOKEN || '';
const ORIGIN = (process.env.ORIGIN || 'MCT').toUpperCase();
const CURRENCY = (process.env.CURRENCY || 'omr').toLowerCase();
const MONTHS = 7;
const CACHE_TTL = (Number(process.env.CACHE_HOURS) || 3) * 3600e3;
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

/* all cached round-trip fares from ORIGIN to dest departing in month */
const cache = new Map();
async function fetchMonth(dest, month) {
  const key = `${dest}|${month}|${CURRENCY}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < CACHE_TTL) return hit.v;
  const url = new URL(API);
  const q = {
    origin: ORIGIN, destination: dest, departure_at: month,
    one_way: 'false', direct: 'false', unique: 'false',
    sorting: 'price', currency: CURRENCY, limit: '1000', page: '1'
  };
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, v);
  const v = await limit(() => getJson(url));
  cache.set(key, { t: Date.now(), v });
  return v;
}

function pickBest(rows, minN, maxN, city) {
  let best = null;
  for (const x of rows) {
    if (!x.return_at || !x.departure_at || typeof x.price !== 'number') continue;
    const n = nights(x.departure_at, x.return_at);
    if (n < minN || n > maxN) continue;
    if (!best || x.price < best.price) {
      best = {
        price: x.price,
        depart: x.departure_at.slice(0, 10),
        ret: x.return_at.slice(0, 10),
        nights: n,
        airline: x.airline || '',
        transfers: x.transfers ?? null,
        returnTransfers: x.return_transfers ?? null,
        city,
        link: x.link ? 'https://www.aviasales.com' + x.link : null
      };
    }
  }
  return best;
}

async function searchCountry(country, minN, maxN) {
  const months = monthList();
  const result = months.map((month) => ({ month, best: null, errors: [] }));
  await Promise.all(country.cities.flatMap(([city]) =>
    months.map(async (month, i) => {
      try {
        const b = pickBest(await fetchMonth(city, month), minN, maxN, city);
        if (b && (!result[i].best || b.price < result[i].best.price)) result[i].best = b;
      } catch (e) {
        result[i].errors.push(`${city}: ${e.message}`);
      }
    })
  ));
  const allFailed = result.every((m) => m.errors.length === country.cities.length);
  return { allFailed, months: result.map(({ month, best, errors }) => ({ month, best, error: errors[0] || null })) };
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
      return send(res, 200, { demo: !TOKEN, origin: ORIGIN, currency: CURRENCY.toUpperCase(), months: monthList() });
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
  console.log(`Flight deals on http://localhost:${PORT}  (${TOKEN ? 'live data' : 'DEMO mode: set TRAVELPAYOUTS_TOKEN'})`);
});
