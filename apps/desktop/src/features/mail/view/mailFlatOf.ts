import type { MailTextSpan } from '@goodboy/types';
import { MAIL_END_WORDS } from './mailEndWords';
import type { MailFlat, MailFlatLink, MailFlatTitle } from './mailProseTypes';
import { shortAddressOf } from './shortAddressOf';
import { unwrappedTextOf } from './unwrappedTextOf';
import { webAddressOf } from './webAddressOf';

type Params = {
  readonly text: string;
  readonly spans: ReadonlyArray<MailTextSpan> | null;
  readonly isCut: boolean;
};

type Anchor = {
  readonly at: number;
  readonly flat: number;
  readonly size: number;
};

type RangeParams = {
  readonly from: number;
  readonly to: number;
};

type SpanParams = { readonly span: MailTextSpan };

type PlaceParams = { readonly at: number };

type AddressParams = { readonly text: string };

type WriteParams = PlaceParams & AddressParams;

type LineParams = PlaceParams & {
  readonly address: string;
  readonly words: string;
};

type LinkParams = PlaceParams & {
  readonly address: string;
  readonly words: string | null;
  readonly shown: string;
  readonly id?: number;
};

const ADDRESS = /([(<[]\s{0,4})?(https?:\/\/[^\s<>"')\]]+)(\s{0,4}[)>\]])?/gi;
const AFTER_ADDRESS = /[.,;:!?*_\u2026]+$/;
const LINE_LEAD = /^\s*(?:(?:[-*\u2022\u00B7\u2023>]|\d{1,2}[.)])\s+)*/;
const LINE_END = /^[ \t]*(?:\n|$)/;
const OPEN_WORDS = /[.:;,]$/;
const BRACKETED = /^\s*\((.*)\)$/s;
const MAX_LINE_WORDS = 80;
const MAX_LINK_LINES = 12;
const TAIL = 200;
const PICTURE = 'Image link';

const sameAddressKeyOf = ({ text }: AddressParams): string => text.replace(/\/+$/, '');

export const mailFlatOf = ({ text, spans, isCut }: Params): MailFlat => {
  const source = spans === null ? unwrappedTextOf({ text }) : text;
  const linkSpans = (spans ?? []).filter((span) => span.kind === 'link');
  const links: Array<MailFlatLink> = [];
  const anchors: Array<Anchor> = [];
  let flat = '';

  const addressOf = ({ span }: SpanParams): string => {
    const tail = source.slice(span.to, span.end);
    return tail === '' ? source.slice(span.from, span.to) : (BRACKETED.exec(tail)?.[1] ?? '');
  };

  const hasWordedLink = linkSpans.some((span) => {
    const words = source.slice(span.from, span.to);
    return (
      words.trim() !== '' &&
      !Object.values(MAIL_END_WORDS).some((pattern) => pattern.test(words)) &&
      webAddressOf({ text: addressOf({ span }) }) !== null
    );
  });

  const write = ({ at, text: written }: WriteParams): void => {
    anchors.push({ at, flat: flat.length, size: written.length });
    flat += written;
  };

  const writeLink = ({ at, address, words, shown, id = links.length }: LinkParams): void => {
    const from = flat.length;
    write({ at, text: shown });
    links.push({ from, to: flat.length, address, words, id });
  };

  const writeLinkLines = ({ at, address, words }: LineParams): void => {
    const lines = words.split('\n');
    const pressed = lines
      .flatMap((line, index) => (line.trim() === '' ? [] : [index]))
      .slice(0, MAX_LINK_LINES);
    const id = links.length;
    let start = at;
    for (const [index, line] of lines.entries()) {
      if (index > 0) {
        write({ at: start - 1, text: '\n' });
      }
      if (pressed.includes(index)) {
        writeLink({ at: start, address, words, shown: line, id });
      }
      if (!pressed.includes(index)) {
        write({ at: start, text: line });
      }
      start += line.length + 1;
    }
  };

  const hasTakenLine = ({ address }: Pick<LinkParams, 'address'>): boolean => {
    const tail = flat.slice(-TAIL);
    const kept = tail.trimEnd();
    if (tail.slice(kept.length).split('\n').length > 2) {
      return false;
    }
    const line = kept.slice(kept.lastIndexOf('\n') + 1);
    const words = line.slice(LINE_LEAD.exec(line)?.[0].length ?? 0);
    const to = flat.length - (tail.length - kept.length);
    const from = to - words.length;
    const isFree = (links.at(-1)?.to ?? 0) <= from;
    const isShort = words !== '' && words.length <= MAX_LINE_WORDS;
    if (!isShort || !isFree || OPEN_WORDS.test(words)) {
      return false;
    }
    flat = flat.slice(0, to);
    links.push({ from, to, address, words, id: links.length });
    return true;
  };

  const writePlain = ({ from, to }: RangeParams): void => {
    const segment = source.slice(from, to);
    let cursor = 0;
    for (const found of segment.matchAll(ADDRESS)) {
      const [whole, open = '', raw = '', close = ''] = found;
      const end = found.index + whole.length;
      const isBracketed = open !== '' && close !== '';
      const extra = isBracketed ? '' : (AFTER_ADDRESS.exec(raw)?.[0] ?? '');
      const address = raw.slice(0, raw.length - extra.length);
      const isWhole = !isCut || from + end < source.length;
      const isLink = isWhole && webAddressOf({ text: address }) !== null;
      write({ at: from + cursor, text: segment.slice(cursor, found.index) });
      cursor = end;
      const isLineOwner =
        isLink && isBracketed && spans === null && LINE_END.test(segment.slice(end, end + TAIL));
      if (isLineOwner && hasTakenLine({ address })) {
        continue;
      }
      const at = from + found.index;
      const shown = shortAddressOf({ address });
      if (!isBracketed) {
        write({ at, text: open });
      }
      if (isLink) {
        writeLink({ at, address, words: null, shown });
      }
      if (!isLink) {
        write({ at, text: shown });
      }
      if (!isBracketed) {
        write({ at, text: `${extra}${close}` });
      }
    }
    write({ at: from + cursor, text: segment.slice(cursor) });
  };

  const drawnPictures = new Set<string>();

  const writePicture = ({ at, address }: Pick<LinkParams, 'at' | 'address'>): void => {
    const next = source.slice(at).match(/\)(.?)/s)?.[1] ?? '';
    if (!hasWordedLink && !drawnPictures.has(address) && webAddressOf({ text: address }) !== null) {
      drawnPictures.add(address);
      writeLink({ at, address, words: PICTURE, shown: PICTURE });
      return;
    }
    if (flat.endsWith(' ') && next.trim() === '') {
      flat = flat.slice(0, -1);
    }
  };

  let cursor = 0;
  for (const span of linkSpans) {
    if (span.from < cursor) {
      continue;
    }
    writePlain({ from: cursor, to: span.from });
    cursor = span.end;
    const words = source.slice(span.from, span.to);
    const address = addressOf({ span });
    if (words.trim() === '') {
      writePicture({ at: span.from, address });
      continue;
    }
    if (webAddressOf({ text: address }) === null) {
      write({ at: span.from, text: words });
      continue;
    }
    const isAddress = webAddressOf({ text: words }) !== null && !/\s/.test(words);
    const isSame =
      isAddress && sameAddressKeyOf({ text: words }) === sameAddressKeyOf({ text: address });
    if (!isAddress) {
      writeLinkLines({ at: span.from, address, words });
      continue;
    }
    writeLink({
      at: span.from,
      address,
      words: isSame ? null : words,
      shown: shortAddressOf({ address: words }),
    });
  }
  writePlain({ from: cursor, to: source.length });

  const latest = [...anchors].reverse();
  const flatAt = ({ at }: PlaceParams): number => {
    const anchor = latest.find((candidate) => candidate.at <= at);
    return anchor === undefined ? 0 : anchor.flat + Math.min(at - anchor.at, anchor.size);
  };
  const titles = (spans ?? [])
    .filter((span) => span.kind === 'title')
    .map((span): MailFlatTitle => ({
      from: flatAt({ at: span.from }),
      to: flatAt({ at: span.to }),
    }));
  return { text: flat, links, titles };
};
