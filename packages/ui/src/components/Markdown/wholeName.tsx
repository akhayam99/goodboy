import type { ReactNode } from 'react';

const LONGEST_WHOLE_NAME = 40;

type Params = {
  readonly text: string;
};

const isHyphenatedName = ({ text }: Params): boolean =>
  text.length <= LONGEST_WHOLE_NAME && text.includes('-') && !/\s/.test(text);

export const wholeName = ({ text }: Params): ReactNode =>
  isHyphenatedName({ text }) ? <span className="whitespace-nowrap">{text}</span> : text;
