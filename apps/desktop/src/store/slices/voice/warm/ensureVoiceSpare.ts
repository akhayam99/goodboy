import type { SessionId, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { closedLooksOf } from '../../../../features/voice/privateReads/closedLooksOf';
import { openReadsOf } from '../../../../features/voice/privateReads/openReadsOf';
import type { AppStore } from '../../../store';
import { voiceModelOf } from '../voiceModelOf';
import { voiceWorkspaceIdOf } from '../voiceWorkspaceIdOf';
import { SPARE_ASK } from './SPARE_ASK';
import { spareAsks } from './spareAsks';
import { voiceWarmPool } from './voiceWarmPool';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
};

export const ensureVoiceSpare = ({ state, sessionId, workspaceId }: Params): void => {
  const model = voiceModelOf({ state, sessionId, workspaceId });
  const closedLooks = closedLooksOf({
    state,
    workspaceId: voiceWorkspaceIdOf({ state, sessionId, workspaceId }),
    openReads: openReadsOf({ state }),
  });
  const claim = spareAsks.claim({ key: SPARE_ASK });
  import('./sparePromptOf')
    .then(({ sparePromptOf }) => {
      if (claim.isCurrent()) {
        voiceWarmPool.ensure({ model, systemPrompt: sparePromptOf({ closedLooks }) });
      }
    })
    .catch((error: unknown) =>
      console.warn(`voice prompt early load failed, the phrase shows it: ${formatError(error)}`),
    );
};
