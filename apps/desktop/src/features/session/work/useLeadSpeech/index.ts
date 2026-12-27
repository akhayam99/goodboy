import { useDeferredValue, useMemo } from 'react';
import type { AgentId } from '@goodboy/types';
import { useTranscript } from '../../../../store';
import { leadSpeechOf } from '../leadSpeechOf';
import type { LeadSpeech } from '../workTypes';

type Params = {
  readonly agentId: AgentId;
};

export const useLeadSpeech = ({ agentId }: Params): LeadSpeech => {
  const events = useDeferredValue(useTranscript(agentId));
  return useMemo(() => leadSpeechOf({ events }), [events]);
};
