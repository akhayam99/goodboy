import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { FIGMA_FRAME_SLOT_KEY } from '../../../../../session/figmaLink/figmaFrameSlotKey';

type Params = {
  readonly sessionId: SessionId;
};

export const useSessionFigmaFrame = ({ sessionId }: Params): string | null =>
  useAppStore((state) => {
    const value = state.sessionSlots[sessionId]?.find(
      (slot) => slot.key === FIGMA_FRAME_SLOT_KEY,
    )?.value;
    return value === undefined || value === '' ? null : value;
  });
