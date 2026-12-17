const CODE_RE = /```[\s\S]*?(?:```|$)|`[^`\n]*`/g;
const SLOT_RE = /(\d+)/g;
const SLOT_OPEN = '';
const SLOT_CLOSE = '';

type TextParams = {
  readonly text: string;
};

type Params = TextParams & {
  readonly apply: (params: TextParams) => string;
};

export const withCodeMasked = ({ text, apply }: Params): string => {
  if (!text.includes('`')) {
    return apply({ text });
  }
  const spans: string[] = [];
  const masked = text.replace(CODE_RE, (span) => {
    spans.push(span);
    return `${SLOT_OPEN}${spans.length - 1}${SLOT_CLOSE}`;
  });
  return apply({ text: masked }).replace(
    SLOT_RE,
    (_slot, index: string) => spans[Number(index)] ?? '',
  );
};
