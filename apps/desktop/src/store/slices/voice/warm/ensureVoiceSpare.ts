import type { SessionId, WorkspaceId } from '@goodboy/types';
import { voiceSystemPromptOf, voiceToolsOf } from '@goodboy/core/voice';
import type { AppStore } from '../../../store';
import { voiceModelOf } from '../voiceModelOf';
import { voiceWarmPool } from './voiceWarmPool';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
};

const systemPrompt = voiceSystemPromptOf({ tools: voiceToolsOf({ doTools: [] }) });

export const ensureVoiceSpare = ({ state, sessionId, workspaceId }: Params): void => {
  const model = voiceModelOf({ state, sessionId, workspaceId });
  voiceWarmPool.ensure({ model, systemPrompt });
};
