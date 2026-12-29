import { UNTRUSTED_HEAD, UNTRUSTED_RULE } from './untrustedFrame';

export type FramedPart =
  | { readonly kind: 'plain'; readonly text: string }
  | {
      readonly kind: 'framed';
      readonly text: string;
      readonly raw: string;
      readonly missingFence: string | null;
    };

type Params = {
  readonly text: string;
};

type LineParams = {
  readonly line: string | undefined;
};

const OPENING = /^(`{3,})text$/;

const isHead = ({ line = '' }: LineParams): boolean =>
  line.startsWith(UNTRUSTED_HEAD) && line.endsWith(UNTRUSTED_RULE);

const fenceOf = ({ line = '' }: LineParams): string | null => OPENING.exec(line)?.[1] ?? null;

export const framedPartsOf = ({ text }: Params): ReadonlyArray<FramedPart> => {
  const lines = text.split('\n');
  const parts: FramedPart[] = [];
  let plain: string[] = [];
  const flush = (): void => {
    if (plain.length > 0) {
      parts.push({ kind: 'plain', text: plain.join('\n') });
    }
    plain = [];
  };
  let index = 0;
  while (index < lines.length) {
    const fence = isHead({ line: lines[index] }) ? fenceOf({ line: lines[index + 1] }) : null;
    if (fence === null) {
      plain.push(lines[index] ?? '');
      index += 1;
      continue;
    }
    const end = lines.indexOf(fence, index + 2);
    const stop = end === -1 ? lines.length : end;
    flush();
    parts.push({
      kind: 'framed',
      text: lines.slice(index + 2, stop).join('\n'),
      raw: lines.slice(index, stop + 1).join('\n'),
      missingFence: end === -1 ? fence : null,
    });
    index = stop + 1;
  }
  flush();
  return parts;
};
