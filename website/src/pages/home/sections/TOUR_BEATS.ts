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
      width: 4398,
      height: 2430,
      alt: 'The Harborline workspace settings with ledger-core open: its description for the agents, base branch, folder and pinned scripts',
      crop: { x: 0, y: 0, w: 1466, h: 810, bw: 1466 },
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
      width: 2508,
      height: 1608,
      alt: 'The Lead chat of a payout export: a Tester, an Implementer and a Reviewer, all three done',
      crop: { x: 0, y: 0, w: 836, h: 536, bw: 836 },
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
      width: 4398,
      height: 3048,
      alt: 'Models by weight: the heavy, standard and light columns with their Claude, Codex, Cursor and Gemini models, and the Lead and chats models below',
      crop: { x: 0, y: 0, w: 1466, h: 1016, bw: 1466 },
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
      width: 4398,
      height: 2622,
      alt: 'A session report: what was wrong with retried webhooks and what changed',
      crop: { x: 0, y: 0, w: 1466, h: 874, bw: 1466 },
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
      width: 4398,
      height: 2568,
      alt: 'Eight review comments on a pull request, four of them being fixed',
      crop: { x: 0, y: 0, w: 1466, h: 856, bw: 1466 },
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
      width: 4398,
      height: 2616,
      alt: 'The calendar week with the Northwind sync open: transcript saved, report summary and decisions',
      crop: { x: 0, y: 0, w: 1466, h: 872, bw: 1466 },
    },
  },
];
