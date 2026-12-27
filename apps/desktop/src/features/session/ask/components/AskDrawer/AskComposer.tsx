import { useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { askDraftKeyOf } from '../../../../../store/slices/ask/askDraftKeyOf';
import { askRoutingOf } from '../../../../../store/slices/ask/askRoutingOf';

import { DICTATION_TARGETS } from '../../../../../shared/dictation/dictationTargets';
import {
  AgentComposer,
  type RestoreTextParams,
} from '../../../../../shared/components/AgentComposer';
import { useToastLift } from '../../../../../shared/components/Toast';
import { restoreDraftOnFailedSend } from '../../../../../shared/utils/restoreDraftOnFailedSend';
import { ASK_FOCUS_EVENT } from '../../askFocusEvent';
import { AskRoutingPicker } from './AskRoutingPicker';

type Props = {
  readonly sessionId: SessionId;
  readonly isStreaming: boolean;
  readonly isStopping: boolean;
  readonly onSend: (question: string) => Promise<boolean>;
  readonly onStop: () => void;
  readonly isAutoFocused?: boolean;
  readonly hasTurns?: boolean;
  readonly placeholder?: string;
  readonly isInline?: boolean;
};

export const AskComposer = ({
  sessionId,
  hasTurns = false,
  placeholder,
  isInline = false,
  isStreaming,
  isStopping,
  onSend,
  onStop,
  isAutoFocused = true,
}: Props) => {
  const threadId = useAppStore((state) => state.askThreadId[sessionId] ?? null);
  const text = useAppStore(
    (state) => state.askDrafts[askDraftKeyOf({ sessionId, threadId })] ?? '',
  );
  const setAskDraft = useAppStore((state) => state.setAskDraft);
  const routing = useAppStore(useShallow((state) => askRoutingOf({ state, sessionId })));
  const setAskRouting = useAppStore((state) => state.setAskRouting);
  const setText = (next: string): void => setAskDraft({ sessionId, threadId, text: next });
  const fieldRef = useRef<HTMLDivElement | null>(null);
  useToastLift({ ref: fieldRef });

  useEffect(() => {
    const focus = () => fieldRef.current?.querySelector('textarea')?.focus();
    if (isAutoFocused) {
      focus();
    }
    window.addEventListener(ASK_FOCUS_EVENT, focus);
    return () => window.removeEventListener(ASK_FOCUS_EVENT, focus);
  }, [isAutoFocused]);

  const restoreText = ({ sent }: RestoreTextParams): void => {
    const { askThreadId, askDrafts } = useAppStore.getState();
    const now = askThreadId[sessionId] ?? null;
    const current = askDrafts[askDraftKeyOf({ sessionId, threadId: now })] ?? '';
    setAskDraft({ sessionId, threadId: now, text: restoreDraftOnFailedSend({ sent, current }) });
  };

  return (
    <AgentComposer
      dictationTarget={DICTATION_TARGETS.askSession}
      targetKey={askDraftKeyOf({ sessionId, threadId })}
      label="Ask about this session"
      placeholder={
        placeholder ??
        (hasTurns ? 'Ask a follow up' : 'Ask about this session. It changes nothing.')
      }
      text={text}
      onTextChange={setText}
      onRestoreText={restoreText}
      stream={{ isStreaming, isStopping, onStop }}
      attach="none"
      isAutoFocused={isAutoFocused}
      minRows={1}
      maxRows={6}
      fieldRef={fieldRef}
      testId="ask-composer"
      isInline={isInline}
      model={
        isInline ? undefined : (
          <AskRoutingPicker
            ariaLabel="Model for Ask"
            routing={routing}
            onChange={(next) => setAskRouting({ sessionId, routing: next })}
          />
        )
      }
      onSend={({ text: question }) => onSend(question)}
    />
  );
};
