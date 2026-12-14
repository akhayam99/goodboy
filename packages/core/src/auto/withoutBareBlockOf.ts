import { isRecord } from '@goodboy/types/helpers';
import { escapeControlCharsInStrings } from '../providers/shared/escapeControlCharsInStrings';
import { AUTO_BLOCK_OPEN, parseAutoBlock } from './autoBlock';
import { bareBlockSpansOf, type BareBlockSpan } from './bareBlockSpansOf';

type Params = {
  readonly raw: string;
  readonly shown: string;
};

type SpanParams = {
  readonly span: BareBlockSpan;
};

const PLAN_RE = /"action"\s*:\s*"plan"/;
const LINE_START_RE = /(?:^|\n)[ \t]*$/;

const isLeadReply = ({ span }: SpanParams): boolean => {
  const { json } = span;
  if (parseAutoBlock({ text: json }).kind === 'block') {
    return true;
  }
  const value: unknown = JSON.parse(escapeControlCharsInStrings({ value: json }));
  return isRecord(value) && (Array.isArray(value['steps']) || Array.isArray(value['children']));
};

const isHidden = ({ span }: SpanParams): boolean => span.kind !== 'json' || isLeadReply({ span });

export const withoutBareBlockOf = ({ raw, shown }: Params): string => {
  const isMarked = raw.includes(AUTO_BLOCK_OPEN);
  return bareBlockSpansOf({ text: shown })
    .filter((span) =>
      isMarked
        ? PLAN_RE.test(span.json) && LINE_START_RE.test(shown.slice(0, span.start))
        : isHidden({ span }),
    )
    .reduceRight(
      (kept, span) =>
        `${kept.slice(0, span.start).trimEnd()}\n\n${kept.slice(span.end).trimStart()}`.trim(),
      shown,
    );
};
