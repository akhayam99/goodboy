import {
  useId,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { cn, Textarea } from '@goodboy/ui';
import {
  ATTACHMENT_LIMIT,
  type PendingAttachment,
} from '../../../features/attachments/pendingAttachment';
import { ATTACHMENT_ACCEPT } from '../../../features/chat/attachment-kinds';
import type { DictationProps } from '../../dictation/lastWords';
import { useDictationField } from '../../hooks/useDictationField';
import { ComposerSurface } from '../ComposerSurface';
import { ComposerAttachmentCount } from '../ComposerSurface/ComposerAttachmentCount';
import { ComposerAttachments } from '../ComposerSurface/ComposerAttachments';
import { ComposerFooter } from '../ComposerSurface/ComposerFooter';

import { PromptFieldBody, type PromptFieldFold } from './PromptFieldBody';
import { PromptFieldFiles } from './PromptFieldFiles';
import { PromptFieldInlineRow } from './PromptFieldInlineRow';
import { PromptFieldNotice } from './PromptFieldNotice';
import { PromptFieldTabBar } from './PromptFieldTabBar';
import { PromptKeysHint } from './PromptKeysHint';
import { keyHintsOf, type PromptKeyLabels } from './keyHintsOf';
import type { PromptFieldKind } from './promptKeyAction';
import { promptKeyDownOf } from './promptKeyDownOf';
import { usePromptTabs } from './usePromptTabs';

export type PromptSubmitMode = 'send' | 'now';

export type PromptFieldFiles = {
  readonly attachments: ReadonlyArray<PendingAttachment>;
  readonly isDragging: boolean;
  readonly composerRef: RefObject<HTMLDivElement | null>;
  readonly fileInputRef: RefObject<HTMLInputElement | null>;
  readonly onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  readonly onFileInputChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onRemove: (id: string) => void;
  readonly note?: string;
  readonly accept?: string;
  readonly noun?: string;
};

type Props = DictationProps & {
  readonly kind: PromptFieldKind;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onSubmit?: (mode: PromptSubmitMode) => void;
  readonly canSendNow?: boolean;
  readonly isSubmitBlocked?: boolean;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly files?: PromptFieldFiles;
  readonly hasPreview?: boolean;
  readonly notice?: string | null;
  readonly keyLabels?: PromptKeyLabels;
  readonly minRows?: number;
  readonly maxRows?: number;
  readonly variant?: 'card' | 'bare';
  readonly isInline?: boolean;
  readonly fold?: PromptFieldFold;
  readonly header?: ReactNode;
  readonly suggestion?: ReactNode;
  readonly plus?: ReactNode;
  readonly footerStart?: ReactNode;
  readonly footerSecond?: ReactNode;
  readonly model?: ReactNode;
  readonly actions?: ReactNode;
  readonly onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  readonly onBlur?: (event: FocusEvent<HTMLTextAreaElement>) => void;
  readonly onPaste?: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  readonly maxLength?: number;
  readonly fieldRef?: RefObject<HTMLDivElement | null>;
  readonly autoFocus?: boolean;
  readonly id?: string;
  readonly testId?: string;
  readonly isKickoffField?: boolean;
  readonly className?: string;
  readonly textClassName?: string;
};

export const PromptField = ({
  kind,
  label,
  value,
  onChange,
  onSubmit,
  canSendNow = false,
  isSubmitBlocked = false,
  placeholder,
  disabled = false,
  files,
  hasPreview = false,
  notice = null,
  keyLabels,
  minRows = 2,
  maxRows = 12,
  variant = 'card',
  isInline = false,
  fold,
  header,
  suggestion,
  plus,
  footerStart,
  footerSecond,
  model,
  actions,
  onKeyDown: onOuterKeyDown,
  onBlur,
  onPaste,
  maxLength,
  fieldRef,
  autoFocus,
  id,
  testId,
  isKickoffField = false,
  className,
  textClassName,
  dictationTarget,
  lastWords,
}: Props) => {
  const dictation = useDictationField({ name: dictationTarget, value, onChange, lastWords });
  const isHeld = lastWords?.isHolding === true;
  const onKeyDown = isHeld ? undefined : onOuterKeyDown;
  const hintsId = useId();
  const [isFocused, setIsFocused] = useState(false);
  const { tab, previewText, previewHeight, bodyRef, switchTab } = usePromptTabs({
    hasPreview,
    value,
  });
  const attachments = files?.attachments ?? [];
  const noun = files?.noun ?? 'files';
  const isCard = variant === 'card';
  const isFolded = fold?.isFolded === true;
  const rows = isFolded ? 1 : minRows;

  const hints =
    !isCard || isFolded || onSubmit === undefined
      ? []
      : keyHintsOf({ kind, labels: keyLabels, canSendNow });
  const isKeyRowShown = kind === 'document' || (value === '' && isFocused);

  const textarea = (
    <Textarea
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) =>
        promptKeyDownOf({ event, kind, canSendNow, isSubmitBlocked, onSubmit, onKeyDown })
      }
      onPaste={(event) => {
        onPaste?.(event);
        files?.onPaste(event);
      }}
      maxLength={maxLength}
      onFocus={() => setIsFocused(true)}
      onBlur={(event) => {
        setIsFocused(false);
        onBlur?.(event);
      }}
      placeholder={dictation['data-dictating'] === undefined ? placeholder : 'Listening'}
      aria-label={label}
      {...(hints.length > 0 && { 'aria-describedby': hintsId })}
      disabled={disabled}
      autoFocus={autoFocus}
      data-testid={testId}
      data-prompt-kind={kind}
      data-prompt-keys={kind}
      {...dictation}
      {...(isKickoffField ? { 'data-kickoff-field': true } : {})}
      autoGrow
      rows={rows}
      minRows={rows}
      maxRows={maxRows}
      className={cn(
        'resize-none border-0 bg-transparent px-3 py-2 text-body text-foreground shadow-none placeholder:text-faint-foreground focus-visible:border-0 focus-visible:shadow-none focus-visible:ring-0 focus-visible:outline-none',
        textClassName,
      )}
    />
  );

  const body = (
    <PromptFieldBody
      bodyRef={bodyRef}
      preview={tab === 'write' ? null : { text: previewText, minHeight: previewHeight }}
      fold={fold}
    >
      {textarea}
    </PromptFieldBody>
  );

  const tabs = hasPreview ? <PromptFieldTabBar tab={tab} onSwitch={switchTab} /> : null;

  if (!isCard) {
    return (
      <div ref={fieldRef} className={cn('min-w-0', className)}>
        {tabs}
        {body}
        <PromptFieldNotice notice={null} lastWords={lastWords} />
      </div>
    );
  }

  const hasFooter =
    files !== undefined ||
    footerStart != null ||
    model != null ||
    actions != null ||
    hints.length > 0;

  return (
    <ComposerSurface
      surfaceRef={(node) => {
        if (files !== undefined) {
          files.composerRef.current = node;
        }
        if (fieldRef !== undefined) {
          fieldRef.current = node;
        }
      }}
      drop={files === undefined ? undefined : { isDragging: files.isDragging }}
      isDisabled={disabled}
      kind={kind}
      className={className}
    >
      {header}
      <ComposerAttachments attachments={attachments} onRemove={(id) => files?.onRemove(id)} />
      {tabs}
      {isInline ? <PromptFieldInlineRow actions={actions}>{body}</PromptFieldInlineRow> : body}
      <PromptFieldNotice notice={notice} lastWords={lastWords} />
      {suggestion}
      {hasFooter && !isInline && !isFolded ? (
        <ComposerFooter
          second={footerSecond}
          start={
            <>
              {files !== undefined ? (
                <PromptFieldFiles
                  files={files}
                  noun={noun}
                  isDisabled={disabled}
                  isAttachFull={attachments.length >= ATTACHMENT_LIMIT}
                  accept={files.accept ?? ATTACHMENT_ACCEPT}
                  plus={plus}
                />
              ) : null}
              {footerStart}
              <ComposerAttachmentCount
                count={attachments.length}
                limit={ATTACHMENT_LIMIT}
                noun={noun}
              />
              <PromptKeysHint id={hintsId} hints={hints} isShown={isKeyRowShown} />
            </>
          }
          end={
            <>
              {model}
              {actions}
            </>
          }
        />
      ) : null}
    </ComposerSurface>
  );
};
