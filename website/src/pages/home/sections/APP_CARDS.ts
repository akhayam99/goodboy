import { SITE } from '../../../lib/site';
import type { AppCard } from './AppCard';

const FEATURES = SITE.features;
const CROP = { x: 0, y: 0, w: 588, h: 353, bw: 588 };

export const APP_CARDS: readonly AppCard[] = [
  {
    id: 'plans',
    title: 'Plans',
    text: 'The Lead writes the steps, and you approve them or ask for a change.',
    href: `${FEATURES}#tools`,
    capture: {
      name: 'app-plan',
      width: 1550,
      height: 930,
      alt: 'A plan with four steps and the button Approve and build',
      crop: CROP,
    },
  },
  {
    id: 'review',
    title: 'Changes',
    text: 'Comment on a line, and an agent prepares the fix right under your comment.',
    href: `${FEATURES}#review`,
    capture: {
      name: 'app-changes',
      width: 1475,
      height: 885,
      alt: 'A comment on a changed line with the fix ready below it',
      crop: CROP,
    },
    guide: { label: 'Fixing pull request review comments with AI', href: SITE.guides.review },
  },
  {
    id: 'pull-requests',
    title: 'Pull requests',
    text: 'Checks, reviewers and comments are on one page. Goodboy can merge when the checks pass.',
    href: `${FEATURES}#review`,
    capture: {
      name: 'app-pr',
      width: 1550,
      height: 930,
      alt: 'A pull request waiting for its checks, approved by one reviewer',
      crop: CROP,
    },
  },
  {
    id: 'tasks',
    title: 'Tasks',
    text: 'Issues, errors and threads from your tools are in one list. Start from any of them.',
    href: `${FEATURES}#tools`,
    capture: {
      name: 'app-tasks',
      width: 1400,
      height: 840,
      alt: 'Issues from Linear and GitHub in one list',
      crop: CROP,
    },
  },
  {
    id: 'voice',
    title: 'Voice control',
    text: 'Say what you want done, and Goodboy answers in your language. It asks before it merges or deletes.',
    href: `${FEATURES}#running`,
    capture: {
      name: 'app-voice',
      width: 850,
      height: 510,
      alt: 'One spoken sentence split into three steps: one done, one running, one waiting',
      crop: CROP,
    },
  },
  {
    id: 'browser',
    title: 'Browser',
    text: 'Open your app beside the work, and lend the tab to an agent that has to try it.',
    href: `${FEATURES}#agents`,
    capture: {
      name: 'app-browser',
      width: 1350,
      height: 810,
      alt: 'A Scout types in a checkout page inside Goodboy',
      crop: CROP,
    },
  },
  {
    id: 'board',
    title: 'Board',
    text: 'See every task by stage, and find the ones that wait for you.',
    href: `${FEATURES}#running`,
    capture: {
      name: 'app-board',
      width: 1550,
      height: 930,
      alt: 'The board with sessions in the stages Open, Running and In review',
      crop: CROP,
    },
  },
  {
    id: 'meetings',
    title: 'Calendar and meetings',
    text: 'Every call keeps its notes and transcript, and Goodboy writes the report you ask for.',
    href: `${FEATURES}#running`,
    capture: {
      name: 'app-calendar',
      width: 1337,
      height: 801,
      alt: 'The report of a meeting, with a summary, next to the calendar',
      crop: CROP,
    },
  },
];
