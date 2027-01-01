import type { FirstCommitEntry, FirstCommitPlan } from '@goodboy/types';
import { firstCommitCount } from '../../workspace/first-commit/firstCommitCount';
import { fileCountLabel } from '../../workspace/first-commit/fileCountLabel';
import { isEntryGoing } from '../../workspace/first-commit/isEntryGoing';

type Params = {
  readonly plan: FirstCommitPlan;
  readonly included: ReadonlyArray<string>;
  readonly leftOut: ReadonlyArray<string>;
};

export type PublishFiles = {
  readonly count: number;
  readonly line: string;
  readonly entries: ReadonlyArray<FirstCommitEntry>;
};

type NamesParams = {
  readonly entry: FirstCommitEntry;
};

const SHOWN = 2;

const leftOutNamesOf = ({ entry }: NamesParams): ReadonlyArray<string> =>
  entry.kind === 'secret' ? entry.sample : [entry.key.replace(/\/$/, '')];

type LeftOutParams = {
  readonly entries: ReadonlyArray<FirstCommitEntry>;
};

const leftOutLineOf = ({ entries }: LeftOutParams): string => {
  const names = [
    ...entries.filter(({ kind }) => kind === 'secret'),
    ...entries.filter(({ kind }) => kind !== 'secret'),
  ].flatMap((entry) => leftOutNamesOf({ entry }));
  const total = entries.reduce(
    (sum, entry) => sum + (entry.kind === 'secret' ? entry.files : 1),
    0,
  );
  if (total === 0) {
    return '';
  }
  const shown = names.slice(0, SHOWN);
  const more = total - shown.length;
  return ` ${total} left out: ${shown.join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
};

export const publishFilesOf = ({ plan, included, leftOut }: Params): PublishFiles => {
  const entries = [
    ...plan.entries.filter((entry) => entry.isLeftOut),
    ...plan.entries.filter((entry) => !entry.isLeftOut),
  ];
  const out = entries.filter((entry) => !isEntryGoing({ entry, included, leftOut }));
  const count = firstCommitCount({ plan, included, leftOut });
  const goes = `${fileCountLabel({ count })} ${count === 1 ? 'goes' : 'go'} online.`;
  return {
    count,
    line: `${goes}${leftOutLineOf({ entries: out.filter(({ kind }) => kind !== 'repository') })}`,
    entries,
  };
};
