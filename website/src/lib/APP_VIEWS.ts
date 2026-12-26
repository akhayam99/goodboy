import type { CaptureImage } from './CaptureImage';

type AppView = {
  readonly id: string;
  readonly label: string;
  readonly capture: CaptureImage;
};

const WINDOW = { width: 3200, height: 2000 };

export const APP_VIEWS = [
  {
    id: 'agents',
    label: 'Agents',
    capture: {
      name: 'view-agents',
      ...WINDOW,
      alt: 'A run in Goodboy: the Planner is done, plan 2 is approved, and an Implementer and a Scout work while a Tester waits for the build',
      crop: { x: 384, y: 44, w: 736, h: 569, bw: 1280 },
    },
  },
  {
    id: 'plan',
    label: 'Plan',
    capture: {
      name: 'view-plan',
      ...WINDOW,
      alt: 'The Lead asks to approve a plan of four steps, with the button Approve and build',
      crop: { x: 380, y: 44, w: 560, h: 433, bw: 1280 },
    },
  },
  {
    id: 'changes',
    label: 'Changes',
    capture: {
      name: 'view-changes',
      ...WINDOW,
      alt: 'The changes of a branch: a comment on line 26 of applyWebhook.ts, with the fix ready below it',
      crop: { x: 534, y: 44, w: 560, h: 433, bw: 1280 },
    },
  },
  {
    id: 'pr',
    label: 'Pull request',
    capture: {
      name: 'view-pr',
      ...WINDOW,
      alt: 'A pull request waiting for its checks, approved by a reviewer, with the button Merge when checks pass',
      crop: { x: 270, y: 44, w: 560, h: 433, bw: 1280 },
    },
  },
  {
    id: 'board',
    label: 'Board',
    capture: {
      name: 'view-board',
      ...WINDOW,
      alt: 'The board with sessions by stage: Open, Running, In review and Done, two of them waiting for an answer',
      crop: { x: 244, y: 40, w: 560, h: 433, bw: 1280 },
    },
  },
  {
    id: 'tasks',
    label: 'Tasks',
    capture: {
      name: 'view-tasks',
      ...WINDOW,
      alt: 'Tasks: issues from Linear, GitHub and Jira, Sentry errors and a Slack thread in one list',
      crop: { x: 244, y: 40, w: 560, h: 433, bw: 1280 },
    },
  },
  {
    id: 'browser',
    label: 'Browser',
    capture: {
      name: 'view-browser',
      ...WINDOW,
      alt: 'The browser inside Goodboy: a Scout types a customer name in a checkout page',
      crop: { x: 552, y: 32, w: 520, h: 402, bw: 1280 },
    },
  },
  {
    id: 'voice',
    label: 'Voice',
    capture: {
      name: 'view-voice',
      ...WINDOW,
      alt: 'A spoken request split into three steps: the board is filtered, a merge is running and an archive waits',
      crop: { x: 552, y: 32, w: 520, h: 402, bw: 1280 },
    },
  },
  {
    id: 'calendar',
    label: 'Calendar',
    capture: {
      name: 'view-calendar',
      width: 3240,
      height: 2025,
      alt: 'A week of meetings with the report of one call beside it: summary, decisions and actions',
      crop: { x: 1024, y: 40, w: 412, h: 318, bw: 1440 },
    },
  },
] as const satisfies readonly AppView[];
