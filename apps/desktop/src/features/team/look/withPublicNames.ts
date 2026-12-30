import type { TeamChannel } from '../rows/teamSnapshot';
import type { TeamWords } from '../view/teamWordsTypes';

type Params = {
  readonly words: TeamWords;
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly publicIds: ReadonlyArray<string>;
};

export const withPublicNames = ({ words, channels, publicIds }: Params): TeamWords => {
  const channelNames = new Map(words.channelNames);
  channels
    .filter(({ channelId, kind }) => kind === 'public' && publicIds.includes(channelId))
    .forEach(({ channelId, name }) => channelNames.set(channelId, name));
  return { ...words, channelNames };
};
