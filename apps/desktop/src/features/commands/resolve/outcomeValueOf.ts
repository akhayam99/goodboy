import type { AppStore } from '../../../store/store';
import type { ObjectArgKind } from './objectArgKinds';
import type { ResolvedValue } from '../resolvedArgs';
import type { StepOutcome } from '../stepOutcome';
import { entriesOf } from './entriesOf';
import { objectKindOf } from './objectKindOf';
import { valueKeyOf } from './valueKeyOf';

type Params = {
  readonly kind: ObjectArgKind;
  readonly outcome: StepOutcome | null;
  readonly state: AppStore;
  readonly now: number;
};

type TouchedParams = {
  readonly kind: ObjectArgKind;
  readonly id: string;
  readonly state: AppStore;
  readonly now: number;
};

type IdParams = {
  readonly id: string;
};

const pullRequestOf = ({ id }: IdParams): ResolvedValue | null => {
  const at = id.lastIndexOf('#');
  const number = Number(id.slice(at + 1));
  return at > 0 && Number.isInteger(number) ? { repo: id.slice(0, at), number } : null;
};

const touchedEntryOf = ({ kind, id, state, now }: TouchedParams) =>
  entriesOf({ kind, state, now, choices: [], agentId: null }).find(
    (candidate) => valueKeyOf({ value: candidate.value }) === id,
  );

const directOf = ({ kind, id, state, now }: TouchedParams): ResolvedValue | null => {
  if (kind !== 'pullRequest') {
    return id;
  }
  return touchedEntryOf({ kind, id, state, now })?.value ?? pullRequestOf({ id });
};

export const outcomeValueOf = ({ kind, outcome, state, now }: Params): ResolvedValue | null => {
  if (outcome === null || !outcome.isOk) {
    return null;
  }
  const direct = outcome.touched.find((touched) => touched.kind === kind);
  if (direct !== undefined) {
    return directOf({ kind, id: direct.id, state, now });
  }
  if (kind !== 'session') {
    return null;
  }
  for (const touched of outcome.touched) {
    const touchedKind = objectKindOf({ kind: touched.kind });
    if (touchedKind === null || touchedKind === 'session') {
      continue;
    }
    const owner =
      touchedEntryOf({ kind: touchedKind, id: touched.id, state, now })?.sessionId ?? null;
    if (owner !== null) {
      return owner;
    }
  }
  return null;
};
