import type { RunStep } from './RunStep';

export const RUN_STEPS: readonly RunStep[] = [
  {
    id: 'goal',
    title: 'You give the goal',
    text: 'It can be an issue, a failing check or a sentence.',
    nodes: ['you', 'lead'],
    path: 'M154 54L206 54',
    mark: { x: 180, y: 54 },
  },
  {
    id: 'step',
    title: 'The Lead picks the next step',
    text: 'It can send a Scout to find the cause, for example.',
    nodes: ['lead', 'goodboy'],
    path: 'M286 112L286 188',
    mark: { x: 286, y: 150 },
  },
  {
    id: 'check',
    title: 'Goodboy checks it and starts an agent',
    text: 'It picks the model and writes a short brief.',
    nodes: ['goodboy', 'agents'],
    path: 'M454 250L512 250',
    mark: { x: 483, y: 250 },
  },
  {
    id: 'work',
    title: 'The agent works on the task branch',
    text: "Your own files don't change.",
    nodes: ['agents'],
    path: 'M512 336L454 336',
    mark: { x: 483, y: 336 },
  },
  {
    id: 'report',
    title: 'Goodboy reads what changed',
    text: 'It runs your checks and reports to the Lead.',
    nodes: ['goodboy', 'lead'],
    path: 'M374 188L374 112',
    mark: { x: 374, y: 150 },
  },
  {
    id: 'online',
    title: 'The branch goes online',
    text: 'This happens if you say so, or if your level allows it.',
    nodes: ['goodboy', 'branch'],
    path: 'M206 326L154 326',
    mark: { x: 180, y: 326 },
  },
];
