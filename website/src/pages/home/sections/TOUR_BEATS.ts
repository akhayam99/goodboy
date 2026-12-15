import { SITE } from '../../../lib/site';
import { TOUR_CAPTURES } from '../../../lib/TOUR_CAPTURES';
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
    capture: TOUR_CAPTURES.workspace,
  },
  {
    id: 'team',
    title: 'The Lead splits each task',
    rest: 'and runs a team of agents on it',
    lead: 'Each task gets a plan and parallel agents, each in its own git worktree: one builds, one tests, one reviews.',
    href: `${FEATURES}#agents`,
    about: 'the Lead and its agents',
    capture: TOUR_CAPTURES.team,
  },
  {
    id: 'weight',
    title: 'The Lead weighs every step',
    rest: 'and sends it to the model that fits',
    lead: 'Hard design goes to heavy models and small edits to light ones, so your plan lasts longer.',
    href: `${FEATURES}#providers`,
    about: 'models by weight',
    capture: TOUR_CAPTURES.weight,
  },
  {
    id: 'report',
    title: 'Every session ends with a report',
    rest: 'that says what changed and why',
    lead: 'When the agents finish, the session report says what was done, why, and what changed.',
    href: `${FEATURES}#tools`,
    about: 'session reports',
    capture: TOUR_CAPTURES.report,
  },
  {
    id: 'review',
    title: 'The agents answer every review comment',
    rest: 'with a fix in the same pull request',
    lead: 'Each comment shows its proposed change, and the reply goes back to the pull request when you post it.',
    href: `${FEATURES}#review`,
    about: 'review',
    capture: TOUR_CAPTURES.review,
  },
  {
    id: 'meetings',
    title: 'Meetings turn into transcripts',
    rest: 'and a report you can act on',
    lead: 'Every call in your calendar keeps its transcript, and Goodboy writes the report you ask for.',
    href: `${FEATURES}#running`,
    about: 'meetings and reports',
    capture: TOUR_CAPTURES.calendar,
  },
];
