import { useEffect, useRef, useState } from 'react';
import { startPoll } from '../../../../../shared/lib/usePoll/startPoll';
import { callChipCommands } from '../../callChipCommands';
import { useCallChipStore } from '../../callChipStore';
import type { TranscribeView } from '../../callChipTranscribeTypes';
import type { ChipCall } from '../../callChipTypes';
import { callChipViewOf } from '../../callChipViewOf';
import { chipDecisionOf } from '../../chipDecisionOf';
import { chipFaceOf } from '../../chipFaceOf';
import { reportChipError } from '../../reportChipError';

const TICK_MS = 1_000;

type ShowFailedParams = {
  readonly call: ChipCall;
  readonly error: unknown;
};

type Params = {
  readonly onShowFailed: (params: ShowFailedParams) => void;
  readonly transcribe: TranscribeView | null;
  readonly canTranscribe: boolean;
};

const hideChip = (): void => {
  callChipCommands
    .hide()
    .catch((error: unknown) => reportChipError({ title: "Couldn't hide the call chip", error }));
};

export const useCallChipView = ({ onShowFailed, transcribe, canTranscribe }: Params): void => {
  const chip = useCallChipStore((state) => state.state);
  const [decisionKey, setDecisionKey] = useState<string | null>(null);
  const isShown = useRef(false);
  const isWanted = useRef(false);
  const isMounted = useRef(true);
  const sent = useRef(0);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      if (isShown.current) {
        isShown.current = false;
        hideChip();
      }
    };
  }, []);

  useEffect(() => {
    const read = (): void => {
      const now = Date.now();
      const view = callChipViewOf({ state: chip, canTranscribe, transcribe, now });
      setDecisionKey(view === null ? null : (chipDecisionOf({ view, now })?.key ?? null));
    };
    read();
    return startPoll({ run: read, everyMs: TICK_MS, gate: 'always', isImmediate: false });
  }, [chip, canTranscribe, transcribe]);

  useEffect(() => {
    const now = Date.now();
    const view = callChipViewOf({ state: chip, canTranscribe, transcribe, now });
    sent.current += 1;
    const mine = sent.current;
    isWanted.current = view !== null;
    if (view === null) {
      if (!isShown.current) {
        return;
      }
      isShown.current = false;
      hideChip();
      return;
    }
    callChipCommands
      .show({ view: chipFaceOf({ view, now }), decision: chipDecisionOf({ view, now }) })
      .then(() => {
        if (!isMounted.current || !isWanted.current) {
          hideChip();
          return;
        }
        isShown.current = true;
      })
      .catch((error: unknown) => {
        if (mine !== sent.current) {
          return;
        }
        if (chip.kind === 'hidden') {
          reportChipError({ title: "Couldn't show the call chip", error });
          return;
        }
        onShowFailed({ call: chip.call, error });
      });
  }, [chip, canTranscribe, transcribe, decisionKey, onShowFailed]);
};
