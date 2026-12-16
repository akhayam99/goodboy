import type { AppStore } from '../../../../store/store';
import { thingValueOf } from '../../answers/thingValueOf';
import type { ThingKind } from '../../answers/thingRef';
import type { IndexEntry } from '../indexEntry';
import { meetingEntries } from './meetingEntries';
import { sessionEntries } from './sessionEntries';
import { workflowEntries } from './workflowEntries';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

type TagParams = {
  readonly kind: ThingKind;
  readonly entries: ReadonlyArray<IndexEntry>;
};

const tagged = ({ kind, entries }: TagParams): ReadonlyArray<IndexEntry> =>
  entries.map((entry) => ({ ...entry, value: thingValueOf({ kind, id: String(entry.value) }) }));

export const thingEntries = ({ state, now }: Params): ReadonlyArray<IndexEntry> => [
  ...tagged({ kind: 'session', entries: sessionEntries({ state, now }) }),
  ...tagged({ kind: 'workflow', entries: workflowEntries({ state }) }),
  ...tagged({ kind: 'meeting', entries: meetingEntries({ state, now }) }),
];
