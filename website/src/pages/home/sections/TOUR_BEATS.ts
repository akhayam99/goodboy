import { SITE } from '../../../lib/site';
import { TOUR_CAPTURES } from '../../../lib/TOUR_CAPTURES';
import type { TourBeat } from './TourBeat';

const FEATURES = SITE.features;

export const TOUR_BEATS: readonly TourBeat[] = [
  {
    id: 'workspace',
    title: 'One workspace holds all your repos',
    rest: 'and one session can work across them',
    lead: 'One session mounts the repos its task needs. Each gets its own branch and pull request, and you see where each one stands.',
    href: `${FEATURES}#context`,
    about: 'workspaces',
    capture: TOUR_CAPTURES.workspace,
    layout: 'imageEnd',
  },
  {
    id: 'team',
    title: 'The Lead splits each task',
    rest: 'and runs a team of agents on it',
    lead: 'Each task gets a plan and a team of agents: one builds, one tests, one reviews. They work on a branch of their own, so your checkout stays untouched.',
    href: `${FEATURES}#agents`,
    about: 'the Lead and its agents',
    guide: { label: 'How to run coding agents in parallel', href: SITE.guides.parallel },
    capture: TOUR_CAPTURES.team,
    layout: 'imageStart',
  },
  {
    id: 'weight',
    title: 'The Lead weighs every step',
    rest: 'and sends it to the model that fits',
    lead: 'Hard design goes to heavy models and small edits to light ones, so your plan lasts longer.',
    href: `${FEATURES}#providers`,
    about: 'models by weight',
    guide: { label: 'How to control coding agent costs', href: SITE.guides.costs },
    capture: TOUR_CAPTURES.weight,
    layout: 'bleedEnd',
    hasDownload: true,
  },
  {
    id: 'report',
    title: 'Every session ends with a report',
    rest: 'that says what changed and why',
    lead: 'When the agents finish, the session report says what was done, why, and what changed.',
    href: `${FEATURES}#tools`,
    about: 'session reports',
    capture: TOUR_CAPTURES.report,
    layout: 'imageEnd',
  },
  {
    id: 'review',
    title: 'The agents answer every review comment',
    rest: 'with a fix in the same pull request',
    lead: 'Each comment shows its proposed change, and the reply goes back to the pull request when you post it.',
    href: `${FEATURES}#review`,
    about: 'review',
    guide: { label: 'Fixing pull request review comments with AI', href: SITE.guides.review },
    capture: TOUR_CAPTURES.review,
    layout: 'imageStart',
  },
  {
    id: 'meetings',
    title: 'Meetings turn into transcripts',
    rest: 'and a report you can act on',
    lead: 'Every call in your calendar keeps its transcript, and Goodboy writes the report you ask for.',
    href: `${FEATURES}#running`,
    about: 'meetings and reports',
    capture: TOUR_CAPTURES.calendar,
    layout: 'bleedStart',
  },
];
