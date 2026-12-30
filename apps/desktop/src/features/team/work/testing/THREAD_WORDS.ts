import { ADA, ME, OMAR } from '../../rows/testing/teamFixtures';
import type { TeamWords } from '../../view/teamWordsTypes';

const NAMES = [
  [ME, 'Robin'],
  [ADA, 'Ada'],
  [OMAR, 'Omar'],
] as const;

export const THREAD_WORDS: TeamWords = {
  people: new Map(NAMES.map(([id, name]) => [id, { name, avatarUrl: null }])),
  userNames: new Map(NAMES),
  channelNames: new Map([['C1', 'payments-api']]),
  channelWith: new Map(),
  emoji: new Map(),
};
