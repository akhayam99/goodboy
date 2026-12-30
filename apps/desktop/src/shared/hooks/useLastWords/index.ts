import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import type { LastWords, SendAs } from '../../dictation/lastWords';
import { awaitLastWords, type LastWordsWait } from '../../dictation/awaitLastWords';

type Params<Mode> = {
  readonly text: string;
  readonly targetKey: string;
  readonly onSend: (params: SendAs<Mode>) => void;
};

type Phase<Mode> =
  | { readonly kind: 'idle' }
  | { readonly kind: 'waiting' }
  | { readonly kind: 'ready'; readonly mode: Mode; readonly targetKey: string }
  | { readonly kind: 'asking'; readonly text: string };

const IDLE = { kind: 'idle' } as const;
const WAITING_WORDS = 'Waiting for the last words';
const ASK_WORDS = "The last words didn't come. Send it as it is?";
const NOTHING_WORDS = 'No words arrived. Say it again, or type it.';

export const useLastWords = <Mode>({ text, targetKey, onSend }: Params<Mode>): LastWords<Mode> => {
  const fieldId = useId();
  const [phase, setPhase] = useState<Phase<Mode>>(IDLE);
  const waitRef = useRef<LastWordsWait | null>(null);
  const latestRef = useRef({ text, onSend });
  latestRef.current = { text, onSend };
  const isDictating = useAppStore((state) => state.voiceDictation?.fieldId === fieldId);
  const isAsking = phase.kind === 'asking' && phase.text === text;
  const isHolding = phase.kind === 'waiting' || isAsking;

  const leave = useCallback((): void => {
    waitRef.current?.leave();
    waitRef.current = null;
    setPhase(IDLE);
  }, []);

  useEffect(() => leave, [targetKey, leave]);
  useEscapeLayer(leave, isHolding);

  useEffect(() => {
    if (phase.kind !== 'ready') {
      return;
    }
    setPhase(IDLE);
    if (phase.targetKey === targetKey) {
      latestRef.current.onSend({ mode: phase.mode });
    }
  }, [phase, targetKey]);

  const submit = useCallback(
    ({ mode }: SendAs<Mode>): void => {
      if (waitRef.current !== null) {
        return;
      }
      waitRef.current = awaitLastWords({
        fieldId,
        onSettled: ({ outcome }) => {
          waitRef.current = null;
          if (outcome === 'whole') {
            setPhase({ kind: 'ready', mode, targetKey });
            return;
          }
          setPhase(outcome === 'cut' ? { kind: 'asking', text: latestRef.current.text } : IDLE);
        },
      });
      if (waitRef.current !== null) {
        setPhase({ kind: 'waiting' });
        return;
      }
      setPhase(IDLE);
      latestRef.current.onSend({ mode });
    },
    [fieldId, targetKey],
  );

  const askWords = text.trim() === '' ? NOTHING_WORDS : ASK_WORDS;
  const askNotice = isAsking ? askWords : null;
  return {
    fieldId,
    targetKey,
    isDictating,
    isHolding,
    notice: phase.kind === 'waiting' ? WAITING_WORDS : askNotice,
    submit,
    leave,
  };
};
