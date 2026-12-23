import { useShallow } from 'zustand/react/shallow';
import type { VoiceFocusRef } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { refRowOf, type RefRow } from '../../refRowOf';

type Params = {
  readonly ref: VoiceFocusRef;
};

export const useRefRow = ({ ref }: Params): RefRow =>
  useAppStore(useShallow((state) => refRowOf({ ref, state, now: Date.now() })));
