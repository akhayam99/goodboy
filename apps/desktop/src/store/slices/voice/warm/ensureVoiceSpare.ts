import type { SessionId, WorkspaceId } from '@goodboy/types';
import { voiceSystemPromptOf } from '@goodboy/core/voice';
import type { AppStore } from '../../../store';
import { voiceModelOf } from '../voiceModelOf';
import { voiceWarmPool } from './voiceWarmPool';
import { offeredVoiceToolsOf } from '../../../../features/voice/tools/offeredVoiceToolsOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
};

const systemPrompt = voiceSystemPromptOf({ tools: offeredVoiceToolsOf({ doTools: [] }) });

export const ensureVoiceSpare = ({ state, sessionId, workspaceId }: Params): void => {
  const model = voiceModelOf({ state, sessionId, workspaceId });
  voiceWarmPool.ensure({ model, systemPrompt });
};
