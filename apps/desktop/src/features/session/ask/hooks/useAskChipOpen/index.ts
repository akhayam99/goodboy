import { useCallback } from 'react';
import type { SessionId } from '@goodboy/types';
import { openAskHandle } from '../../openAskHandle';
import type { AskHandle } from '../../askHandles';

type Params = {
  readonly sessionId: SessionId;
};

export const useAskChipOpen = ({ sessionId }: Params) =>
  useCallback((handle: AskHandle): void => openAskHandle({ sessionId, handle }), [sessionId]);
