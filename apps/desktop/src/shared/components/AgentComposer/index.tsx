import { useEffect, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';

import { cn } from '@goodboy/ui';
import type { DictationTargetName } from '../../dictation/dictationTargets';
import type { LastWordsField } from '../../dictation/lastWords';
import { PromptField, type PromptFieldFiles, type PromptSubmitMode } from '../PromptField';
import type { PromptFieldKind } from '../PromptField/promptKeyAction';
import type { PromptKeyLabels } from '../PromptField/keyHintsOf';
import { SendStopControl } from '../SendStopControl';
import { useLastWords } from '../../hooks/useLastWords';
import { useEscapeArm } from '../../hooks/useEscapeArm';
import { useAgentFiles, type AgentAttach, type AgentFiles } from '../../hooks/useAgentFiles';
import { eventMatches } from '../../keyboard/dispatcher';
import { isEscapeTakenAbove } from '../../keyboard/isEscapeTakenAbove';
import { SHORTCUTS } from '../../keyboard/registry';
import { NAMES } from '../../utils/names';

export type AgentMessage = {
  readonly text: string;
  readonly attachments: PromptFieldFiles['attachments'];
};

export type RestoreTextParams = {
  readonly sent: string;
};

export type TrayParams = {
  readonly isDraftEmpty: boolean;
};

export type AgentStream = {
  readonly isStreaming: boolean;
  readonly isStopping: boolean;
  readonly canQueue?: boolean;
  readonly onStop: () => void;
};

type Props = {
  readonly kind?: PromptFieldKind;
  readonly label: string;
  readonly placeholder: string;
  readonly text: string;
  readonly onTextChange: (text: string) => void;
  readonly onRestoreText?: (params: RestoreTextParams) => void;
  readonly attach: AgentAttach;
  readonly isAttachEnabled?: boolean;
  readonly attachNote?: string;
  readonly files?: AgentFiles;
  readonly stream?: AgentStream;
  readonly isAutoFocused?: boolean;
  readonly isDisabled?: boolean;
  readonly isSubmitBlocked?: boolean;
  readonly renderTray?: (params: TrayParams) => ReactNode;
  readonly restoredAttachments?: PromptFieldFiles['attachments'] | null;
  readonly minRows: number;
  readonly maxRows: number;
  readonly header?: ReactNode;
  readonly footerStart?: ReactNode;
  readonly isInline?: boolean;
  readonly model?: ReactNode;
  readonly actions?: ReactNode;
  readonly variant?: 'card' | 'bare';
  readonly fieldRef?: RefObject<HTMLDivElement | null>;
  readonly testId?: string;
  readonly className?: string;
  readonly textClassName?: string;
  readonly onSend?: (message: AgentMessage) => Promise<boolean>;
  readonly onSubmit?: (mode: PromptSubmitMode) => void;
  readonly canSendNow?: boolean;
  readonly hasPreview?: boolean;
  readonly keyLabels?: PromptKeyLabels;
  readonly id?: string;
  readonly onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  readonly dictationTarget?: DictationTargetName;
  readonly lastWords?: LastWordsField;
  readonly targetKey?: string;
};

type NounParams = {
  readonly noun: string;
};

const sendFailedOf = ({ noun }: NounParams): string =>
  `Couldn't send the ${noun}. They're still attached.`;

const NO_STREAM: AgentStream = { isStreaming: false, isStopping: false, onStop: () => undefined };

const isStopKeyTaken = (): boolean => isEscapeTakenAbove({});

export const AgentComposer = ({
  kind = 'message',
  label,
  placeholder,
  text,
  onTextChange,
  onRestoreText,
  attach,
  isAttachEnabled = true,
  attachNote,
  files: external,
  stream = NO_STREAM,
  isAutoFocused = false,
  isDisabled = false,
  isSubmitBlocked = false,
  renderTray,
  restoredAttachments = null,
  minRows,
  maxRows,
  header,
  footerStart,
  isInline = false,
  model,
  actions,
  variant = 'card',
  fieldRef,
  testId,
  className,
  textClassName,
  onSend,
  onSubmit,
  canSendNow = false,
  hasPreview = false,
  keyLabels,
  id,
  onKeyDown,
  dictationTarget,
  lastWords,
  targetKey = '',
}: Props) => {
  const { isStreaming, isStopping, canQueue = false, onStop } = stream;
  const [sendNotice, setSendNotice] = useState<string | null>(null);
  const ownFiles = useAgentFiles({
    attach,
    isEnabled: isAttachEnabled && external === undefined,
    ...(attachNote !== undefined && { note: attachNote }),
  });
  const files = external ?? ownFiles;
  const attached = files.attachments;
  const { setAttachments } = files;
  const hasContent = text.trim() !== '' || attached.length > 0;
  const canSend = hasContent && !isDisabled && !isSubmitBlocked && (canQueue || !isStreaming);

  useEffect(() => {
    if (restoredAttachments !== null) {
      setAttachments((current) => [...current, ...restoredAttachments]);
    }
  }, [restoredAttachments, setAttachments]);
  const escape = useEscapeArm({
    press: isStreaming ? onStop : null,
    isStopping,
    isBlocked: isStopKeyTaken,
  });

  const send = (): void => {
    if (!canSend || onSend === undefined) {
      return;
    }
    const sentText = text;
    const sentFiles = attached;
    onTextChange('');
    setSendNotice(null);
    files.clear();
    void onSend({ text: sentText.trim(), attachments: sentFiles }).then((isSent) => {
      if (isSent) {
        return;
      }
      onRestoreText?.({ sent: sentText });
      files.setAttachments(sentFiles);
      setSendNotice(
        sentFiles.length > 0 ? sendFailedOf({ noun: files.files?.noun ?? 'files' }) : null,
      );
    });
  };

  const own = useLastWords<'send'>({ text, targetKey, onSend: send });
  const submit = (): void => own.submit({ mode: 'send' });

  const field = (
    <PromptField
      kind={kind}
      label={label}
      value={text}
      onChange={onTextChange}
      onSubmit={onSend === undefined ? onSubmit : submit}
      isSubmitBlocked={isDisabled || isSubmitBlocked}
      canSendNow={canSendNow}
      hasPreview={hasPreview}
      keyLabels={keyLabels}
      id={id}
      dictationTarget={dictationTarget}
      lastWords={onSend === undefined ? lastWords : own}
      disabled={isDisabled}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          !event.nativeEvent.isComposing &&
          eventMatches({ event: event.nativeEvent, entry: SHORTCUTS['agent.stop'] }) &&
          escape.onEscape()
        ) {
          event.preventDefault();
        }
      }}
      {...(files.files !== undefined && { files: files.files })}
      notice={sendNotice ?? files.notice}
      placeholder={placeholder}
      autoFocus={isAutoFocused}
      fieldRef={fieldRef}
      testId={testId}
      minRows={minRows}
      maxRows={maxRows}
      variant={variant}
      header={header}
      className={cn('w-full', className)}
      textClassName={textClassName ?? 'text-prose'}
      footerStart={
        <>
          {footerStart}
          {escape.isArmed ? (
            <span
              role="status"
              className="shrink-0 whitespace-nowrap text-meta text-muted-foreground"
            >
              {NAMES.escAgainToStop}
            </span>
          ) : null}
        </>
      }
      isInline={isInline}
      model={model}
      actions={
        actions ??
        (onSend === undefined ? undefined : (
          <>
            {isStreaming && canQueue && canSend ? (
              <SendStopControl canSend={canSend} onSend={submit} />
            ) : null}
            <SendStopControl
              canSend={canSend}
              stop={isStreaming ? { isStopping, onStop } : undefined}
              onSend={submit}
            />
          </>
        ))
      }
    />
  );

  if (renderTray === undefined) {
    return field;
  }
  const tray = renderTray({ isDraftEmpty: !hasContent });
  return (
    <div
      className={cn(
        'flex w-full flex-col',
        tray != null && '[&>[data-composer-surface]]:rounded-t-none',
      )}
    >
      {tray}
      {field}
    </div>
  );
};
