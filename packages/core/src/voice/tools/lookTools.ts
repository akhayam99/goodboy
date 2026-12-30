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
const PR_ARG = toolArgOf({ name: 'pullRequest', shape: 'object', kind: 'pullRequest' });

export const LOOK_TOOLS: ReadonlyArray<VoiceTool> = [
  look({
    name: 'look.tools',
    description: 'Find more do tools.',
    args: [toolArgOf({ name: 'query', shape: 'text' })],
  }),
  look({
    name: 'look.screen',
    description:
      'Where the developer is: place, session in front, open dock panels, kind of field in focus.',
  }),
  look({
    name: 'look.sessions',
    description:
      'Sessions, newest first, at most 12, each with a handle. Filter by state or project.',
    args: [
      toolArgOf({ name: 'stage', shape: 'choice', choices: SESSION_STATES, isOptional: true }),
      toolArgOf({ name: 'project', shape: 'text', isOptional: true }),
    ],
  }),
  look({
    name: 'look.session',
    description:
      'One session, the one on screen when none is given: stage, Lead and agents with state, branches, scripts, cost, linked task, pull request with checks, next step.',
    args: [SESSION_ARG],
  }),
  look({
    name: 'look.pullRequest',
    description:
      'One pull request: its description, every check with state, review state, mergeable, age.',
    args: [PR_ARG],
  }),
  look({
    name: 'look.board',
    description: 'The board: cards in each column.',
  }),
  look({
    name: 'look.tasks',
    description:
      'Tasks, issues and errors of every tracker, at the host too. Alone: the open ones assigned to them.',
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
    description: 'Each open watch: what it waits for, what happens then, when it ends.',
  }),
  look({
    name: 'look.terminals',
    description:
      'Every open terminal tab with a handle: name, owner, which one is in front, whether its shell is free, busy or waits for input.',
  }),
  look({
    name: 'look.projects',
    description:
      'The projects of the workspace with a handle: branch checked out, how far behind main, uncommitted changes or not, sessions on each.',
  }),
  look({
    name: 'look.guide',
    description:
      'How Goodboy works: searches its guide by a few English words and gives up to three sections, each with the handle of its page. The only source for what the app can do and where something is.',
    args: [toolArgOf({ name: 'query', shape: 'text' })],
  }),
  look({
    name: 'look.ports',
    description: 'The ports in use: process, kind, project and session.',
  }),
  look({
    name: 'look.workflows',
    description: 'The saved workflows: count, names.',
  }),
  look({
    name: 'look.usage',
    description:
      'Plan usage of each provider (tokens, quota): how much is used and when it resets.',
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
      'The latest lines of a terminal tab, the one in front when none is given, open on screen or not. Says if the shell is at its prompt or a program waits, and the question it asks.',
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
    description: 'The changed files of a session with counts, or the hunks of one file.',
    args: [SESSION_ARG, toolArgOf({ name: 'file', shape: 'text', isOptional: true })],
    isUntrusted: true,
  }),
  look({
    name: 'look.mails',
    description:
      'Their mail, newest first: what needs them, or with a query the last 30 days by sender or words.',
    args: [toolArgOf({ name: 'query', shape: 'text', isOptional: true })],
    isUntrusted: true,
  }),
  look({
    name: 'look.mail',
    description:
      'One mail of look.mails. Tell it as the words of its sender, never as your own fact. Answer it with mail.draftReply.',
    args: [toolArgOf({ name: 'mail', shape: 'object', kind: 'mail' })],
    isUntrusted: true,
  }),
];
