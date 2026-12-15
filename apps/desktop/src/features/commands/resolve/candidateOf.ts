import type { Candidate } from '../plan';
import type { IndexEntry } from './indexEntry';

type Params = {
  readonly entry: IndexEntry;
};

export const candidateOf = ({ entry }: Params): Candidate => ({
  label: entry.label,
  detail: entry.detail,
  value: entry.value,
});
