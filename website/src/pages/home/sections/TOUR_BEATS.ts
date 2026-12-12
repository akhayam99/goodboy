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
      width: 3024,
      height: 1890,
      alt: 'The Harborline workspace settings with ledger-core open: its description for the agents, base branch, folder and pinned scripts',
      crop: { x: 404, y: 300, w: 560, h: 600, bw: 1512 },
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
      width: 3024,
      height: 1890,
      alt: 'A Tester, an Implementer and a Reviewer finished the payout export',
      crop: { x: 76, y: 60, w: 740, h: 430, bw: 1512 },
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
      width: 3024,
      height: 1890,
      alt: 'Models by weight: heavy, standard and light, each with its Claude and Codex models',
      crop: { x: 400, y: 492, w: 322, h: 340, bw: 1512 },
    },
  },
  {
    id: 'report',
    title: 'Every session ends with a report',
    rest: 'that says what changed and why',
    lead: 'When the agents finish, the session report says what was done, why, and what changed.',
    href: `${FEATURES}#running`,
    about: 'session reports',
    capture: {
      name: 'report',
      width: 3024,
      height: 1890,
      alt: 'A session report: retried webhooks no longer double credit',
      crop: { x: 478, y: 140, w: 780, h: 440, bw: 1512 },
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
      width: 3024,
      height: 1890,
      alt: 'Eight review comments on pull request 318, four already fixed',
      crop: { x: 1110, y: 40, w: 402, h: 560, bw: 1512 },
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
      width: 3024,
      height: 1890,
      alt: 'The calendar week with the Northwind sync open: transcript saved, report summary and decisions',
      crop: { x: 1110, y: 40, w: 402, h: 560, bw: 1512 },
    },
  },
];
