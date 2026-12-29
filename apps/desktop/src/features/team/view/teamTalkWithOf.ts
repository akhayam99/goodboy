import type { TeamChannelKind } from '../rows/teamSnapshot';
import type { TeamTalkWith } from './teamWordsTypes';

type Params = {
  readonly line: string;
};

const KINDS = [
  'public',
  'private',
  'direct',
  'group',
] as const satisfies ReadonlyArray<TeamChannelKind>;

export const teamTalkWithOf = ({ line }: Params): TeamTalkWith => {
  const [word, ...userIds] = line.split(' ');
  return { kind: KINDS.find((kind) => kind === word) ?? 'public', userIds };
};
