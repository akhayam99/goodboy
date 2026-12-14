import { isRecord } from '@goodboy/types/helpers';
import { escapeControlCharsInStrings } from '../providers/shared/escapeControlCharsInStrings';
import { AUTO_BLOCK_OPEN, parseAutoBlock } from './autoBlock';
import { bareBlockSpansOf, type BareBlockSpan } from './bareBlockSpansOf';
import { trailingBareBlockOf } from './trailingBareBlockOf';

type Params = {
  readonly raw: string;
  readonly shown: string;
};

type JsonParams = {
  readonly json: string;
};

type SpanParams = {
  readonly span: BareBlockSpan;
};

type TextParams = {
  readonly text: string;
};

const isLeadReply = ({ json }: JsonParams): boolean => {
  if (parseAutoBlock({ text: json }).kind === 'block') {
    return true;
  }
  const value: unknown = JSON.parse(escapeControlCharsInStrings({ value: json }));
  return isRecord(value) && (Array.isArray(value['steps']) || Array.isArray(value['children']));
};

const isSpanHidden = ({ span }: SpanParams): boolean =>
  span.kind === 'malformed' || isLeadReply({ json: span.json });

type SpansParams = TextParams & {
  readonly isPlanOnly: boolean;
};

const isPlanSpan = ({ span }: SpanParams): boolean => /"action"\s*:\s*"plan"/.test(span.json);

const withoutSpans = ({ text, isPlanOnly }: SpansParams): string =>
  bareBlockSpansOf({ text })
    .filter((span) => (isPlanOnly ? isPlanSpan({ span }) : isSpanHidden({ span })))
    .reduceRight(
      (kept, span) =>
        `${kept.slice(0, span.start).trimEnd()}\n\n${kept.slice(span.end).trimStart()}`.trim(),
      text,
    );

const withoutTrailingBlock = ({ text }: TextParams): string => {
  const block = trailingBareBlockOf({ text });
  if (block === null || (block.json !== null && !isLeadReply({ json: block.json }))) {
    return text;
  }
  return text.slice(0, block.start).trim();
};

export const withoutBareBlockOf = ({ raw, shown }: Params): string =>
  raw.includes(AUTO_BLOCK_OPEN)
    ? withoutSpans({ text: shown, isPlanOnly: true })
    : withoutTrailingBlock({ text: withoutSpans({ text: shown, isPlanOnly: false }) });
