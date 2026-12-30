import { toolArgOf } from './toolArgOf';
import type { VoiceTool } from './voiceTool';

const SESSION_STATES = ['needsYou', 'running', 'review', 'building', 'done'];
const TASK_STATES = ['open', 'done', 'all'];

type LookParams = Pick<VoiceTool, 'name' | 'description'> &
  Partial<Pick<VoiceTool, 'args' | 'isUntrusted'>>;

const look = ({ name, description, args = [], isUntrusted = false }: LookParams): VoiceTool => ({
  name,
  description,
  access: 'look',
  isUntrusted,
  args,
});

const SESSION_ARG = toolArgOf({
  name: 'session',
  shape: 'object',
  kind: 'session',
  isOptional: true,
});
const MEETING_ARG = toolArgOf({ name: 'meeting', shape: 'object', kind: 'meeting' });
const RANGE_ARG = toolArgOf({
  name: 'range',
  shape: 'choice',
  choices: ['today', 'yesterday', 'week', 'month'],
  isOptional: true,
});
const PR_ARG = toolArgOf({ name: 'pullRequest', shape: 'object', kind: 'pullRequest' });

export const LOOK_TOOLS: ReadonlyArray<VoiceTool> = [
  look({
    name: 'look.tools',
    description: 'Find more do tools.',
    args: [toolArgOf({ name: 'query', shape: 'text' })],
  }),
  look({
    name: 'look.screen',
    description: 'Where the developer is: place, session in front, dock panels, field in focus.',
  }),
  look({
    name: 'look.sessions',
    description: 'Sessions, newest first, at most 12, by state or project.',
    args: [
      toolArgOf({ name: 'stage', shape: 'choice', choices: SESSION_STATES, isOptional: true }),
      toolArgOf({ name: 'project', shape: 'text', isOptional: true }),
    ],
  }),
  look({
    name: 'look.session',
    description:
      'One session, else the one on screen: stage, Lead, agents, branches, scripts, cost, task, pull request, checks, next step.',
    args: [SESSION_ARG],
  }),
  look({
    name: 'look.pullRequest',
    description: 'One pull request: description, every check, review state, mergeable, age.',
    args: [PR_ARG],
  }),
  look({
    name: 'look.board',
    description: 'The board: cards in each column.',
  }),
  look({
    name: 'look.tasks',
    description:
      'Tasks, issues and errors of every tracker. Alone: the open ones assigned to them.',
    args: [
      toolArgOf({ name: 'query', shape: 'text', isOptional: true }),
      toolArgOf({ name: 'gloss', shape: 'text', isOptional: true }),
      toolArgOf({ name: 'tracker', shape: 'text', isOptional: true }),
      toolArgOf({ name: 'project', shape: 'text', isOptional: true }),
      toolArgOf({ name: 'state', shape: 'choice', choices: TASK_STATES, isOptional: true }),
      toolArgOf({ name: 'whose', shape: 'choice', choices: ['mine', 'all'], isOptional: true }),
    ],
    isUntrusted: true,
  }),
  look({
    name: 'look.task',
    description: 'One of them: text, person, comments; of an error how often and where in code.',
    args: [toolArgOf({ name: 'task', shape: 'object', kind: 'record' })],
    isUntrusted: true,
  }),
  look({
    name: 'look.calendar',
    description: 'Calendar events of a range.',
    args: [
      toolArgOf({
        name: 'range',
        shape: 'choice',
        choices: ['today', 'tomorrow', 'week'],
        isOptional: true,
      }),
    ],
  }),
  look({
    name: 'look.settings',
    description: 'Settings with choices: current and allowed values.',
  }),
  look({
    name: 'look.watches',
    description: 'Open watches: what each waits for, does then, when it ends.',
  }),
  look({
    name: 'look.terminals',
    description:
      'Open terminal tabs: name, owner, which is in front, free, busy or waiting for input.',
  }),
  look({
    name: 'look.projects',
    description: 'Each project: its branch, how far behind main, uncommitted changes, sessions.',
  }),
  look({
    name: 'look.guide',
    description:
      'How Goodboy works, from its guide, for a few English words. The only source for what the app can do and where something is.',
    args: [toolArgOf({ name: 'query', shape: 'text' })],
  }),
  look({
    name: 'look.ports',
    description: 'Ports in use here: process, kind, project, session.',
  }),
  look({
    name: 'look.workflows',
    description: 'The saved workflows: count, names.',
  }),
  look({
    name: 'look.usage',
    description: 'Plan usage of each provider (tokens, quota) and when it resets.',
  }),
  look({
    name: 'look.storage',
    description: 'Free disk space and what Goodboy uses.',
  }),
  look({
    name: 'look.checkLog',
    description: 'The log of one failing check.',
    args: [PR_ARG, toolArgOf({ name: 'check', shape: 'text' })],
    isUntrusted: true,
  }),
  look({
    name: 'look.terminal',
    description:
      'The latest lines of a terminal tab, else the one in front, and the question it waits on.',
    args: [
      toolArgOf({ name: 'terminalTab', shape: 'object', kind: 'terminalTab', isOptional: true }),
    ],
    isUntrusted: true,
  }),
  look({
    name: 'look.transcript',
    description: 'The latest turns of an agent transcript.',
    args: [toolArgOf({ name: 'agent', shape: 'object', kind: 'agent' })],
    isUntrusted: true,
  }),
  look({
    name: 'look.page',
    description: 'The text of the open browser page.',
    isUntrusted: true,
  }),
  look({
    name: 'look.diff',
    description: 'Changed files of a session, or the hunks of one file.',
    args: [SESSION_ARG, toolArgOf({ name: 'file', shape: 'text', isOptional: true })],
    isUntrusted: true,
  }),
  look({
    name: 'look.mails',
    description:
      'Their mail: what needs them, or with a query the last 30 days by sender or words.',
    args: [toolArgOf({ name: 'query', shape: 'text', isOptional: true })],
    isUntrusted: true,
  }),
  look({
    name: 'look.mail',
    description: 'One of them. Answer it with mail.draftReply.',
    args: [toolArgOf({ name: 'mail', shape: 'object', kind: 'mail' })],
    isUntrusted: true,
  }),
  look({
    name: 'look.meetings',
    description: 'Their recorded meetings, newest first.',
    args: [toolArgOf({ name: 'query', shape: 'text', isOptional: true }), RANGE_ARG],
    isUntrusted: true,
  }),
  look({
    name: 'look.report',
    description: 'The report of a meeting.',
    args: [
      MEETING_ARG,
      toolArgOf({
        name: 'part',
        shape: 'choice',
        choices: ['summary', 'decisions', 'actions', 'questions', 'all'],
      }),
    ],
    isUntrusted: true,
  }),
  look({
    name: 'look.said',
    description: 'What was said, by speaker.',
    args: [
      MEETING_ARG,
      toolArgOf({ name: 'query', shape: 'text' }),
      toolArgOf({ name: 'why', shape: 'choice', choices: ['whoSaid', 'notInReport'] }),
    ],
    isUntrusted: true,
  }),
  look({
    name: 'look.threads',
    description: 'Slack threads of public channels they follow. named: who named them.',
    args: [
      toolArgOf({ name: 'query', shape: 'text', isOptional: true }),
      toolArgOf({ name: 'channel', shape: 'text', isOptional: true }),
      toolArgOf({
        name: 'show',
        shape: 'choice',
        choices: ['waiting', 'named'],
        isOptional: true,
      }),
      RANGE_ARG,
    ],
    isUntrusted: true,
  }),
  look({
    name: 'look.thread',
    description: 'One of them. Answer it with team.draftReply.',
    args: [toolArgOf({ name: 'thread', shape: 'object', kind: 'thread' })],
    isUntrusted: true,
  }),
];
