import type { ArgKind } from '../argKind';

type Params = {
  readonly kind: ArgKind;
  readonly keys: ReadonlyArray<string>;
};

const NOUN_KINDS: Readonly<Record<string, ReadonlyArray<ArgKind>>> = {
  pr: ['pullRequest'],
  pull: ['pullRequest'],
  branch: ['branch', 'mount', 'projectBranch', 'pullRequest'],
  ramo: ['branch', 'mount', 'projectBranch'],
  session: ['session'],
  sessione: ['session'],
  sessioni: ['session'],
  agent: ['agent'],
  agente: ['agent'],
  review: ['reviewThread', 'pullRequest'],
  chat: ['chat'],
  terminal: ['terminalTab', 'script'],
  terminale: ['terminalTab', 'script'],
  port: ['port'],
  porta: ['port'],
  notification: ['notification'],
  notifica: ['notification'],
  reminder: ['reminder'],
  promemoria: ['reminder'],
  worktree: ['worktree', 'mount'],
  meeting: ['meeting', 'reportAction'],
  riunione: ['meeting', 'reportAction'],
  workspace: ['workspace'],
  issue: ['record', 'task'],
  task: ['task', 'record'],
};

const ENTITY_KINDS: ReadonlySet<ArgKind> = new Set(Object.values(NOUN_KINDS).flat());

export const isOtherKindNoun = ({ kind, keys }: Params): boolean => {
  if (!ENTITY_KINDS.has(kind)) {
    return false;
  }
  const named = keys.flatMap((key) => {
    const kinds = NOUN_KINDS[key];
    return kinds === undefined ? [] : [kinds];
  });
  return named.length > 0 && named.every((kinds) => !kinds.includes(kind));
};
