import { SITE } from '../../../lib/site';
import type { TourBeat } from './TourBeat';

const FEATURES = SITE.features;

export const TOUR_BEATS: readonly TourBeat[] = [
  {
    id: 'workspace',
    title: 'One workspace holds all your repos',
    rest: 'and one session can work across them',
    lead: 'A workspace holds one repo or a folder of several. Star the ones you use most and switch from the sidebar.',
    href: `${FEATURES}#context`,
    about: 'workspaces',
    capture: {
      name: 'workspace',
      width: 5274,
      height: 3300,
      alt: 'The Harborline workspace settings with ledger-core open: its description for the agents, base branch, folder and pinned scripts',
      crop: { x: 623, y: 205, w: 780, h: 500, bw: 1758 },
    },
  },
  {
    id: 'team',
    title: 'The Lead splits each task',
    rest: 'and runs a team of agents on it',
    lead: 'Each task gets a plan and parallel agents, each in its own git worktree: one builds, one tests, one reviews.',
    href: `${FEATURES}#agents`,
    about: 'the Lead and its agents',
    capture: {
      name: 'team',
      width: 5274,
      height: 3300,
      alt: 'A Tester, an Implementer and a Reviewer finished the payout export',
      crop: { x: 368, y: 115, w: 700, h: 520, bw: 1758 },
    },
  },
  {
    id: 'weight',
    title: 'The Lead weighs every step',
    rest: 'and sends it to the model that fits',
    lead: 'Hard design goes to heavy models and small edits to light ones, so your plan lasts longer.',
    href: `${FEATURES}#providers`,
    about: 'models by weight',
    capture: {
      name: 'weight',
      width: 5274,
      height: 3300,
      alt: 'Models by weight: the heavy column with its Claude, Codex, Cursor and Gemini models',
      crop: { x: 628, y: 215, w: 360, h: 380, bw: 1758 },
    },
  },
  {
    id: 'report',
    title: 'Every session ends with a report',
    rest: 'that says what changed and why',
    lead: 'When the agents finish, the session report says what was done, why, and what changed.',
    href: `${FEATURES}#tools`,
    about: 'session reports',
    capture: {
      name: 'report',
      width: 5274,
      height: 3300,
      alt: 'A session report: what was wrong with retried webhooks and what changed',
      crop: { x: 708, y: 195, w: 780, h: 440, bw: 1758 },
    },
  },
  {
    id: 'review',
    title: 'The agents answer every review comment',
    rest: 'with a fix in the same pull request',
    lead: 'Each comment shows its proposed change, and the reply goes back to the pull request when you post it.',
    href: `${FEATURES}#review`,
    about: 'review',
    capture: {
      name: 'review',
      width: 5274,
      height: 3300,
      alt: 'Eight review comments on a pull request, four of them being fixed',
      crop: { x: 513, y: 195, w: 620, h: 440, bw: 1758 },
    },
  },
  {
    id: 'meetings',
    title: 'Meetings turn into transcripts',
    rest: 'and a report you can act on',
    lead: 'Every call in your calendar keeps its transcript, and Goodboy writes the report you ask for.',
    href: `${FEATURES}#running`,
    about: 'meetings and reports',
    capture: {
      name: 'calendar',
      width: 5274,
      height: 3300,
      alt: 'The calendar week with the Northwind sync open: transcript saved, report summary and decisions',
      crop: { x: 1228, y: 100, w: 395, h: 560, bw: 1758 },
    },
  },
];
