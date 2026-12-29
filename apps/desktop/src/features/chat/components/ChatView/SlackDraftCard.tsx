import { useState } from 'react';
import type { IntegrationDraft } from '@goodboy/types';
import { cn, ICON_SIZE, Textarea, tintClasses } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { SlackDraftAnswerRow } from '../../../integrations/slack/SlackDraftAnswerRow';
import { isSlackDraftUnsure } from '../../../integrations/slack/isSlackDraftUnsure';
import { slackUserNames } from '../../../integrations/slack/nameMaps';
import { slackUnsureTextOf } from '../../../integrations/slack/slackUnsureTextOf';
import { slackThreadFirstLine } from '../../../integrations/slack/threadFormulas';
import { useSlackEmoji } from '../../../integrations/slack/hooks/useSlackEmoji';
import { slackEmojiOf, type SlackEmojiTable } from '../../../integrations/slack/slackEmojiOf';
import { useSlackThread } from '../../../integrations/slack/useSlackThread';
import { TranscriptShell } from '../TranscriptShell';

type Props = {
  readonly draft: IntegrationDraft;
};

const NO_EMOJI: SlackEmojiTable = new Map();

export const SlackDraftCard = ({ draft }: Props) => {
  const isReaction = draft.verb === 'reaction-add';
  const channelId = draft.target.channelId ?? '';
  const threadTs = draft.target.threadTs ?? draft.target.messageTs ?? '';
  const isEnabled = channelId !== '' && threadTs !== '';
  const thread = useSlackThread({
    workspaceId: draft.workspaceId,
    channelId,
    threadTs,
    isEnabled,
  });
  const emoji = useSlackEmoji() ?? NO_EMOJI;
  const isUnsure = isSlackDraftUnsure({ draft });
  const [typed, setTyped] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const body = isReaction || isUnsure ? draft.body : (typed ?? draft.body);
  const tone = isUnsure ? 'warning' : 'info';

  const quoted =
    thread.messages.find(({ ts }) => ts === draft.target.messageTs) ?? thread.messages[0] ?? null;
  const author =
    quoted?.userId == null
      ? null
      : (slackUserNames({ users: thread.users }).get(quoted.userId) ?? quoted.userId);
  const quote =
    quoted == null
      ? null
      : `${author == null ? '' : `${author}: `}${slackThreadFirstLine({ text: quoted.text })}`;

  return (
    <TranscriptShell
      tone={tone}
      variant="boxed"
      data-testid="slack-draft-card"
      className="flex flex-col gap-2 text-meta"
    >
      <div className="flex items-center gap-2">
        <span className={cn('flex shrink-0 items-center', tintClasses(tone).icon)} aria-hidden>
          <CONCEPT_ICONS.slack size={ICON_SIZE.row} />
        </span>
        <span className="text-ui text-foreground">
          {isReaction ? 'Reaction' : 'Reply'} {isUnsure ? 'for' : 'ready for'} #{thread.channelName}
        </span>
        <span className="text-meta text-muted-foreground">Needs you</span>
      </div>
      {quote == null ? null : (
        <p className="border-l-2 border-border-soft pl-3 text-meta text-muted-foreground">
          {quote}
        </p>
      )}
      {isEditing && !isUnsure ? (
        <Textarea
          autoGrow
          value={body}
          onChange={(event) => setTyped(event.target.value)}
          aria-label="Edit reply"
        />
      ) : (
        <p className="text-meta text-foreground">
          {isReaction ? (slackEmojiOf({ name: body, emoji }) ?? `:${body}:`) : body}
        </p>
      )}
      {isUnsure ? (
        <p className="text-meta text-foreground">{slackUnsureTextOf({ draft })}</p>
      ) : null}
      <SlackDraftAnswerRow
        draft={draft}
        body={body}
        onEdit={() => setIsEditing((value) => !value)}
      />
    </TranscriptShell>
  );
};
