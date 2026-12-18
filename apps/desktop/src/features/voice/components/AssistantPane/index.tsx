import { useCallback, useRef, useState } from 'react';
import { DrawerFrame } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';
import { useToolScope } from '../../../../shared/hooks/useToolScope';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { PageGuideButton } from '../../../help/PageGuideButton';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { useAssistantKeys } from '../../hooks/useAssistantKeys';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { openChoiceOf } from '../../openChoiceOf';
import { AssistantComposer } from './AssistantComposer';
import { AssistantEmpty } from './AssistantEmpty';
import { AssistantThread } from './AssistantThread';
import { WatchCount } from '../Watches/WatchCount';
import { WatchList } from '../Watches/WatchList';
import { PinnedBlock } from './PinnedBlock';

type Props = {
  readonly onClose: () => void;
};

export const AssistantPane = ({ onClose }: Props) => {
  const ports = useVoicePorts();
  const [draft, setDraft] = useState('');
  const [isWatchesOpen, setWatchesOpen] = useState(false);
  const watchWorkspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  const composerRef = useRef<HTMLDivElement | null>(null);
  const scope = useToolScope({ sessionId: null });
  const plan = useAppStore((state) => state.voicePlan);
  const hasTurns = useAppStore((state) => state.voiceTurnIds.length > 0);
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

  const fillComposer = useCallback((phrase: string): void => {
    setDraft(phrase);
    composerRef.current?.querySelector('textarea')?.focus();
  }, []);

  const composer = (
    <div className="flex min-w-0 flex-col gap-default">
      <PinnedBlock ports={ports} />
      <div ref={composerRef} data-voice-card="composer" className="flex min-w-0 flex-col">
        <AssistantComposer
          text={draft}
          isRunning={isRunning}
          onTextChange={setDraft}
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
      action={
        <>
          <WatchCount
            workspaceId={watchWorkspaceId}
            isOpen={isWatchesOpen}
            onToggle={() => setWatchesOpen((isOpen) => !isOpen)}
          />
          <PageGuideButton />
        </>
      }
      dock={composer}
    >
      {isWatchesOpen ? <WatchList workspaceId={watchWorkspaceId} /> : null}
      {hasTurns || isLive ? (
        <AssistantThread ports={ports} />
      ) : (
        <AssistantEmpty commands={ports.commands} onExample={fillComposer} />
      )}
    </DrawerFrame>
  );
};
