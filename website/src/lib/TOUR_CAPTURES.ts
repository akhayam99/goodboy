import type { CaptureImage } from './CaptureImage';

export const TOUR_CAPTURES = {
  workspace: {
    name: 'workspace',
    width: 4398,
    height: 2430,
    alt: 'The Harborline workspace settings with ledger-core open: its description for the agents, base branch, folder and pinned scripts',
    crop: { x: 0, y: 0, w: 1466, h: 810, bw: 1466 },
  },
  team: {
    name: 'team',
    width: 2508,
    height: 1608,
    alt: 'The Lead chat of a payout export: a Tester, an Implementer and a Reviewer, all three done',
    crop: { x: 0, y: 0, w: 836, h: 536, bw: 836 },
  },
  weight: {
    name: 'weight',
    width: 4398,
    height: 3048,
    alt: 'Models by weight: the heavy, standard and light columns with their Claude, Codex, Cursor and Gemini models, and the Lead and chats models below',
    crop: { x: 0, y: 0, w: 1466, h: 1016, bw: 1466 },
  },
  report: {
    name: 'report',
    width: 4398,
    height: 2622,
    alt: 'A session report: what was wrong with retried webhooks and what changed',
    crop: { x: 0, y: 0, w: 1466, h: 874, bw: 1466 },
  },
  review: {
    name: 'review',
    width: 4398,
    height: 2568,
    alt: 'Eight review comments on a pull request, four of them being fixed',
    crop: { x: 0, y: 0, w: 1466, h: 856, bw: 1466 },
  },
  calendar: {
    name: 'calendar',
    width: 4398,
    height: 2616,
    alt: 'The calendar week with the Northwind sync open: transcript saved, report summary and decisions',
    crop: { x: 0, y: 0, w: 1466, h: 872, bw: 1466 },
  },
} as const satisfies Record<string, CaptureImage>;
