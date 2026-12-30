import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { ResolvedValue } from '../resolvedArgs';
import { entriesOf } from './entriesOf';
import type { IndexEntry } from './indexEntry';
import { OBJECT_ARG_KINDS, type ObjectArgKind } from './objectArgKinds';
import { recordFocusOf } from './recordFocusOf';
import { screenValueOf } from './screenValueOf';
import { valueKeyOf } from './valueKeyOf';
import { thingEntries } from './entries/thingEntries';
import { THING_KINDS } from '../answers/thingRef';
import { thingValueOf } from '../answers/thingValueOf';
import { trackerItemsOf } from '../answers/trackerItemsOf';
import { trackerPrValueOf } from '../answers/trackerPrValueOf';

type Params = {
  readonly kind: ObjectArgKind;
  readonly focus: ReadonlyArray<VoiceFocusRef>;
  readonly state: AppStore;
  readonly now: number;
};

type EntryParams = {
  readonly ref: VoiceFocusRef;
  readonly state: AppStore;
  readonly now: number;
};

type DerivedParams = EntryParams & {
  readonly kind: ObjectArgKind;
};

const focusEntryOf = ({ ref, state, now }: EntryParams): IndexEntry | null => {
  const kind = OBJECT_ARG_KINDS.find((candidate) => candidate === ref.kind);
  if (kind === undefined) {
    return null;
  }
  return (
    entriesOf({ kind, state, now, choices: [], agentId: null }).find(
      (candidate) => valueKeyOf({ value: candidate.value }) === ref.id,
    ) ?? null
  );
};

const derivedOf = ({ kind, ref, state, now }: DerivedParams): ResolvedValue | null => {
  const sessionId = focusEntryOf({ ref, state, now })?.sessionId ?? null;
  if (sessionId === null) {
    return null;
  }
  return screenValueOf({ kind, state, screen: { sessionId } });
};

type ThingParams = Omit<Params, 'kind'>;

type CandidateParams = {
  readonly ref: VoiceFocusRef;
  readonly state: AppStore;
};

const thingCandidateOf = ({ ref, state }: CandidateParams): string | null => {
  const kind = THING_KINDS.find((candidate) => candidate === ref.kind);
  if (kind === undefined) {
    return null;
  }
  if (kind !== 'pullRequest') {
    return thingValueOf({ kind, id: ref.id });
  }
  const item = trackerItemsOf({ state }).find(({ record }) => {
    const value = trackerPrValueOf({ record });
    return value !== null && `${value.repo}#${value.number}` === ref.id;
  });
  return item === undefined ? null : thingValueOf({ kind, id: item.record.key });
};

const thingFocusOf = ({ focus, state, now }: ThingParams): ResolvedValue | null => {
  const known = new Set(thingEntries({ state, now }).map((entry) => String(entry.value)));
  for (const ref of focus) {
    const candidate = thingCandidateOf({ ref, state });
    if (candidate !== null && known.has(candidate)) {
      return candidate;
    }
  }
  return null;
};

export const focusValueOf = ({ kind, focus, state, now }: Params): ResolvedValue | null => {
  if (kind === 'thing') {
    return thingFocusOf({ focus, state, now });
  }
  const named = focus.filter((ref) => ref.listAt === undefined);
  for (const ref of named) {
    const recordKey = kind === 'record' ? recordFocusOf({ ref, state }) : null;
    if (recordKey !== null) {
      return recordKey;
    }
    if (ref.kind !== kind) {
      continue;
    }
    const entry = focusEntryOf({ ref, state, now });
    if (entry !== null) {
      return entry.value;
    }
  }
  for (const ref of named) {
    if (ref.kind === kind) {
      continue;
    }
    const value = derivedOf({ kind, ref, state, now });
    if (value !== null) {
      return value;
    }
  }
  return null;
};
