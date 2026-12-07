import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { useInlineRename } from '../../../../../shared/hooks/useInlineRename';
import { agentObjectKey } from '../../../../actions/agentObjectKey';
import { useRenameRequest } from '../../../../../shared/hooks/useRenameRequest';
import type { SessionRun } from '../../../sessionRunsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly run: SessionRun;
  readonly anchorKey: string;
};

export const useRunRowRename = ({ sessionId, run, anchorKey }: Params) => {
  const renameAgent = useAppStore((state) => state.renameAgent);
  const { agentId } = run.open;
  const rename = useInlineRename({
    value: run.title,
    onCommit: renameAgent.bind(null, sessionId, agentId),
  });
  useRenameRequest({
    objectKey: agentObjectKey({ agentId }),
    anchorKeys: [anchorKey],
    onRename: rename.start,
  });
  return rename;
};
