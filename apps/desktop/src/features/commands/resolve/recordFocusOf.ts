import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { indexedRecordOf } from '../../inbox/indexedRecordOf';

type Params = {
  readonly ref: VoiceFocusRef;
  readonly state: AppStore;
};

export const recordFocusOf = ({ ref, state }: Params): string | null =>
  ref.kind === 'task' ? (indexedRecordOf({ state, recordKey: ref.id })?.record.key ?? null) : null;
