import {
  FEATURE_DOCS_URL,
  FEATURE_GUIDE_URL,
  MAX_SENTENCE_WORDS,
  SITE_DOCS_PREFIX,
} from '../constants.mjs';
import { SHOWN_HELPER } from './shownHelper.mjs';

const EDGE_TOLERANCE_PX = 1;
const REPEAT_IGNORE = ['goodboy', 'task', 'tasks', 'your', 'with', 'that', 'this', 'from'];

export const buildRulesProbe = ({ clusterIds }) => `(() => {
  ${SHOWN_HELPER}
  const clusterIds = ${JSON.stringify(clusterIds)};
  const ignored = ${JSON.stringify(REPEAT_IGNORE)};
  const sentences = (text) => text.replace(/\\s+/g, ' ').trim().split(/(?<=[.!?])\\s+/).filter(Boolean);
  const wordCount = (sentence) => sentence.split(' ').filter(Boolean).length;
  const wordsOf = (text) => new Set((text.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((word) => !ignored.includes(word)));
  const isSvgSource = (image) => {
    const source = image.getAttribute('src') ?? '';
    return source.startsWith('data:image/svg') || source.split(/[?#]/)[0].endsWith('.svg');
  };
  const shown = (selector) => [...document.querySelectorAll(selector)].filter(isShown);
  const overlaps = (a, b, tolerance) => !(a.right <= b.left + tolerance || a.left >= b.right - tolerance || a.bottom <= b.top + tolerance || a.top >= b.bottom - tolerance);
  const sections = shown('main > section, main > #tour > section');
  const heroMock = document.querySelector('[data-hero-capture]');
  const heroBox = heroMock === null ? null : heroMock.getBoundingClientRect();
  const copyRepeats = shown('.eyebrow').flatMap((eyebrow) => {
    const scope = eyebrow.closest('.statement, section');
    const heading = scope === null ? null : scope.querySelector('h1, h2');
    if (heading === null) {
      return [];
    }
    const lead = scope.querySelector('.lead, .homeLead');
    const parts = [
      ['eyebrow', eyebrow.textContent],
      ['heading', heading.textContent],
      ['lead', lead === null ? '' : sentences(lead.textContent)[0] ?? ''],
    ].map(([part, text]) => [part, wordsOf(text)]);
    return parts.flatMap(([first, firstWords], index) =>
      parts.slice(index + 1).flatMap(([second, secondWords]) =>
        [...firstWords].filter((word) => secondWords.has(word)).map((word) => '"' + word + '" repeats between the ' + first + ' and the ' + second + ' of "' + eyebrow.textContent.trim() + '"'),
      ),
    );
  });
  return {
    ids: [...document.querySelectorAll('[id]')].map((node) => node.id),
    sectionHeights: sections.flatMap((node) => {
      const parts = [...node.querySelectorAll('article')].filter(isShown);
      return parts.length === 0 ? [node] : parts;
    }).map((node) => ({ name: describe(node), height: Math.round(node.getBoundingClientRect().height) })),
    clusterHeights: shown('main section[id]')
      .filter((node) => clusterIds.includes(node.id))
      .map((node) => ({ name: node.id, height: Math.round(node.getBoundingClientRect().height) })),
    rasters: [...document.querySelectorAll('main img, main picture')]
      .filter((node) => node.tagName === 'PICTURE' || !isSvgSource(node))
      .filter((node) => node.closest('.shot, .land') === null)
      .map((node) => describe(node) + ' ' + (node.getAttribute('src') ?? '')),
    heroMock: heroBox === null ? null : {
      top: heroBox.top + window.scrollY,
      bottom: heroBox.bottom + window.scrollY,
    },
    headingEdges: sections.flatMap((section) => {
      const shell = section.querySelector('.shell');
      if (shell === null) {
        return [describe(section) + ' has no .shell'];
      }
      const heading = [...section.querySelectorAll('h1, h2')].find(isShown);
      if (heading === undefined || getComputedStyle(heading).textAlign === 'center') {
        return [];
      }
      const column = section.matches('[data-layout="imageStart"]') ? section.querySelector('.sectionHead') : null;
      const edge =
        column === null
          ? shell.getBoundingClientRect().left + parseFloat(getComputedStyle(shell).paddingLeft)
          : column.getBoundingClientRect().left;
      const left = heading.getBoundingClientRect().left;
      return Math.abs(left - edge) > ${EDGE_TOLERANCE_PX}
        ? [describe(section) + ' heading starts at ' + left.toFixed(1) + ', the shell edge is ' + edge.toFixed(1)]
        : [];
    }),
    alsoLines: shown('.ftAlso').map((node) => ({
      name: node.textContent.slice(0, 24),
      lines: Math.round(node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight)),
    })),
    seeMoreLinks: [...document.querySelectorAll('[data-see-more]')].map((node) => node.getAttribute('href')),
    guideLinks: [...document.querySelectorAll('a[href]')]
      .filter((node) => node.getAttribute('href').startsWith(${JSON.stringify(FEATURE_GUIDE_URL)}) || node.getAttribute('href').startsWith(${JSON.stringify(FEATURE_DOCS_URL)}) || node.getAttribute('href').startsWith(${JSON.stringify(SITE_DOCS_PREFIX)}))
      .map((node) => ({
        href: node.getAttribute('href'),
        isAllowed: node.classList.contains('refLink') || node.closest('footer') !== null,
      })),
    longSentences: [...document.querySelectorAll('.lead, .homeLead, .cardRowCaption')].flatMap((node) =>
      sentences(node.textContent)
        .filter((sentence) => wordCount(sentence) > ${MAX_SENTENCE_WORDS})
        .map((sentence) => wordCount(sentence) + ' words in ' + describe(node) + ': "' + sentence.slice(0, 48) + '"'),
    ),
    copyRepeats,
  };
})()`;
