import { ASSISTANT_NAME } from '@goodboy/core/voice';

type Params = {
  readonly words: string;
  readonly part: string;
  readonly isWhole: boolean;
};

export const withAssistantPart = ({ words, part, isWhole }: Params): string => {
  const written = part.trim();
  const own = words.trim();
  if (written === '') {
    return own;
  }
  return isWhole || own === ''
    ? `(Written by ${ASSISTANT_NAME})\n\n${written}`
    : `${own}\n\n(Added by ${ASSISTANT_NAME}: ${written})`;
};
