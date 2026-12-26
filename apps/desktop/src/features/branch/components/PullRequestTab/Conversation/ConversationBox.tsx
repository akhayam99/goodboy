import { useEffect, useRef, useState } from 'react';
import { X } from '@goodboy/ui/icons';
import { Button, IconButton, Kbd, Notice, Textarea, useEscapeLayer } from '@goodboy/ui';
import { NAMES } from '../../../../../shared/utils/names';
import { isSubmitChord } from '../../../../../shared/keyboard/isSubmitChord';
import { shortcutGlyphs } from '../../../../../shared/keyboard/registry';
import type {
  ConversationDraft,
  RequestConversation,
} from '../../../../../store/slices/pull-request-view/conversation/state';

type ChangeParams = {
  readonly draft: ConversationDraft;
};

type Props = {
  readonly numberLabel: string;
  readonly hostName: string;
  readonly viewer: string | null;
  readonly draft: ConversationDraft;
  readonly send: RequestConversation['send'];
  readonly focusToken: number;
  readonly onChange: (params: ChangeParams) => void;
  readonly onSend: () => void;
};

export const ConversationBox = ({
  numberLabel,
  hostName,
  viewer,
  draft,
  send,
  focusToken,
  onChange,
  onSend,
}: Props) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  useEscapeLayer(() => boxRef.current?.querySelector('textarea')?.blur(), isFocused);
  const isSending = send.kind === 'sending';
  const isFailed = send.kind === 'failed';
  const label = draft.reply === null ? `Write a comment on ${numberLabel}` : 'Write an answer';

  useEffect(() => {
    if (focusToken > 0) {
      boxRef.current?.querySelector('textarea')?.focus();
    }
  }, [focusToken]);

  return (
    <div ref={boxRef} className="flex min-w-0 flex-col gap-tight">
      {draft.reply === null ? null : (
        <span className="flex min-w-0 items-center gap-tight text-meta text-muted-foreground">
          <span className="min-w-0 truncate">{`Answers ${draft.reply.login}`}</span>
          <IconButton
            icon={X}
            size="xs"
            label="Write a new comment instead"
            disabled={isSending}
            onClick={() => onChange({ draft: { ...draft, reply: null } })}
          />
        </span>
      )}
      <Textarea
        autoGrow
        minRows={2}
        maxRows={16}
        value={draft.text}
        disabled={isSending}
        aria-label={label}
        placeholder={label}
        onChange={(event) => onChange({ draft: { ...draft, text: event.target.value } })}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={(event) => {
          if (isSubmitChord(event)) {
            event.preventDefault();
            onSend();
          }
        }}
        className="text-body"
      />
      {send.kind === 'failed' ? (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title="The comment isn't sent"
          body={send.message}
        />
      ) : null}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-tight">
        <span className="flex min-w-0 items-center gap-tight text-meta text-faint-foreground">
          <span className="min-w-0 truncate">
            {viewer === null ? `Goes to ${hostName}` : `Goes to ${hostName} as ${viewer}`}
          </span>
          <Kbd>{shortcutGlyphs('composer.submit')}</Kbd>
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={draft.text.trim() === ''}
          isBusy={isSending}
          busyLabel="Sending"
          onClick={onSend}
        >
          {isFailed ? NAMES.retry : 'Comment'}
        </Button>
      </div>
    </div>
  );
};
