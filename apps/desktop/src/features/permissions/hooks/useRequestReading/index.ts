import { useMemo } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { useRunPlace } from '../../../../store/hooks/useRunPlace';
import { editPathOf } from '../../commandText/editPathOf';
import { requestToReadOf } from '../../commandText/requestToReadOf';
import type { OpenPermissionAsk } from '../../openPermissionAsksOf';
import { useChangeFacts } from '../useChangeFacts';
import { useCommandReading, type CommandReading } from '../useCommandReading';

type Params = {
  readonly item: OpenPermissionAsk;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export const useRequestReading = ({ item, sessionId, agentId }: Params): CommandReading => {
  const { toolUseId, toolName, input } = item;
  const spot = useRunPlace({ sessionId, agentId });
  const folder = spot?.folder ?? null;
  const { isKept, isSaved, present } = useChangeFacts({
    folder,
    path: editPathOf({ toolName, input }),
    isReplaced: toolName === 'Write',
  });
  const request = useMemo(
    () => requestToReadOf({ toolName, input, present }),
    [input, present, toolName],
  );
  return useCommandReading({
    id: toolUseId,
    request,
    place: spot?.place ?? null,
    folder,
    isChangeKept: isKept,
    isTextSaved: isSaved,
  });
};
