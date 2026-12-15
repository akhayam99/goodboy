import { buildAutoSystemPrompt, weightsMenuOf } from '@goodboy/core/auto';
import { getAutoTreeByRootAgent, getSessionById } from '@goodboy/db';
import type { AgentId, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';
import type { AppStore } from '../../../store';
import { readProviderAgentTurns } from '../../models/readProviderAgentTurns';
import { selectCandidateInputs } from '../../models/selectCandidateInputs';
import { ensureRunGuide } from '../../runGuide/ensureRunGuide';
import { readRunGuidance } from '../../runGuidance/readRunGuidance';
import { leadVerbosityOf } from './leadVerbosityOf';
import { readAutoLevel } from './readAutoLevel';
import { readIsLeadClosing } from './readIsLeadClosing';

type Params = {
  readonly sessionId: SessionId;
  readonly state: AppStore;
  readonly agentId?: AgentId | null;
};

export const autoSystemPromptOf = async ({
  sessionId,
  state,
  agentId = null,
}: Params): Promise<string> => {
  const level = await readAutoLevel({ db: tauriDatabase, target: { sessionId } });
  const session = agentId === null ? null : await getSessionById(tauriDatabase, sessionId);
  const guidance =
    agentId === null || session === null
      ? null
      : await readRunGuidance({ db: tauriDatabase, workspaceId: session.workspaceId, agentId });
  const tree =
    agentId === null
      ? null
      : await getAutoTreeByRootAgent({ db: tauriDatabase, rootAgentId: agentId });
  const isLeadClosing =
    tree === null ? false : await readIsLeadClosing({ db: tauriDatabase, treeId: tree.id });
  const guide = tree === null ? null : await ensureRunGuide({ db: tauriDatabase, treeId: tree.id });
  const nowMs = Date.now();
  return buildAutoSystemPrompt({
    level,
    guidance,
    isLeadClosing,
    guide,
    verbosity: agentId === null ? 'normal' : leadVerbosityOf({ state, sessionId, agentId }),
    weights: weightsMenuOf({
      inputs: selectCandidateInputs({
        state,
        sessionId,
        nowMs,
        turns: await readProviderAgentTurns({ nowMs }),
      }),
    }),
  });
};
