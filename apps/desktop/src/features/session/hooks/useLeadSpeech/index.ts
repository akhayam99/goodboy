import { useDeferredValue, useMemo } from 'react';
import type { AgentId } from '@goodboy/types';
import { useAppStore, useTranscript } from '../../../../store';
import { leadSpeechOf } from '../../work/leadSpeechOf';
import type { LeadSpeech } from '../../work/workTypes';

type Params = {
  readonly agentId: AgentId;
};

export const useLeadSpeech = ({ agentId }: Params): LeadSpeech => {
  const events = useDeferredValue(useTranscript(agentId));
  const missing = useAppStore((state): LeadSpeech['missing'] => {
    if (state.transcripts[agentId] === undefined) {
      return 'reading';
    }
    const gap = state.transcriptGaps[agentId];
    if (gap === undefined) {
      return 'gone';
    }
    return gap === 'failed' ? 'failed' : 'reading';
  });
  return useMemo(() => leadSpeechOf({ events, missing }), [events, missing]);
};
