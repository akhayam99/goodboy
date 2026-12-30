import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { ResolvedValue } from '../resolvedArgs';
import { entriesOf } from './entriesOf';
import type { ObjectArgKind } from './objectArgKinds';
import { ordinalOf } from './ordinalOf';
import { recordFocusOf } from './recordFocusOf';
import { valueKeyOf } from './valueKeyOf';

type Params = {
  readonly kind: ObjectArgKind;
  readonly spoken: string;
  readonly focus: ReadonlyArray<VoiceFocusRef>;
  readonly state: AppStore;
  readonly now: number;
};

export const listedValueOf = ({
  kind,
  spoken,
  focus,
  state,
  now,
}: Params): ResolvedValue | null => {
  const position = ordinalOf({ spoken });
  const ref = position === null ? undefined : focus.find((item) => item.listAt === position);
  if (ref === undefined) {
    return null;
  }
  if (kind === 'record') {
    return recordFocusOf({ ref, state });
  }
  if (ref.kind !== kind) {
    return null;
  }
  const entry = entriesOf({ kind, state, now, choices: [], agentId: null }).find(
    (candidate) => valueKeyOf({ value: candidate.value }) === ref.id,
  );
  return entry?.value ?? null;
};
