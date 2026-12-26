import { GRADIENT_TOKENS } from '../constants.mjs';

const HERO_SETTLE_MS = 5000;
const INTER_PROBE = '500 64px Inter';
const OVERLAP_TOLERANCE_PX = 1;

export const PAGE_PROBE = `(async () => {
  await document.fonts.ready;
  const root = document.documentElement;
  const text = [...document.querySelectorAll('body, [role=tabpanel]')]
    .map((node) => node.textContent ?? '')
    .join('\\n');
  const middot = /[^\\s\\u00b7]+[ \\u00a0]*\\u00b7[ \\u00a0]*[^\\s\\u00b7]+[ \\u00a0]*\\u00b7[ \\u00a0]*[^\\s\\u00b7]+/;
  const brokenImages = [...document.querySelectorAll('img')]
    .filter((image) => image.getClientRects().length > 0)
    .filter((image) => !(image.complete && image.naturalWidth > 0))
    .map((image) => (image.getAttribute('src') ?? '').split('/').pop());
  const heroMock = document.querySelector('[data-hero-capture]');
  const heroRise = heroMock === null ? null : heroMock.closest('.rise') ?? heroMock;
  if (heroRise !== null) {
    await Promise.race([
      Promise.all(heroRise.getAnimations().map((animation) => animation.finished.catch(() => null))),
      new Promise((done) => setTimeout(done, ${HERO_SETTLE_MS})),
    ]);
  }
  const banner = document.querySelector('#cc-main .cm--box');
  const h1 = document.querySelector('h1');
  const periods = [...document.querySelectorAll('h1, h2, h3')]
    .map((node) => node.textContent.trim())
    .filter((text) => text.endsWith('.'));
  const blocks = [...document.querySelectorAll('body > #root > nav, main > *, body > #root > footer')]
    .filter((node) => getComputedStyle(node).position !== 'absolute')
    .map((node) => ({ node, box: node.getBoundingClientRect() }))
    .filter(({ box }) => box.height > 0);
  const name = (node) => node.id || node.getAttribute('aria-label') || String(node.className || node.tagName).split(' ')[0];
  const collisions = blocks.slice(1).flatMap(({ node, box }, index) => {
    const previous = blocks[index];
    if (previous.node.tagName === 'NAV') {
      return [];
    }
    const gap = box.top - previous.box.bottom;
    return gap < -${OVERLAP_TOLERANCE_PX} ? [name(previous.node) + ' runs ' + Math.round(-gap) + ' px into ' + name(node)] : [];
  });
  const spills = blocks
    .filter(({ node }) => node.tagName !== 'NAV')
    .flatMap(({ node, box }) => {
      const deepest = Math.max(
        ...[...node.querySelectorAll('a, button, p, h1, h2, h3, img, li, code, summary')]
          .map((child) => {
            let bottom = child.checkVisibility() && child.getBoundingClientRect().height > 0 ? child.getBoundingClientRect().bottom : -Infinity;
            for (let parent = child.parentElement; parent !== null && parent !== node; parent = parent.parentElement) {
              if (getComputedStyle(parent).overflowY !== 'visible') {
                bottom = Math.min(bottom, parent.getBoundingClientRect().bottom);
              }
            }
            return bottom;
          }),
        box.top,
      );
      return deepest > box.bottom + ${OVERLAP_TOLERANCE_PX} ? [name(node) + ' content spills ' + Math.round(deepest - box.bottom) + ' px below it'] : [];
    });
  const gradientTokens = ${JSON.stringify(GRADIENT_TOKENS)}.map((token) => {
    const tokenProbe = document.createElement('span');
    tokenProbe.style.backgroundImage = 'var(' + token + ')';
    document.body.appendChild(tokenProbe);
    const value = getComputedStyle(tokenProbe).backgroundImage;
    tokenProbe.remove();
    return value;
  });
  const paintedGradients = [...document.querySelectorAll('body *')].flatMap((node) =>
    [null, '::before', '::after'].flatMap((pseudo) => {
      const style = getComputedStyle(node, pseudo);
      return /gradient\\(/.test(style.backgroundImage) && !gradientTokens.includes(style.backgroundImage)
        ? [String(node.className || node.tagName) + (pseudo ?? '')]
        : [];
    }),
  );
  const isVisible = (node) => {
    const box = node.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== 'hidden';
  };
  const overlaps = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  const heroCta = [...document.querySelectorAll('.heroCtas .btn')].find(isVisible) ?? null;
  return {
    isCoarse: matchMedia('(hover: none) and (pointer: coarse)').matches,
    downloads: [...document.querySelectorAll('[data-download]')].filter(isVisible).length,
    downloadHrefs: [...document.querySelectorAll('[data-download]')].map((node) => node.href),
    stars: [...document.querySelectorAll('[data-star]')].filter(isVisible).length,
    isInter: document.fonts.check(${JSON.stringify(INTER_PROBE)}),
    scrollWidth: root.scrollWidth,
    clientWidth: root.clientWidth,
    height: root.scrollHeight,
    hasEmDash: text.includes('\\u2014'),
    middot: (text.match(middot) ?? [null])[0],
    paintedGradients,
    tablists: [...document.querySelectorAll('[role=tablist]')].map((tablist) => ({
      selected: [...tablist.querySelectorAll('[role=tab][aria-selected=true]')].length,
      invalidControls: [...tablist.querySelectorAll('[role=tab]')]
        .filter((tab) => document.getElementById(tab.getAttribute('aria-controls') ?? '') === null)
        .length,
    })),
    shots: document.querySelectorAll('main .shot').length,
    brokenImages,
    periods,
    collisions,
    spills,
    heroOpacity: heroRise === null ? null : Number(getComputedStyle(heroRise).opacity),
    bannerCoversH1: banner !== null && h1 !== null && overlaps(banner.getBoundingClientRect(), h1.getBoundingClientRect()),
    heroCtaBottom: heroCta === null ? null : heroCta.getBoundingClientRect().bottom + window.scrollY,
    bannerHeight: banner === null ? null : banner.offsetHeight,
    eyebrows: [...document.querySelectorAll('.eyebrow')].map((node) => ({
      text: node.textContent.trim(),
      group: node.getAttribute('data-group'),
    })),
    brandPaths: [...document.querySelectorAll('svg[data-brand] path')].map((node) => ({
      brand: node.closest('svg').getAttribute('data-brand'),
      d: node.getAttribute('d'),
    })),
  };
})()`;
