import { voiceSystemPromptOf, voiceToolsOf } from '@goodboy/core/voice';
import type { AppStore } from '../../../store';
import { selectVoiceModel } from './selectVoiceModel';
import { voiceWarmPool } from './voiceWarmPool';

type Params = {
  readonly state: AppStore;
};

const systemPrompt = voiceSystemPromptOf({ tools: voiceToolsOf({ doTools: [] }) });

export const ensureVoiceSpare = ({ state }: Params): void => {
  const model = selectVoiceModel({ state });
  voiceWarmPool.ensure({ model, systemPrompt });
};
