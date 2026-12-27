import { useContext, type ReactNode } from 'react';
import { Markdown, MetaRow, OptionalTooltip, PANE_RHYTHM } from '@goodboy/ui';

import type { AgentId, MessageAttachment, SessionId, UserTurnSentVia } from '@goodboy/types';
import { AttachmentStrip } from '../../attachments/AttachmentStrip';
import { CopyButton } from '@goodboy/ui';
import { ASSISTANT_NAME } from '@goodboy/core/voice';
import { messageAuthorOf } from '../../../shared/utils/assistantPart/messageAuthorOf';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { useObjectMenuTrigger } from '../../actions/useObjectMenuTrigger';
import { TranscriptViewingContext } from '../transcriptViewingContext';
import { ClampedText } from '../../../shared/components/ClampedText';

type Props = {
  text: string;
  at: string;
  attachments?: ReadonlyArray<MessageAttachment>;
  sentVia?: UserTurnSentVia;
  workingDir?: string | null;
  sessionId?: SessionId | null;
  agentId?: AgentId | null;
  isPlain?: boolean;
  plainNote?: string;
  children?: ReactNode;
};

const SENT_VIA_LABEL: Record<UserTurnSentVia, string> = {
  queued: 'Queued',
  interrupt: 'Sent now',
};

export const UserText = ({
  text,
  at,
  attachments,
  sentVia,
  workingDir = null,
  sessionId = null,
  agentId = null,
  isPlain = false,
  plainNote,
  children,
}: Props) => {
  const clock = formatClock({ at });
  const plainTip = plainNote === undefined ? clock : `${plainNote} · ${clock}`;
  const { isAssistant, words, added } = messageAuthorOf({ text });
  const atts = attachments ?? [];
  const viewing = useContext(TranscriptViewingContext);
  const menu = useObjectMenuTrigger({
    target: { kind: 'message', text, sessionId, agentId },
    anchorKey: null,
    viewing,
  });
  return (
    <div
      data-chat-message="user"
      data-reading-region=""
      onContextMenu={menu.onContextMenu}
      className={`ml-auto flex w-fit min-w-0 ${PANE_RHYTHM.message.user} flex-col items-end gap-1`}
    >
      <OptionalTooltip content={isPlain ? plainTip : undefined} side="left">
        <div className="flex min-w-0 flex-col gap-2 rounded-frame bg-muted px-3 py-2">
          {atts.length > 0 && (
            <AttachmentStrip
              isEnd
              railLabel="Images in this message"
              items={atts.map((a) => ({
                id: a.id,
                fileName: a.fileName,
                mimeType: a.mimeType,
                kind: a.kind,
                relPath: a.relPath,
                workingDir: a.dir ?? workingDir,
              }))}
            />
          )}
          {text.length > 0 && (
            <ClampedText text={words} className="text-foreground">
              <Markdown text={words} />
            </ClampedText>
          )}
          {isAssistant && (
            <span className="text-meta text-muted-foreground">Written by {ASSISTANT_NAME}</span>
          )}
          {added !== null && (
            <span className="text-meta text-muted-foreground">
              Added by {ASSISTANT_NAME}: {added}
            </span>
          )}
          {children}
        </div>
      </OptionalTooltip>
      {isPlain ? null : (
        <div className="flex items-center justify-end gap-2">
          <MetaRow
            items={[
              sentVia !== undefined ? <span key="sent-via">{SENT_VIA_LABEL[sentVia]}</span> : null,
              <span key="time" className="tabular-nums">
                {formatClock({ at })}
              </span>,
            ]}
          />
          {text.length > 0 && (
            <CopyButton
              presentation="icon"
              value={text}
              label="copy message"
              className="rounded-md p-0.5 text-muted-foreground transition-opacity hover:opacity-80 hover:text-foreground"
            />
          )}
        </div>
      )}
    </div>
  );
};
