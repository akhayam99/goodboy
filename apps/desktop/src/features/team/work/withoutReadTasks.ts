import type { TeamChatTurn } from './teamChatTypes';

type Params = {
  readonly text: string;
  readonly turns: ReadonlyArray<Pick<TeamChatTurn, 'sources'>>;
};

type KeyParams = { readonly key: string };

const TASK_SOURCE = 'task:';
const KEY = /^(?:[\p{L}\p{N}_./-]*#|\p{L}[\p{L}\p{N}_]*-)\d+$/u;
const SIGN = /[./-]/g;

const taskKeyPatternOf = ({ key }: KeyParams): RegExp =>
  new RegExp(
    `(?<![\\p{L}\\p{N}_#./-])${key.replace(SIGN, '[$&]')}(?![\\p{L}\\p{N}_-]|[.,:/]\\d)`,
    'giu',
  );

export const withoutReadTasks = ({ text, turns }: Params): string =>
  turns
    .flatMap(({ sources }) => sources)
    .filter(({ key, read }) => key.startsWith(TASK_SOURCE) && read !== 'none')
    .map(({ label }) => label.split(' ')[0] ?? '')
    .filter((key) => KEY.test(key))
    .flatMap((key) => (key.includes('#') ? [key, key.slice(key.indexOf('#'))] : [key]))
    .reduce((left, key) => left.replace(taskKeyPatternOf({ key }), ' '), text);
