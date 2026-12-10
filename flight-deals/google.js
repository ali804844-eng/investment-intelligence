'use strict';
/*
 * Live Google Flights fares through SerpApi's Google Travel Explore engine.
 * One request returns the cheapest round trip to many destinations in a region
 * for one month and one trip length ("1 week" or "2 weeks"), so a full
 * 6-month search of Europe costs 12 requests.
 */
const COUNTRIES = require('./public/countries.js');

const SERP = 'https://serpapi.com/search.json';
const EUROPE = '/m/02j9z';
/* Countries Google may not count as Europe; searched on their own when set. */
const EXTRA_AREAS = (process.env.GOOGLE_EXTRA_AREAS || '').split(',').map((s) => s.trim()).filter(Boolean);
const DURATIONS = [2, 3]; // 2 = 1 week, 3 = 2 weeks
const BY_NAME = new Map(COUNTRIES.flatMap((c) => c.en.map((n) => [n.toLowerCase(), c.code])));

const cache = new Map();

function nights(a, b) {
  const t = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((t(b) - t(a)) / 864e5);
}

async function explore({ key, origin, currency, month, duration, area, ttl }) {
  const ck = `${origin}|${area}|${month}|${duration}|${currency}`;
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  const url = new URL(SERP);
  const q = {
    engine: 'google_travel_explore', departure_id: origin, arrival_area_id: area, type: '1',
    month: String(+month.slice(5, 7)), travel_duration: String(duration), currency: currency.toUpperCase(),
    hl: 'en', gl: 'om', api_key: key
  };
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, v);
  const r = await fetch(url);
  const j = await r.json().catch(() => ({}));
  if (j.error) {
    if (/hasn't returned any results|no results/i.test(j.error)) return [];
    throw new Error(j.error);
  }
  if (!r.ok) throw new Error(`SerpApi HTTP ${r.status}`);
  const v = Array.isArray(j.destinations) ? j.destinations : [];
  cache.set(ck, { t: Date.now(), v });
  return v;
}

/* Returns { res: {CODE: {months:[{month,best,error}]}}, monthErrors, unknown, searches } */
async function googleSearch({ key, origin, currency, months, minN, maxN, ttl }) {
  const res = Object.fromEntries(COUNTRIES.map((c) => [c.code, { months: months.map((month) => ({ month, best: null, error: null })) }]));
  const monthErrors = {};
  const unknown = new Set();
  const areas = [EUROPE, ...EXTRA_AREAS];
  const jobs = months.flatMap((month) => DURATIONS.flatMap((duration) => areas.map((area) => ({ month, duration, area }))));
  await Promise.all(jobs.map(async ({ month, duration, area }) => {
    let list;
    try { list = await explore({ key, origin, currency, month, duration, area, ttl }); }
    catch (e) { monthErrors[month] = monthErrors[month] || e.message; return; }
    for (const d of list) {
      if (typeof d.flight_price !== 'number' || !d.start_date || !d.end_date) continue;
      const code = BY_NAME.get(String(d.country || '').toLowerCase());
      if (!code) { if (d.country) unknown.add(d.country); continue; }
      const n = nights(d.start_date, d.end_date);
      if (n < minN || n > maxN) continue;
      const cell = res[code].months.find((m) => m.month === d.start_date.slice(0, 7));
      if (!cell || (cell.best && cell.best.price <= d.flight_price)) continue;
      cell.best = {
        src: 'google', kind: 'rt', price: d.flight_price, depart: d.start_date, ret: d.end_date, nights: n,
        city: d.destination_airport?.code || '', cityName: d.name || '', airline: d.airline || '',
        transfers: d.number_of_stops ?? null, returnTransfers: null, link: null, linkBack: null
      };
    }
  }));
  return { res, monthErrors, unknown: [...unknown], searches: jobs.length };
}

module.exports = { googleSearch };
