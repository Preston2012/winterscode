// Work card for South Coast Cuisine, 1200x630, rendered from the client site's
// own marks so the card looks like the build it opens (S453, Preston
// 2026-11-29: "South Coast cuisine doesn't have a cool card like the rest of
// the websites?" ... "It needs to look sexy as fuck"). Run from the wc-jen
// repo root (fonts, the photo and the fork-and-knife mark live there):
//   cd /workspaces/wc-jen && PLAYWRIGHT_PATH=/usr/local/lib/node_modules/playwright \
//     node /workspaces/winterscode/scripts/cards/scc-card.mjs
// Writes /tmp/scc-card-2x.png; the ladder (1200/720/480 webp) is cut from it.
//
// Her colours, her type (Playfair Display, Montserrat), her mark, her plate.
// No phone number: this card sells the build, not her line. The plate sits on
// the right so the live steam (CardMotion "cuisine") rises off the fillet; the
// layout constants below are the same numbers CardMotion uses.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const b64 = (p) => readFileSync(p).toString('base64');
const site = JSON.parse(readFileSync('src/content/site.json', 'utf8'));
const pf700 = b64('public/fonts/playfair-display-latin-700-normal.woff2');
const pf800 = b64('public/fonts/playfair-display-latin-800-normal.woff2');
const pf500 = b64('public/fonts/playfair-display-latin-500-normal.woff2');
const mo600 = b64('public/fonts/montserrat-latin-600-normal.woff2');
const photo = b64('public' + site.photo.src);
// The crossed fork and knife from her favicon, drawn large.
const MARK = `<svg viewBox="-16 -16 32 32" width="96" height="96" aria-hidden="true"><g fill="#D8A254"><g transform="rotate(-30)"><path d="M-.9-11c1.2 0 2.1 1.6 2.1 3.6 0 1.7-.6 3.1-1.5 3.5V8.4a.8.8 0 0 1-1.6 0V-3.9c-.5-.4-.9-1.6-.9-3.3 0-2 .8-3.8 1.9-3.8z"/></g><g transform="rotate(30)"><rect x="-2.6" y="-11" width="1.2" height="5.4" rx=".55"/><rect x="-.6" y="-11" width="1.2" height="5.4" rx=".55"/><rect x="1.4" y="-11" width="1.2" height="5.4" rx=".55"/><path d="M-3-5.6h6c0 1.5-.9 2.7-2.1 3.1V8.4a.8.8 0 0 1-1.6 0V-2.5C-2 -2.9-3-4.1-3-5.6z"/></g></g></svg>`;

const html = `<!doctype html><html><head><style>
@font-face{font-family:PF;font-weight:500;src:url(data:font/woff2;base64,${pf500}) format('woff2')}
@font-face{font-family:PF;font-weight:700;src:url(data:font/woff2;base64,${pf700}) format('woff2')}
@font-face{font-family:PF;font-weight:800;src:url(data:font/woff2;base64,${pf800}) format('woff2')}
@font-face{font-family:MO;font-weight:600;src:url(data:font/woff2;base64,${mo600}) format('woff2')}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1200px;height:630px;background:#0C0C0C;overflow:hidden}
.card{position:relative;width:1200px;height:630px;background:
  radial-gradient(70% 90% at 22% 50%, rgba(216,162,84,.10), transparent 70%),
  radial-gradient(40% 50% at 8% 8%, rgba(239,203,140,.06), transparent 70%), #0C0C0C}
/* the gold arcs of her page */
.arc{position:absolute;border:1px solid rgba(216,162,84,.16);border-radius:50%}
.a1{left:-380px;top:-520px;width:980px;height:980px}
.a2{left:-520px;top:300px;width:1100px;height:1100px;border-color:rgba(216,162,84,.10)}
.photo{position:absolute;right:0;top:0;width:500px;height:630px;overflow:hidden}
.photo img{position:absolute;left:0;top:-17.5px;width:500px;height:665px;object-fit:cover}
.photo::before{content:"";position:absolute;inset:0;z-index:1;background:
  linear-gradient(90deg,#0C0C0C 0%,rgba(12,12,12,.55) 9%,rgba(12,12,12,0) 26%),
  linear-gradient(0deg,rgba(12,12,12,.55),rgba(12,12,12,0) 22%)}
.edge{position:absolute;left:700px;top:0;width:3px;height:630px;z-index:2;
  background:linear-gradient(180deg,#EFCB8C,#D8A254 40%,#9C7236)}
.top{position:absolute;left:703px;right:0;top:0;height:10px;z-index:2;
  background:linear-gradient(90deg,#9C7236,#EFCB8C 50%,#D8A254)}
.copy{position:absolute;left:64px;top:0;width:600px;height:630px;display:flex;flex-direction:column;
  align-items:center;justify-content:center;text-align:center}
.mark{margin-bottom:2px;filter:drop-shadow(0 0 14px rgba(216,162,84,.35))}
.vip{display:flex;align-items:center;gap:22px}
.vip i{display:block;width:84px;height:2px;background:linear-gradient(90deg,transparent,#D8A254)}
.vip i+span+i{background:linear-gradient(270deg,transparent,#D8A254)}
.vip span{font-family:PF;font-weight:800;font-size:112px;line-height:.92;letter-spacing:.06em;
  background:linear-gradient(180deg,#F3D9A4 0%,#D8A254 55%,#A97B3B 100%);-webkit-background-clip:text;color:transparent}
.svc{margin-top:16px;font-family:PF;font-weight:700;font-size:40px;letter-spacing:.06em;color:#EFCB8C;text-transform:uppercase}
.rule{margin:22px 0 18px;width:300px;height:1px;background:linear-gradient(90deg,transparent,rgba(216,162,84,.7),transparent)}
.name{font-family:PF;font-weight:500;font-size:46px;letter-spacing:.01em;color:#F6F1E7}
.name b{font-weight:500;font-style:italic;color:#EFCB8C}
.meta{margin-top:18px;font-family:MO;font-weight:600;font-size:15px;letter-spacing:.26em;color:#D8A254;text-transform:uppercase}
.meta em{font-style:normal;color:rgba(246,241,231,.62)}
</style></head><body><div class="card">
<span class="arc a1"></span><span class="arc a2"></span>
<div class="photo"><img src="data:image/webp;base64,${photo}" alt=""></div>
<span class="edge"></span><span class="top"></span>
<div class="copy">
  <div class="mark">${MARK}</div>
  <div class="vip"><i></i><span>${site.tagline}</span><i></i></div>
  <div class="svc">${site.headline}</div>
  <div class="rule"></div>
  <div class="name">South Coast <b>Cuisine</b></div>
  <div class="meta">Bandon, Oregon <em>&middot;</em> southcoastcuisine.net</div>
</div>
</div></body></html>`;

const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
await pg.setContent(html);
await pg.evaluate(() => document.fonts.ready);
await pg.waitForTimeout(300);
// The numbers CardMotion's "cuisine" overlay is drawn to, read off the render.
const geo = await pg.evaluate(() => {
  const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
  return { vip: r('.vip span'), svc: r('.svc'), mark: r('.mark'), name: r('.name') };
});
const buf = await pg.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
writeFileSync('/tmp/scc-card-2x.png', buf);
console.log(JSON.stringify(geo));
await br.close();
