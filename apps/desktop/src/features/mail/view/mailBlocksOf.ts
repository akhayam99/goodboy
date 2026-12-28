import type { MailTextSpan } from '@goodboy/types';
import { mailFlatOf } from './mailFlatOf';
import type { MailBlock, MailBlockKind, MailFlat, MailRun } from './mailProseTypes';

type Params = {
  readonly text: string;
  readonly spans: ReadonlyArray<MailTextSpan> | null;
  readonly isCut: boolean;
};

type Piece = {
  readonly kind: MailBlockKind;
  readonly mark: string;
  readonly from: number;
  readonly to: number;
};

type FlatParams = { readonly flat: MailFlat };

type PiecesParams = FlatParams & { readonly isFormatted: boolean };

type RunsParams = FlatParams & { readonly pieces: ReadonlyArray<Piece> };

const RULE = /^\s*(?:[-=_*~#\u2500\u2501]\s?){3,}$/;
const ITEM = /^\s{0,8}([-*\u2022\u00B7\u2023\u25E6]|\d{1,2}[.)])\s+(?=\S)/;
const FORMATTED_ITEM = /^\s{0,8}([-*\u2022\u00B7\u2023\u25E6]|\d{1,5}[.)])\s+(?=\S)/;
const LONE_MARK = /^\s*[-\u2022]\s*$/;
const ORDERED = /^\d/;
const INDENTED = /^\s{2,}/;
const MAX_TITLE = 160;
const BULLET = '\u2022';

const blockPiecesOf = ({ flat, isFormatted }: PiecesParams): ReadonlyArray<Piece> => {
  const itemPattern = isFormatted ? FORMATTED_ITEM : ITEM;
  const pieces: Array<Piece> = [];
  const titles = flat.titles.filter(({ from, to }) => to > from && to - from <= MAX_TITLE);
  let isOpen = false;
  let isItemNext = false;
  let start = 0;
  let titleIndex = 0;
  for (const line of flat.text.split('\n')) {
    const from = start;
    const to = from + line.trimEnd().length;
    start = from + line.length + 1;
    while ((titles[titleIndex]?.to ?? Infinity) <= from) {
      titleIndex += 1;
    }
    if (line.trim() === '') {
      isOpen = false;
      continue;
    }
    if (LONE_MARK.test(line)) {
      isItemNext = true;
      isOpen = false;
      continue;
    }
    if (RULE.test(line)) {
      isOpen = false;
      continue;
    }
    const last = pieces.at(-1);
    const title = titles[titleIndex];
    if (title !== undefined && title.from <= from && to <= title.to) {
      if (isOpen && last?.kind === 'title' && last.from >= title.from) {
        pieces[pieces.length - 1] = { ...last, to };
        continue;
      }
      pieces.push({ kind: 'title', mark: '', from, to });
      isOpen = true;
      isItemNext = false;
      continue;
    }
    const item = itemPattern.exec(line);
    if (item !== null || isItemNext) {
      const mark = item?.[1] ?? BULLET;
      pieces.push({
        kind: 'item',
        mark: ORDERED.test(mark) ? mark : BULLET,
        from: from + (item?.[0].length ?? 0),
        to,
      });
      isOpen = true;
      isItemNext = false;
      continue;
    }
    const isContinued =
      isOpen && (last?.kind === 'paragraph' || (last?.kind === 'item' && INDENTED.test(line)));
    if (last !== undefined && isContinued) {
      pieces[pieces.length - 1] = { ...last, to };
      continue;
    }
    pieces.push({ kind: 'paragraph', mark: '', from, to });
    isOpen = true;
  }
  return pieces;
};

const blocksFrom = ({ flat, pieces }: RunsParams): ReadonlyArray<MailBlock> => {
  let linkIndex = 0;
  return pieces.map(({ kind, mark, from, to }): MailBlock => {
    const runs: Array<MailRun> = [];
    let cursor = from;
    while ((flat.links[linkIndex]?.to ?? Infinity) <= from) {
      linkIndex += 1;
    }
    for (let link = flat.links[linkIndex]; link !== undefined && link.from < to;) {
      if (link.from > cursor) {
        runs.push({ text: flat.text.slice(cursor, link.from), link: null, linkId: null });
      }
      runs.push({
        text: flat.text.slice(Math.max(link.from, from), Math.min(link.to, to)),
        link: { address: link.address, words: link.words },
        linkId: link.id,
      });
      cursor = link.to;
      linkIndex += 1;
      link = flat.links[linkIndex];
    }
    if (cursor < to) {
      runs.push({ text: flat.text.slice(cursor, to), link: null, linkId: null });
    }
    return { kind, mark, runs };
  });
};

export const mailBlocksOf = ({ text, spans, isCut }: Params): ReadonlyArray<MailBlock> => {
  const flat = mailFlatOf({ text, spans, isCut });
  return blocksFrom({ flat, pieces: blockPiecesOf({ flat, isFormatted: spans !== null }) });
};
