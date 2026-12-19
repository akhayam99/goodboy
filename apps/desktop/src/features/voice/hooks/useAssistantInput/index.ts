import { useCallback, useRef, type RefObject } from 'react';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { useVoicePorts } from '../useVoicePorts';

export type AssistantInput = {
  readonly ports: VoicePorts;
  readonly draft: string;
  readonly isRunning: boolean;
  readonly composerRef: RefObject<HTMLDivElement | null>;
  readonly setDraft: (draft: string) => void;
  readonly send: (text: string) => Promise<boolean>;
  readonly stop: () => void;
  readonly fill: (phrase: string) => void;
};

export const useAssistantInput = (): AssistantInput => {
  const ports = useVoicePorts();
  const draft = useAppStore((state) => state.voiceDraft);
  const setVoiceDraft = useAppStore((state) => state.setVoiceDraft);
  const setDraft = useCallback((text: string): void => setVoiceDraft({ text }), [setVoiceDraft]);
  const composerRef = useRef<HTMLDivElement | null>(null);
  const isRunning = useAppStore(
    (state) =>
      state.voiceLoop?.status === 'working' ||
      state.voiceLoop?.status === 'acting' ||
      state.voicePlan?.status === 'running',
  );

  const send = useCallback(
    async (text: string): Promise<boolean> => {
      const verdict = await useAppStore
        .getState()
        .submitUtterance({ text, language: null, source: 'typed', ports });
      return verdict !== 'empty' && verdict !== 'unloaded';
    },
    [ports],
  );

  const stop = useCallback((): void => {
    const state = useAppStore.getState();
    if (state.voiceLoop?.status === 'working' || state.voiceLoop?.status === 'acting') {
      void state.cancelVoiceLoop();
      return;
    }
    if (state.voicePlan !== null) {
      void state.cancelPlan({ planId: state.voicePlan.id });
    }
  }, []);

  const fill = useCallback(
    (phrase: string): void => {
      setDraft(phrase);
      composerRef.current?.querySelector('textarea')?.focus();
    },
    [setDraft],
  );

  return { ports, draft, isRunning, composerRef, setDraft, send, stop, fill };
};
