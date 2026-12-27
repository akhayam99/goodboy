import type { SummaryDocument } from '@goodboy/core/context';
import { inlineMarkdownText } from '@goodboy/ui';
import { summaryItems } from './summaryItems';

const BLOCKER = /\b(?:blocked|blocker|cannot|can't)\b|^(?:waiting|stuck)\b/i;
const BLOCKER_LABEL = /^(?:blocked|blocker):[ \t]*/i;

type Params = {
  readonly document: SummaryDocument;
};

export const stateLineOf = ({ document }: Params): string | null => {
  const state = document.blocks.find((block) => block.sectionKey === 'state');
  const lines = summaryItems({ body: state?.body ?? '' })
    .map((item) => inlineMarkdownText({ text: item.split('\n')[0] ?? '' }).trim())
    .filter((line) => line !== '');
  const line = lines.find((candidate) => !BLOCKER.test(candidate)) ?? lines[0];
  return line === undefined ? null : line.replace(BLOCKER_LABEL, '');
};
