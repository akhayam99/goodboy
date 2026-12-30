import type { PermissionDecisionKind, PermissionRulePattern } from '@goodboy/types';
import { commandToolOf } from './commandToolOf';
import { isPlainPowerShell } from './isPlainPowerShell';
import { ownToolTokenOf } from './ownToolTokenOf';
import { programNamesOf } from './programNamesOf';

type Params = {
  readonly pattern: PermissionRulePattern;
  readonly decision: PermissionDecisionKind;
  readonly isWindows?: boolean;
};

type WordParams = {
  readonly word: string;
};

type SystemWordParams = WordParams & {
  readonly isWindows: boolean;
};

type TextParams = {
  readonly text: string;
};

type SystemTextParams = TextParams & {
  readonly isWindows: boolean;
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

const RUNS_ANYTHING_ON_WINDOWS: ReadonlySet<string> = new Set([
  ...RUNS_ANYTHING,
  'source',
  '.',
  'powershell',
  'pwsh',
  'cmd',
  'wsl',
  'wscript',
  'cscript',
  'mshta',
  'rundll32',
  'regsvr32',
  'msiexec',
  'forfiles',
  'runas',
  'schtasks',
  'wmic',
  'psexec',
  'conhost',
  'wt',
  'mintty',
  'winpty',
  'iex',
  'invoke-expression',
  'start',
  'saps',
  'start-process',
  'icm',
  'invoke-command',
  'ii',
  'invoke-item',
  'dash',
  'ash',
  'git-bash',
  'git-cmd',
  'busybox',
  'command',
  'builtin',
  'call',
  'explorer',
  'pcalua',
]);

const LIST_BREAKERS: ReadonlyArray<string> = ['(', ')', ',', '\n', '\r'];

const HIDDEN_ACTS: ReadonlyArray<string> = ['$', '`', '<', '>', '&', '|', ';'];

const QUOTES: ReadonlyArray<string> = ['"', "'"];

const DRIVE_START = /^["']?[a-z]:[\\/]/i;

const programWordOf = ({ text, isWindows }: SystemTextParams): string => {
  const start = text.trimStart();
  const from = isWindows && DRIVE_START.test(start) ? start.indexOf(':') + 1 : 0;
  const end = start.slice(from).search(/[\s:]/);
  return end === -1 ? start : start.slice(0, from + end);
};

const programOf = ({ word }: WordParams): string => {
  const bare = word.replaceAll('"', '').replaceAll("'", '').replaceAll('\\', '');
  return bare.slice(bare.lastIndexOf('/') + 1);
};

const runnerIn = ({ word, isWindows }: SystemWordParams): string | undefined =>
  isWindows
    ? programNamesOf({ word }).find((name) => RUNS_ANYTHING_ON_WINDOWS.has(name))
    : [programOf({ word })].find((name) => RUNS_ANYTHING.has(name));

const hasOpenQuote = ({ word }: WordParams): boolean =>
  QUOTES.some((quote) => word.split(quote).length % 2 === 0);

const hasHiddenAct = ({ text }: TextParams): boolean => {
  const own = ownToolTokenOf({ command: text, isWindows: true }) ?? '';
  const words = text.trimStart().slice(own.length);
  return HIDDEN_ACTS.some((act) => words.includes(act));
};

export const ruleRefusalOf = ({ pattern, decision, isWindows = false }: Params): string | null => {
  const text = pattern.argsMatcher ?? '';
  if (LIST_BREAKERS.some((breaker) => text.includes(breaker))) {
    return "A saved rule can't hold a bracket, a comma or a line break.";
  }
  const tool = commandToolOf({ toolName: pattern.tool, isWindows });
  if (decision !== 'allow' || tool === null || text === '') {
    return null;
  }
  const word = programWordOf({ text, isWindows });
  const runner = runnerIn({ word, isWindows });
  if (runner !== undefined) {
    return `"${runner}" can run any command, so it can't be always allowed.`;
  }
  if (isWindows && hasOpenQuote({ word })) {
    return "A program with a space in its path can't be always allowed.";
  }
  if (word.includes('=')) {
    return "A command that starts by setting a variable can't be always allowed.";
  }
  if (!isWindows) {
    return null;
  }
  const isHidden =
    tool.shell === 'powershell' ? !isPlainPowerShell({ command: text }) : hasHiddenAct({ text });
  return isHidden
    ? "A command with a variable, a chain or a redirect in it can't be always allowed."
    : null;
};
