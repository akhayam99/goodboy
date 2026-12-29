import type { SlackChannel } from '../client';

type Params = {
  readonly channels: ReadonlyArray<SlackChannel>;
  readonly projectNames: ReadonlyArray<string>;
  readonly tiedChannelIds: ReadonlyArray<string>;
};

export type SuggestedChannels = ReadonlyMap<string, string>;

const SAME_NAME = 'Same name as a project';
const TIED = 'In one of your sessions';

export const suggestedChannelsOf = ({
  channels,
  projectNames,
  tiedChannelIds,
}: Params): SuggestedChannels => {
  const projects = new Set(projectNames.map((name) => name.trim().toLowerCase()));
  const tied = new Set(tiedChannelIds);
  const sameName = channels.filter(({ name }) => projects.has(name.toLowerCase()));
  const inSessions = channels.filter(
    ({ id }) => tied.has(id) && !sameName.some((c) => c.id === id),
  );
  return new Map([
    ...sameName.map(({ id }) => [id, SAME_NAME] as const),
    ...inSessions.map(({ id }) => [id, TIED] as const),
  ]);
};
