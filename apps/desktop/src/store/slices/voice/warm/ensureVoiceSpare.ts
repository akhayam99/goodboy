import { voiceSystemPromptOf, voiceToolsOf } from '@goodboy/core/voice';
import { selectTaskModel } from '../../../runtime/models/selectTaskModel';
import type { AppStore } from '../../../store';
import { voiceWarmPool } from './voiceWarmPool';

type Params = {
  readonly state: AppStore;
};

const systemPrompt = voiceSystemPromptOf({ tools: voiceToolsOf({ doTools: [] }) });

export const ensureVoiceSpare = ({ state }: Params): void => {
  const model = selectTaskModel({
    state,
    sessionId: null,
    workspaceId: null,
    task: 'voice_coordinator',
  });
  voiceWarmPool.ensure({ model, systemPrompt });
};
