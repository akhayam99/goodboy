import { useShallow } from 'zustand/react/shallow';
import type { VoiceFocusRef } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { refRowOf, type RefRow } from '../../refRowOf';

type Params = {
  readonly ref: VoiceFocusRef;
  readonly isDated?: boolean;
};

export const useRefRow = ({ ref, isDated = false }: Params): RefRow =>
  useAppStore(useShallow((state) => refRowOf({ ref, state, now: Date.now(), isDated })));
