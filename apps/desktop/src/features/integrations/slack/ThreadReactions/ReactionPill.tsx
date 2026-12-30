import { Chip } from '@goodboy/ui';
import type { SlackReaction } from '../client';
import { slackEmojiOf, type SlackEmojiTable } from '../../../../shared/slackEmoji/slackEmojiOf';
import { reactionTextOf } from './reactionTextOf';

type PressParams = {
  readonly name: string;
  readonly isOn: boolean;
};

type Props = {
  readonly reaction: SlackReaction;
  readonly wasPressedOn: boolean | null;
  readonly selfUserId: string | null;
  readonly userNames: ReadonlyMap<string, string>;
  readonly emoji: SlackEmojiTable;
  readonly isDisabled: boolean;
  readonly onPress: ((params: PressParams) => void) | null;
};

export const ReactionPill = ({
  reaction: { name, count, users },
  wasPressedOn,
  selfUserId,
  userNames,
  emoji,
  isDisabled,
  onPress,
}: Props) => {
  const isMine = selfUserId !== null && users.includes(selfUserId);
  const isPressed = wasPressedOn ?? isMine;
  const who = reactionTextOf({ users, count, isMine, selfUserId, userNames });
  return (
    <Chip
      kind="reference"
      tone={isPressed ? 'info' : 'neutral'}
      emphasis={isPressed ? 'soft' : 'subtle'}
      ariaLabel={`:${name}: ${count}, ${who}`}
      title={who}
      icon={
        <span aria-hidden className="max-w-32 truncate">
          {slackEmojiOf({ name, emoji }) ?? `:${name}:`}
        </span>
      }
      label={<span className="tabular-nums">{count}</span>}
      {...(onPress !== null && {
        as: 'button' as const,
        ariaPressed: isPressed,
        disabled: isDisabled,
        onClick: () => onPress({ name, isOn: !isPressed }),
      })}
    />
  );
};
