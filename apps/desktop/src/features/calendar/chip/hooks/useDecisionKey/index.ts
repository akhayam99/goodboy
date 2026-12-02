import { useEffect, useState } from 'react';
import { startPoll } from '../../../../../shared/lib/usePoll/startPoll';
import type { TranscribeView } from '../../callChipTranscribeTypes';
import { chipDecisionOf } from '../../chipDecisionOf';

const TICK_MS = 1_000;

type Params = {
  readonly transcribe: TranscribeView | null;
};

const decisionKeyOf = ({ transcribe }: Params): string | null =>
  transcribe === null ? null : (chipDecisionOf({ view: transcribe, now: Date.now() })?.key ?? null);

export const useDecisionKey = ({ transcribe }: Params): string | null => {
  const [key, setKey] = useState(() => decisionKeyOf({ transcribe }));

  useEffect(() => {
    const read = (): void => setKey(decisionKeyOf({ transcribe }));
    read();
    if (transcribe === null) {
      return;
    }
    return startPoll({ run: read, everyMs: TICK_MS, gate: 'always', isImmediate: false });
  }, [transcribe]);

  return key;
};
