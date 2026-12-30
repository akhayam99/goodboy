import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { ICON_SIZE, Markdown } from '@goodboy/ui';
import { Paperclip } from '@goodboy/ui/icons';
import { memo, useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { slackMrkdwnToMarkdown } from '../../../integrations/slack/slackMrkdwnToMarkdown';
import { ThreadReactions, type ReactionPress } from '../../../integrations/slack/ThreadReactions';
import { useHeldReactions } from '../../hooks/useHeldReactions';
import type { TeamReactionRefusedParams } from '../../../../store/slices/team/types';
import type { TeamThreadMessage } from '../../rows/teamRowTypes';
import { teamFaceOf } from '../../view/teamFaceOf';
import { teamTimeOf } from '../../view/teamTimeOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamAvatar } from '../TeamAvatar';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly message: TeamThreadMessage;
  readonly isJoined: boolean;
  readonly words: TeamWords;
  readonly now: number;
  readonly onReacted: () => void;
  readonly onRefusal: (params: TeamReactionRefusedParams) => void;
};

export const TeamMessage = memo(
  ({ workspaceId, thread, message, isJoined, words, now, onReacted, onRefusal }: Props) => {
    const held = useHeldReactions({ workspaceId, thread, messageTs: message.ts });
    const selfUserId = useAppStore((state) => state.teamFeeds[workspaceId]?.person.userId ?? null);
    const canReact = useAppStore(
      (state) => state.teamFeeds[workspaceId]?.reach.rights.canReact !== false,
    );
    const pressTeamReaction = useAppStore((state) => state.pressTeamReaction);
    const face = teamFaceOf({ person: message, words });
    const { userNames, channelNames, emoji } = words;
    const body = useMemo(
      () => slackMrkdwnToMarkdown({ text: message.text, userNames, channelNames, emoji }),
      [message.text, userNames, channelNames, emoji],
    );
    const press = ({ messageTs, name, isOn }: ReactionPress): void => {
      const pressed = { workspaceId, ...thread, messageTs, name, isOn, onRefusal };
      void pressTeamReaction(pressed).then((isDone) => {
        if (isDone) {
          onReacted();
        }
      });
    };
    const hasReactions = message.reactions.length > 0;
    const reactions =
      !canReact && !hasReactions ? null : (
        <ThreadReactions
          messageTs={message.ts}
          reactions={message.reactions}
          held={held}
          selfUserId={selfUserId}
          userNames={userNames}
          emoji={emoji}
          onPress={canReact ? press : null}
        />
      );
    return (
      <div
        role="article"
        aria-label={`Message from ${face.name}`}
        data-team-message={message.ts}
        className="grid min-w-0 grid-cols-[32px_minmax(0,1fr)_28px] items-start gap-x-tight @max-[320px]:grid-cols-[minmax(0,1fr)_28px]"
      >
        <span aria-hidden={isJoined} className="flex @max-[320px]:hidden">
          {isJoined ? null : <TeamAvatar face={face} size="xl" />}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          {isJoined ? null : (
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-tight">
              <span className="min-w-0 truncate text-heading text-foreground">{face.name}</span>
              {message.author === 'agent' ? (
                <span className="shrink-0 text-meta text-muted-foreground">by an agent</span>
              ) : null}
              <span className="shrink-0 text-meta tabular-nums text-faint-foreground">
                {teamTimeOf({ ts: message.ts, now })}
              </span>
            </div>
          )}
          {body.trim() === '' ? null : <Markdown text={body} className="text-prose" />}
          {message.fileNames.map((name, index) => (
            <span
              key={`${index}-${name}`}
              className="flex min-w-0 items-center gap-1 text-meta text-muted-foreground"
            >
              <Paperclip size={ICON_SIZE.row} aria-hidden className="shrink-0" />
              <span className="min-w-0 truncate">{name}</span>
            </span>
          ))}
          {hasReactions ? reactions : null}
        </div>
        {hasReactions ? null : reactions}
      </div>
    );
  },
);
TeamMessage.displayName = 'TeamMessage';
