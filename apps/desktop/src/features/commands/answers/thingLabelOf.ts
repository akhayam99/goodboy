import type { AppStore } from '../../../store/store';
import { thingEntries } from '../resolve/entries/thingEntries';

type Params = {
  readonly state: AppStore;
  readonly value: string;
};

export const thingLabelOf = ({ state, value }: Params): string =>
  thingEntries({ state, now: Date.now() }).find((entry) => entry.value === value)?.label ??
  'that one';
