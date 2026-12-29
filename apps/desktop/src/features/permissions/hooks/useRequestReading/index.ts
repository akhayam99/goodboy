import { useMemo } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { useRunPlace } from '../../../../store/hooks/useRunPlace';
import { editPathOf } from '../../commandText/editPathOf';
import { requestToReadOf } from '../../commandText/requestToReadOf';
import type { OpenPermissionAsk } from '../../openPermissionAsksOf';
import { withSameAsks } from '../../commandText/withSameAsks';
import { useSameAsks } from '../useSameAsks';
import { useChangeFacts } from '../useChangeFacts';
import { useCommandReading, type CommandReading } from '../useCommandReading';

type Params = {
  readonly item: OpenPermissionAsk;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export const useRequestReading = ({ item, sessionId, agentId }: Params): CommandReading => {
  const { toolUseId, toolName, input } = item;
  const same = useSameAsks({ item, agentId });
  const spot = useRunPlace({ sessionId, agentId });
  const folder = spot?.folder ?? null;
  const { isKept, isSaved, present } = useChangeFacts({
    folder,
    path: editPathOf({ toolName, input }),
    isReplaced: toolName === 'Write',
  });
  const request = useMemo(
    () => withSameAsks({ request: requestToReadOf({ toolName, input, present }), item, same }),
    [input, item, present, same, toolName],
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
