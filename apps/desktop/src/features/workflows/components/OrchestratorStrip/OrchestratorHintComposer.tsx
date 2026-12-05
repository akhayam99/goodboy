import { useRef, useState, type FocusEvent, type ReactNode } from 'react';
import { DeliveryActions } from '../../../../shared/components/DeliveryActions';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import type { PromptSubmitMode } from '../../../../shared/components/PromptField';
import { AgentComposer } from '../../../../shared/components/AgentComposer';
import { useAgentFiles } from '../../../../shared/hooks/useAgentFiles';
import { toAttachmentInputs } from '../../../attachments/pendingAttachment';
import type {
  OrchestratorHintDelivery,
  OrchestratorHintDraft,
} from '../../../../store/slices/workflows/addWorkflowOrchestratorHint';

type Props = {
  readonly isDeciding: boolean;
  readonly isStepRunning: boolean;
  readonly isPaused?: boolean;
  readonly placeholder?: string;
  readonly readNowLabel?: string;
  readonly footerStart?: ReactNode;
  readonly draft?: string;
  readonly onDraftChange?: (text: string) => void;
  readonly onRestore?: (text: string) => void;
  readonly onSubmit: (draft: OrchestratorHintDraft) => Promise<boolean>;
};

type SendParams = {
  readonly delivery: OrchestratorHintDelivery;
};

type SetTextParams = {
  readonly next: string;
};

type ReadNowParams = {
  readonly isDeciding: boolean;
  readonly isStepRunning: boolean;
  readonly isPaused: boolean;
};

const QUEUE_COPY = 'Queue waits for the next decision.';

const readNowCopy = ({ isDeciding, isStepRunning, isPaused }: ReadNowParams): string => {
  if (isPaused) {
    return 'While the run is paused, Read now waits in the queue too.';
  }
  if (isDeciding) {
    return 'Read now restarts this one with your hint.';
  }
  if (isStepRunning) {
    return 'Read now stops the step in flight, keeps what it wrote, and decides again.';
  }
  return 'Read now asks for a decision right away.';
};

const DELIVERY: Readonly<Record<PromptSubmitMode, OrchestratorHintDelivery>> = {
  send: 'queue',
  now: 'now',
};

export const OrchestratorHintComposer = ({
  isDeciding,
  isStepRunning,
  isPaused = false,
  placeholder = 'Tell the orchestrator something',
  readNowLabel,
  footerStart,
  draft,
  onDraftChange,
  onRestore,
  onSubmit,
}: Props) => {
  const [localText, setLocalText] = useState('');
  const text = draft ?? localText;
  const textRef = useRef(text);
  textRef.current = text;
  const setText = ({ next }: SetTextParams) => {
    textRef.current = next;
    setLocalText(next);
    onDraftChange?.(next);
  };
  const [isFocused, setIsFocused] = useState(false);
  const fieldRef = useRef<HTMLDivElement>(null);
  const files = useAgentFiles({ attach: 'files', note: 'Files go to the next agent' });
  const canSend = text.trim() !== '' || files.attachments.length > 0;
  const isOpen = isFocused || canSend;

  const leave = (event: FocusEvent<HTMLFormElement>) => {
    if (event.currentTarget.contains(event.relatedTarget)) {
      return;
    }
    setIsFocused(false);
  };

  const send = async ({ delivery }: SendParams) => {
    const sent = text;
    const staged = files.attachments;
    if (sent.trim() === '' && staged.length === 0) {
      return;
    }
    setText({ next: '' });
    files.clear();
    fieldRef.current?.querySelector('textarea')?.focus();
    const attachments = staged.length === 0 ? [] : await toAttachmentInputs(staged);
    const isSaved = await onSubmit({
      text: sent,
      delivery,
      ...(attachments.length > 0 && { attachments }),
    });
    if (isSaved) {
      return;
    }
    onRestore?.(sent);
    if (onRestore === undefined && textRef.current === '') {
      setText({ next: sent });
    }
    files.setAttachments((current) => (current.length === 0 ? staged : current));
  };

  return (
    <form
      aria-label="Tell the orchestrator"
      data-open={isOpen}
      className="flex flex-col gap-2"
      onFocus={() => setIsFocused(true)}
      onBlur={leave}
      onSubmit={(event) => {
        event.preventDefault();
        void send({ delivery: 'queue' });
      }}
    >
      <AgentComposer
        kind="message"
        attach="files"
        label="Hint for the orchestrator"
        placeholder={placeholder}
        footerStart={footerStart}
        text={text}
        onTextChange={(next) => setText({ next })}
        onSubmit={(mode) => void send({ delivery: DELIVERY[mode] })}
        canSendNow
        hasPreview={isOpen}
        keyLabels={isOpen ? { send: 'queue', now: 'read now' } : undefined}
        fieldRef={fieldRef}
        id="orchestrator-hint-field"
        testId="orchestrator-hint-input"
        minRows={isOpen ? 2 : 1}
        maxRows={6}
        files={files}
        actions={
          isOpen ? (
            <DeliveryActions
              canSend={canSend}
              isQueueSubmit
              queueHint={QUEUE_COPY}
              readNowHint={readNowCopy({ isDeciding, isStepRunning, isPaused })}
              readNowKeys={shortcutGlyphs('composer.submit')}
              queueTestId="orchestrator-hint-queue"
              readNowTestId="orchestrator-hint-now"
              {...(readNowLabel !== undefined && { readNowLabel })}
              onReadNow={() => void send({ delivery: 'now' })}
            />
          ) : undefined
        }
      />
    </form>
  );
};
