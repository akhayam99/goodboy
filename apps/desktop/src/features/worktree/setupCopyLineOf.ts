import { countNoun } from '../../shared/utils/countNoun';
import type { CarryOutcome } from './carryOutcome';

type Params = {
  readonly label: string;
  readonly outcomes: ReadonlyArray<CarryOutcome>;
};

type StatusParams = Pick<Params, 'outcomes'> & {
  readonly status: CarryOutcome['status'];
};

type NamesParams = {
  readonly paths: ReadonlyArray<string>;
};

const MAX_NAMES = 3;

const LIST = new Intl.ListFormat('en', { type: 'conjunction' });

const REASONS = [
  { status: 'skipped-missing', text: 'Not in the main checkout' },
  { status: 'skipped-not-ignored', text: 'Not ignored by git' },
  { status: 'skipped-large', text: 'Too large to copy' },
  { status: 'skipped-unsafe', text: 'Not safe to copy' },
] as const satisfies ReadonlyArray<{
  readonly status: CarryOutcome['status'];
  readonly text: string;
}>;

const pathsOf = ({ outcomes, status }: StatusParams): ReadonlyArray<string> =>
  outcomes.filter((outcome) => outcome.status === status).map((outcome) => outcome.path);

const shownNamesOf = ({ paths }: NamesParams): string => {
  if (paths.length <= MAX_NAMES) {
    return LIST.format(paths);
  }
  const shown = paths.slice(0, MAX_NAMES - 1);
  return LIST.format([...shown, `${paths.length - shown.length} more`]);
};

export const setupCopyLineOf = ({ label, outcomes }: Params): string => {
  const copied = pathsOf({ outcomes, status: 'copied' });
  const present = pathsOf({ outcomes, status: 'skipped-exists' }).length;
  const skipped = REASONS.flatMap(({ status, text }) => {
    const paths = pathsOf({ outcomes, status });
    return paths.length === 0 ? [] : [`${text}: ${shownNamesOf({ paths })}.`];
  });
  const keptOut = outcomes.flatMap((outcome) => outcome.keptOut);
  return [
    copied.length === 0
      ? `Nothing was copied into ${label}.`
      : `Copied ${shownNamesOf({ paths: copied })} into ${label}.`,
    ...(present === 0
      ? []
      : [`${countNoun({ count: present, one: 'file was', many: 'files were' })} already there.`]),
    ...skipped,
    ...(keptOut.length === 0
      ? []
      : [`Left out, can hold a secret: ${shownNamesOf({ paths: keptOut })}.`]),
  ].join(' ');
};
