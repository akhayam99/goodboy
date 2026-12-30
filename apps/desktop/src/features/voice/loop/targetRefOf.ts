import type { HandleTable } from '@goodboy/core/voice';
import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { OBJECT_ARG_KINDS } from '../../commands/resolve/objectArgKinds';
import { valueKeyOf } from '../../commands/resolve/valueKeyOf';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { guideIndexSlot } from '../guide/guideIndexSlot';
import { guideRowLabelOf } from '../guide/guideRowLabelOf';
import { GUIDE_REF_KIND } from '../guide/guideRefKind';
import { focusRefOf } from '../thread/focusRefOf';
import { phraseReadsOf } from '../tools/look/untrusted/phraseReadsOf';
import { THREAD_ARG_KIND } from '../tools/look/untrusted/threads/threadArgKind';

type Params = {
  readonly handle: string | null;
  readonly handles: HandleTable<ResolvedValue>;
  readonly state: AppStore;
  readonly now: number;
};

export const targetRefOf = ({
  handle,
  handles,
  state,
  now,
}: Params): ReadonlyArray<VoiceFocusRef> => {
  const entry = handle === null ? null : handles.entryOf({ handle });
  if (entry === null || handle === null) {
    return [];
  }
  if (entry.kind === THREAD_ARG_KIND) {
    const label = phraseReadsOf({ handles }).threadLabels.get(handle);
    return label === undefined
      ? []
      : [{ kind: THREAD_ARG_KIND, id: valueKeyOf({ value: entry.value }), label }];
  }
  if (entry.kind === GUIDE_REF_KIND) {
    const id = valueKeyOf({ value: entry.value });
    const title = guideIndexSlot.index?.titles[id];
    return title === undefined
      ? []
      : [{ kind: GUIDE_REF_KIND, id, label: guideRowLabelOf({ title }) }];
  }
  const named = entry.kind === 'record' ? 'task' : entry.kind;
  const kind = OBJECT_ARG_KINDS.find((candidate) => candidate === named);
  if (kind === undefined) {
    return [];
  }
  const ref = focusRefOf({
    touched: { kind, id: valueKeyOf({ value: entry.value }) },
    state,
    now,
  });
  return ref === null ? [] : [ref];
};
