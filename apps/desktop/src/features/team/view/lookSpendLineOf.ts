import { formatTokens, formatUsd } from '@goodboy/ui';
import type { TeamChatTurn } from '../work/teamChatTypes';

type Params = Pick<TeamChatTurn, 'spend'>;

export const lookSpendLineOf = ({ spend: { usd, tokens } }: Params): string | null => {
  if (usd !== null && usd > 0) {
    return formatUsd(usd);
  }
  return tokens !== null && tokens > 0 ? `${formatTokens(tokens)}\u00a0tokens` : null;
};
