import { posix } from 'node:path';
import { linksOf } from './docPages.mjs';

const STARTS = ['AGENTS.md', 'docs/README.md'];
const DOOR_BY_FOLDER = new Map([
  ['packages/ui/design', 'packages/ui/DESIGN-SYSTEM.md'],
  ['docs/features', 'docs/owners.md'],
]);

export const doorOf = ({ path, pages }) => {
  const folder = posix.dirname(path);
  if (DOOR_BY_FOLDER.has(folder)) {
    return DOOR_BY_FOLDER.get(folder);
  }
  if (!folder.startsWith('docs/')) {
    return null;
  }
  return pages.has(`${folder}.md`) ? `${folder}.md` : 'docs/README.md';
};

const reachedFrom = ({ starts, targetsByPage }) => {
  const reached = new Set();
  const waiting = [...starts];
  while (waiting.length > 0) {
    const page = waiting.pop();
    if (reached.has(page) || !targetsByPage.has(page)) {
      continue;
    }
    reached.add(page);
    waiting.push(...targetsByPage.get(page));
  }
  return reached;
};

export const unreachedLines = ({ pages }) => {
  const targetsByPage = new Map(
    [...pages].map(([path, text]) => [
      path,
      new Set(linksOf({ path, text }).map(({ target }) => target)),
    ]),
  );
  const reached = reachedFrom({ starts: STARTS, targetsByPage });
  return [...pages.keys()].flatMap((path) => {
    const door = doorOf({ path, pages });
    if (door !== null && targetsByPage.get(door)?.has(path) !== true) {
      return [`${path}:1 ${door} is the door of its folder and has no link to it: add one there`];
    }
    return reached.has(path)
      ? []
      : [
          `${path}:1 no link leads here from ${STARTS.join(' or ')}: link it from the page before it`,
        ];
  });
};
