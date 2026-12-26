import { useMemo } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { useRunPlace } from '../../../../store/hooks/useRunPlace';
import { requestToReadOf } from '../../commandText/requestToReadOf';
import type { OpenPermissionAsk } from '../../openPermissionAsksOf';
import { useCommandReading, type CommandReading } from '../useCommandReading';
import { useIsChangeKept } from '../useIsChangeKept';

type Params = {
  readonly item: OpenPermissionAsk;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export const useRequestReading = ({ item, sessionId, agentId }: Params): CommandReading => {
  const { toolUseId, toolName, input } = item;
  const spot = useRunPlace({ sessionId, agentId });
  const folder = spot?.folder ?? null;
  const request = useMemo(() => requestToReadOf({ toolName, input }), [input, toolName]);
  const isChangeKept = useIsChangeKept({ folder, path: request.edit?.path ?? null });
  return useCommandReading({
    id: toolUseId,
    request,
    place: spot?.place ?? null,
    folder,
    isChangeKept,
  });
};
