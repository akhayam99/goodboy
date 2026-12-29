import { cn } from '@goodboy/ui';
import type { SlackReaction } from '../client';
import type { SlackEmojiTable } from '../../../../shared/slackEmoji/slackEmojiOf';
import { AddReactionButton } from './AddReactionButton';
import { ReactionPill } from './ReactionPill';

export type ReactionPress = {
  readonly messageTs: string;
  readonly name: string;
  readonly isOn: boolean;
};

type Props = {
  readonly messageTs: string;
  readonly reactions: ReadonlyArray<SlackReaction>;
  readonly held?: ReadonlyMap<string, boolean>;
  readonly selfUserId: string | null;
  readonly userNames: ReadonlyMap<string, string>;
  readonly emoji: SlackEmojiTable;
  readonly isDisabled?: boolean;
  readonly onPress: (press: ReactionPress) => void;
};

const NONE_HELD: ReadonlyMap<string, boolean> = new Map();

export const ThreadReactions = ({
  messageTs,
  reactions,
  held = NONE_HELD,
  selfUserId,
  userNames,
  emoji,
  isDisabled = false,
  onPress,
}: Props) => (
  <div
    data-thread-reactions=""
    className={cn(
      'flex min-w-0 flex-wrap items-center gap-1',
      reactions.length === 0 && 'absolute right-0 top-0',
    )}
  >
    {reactions.map((reaction) => (
      <ReactionPill
        key={reaction.name}
        reaction={reaction}
        wasPressedOn={held.get(reaction.name) ?? null}
        selfUserId={selfUserId}
        userNames={userNames}
        emoji={emoji}
        isDisabled={isDisabled}
        onPress={({ name, isOn }) => onPress({ messageTs, name, isOn })}
      />
    ))}
    <AddReactionButton
      emoji={emoji}
      isDisabled={isDisabled}
      onPick={({ name }) => onPress({ messageTs, name, isOn: true })}
    />
  </div>
);
