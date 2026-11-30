/**
 * hero-clock. S453: a page's arrivals in reading order, on the clock of its
 * hero's own arrival (PageHero intro), the way /about, /faq and /work arrive.
 *
 *   heroClock(['.scope', ...]) watches every [data-inview] in those scopes.
 *   Anything already on screen when the page opens is part of the first paint:
 *   it gets data-onfirst, and page CSS never hides or fades it (it may still
 *   mark, light or weld when its turn comes). When a watched element arrives
 *   (lib/in-view's wc:in), it gets --late: how long until its turn, which is
 *   its data-late in ms after the hero's subline starts, or now if that time
 *   has passed. The clock comes off once it has played, so nothing later
 *   waits on it.
 *
 * opts.stagger (a selector): elements of that kind that arrive together are
 * staggered by their order in that batch (--i), not by their place on the
 * page, so a fold scrolled into view alone never waits on the ones above it.
 *
 * Import lib/in-view before calling this; in-view arms, this times.
 */
export function heroClock(scopes: string[], opts: { late?: (el: HTMLElement) => number; hold?: number; stagger?: string } = {}): void {
  const sel = scopes.map((s) => `${s} [data-inview], ${s}[data-inview]`).join(', ');
  const els = [...document.querySelectorAll<HTMLElement>(sel)];
  els.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) el.dataset.onfirst = '';
  });
  const heroAnim = document.querySelector('.ph-intro .ph-sub')?.getAnimations?.()[0];
  const heroAt = () => (typeof heroAnim?.startTime === 'number' ? heroAnim.startTime : performance.now());
  let batch = 0;
  let batchAt = -1;
  els.forEach((el) => {
    el.addEventListener('wc:in', () => {
      if (el.classList.contains('is-instant')) return;
      if (opts.stagger && el.matches(opts.stagger)) {
        const now = performance.now();
        if (now - batchAt > 60) { batch = 0; batchAt = now; }
        el.style.setProperty('--i', String(batch++));
      }
      const due = Number(el.dataset.late || (opts.late ? opts.late(el) : 0));
      const late = Math.max(0, heroAt() + due - performance.now());
      el.style.setProperty('--late', `${Math.round(late)}ms`);
      setTimeout(() => el.style.removeProperty('--late'), late + (opts.hold ?? 2000));
    });
  });
}
