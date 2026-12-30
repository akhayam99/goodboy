import type { TeamAuthor, TeamThreadMessage } from '../../rows/teamRowTypes';
import type { TeamMessage } from '../../rows/teamSnapshot';

type Params = {
  readonly message: TeamMessage;
  readonly author?: TeamAuthor;
};

export const threadMessageOf = ({ message, author = 'person' }: Params): TeamThreadMessage => ({
  ...message,
  author,
  hasMyReaction: false,
  hasMyAnswer: false,
});
