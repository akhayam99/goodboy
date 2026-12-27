import { ASSISTANT_NAME } from '@goodboy/core/voice';

type Params = {
  readonly text: string;
};

type MessageAuthor = {
  readonly isAssistant: boolean;
  readonly words: string;
  readonly added: string | null;
};

const WRITTEN = `(Written by ${ASSISTANT_NAME})\n\n`;
const ADDED = `\n\n(Added by ${ASSISTANT_NAME}: `;

export const messageAuthorOf = ({ text }: Params): MessageAuthor => {
  if (text.startsWith(WRITTEN)) {
    return { isAssistant: true, words: text.slice(WRITTEN.length), added: null };
  }
  const at = text.lastIndexOf(ADDED);
  if (at <= 0 || !text.endsWith(')')) {
    return { isAssistant: false, words: text, added: null };
  }
  return {
    isAssistant: false,
    words: text.slice(0, at),
    added: text.slice(at + ADDED.length, -1),
  };
};
