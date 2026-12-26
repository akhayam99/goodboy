import { inlineMarkdownText } from '@goodboy/ui';

type Params = {
  readonly text: string;
};

export const flatGoalOf = ({ text }: Params): string =>
  inlineMarkdownText({ text }).replace(/\s+/g, ' ').trim();
