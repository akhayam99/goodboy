import { findTokens } from './foldText';
import { textMatches } from './textMatches';

const SKIPPED = 'script, style, noscript, [data-find-skip]';
const COVERED_LINE = '[data-find-line]';
const COVERED_FILE = '[data-find-file]';

type Params = {
  readonly root: Element;
  readonly query: string;
  readonly covered?: Element | null;
};

type NodeParams = {
  readonly root: Element;
  readonly covered: Element | null;
};

type CoveredParams = {
  readonly element: Element;
  readonly covered: Element | null;
};

const isCovered = ({ element, covered }: CoveredParams): boolean =>
  covered !== null &&
  (element.closest(COVERED_FILE) !== null ||
    (element.closest(COVERED_LINE) !== null && covered.contains(element)));

const textNodes = ({ root, covered }: NodeParams): ReadonlyArray<Text> => {
  const nodes: Text[] = [];
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (
      node instanceof Text &&
      parent !== null &&
      parent.closest(SKIPPED) === null &&
      !isCovered({ element: parent, covered })
    ) {
      nodes.push(node);
    }
  }
  return nodes;
};

export const findMatchRanges = ({ root, query, covered = null }: Params): ReadonlyArray<Range> => {
  const tokens = findTokens({ text: query });
  if (tokens.length === 0) {
    return [];
  }
  const ranges: Range[] = [];
  for (const node of textNodes({ root, covered })) {
    for (const { start, end } of textMatches({ text: node.data, tokens })) {
      const range = root.ownerDocument.createRange();
      range.setStart(node, start);
      range.setEnd(node, end);
      ranges.push(range);
    }
  }
  return ranges.sort((a, b) => a.compareBoundaryPoints(Range.START_TO_START, b));
};
