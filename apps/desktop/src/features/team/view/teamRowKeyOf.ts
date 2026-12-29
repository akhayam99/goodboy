type Params = {
  readonly channelId: string;
  readonly threadTs: string;
};

export const teamRowKeyOf = ({ channelId, threadTs }: Params): string => `${channelId}:${threadTs}`;
