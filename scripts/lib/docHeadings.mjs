import { collectAnchors } from '../check-feature-anchors.mjs';
import { linksOf } from './docPages.mjs';

const MESSAGE_LINK = /([A-Za-z0-9_@][A-Za-z0-9_.@-]*(?:\/[A-Za-z0-9_.@-]+)*\.md)#([A-Za-z0-9_-]+)/g;
const PROSE_POINTER = /([A-Za-z0-9_./@-]+\.md), ?(?:[A-Z][a-z]|rule \d|['"`])/g;

const anchorReaderOf = ({ pages }) => {
  const anchorsByPage = new Map();
  return ({ page }) => {
    if (!anchorsByPage.has(page)) {
      anchorsByPage.set(page, collectAnchors({ markdown: pages.get(page) }));
    }
    return anchorsByPage.get(page);
  };
};

export const deadHeadingLines = ({ pages }) => {
  const anchorsOf = anchorReaderOf({ pages });
  return [...pages].flatMap(([path, text]) =>
    linksOf({ path, text })
      .filter(({ target, heading }) => heading !== undefined && pages.has(target))
      .filter(({ target, heading }) => !anchorsOf({ page: target }).has(heading))
      .map(
        ({ number, target, heading }) =>
          `${path}:${number} ${target}#${heading} is no heading of that page: link to the heading that holds the fact now`,
      ),
  );
};

const headingMissOf = ({ page, heading, pages, anchorsOf }) => {
  if (!pages.has(page)) {
    return `${page} is no page: write its path from the root of the repository`;
  }
  if (!anchorsOf({ page }).has(heading)) {
    return `${page}#${heading} is no heading of that page: name the heading that holds the rule now`;
  }
  return null;
};

const messageMisses = ({ line, pages, anchorsOf }) => [
  ...[...line.matchAll(MESSAGE_LINK)]
    .map(([, page, heading]) => headingMissOf({ page, heading, pages, anchorsOf }))
    .filter((miss) => miss !== null),
  ...[...line.matchAll(PROSE_POINTER)].map(
    ([, page]) => `${page} has its heading in words: write path/from/root.md#heading`,
  ),
];

export const deadMessageLines = ({ pages, sources }) => {
  const anchorsOf = anchorReaderOf({ pages });
  return [...sources].flatMap(([path, text]) =>
    text
      .split('\n')
      .flatMap((line, index) =>
        messageMisses({ line, pages, anchorsOf }).map((miss) => `${path}:${index + 1} ${miss}`),
      ),
  );
};
