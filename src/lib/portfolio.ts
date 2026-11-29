import { v } from './asset';
import { bizDays, bizDaysWord, builtDays } from './counts';
/**
 * Portfolio data, single source of truth for Apps + Sites sections.
 * Update here; both homepage grids and any future case-study routes
 * pick up the changes.
 *
 * Order field controls display sequence within each category (lower = first).
 *
 * S7+ update (2026-05-12): image field added. MyKonos merged into a
 * unified Demiurge + MyKonos card (engine + product told together).
 * Baseline gets two images (card hero + expand poster) per Preston's
 * spec, magazine-style cover vs spread.
 */

/**
 * 'brand' added 2026-09-11 (S230). The graphic board was live on /logo-design
 * only, so the 2 pages a prospect reads for proof, /work and the homepage,
 * carried no branding work at all. A third value rather than folding it into
 * 'site', because a logo has no Lighthouse score and the site cards are built
 * around one.
 */
export type PortfolioCategory = 'site' | 'app' | 'brand';
export type PortfolioStatus = 'live' | 'beta' | 'planned' | 'retired';

export interface PortfolioImage {
  /** Primary card hero, wide aspect (~2:1). */
  src: string;
  /** Smaller variant for mobile thumbnails (720w). Optional. */
  srcSmall?: string;
  /** Smallest variant for phone-class displays (480w). Optional. */
  srcXSmall?: string;
  /** Secondary image shown in expanded card detail. Optional. */
  expand?: string;
  /** Alt text. */
  alt: string;
  /** Natural width/height for layout-shift prevention. */
  width: number;
  height: number;
}

export interface PortfolioItem {
  /** URL-safe slug. */
  slug: string;
  /** Roman numeral or letter for the work-num marker (i, ii, iii, ...). */
  numeral: string;
  /** Display name. */
  name: string;
  /** Category. */
  category: PortfolioCategory;
  /** One-line meta (domain · type · timeline). */
  meta: string;
  /** S339 HONE-SPEC: the /work card's face line, a stranger's read of the
   *  business and the build, verified against each live site. The domain
   *  and stack move into "more details". Falls back to meta. */
  face?: string;
  /** Stack chips. */
  tags: string[];
  /** Current status. */
  status: PortfolioStatus;
  /** S339, Preston 2026-10-28: a build for his own family's business, shown
   *  as a FAMILY pill beside the status so the work never passes as an
   *  arm's-length client win. SeaBreeze (his dad), Sogn (his uncle), Bandon
   *  By The Dunes. */
  family?: boolean;
  /** Rebuild of a site the client already had, or a first site. Shown as a pill. */
  build: 'rebuild' | 'new';
  /** Hero image for the card. */
  image?: PortfolioImage;
  /** Expanded detail rows (label/value pairs). */
  details: { label: string; value: string }[];
  /** Optional pull quote shown inside the expanded detail. Renders as a
   *  <blockquote> with a <cite>, so whatever goes here reads as something
   *  a person said. Sogn's field held 'Built for Sogn Contracting.'
   *  attributed to '30-year Oregon Professional Contractor', which is
   *  true as a fact and a testimonial as a shape, and nobody said it.
   *  Only a real quote from a real named client goes in here. An empty
   *  field renders nothing, which is the correct state until there is one. */
  /** attr is the full credit, used on the client's case page. shortAttr,
   *  when set, is the credit everywhere else (S339, Preston 2026-11-05: Rod
   *  Taylor's name only on the USS case study). */
  quote?: { text: string; attr: string; shortAttr?: string };
  /** Links shown at the bottom of expanded detail. */
  links: { label: string; href: string; primary?: boolean }[];
  /** Internal path to this project's case study, when one exists. The /work
   *  cards render it as an internal link; every other card link is an
   *  outbound target=_blank, so this needs its own field rather than a
   *  seventh entry in `links`. Without it the case studies were reachable
   *  from the footer and nowhere else. */
  caseStudy?: string;
  /** S326 DNA: a site for one of Preston's own products. Proof he builds hard
   *  things, never a peer to the coast client cards, so it stays out of the
   *  Sites grid and is reached from its product's card under Apps. */
  ownProduct?: boolean;
  /** An app card's link to a related case page (Baseline's marketing site). */
  relatedCase?: { href: string; label: string };
  /** False keeps the item out of every list until its domain is live. Default true. */
  published?: boolean;
  /** Display order within category, lower = first. */
  order: number;
}

export const portfolio: PortfolioItem[] = [
  // ─────────── SITES ───────────
  {
    // S339, Preston 2026-10-28: Grand Management is live (www.grandmgmt.com,
    // 2026-10-27) and leads the homepage and /work. Order from his ruling:
    // Grand, US Survey Supply, Bandon By The Dunes, Makai, SeaBreeze, Sogn,
    // then Professors Golf and South Coast Cuisine. Facts from the wc-grandmgmt
    // repo and docs, the live sitemap and live scans of 2026-10-28. "50
    // bilingual pages", never 100 (Preston). 13 business days: first build
    // 2026-10-09, live 2026-10-27.
    slug: 'grand-management',
    caseStudy: '/work/grand-management',
    numeral: 'viii.',
    name: 'Grand Management Services',
    category: 'site',
    meta: 'grandmgmt.com · property management · 50 bilingual pages',
    face: `A Coos Bay property manager, rebuilt off WordPress · 50 bilingual pages · security grade D- → A+ · ${bizDays('grand')}`,
    tags: ['Astro', 'AppFolio', 'Cloudflare'],
    status: 'live',
    build: 'rebuild',
    order: 1, // S339 HONE-SPEC: family builds go last on /work
    image: {
      src: '/work/grand-card.webp',
      srcSmall: '/work/grand-card-720.webp',
      srcXSmall: '/work/grand-card-480.webp',
      alt: 'Grand Management Services, Coos Bay, Oregon: the Grand logo and its gold cube mark over the line How can we help?, beside a map of Oregon with a gold pin in every town where Grand manages a community and the Park Avenue office circled.',
      width: 1200,
      height: 630,
    },
    details: [
      {
        label: 'Scope',
        value:
          `Rebuild of a Coos Bay property manager off WordPress: 50 bilingual pages, English and Spanish. Rentals live from AppFolio with town, bedroom and rent filters; 16 subsidized communities in 14 towns, each with its own page and a short form to request its application; all eight of the old forms rebuilt; and all 80 old addresses redirected to their new pages. Built in ${bizDays('grand')}.`,
      },
      {
        label: 'Result',
        value:
          'Live on its own domain since 2026-10-27, on the client\u2019s own Cloudflare account. Mozilla Observatory A+ (the old site measured D-), and Lighthouse and the security grade measured live on the Wall.',
      },
      {
        label: 'Stack',
        value: 'Astro · Cloudflare Pages · Pages Functions · AppFolio listings · English and Spanish',
      },
    ],
    links: [
      { label: 'Visit site →', href: 'https://www.grandmgmt.com', primary: true },
    ],
    published: true,
  },
  {
    slug: 'us-survey-supply',
    caseStudy: '/work/us-survey-supply',
    // S339, Preston 2026-10-28: Rod Taylor's review, verbatim from his email
    // "Winters Code Review" of 2026-09-10 (cc Nikkol), written to be published:
    // it closes "We are proud to endorse and recommend WintersCode.com." His
    // spaced hyphens and his capital I stay exactly as he typed them.
    quote: {
      text: 'Winters Code hit our company just as needed at all the right points: Initiative to show what we were lacking in our website, and a stark contrast that could be realized upgrading to their concepts. This was followed by great intuitive inputs, despite relative unfamiliarity with our very specialized market. Expert receipt and application of assets and inputs we provided, along with very productive follow-ups yielded a final website product that reflects brilliantly - and very professionally - on our brand. We are proud to endorse and recommend WintersCode.com.',
      attr: 'Rod Taylor, General Manager, US Survey Supply',
      shortAttr: 'General Manager, US Survey Supply',
    },
    numeral: 'i.',
    name: 'US Survey Supply',
    category: 'site',
    meta: 'ussurveysupply.com · surveying equipment dealer · 42 pages',
    face: `A Bandon surveying-equipment dealer · 42 pages · ${bizDays('taylor')}`,
    tags: ['Astro', 'Tailwind', 'Cloudflare'],
    status: 'live',
    build: 'rebuild',
    // S339 order, Preston 2026-10-28: Grand, US Survey Supply, Makai, Bandon
    // By The Dunes, SeaBreeze, Sogn, Professors Golf, South Coast Cuisine.
    order: 2, // S339 HONE-SPEC: family builds go last on /work
    // Published 2026-09-11 (S230). Gate condition met: ussurveysupply.com now
    // serves this build. Verified by fetching the authoritative Cloudflare
    // address directly, because the ops resolver still held the old host's A
    // record and reported the previous site. Footer present, viewport present,
    // canonical self-referential, server cloudflare.
    published: true,
    image: {
      src: '/work/taylor-card.webp',
      srcSmall: '/work/taylor-card-720.webp',
      srcXSmall: '/work/taylor-card-480.webp',
      alt: 'US Survey Supply, Bandon, Oregon: white condensed wordmark and red-and-white survey target on navy over an American flag. Surveying equipment, rentals, and service.',
      width: 1200,
      height: 630,
    },
    details: [
      {
        label: 'Stack',
        value: 'Astro · Tailwind v4 · Cloudflare Pages · Pages Functions quote form · per-page CSP',
      },
      {
        label: 'Scope',
        value:
          'Full site for a Bandon surveying-equipment dealer shipping nationwide. New and used GNSS, total stations, data collectors and Carlson software, plus a rental fleet, brochure library, repair and training pages, and a quote request form.',
      },
      {
        label: 'Result',
        value:
          'Live and mobile-first. Mozilla Observatory A+, re-verified against the live domain on 2026-09-11, with the grade and Lighthouse both measured live on the Wall.',
      },
    ],
    links: [
      { label: 'Visit site →', href: 'https://ussurveysupply.com', primary: true },
    ],
  },
  {
    // S339, Preston: Makai joins /work, the homepage and the wall. Facts from
    // the wc-makai RUNBOOK and the live site, 2026-10-22. Five business days,
    // per Preston: signed 10-13, live on her go email 10-19.
    slug: 'makai-painting',
    numeral: 'vi.',
    name: 'Makai Painting',
    category: 'site',
    meta: `makaipainting.com · painting + residential rehab · ${builtDays('makai')}-day build`,
    face: `A Coos Bay painting and residential-rehab company · 20 pages, 12 of them services · estimate form to the office inbox · ${bizDays('makai')}`,
    tags: ['Astro', 'Cloudflare', 'Turnstile'],
    status: 'live',
    build: 'new',
    order: 3, // S339 HONE-SPEC: family builds go last on /work
    image: {
      src: '/work/makai-card.webp',
      srcSmall: '/work/makai-card-720.webp',
      srcXSmall: '/work/makai-card-480.webp',
      alt: 'Makai Painting and Residential Rehab, Coos Bay, Oregon: the pink hibiscus logo over the words Interior, Exterior, Repairs and Hauling on gold, pink and white brush strokes, beside a freshly painted blue room with ladders and drop cloths.',
      width: 1200,
      height: 630,
    },
    details: [
      {
        label: 'Scope',
        value:
          'New site for a Coos Bay painting and residential-rehab company, built in place of a coming-soon page: 20 pages, twelve of them service pages, an estimate request form that reaches the office inbox, and the company\u2019s own job photos. Every one of the 65 addresses the old domain still listed lands on its new page in one redirect.',
      },
      {
        label: 'Result',
        value:
          'Live on its own domain since 2026-10-19, on the client\u2019s own Cloudflare account. The home and services pages paint themselves in as you scroll and show the finished page at once with reduced motion. Lighthouse and the security grade are measured live on the Wall.',
      },
      {
        label: 'Stack',
        value: 'Astro · Cloudflare Pages · Pages Functions estimate form with Turnstile · canvas paint-in, no framework runtime',
      },
    ],
    links: [
      { label: 'Visit site →', href: 'https://www.makaipainting.com', primary: true },
    ],
  },
  {
    slug: 'bandon-by-the-dunes',
    family: true,
    caseStudy: '/work/bandon-by-the-dunes',
    numeral: 'ii.',
    name: 'Bandon By The Dunes Realtee',
    category: 'site',
    meta: 'bandonbythedunesrealtee.net · real estate · live RMLS listings',
    face: 'A Bandon real estate brokerage · listings live from the RMLS feed',
    tags: ['Astro', 'RMLS API', 'Cloudflare'],
    status: 'live',
    build: 'rebuild',
    // S339, Preston 2026-10-28: family builds lead less; fourth, after Makai.
    order: 6, // S339 HONE-SPEC: family builds go last on /work
    image: {
      src: '/work/bbtd-card.webp',
      srcSmall: '/work/bbtd-card-720.webp',
      srcXSmall: '/work/bbtd-card-480.webp',
      alt: 'Bandon By The Dunes Realtee: navy lighthouse mark on cream, with broker names and Oregon license numbers.',
      width: 1200,
      height: 630,
    },
    details: [
      {
        label: 'Stack',
        value: 'Astro · Cloudflare Workers · D1 · direct RMLS listing feed',
      },
      {
        label: 'Scope',
        value:
          'Real estate site for a Bandon brokerage. Listings pull straight from the RMLS feed, so the page shows current inventory with no third-party IDX widget. Map, search, and dunes-distance context built in.',
      },
      {
        label: 'Result',
        value: 'Live with real RMLS listings, mobile-first, with Lighthouse and the security grade measured live on the Wall.',
      },
    ],
    links: [
      { label: 'Visit site →', href: 'https://www.bandonbythedunesrealtee.net', primary: true },
    ],
  },
  {
    slug: 'seabreeze',
    family: true,
    caseStudy: '/work/seabreeze',
    numeral: 'iii.',
    name: 'SeaBreeze Landscape Care and Home Repair',
    category: 'site',
    meta: `seabreeze.llc · landscape care + home repair · ${builtDays('seabreeze')}-day build`,
    face: `A Bandon landscape care and home-repair company · ${bizDays('seabreeze')}`,
    tags: ['Astro', 'Tailwind', 'Cloudflare'],
    status: 'live',
    build: 'rebuild',
    order: 7, // S339 HONE-SPEC: family builds go last on /work
    image: {
      src: '/work/seabreeze-card.webp',
      srcSmall: '/work/seabreeze-card-720.webp',
      srcXSmall: '/work/seabreeze-card-480.webp',
      alt: 'SeaBreeze Landscape Care and Home Repair, Bandon Oregon: coastal logo in cream and teal on a deep green field.',
      width: 1200,
      height: 630,
    },
    details: [
      {
        label: 'Stack',
        value: 'Astro · Tailwind v4 · Cloudflare Pages · Turnstile-guarded estimate form · no framework runtime served',
      },
      {
        label: 'Scope',
        value:
          `Full site for a Bandon landscape-care and home-repair business. Services, project photos, a service-area map, and a spam-guarded contact form. Built in ${bizDays('seabreeze')} from kickoff to live.`,
      },
      {
        label: 'Result',
        value: 'Live and mobile-first, with Lighthouse and an A+ security grade both measured live on the Wall.',
      },
      {
        // S339, Preston 2026-11-05: Search Console screenshots, dated.
        label: 'Search',
        value: 'A rebuild on the existing domain. Google Search Console, Aug 4 to Nov 3, 2026: 99 clicks and 3,770 search appearances. Average Google position 10 for “property maintenance bandon or”, a search that showed it 227 times.',
      },
    ],
    links: [
      { label: 'Visit site →', href: 'https://seabreeze.llc', primary: true },
    ],
  },
  {
    slug: 'professors-golf',
    numeral: 'iv.',
    name: 'Professors Golf',
    category: 'site',
    meta: `professorsgolf.com · golf service · ${builtDays('golf')}-day build`,
    face: `A Bandon golf service · first version in ${bizDaysWord('golf')} (homepage + events page)`,
    tags: ['Astro', 'Cloudflare'],
    status: 'live',
    build: 'new',
    order: 4, // S339 HONE-SPEC: family builds go last on /work
    image: {
      src: '/work/golf-card.webp',
      srcSmall: '/work/golf-card-720.webp',
      srcXSmall: '/work/golf-card-480.webp',
      alt: 'Professors Golf, Bandon Oregon: dark green grid with a gold starburst, the words Professional Golf Service in green serif on cream, 25+ years of PGA Tour experience in gold.',
      width: 1200,
      height: 630,
    },
    details: [
      {
        label: 'Stack',
        value: "Astro 6 · Cloudflare Pages, deployed into the client's own Cloudflare account",
      },
      {
        label: 'Scope',
        value:
          `Site for a Bandon golf service, first version built in ${bizDaysWord('golf')}: a homepage plus an events page. Club fitting, PGA-certified instruction, caddy referrals, local tee times and all-inclusive golf trips, with a click-to-call header and a sharecard built for the group text.`,
      },
      {
        label: 'Result',
        value: 'Live and mobile-first, with the Mozilla Observatory grade and Lighthouse both measured live on the Wall.',
      },
    ],
    links: [
      { label: 'Visit site →', href: 'https://professorsgolf.com', primary: true },
    ],
  },
  {
    slug: 'sogn-contracting',
    family: true,
    caseStudy: '/work/sogn-contracting',
    numeral: 'iv.',
    name: 'Sogn Contracting',
    category: 'site',
    meta: `sogncontracting.com · contractor · ${builtDays('sogn')}-day build`,
    face: `A 30-year Bandon contractor · ${bizDays('sogn')}`,
    tags: ['Next.js', 'Vercel', 'TypeScript'],
    status: 'live',
    build: 'new',
    order: 8, // S339 HONE-SPEC: family builds go last on /work
    image: {
      src: '/work/sogn-card.webp',
      srcSmall: '/work/sogn-card-720.webp',
      srcXSmall: '/work/sogn-card-480.webp',
      alt: 'Sogn Contracting Bandon Oregon: company logo with green and gold accents.',
      width: 1200,
      height: 630,
    },
    details: [
      {
        label: 'Stack',
        value: 'Next.js 14 · Vercel · TypeScript · edge functions',
      },
      {
        label: 'Scope',
        value:
          `Full marketing site for a 30-year contractor business. Before/after gallery, services pages, lead form. Built in ${bizDays('sogn')} from kickoff to live.`,
      },
      {
        label: 'Result',
        value: 'Live and indexed, with its Lighthouse scores measured live on the Wall.',
      },
      {
        // S339, Preston 2026-11-05: Search Console screenshots, dated.
        label: 'Search',
        value: 'A brand-new domain, live since February 28, 2026. Google Search Console, Aug 4 to Nov 3, 2026: 27 clicks and 1,490 search appearances. Average Google position 9 for “bandon concrete”, a search that showed it 24 times.',
      },
      {
        label: 'Upkeep',
        value: 'Every change since launch on February 28, 2026, made by the same person who answers the phone.',
      },
    ],
    links: [
      { label: 'Visit site →', href: 'https://sogncontracting.com', primary: true },
    ],
  },
  {
    // S339, Preston 2026-10-22: Jen's site joins /work, last of the sites.
    // Build time per Preston: about 2 days, 3 with the client editor; 3 shown.
    // Facts from the wc-jen RUNBOOK and git log and the live site.
    slug: 'south-coast-cuisine',
    numeral: 'vii.',
    name: 'South Coast Cuisine',
    category: 'site',
    meta: `southcoastcuisine.net · private chef · ${builtDays('jen')}-day build`,
    face: `A Bandon private chef · single page with menus, pricing and a seasonal event package she switches on herself · ${bizDays('jen')}`,
    tags: ['Astro', 'Cloudflare', 'Client editor'],
    status: 'live',
    build: 'new',
    order: 5, // S339 HONE-SPEC: family builds go last on /work
    // S453 (Preston: "doesn't have a cool card like the rest"): rendered from
    // her own marks by scripts/cards/scc-card.mjs.
    image: {
      src: '/work/south-coast-cuisine-card.webp',
      srcSmall: '/work/south-coast-cuisine-card-720.webp',
      srcXSmall: '/work/south-coast-cuisine-card-480.webp',
      alt: 'South Coast Cuisine: her crossed fork and knife over VIP and Private Chef Service in gold on black, beside a chef spooning sauce over a plated fillet.',
      width: 1200,
      height: 630,
    },
    details: [
      {
        label: 'Scope',
        value:
          'Single-page site for a Bandon VIP private chef service: four-course menus to taste, locally sourced ingredients, pricing, and a seasonal event package she can switch on or off herself in the Winters Code client editor.',
      },
      {
        label: 'Result',
        value: 'Live on her own domain since 2026-09-22, on her own Cloudflare account. Lighthouse and the security grade are measured live on the Wall.',
      },
      {
        label: 'Stack',
        value: 'Astro · Cloudflare Pages · Content-Security-Policy header · Winters Code client editor',
      },
    ],
    links: [
      { label: 'Visit site →', href: 'https://southcoastcuisine.net', primary: true },
    ],
  },
  {
    slug: 'baseline-marketing',
    caseStudy: '/work/baseline-marketing',
    ownProduct: true,
    numeral: 'v.',
    name: 'Baseline Marketing',
    category: 'site',
    meta: 'baseline.marketing · 13 pages · 21 custom widgets',
    tags: ['Next.js', 'TypeScript', 'Cloudflare'],
    status: 'live',
    build: 'new',
    order: 20,
    image: {
      src: '/work/baseline-marketing-card.webp',
      srcSmall: '/work/baseline-marketing-card-720.webp',
      srcXSmall: '/work/baseline-marketing-card-480.webp',
      alt: 'Baseline Marketing: the BASELINE wordmark in white with a teal underglow on a dark navy grid, over the counts 13 pages, 21 custom widgets, 0 UI kits.',
      width: 1200,
      height: 630,
    },
    details: [
      {
        label: 'Stack',
        value: 'Next.js app router · TypeScript strict · Vercel behind Cloudflare · zero UI dependencies',
      },
      {
        label: 'Scope',
        value:
          '13-page marketing + portfolio site for my own product, Baseline, a free app. 21 custom interactive widgets built from scratch (radar charts, timelines, signal gauges, heatmaps, constellation maps). No chart libraries, no Tailwind, no UI kits.',
      },
    ],
    links: [
      { label: 'Visit site →', href: 'https://baseline.marketing', primary: true },
      { label: '/built page', href: 'https://baseline.marketing/built' },
      { label: 'GitHub →', href: 'https://github.com/Preston2012/baseline.marketing' },
    ],
  },

  // ─────────── APPS ───────────
  {
    // S339, Preston 2026-10-22: Chere' leads Apps on /work and on the
    // homepage, above every other app, with the demo-night video. It renders
    // through ChereFeature, not the generic app card. Claims stop at what it
    // does today: no pricing, no Stripe or QuickBooks (flagged off).
    slug: 'chere',
    numeral: 'i.',
    name: "Chere'",
    category: 'app',
    meta: 'Back office for contractors · iPhone and Android · in beta',
    tags: ['Flutter', 'AI renders', 'Square'],
    status: 'beta',
    build: 'new',
    order: 1,
    image: {
      src: '/work/chere-poster-1280.webp',
      srcSmall: '/work/chere-poster-720.webp',
      srcXSmall: '/work/chere-poster-480.webp',
      alt: "Chere' before and after: a kitchen photo split down the middle, cluttered counters on the left and the design the customer picked on the right, dark stone counters and a clear island.",
      width: 1280,
      height: 720,
    },
    details: [
      { label: 'Stack', value: 'Flutter app on iPhone and Android · a server set up for each business · Square invoices' },
      {
        label: 'Scope',
        value:
          'A photo of the room in, three design options out, an estimate priced from the one the customer picks, every measured number marked for the contractor to check, and a deposit invoice through Square.',
      },
      { label: 'Status', value: 'In beta. Text for access.' },
    ],
    links: [
      { label: 'Beta help →', href: '/chere/support', primary: true },
      { label: 'Privacy →', href: '/chere/privacy' },
    ],
  },
  {
    slug: 'baseline',
    relatedCase: { href: '/work/baseline-marketing', label: 'How its marketing site was built' },
    numeral: 'iv.',
    name: 'Baseline',
    category: 'app',
    meta: 'Free · no ads · 32 screens · 43 features',
    tags: ['Flutter', 'Self-hosted', 'Demiurge'],
    status: 'beta',
    build: 'new',
    order: 30,
    image: {
      src: '/work/baseline-card.webp',
      srcSmall: '/work/baseline-card-720.webp',
      srcXSmall: '/work/baseline-card-480.webp',
      expand: '/work/baseline-poster.webp',
      alt: 'Baseline: a teal bar chart crossed by a dashed baseline on deep navy, over the line measures public speech, free, no ads, no purchases.',
      width: 1280,
      height: 640,
    },
    details: [
      {
        label: 'Stack',
        value: 'Flutter · 139K lines of Dart · 32 server functions · backend self-hosted',
      },
      {
        label: 'Scope',
        value:
          'Measures public speech. Claude, GPT, and Grok analyze each statement independently. When they disagree, that disagreement is the signal. Free, no ads, no subscriptions, no purchases, and guests are welcome.',
      },
      {
        label: 'Status',
        value: 'Built · coming to Google Play and the App Store, not in either store yet · public site at baseline.marketing',
      },
    ],
    links: [
      { label: 'View site →', href: 'https://baseline.marketing', primary: true },
      { label: 'Showcase repo →', href: 'https://github.com/Preston2012/baseline-showcase' },
    ],
  },
  {
    slug: 'stainslayer-ai',
    numeral: 'iii.',
    name: 'StainSlayer AI',
    category: 'app',
    meta: 'AI stain ID · 4 modes · App Store + Google Play, Jan to Nov 2026',
    tags: ['Flutter', 'Vision', 'In-app purchases'],
    status: 'retired',
    build: 'new',
    order: 20,
    image: {
      src: '/work/stainslayer-card.webp',
      srcSmall: '/work/stainslayer-card-720.webp',
      srcXSmall: '/work/stainslayer-card-480.webp',
      alt: 'StainSlayer AI: rainbow stain splash with script tagline "Stain Removal, Instantly."',
      width: 1280,
      height: 625,
    },
    details: [
      {
        label: 'Stack',
        value: 'Flutter · OpenAI vision · in-app purchases · iOS + Android',
      },
      {
        label: 'Scope',
        value:
          'Snap a stain, get step-by-step removal. Four modes: Normal, Eco (non-toxic), Emergency (time-sensitive), Fun. Subscription tiers and pay-per-use credits. Each photo went to the AI for its answer; the app did not keep it.',
      },
      {
        label: 'Status',
        value: 'Live on Google Play from January 14, 2026 and the App Store from January 16, until both were retired on November 7, 2026. Version 1.0.8, 100+ downloads on Google Play.',
      },
    ],
    links: [],
    caseStudy: '/work/stainslayer-ai',
  },
  {
    slug: 'choplight',
    numeral: 'v.',
    name: 'ChopLight',
    category: 'app',
    meta: 'Motion-activated flashlight · gesture detection · subscription tier',
    tags: ['Flutter', 'Sensors', 'In-app purchases'],
    status: 'beta',
    build: 'new',
    order: 40,
    image: {
      src: '/work/choplight-card.webp',
      srcSmall: '/work/choplight-card-720.webp',
      srcXSmall: '/work/choplight-card-480.webp',
      alt: 'ChopLight app in active state: amber-glowing circle on black with a small flashlight icon centered, "Tap to toggle" prompt below, green dot indicating motion detection is running, "Stop Detection" button.',
      width: 1280,
      height: 640,
    },
    details: [
      {
        label: 'Stack',
        value: 'Flutter · accelerometer + gyroscope · native flashlight API · in-app purchases',
      },
      {
        label: 'Scope',
        value:
          'Flashlight that turns on with a chop gesture, no button tap. For anyone with their hands full: parents carrying kids, contractors on a job, dog walkers at night. Calibration, sensitivity tuning, pocket lock, battery guard, SOS pattern. Subscription tier built. Zero analytics.',
      },
      {
        label: 'Status',
        value: 'Private beta · feedback iteration before store submission.',
      },
    ],
    links: [
      { label: 'GitHub →', href: 'https://github.com/Preston2012/choplight', primary: true },
    ],
  },
  {
    slug: 'demiurge-mykonos',
    numeral: 'ii.',
    name: 'Demiurge + MyKonos',
    category: 'app',
    meta: 'Memory engine · powering the MyKonos AI companion',
    tags: ['Demiurge', 'Flutter', 'Claude'],
    status: 'beta',
    build: 'new',
    order: 10,
    image: {
      src: '/work/demiurge-card.webp',
      srcSmall: '/work/demiurge-card-720.webp',
      srcXSmall: '/work/demiurge-card-480.webp',
      alt: 'Project Demiurge: isometric hexagonal node graph in teal, one node lit orange, dark editorial poster.',
      width: 1280,
      height: 640,
    },
    details: [
      {
        label: 'Stack',
        value: 'Demiurge memory engine (custom, live count on the Wall) · Flutter app · BYOK Anthropic',
      },
      {
        label: 'Scope',
        value:
          'I built the engine and the product that runs on it. Demiurge is a persistent-memory layer for LLM conversations. MyKonos is the AI companion that uses it: bring your own keys, talk to it, and the memory compresses into a long-term store you actually own.',
      },
      {
        label: 'Status',
        value: 'Demiurge live · MyKonos in private beta on real phones · backend stable',
      },
    ],
    links: [
      { label: 'Engine on GitHub →', href: 'https://github.com/Preston2012/demi', primary: true },
    ],
  },
  {
    slug: 'branding',
    numeral: 'xi.',
    name: 'Brand and graphic design',
    category: 'brand',
    meta: 'ten in circulation, from a one-line wordmark to a full seal',
    tags: [],
    status: 'live',
    build: 'new',
    order: 1,
    published: true,
    image: {
      src: v('/work/graphic-work-1200.webp'),
      srcSmall: v('/work/graphic-work-800.webp'),
      srcXSmall: v('/work/graphic-work-480.webp'),
      alt: 'A board of selected logo and brand work by Winters Code: nine wordmarks, emblems and full brand marks for a range of businesses, above six die-cut sticker and badge designs.',
      width: 1200,
      height: 1826,
    },
    details: [
      {
        label: 'What it covers',
        value:
          'The symbol, the lettering beside it, and the palette it has to survive in. It comes with a build when a company needs one, and it stands alone when the rest is already doing its job.',
      },
      {
        label: 'Where it runs',
        value:
          'Every one of these is on a sign, a truck, a storefront or a website right now. Several of those owners appear above, with the sites they came from.',
      },
    ],
    links: [
      { label: 'See how a mark gets made →', href: '/logo-design', primary: true },
    ],
  },
];

export const sites = portfolio
  .filter((p) => p.category === 'site' && p.published !== false && !p.ownProduct)
  .sort((a, b) => a.order - b.order);

export const apps = portfolio
  .filter((p) => p.category === 'app' && p.published !== false)
  .sort((a, b) => a.order - b.order);

export const brand = portfolio
  .filter((p) => p.category === 'brand' && p.published !== false)
  .sort((a, b) => a.order - b.order);
