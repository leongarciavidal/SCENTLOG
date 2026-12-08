#!/usr/bin/env node
// Official sources ("Fuente") for every fragrance: research, verification and
// SQL generation. Resumable and idempotent: every result is stored in
// data/catalog/sources/state.json (one entry per fragrance slug) and only
// fragrances without a result (or with --refresh) are researched again.
//
//   NODE_USE_ENV_PROXY=1 node --env-file=.env.local scripts/catalog/sources.mjs probe
//   NODE_USE_ENV_PROXY=1 node --env-file=.env.local scripts/catalog/sources.mjs research [--brand slug] [--refresh]
//   node --env-file=.env.local scripts/catalog/sources.mjs migrate --out supabase/migrations/<ts>_fragrance_sources_<batch>.sql
//   node --env-file=.env.local scripts/catalog/sources.mjs report [--md CATALOG_SOURCES_PROGRESS.md]
//
// How a fragrance gets a source (only the brand's own sites, listed in
// data/catalog/sources/brand-sites.json):
//   1. Shopify stores: the store's public catalogue (/products.json, the data
//      the product pages are built from). Product URL = <site>/products/<handle>.
//   2. Other sites: product URLs from the sitemaps the site publishes for
//      crawlers (robots.txt "Sitemap:" lines).
//   3. The fragrance's current link, if it is on the brand's own site.
// A candidate is VERIFIED only when the product name read from the page (or the
// store's own product record) is this fragrance's name and the concentration
// does not contradict it, and the URL answers 200 on the brand's domain after
// redirects. Otherwise PENDING (with the reason) or NOT_FOUND.
//
// Politeness: robots.txt is honoured for every request, one request at a time
// per site with a pause between them, an honest User-Agent, no page content is
// stored (only the URL, status and a short note).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { createClient } from "@supabase/supabase-js";

const DIR = "data/catalog/sources";
const SITES_CONFIG = `${DIR}/brand-sites.json`;
const SITES_STATE = `${DIR}/sites.json`;
const STATE = `${DIR}/state.json`;
const UA = "ScentlogSourceCheck/1.0 (+https://www.scentlog.app; catalogue link verification)";
const DELAY_MS = 900;
const TODAY = new Date().toISOString().slice(0, 10);

const args = process.argv.slice(2);
const command = args[0];
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : (args[i + 1] ?? true);
};

const readJson = (path, fallback) =>
  existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback;
const writeJson = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 1)}\n`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --------------------------------------------------------------------------- DB
async function loadCatalogue() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / _PUBLISHABLE_KEY missing");
  const db = createClient(url, key, { auth: { persistSession: false } });
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("fragrances")
      .select(
        "slug, name, concentration, release_year, discontinued, source_url, source_status, source_kind, verified_on, brand:brands(slug, name)",
      )
      .order("slug")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

// ------------------------------------------------------------------ text tools
const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`´]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const tokens = (s) => norm(s).split(" ").filter(Boolean);

// Words that never distinguish one fragrance from another on a product page.
const GENERIC = new Set(
  "eau de du des la le the by spray vaporisateur vapo natural perfume perfumes fragrance fragrances ml oz fl official new".split(
    " ",
  ),
);
// Concentration phrases are compared separately (detectConc), never as name
// words. A lone "Cologne" stays a name word: "Aventus Cologne" is not "Aventus".
const CONC_PHRASES =
  /\b(eau de parfum|eau de toilette|eau de cologne|extrait de parfum|edp|edt|edc|extrait|parfum)\b/g;
// Words that change the fragrance when they appear (and are not in the name).
const NON_FRAGRANCE =
  /\b(sample|samples|discovery|coffret|gift|giftset|set|refill|recharge|travel|mini|miniature|decant|candle|bougie|body|lotion|cream|shower|gel|soap|deodorant|deo|hair|mist|balm|aftershave|after shave|oil|attar|bakhoor|bukhoor|diffuser|reed|incense|case|pouch|atomizer|atomiser|bundle|kit|duo|trio|box|wash|scrub|butter|lip|candles|card|engraving|tester)\b/;
const GENDER = new Set(
  "men man women woman him her homme femme unisex pour for male female".split(" "),
);

/** Name words without size and concentration phrases (falls back to all words). */
function core(name) {
  const clean = norm(String(name).replace(/\b\d+([.,]\d+)?\s?(ml|oz|fl\.? ?oz|g)\b/gi, " "));
  const words = clean.replace(CONC_PHRASES, " ").split(" ").filter(Boolean);
  return words.length ? words : clean.split(" ").filter(Boolean);
}
const sameCore = (a, b) => {
  const x = new Set(core(a));
  const y = new Set(core(b));
  return x.size === y.size && [...x].every((t) => y.has(t));
};

function detectConc(text) {
  const t = ` ${norm(text)} `;
  if (/ extrait /.test(t)) return "extrait";
  if (/ eau de parfum | edp /.test(t)) return "edp";
  if (/ eau de toilette | edt /.test(t)) return "edt";
  if (/ eau de cologne | edc /.test(t)) return "edc";
  if (/ parfum /.test(t) && !/ eau de parfum /.test(t)) return "parfum";
  return null;
}

const safeDecode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** Drop page "names" that only name the house or the site (JS-rendered shells keep the site title). */
function productNames(page, conf, f, site) {
  const house = new Set(tokens(houseWords(conf, f)));
  const siteTitle = norm(String(site?.title ?? "").split(/\s[|–—]\s|\s-\s/)[0]);
  const names = page.names.filter((n) => {
    const t = core(n).filter((w) => !GENERIC.has(w) && !house.has(w));
    return t.length > 0 && norm(n) !== siteTitle;
  });
  return { ...page, names };
}

/** House name plus store-specific words that never name a fragrance (brand-sites.json `ignore`). */
const houseWords = (conf, f) => [conf?.name ?? f.brand.name, ...(conf?.ignore ?? [])].join(" ");

/** Compare a fragrance name with a product name read from a page. */
function compareNames(fragrance, candidateName, brandName) {
  const nameSet = new Set(core(fragrance.name));
  const brandSet = new Set(tokens(brandName));
  // Decimal numbers that are not in the name are sizes ("3.4 oz"); every other
  // number counts ("1/.1" is not "1/.8"), except long product codes ("34768").
  const nameText = norm(fragrance.name);
  const candText = String(candidateName).replace(/\d+[.,]\d+/g, (m) =>
    nameText.includes(norm(m)) ? m : " ",
  );
  const candSet = new Set(core(candText));
  // Every word of the fragrance's name must be on the page…
  const missing = [...nameSet].filter((t) => !candSet.has(t));
  // …and the page may only add generic words, the house name or numbers.
  const extra = [...candSet].filter(
    (t) => !nameSet.has(t) && !GENERIC.has(t) && !brandSet.has(t) && !/^\d{4,}$/.test(t),
  );
  const genderOnly = extra.length > 0 && extra.every((t) => GENDER.has(t));
  return {
    exact: missing.length === 0 && extra.length === 0,
    genderOnly: missing.length === 0 && genderOnly,
    missing,
    extra,
  };
}

// ---------------------------------------------------------------------- robots
function parseRobots(text) {
  const groups = [];
  let current = null;
  const sitemaps = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const [, field, value] = m;
    const f = field.toLowerCase();
    if (f === "sitemap") sitemaps.push(value.trim());
    else if (f === "user-agent") {
      if (!current || current.rules.length) groups.push((current = { agents: [], rules: [] }));
      current.agents.push(value.trim().toLowerCase());
    } else if ((f === "disallow" || f === "allow") && current) {
      current.rules.push({ allow: f === "allow", path: value.trim() });
    }
  }
  const mine =
    groups.find((g) => g.agents.some((a) => a !== "*" && UA.toLowerCase().includes(a))) ??
    groups.find((g) => g.agents.includes("*"));
  return { rules: mine?.rules ?? [], sitemaps };
}

function allowedByRobots(robots, url) {
  if (!robots) return true;
  const u = new URL(url);
  const path = u.pathname + u.search;
  let best = null;
  for (const r of robots.rules) {
    if (!r.path) continue;
    const re = new RegExp(
      `^${r.path
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*")
        .replace(/\\\$$/, "$")}`,
    );
    if (re.test(path) && (!best || r.path.length > best.path.length)) best = r;
  }
  return !best || best.allow;
}

// ----------------------------------------------------------------------- HTTP
const lastHit = new Map();
async function politeFetch(url, { robots, accept = "text/html", method = "GET" } = {}) {
  if (robots && !allowedByRobots(robots, url)) return { blocked: "robots", status: 0, url };
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const res = await fetch(url, {
      method,
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": UA, accept, "accept-language": "en,es;q=0.8" },
    });
    const body = method === "HEAD" ? "" : await res.text();
    return {
      status: res.status,
      url: res.url || url,
      body,
      type: res.headers.get("content-type") ?? "",
    };
  } catch (error) {
    return { status: 0, url, error: String(error.cause?.code ?? error.message ?? error) };
  } finally {
    clearTimeout(timer);
  }
}

const sameSite = (a, b) => {
  const h = (u) => new URL(u).hostname.replace(/^www\./, "");
  const x = h(a);
  const y = h(b);
  return x === y || x.endsWith(`.${y}`) || y.endsWith(`.${x}`);
};

// --------------------------------------------------------------------- probing
async function probeSite(slug, conf) {
  const out = { slug, site: conf.site, checked: TODAY };
  const home = await politeFetch(conf.site);
  out.homeStatus = home.status;
  out.final = home.url;
  out.title = (home.body?.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "").trim().slice(0, 120);
  if (home.error) out.error = home.error;
  const base = new URL(home.url || conf.site).origin;
  out.origin = base;
  const robotsRes = await politeFetch(`${base}/robots.txt`, { accept: "text/plain" });
  const robots =
    robotsRes.status === 200 && !/<html/i.test(robotsRes.body) ? parseRobots(robotsRes.body) : null;
  out.robots = robots;
  // Shopify: public catalogue endpoint.
  const pj = await politeFetch(`${base}/products.json?limit=1`, {
    robots,
    accept: "application/json",
  });
  out.shopify = pj.status === 200 && /^\s*\{\s*"products"/.test(pj.body ?? "");
  if (pj.blocked) out.shopifyBlocked = true;
  return out;
}

// ------------------------------------------------------------------ discovery
async function shopifyProducts(site) {
  const products = [];
  for (let page = 1; page <= 40; page++) {
    const res = await politeFetch(`${site.origin}/products.json?limit=250&page=${page}`, {
      robots: site.robots,
      accept: "application/json",
    });
    if (res.status !== 200) {
      if (page === 1) throw new Error(`products.json ${res.status || res.error || res.blocked}`);
      break;
    }
    const list = JSON.parse(res.body).products ?? [];
    for (const p of list) {
      const text = [
        p.title,
        p.product_type,
        (p.tags ?? []).join(" "),
        (p.variants ?? []).map((v) => v.title).join(" "),
        (p.options ?? []).flatMap((o) => o.values ?? []).join(" "),
      ].join(" ");
      products.push({
        name: p.title,
        url: `${site.origin}/products/${p.handle}`,
        conc: detectConc(`${p.title} ${p.product_type}`) ?? detectConc(text),
        concAll: [
          ...new Set(
            text
              .match(
                /eau de parfum|eau de toilette|extrait|eau de cologne|\bparfum\b|\bedp\b|\bedt\b/gi,
              )
              ?.map((m) => detectConc(m)) ?? [],
          ),
        ],
        bodyConc: detectConc(
          String(p.body_html ?? "")
            .replace(/<[^>]+>/g, " ")
            .slice(0, 4000),
        ),
        nonFragrance: NON_FRAGRANCE.test(norm(`${p.title} ${p.product_type}`)),
      });
    }
    if (list.length < 250) break;
  }
  return products;
}

async function sitemapUrls(site, maxFiles = 60) {
  const abs = (u) => {
    try {
      return new URL(u, site.origin).href;
    } catch {
      return null;
    }
  };
  const queue = (site.robots?.sitemaps ?? []).map(abs).filter(Boolean);
  if (!queue.length) queue.push(`${site.origin}/sitemap.xml`);
  const seen = new Set();
  const urls = new Set();
  while (queue.length && seen.size < maxFiles) {
    const sm = queue.shift();
    if (seen.has(sm)) continue;
    seen.add(sm);
    const res = await politeFetch(sm, { robots: site.robots, accept: "application/xml,text/xml" });
    if (res.status !== 200 || !res.body) continue;
    const locs = [
      ...res.body.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([^<\]]+?)(?:\]\]>)?\s*<\/loc>/g),
    ].map((m) => m[1].replace(/&amp;/g, "&").trim());
    if (/<sitemapindex/i.test(res.body)) {
      // Prefer product sitemaps and the site's main language.
      locs.sort(
        (a, b) =>
          Number(/product|fragrance|parfum|perfume/i.test(b)) -
          Number(/product|fragrance|parfum|perfume/i.test(a)),
      );
      queue.push(...locs.map(abs).filter(Boolean));
    } else for (const l of locs) urls.add(l);
  }
  return [...urls];
}

/** Read the product name and concentration a page states about itself. */
function readPage(html) {
  const names = [];
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1].trim());
      const stack = [data];
      while (stack.length) {
        const node = stack.pop();
        if (!node || typeof node !== "object") continue;
        if (Array.isArray(node)) stack.push(...node);
        else {
          const type = [].concat(node["@type"] ?? []).join(" ");
          if (/Product/i.test(type) && typeof node.name === "string") names.push(node.name);
          if (node["@graph"]) stack.push(node["@graph"]);
        }
      }
    } catch {
      // ignore malformed JSON-LD
    }
  }
  const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1];
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, " ");
  // The document title lives in <head>; <title> elements inside SVG icons do not count.
  const head = html.split(/<\/head>/i)[0];
  const title = head.match(/<title(?:\s[^>]*)?>([^<]*)<\/title>/i)?.[1];
  const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)?.[1];
  const decode = (s) =>
    s
      ?.replace(/&amp;/g, "&")
      .replace(/&#39;|&apos;|&#x27;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, " ")
      .trim();
  const cut = (s) => s?.split(/\s[|–—]\s|\s-\s/)[0];
  return {
    names: [...names, og, h1, cut(og), cut(title)].map(decode).filter(Boolean),
    conc: detectConc([...names, og, h1, title].filter(Boolean).join(" ")),
    canonical: decode(canonical),
  };
}

// ------------------------------------------------------------------- matching
/** Travel sizes, minis and samples: the same fragrance, but a weaker page. */
const smallSize = (text) => {
  const m = String(text).match(/\b(\d+(?:[.,]\d+)?)\s?ml\b/i);
  return m ? Number(m[1].replace(",", ".")) < 30 : false;
};
/** Collection, category or range pages list several products. */
const CATALOG_PATH =
  /\/(c|collections?|category|categories|range|ranges|family|families|line|lines|univers|universe)\//i;

function pickCandidates(fragrance, brandName, products) {
  const matches = [];
  for (const p of products) {
    const cmp = compareNames(fragrance, p.name, brandName);
    if (!cmp.exact && !cmp.genderOnly) continue;
    // A product that is not a fragrance (sample, set, body lotion…) only counts
    // when those words are part of the fragrance's own name.
    if (p.nonFragrance && !NON_FRAGRANCE.test(norm(fragrance.name))) continue;
    matches.push({ ...p, cmp });
  }
  return matches;
}

function concVerdict(fragrance, cand, siblings) {
  const want = fragrance.concentration;
  const got =
    cand.conc ?? (cand.concAll?.length === 1 ? cand.concAll[0] : null) ?? cand.bodyConc ?? null;
  if (want === "other") return got ? { ok: true } : { ok: true };
  if (got && got !== want) {
    // "Parfum" in a store's product type often just means "perfume".
    if (got === "parfum" && cand.conc === null) return { ok: !siblings, unsure: true };
    return { ok: false };
  }
  if (!got) return { ok: true, unsure: siblings > 0 };
  return { ok: true };
}

// ---------------------------------------------------------------- research run
async function research() {
  const sitesConf = readJson(SITES_CONFIG, {});
  const sites = readJson(SITES_STATE, {});
  const state = readJson(STATE, {});
  const catalogue = await loadCatalogue();
  const onlyBrand = opt("brand") ? String(opt("brand")).split(",") : null;
  const refresh = Boolean(opt("refresh"));
  const byBrand = new Map();
  for (const f of catalogue) {
    if (onlyBrand && !onlyBrand.includes(f.brand.slug)) continue;
    if (!byBrand.has(f.brand.slug)) byBrand.set(f.brand.slug, []);
    byBrand.get(f.brand.slug).push(f);
  }

  const save = () => writeJson(STATE, Object.fromEntries(Object.entries(state).sort()));
  const brands = [...byBrand.keys()];
  const workers = Number(opt("concurrency") ?? 6);
  let next = 0;

  async function runBrand(brandSlug) {
    const list = byBrand
      .get(brandSlug)
      .filter((f) => refresh || !state[f.slug] || state[f.slug].status === "error");
    if (!list.length) return;
    const conf = sitesConf[brandSlug];
    const site = sites[brandSlug];
    const record = (f, entry) => {
      // Brands whose own site is unreachable may use their official distributor.
      const kind = entry.kind === "official_product" && conf?.kind ? conf.kind : entry.kind;
      state[f.slug] = { brand: brandSlug, checked: TODAY, ...entry, ...(kind ? { kind } : {}) };
    };
    if (
      site?.homeStatus === 200 &&
      site.robots &&
      !allowedByRobots(site.robots, `${site.origin}/`) &&
      !allowedByRobots(site.robots, `${site.origin}/products/x`)
    ) {
      for (const f of list)
        record(f, keepOrNotFound(f, "official site disallows automated access (robots.txt)", conf));
      console.log(`${brandSlug}: ${list.length} skipped (robots.txt disallows)`);
      return;
    }
    if (!conf?.site || !site || site.homeStatus !== 200) {
      for (const f of list)
        record(
          f,
          keepOrNotFound(
            f,
            conf?.site
              ? `official site not reachable by automated check (${site?.homeStatus ?? "not probed"})`
              : "no official site identified",
            conf,
          ),
        );
      console.log(`${brandSlug}: ${list.length} without usable site`);
      return;
    }

    let products = [];
    let method = "";
    try {
      if (site.shopify) {
        products = await shopifyProducts(site);
        method = "shopify";
      } else if (!conf.noSitemap) {
        const urls = await sitemapUrls(site);
        products = urls.map((u) => ({
          url: u,
          name: safeDecode(new URL(u).pathname.split("/").filter(Boolean).pop() ?? "")
            .replace(/\.html?$/, "")
            .replace(/[-_]+/g, " "),
        }));
        method = "sitemap";
      }
    } catch (error) {
      for (const f of list)
        record(f, {
          status: "error",
          note: `discovery failed: ${String(error.message).slice(0, 120)}`,
        });
      console.log(`${brandSlug}: discovery error ${error.message}`);
      return;
    }

    const all = byBrand.get(brandSlug);
    let verified = 0;
    for (const f of list) {
      try {
        const siblings = all.filter((g) => g !== f && sameCore(g.name, f.name)).length;
        let entry = null;
        if (method === "shopify") entry = await viaShopify(f, conf, site, products, siblings);
        else if (method === "sitemap") entry = await viaSitemap(f, conf, site, products, siblings);
        if (!entry || entry.status !== "verified") {
          const current = await viaCurrentLink(f, conf, site, siblings);
          if (current && (current.status === "verified" || !entry)) entry = current;
        }
        if (!entry)
          entry = keepOrNotFound(
            f,
            `no product page for this fragrance on ${new URL(site.origin).hostname}`,
            conf,
          );
        if (entry.status === "verified") verified++;
        record(f, { method: entry.method ?? method, ...entry });
      } catch (error) {
        record(f, { status: "error", note: String(error.message).slice(0, 160) });
      }
    }
    save();
    console.log(`${brandSlug}: ${verified}/${list.length} verified (${method})`);
  }

  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (next < brands.length) await runBrand(brands[next++]);
    }),
  );
  save();
}

/** Without an official page: keep a current official catalogue link as pending. */
function keepOrNotFound(f, note, conf) {
  if (f.source_url) {
    const host = new URL(f.source_url).hostname.replace(/^www\./, "");
    const official = [conf?.site, ...(conf?.domains ?? []).map((d) => `https://${d}`)]
      .filter(Boolean)
      .some((site) => {
        const h = new URL(site).hostname.replace(/^www\./, "");
        return host === h || host.endsWith(`.${h}`) || h.endsWith(`.${host}`);
      });
    const listing = /\/collections?\/[^/]+\/?$|\/collections\/all/.test(
      new URL(f.source_url).pathname,
    );
    // A product link on the brand's own domain that cannot be re-checked now
    // (site blocks automated access): keep it as a candidate for review.
    if (official && !listing)
      return {
        status: "pending",
        kind: "official_product",
        url: null,
        candidate: f.source_url,
        note: `${note}; existing official product link not re-checked`,
      };
    return {
      status: "not_found",
      kind: official ? undefined : "third_party",
      url: null,
      note: `${note}; previous ${official ? "collection" : "non-official"} link kept, not shown`,
    };
  }
  return { status: "not_found", url: null, note };
}

async function confirmUrl(url, site) {
  const res = await politeFetch(url, { robots: site.robots });
  if (res.blocked) return { ok: false, http: 0, note: "page disallowed by robots.txt" };
  if (res.status !== 200)
    return { ok: false, http: res.status, note: `HTTP ${res.status || res.error}` };
  if (!sameSite(res.url, site.origin))
    return {
      ok: false,
      http: res.status,
      note: `redirects off-site to ${new URL(res.url).hostname}`,
    };
  return { ok: true, http: 200, final: res.url, page: readPage(res.body ?? "") };
}

async function viaShopify(f, conf, site, products, siblings) {
  const matches = pickCandidates(f, houseWords(conf, f), products)
    .map((c) => ({ ...c, verdict: concVerdict(f, c, siblings) }))
    .filter((c) => c.verdict.ok);
  if (!matches.length) return null;
  matches.sort(
    (a, b) =>
      Number(b.cmp.exact) - Number(a.cmp.exact) ||
      Number(!b.verdict.unsure) - Number(!a.verdict.unsure) ||
      Number(smallSize(`${a.name} ${a.url}`)) - Number(smallSize(`${b.name} ${b.url}`)) ||
      a.url.length - b.url.length,
  );
  const best = matches[0];
  const check = await confirmUrl(best.url, site);
  if (!check.ok)
    return {
      status: "pending",
      url: null,
      candidate: best.url,
      http: check.http,
      note: `store lists "${best.name}" but ${check.note}`,
    };
  // Removed products redirect to the home page or a collection.
  if (!/\/products\//.test(new URL(check.final).pathname))
    return {
      status: "not_found",
      url: null,
      http: 200,
      note: `"${best.name}" redirects away from a product page`,
    };
  const url = cleanUrl(
    check.page.canonical &&
      sameSite(check.page.canonical, site.origin) &&
      /\/products\//.test(check.page.canonical)
      ? check.page.canonical
      : check.final,
  );
  const sure = best.cmp.exact && !best.verdict.unsure;
  return {
    status: sure ? "verified" : "pending",
    kind: "official_product",
    url: sure ? url : null,
    candidate: sure ? undefined : url,
    http: 200,
    matched: best.name,
    note: sure
      ? undefined
      : best.cmp.genderOnly
        ? `name differs only by gender words (${best.cmp.extra.join(" ")})`
        : "concentration not stated on the product page and the house has more than one version",
  };
}

async function viaSitemap(f, conf, site, urls, siblings) {
  // Cheap pre-filter on the URL slug, then read the page itself.
  const nameTokens = core(f.name).filter((t) => !GENERIC.has(t));
  if (!nameTokens.length) return null;
  const cands = urls.filter((u) => {
    const slugTokens = new Set(tokens(u.name));
    return (
      nameTokens.every((t) => slugTokens.has(t)) &&
      !(NON_FRAGRANCE.test(norm(u.name)) && !NON_FRAGRANCE.test(norm(f.name)))
    );
  });
  if (!cands.length) return null;
  // Closest slugs first; at most 4 pages read per fragrance.
  cands.sort(
    (a, b) =>
      Number(CATALOG_PATH.test(new URL(a.url).pathname)) -
        Number(CATALOG_PATH.test(new URL(b.url).pathname)) ||
      Number(smallSize(a.url)) - Number(smallSize(b.url)) ||
      tokens(a.name).length - tokens(b.name).length,
  );
  let pending = null;
  for (const c of cands.slice(0, 4)) {
    const check = await confirmUrl(c.url, site);
    if (!check.ok) {
      pending ??= {
        status: "pending",
        url: null,
        candidate: c.url,
        http: check.http,
        note: check.note,
      };
      continue;
    }
    check.page = productNames(check.page, conf, f, site);
    const names = check.page.names;
    if (!names.length) {
      pending ??= {
        status: "pending",
        kind: "official_product",
        url: null,
        candidate: cleanUrl(check.final),
        http: 200,
        note: "page does not state a product name readable without a browser",
      };
      continue;
    }
    const exact = names.some((n) => compareNames(f, n, houseWords(conf, f)).exact);
    const gender = names.some((n) => compareNames(f, n, houseWords(conf, f)).genderOnly);
    if (!exact && !gender) continue;
    const verdict = concVerdict(f, { conc: check.page.conc }, siblings);
    if (!verdict.ok) continue;
    const url = cleanUrl(
      check.page.canonical && sameSite(check.page.canonical, site.origin)
        ? check.page.canonical
        : check.final,
    );
    const catalogPage = CATALOG_PATH.test(new URL(url).pathname);
    const sure = exact && !verdict.unsure && !catalogPage;
    if (sure)
      return { status: "verified", kind: "official_product", url, http: 200, matched: names[0] };
    if (catalogPage) {
      pending ??= {
        status: "pending",
        kind: "official_catalog",
        url: null,
        candidate: url,
        http: 200,
        matched: names[0],
        note: "only a collection/range page names this fragrance",
      };
      continue;
    }
    pending ??= {
      status: "pending",
      kind: "official_product",
      url: null,
      candidate: url,
      http: 200,
      matched: names[0],
      note: gender
        ? "name differs only by gender words"
        : "concentration not confirmed on the page",
    };
  }
  return pending;
}

/** The link the fragrance already has, if it is a product page on the brand's own site. */
async function viaCurrentLink(f, conf, site, siblings) {
  if (!f.source_url) return null;
  if (
    !sameSite(f.source_url, site.origin) &&
    !(conf.domains ?? []).some((d) => sameSite(f.source_url, `https://${d}`))
  ) {
    return {
      status: "not_found",
      kind: "third_party",
      url: null,
      method: "current",
      note: `current link is not the brand's site (${new URL(f.source_url).hostname}); kept, not shown`,
    };
  }
  if (/\/collections?\/[^/]+\/?$|\/collections\/all/.test(new URL(f.source_url).pathname))
    return null;
  const res = await politeFetch(f.source_url, { robots: site.robots });
  if (res.blocked)
    return {
      status: "pending",
      kind: "official_product",
      url: null,
      candidate: f.source_url,
      method: "current",
      note: "page disallowed by robots.txt",
    };
  if (res.status !== 200)
    return {
      status: res.status === 404 || res.status === 410 ? "not_found" : "pending",
      url: null,
      candidate: res.status === 404 || res.status === 410 ? undefined : f.source_url,
      method: "current",
      http: res.status,
      note: `current link answers HTTP ${res.status || res.error}`,
    };
  if (!sameSite(res.url, f.source_url))
    return {
      status: "not_found",
      url: null,
      method: "current",
      http: 200,
      note: `current link redirects to ${new URL(res.url).hostname}`,
    };
  const page = productNames(readPage(res.body ?? ""), conf, f, site);
  const exact = page.names.some((n) => compareNames(f, n, houseWords(conf, f)).exact);
  const gender = page.names.some((n) => compareNames(f, n, houseWords(conf, f)).genderOnly);
  const verdict = concVerdict(f, { conc: page.conc }, siblings);
  const url = cleanUrl(
    page.canonical && sameSite(page.canonical, f.source_url) ? page.canonical : res.url,
  );
  if (CATALOG_PATH.test(new URL(url).pathname))
    return {
      status: "pending",
      kind: "official_catalog",
      url: null,
      candidate: url,
      method: "current",
      http: 200,
      note: "current link is a collection/range page",
    };
  if (exact && verdict.ok && !verdict.unsure)
    return {
      status: "verified",
      kind: "official_product",
      url,
      method: "current",
      http: 200,
      matched: page.names[0],
    };
  if (!page.names.length)
    return {
      status: "pending",
      kind: "official_product",
      url: null,
      candidate: url,
      method: "current",
      http: 200,
      note: "page does not state a product name readable without a browser",
    };
  return {
    status: (exact || gender) && verdict.ok ? "pending" : "not_found",
    kind: "official_product",
    url: null,
    candidate: (exact || gender) && verdict.ok ? url : undefined,
    method: "current",
    http: 200,
    matched: page.names[0],
    note:
      (exact || gender) && verdict.ok
        ? "name or concentration not fully confirmed"
        : `page is about "${page.names[0]?.slice(0, 60)}"`,
  };
}

function cleanUrl(u) {
  const url = new URL(u);
  for (const k of [...url.searchParams.keys()])
    if (/^(utm_|variant$|_pos|_sid|_ss|ref$|srsltid)/.test(k)) url.searchParams.delete(k);
  url.hash = "";
  return url.toString();
}

// ------------------------------------------------------------------- commands
async function probe() {
  const conf = readJson(SITES_CONFIG, {});
  const sites = readJson(SITES_STATE, {});
  const only = opt("brand") ? String(opt("brand")).split(",") : null;
  const slugs = Object.keys(conf).filter(
    (s) => conf[s].site && (!only || only.includes(s)) && (opt("refresh") || !sites[s]),
  );
  let i = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (i < slugs.length) {
        const slug = slugs[i++];
        try {
          sites[slug] = await probeSite(slug, conf[slug]);
        } catch (error) {
          sites[slug] = { slug, site: conf[slug].site, error: String(error.message) };
        }
        const s = sites[slug];
        console.log(
          `${slug}: ${s.homeStatus} ${s.shopify ? "shopify" : ""} ${s.final ?? ""} «${s.title ?? s.error ?? ""}»`,
        );
      }
    }),
  );
  writeJson(SITES_STATE, Object.fromEntries(Object.entries(sites).sort()));
}

const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);

async function migrate() {
  const out = opt("out");
  if (!out || out === true) throw new Error("--out <file.sql> required");
  const state = readJson(STATE, {});
  const rows = Object.entries(state).filter(([, e]) => e.status !== "error");
  const values = rows.map(([slug, e]) => {
    const status = e.status;
    const kind = e.url
      ? (e.kind ?? "official_product")
      : e.kind === "third_party"
        ? "third_party"
        : null;
    return `(${q(slug)}, ${q(e.url ?? null)}, ${q(status)}, ${q(kind)}, ${q(e.candidate ?? null)}, ${q(e.note ? e.note.slice(0, 300) : null)}, ${e.http ?? "null"}, ${q(e.checked)})`;
  });
  const sql = `-- Official sources: research results (generated by scripts/catalog/sources.mjs migrate).
-- Idempotent: updates by slug, never deletes. A verified source is only replaced
-- by another verified official product page; anything else goes to
-- source_candidate_url for review. Links that are not official are kept in
-- source_url (history) but are never shown.

with r(slug, url, status, kind, candidate, note, http, checked) as (values
${values.join(",\n")}
)
update public.fragrances f set
  source_url = case
    when r.url is not null and (f.source_status is distinct from 'verified' or r.status = 'verified') then r.url
    else f.source_url end,
  source_status = case
    when f.source_status = 'verified' and r.status <> 'verified' and f.source_url is not null then 'verified'
    else r.status end,
  source_kind = case
    when r.url is not null then r.kind
    when f.source_status = 'verified' and f.source_url is not null then f.source_kind
    when r.kind = 'third_party' then 'third_party'
    when f.source_url ~ '/collections?/' then 'official_catalog'
    else null end,
  source_candidate_url = case
    when f.source_status = 'verified' and r.status <> 'verified' then coalesce(r.candidate, r.url, f.source_candidate_url)
    else r.candidate end,
  verified_on = case when r.status = 'verified' and r.url is not null then r.checked::date else f.verified_on end,
  data_source = case when r.status = 'verified' and r.url is not null then 'verified' else f.data_source end,
  source_note = r.note,
  source_http_status = r.http,
  source_checked_at = clock_timestamp()
from r
where f.slug = r.slug;
`;
  writeFileSync(out, sql);
  console.log(`${out}: ${rows.length} fragrances`);
}

async function report() {
  const state = readJson(STATE, {});
  const catalogue = await loadCatalogue();
  const sites = readJson(SITES_STATE, {});
  // source_url of every fragrance before this research started (rebuilt from the
  // catalogue migrations); falls back to the current value when missing.
  const baseline = readJson(
    new URL("../../data/catalog/sources/baseline.json", import.meta.url),
    {},
  );
  const beforeUrl = (f) => (f.slug in baseline ? baseline[f.slug] : f.source_url);
  // A link shared by several fragrances is a brand or collection page, not this fragrance's page.
  const shared = new Map();
  for (const f of catalogue) {
    const u = beforeUrl(f);
    if (u) shared.set(u, (shared.get(u) ?? 0) + 1);
  }
  const conf = readJson(SITES_CONFIG, {});
  const byBrand = new Map();
  const totals = {
    all: 0,
    before: 0,
    beforeProduct: 0,
    verified: 0,
    pending: 0,
    not_found: 0,
    error: 0,
    unresearched: 0,
    newSources: 0,
  };
  const collectionLike = (u) => /\/collections?\/[^/]+\/?$|\/collections\/all/.test(u ?? "");
  const officialBefore = (f) =>
    f.source_url &&
    !/wikipedia|parfumo|fragrantica|notino|scento|fragrancenet|superdrug|fragplace|theperfumeshop|harrods|marie-claire|3djuegos|fashionbeans|fridaycharm|scentverdict/.test(
      f.source_url,
    );
  for (const f of catalogue) {
    const e = state[f.slug];
    totals.all++;
    const old = beforeUrl(f);
    if (old) totals.before++;
    if (officialBefore({ source_url: old }) && !collectionLike(old) && shared.get(old) === 1)
      totals.beforeProduct++;
    const status = e?.status ?? "unresearched";
    totals[status] = (totals[status] ?? 0) + 1;
    if (status === "verified" && (!old || old !== e.url)) totals.newSources++;
    const b = byBrand.get(f.brand.slug) ?? {
      name: f.brand.name,
      all: 0,
      verified: 0,
      pending: 0,
      not_found: 0,
      error: 0,
      unresearched: 0,
    };
    b.all++;
    b[status] = (b[status] ?? 0) + 1;
    byBrand.set(f.brand.slug, b);
  }
  const pct = (n, d = totals.all) => `${((100 * n) / d).toFixed(1)} %`;
  const rows = [...byBrand.entries()].sort((a, b) => b[1].all - a[1].all);
  const md = opt("md");
  const lines = [];
  lines.push(`| Métrica | Valor |`, `|---|---:|`);
  lines.push(`| Perfumes analizados | ${totals.all} |`);
  lines.push(`| Con algún enlace antes | ${totals.before} (${pct(totals.before)}) |`);
  lines.push(
    `| Con enlace oficial propio del perfume antes (sin verificar) | ${totals.beforeProduct} (${pct(totals.beforeProduct)}) |`,
  );
  lines.push(
    `| **Verificados ahora** (página oficial del perfume exacto) | **${totals.verified} (${pct(totals.verified)})** |`,
  );
  lines.push(`| Fuentes oficiales nuevas o mejoradas | ${totals.newSources} |`);
  lines.push(`| Pendientes de revisión | ${totals.pending} |`);
  lines.push(`| No encontrados | ${totals.not_found} |`);
  lines.push(`| Errores | ${totals.error} |`);
  lines.push(`| Sin investigar | ${totals.unresearched} |`);
  lines.push(
    "",
    "| Marca | Perfumes | Verificados | % | Pendientes | No encontrados | Errores | Web | Método |",
    "|---|---:|---:|---:|---:|---:|---:|---|---|",
  );
  for (const [slug, b] of rows) {
    const s = sites[slug];
    const method = !conf[slug]?.site
      ? "sin web oficial identificada"
      : !s
        ? "sin sondear"
        : s.homeStatus !== 200
          ? `web no accesible (${s.homeStatus || s.error || "?"})`
          : s.shopify
            ? "tienda Shopify"
            : "sitemap + página";
    lines.push(
      `| ${b.name} | ${b.all} | ${b.verified} | ${pct(b.verified, b.all)} | ${b.pending} | ${b.not_found} | ${b.error} | ${conf[slug]?.site ? new URL(conf[slug].site).hostname.replace(/^www\./, "") : "—"} | ${method} |`,
    );
  }
  const text = lines.join("\n");
  if (md && md !== true) {
    const file = readFileSync(md, "utf8");
    writeFileSync(
      md,
      file.replace(
        /<!-- report:start -->[\s\S]*<!-- report:end -->/,
        `<!-- report:start -->\n${text}\n<!-- report:end -->`,
      ),
    );
    console.log(`${md} updated`);
  } else console.log(text);
}

// -------------------------------------------------------------- discover run
// Lists the fragrances a brand's OFFICIAL catalogue (Shopify store or sitemap)
// offers that SCENTLOG does not have yet. Nothing is written to the catalogue:
// the output is a review sheet (data/catalog/expansion/discover-<brand>.tsv)
// that a person turns into catalogue lines.
//   discover --brand <slug> [--path <regex>]   (--path keeps sitemap URLs matching it)
async function discover() {
  const slug = opt("brand");
  if (!slug || slug === true) throw new Error("discover needs --brand <slug>");
  const conf = readJson(SITES_CONFIG, {})[slug];
  const site = readJson(SITES_STATE, {})[slug];
  if (!conf?.site || !site?.origin) throw new Error(`${slug}: run probe first (no usable site)`);
  const catalogue = (await loadCatalogue()).filter((f) => f.brand.slug === slug);
  const brandName = catalogue[0]?.brand.name ?? conf.name ?? slug;
  const house = houseWords(conf, { brand: { name: brandName } });
  let products;
  if (site.shopify) products = await shopifyProducts(site);
  else {
    const keep = opt("path") ? new RegExp(String(opt("path")), "i") : null;
    products = (await sitemapUrls(site, 120))
      .filter((u) => !keep || keep.test(u))
      .map((u) => {
        const name = safeDecode(new URL(u).pathname.split("/").filter(Boolean).pop() ?? "")
          .replace(/\.html?$/, "")
          .replace(/[-_]+/g, " ");
        return { url: u, name, conc: detectConc(name) };
      });
  }
  const rows = new Map();
  for (const p of products) {
    if (p.nonFragrance || NON_FRAGRANCE.test(norm(p.name))) continue;
    // Only perfumes: the concentration or a perfume word must be stated (no make-up, no skincare).
    if (
      !opt("all") &&
      !p.conc &&
      !/\b(eau|parfum|perfume|fragrance|cologne|extrait|elixir|intense)\b/i.test(p.name)
    )
      continue;
    const key = `${core(p.name)
      .filter((t) => !tokens(house).includes(t))
      .sort()
      .join(" ")}|${p.conc ?? ""}`;
    const prev = rows.get(key);
    // One row per name and concentration; prefer the full-size product page.
    if (prev && !smallSize(`${prev.name} ${prev.url}`)) continue;
    const exists = catalogue.find((f) => {
      const cmp = compareNames(f, p.name, house);
      if (!cmp.exact && !cmp.genderOnly) return false;
      return !p.conc || f.concentration === "other" || f.concentration === p.conc;
    });
    rows.set(key, {
      status: exists ? `exists:${exists.slug}` : "new",
      name: p.name,
      conc: p.conc ?? "",
      url: p.url,
    });
  }
  const list = [...rows.values()].sort(
    (a, b) => a.status.localeCompare(b.status) || a.name.localeCompare(b.name),
  );
  const out = `data/catalog/expansion/discover-${slug}.tsv`;
  writeFileSync(
    out,
    [
      "status\tname\tconc\turl",
      ...list.map((r) => [r.status, r.name, r.conc, r.url].join("\t")),
    ].join("\n") + "\n",
  );
  // Ready-to-review catalogue lines for the new ones (official page as source).
  const clean = (name) =>
    name
      .replace(/\b\d+([.,]\d+)?\s?(ml|oz|fl\.? ?oz)\b/gi, " ")
      .replace(
        /\b(eau de parfum|eau de toilette|eau de cologne|extrait de parfum|parfum|edp|edt|edc)\b/gi,
        " ",
      )
      .replace(new RegExp(`^\\s*${brandName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+`, "i"), "")
      .replace(/\s+/g, " ")
      .trim();
  const linesOut = list
    .filter((r) => r.status === "new")
    .map((r) =>
      [
        slug,
        clean(r.name) || r.name,
        r.conc || "other",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        `src=${r.url};verified=${TODAY};conf=high`,
      ].join("|"),
    );
  writeFileSync(`data/catalog/expansion/discover-${slug}.lines.txt`, linesOut.join("\n") + "\n");
  console.log(
    `${slug}: ${list.filter((r) => r.status === "new").length} new, ${list.length - list.filter((r) => r.status === "new").length} already in SCENTLOG → ${out}`,
  );
}

const commands = { probe, research, migrate, report, discover };
if (!commands[command]) {
  console.error("usage: sources.mjs probe|research|migrate|report [options]");
  process.exit(1);
}
await commands[command]();
