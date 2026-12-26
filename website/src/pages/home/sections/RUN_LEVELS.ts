import type { Level } from './Level';

export const LEVEL_MOMENTS = [
  'Agents that only read',
  'Agents that write',
  'The plan',
  'Pushing the branch',
  'Unclear points',
  'Releases and deploys',
] as const;

export const RUN_LEVELS: readonly Level[] = [
  {
    name: 'Asks often',
    text: 'It stops before the plan, before each agent and before each push.',
    answers: ['ask', 'ask', 'ask', 'ask', 'ask', 'you'],
  },
  {
    name: 'Asks before risky steps',
    text: 'Agents that only read start by themselves. The rest waits for you.',
    answers: ['go', 'ask', 'ask', 'ask', 'ask', 'you'],
  },
  {
    name: 'Works on its own',
    text: 'You approve the plan, then it builds and pushes its branch.',
    answers: ['go', 'go', 'ask', 'go', 'unsure', 'you'],
  },
  {
    name: 'Asks only when unclear',
    text: 'It approves its own plan and stops when it needs a decision from you.',
    answers: ['go', 'go', 'go', 'go', 'unsure', 'you'],
  },
  {
    name: 'Free to act',
    text: 'It asks you nothing inside the goal, and it closes the work too.',
    answers: ['go', 'go', 'go', 'go', 'go', 'you'],
  },
];
