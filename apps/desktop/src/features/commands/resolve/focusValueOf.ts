import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { ResolvedValue } from '../resolvedArgs';
import { entriesOf } from './entriesOf';
import type { IndexEntry } from './indexEntry';
import { OBJECT_ARG_KINDS, type ObjectArgKind } from './objectArgKinds';
import { screenValueOf } from './screenValueOf';
import { valueKeyOf } from './valueKeyOf';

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

const entryOf = ({ ref, state, now }: EntryParams): IndexEntry | null => {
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
  const sessionId = entryOf({ ref, state, now })?.sessionId ?? null;
  if (sessionId === null) {
    return null;
  }
  return screenValueOf({ kind, state, screen: { sessionId } });
};

export const focusValueOf = ({ kind, focus, state, now }: Params): ResolvedValue | null => {
  for (const ref of focus) {
    if (ref.kind !== kind) {
      continue;
    }
    const entry = entryOf({ ref, state, now });
    if (entry !== null) {
      return entry.value;
    }
  }
  for (const ref of focus) {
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
