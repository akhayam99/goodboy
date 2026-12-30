import type { ObjectArgKind } from './objectArgKinds';

type Params = {
  readonly kind: ObjectArgKind;
};

const NOUNS: Readonly<Record<ObjectArgKind, string>> = {
  session: 'session',
  project: 'project',
  branch: 'branch',
  pullRequest: 'pull request',
  agent: 'agent',
  workflow: 'workflow',
  meeting: 'meeting',
  reminder: 'reminder',
  script: 'script',
  place: 'place',
  setting: 'setting',
  model: 'model',
  ask: 'request',
  question: 'question',
  lead: 'Lead',
  workspace: 'workspace',
  reviewThread: 'review comment',
  worktree: 'worktree',
  projectBranch: 'branch',
  reportAction: 'meeting action',
  thing: 'one',
  artifact: 'document',
  file: 'file',
  chat: 'chat',
  port: 'port',
  mount: 'branch',
  terminalTab: 'terminal',
  record: 'issue',
  notification: 'notification',
  task: 'task',
  mail: 'mail',
  thread: 'thread',
};

export const kindNounOf = ({ kind }: Params): string => NOUNS[kind];
