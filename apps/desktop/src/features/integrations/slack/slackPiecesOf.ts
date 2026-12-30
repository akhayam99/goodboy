export type SlackPiece = {
  readonly kind: 'words' | 'code';
  readonly text: string;
};

type Params = {
  readonly text: string;
};

const CONTROL_PATTERN = /[\u0000-\u0008]/g;
const FENCE_PATTERN = /```([\s\S]*?)```/;

export const slackPiecesOf = ({ text }: Params): ReadonlyArray<SlackPiece> => {
  const parts = text.replace(CONTROL_PATTERN, '').split(FENCE_PATTERN);
  return parts.flatMap((part, index): ReadonlyArray<SlackPiece> => {
    if (index % 2 === 1) {
      const code = part.replace(/^\n/, '').replace(/\n$/, '');
      return code.trim() === '' ? [] : [{ kind: 'code', text: code }];
    }
    if (part.trim() === '') {
      return [];
    }
    const isAfterCode = index > 0;
    const isBeforeCode = index < parts.length - 1;
    const opened = isAfterCode ? part.replace(/^[ \t]*\n?/, '') : part;
    return [{ kind: 'words', text: isBeforeCode ? opened.trimEnd() : opened }];
  });
};
