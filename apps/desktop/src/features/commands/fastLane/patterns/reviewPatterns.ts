import type { FastEntry } from '../fastTypes';

export const REVIEW_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'reviewComment.reply',
    phrases: {
      it: ['rispondi al commento su {thread}'],
      en: ['reply to the comment on {thread}'],
    },
  },
  {
    commandId: 'reviewComment.skip',
    phrases: {
      it: ['salta il commento su {thread}'],
      en: ['skip the comment on {thread}'],
    },
  },
  {
    commandId: 'reviewComment.draft',
    phrases: {
      it: ['sistema il commento su {thread}'],
      en: ['fix the comment on {thread}'],
    },
  },
  {
    commandId: 'reviewComment.openInDiff',
    phrases: {
      it: ['apri il commento su {thread}'],
      en: ['open the comment on {thread}'],
    },
  },
  {
    commandId: 'review.push',
    phrases: {
      it: ['pusha le risposte della review di {session}'],
      en: ['push the review replies of {session}'],
    },
  },
];
