import { clampEffortForModel, type Resolution } from '@goodboy/core/providers';
import type { DelegateRouting } from './components/QuestionsTab/useOpenQuestions';

type Params = {
  readonly resolution: Resolution;
};

export const delegateRoutingOf = ({ resolution }: Params): DelegateRouting => {
  const requested = resolution.effort ?? 'medium';
  return {
    provider: resolution.provider,
    model: resolution.model,
    effort:
      clampEffortForModel({
        model: resolution.model,
        effort: requested,
        provider: resolution.provider,
      }) ?? requested,
  };
};
