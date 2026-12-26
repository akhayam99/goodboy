import type { ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../../providers/providerLabel';
import { joinWords } from '../../../../shared/utils/joinWords';
import type { AgentRow } from '../agentRowOf';
import { countWordOf } from './countWordOf';

type Params = {
  readonly agentId: ProviderId;
  readonly account: string | null;
  readonly ready: ReadonlyArray<ProviderId>;
  readonly rows: ReadonlyArray<AgentRow>;
};

export const readyLineOf = ({ agentId, account, ready, rows }: Params): string | null => {
  const others = ready.filter((id) => id !== agentId);
  const [only] = others;
  const waiting = rows.filter((row) => row.state === 'signin').map((row) => row.label);
  const rest =
    others.length > 1
      ? `The other ${countWordOf({ count: others.length }).toLowerCase()} step in when it reaches its limit.`
      : only !== undefined
        ? `${PROVIDER_LABEL[only]} steps in when it reaches its limit.`
        : waiting.length > 0
          ? `${joinWords({ words: waiting })} ${waiting.length === 1 ? 'is' : 'are'} here too, not signed in yet.`
          : null;
  const parts = [account === null ? null : `${account}.`, rest].filter((part) => part !== null);
  return parts.length === 0 ? null : parts.join(' ');
};
