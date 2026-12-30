import type { TeamChannelKind } from '../rows/teamSnapshot';
import type { TeamWords } from './teamWordsTypes';

type Params = {
  readonly channelId: string;
  readonly words: Pick<TeamWords, 'channelNames' | 'channelWith' | 'people'>;
};

export type TeamSpot = {
  readonly kind: TeamChannelKind;
  readonly name: string;
  readonly label: string;
  readonly isTalk: boolean;
};

const NAMED = 3;

export const teamSpotOf = ({
  channelId,
  words: { channelNames, channelWith, people },
}: Params): TeamSpot => {
  const { kind, userIds } = channelWith.get(channelId) ?? { kind: 'public', userIds: [] };
  if (kind === 'public' || kind === 'private') {
    const name = channelNames.get(channelId) ?? '';
    return { kind, name, label: `#${name}`, isTalk: false };
  }
  const names = userIds.map((id) => people.get(id)?.name ?? 'Someone');
  const more = names.length - NAMED;
  const shown = names.slice(0, NAMED).join(', ');
  const name = names.length === 0 ? 'Someone' : shown;
  const label = more > 0 ? `${name} and ${more} more` : name;
  return { kind, name: label, label, isTalk: true };
};
