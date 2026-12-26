import { isShown } from '../../../shared/lib/findSources/isShown';
import type { FindLine, FindRead, FindSource } from '../../../shared/lib/findSources/types';
import type { ViewFindScope } from '../../../store/slices/search-index/state';
import { findMatchRanges } from './findMatchRanges';
import { findTokens } from './foldText';
import { rangeInElement } from './rangeInElement';
import { textMatches } from './textMatches';

const ROOTS = '[data-find-root]';
const PANEL_ROOTS = '[data-drawer-card] [data-find-root]';

export type FindMatch = {
  readonly range: Range | null;
  readonly line: FindLine | null;
  readonly start: number;
};

export type FindMatches = {
  readonly matches: ReadonlyArray<FindMatch>;
  readonly read: FindRead['kind'];
};

type Params = {
  readonly query: string;
  readonly scope: ViewFindScope;
  readonly source: FindSource | null;
};

type RangeParams = {
  readonly range: Range;
};

type LineMatch = FindMatch & {
  readonly line: FindLine;
  readonly card: Element | null;
};

type LineParams = {
  readonly query: string;
  readonly lines: ReadonlyArray<FindLine>;
  readonly source: FindSource;
};

type BeforeParams = {
  readonly range: Range;
  readonly match: LineMatch;
  readonly root: Element;
};

type MergeParams = {
  readonly ranges: ReadonlyArray<Range>;
  readonly lineMatches: ReadonlyArray<LineMatch>;
  readonly root: Element;
};

const matchOfRange = ({ range }: RangeParams): FindMatch => ({
  range,
  line: null,
  start: range.startOffset,
});

const lineMatchesOf = ({ query, lines, source }: LineParams): ReadonlyArray<LineMatch> => {
  const tokens = findTokens({ text: query });
  const lookup = source.lookup();
  return lines.flatMap((line) => {
    const found = textMatches({ text: line.text, tokens });
    if (found.length === 0) {
      return [];
    }
    const element = lookup.elementOf({ line });
    const card = lookup.cardOf({ line });
    return found.map(({ start, end }) => ({
      line,
      start,
      card,
      range: element === null ? null : rangeInElement({ element, start, end }),
    }));
  });
};

const isBefore = ({ range, match, root }: BeforeParams): boolean => {
  if (match.range !== null) {
    return range.compareBoundaryPoints(Range.START_TO_START, match.range) < 0;
  }
  const node = range.startContainer;
  if (match.card === null && root.contains(node)) {
    return true;
  }
  const place = node.compareDocumentPosition(match.card ?? root);
  return (place & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
};

const mergeMatches = ({ ranges, lineMatches, root }: MergeParams): ReadonlyArray<FindMatch> => {
  const merged: FindMatch[] = [];
  let next = 0;
  for (const match of lineMatches) {
    for (let range = ranges[next]; range !== undefined; range = ranges[next]) {
      if (!isBefore({ range, match, root })) {
        break;
      }
      merged.push(matchOfRange({ range }));
      next += 1;
    }
    merged.push(match);
  }
  return [...merged, ...ranges.slice(next).map((range) => matchOfRange({ range }))];
};

export const collectMatches = ({ query, scope, source }: Params): FindMatches => {
  if (query.trim() === '') {
    return { matches: [], read: 'read' };
  }
  const root = source?.root() ?? null;
  const selector = scope === 'panel' ? PANEL_ROOTS : ROOTS;
  const roots = [...document.querySelectorAll(selector)].filter(
    (element) => scope === 'panel' || (isShown({ element }) && root?.contains(element) !== true),
  );
  if (scope === 'panel' || roots.length > 0 || source === null || root === null) {
    const scopes = scope === 'panel' || roots.length > 0 ? roots : [document.body];
    const ranges = scopes.flatMap((element) => findMatchRanges({ root: element, query }));
    return { matches: ranges.map((range) => matchOfRange({ range })), read: 'read' };
  }
  const found = source.read();
  if (found.kind === 'reading') {
    return { matches: [], read: 'reading' };
  }
  return {
    matches: mergeMatches({
      ranges: findMatchRanges({ root: document.body, query, covered: root }),
      lineMatches: lineMatchesOf({ query, lines: found.lines, source }),
      root,
    }),
    read: found.kind,
  };
};
