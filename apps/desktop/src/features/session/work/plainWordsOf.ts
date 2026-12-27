import { inlineMarkdownText } from '@goodboy/ui';

type Params = {
  readonly text: string;
};

export const plainWordsOf = ({ text }: Params): string =>
  inlineMarkdownText({ text, shouldStripUnmatchedMarkers: true }).replace(/\s+/g, ' ').trim();
