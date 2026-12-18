import { useCallback, useRef } from 'react';
import { DrawerFrame } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { PageGuideButton } from '../../../help/PageGuideButton';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { useAssistantKeys } from '../../hooks/useAssistantKeys';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { useVoiceTurnIds } from '../../hooks/useVoiceTurnIds';
import { openChoiceOf } from '../../openChoiceOf';
import { placeLabelOf } from '../../placeLabelOf';
import { AssistantComposer } from './AssistantComposer';
import { AssistantEmpty } from './AssistantEmpty';
import { AssistantThread } from './AssistantThread';
import { PinnedBlock } from './PinnedBlock';

type Props = {
  readonly onClose: () => void;
};

export const AssistantPane = ({ onClose }: Props) => {
  const ports = useVoicePorts();
  const draft = useAppStore((state) => state.voiceDraft);
  const setDraft = useAppStore((state) => state.setVoiceDraft);
  const composerRef = useRef<HTMLDivElement | null>(null);
  const scope = useAppStore((state) => placeLabelOf({ state }));
  const plan = useAppStore((state) => state.voicePlan);
  const hasTurns = useVoiceTurnIds().length > 0;
  const isLive = useAppStore((state) => state.voiceMic === 'listening');
  const isRunning = useAppStore(
    (state) =>
      state.voiceLoop?.status === 'working' ||
      state.voiceLoop?.status === 'acting' ||
      state.voicePlan?.status === 'running',
  );
  const openChoiceTurnId = useAppStore((state) => {
    const id = state.voiceTurnIds[0];
    const latest = id === undefined ? undefined : state.voiceTurns[id];
    return latest !== undefined && openChoiceOf({ items: latest.items }) !== null
      ? latest.id
      : null;
  });
  useAssistantKeys({ plan, openChoiceTurnId, ports });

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

  const fillComposer = useCallback(
    (phrase: string): void => {
      setDraft({ text: phrase });
      composerRef.current?.querySelector('textarea')?.focus();
    },
    [setDraft],
  );

  const composer = (
    <div className="flex min-w-0 flex-col gap-default">
      <PinnedBlock ports={ports} />
      <div ref={composerRef} data-voice-card="composer" className="flex min-w-0 flex-col">
        <AssistantComposer
          text={draft}
          isRunning={isRunning}
          onTextChange={(text) => setDraft({ text })}
          onSend={send}
          onStop={stop}
        />
      </div>
    </div>
  );

  return (
    <DrawerFrame
      isDock
      title={ASSISTANT_NAME}
      icon={CONCEPT_ICONS.voice}
      count={scope}
      onClose={onClose}
      action={<PageGuideButton />}
      dock={composer}
    >
      {hasTurns || isLive ? (
        <AssistantThread ports={ports} />
      ) : (
        <AssistantEmpty commands={ports.commands} onExample={fillComposer} />
      )}
    </DrawerFrame>
  );
};
