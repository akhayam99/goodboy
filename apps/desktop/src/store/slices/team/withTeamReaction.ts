import type { TeamChannel, TeamMessage } from '../../../features/team/rows/teamSnapshot';

type Press = {
  readonly messageTs: string;
  readonly name: string;
  readonly userId: string;
  readonly isOn: boolean;
};

type Params = Press & {
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly channelId: string;
};

type MessageParams = Press & {
  readonly message: TeamMessage;
};

const pressedMessageOf = ({
  message,
  messageTs,
  name,
  userId,
  isOn,
}: MessageParams): TeamMessage => {
  if (message.ts !== messageTs) {
    return message;
  }
  const known = message.reactions.find((reaction) => reaction.name === name);
  const isThere = known?.users.includes(userId) === true;
  if (isThere === isOn) {
    return message;
  }
  if (known === undefined) {
    return {
      ...message,
      reactions: [...message.reactions, { name, count: 1, users: [userId] }],
    };
  }
  const pressed = {
    name,
    count: known.count + (isOn ? 1 : -1),
    users: isOn ? [...known.users, userId] : known.users.filter((user) => user !== userId),
  };
  return {
    ...message,
    reactions: message.reactions
      .map((reaction) => (reaction === known ? pressed : reaction))
      .filter((reaction) => reaction.count > 0),
  };
};

export const withTeamReaction = ({
  channels,
  channelId,
  ...press
}: Params): ReadonlyArray<TeamChannel> =>
  channels.map((channel) =>
    channel.channelId === channelId
      ? {
          ...channel,
          messages: channel.messages.map((message) => pressedMessageOf({ message, ...press })),
          threads: channel.threads.map((thread) => ({
            ...thread,
            messages: thread.messages.map((message) => pressedMessageOf({ message, ...press })),
          })),
        }
      : channel,
  );
