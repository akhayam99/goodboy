import type { SessionId } from '@goodboy/types';
import { openAskHandle } from '../../../features/session/ask/openAskHandle';
import type { AskHandle } from '../../../features/session/ask/askHandles';
import { useAppStore } from '../../../store';
import { worktreeOf } from './referenceTarget';

type Params = {
  readonly sessionId: SessionId;
  readonly handle: AskHandle;
};

export const openReference = ({ sessionId, handle }: Params): void => {
  const state = useAppStore.getState();
  const { target } = handle;
  if (target.kind === 'agent') {
    state.openDrawer({ kind: 'transcript', sessionId, payload: { agentId: target.agentId } });
    return;
  }
  if (target.kind !== 'file') {
    openAskHandle({ sessionId, handle });
    return;
  }
  const sessionDir = worktreeOf({ state, sessionId });
  if (sessionDir === null) {
    openAskHandle({ sessionId, handle });
    return;
  }
  const relPath = target.path.startsWith('./') ? target.path.slice(2) : target.path;
  const name = relPath.split('/').pop() ?? relPath;
  state.openDrawer({
    kind: 'explore-file',
    sessionId,
    payload: {
      sessionDir,
      entry: { name, relPath, isDir: false, sizeBytes: null, modifiedAt: null },
      ...(target.line === null ? {} : { line: target.line }),
    },
  });
};
