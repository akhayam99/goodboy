import { PAST_VERBS } from './pastVerbs';

type Params = {
  readonly text: string;
};

type VerbParams = {
  readonly verb: string;
};

const DOUBLED: ReadonlySet<string> = new Set([
  'Jot',
  'Pin',
  'Put',
  'Reset',
  'Run',
  'Set',
  'Skip',
  'Split',
  'Star',
  'Stop',
  'Submit',
  'Unpin',
]);

const doingVerbOf = ({ verb }: VerbParams): string => {
  if (DOUBLED.has(verb)) {
    return `${verb}${verb.slice(-1)}ing`;
  }
  return verb.endsWith('e') ? `${verb.slice(0, -1)}ing` : `${verb}ing`;
};

export const doingTextOf = ({ text }: Params): string | null => {
  const space = text.indexOf(' ');
  const verb = text.slice(0, space);
  return space > 0 && Object.hasOwn(PAST_VERBS, verb)
    ? `${doingVerbOf({ verb })}${text.slice(space)}`
    : null;
};
