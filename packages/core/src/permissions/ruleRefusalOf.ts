import type { PermissionDecisionKind, PermissionRulePattern } from '@goodboy/types';

type Params = {
  readonly pattern: PermissionRulePattern;
  readonly decision: PermissionDecisionKind;
};

type WordParams = {
  readonly word: string;
};

const RUNS_ANYTHING: ReadonlySet<string> = new Set([
  'bash',
  'sh',
  'zsh',
  'env',
  'sudo',
  'xargs',
  'eval',
  'exec',
  'nohup',
  'time',
]);

const LIST_BREAKERS: ReadonlyArray<string> = ['(', ')', ',', '\n', '\r'];

const programOf = ({ word }: WordParams): string => {
  const bare = word.replaceAll('"', '').replaceAll("'", '').replaceAll('\\', '');
  return bare.slice(bare.lastIndexOf('/') + 1);
};

export const ruleRefusalOf = ({ pattern, decision }: Params): string | null => {
  const text = pattern.argsMatcher ?? '';
  if (LIST_BREAKERS.some((breaker) => text.includes(breaker))) {
    return "A saved rule can't hold a bracket, a comma or a line break.";
  }
  if (decision !== 'allow' || pattern.tool !== 'Bash' || text === '') {
    return null;
  }
  const word = text.trimStart().split(/[\s:]/, 1)[0] ?? '';
  const program = programOf({ word });
  if (RUNS_ANYTHING.has(program)) {
    return `"${program}" can run any command, so it can't be always allowed.`;
  }
  return word.includes('=')
    ? "A command that starts by setting a variable can't be always allowed."
    : null;
};
