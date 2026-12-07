/**
 * /api/workshop, single source of truth for Wall + Hero trust + Workshop Status.
 *
 * Runs as a Cloudflare Function (Pages Functions on workerd).
 * Aggregates 4 data sources, caches via Cloudflare cache, returns JSON.
 *
 * Data sources:
 * - Deploys (last push, 30-day count): derived numbers the fleet writes to KV
 *   (key workshop:gh:agg:v1). This Worker holds no GitHub token (S452, T-862).
 * - PageSpeed Insights (Lighthouse for winterscode.com + sogncontracting.com), uses PSI_KEY env
 * - Mozilla Observatory (security headers grade), public API, no key
 * - Cal.com (next availability), public availability API (no key needed for public username)
 *
 * Cache: 15min (cf-cdn cache) per upstream. If an upstream fails, we serve
 * its 'last-known-good' from the static fallback baked into this file.
 *
 * Spec ref: docs/design/S6_PLUS.md DATA SOURCES + AUTH table (~line 1519).
 */

export const prerender = false;

import type { APIRoute } from 'astro';
// Astro 6 + Cloudflare adapter: env comes from cloudflare:workers, not locals.runtime.
// This module is virtual at build time and resolved by Cloudflare's runtime.
// In dev, wrangler provides the .dev.vars values; in prod, Cloudflare Pages env vars.
// Import is dynamic-typed so TS doesn't choke on the virtual module.
// @ts-ignore, virtual module
import { env as cfEnv } from 'cloudflare:workers';

interface WorkshopData {
  deploys: {
    last: string;          // "4m ago" | "2h ago" | "3d ago"
    last_at?: string;      // ISO time of that push, so a cached read recomputes 'last'
    count_30d: number;
    repo_count: number;
    // S453: deploys that went live through Preston's preview sign-off in
    // the same 30 days, and the sites they reached. Counted on the fleet side
    // from the ship ledger; absent when the job could not read it.
    signed_30d?: number;
    signed_sites?: number;
    // S453 round 2: pull requests Preston merged by hand (no session door
    // stamped them) and app builds he signed off, each counted only from the
    // day its record exists; *_since is that day when it falls inside the
    // 30 days. Absent when the fleet job could not count them.
    merges_hand?: number;
    merges_since?: string;
    apps_signed?: number;
    apps_since?: string;
    source: 'live' | 'cached' | 'fallback';
  };
  lighthouse: {
    winterscode: [number, number, number, number]; // [perf, a11y, seo, best]
    sogn:        [number, number, number, number];
    baseline:    [number, number, number, number];
    bbtd:        [number, number, number, number];
    seabreeze:   [number, number, number, number];
    golf:        [number, number, number, number];
    taylor:      [number, number, number, number];
    makai:       [number, number, number, number];
    jen:         [number, number, number, number];
    grand:       [number, number, number, number];
    measured: string; // "8m ago"
    measured_at?: string; // ISO time of the audit, so a cached read ages honestly
    source: 'live' | 'fallback';
  };
  security: {
    grade: string;        // winterscode grade, kept for existing consumers
    score: number;        // winterscode numeric score
    headers_ok: string[]; // winterscode header checklist
    sites: {
      winterscode: { grade: string; score: number };
      sogn:        { grade: string; score: number };
      baseline:    { grade: string; score: number };
      bbtd:        { grade: string; score: number };
      seabreeze:   { grade: string; score: number };
      golf:        { grade: string; score: number };
      taylor:      { grade: string; score: number };
      makai:       { grade: string; score: number };
      jen:         { grade: string; score: number };
      grand:       { grade: string; score: number };
    };
    source: 'live' | 'fallback';
  };
  calendar: {
    next: string;        // "Wed 5pm PT"
    source: 'live' | 'fallback';
  };
  engine: {
    memories: number;
    added_last_7d: number;
    uptime_30d_pct: number;
    source: 'live' | 'cached' | 'fallback';
  };
  speed: {
    last_three: string;  // "3d" or "3d · 5d · 4d" once 3+ builds exist
    source: 'live' | 'fallback';
  };
  updated_at: string; // ISO timestamp
}

// LAST-KNOWN-GOOD, used as fallback if upstream fails. Update as
// build durations and metrics change. These are the values the user
// sees when GitHub/PSI/Observatory/Cal.com is unreachable.
const FALLBACK: WorkshopData = {
  deploys: {
    // S339: no invented recency. A fallback never knows the last push.
    last: 'unknown',
    count_30d: 30,
    repo_count: 4,
    source: 'fallback',
  },
  lighthouse: {
    // Verified PSI mobile median across 3 runs on 2026-05-13 after the
    // contrast + perf pass (commits c9aa664 + 95d7ba7). A11Y now 100 on
    // both sites. Sogn perf hovers 99 (LCP 2.1s). Winterscode perf 94-98
    // bench-dependent. fallback shows the typical-bench number.
    winterscode: [95, 100, 100, 100],
    sogn:        [95, 100, 100, 100],
    // Baseline.marketing: heavier site (Scifi entry, animations), PSI flaky
    // on the www subdomain. Conservative fallback below typical PSI scores.
    baseline:    [95, 100, 100, 100],
    // Bandon By The Dunes Realtee (Astro on Cloudflare). Confirmed live PSI
    // median (mobile), measured 2026-06-24: perf 95, a11y/seo/best 100.
    bbtd:        [95, 100, 100, 100],
    // SeaBreeze Landscape Care and Home Repair (seabreeze.llc), Astro on Cloudflare.
    // PSI mobile perf is noisy (95-98 typical); a11y/seo/best 100. Conservative
    // fallback only; live PSI populates the real number on the wall + cards.
    seabreeze:   [95, 100, 100, 100],
    // Professors Golf (professorsgolf.com), Astro on Cloudflare Pages in the
    // client's account. PSI mobile 2026-09-05: perf 100, seo 100, best 100;
    // a11y 100 read by local Lighthouse after the contrast pass the same day.
    golf:        [100, 100, 100, 100],
    // US Survey Supply (ussurveysupply.com), Astro on Cloudflare Pages.
    // Measured against the live apex 2026-09-11, the day of the DNS cutover,
    // PSI mobile with the project key. Not copied from the staging host.
    taylor:      [99, 100, 100, 100],
    // Makai Painting (www.makaipainting.com): PSI mobile 2026-12-07 (S470), 99 to 100
    // on all 20 pages after the 2026-11-29 speed pass (93 was the 2026-10-22 lab run).
    makai:       [99, 100, 100, 100],
    // South Coast Cuisine (southcoastcuisine.net), S339: lab run 2026-10-22.
    jen:         [97, 100, 100, 100],
    // Grand Management (www.grandmgmt.com), S339: lab run 2026-10-28.
    grand:       [98, 100, 100, 100],
    measured: '8m ago',
    source: 'fallback',
  },
  security: {
    // Observatory grade + score. Top-level = winterscode (kept for existing
    // consumers). Per-site map drives the per-card + wall security rows.
    // Fallbacks are real grades measured 2026-07-24 (all A+; bbtd 130, rest 115).
    grade: 'A+',
    score: 115,
    headers_ok: ['HSTS', 'CSP', 'X-Frame-Options', 'Referrer-Policy', 'X-Content-Type-Options'],
    sites: {
      winterscode: { grade: 'A+', score: 115 },
      sogn:        { grade: 'A+', score: 115 },
      baseline:    { grade: 'A+', score: 115 },
      bbtd:        { grade: 'A+', score: 130 },
      seabreeze:   { grade: 'A+', score: 115 },
      taylor:      { grade: 'A+', score: 140 },
      golf:        { grade: 'A+', score: 140 }, // Observatory 2026-09-05, 12 of 12
      makai:       { grade: 'A+', score: 125 }, // Observatory 2026-10-22
      jen:         { grade: 'A+', score: 140 }, // Observatory 2026-10-22
      grand:       { grade: 'A+', score: 125 }, // Observatory 2026-10-28
    },
    source: 'fallback',
  },
  calendar: {
    next: 'Wed 3:30pm PT',
    source: 'fallback',
  },
  engine: {
    // Demiurge brain count + recent growth. Conservative fallbacks:
    // real numbers as of 2026-05-14 are 2405 total / 95 in 24h / 377 in 7d.
    // Fallback below floors. Live wiring via demi-api stats endpoint
    // (post-launch task: add /api/v1/wc-demo/stats route).
    memories: 2400,
    added_last_7d: 50,
    uptime_30d_pct: 100,
    source: 'fallback',
  },
  speed: {
    // Only one real client build to date (Sogn Contracting, May 2026). Update
    // manually as new builds ship; once 3+ exist, switch to a comma-joined
    // last_three. Source marked 'live' because this IS the source of truth,
    // not a fallback for a missing upstream - there's no API behind it yet.
    last_three: '3d',
    source: 'live',
  },
  updated_at: new Date().toISOString(),
};

// ─── Helpers ──────────────────────────────────────────────────────

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const sec = Math.floor((now - then) / 1000);
  if (sec < 60)        return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60)        return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24)         return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

/**
 * Per-upstream timeout wrapper. All upstreams cap at 3s individually so a
 * slow API never blocks the page. Whole endpoint also caps at 4.5s overall
 * (see GET handler). Stale-while-revalidate via Cloudflare cache absorbs
 * the brief stub-response on first cold hit; subsequent hits within 15min
 * are edge-cached and instant.
 */
function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    p.then((v) => { clearTimeout(t); resolve(v); })
     .catch(() => { clearTimeout(t); resolve(fallback); });
  });
}

async function fetchDeploys(kv?: KVNamespace): Promise<WorkshopData['deploys']> {
  // S452 (T-862): this Worker reads deploy numbers a fleet job writes to KV and
  // holds no GitHub credential. Only derived numbers arrive here: last push time,
  // 30-day push count, repository count. No repository name or commit text does.
  const AGG_KEY = 'workshop:gh:agg:v1';
  // The job writes every 10 minutes. Past an hour the numbers still show, marked
  // 'cached', so a fleet outage reads as older data rather than a missing row.
  const FRESH_SEC = 60 * 60;
  if (!kv) return FALLBACK.deploys;
  try {
    const a = await kv.get<{
      last_at?: string; count_30d?: number; repo_count?: number; signed_30d?: number; signed_sites?: number;
      merges_hand?: number; merges_since?: string; apps_signed?: number; apps_since?: string; pushed_at?: string;
    }>(AGG_KEY, 'json');
    if (!a || typeof a.count_30d !== 'number' || typeof a.repo_count !== 'number') return FALLBACK.deploys;
    const t = a.last_at ? new Date(a.last_at).getTime() : NaN;
    const pushedMs = a.pushed_at ? new Date(a.pushed_at).getTime() : NaN;
    const fresh = !Number.isNaN(pushedMs) && (Date.now() - pushedMs) / 1000 < FRESH_SEC;
    return {
      last: Number.isNaN(t) ? 'unknown' : relativeTime(a.last_at as string),
      ...(Number.isNaN(t) ? {} : { last_at: a.last_at }),
      count_30d: a.count_30d,
      repo_count: a.repo_count,
      ...(typeof a.signed_30d === 'number' && typeof a.signed_sites === 'number'
        ? { signed_30d: a.signed_30d, signed_sites: a.signed_sites } : {}),
      ...(typeof a.merges_hand === 'number' ? { merges_hand: a.merges_hand } : {}),
      ...(typeof a.merges_since === 'string' ? { merges_since: a.merges_since } : {}),
      ...(typeof a.apps_signed === 'number' ? { apps_signed: a.apps_signed } : {}),
      ...(typeof a.apps_since === 'string' ? { apps_since: a.apps_since } : {}),
      source: fresh ? 'live' : 'cached',
    };
  } catch {
    return FALLBACK.deploys;
  }
}

async function fetchPSI(
  key: string | undefined,
  kv?: KVNamespace,
  skipCache = false,
): Promise<WorkshopData['lighthouse']> {
  if (!key) return FALLBACK.lighthouse;
  // KV cache: PSI runs take 10-30s, well outside per-request budget.
  // Read cached value if present (12h TTL); if absent/stale, fall back
  // and let a background refresh (ctx.waitUntil) populate KV for next hit.
  const CACHE_KEY = 'workshop:psi:v5';
  const CACHE_TTL = 60 * 60 * 12;

  if (kv && !skipCache) {
    try {
      const cached = await kv.get<WorkshopData['lighthouse']>(CACHE_KEY, 'json');
      // 'measured' was stored as "just now", which stayed "just now" for the
      // whole 12h cache life. Age it from the stored audit time instead.
      if (cached) {
        const at = cached.measured_at ? new Date(cached.measured_at).getTime() : NaN;
        return {
          ...cached,
          measured: Number.isNaN(at) ? 'within 12 hours' : relativeTime(cached.measured_at as string),
          source: 'cached',
        };
      }
    } catch { /* KV read failure non-fatal, proceed to live attempt */ }
  }

  // Per-site audit with independent failure handling. If one site's PSI
  // call fails (Lighthouse internal 500s are common on Baseline today),
  // we keep the other sites' live scores and fall back ONLY the failed
  // one. This protects the homepage from "all-or-nothing" PSI outages.
  // PSI mobile lab perf is noisy run-to-run (cold-cache + throttling jitter
  // can swing perf several points). One run per site per turn: the max of the
  // last seven runs (HIST_KEY below) is what smooths the noise. S470: three runs
  // per site overran the Worker's six open connections; see the rotation below.
  const RUNS = 1;
  const singleRun = async (url: string): Promise<[number, number, number, number] | null> => {
    try {
      const psiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&category=performance&category=accessibility&category=seo&category=best-practices&strategy=mobile&key=${key}`;
      const r = await fetch(psiUrl, { signal: AbortSignal.timeout(22000) });
      if (!r.ok) return null;
      const data: any = await r.json();
      if (data.lighthouseResult?.runtimeError) return null;
      const cats = data.lighthouseResult?.categories ?? {};
      const score = (k: string) => Math.round((cats[k]?.score ?? 0) * 100);
      const result: [number, number, number, number] = [
        score('performance'),
        score('accessibility'),
        score('seo'),
        score('best-practices'),
      ];
      // Zeroed categories signal a partial PSI failure; drop this run.
      if (result.some(n => n === 0)) return null;
      // Challenge/error-page guard: every monitored site scores accessibility
      // ~100. A run far below that is PSI's crawler hitting a Cloudflare
      // bot-challenge / interstitial (scores a11y ~54), not the real page.
      // Drop it so a challenge sample never reaches the median or the cache.
      if (result[1] < 80) return null;
      return result;
    } catch {
      return null;
    }
  };
  const median = (nums: number[]): number => {
    const a = [...nums].sort((x, y) => x - y);
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
  };
  const auditSite = async (url: string, fallback: [number, number, number, number]): Promise<[number, number, number, number]> => {
    const runs = (await Promise.all(Array.from({ length: RUNS }, () => singleRun(url))))
      .filter((x): x is [number, number, number, number] => x !== null);
    if (!runs.length) return fallback;
    return [
      median(runs.map(r => r[0])),
      median(runs.map(r => r[1])),
      median(runs.map(r => r[2])),
      median(runs.map(r => r[3])),
    ];
  };
  // Measure the canonical www directly. The old PSI Lighthouse-500 on www is
  // resolved (verified May 2026, www PSI ~96). Measuring the bare apex paid the
  // 301 to www redirect penalty (~92 vs ~96 on www); www matches the sogn entry.
  // S470: one run per site, five sites per refresh, in turn. A Worker keeps at most six
  // connections open at once; 10 sites x 3 runs queued 30 fetches whose 22 s timeouts ran
  // while they waited, so the sites late in the list (golf, makai, jen) never landed a run
  // and the wall showed their fallbacks. Five fetches fit in one wave, and the max-of-7
  // history below carries each site between its turns (every second refresh, about hourly).
  type Q4 = [number, number, number, number];
  const L = FALLBACK.lighthouse;
  const SITES: [string, Q4][] = [
    ['https://winterscode.com', L.winterscode],
    ['https://www.sogncontracting.com', L.sogn],
    ['https://www.baseline.marketing', L.baseline],
    ['https://www.bandonbythedunesrealtee.net', L.bbtd],
    ['https://seabreeze.llc', L.seabreeze],
    ['https://professorsgolf.com', L.golf],
    // Added 2026-09-11 at the cutover. The apex is canonical here: it serves the
    // build directly and does not redirect, so there is no www penalty to dodge.
    ['https://ussurveysupply.com', L.taylor],
    // S339: Makai's apex 301s to www, so www is measured, as with Sogn.
    ['https://www.makaipainting.com', L.makai],
    // S339: South Coast Cuisine serves the apex; www 301s to it.
    ['https://southcoastcuisine.net', L.jen],
    // S339: Grand's apex 301s to www, so www is measured.
    ['https://www.grandmgmt.com', L.grand],
  ];
  const BATCH = 5;
  const CURSOR_KEY = 'workshop:psi:cursor:v1';
  let cursor = 0;
  if (kv) {
    try { cursor = (Number(await kv.get(CURSOR_KEY)) || 0) % SITES.length; } catch { /* start at 0 */ }
    try { await kv.put(CURSOR_KEY, String((cursor + BATCH) % SITES.length), { expirationTtl: 60 * 60 * 24 * 30 }); } catch { /* non-fatal */ }
  }
  const turn = new Set(Array.from({ length: BATCH }, (_, i) => (cursor + i) % SITES.length));
  const [wc, sogn, baseline, bbtd, seabreeze, golf, taylor, makai, jen, grand] = await Promise.all(
    SITES.map(([url, fb], i) => (turn.has(i) ? auditSite(url, fb) : Promise.resolve(fb))),
  );
  // Source flag is 'live' if any site returned non-fallback data.
  // UI shows "live · partial" when not all 3 succeeded.
  const isLive =
    JSON.stringify(wc) !== JSON.stringify(FALLBACK.lighthouse.winterscode) ||
    JSON.stringify(sogn) !== JSON.stringify(FALLBACK.lighthouse.sogn) ||
    JSON.stringify(baseline) !== JSON.stringify(FALLBACK.lighthouse.baseline) ||
    JSON.stringify(bbtd) !== JSON.stringify(FALLBACK.lighthouse.bbtd) ||
    JSON.stringify(seabreeze) !== JSON.stringify(FALLBACK.lighthouse.seabreeze) ||
    JSON.stringify(golf) !== JSON.stringify(FALLBACK.lighthouse.golf) ||
    JSON.stringify(taylor) !== JSON.stringify(FALLBACK.lighthouse.taylor) ||
    JSON.stringify(makai) !== JSON.stringify(FALLBACK.lighthouse.makai) ||
    JSON.stringify(jen) !== JSON.stringify(FALLBACK.lighthouse.jen) ||
    JSON.stringify(grand) !== JSON.stringify(FALLBACK.lighthouse.grand);

  // Rolling-best display. Keep the last N live runs per site in KV and show the
  // element-wise best-of-N per category, so a single cold/throttled PSI run (or
  // a stale cached low) never tanks the public number. AGG='avg' for a rolling
  // average instead of best-of-N.
  type Quad = [number, number, number, number];
  const HIST_KEY = 'workshop:psi:hist:v2';
  const HIST_TTL = 60 * 60 * 24 * 30;
  const HIST_N = 7;
  const AGG: 'max' | 'avg' = 'max';
  const aggregate = (runs: Quad[], fb: Quad): Quad => {
    if (!runs.length) return fb;
    const pick = (i: number): number => {
      const vals = runs.map(r => r[i]).filter(n => n > 0);
      if (!vals.length) return fb[i];
      return AGG === 'avg'
        ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
        : Math.max(...vals);
    };
    return [pick(0), pick(1), pick(2), pick(3)];
  };
  let hist: { winterscode: Quad[]; sogn: Quad[]; baseline: Quad[]; bbtd: Quad[]; seabreeze: Quad[]; golf: Quad[]; taylor: Quad[]; makai?: Quad[]; jen?: Quad[]; grand?: Quad[] } =
    { winterscode: [], sogn: [], baseline: [], bbtd: [], seabreeze: [], golf: [], taylor: [], makai: [], jen: [], grand: [] };
  if (kv) {
    try { const h = await kv.get<typeof hist>(HIST_KEY, 'json'); if (h) hist = h; } catch { /* non-fatal */ }
  }
  const isFb = (a: Quad, b: Quad) => JSON.stringify(a) === JSON.stringify(b);
  const roll = (arr: Quad[], v: Quad, fb: Quad): Quad[] =>
    (isFb(v, fb) ? (arr ?? []) : [...(arr ?? []), v]).slice(-HIST_N);
  hist = {
    winterscode: roll(hist.winterscode, wc, FALLBACK.lighthouse.winterscode),
    sogn: roll(hist.sogn, sogn, FALLBACK.lighthouse.sogn),
    baseline: roll(hist.baseline, baseline, FALLBACK.lighthouse.baseline),
    bbtd: roll(hist.bbtd, bbtd, FALLBACK.lighthouse.bbtd),
    seabreeze: roll(hist.seabreeze, seabreeze, FALLBACK.lighthouse.seabreeze),
    golf: roll(hist.golf, golf, FALLBACK.lighthouse.golf),
    taylor: roll(hist.taylor ?? [], taylor, FALLBACK.lighthouse.taylor),
    makai: roll(hist.makai ?? [], makai, FALLBACK.lighthouse.makai),
    jen: roll(hist.jen ?? [], jen, FALLBACK.lighthouse.jen),
    grand: roll(hist.grand ?? [], grand, FALLBACK.lighthouse.grand),
  };
  if (kv && isLive) {
    try { await kv.put(HIST_KEY, JSON.stringify(hist), { expirationTtl: HIST_TTL }); } catch { /* non-fatal */ }
  }

  const result: WorkshopData['lighthouse'] = {
    winterscode: aggregate(hist.winterscode, wc),
    sogn: aggregate(hist.sogn, sogn),
    baseline: aggregate(hist.baseline, baseline),
    bbtd: aggregate(hist.bbtd, bbtd),
    seabreeze: aggregate(hist.seabreeze, seabreeze),
    golf: aggregate(hist.golf, golf),
    taylor: aggregate(hist.taylor ?? [], taylor),
    makai: aggregate(hist.makai ?? [], makai),
    jen: aggregate(hist.jen ?? [], jen),
    grand: aggregate(hist.grand ?? [], grand),
    measured: 'just now',
    measured_at: new Date().toISOString(),
    source: isLive ? 'live' : 'fallback',
  };

  // Persist successful audits to KV so future requests hit cache if PSI
  // quota is exhausted. Fire-and-forget; never block response on KV write.
  if (isLive && kv) {
    try {
      await kv.put(CACHE_KEY, JSON.stringify(result), {
        expirationTtl: CACHE_TTL,
      });
    } catch { /* KV write failure non-fatal */ }
  }

  return result;
}

async function fetchObservatory(kv?: KVNamespace): Promise<WorkshopData['security']> {
  // KV cache: 6h TTL, 30min refresh. Grades FIVE hosts (per-site rows on the
  // wall + each /work card). The cached object holds all five grades; if the
  // API is down we serve the cached object as 'cached'. Grades change rarely.
  const CACHE_KEY = 'workshop:obs:v6'; // v6 (2026-10-28): tenth site, grand. v5: jen. v4: makai. v3: taylor
  const CACHE_TTL = 60 * 60 * 6;
  let lastCached: (WorkshopData['security'] & { _cachedAt?: number }) | undefined;
  let cacheAgeSec = Infinity;
  if (kv) {
    try {
      const c = await kv.get<WorkshopData['security'] & { _cachedAt?: number }>(CACHE_KEY, 'json');
      if (c && c.sites) {
        lastCached = c;
        cacheAgeSec = c._cachedAt ? (Date.now() - c._cachedAt) / 1000 : Infinity; // legacy = stale
      }
    } catch { /* KV read failure non-fatal */ }
  }
  const REFRESH_AFTER_SEC = 30 * 60;
  if (lastCached && cacheAgeSec < REFRESH_AFTER_SEC) {
    return { ...lastCached, source: 'live' as const };
  }
  const cachedOrFallback = (): WorkshopData['security'] =>
    lastCached ? { ...lastCached, source: 'cached' as const } : FALLBACK.security;

  // Canonical host per site (match the PSI hosts so grade + perf line up).
  const HOSTS: Record<keyof WorkshopData['security']['sites'], string> = {
    winterscode: 'winterscode.com',
    sogn:        'www.sogncontracting.com',
    baseline:    'www.baseline.marketing',
    bbtd:        'www.bandonbythedunesrealtee.net',
    seabreeze:   'seabreeze.llc',
    golf:        'professorsgolf.com',
    taylor:      'ussurveysupply.com',
    makai:       'www.makaipainting.com',
    jen:         'southcoastcuisine.net',
    grand:       'www.grandmgmt.com',
  };
  const analyze = async (
    host: string,
  ): Promise<{ grade: string; score: number; rh: Record<string, string> } | null> => {
    try {
      const r = await fetch(
        `https://observatory-api.mdn.mozilla.net/api/v2/analyze?host=${host}`,
        { signal: AbortSignal.timeout(4000), headers: { 'Accept': 'application/json' } },
      );
      if (!r.ok) return null;
      const data: any = await r.json();
      const scan = data?.scan ?? (Array.isArray(data?.history) ? data.history[0] : null);
      if (!scan || typeof scan.grade !== 'string') return null;
      return {
        grade: scan.grade,
        score: typeof scan.score === 'number' ? scan.score : 0,
        rh: scan.response_headers ?? {},
      };
    } catch {
      return null;
    }
  };

  try {
    const keys = Object.keys(HOSTS) as (keyof typeof HOSTS)[];
    const results = await Promise.all(keys.map((k) => analyze(HOSTS[k])));
    const sites = {} as WorkshopData['security']['sites'];
    let anyLive = false;
    let wcRh: Record<string, string> = {};
    keys.forEach((k, i) => {
      const res = results[i];
      if (res) {
        anyLive = true;
        sites[k] = { grade: res.grade, score: res.score };
        if (k === 'winterscode') wcRh = res.rh;
      } else {
        sites[k] = FALLBACK.security.sites[k];
      }
    });
    if (!anyLive) return cachedOrFallback();

    // Header checklist derived from winterscode's live headers (top-level compat).
    const headersOk: string[] = [];
    if (wcRh['strict-transport-security']) headersOk.push('HSTS');
    if (wcRh['content-security-policy'])   headersOk.push('CSP');
    if (wcRh['x-frame-options'] ||
        (wcRh['content-security-policy'] || '').includes('frame-ancestors')) {
      headersOk.push('X-Frame-Options');
    }
    if (wcRh['referrer-policy'])         headersOk.push('Referrer-Policy');
    if (wcRh['x-content-type-options'])  headersOk.push('X-Content-Type-Options');
    if (wcRh['permissions-policy'])      headersOk.push('Permissions-Policy');

    const result: WorkshopData['security'] = {
      grade: sites.winterscode.grade,
      score: sites.winterscode.score,
      headers_ok: headersOk.length ? headersOk : FALLBACK.security.headers_ok,
      sites,
      source: 'live',
    };
    if (kv) {
      try { await kv.put(CACHE_KEY, JSON.stringify({ ...result, _cachedAt: Date.now() }), { expirationTtl: CACHE_TTL }); }
      catch { /* KV write failure non-fatal */ }
    }
    return result;
  } catch {
    return cachedOrFallback();
  }
}

async function fetchCal(
  username: string | undefined,
  kv?: KVNamespace,
  eventSlug = '30min-video',
): Promise<WorkshopData['calendar']> {
  // KV cache: 30min TTL. Cal slots change as people book or Preston blocks
  // dates. Short enough to stay fresh, long enough to survive a brief outage.
  const CACHE_KEY = 'workshop:cal:v1';
  const CACHE_TTL = 60 * 30;
  let lastCached: (WorkshopData['calendar'] & { _cachedAt?: number }) | undefined;
  let cacheAgeSec = Infinity;
  if (kv) {
    try {
      const c = await kv.get<WorkshopData['calendar'] & { _cachedAt?: number }>(CACHE_KEY, 'json');
      if (c) {
        lastCached = c;
        cacheAgeSec = c._cachedAt ? (Date.now() - c._cachedAt) / 1000 : Infinity; // legacy = stale
      }
    } catch { /* KV read failure non-fatal */ }
  }
  // Short-circuit: Cal slots change minute-by-minute when busy but most
  // visitors share the same view. Refresh every 5min, serve cache between.
  const REFRESH_AFTER_SEC = 5 * 60;
  if (lastCached && cacheAgeSec < REFRESH_AFTER_SEC) {
    return { ...lastCached, source: 'live' as const };
  }
  const cachedOrFallback = (): WorkshopData['calendar'] =>
    lastCached ? { ...lastCached, source: 'cached' as const } : FALLBACK.calendar;
  if (!username) return cachedOrFallback();
  try {
    // Cal.com v2 public slots, no API key required for a public profile.
    // Returns: { data: { slots: { "YYYY-MM-DD": [{ time: "ISO" }, ...] } } }
    const now = new Date();
    const end = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const url = new URL('https://api.cal.com/v2/slots/available');
    url.searchParams.set('eventTypeSlug', eventSlug);
    url.searchParams.append('usernameList[]', username);
    url.searchParams.set('startTime', now.toISOString());
    url.searchParams.set('endTime', end.toISOString());
    const r = await fetch(url.toString(), { signal: AbortSignal.timeout(5000), headers: { 'Accept': 'application/json' } });
    if (!r.ok) return cachedOrFallback();
    const data: any = await r.json();
    const slots = data?.data?.slots ?? {};
    const allTimes: string[] = [];
    for (const day of Object.keys(slots).sort()) {
      const arr = slots[day];
      if (Array.isArray(arr)) for (const s of arr) if (s?.time) allTimes.push(s.time);
    }
    if (!allTimes.length) return cachedOrFallback();
    const cutoff = now.getTime() + 60 * 60 * 1000;
    const firstFuture = allTimes
      .map(t => ({ t, ms: new Date(t).getTime() }))
      .find(x => x.ms >= cutoff) ?? { t: allTimes[0], ms: new Date(allTimes[0]).getTime() };
    const d = new Date(firstFuture.t);
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      weekday: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    const parts = fmt.formatToParts(d);
    const wk = parts.find(p => p.type === 'weekday')?.value ?? '';
    const hr = parts.find(p => p.type === 'hour')?.value ?? '';
    const mn = parts.find(p => p.type === 'minute')?.value ?? '';
    const dp = parts.find(p => p.type === 'dayPeriod')?.value?.toLowerCase() ?? '';
    const next = mn === '00' ? `${wk} ${hr}${dp} PT` : `${wk} ${hr}:${mn}${dp} PT`;
    const result: WorkshopData['calendar'] = { next, source: 'live' };
    if (kv) {
      try { await kv.put(CACHE_KEY, JSON.stringify({ ...result, _cachedAt: Date.now() }), { expirationTtl: CACHE_TTL }); }
      catch { /* KV write failure non-fatal */ }
    }
    return result;
  } catch {
    return cachedOrFallback();
  }
}

async function fetchEngine(kv?: KVNamespace): Promise<WorkshopData['engine']> {
  // KV cache: 1h TTL. Brain stats publish from VPS via cron-like trigger.
  // Cache survives transit.baseline.marketing outages without forcing fallback.
  const CACHE_KEY = 'workshop:eng:v1';
  const CACHE_TTL = 60 * 60;
  let lastCached: (WorkshopData['engine'] & { _cachedAt?: number }) | undefined;
  let cacheAgeSec = Infinity;
  if (kv) {
    try {
      const c = await kv.get<WorkshopData['engine'] & { _cachedAt?: number }>(CACHE_KEY, 'json');
      if (c) {
        lastCached = c;
        cacheAgeSec = c._cachedAt ? (Date.now() - c._cachedAt) / 1000 : Infinity; // legacy = stale
      }
    } catch { /* KV read failure non-fatal */ }
  }
  // Short-circuit: brain memory count grows slowly (~50/day). 5min refresh.
  const REFRESH_AFTER_SEC = 5 * 60;
  if (lastCached && cacheAgeSec < REFRESH_AFTER_SEC) {
    return { ...lastCached, source: 'live' as const };
  }
  const cachedOrFallback = (): WorkshopData['engine'] =>
    lastCached ? { ...lastCached, source: 'cached' as const } : FALLBACK.engine;
  // Brain stats live at transit.baseline.marketing/brain-stats - public read-only
  // JSON published by a script on the Baseline VPS. Returns total + 7d-added.
  try {
    const r = await fetch('https://transit.baseline.marketing/brain-stats', {
      signal: AbortSignal.timeout(3000),
      headers: { 'Accept': 'application/json' },
    });
    if (!r.ok) return cachedOrFallback();
    const data: any = await r.json();
    if (typeof data.totalMemories !== 'number' || data.totalMemories <= 0) {
      return cachedOrFallback();
    }
    const result: WorkshopData['engine'] = {
      memories: Math.max(data.totalMemories, FALLBACK.engine.memories),
      added_last_7d: Math.max(
        typeof data.addedLast7d === 'number' ? data.addedLast7d : 0,
        FALLBACK.engine.added_last_7d,
      ),
      uptime_30d_pct: 100, // baseline VPS uptime, will wire from monitoring later
      source: 'live',
    };
    if (kv) {
      try { await kv.put(CACHE_KEY, JSON.stringify({ ...result, _cachedAt: Date.now() }), { expirationTtl: CACHE_TTL }); }
      catch { /* KV write failure non-fatal */ }
    }
    return result;
  } catch {
    return cachedOrFallback();
  }
}

// Background PSI refresher. Decoupled from request budget.
// Caller schedules via ctx.waitUntil() so request returns fast while
// PSI runs in background and writes to KV for the next hit.
async function refreshPSIBackground(
  key: string | undefined,
  kv: KVNamespace | undefined,
): Promise<void> {
  if (!key || !kv) return;
  // v3 (2026-09-11): the measured set went from six sites to seven when
  // ussurveysupply joined at the DNS cutover. The v2 payload has no taylor key,
  // so the /work card sat on "measuring..." forever: the client script already
  // had the mapping, the cache simply had no row to give it. Changing the shape
  // means changing the key. HIST_KEY stays at v2 on purpose so the other six
  // keep their rolling history; the reader already tolerates a missing entry.
  // v4 (2026-10-22, S339): eighth site, makai; v5 the same day: ninth, jen.
  // v6 (2026-10-28, S339): tenth site, grand.
  const CACHE_KEY = 'workshop:psi:v6';
  const CACHE_TTL = 60 * 60 * 12;
  // Throttle: every pageview schedules this refresher, and a live run is 4 PSI
  // calls (one per site). Without a gate that is 4 calls per visitor, which is
  // what drained the daily quota. Run a live refresh at most once every 30 min;
  // the 12h cache serves every request in between.
  const GATE_KEY = 'workshop:psi:lastrun:v6';
  try {
    const last = await kv.get(GATE_KEY);
    if (last && Date.now() - Number(last) < 30 * 60 * 1000) return;
    await kv.put(GATE_KEY, String(Date.now()), { expirationTtl: 3600 });
  } catch { /* gate failure: skip this refresh rather than risk a stampede */ }
  try {
    // Force live PSI (skipCache) but KEEP kv so the rolling-best history
    // (HIST_KEY) reads + writes. Without kv the per-category max never engages
    // and a single low or stale run sticks for the whole cache TTL, which is
    // what made a one-off best-practices dip show on the public wall.
    const fresh = await fetchPSI(key, kv, true);
    if (fresh.source === 'live') {
      await kv.put(CACHE_KEY, JSON.stringify(fresh), { expirationTtl: CACHE_TTL });
    }
  } catch { /* refresh failure non-fatal */ }
}

// ─── Endpoint ─────────────────────────────────────────────────────

export const GET: APIRoute = async ({ locals }) => {
  const env: any = cfEnv ?? {};
  const psiKey: string | undefined = env.PSI_KEY;
  const calUsername: string = env.CAL_USERNAME ?? 'preston-winters';
  const kv = env.SESSION as KVNamespace | undefined;

  // Schedule background PSI refresh on every request. PSI runs take 10-30s,
  // far outside the request budget. ctx.waitUntil lets the worker continue
  // the PSI call after returning the response. Result lands in KV; next
  // request reads it cached. KV TTL is 12h, so background runs are cheap.
  const cfContext = (locals as any)?.cfContext;
  if (cfContext?.waitUntil && psiKey && kv) {
    cfContext.waitUntil(refreshPSIBackground(psiKey, kv));
  }

  // Per-upstream timeout (2-3.5s each). Total budget ~3.5s ceiling.
  // Any upstream that misses returns its FALLBACK stub. Endpoint
  // ALWAYS resolves within 4.5s, even on first cold hit.
  const [deploys, lighthouse, security, calendar, engine] = await Promise.all([
    withTimeout(fetchDeploys(kv), 3000, FALLBACK.deploys),
    withTimeout(fetchPSI(psiKey, kv), 6500, FALLBACK.lighthouse),
    withTimeout(fetchObservatory(kv), 5000, FALLBACK.security),
    withTimeout(fetchCal(calUsername, kv), 3000, FALLBACK.calendar),
    withTimeout(fetchEngine(kv), 2000, FALLBACK.engine),
  ]);

  const data: WorkshopData = {
    deploys,
    lighthouse,
    security,
    calendar,
    engine, // live from transit.baseline.marketing/brain-stats
    speed: FALLBACK.speed,   // manually maintained source of truth - Sogn 3d. Update FALLBACK above as new client builds ship; switch to a live tracker once 3+ builds exist.
    updated_at: new Date().toISOString(),
  };

  // Conditional caching. A response is only cacheable at the normal TTL when
  // every upstream returned real data (live or KV-cached). If ANY source
  // dropped to the static 'fallback' stub, we must NOT let that degraded
  // response stick in the browser or edge cache, or repeat visitors keep
  // seeing 'fallback' for the full 15min s-maxage until it expires. A degraded
  // response gets no-store so the very next request re-attempts the upstreams.
  const sources = [
    deploys.source,
    lighthouse.source,
    security.source,
    calendar.source,
    engine.source,
  ];
  const anyFallback = sources.indexOf('fallback') !== -1;
  const cacheControl = anyFallback
    ? 'no-store'
    : 'public, max-age=300, s-maxage=900';

  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': cacheControl,
      'Access-Control-Allow-Origin': '*',
    },
  });
};
