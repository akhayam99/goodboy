import { inlineMarkdownText } from '@goodboy/ui';

type Params = {
  readonly text: string;
};

type TokenParams = {
  readonly token: string;
};

export type AnswerPart = Readonly<{
  kind: 'text' | 'code';
  text: string;
}>;

const COMMIT_ID = /^(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}$/;
const ADDRESS = /^https?:\/\/\S/;
const PATH_PART = /^[\w@.-]*$/;
const PATH_SIGN = /[\d._-]/;
const OPENING = '("\'[';
const CLOSING = ')"\'],;:!?.';
const SHOWN_CHARS = 32;
const SHORT_ID_CHARS = 7;

const isPath = ({ token }: TokenParams): boolean => {
  const parts = token.split('/');
  return (
    parts.length > 1 &&
    parts.every((part) => PATH_PART.test(part)) &&
    (parts.length > 2 || parts.some((part) => PATH_SIGN.test(part)))
  );
};

const isCode = ({ token }: TokenParams): boolean =>
  COMMIT_ID.test(token) || ADDRESS.test(token) || isPath({ token });

const shortCodeOf = ({ token }: TokenParams): string => {
  if (COMMIT_ID.test(token)) {
    return token.slice(0, SHORT_ID_CHARS);
  }
  if (token.length <= SHOWN_CHARS) {
    return token;
  }
  const name = isPath({ token })
    ? (token
        .split('/')
        .filter((part) => part !== '')
        .at(-1) ?? token)
    : token;
  return name.length <= SHOWN_CHARS ? name : `${name.slice(0, SHOWN_CHARS)}...`;
};

const tokenPartsOf = ({ token }: TokenParams): ReadonlyArray<AnswerPart> => {
  let start = 0;
  let end = token.length;
  while (start < end && OPENING.includes(token.charAt(start))) {
    start += 1;
  }
  while (end > start && CLOSING.includes(token.charAt(end - 1))) {
    end -= 1;
  }
  const core = token.slice(start, end);
  return isCode({ token: core })
    ? [
        { kind: 'text', text: token.slice(0, start) },
        { kind: 'code', text: shortCodeOf({ token: core }) },
        { kind: 'text', text: token.slice(end) },
      ]
    : [{ kind: 'text', text: token }];
};

const wordPartsOf = ({ text }: Params): ReadonlyArray<AnswerPart> =>
  inlineMarkdownText({ text, shouldStripUnmatchedMarkers: true })
    .split(/(\s+)/)
    .flatMap((token) => tokenPartsOf({ token }));

export const answerPartsOf = ({ text }: Params): ReadonlyArray<AnswerPart> => {
  const parts = text
    .split('`')
    .flatMap((piece, index): ReadonlyArray<AnswerPart> =>
      index % 2 === 1
        ? [{ kind: 'code', text: shortCodeOf({ token: piece.trim() }) }]
        : wordPartsOf({ text: piece }),
    );
  const joined: Array<AnswerPart> = [];
  for (const part of parts) {
    const last = joined.at(-1);
    if (part.text === '') {
      continue;
    }
    if (last?.kind === 'text' && part.kind === 'text') {
      joined[joined.length - 1] = { kind: 'text', text: `${last.text}${part.text}` };
      continue;
    }
    joined.push(part);
  }
  return joined.map((part) => ({ ...part, text: part.text.replace(/\s+/g, ' ') }));
};
