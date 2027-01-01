import { canonicalizeMarkers } from './canonicalizeMarkers';
import { findMarkerClose } from './findMarkerClose';
import { MARKER_NAMES } from './markerNames';
import { withoutOutcome } from './withoutOutcome';

const BLOCK_MARKER_ALT = MARKER_NAMES.block.join('|');
const SELF_MARKER_ALT = [
  ...MARKER_NAMES.self,
  ...MARKER_NAMES.colon.map((name) => `${name}:`),
].join('|');

const MARKER_ATTRS = '(?:\\s(?:"[^"]{0,2000}"|[^<>"]|<(?!<)){0,4000})?';
const MARKER_OPEN = `<<(?:(?:${BLOCK_MARKER_ALT})${MARKER_ATTRS}>>|ctx-question${MARKER_ATTRS}>>?)`;
const CONTROL_BLOCK_STRIP_RE = new RegExp(
  `${MARKER_OPEN}[\\s\\S]*?<<\\/(?:${BLOCK_MARKER_ALT})>>`,
  'g',
);
const CONTROL_STRAY_TAG_RE = new RegExp(
  `<<\\/(?:${BLOCK_MARKER_ALT})>>|<<(?:(?:ctx-decision|ctx-resolved)${MARKER_ATTRS}>>|ctx-question${MARKER_ATTRS}>>?)`,
  'g',
);
const CONTROL_SELF_OPEN_RE = new RegExp(`<<(?:${SELF_MARKER_ALT})\\s`, 'g');
const CONTROL_OPEN_TAIL_RE = new RegExp(`${MARKER_OPEN}[\\s\\S]*$`);
const CONTROL_PARTIAL_TAIL_RE = /<<?\/?[a-z-]*:?(?:\s[^>]*)?$/;
const UNSUMMARIZED_STEP_OUTPUT_RE = /\[unsummarized step output(?:, [a-z ]+)?\][ \t]*\n?/g;

type SelfParams = {
  readonly text: string;
};

const stripSelfMarkers = ({ text }: SelfParams): string => {
  CONTROL_SELF_OPEN_RE.lastIndex = 0;
  let out = '';
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = CONTROL_SELF_OPEN_RE.exec(text)) !== null) {
    const closeStart = findMarkerClose({ text, from: match.index + match[0].length });
    if (closeStart === -1) {
      break;
    }
    out += text.slice(cursor, match.index);
    cursor = closeStart + 2;
    CONTROL_SELF_OPEN_RE.lastIndex = cursor;
  }
  return out + text.slice(cursor);
};

type StripParams = {
  readonly text: string;
};

export const stripUnmaskedMarkers = ({ text: rawText }: StripParams): string => {
  const text = canonicalizeMarkers({ text: rawText });
  CONTROL_BLOCK_STRIP_RE.lastIndex = 0;
  CONTROL_STRAY_TAG_RE.lastIndex = 0;
  const stripped = withoutOutcome({
    text: stripSelfMarkers({ text: text.replace(CONTROL_BLOCK_STRIP_RE, '') }),
  })
    .replace(UNSUMMARIZED_STEP_OUTPUT_RE, '')
    .replace(CONTROL_OPEN_TAIL_RE, '')
    .replace(CONTROL_STRAY_TAG_RE, '');
  const cut = stripped.lastIndexOf('>') + 1;
  const kept = stripped.slice(0, cut) + stripped.slice(cut).replace(CONTROL_PARTIAL_TAIL_RE, '');
  return kept.replace(/\n{3,}/g, '\n\n').trim();
};
