import { voiceSystemPromptOf, voiceToolsOf } from '@goodboy/core/voice';
import type { AppStore } from '../../../store';
import { voiceModelOf } from '../voiceModelOf';
import { voiceWarmPool } from './voiceWarmPool';

type Params = {
  readonly state: AppStore;
};

const systemPrompt = voiceSystemPromptOf({ tools: voiceToolsOf({ doTools: [] }) });

export const ensureVoiceSpare = ({ state }: Params): void => {
  const model = voiceModelOf({
    state,
    sessionId: state.currentSessionId,
    workspaceId: state.currentWorkspaceId,
  });
  voiceWarmPool.ensure({ model, systemPrompt });
};
