import type { CaptureImage } from './CaptureImage';

export const TOUR_CAPTURES = {
  workspace: {
    name: 'workspace',
    width: 2848,
    height: 2128,
    alt: 'The session Stop retried webhooks posting a second credit with two projects mounted: payments-api with pull request #318 in review and #311 merged, and notify-relay with #57 running its checks',
    crop: { x: 0, y: 0, w: 712, h: 532, bw: 712 },
  },
  team: {
    name: 'team',
    width: 3320,
    height: 2824,
    alt: 'The Lead chat of a payout export: a Tester, an Implementer and a Reviewer, all three done',
    crop: { x: 0, y: 0, w: 830, h: 706, bw: 830 },
  },
  weight: {
    name: 'weight',
    width: 4398,
    height: 3048,
    alt: 'Models by weight: the heavy, standard and light columns with their Claude, Codex, Cursor and Gemini models, and the Lead and chats models below',
    crop: { x: 228, y: 147, w: 358, h: 516, bw: 1466 },
  },
  report: {
    name: 'report',
    width: 2696,
    height: 2880,
    alt: 'A session report: what was wrong with retried webhooks and where it came from',
    crop: { x: 0, y: 0, w: 674, h: 560, bw: 674 },
  },
  review: {
    name: 'review',
    width: 1936,
    height: 3376,
    alt: 'A review comment open in a drawer: kenji-w asks to cap the retries on a 429, and the proposed change to metrics.ts and retryPolicy.ts',
    crop: { x: 0, y: 0, w: 484, h: 620, bw: 484 },
  },
  calendar: {
    name: 'calendar',
    width: 4398,
    height: 2616,
    alt: 'The calendar week with the Northwind sync open beside it: transcript saved, report summary, decisions and actions',
    crop: { x: 952, y: 22, w: 434, h: 600, bw: 1466 },
  },
} as const satisfies Record<string, CaptureImage>;
