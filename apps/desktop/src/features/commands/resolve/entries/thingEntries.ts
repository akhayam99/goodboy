import type { AppStore } from '../../../../store/store';
import { linkWordsOf } from '../../answers/linkWordsOf';
import { thingValueOf } from '../../answers/thingValueOf';
import type { ThingKind } from '../../answers/thingRef';
import { workLinksOf } from '../../answers/workLinksOf';
import type { IndexEntry } from '../indexEntry';
import { meetingEntries } from './meetingEntries';
import { projectEntries } from './projectEntries';
import { sessionEntries } from './sessionEntries';
import { workEntries } from './workEntries';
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

export const thingEntries = ({ state, now }: Params): ReadonlyArray<IndexEntry> => {
  const links = workLinksOf({ state });
  const wordsBySession = new Map(
    links.flatMap((link) =>
      link.session === null ? [] : [[String(link.session.id), linkWordsOf({ link })] as const],
    ),
  );
  const sessions = sessionEntries({ state, now }).map((entry) => ({
    ...entry,
    secondary: [...entry.secondary, ...(wordsBySession.get(String(entry.value)) ?? [])],
  }));
  return [
    ...tagged({ kind: 'session', entries: sessions }),
    ...tagged({ kind: 'project', entries: projectEntries({ state }) }),
    ...tagged({ kind: 'workflow', entries: workflowEntries({ state }) }),
    ...tagged({ kind: 'meeting', entries: meetingEntries({ state, now }) }),
    ...workEntries({ links, now }),
  ];
};
